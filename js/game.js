// Oyun döngüsü, oyuncu, düşmanlar ve görev akışı
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { V, clamp, lerp, damp, smooth, angDelta, rayBoxes, money, Kit } from './util.js';
import { save, store, TOUCH, RANKS, rankIx, isBoss, level, DIFF } from './config.js';
import { makeMaterials, makeSky, makeCity, makeBank, inBank, groundY, SUN, ROOF, carGeo } from './world.js';
import { makeChar, animate, makeHeli, ViewModel, geo, mats } from './chars.js';
import { makeOffice } from './office.js';
import { makeJet, inJet, JY, TOP, JET_LIGHTS } from './jet.js';
import { makeTrain } from './tren.js';
import { makeMuseum } from './muze.js';
import { makeMissions, THEMES } from './gorev.js';
import { FX } from './fx.js';
import { sfx, loop, quiet, setMusic, suspend } from './audio.js';
import { ui } from './ui.js';

const Q = { dusuk: { pr: 1, post: 0, sh: 1024, lights: 5 }, orta: { pr: 1.5, post: 1, sh: 1024, lights: 7 }, yuksek: { pr: 2, post: 1, sh: 2048, lights: 9 } };
let jet, train, MIS = {}, banks = {}, q, renderer, scene, cam, composer, grade, bloom, M, sky, city, bank, sun, hemi, vm, fx, office, heli, hero, rope, chute, police, lights = [], flashL;
const col = [], sets = { city: [], banka: [], ucak: [], tren: [], muze: [] }, keys = {}, tmp = V(), dir = V(), input = { x: 0, y: 0, fire: false, aim: false, use: false, jump: false, sprint: false };
export const G = { job: 'banka', state: 'load', phase: '', t: 0, alarm: 0, alarmOn: false, clock: 0, loot: [], total: 0, kills: 0, heads: 0, deaths: 0, swat: false, scale: 1, enemies: [], start: 0 };
export const P = { pos: V(), vel: V(), yaw: 0, pitch: 0, hp: 100, mag: 30, res: 150, slot: 'rifle', mode: 'walk', ground: false, rel: 0, cd: 0, hurtT: 9, fp: 0, rx: 0, ry: 0, shotT: 9, charges: 2, step: 0, duck: false, dk: 0 };

const isJet = () => G.job === 'ucak', isTren = () => G.job === 'tren', isCity = () => !isJet() && !isTren(), mis = () => MIS[G.job], inB = p => isCity() && inBank(p), site = () => isJet() ? jet : isTren() ? train : bank, inside = p => isJet() ? inJet(p) : isTren() ? train.inside(p) : inBank(p), carrier = () => isJet() ? jet.cargo : heli.g, belly = () => carrier().position.clone().add(V(0, isJet() ? -2.6 : -1.9, 0)), lvlOf = y => isJet() ? 2 : isTren() ? 3 : y > 9 ? 1 : 0;
const diving = () => G.phase === 'dive' || G.phase === 'fall';

/* ---------- Kurulum ---------- */
export async function boot(canvas, progress) {
  q = Q[save.quality] || Q.orta; const wait = () => new Promise(r => setTimeout(r, 15));
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !q.post, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06; renderer.autoClear = false; renderer.info.autoReset = false;
  scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0xffffff, .00042); scene.fog.color.setRGB(.42, .27, .33); cam = new THREE.PerspectiveCamera(70, 1, .08, 5200); cam.rotation.order = 'YXZ';
  progress(.1, 'Gökyüzü boyanıyor'); await wait(); sky = makeSky(renderer, scene);
  progress(.25, 'Mermer ve ahşap işleniyor'); await wait(); M = makeMaterials();
  progress(.5, 'Şehir kuruluyor'); await wait(); city = makeCity(scene, M, sets.city, save.quality === 'yuksek');
  progress(.72, 'Banka inşa ediliyor'); await wait(); bank = banks.banka = makeBank(scene, M, sets.banka);
  progress(.8, 'Jet piste çekiliyor'); await wait(); jet = makeJet(scene, M, sets.ucak, sky, city);
  progress(.83, 'Raylar döşeniyor'); await wait(); train = makeTrain(scene, M, sets.tren);
  progress(.86, 'Müze ışıkları kısılıyor'); await wait(); banks.muze = makeMuseum(scene, M, sets.muze); useCol('ucak');
  progress(.88, 'Ekip hazırlanıyor'); await wait();
  sun = new THREE.DirectionalLight(0xffc69a, 3.3); sun.castShadow = true; sun.shadow.mapSize.set(q.sh, q.sh); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; scene.add(sun, sun.target); hemi = new THREE.HemisphereLight(0xb99cc4, 0x6a4640, .9); scene.add(hemi);
  const defs = [['w', 0, 8.6, 1, 34, 26], ['w', 0, 4.4, -9, 24, 15], ['r', 0, 8, 2, 60, 26], ['c', 0, 4.3, -17, 20, 13], ['r', 0, 4.4, -12.5, 26, 16], ['w', -12, 7, 8, 26, 17], ['w', 12, 7, 8, 26, 17], ['r', 0, 8, 17, 50, 20]];
  for (let n = 0; n < q.lights - 1; n++) { const l = new THREE.PointLight(0xffffff, 0, 10, 1.7); scene.add(l); lights.push(l); }
  G.setLights = (D, oy) => lights.forEach((l, n) => { const [k, x, y, z, i, d] = D[n]; l.color.set(k === 'r' ? 0xff1c10 : k === 'c' ? 0xbfd8ff : 0xffc890); l.distance = d; l.position.set(x, y + oy, z); l.userData = { k, i }; }); G.bankLights = defs; G.setLights(defs, 0); G.warm = () => { for (const o of [city.group, bank.group, banks.muze.group, train.group, train.world, jet.group]) o.visible = true; };
  flashL = new THREE.PointLight(0xffb45a, 0, 14, 1.8); scene.add(flashL);
  fx = new FX(scene, save.quality === 'dusuk'); vm = new ViewModel(); vm.scene.environment = sky.env; vm.scene.environmentIntensity = .7;
  hero = makeChar('player'); hero.root.rotation.order = 'YXZ'; scene.add(hero.root); heli = makeHeli(); heli.g.rotation.order = 'YXZ'; scene.add(heli.g);
  rope = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, 1, 7).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf0bd2c, emissive: 0x7a4c00, roughness: .6 })); rope.visible = false; rope.frustumCulled = false; scene.add(rope);
  const claw = new THREE.Mesh(geo('claw'), mats.metal); claw.scale.setScalar(2); rope.userData.claw = claw; claw.visible = false; scene.add(claw);
  const cg = new THREE.SphereGeometry(3.4, 20, 8, 0, 6.283, 0, 1.15); cg.scale(1, .62, 1); chute = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0xc4161c, side: THREE.DoubleSide, roughness: .8 })); chute.visible = false; scene.add(chute);
  police = makePolice(); nav[2] = new Nav(-2.5, -20, 2.5, 15, JY); useCol('banka'); nav[0] = new Nav(-24, -24, 24, 46, 0); nav[1] = new Nav(-19, -24, 19, 25, ROOF);
  MIS = makeMissions({ G, P, V, keys, input, ui, sfx, loop, say, fx, scene, cam, heli, hero, train, muze: banks.muze, M, nav, level, Enemy, spawn, alive, clearEnemies, phase, slot, shake, damage, die, see, take, setMusic, look, inside, throwBomb, flash: (p, i, t) => { flashL.position.copy(p); G.fl = t; G.flI = i; }, col, chargeMesh: () => { const m = new THREE.Mesh(geo('charge'), mats.cloth); m.scale.setScalar(2); return m; } });
  office = makeOffice(M, sky, q); office.scene.environment = sky.env;
  buildPost(); resize(); addEventListener('resize', resize); new ResizeObserver(resize).observe(document.body);
  progress(.95, 'Işıklar yakılıyor'); await wait(); makeIcons(); G.warm(); renderer.compile(scene, cam); resetWorld(); G.state = 'menu'; progress(1, 'Hazır');
  let last = performance.now(); const loopf = now => { requestAnimationFrame(loopf); const dt = Math.min(.05, (now - last) / 1000); adapt(now - last); last = now; if (!G.manual) frame(dt); }; requestAnimationFrame(loopf);
}
const Grade = { uniforms: { tDiffuse: { value: null }, blur: { value: 0 }, hurt: { value: 0 }, red: { value: 0 }, asp: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform float blur,hurt,red; void main(){ vec2 d=u-.5; float r=dot(d,d); vec3 c=texture2D(tDiffuse,u).rgb;
  if(blur>.01){ vec3 s=c; for(int i=1;i<6;i++) s+=texture2D(tDiffuse,u-d*blur*r*float(i)*.07).rgb; c=s/6.; }
  float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.04); c=c*c*(3.-2.*c)*.28+c*.72; c*=mix(vec3(1.),vec3(1.07,.9,.9),red); c*=1.-r*.75; c=mix(c,vec3(.55,.02,.02)*(.4+l),clamp(hurt*r*3.4,0.,.85)); gl_FragColor=vec4(c,1.);}` };
function buildPost() {
  if (!q.post) return; composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
  G.r1 = new RenderPass(scene, cam); G.r2 = new RenderPass(vm.scene, vm.cam); G.r2.clear = false; G.r2.clearDepth = true; bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .34, .55, .96); grade = new ShaderPass(Grade);
  G.r1.clear = true; for (const p of [G.r1, G.r2, bloom, new OutputPass(), grade]) composer.addPass(p);
}
function resize() {
  const w = innerWidth || 1, h = innerHeight || 1, pr = Math.min(devicePixelRatio || 1, q.pr) * G.scale; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); composer?.setPixelRatio(pr); composer?.setSize(w, h); bloom?.setSize(w * pr / 2, h * pr / 2);
  cam.aspect = vm.cam.aspect = w / h; G.asp = w / h; vm.cam.fov = G.asp < .8 ? 66 : 56; vm.root.position.x = G.asp < .8 ? -.07 : 0; vm.cam.updateProjectionMatrix(); office.fit(w, h);
}
let fa = 16, ft = 0; function adapt(ms) { if (ms > 250 || G.state !== 'play' || G.manual) return; fa = lerp(fa, ms, .04); ft += ms; if (ft > 2500) { ft = 0; if (fa > 27 && G.scale > .55) { G.scale = Math.max(.55, G.scale * .85); resize(); } else if (fa < 14 && G.scale < 1) { G.scale = Math.min(1, G.scale * 1.08); resize(); } } }
function makeIcons() { // HUD simgeleri gerçek modellerden çekilir
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, .1, 10), l = new THREE.DirectionalLight(0xfff2e0, 9); s.environment = sky.env; l.position.set(1, 2, 2); s.add(l, new THREE.AmbientLight(0xffffff, 4)); renderer.setPixelRatio(1); renderer.setSize(128, 128, false); renderer.setClearColor(0, 0);
  const rt = new THREE.WebGLRenderTarget(128, 128, { samples: 4 }), buf = new Uint8Array(65536), out = {}, sc = { grapple: 2.1, rifle: 1.02, charge: 2.5, bagc: 1.2 };
  for (const n of ['grapple', 'rifle', 'charge', 'bagc']) { const g = new THREE.Group(), m = new THREE.Mesh(geo(n), mats.metal); g.add(m); if (n === 'grapple') { const k = new THREE.Mesh(geo('claw'), mats.metal); k.position.z = -.26; g.add(k); } const b = new THREE.Box3().setFromObject(g).getCenter(V()); g.children.forEach(o => o.position.sub(b)); const h = new THREE.Group(); h.add(g); h.scale.setScalar(sc[n]); h.rotation.set(n === 'charge' ? 0 : .25, n === 'charge' ? .3 : n === 'bagc' ? -.5 : -1.15, n === 'rifle' ? .12 : 0); if (n === 'grapple') h.rotation.set(.7, -.9, .2); s.add(h); c.position.set(0, 0, 3);
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(s, c); renderer.readRenderTargetPixels(rt, 0, 0, 128, 128, buf); s.remove(h); const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'), im = x.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let i = 0; i < 128; i++) { const a = (127 - y) * 128 + i, d = (y * 128 + i) * 4; for (let k = 0; k < 3; k++) im.data[d + k] = Math.min(255, Math.pow(buf[a * 4 + k] / 255, .4545) * 255 * 1.05); im.data[d + 3] = buf[a * 4 + 3]; } x.putImageData(im, 0, 0); out[n] = cv.toDataURL(); }
  renderer.setRenderTarget(null); rt.dispose(); ui.icons(out); resize();
}
function makePolice() {
  const g = new THREE.Group(), k = carGeo(true), m = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x6d7fb8, roughness: .35, metalness: .3 }), R = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, .4, .3) }), B = new THREE.MeshBasicMaterial({ color: new THREE.Color(.4, .9, 8) });
  for (const [x, z, r] of [[-12, 33, .3], [2, 35.5, -.15], [14, 32.5, 2.8], [-26, 36, .1]]) { const c = new THREE.Group(), b = new THREE.Mesh(k, m); b.castShadow = true; c.add(b); for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.3, .18, .6), s < 0 ? R : B); l.position.set(.6, 2.2, s * .4); c.add(l); } c.position.set(x, -.15, z); c.rotation.y = r; g.add(c); }
  g.visible = false; scene.add(g); return { g, tick(t) { const a = t * 3 % 1 < .5; R.color.setRGB(a ? 9 : .5, .1, .1); B.color.setRGB(.1, .3, a ? .5 : 10); } };
}

const useCol = j => { col.length = 0; if (j === 'banka' || j === 'muze') col.push(...sets.city); col.push(...sets[j]); };

/* ---------- Yol bulma ---------- */
const nav = [];
class Nav {
  constructor(x0, z0, x1, z1, y) { Object.assign(this, { x0, z0, y, w: x1 - x0, h: z1 - z0 }); this.d = new Int16Array(this.w * this.h); this.b = new Uint8Array(this.w * this.h); this.build(); }
  build() { const c = col.filter(b => !b.off && b.x1 > this.x0 && b.x0 < this.x0 + this.w && b.z1 > this.z0 && b.z0 < this.z0 + this.h && b.y1 > this.y + .45 && b.y0 < this.y + 1.7); for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) { const x = this.x0 + i + .5, z = this.z0 + j + .5; this.b[j * this.w + i] = c.some(b => x + .38 > b.x0 && x - .38 < b.x1 && z + .38 > b.z0 && z - .38 < b.z1) ? 1 : 0; } }
  ix(x, z) { const i = Math.floor(x - this.x0), j = Math.floor(z - this.z0); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
  free(x, z) { let best = V(x, this.y, z), bd = 1e9; if (this.b[this.ix(x, z)] === 0) return best; for (let k = 0; k < this.b.length; k++) if (!this.b[k]) { const a = this.x0 + k % this.w + .5, c = this.z0 + (k / this.w | 0) + .5, D = (a - x) ** 2 + (c - z) ** 2; if (D < bd) { bd = D; best = V(a, this.y, c); } } return best; }
  field(x, z) { const f = this.free(x, z), s = this.ix(f.x, f.z); this.d.fill(-1); if (s < 0) return; const Qe = [s]; this.d[s] = 0; for (let n = 0; n < Qe.length; n++) { const k = Qe[n], i = k % this.w, D = this.d[k] + 1; for (const o of [i > 0 ? -1 : 0, i < this.w - 1 ? 1 : 0, -this.w, this.w]) { const t = k + o; if (o && t >= 0 && t < this.b.length && !this.b[t] && this.d[t] < 0) { this.d[t] = D; Qe.push(t); } } } }
  go(x, z) { x = clamp(x, this.x0 + .01, this.x0 + this.w - .01); const k = this.ix(x, z); if (k < 0) return null; const cur = this.d[k] < 0 ? 999 : this.d[k]; let best = null, bd = cur; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const t = this.ix(x + a, z + b); if (t < 0 || this.b[t] || this.d[t] < 0) continue; if (a && b && (this.b[this.ix(x + a, z)] || this.b[this.ix(x, z + b)])) continue; const D = this.d[t] + (a && b ? .4 : 0); if (D < bd) { bd = D; best = [this.x0 + t % this.w + .5 - x, this.z0 + (t / this.w | 0) + .5 - z]; } } return best; }
}

/* ---------- Çarpışma ---------- */
const near = (p, r) => col.filter(b => !b.off && b.x0 < p.x + r && b.x1 > p.x - r && b.z0 < p.z + r && b.z1 > p.z - r && b.y0 < p.y + 5 && b.y1 > p.y - 5);
function move(p, v, dt, r, h, step) {
  const L = near(p, r + 2), hit = (b, y = p.y) => p.x + r > b.x0 && p.x - r < b.x1 && p.z + r > b.z0 && p.z - r < b.z1 && y + h > b.y0 && y + .02 < b.y1; let wall = false;
  for (const ax of ['x', 'z']) { p[ax] += v[ax] * dt; for (const b of L) if (hit(b)) { if (step && b.y1 - p.y < .5) { p.y = b.y1; continue; } p[ax] = v[ax] > 0 ? b[ax + '0'] - r - .001 : b[ax + '1'] + r + .001; wall = true; } }
  p.y += v.y * dt; let g = false; for (const b of L) if (hit(b)) { if (v.y <= 0) { p.y = b.y1 - .019; g = true; } else p.y = b.y0 - h - .01; v.y = 0; }
  const f = groundY(p.x, p.z); if (p.y <= f) { p.y = f; v.y = Math.max(0, v.y); g = true; } return { g, wall };
}
const see = (a, b) => { dir.subVectors(b, a); const d = dir.length(); return !rayBoxes(a, dir.multiplyScalar(1 / d), d, col, 'glass'); };

/* ---------- Düşmanlar ---------- */
class Enemy {
  constructor(type, x, z, lvl, active = true, o = {}) {
    const L = level(); this.type = type; this.lvl = lvl; this.zone = o.zone; this.route = o.route; this.ri = 0; this.sus = 0; this.wait = Math.random(); this.pos = nav[lvl] ? nav[lvl].free(x, z) : V(x, o.y, z); this.vel = V(); this.yaw = Math.random() * 6; const big = this.big = type === 'heavy'; this.max = this.hp = L.hp * (big ? 3 : type === 'swat' ? 1.35 : 1); this.bomb = L.bomb * (.4 + Math.random()); this.c = makeChar(type); this.c.root.rotation.order = 'YXZ'; scene.add(this.c.root); this.on = active; this.cd = .8 + Math.random(); this.burst = 0; this.sd = Math.random() < .5 ? 1 : -1; this.st = 0; this.react = .45 + Math.random() * .5; if (big) this.c.root.scale.setScalar(1.15); this.pref = big ? 6 : type === 'swat' ? 9 : 11 + Math.random() * 5; this.name = big ? 'ZIRHLI' : type === 'swat' ? 'POLİS' : 'MUHAFIZ'; this.sp = 0; this.hitT = 9; this.place();
  }
  place() { this.c.root.position.copy(this.pos); this.c.root.rotation.y = this.yaw; }
  eye(y = 1.5) { return V(this.pos.x, this.pos.y + y, this.pos.z); }
  hurt(d, head, from) { if (this.hp <= 0) return; this.hp -= d; this.on = true; this.hitT = 0; this.cd = Math.max(this.cd, .25); ui.hit(this.hp <= 0, head); if (this.hp <= 0) { G.kills++; if (head) G.heads++; sfx('kill'); this.fall = 0; const s = Math.sign(Math.cos(angDelta(this.yaw, Math.atan2(from.x, from.z)))) || 1; this.fd = s; this.ammo = 18; this.c.J.gun.visible = false; } else sfx('hit'); }
  update(dt, t) {
    const c = this.c; this.hitT += dt;
    if (this.hp <= 0) { this.fall += dt; const k = Math.min(1, this.fall * 2.1), e = k * k; c.root.rotation.x = this.fd * e * 1.52; c.root.position.y = this.pos.y + e * .16; const J = c.J, a = damp; J.aL.rotation.z = a(J.aL.rotation.z, -1.1, 6, dt); J.aR.rotation.z = a(J.aR.rotation.z, .8, 6, dt); J.aL.rotation.x = a(J.aL.rotation.x, .3, 6, dt); J.aR.rotation.x = a(J.aR.rotation.x, -.3, 6, dt); J.cL.rotation.x = a(J.cL.rotation.x, -.7, 6, dt); J.lL.rotation.x = a(J.lL.rotation.x, .4, 6, dt); J.fL.rotation.x = a(J.fL.rotation.x, .4, 6, dt); J.fR.rotation.x = a(J.fR.rotation.x, .3, 6, dt); if (k === 1 && !this.thud) { this.thud = 1; sfx('land'); } if (this.ammo && this.pos.distanceTo(P.pos) < 2) { P.res += this.ammo; this.ammo = 0; sfx('pick'); ui.toast('+18 mermi'); } return; }
    const L = level(), to = V(P.pos.x, P.pos.y + 1.25 - P.dk * .55, P.pos.z), e = this.eye(), dist = e.distanceTo(to), same = Math.abs(P.pos.y - this.pos.y) < 4 && P.mode !== 'dive' && P.mode !== 'cling', vis = this.on && dist < 60 && P.hp > 0 && see(e, to); let mx = 0, mz = 0;
    let calm = 0; if (!this.on && mis()?.sense) { const w = mis().sense(this, dt, e, to, dist); mx = w[0]; mz = w[1]; calm = 1; }
    else if (!this.on) { if (dist < 24 && see(e, to) && P.mode !== 'zip') { this.on = true; G.enemies.forEach(o => { if (o.lvl === this.lvl) o.on = true; }); } this.yaw += Math.sin(t * .7 + this.react * 9) * dt * .5; }
    else if (same && P.hp > 0) {
      this.st -= dt; if (this.st < 0) { this.st = .8 + Math.random() * 1.6; this.sd = Math.random() < .25 ? 0 : Math.random() < .5 ? 1 : -1; }
      const fx0 = to.x - e.x, fz0 = to.z - e.z, n = Math.hypot(fx0, fz0) || 1;
      if (!vis || dist > this.pref) { const g = nav[this.lvl] ? nav[this.lvl].go(this.pos.x, this.pos.z) : [clamp(-this.pos.x, -1, 1) * .5, Math.sign(fz0)]; if (g) { const m = Math.hypot(...g) || 1; mx = g[0] / m; mz = g[1] / m; } } else { mx = -fz0 / n * this.sd; mz = fx0 / n * this.sd; if (dist < 4) { mx -= fx0 / n; mz -= fz0 / n; } }
      for (const o of G.enemies) if (o !== this && o.hp > 0) { const a = this.pos.x - o.pos.x, b = this.pos.z - o.pos.z, m = Math.hypot(a, b); if (m < 1.3 && m > .01) { mx += a / m; mz += b / m; } }
    }
    const sp = (calm ? 1.5 : vis ? 2.3 : 4.4) * (this.big ? .7 : 1), dk = mis()?.duckAt?.(this.pos.z) ? 1 : 0; this.dk = damp(this.dk || 0, dk, 9, dt); this.vel.x = damp(this.vel.x, mx * sp, 9, dt); this.vel.z = damp(this.vel.z, mz * sp, 9, dt); this.vel.y -= 20 * dt; const w = move(this.pos, this.vel, dt, .34, 1.8, true); if (w.wall) this.sd *= -1; if (this.zone) { const q = this.zone; this.pos.x = clamp(this.pos.x, q[0], q[1]); this.pos.z = clamp(this.pos.z, q[2], q[3]); }
    if (L.bomb && this.on && vis && !isJet() && !inside(this.pos) | isCity() && dist > 7 && dist < 26) { this.bomb -= dt; if (this.bomb < 0 && G.t > (G.bombT || 0)) { this.bomb = L.bomb * (1 + Math.random()); G.bombT = G.t + L.bomb * .6; throwBomb(e, P.pos); } }
    const s = Math.hypot(this.vel.x, this.vel.z), face = vis || s < .4 ? Math.atan2(-(to.x - e.x), -(to.z - e.z)) : Math.atan2(-this.vel.x, -this.vel.z); if (this.on) this.yaw += angDelta(this.yaw, face) * Math.min(1, dt * 9);
    if (vis && same | 1 && P.mode !== 'exit') { this.react -= dt; if (this.react < 0) { this.cd -= dt; if (this.cd <= 0) { if (this.burst <= 0) { if (G.shooters >= L.shooters) { this.cd = .25; } else this.burst = 3 + (Math.random() * 2 | 0); } if (this.burst > 0) { this.fire(e, to, dist, L); this.burst--; this.cd = this.burst ? .12 : (.9 + Math.random() * .9) * L.gap; } } if (this.burst > 0) G.sh2++; } } else this.react = Math.max(this.react, .3);
    const f = V(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), fw = s > .2 ? (this.vel.x * f.x + this.vel.z * f.z) / s : 1; animate(c, dt, { pose: this.on ? 'aim' : 'idle', speed: s, fwd: fw, side: s > .2 ? (this.vel.x * -f.z + this.vel.z * f.x) / s : 0, pitch: clamp(Math.atan2(to.y - e.y, dist), -.7, .7), duck: this.dk }); if (this.hitT < .15) c.J.torso.rotation.x += .08; this.place();
  }
  fire(e, to, dist, L) {
    const a = V(-Math.sin(this.yaw) * .9 + Math.cos(this.yaw) * .14, -.05, -Math.cos(this.yaw) * .9 - Math.sin(this.yaw) * .14).add(e); fx.flash(a, .7); sfx('eshot', clamp(1.3 - dist / 40, .25, 1)); const run = Math.hypot(P.vel.x, P.vel.z) > 4.5 ? .62 : 1, hit = Math.random() < L.acc * run * (P.duck ? .75 : 1) * clamp(1.25 - dist / 45, .25, 1) && P.mode !== 'zip', b = to.clone();
    if (!hit) { b.add(V((Math.random() - .5) * 1.6, (Math.random() - .2) * 1.1, (Math.random() - .5) * 1.6)); const d = b.sub(a).normalize(), h = rayBoxes(a, d, 60, col, 'glass'); b.copy(a).addScaledVector(d, h ? h.t : 50); if (h) fx.impact(b, V(h.nx, h.ny, h.nz), h.box.tag); } else damage(L.dmg * (this.big ? 1.3 : 1) * (.8 + Math.random() * .5), e); fx.tracer(a, b);
  }
}
function damage(d, from) { if (P.hp <= 0 || G.god || P.mode === 'exit') return; P.hp -= d; P.hurtT = 0; sfx('hurt'); if (from) ui.hurt(angDelta(P.yaw, Math.atan2(-(from.x - P.pos.x), -(from.z - P.pos.z)))); if (P.hp <= 0) { P.hp = 0; die(); } }
function spawn(type, list, lvl, on) { const L = level(); list.forEach(([x, z], i) => G.enemies.push(new Enemy(type !== 'heavy' && L.d && i && i % (L.d > 1 ? 3 : 5) === 0 ? 'heavy' : type, x, z, lvl, on))); }
function throwBomb(a, b) { const m = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), new THREE.MeshStandardMaterial({ color: 0x2c3a22, emissive: 0xff2a10, emissiveIntensity: 0 })), T = .95; m.position.copy(a); scene.add(m); G.bombs.push({ m, p: a.clone().add(V(0, .2, 0)), v: V((b.x - a.x) / T, (b.y - a.y) / T + 9.5 * T, (b.z - a.z) / T), t: 2.4 }); sfx('jump'); ui.toast('El bombası! Kaç!'); }
function bombs(dt) {
  for (const b of G.bombs) { b.t -= dt; b.v.y -= 19 * dt; const w = move(b.p, b.v, dt, .12, .24); if (w.wall) { b.v.x *= -.35; b.v.z *= -.35; } if (w.g) { b.v.x *= 1 - 5 * dt; b.v.z *= 1 - 5 * dt; } b.m.position.copy(b.p).add(V(0, .12, 0)); b.m.rotation.x += dt * 9; const k = Math.ceil(b.t * 5); if (k !== b.k) { b.k = k; b.m.material.emissiveIntensity = k % 2 ? 3 : 0; if (k % 2) sfx('beep'); }
    if (b.t <= 0) { const o = b.p.clone().add(V(0, .4, 0)), d = o.distanceTo(V(P.pos.x, P.pos.y + .9, P.pos.z)); b.m.removeFromParent(); sfx('boom'); shake(clamp(1.1 - d / 16, .1, .9)); for (let i = 0; i < 3; i++) fx.flash(o.clone().add(V((Math.random() - .5), Math.random() * .6, (Math.random() - .5))), 3.4); fx.smoke(o, 7, 2, 0x6d6060, .7, 1.2, 1.8, 1.2); fx.burst(o, 18, [0x8a7f78, 0xffb050], 7, .08, null, b.p.y, 1.4); flashL.position.copy(o); G.fl = .2; G.flI = 400; if (d < 5.5 && see(o, V(P.pos.x, P.pos.y + 1, P.pos.z))) damage(70 * (1 - d / 6.5), o); for (const e of G.enemies) if (e.hp > 0) { const q = e.pos.distanceTo(b.p); if (q < 4) e.hurt(150 * (1 - q / 5), false, V(e.pos.x - b.p.x, 0, e.pos.z - b.p.z)); } } }
  G.bombs = G.bombs.filter(b => b.t > 0);
}
function clearEnemies() { G.enemies.forEach(e => e.c.root.removeFromParent()); G.enemies = []; (G.bombs || []).forEach(b => b.m.removeFromParent()); G.bombs = []; }
const alive = () => G.enemies.filter(e => e.hp > 0);

/* ---------- Görev ---------- */
const LAND0 = V(5.5, ROOF + .1, -2), LAND = V().copy(LAND0), say = (t, s = 4.5) => { ui.say(isBoss() ? 'Telsiz' : 'Patron', t, s); sfx('radio'); };
const OBJ = { intro: '', dive: 'Bankanın çatısına dal', street: 'Çatıya kancalan', roof: 'Çatıdaki muhafızları indir', glass: 'Tavan camını kır', lobby: 'Muhafızları indir', vault: 'Kasayı patlat', fuse: 'Uzaklaş!', loot: 'Çantayı doldur, elmas en son', escape: 'Cam tavandan çatıya kancalan', getaway: 'Helikoptere kancalan', exit: '' };
function resetWorld() {
  clearEnemies(); bank = banks[G.job] || banks.banka; useCol(G.job); jet.reset(); train.reset(); for (const k in MIS) MIS[k].reset?.(); bank.skylight.visible = true; bank.colliders.sky.off = false; bank.door.position.set(0, 2.1, -12); bank.door.rotation.set(0, 0, 0); bank.door.userData.v = null; bank.colliders.door.off = false; bank.front.position.set(0, 0, 0); bank.front.rotation.set(0, 0, 0); bank.front.visible = true; bank.colliders.front.off = false; bank.case.visible = true;
  bank.loot.forEach(l => { l.taken = false; l.mesh.visible = true; }); bank.packs.forEach(p => { p.used = false; p.mesh.visible = true; }); G.charge?.removeFromParent(); G.charge = null; nav.forEach((n, i) => { if (isJet() ? i === 2 : isCity() && i < 2) n.build(); }); vm.clear(); police.g.visible = false; rope.visible = rope.userData.claw.visible = chute.visible = false; G.zip = null; G.swat = false; G.alarmOn = false; G.alarm = 0;
}
export function startMission(job) {
  if (typeof job === 'string') G.job = job; const J = isJet(), T = G.th = THEMES[G.job]; resetWorld(); city.group.visible = isCity(); banks.banka.group.visible = G.job === 'banka'; banks.muze.group.visible = G.job === 'muze'; jet.show(J); train.show(isTren()); G.setLights(J ? JET_LIGHTS : site().lights || G.bankLights, J ? JY : 0); cam.far = T.far; cam.updateProjectionMatrix(); scene.fog.color.setRGB(...T.fog); sky.dome.material.uniforms.f.value.copy(scene.fog.color); sky.dome.material.uniforms.k.value.setRGB(...T.tint); sun.color.set(T.sun); hemi.color.set(T.hemiC); heli.g.visible = false; G.next = null; G.cp = null; Object.assign(G, { state: 'play', loot: [], total: 0, kills: 0, heads: 0, deaths: 0, clock: 0, time: 0, wave: 0, paused: false }); Object.assign(P, { hp: 100, mag: 30, res: 150, charges: 2, slot: 'grapple', rel: 0 }); vm.cur = 'grapple'; vm.sw = 1; phase('intro'); ui.hud(true); setMusic(1);
}
function phase(n, cp) {
  if (isJet()) return jetPhase(n, cp); if (mis()?.phase(n, cp)) return;
  G.phase = n; G.pt = 0; ui.objective(OBJ[n]); const L = level();
  if (['roof', 'lobby', 'loot', 'escape', 'getaway'].includes(n)) G.cp = { n, loot: [...G.loot], total: G.total, clock: G.clock };
  if (n === 'intro') { P.mode = 'cine'; spawnRoof(); say('Sahilden geliyoruz. Aşağıdaki sütunlu bina Merkez Bankası. Çatıya dal, kancayı unutma.', 5); }
  if (n === 'dive') { P.mode = 'dive'; P.vel.set(0, -20, -20); P.yaw = .2; P.pitch = -.72; slot('grapple'); }
  if (n === 'roof') { P.mode = 'walk'; slot('rifle'); setMusic(2); if (cp) { clearEnemies(); spawnRoof(); P.pos.copy(LAND); P.yaw = 2.6; } G.enemies.forEach(e => e.on = true); say('Çatıda üç kişi var. Temizle.', 3); }
  if (n === 'lobby') { G.alarmOn = true; slot('rifle'); bank.skylight.visible = false; bank.colliders.sky.off = true; if (!G.clock) G.clock = L.time; clearEnemies(); const S = [[-12.5, 4], [12.5, 9], [-4, -3], [4, -3], [13, 17], [-13, 14], [0, -9], [-10, -9], [10, -9], [-13, -1], [13, 0], [-6, 18], [6, 18]]; spawn('guard', S.slice(0, L.guards), 0, true); G.need = alive().length; G.enemies.forEach(e => { e.react += 1.3; }); if (cp) { P.pos.set(0, 0, 9); P.yaw = 0; P.mode = 'walk'; } say(`Alarm çaldı. Polis ${Math.round(L.time / 10) * 10} saniyeye burada olur.`, 4); setMusic(2); }
  if (n === 'vault') { say('Salon temiz. Patlayıcıyı kasa kapısına yerleştir.', 4); }
  if (n === 'loot') { if (cp) { clearEnemies(); openVault(true); P.pos.set(0, 0, -9); P.yaw = 0; P.mode = 'walk'; } say('Paraları topla. Elması alınca polis dalar, onu sona bırak.', 5); }
  if (n === 'escape') { callSwat(); if (cp) { clearEnemies(); P.pos.set(0, 0, -17); P.yaw = Math.PI; P.mode = 'walk'; G.wave = 3; } slot('rifle'); say('Çıkış geldiğin yol: salonun ortasından yukarı kancalan.', 5); }
  if (n === 'getaway') { slot('grapple'); heli.g.position.set(160, 95, 230); if (cp) { clearEnemies(); P.pos.set(0, ROOF + .1, 2); P.yaw = Math.PI; P.mode = 'walk'; } spawn('swat', [[-13, 18], [13, -10]].concat([[-13, -14], [14, 8]]).slice(0, 1 + (L.r > 0) + L.d), 1, true); say('Yaklaşıyorum. Kancayı helikoptere at!', 4); }
  if (n === 'exit') { P.mode = 'exit'; G.alarmOn = false; clearEnemies(); setMusic(1); say('İyi iş. Gidiyoruz.', 4); sfx('win'); }
}
const spawnRoof = () => spawn('guard', [[-12, 6], [10, 9], [-4, -10]], 1, false);
function callSwat() { if (G.swat) return; G.swat = true; G.wave = .5; police.g.visible = true; say('Polis kapıda!', 3); }
function swatWave() { const L = level(); if (!bank.colliders.front.off) { bank.colliders.front.off = true; bank.front.userData.v = 1; nav[0].build(); sfx('boom'); shake(.5); for (let i = 0; i < 3; i++) fx.smoke(V((i - 1) * 1.6, 2, 20), 4, 2.4, 0xcbb9a8, .6, 1, 2, 1.5); } const n = Math.min(2 + (L.r > 1) + (L.d > 0), L.swat - alive().length); G.wn = (G.wn || 0) + 1; for (let i = 0; i < n; i++) G.enemies.push(new Enemy(L.d && !i && G.wn % (4 - L.d) === 0 ? 'heavy' : 'swat', (i - 1) * 2.2, 30 + i, 0, true)); }
function openVault(quick) { bank.colliders.door.off = true; nav[0].build(); const d = bank.door; if (quick) { d.position.set(-3.2, .35, -9); d.rotation.set(-1.45, 0, .4); } else d.userData.v = { v: V(-5.5, 5, 9), w: V(-3.2, .6, .8) }; }
function die() { G.deaths++; G.state = 'dead'; quiet(); setMusic(0); sfx('lose'); document.exitPointerLock?.(); setTimeout(() => ui.dead(G.total), 900); }
export function retry() { const c = G.cp || { n: isJet() || isTren() ? 'dive' : 'roof', loot: [], total: 0, clock: 0 }; G.loot = [...c.loot]; G.total = c.total; G.clock = Math.max(c.clock, 45); Object.assign(P, { hp: 100, mag: 30, res: Math.max(P.res, 120), rel: 0 }); P.vel.set(0, 0, 0); G.zip = null; site().loot.forEach(l => { l.taken = G.loot.includes(l); l.mesh.visible = !l.taken; }); G.next = null; G.bombs.forEach(b => b.m.removeFromParent()); G.bombs = []; P.duck = input.duck = false; G.state = 'play'; ui.hud(true); mis()?.retry?.(); phase(c.n, true); }
function finish() {
  G.state = 'done'; quiet(); document.exitPointerLock?.(); const old = rankIx(), cut = RANKS[old].cut, bonus = [['Soygun tamam', 100]], df = DIFF[level().d]; if (df.rep) bonus.push([`${df.n} zorluk`, df.rep]); mis()?.bonus?.(bonus); if (!G.deaths) bonus.push(['Hiç yakalanmadın', 25]); if (G.loot.length === site().loot.length) bonus.push(['Geride bir şey bırakmadın', 35]); if (G.heads > 3) bonus.push([`${G.heads} kafa vuruşu`, 15]); const rep = bonus.reduce((a, b) => a + b[1], 0);
  const mine = Math.round(G.total * cut); save.rep += rep; save.cash += mine; save.done++; save.best = Math.max(save.best, G.total); store(); setMusic(0); ui.result({ loot: G.loot, total: G.total, cut, mine, rep, bonus, old, now: rankIx(), time: G.time });
}
export function toMenu() { G.state = 'menu'; quiet(); setMusic(0); resetWorld(); ui.hud(false); document.exitPointerLock?.(); office.boss(isBoss()); }
export function pause(on) { if (on && G.state !== 'play' || !on && G.state !== 'pause') return; G.state = on ? 'pause' : 'play'; ui.pause(on); suspend(on); if (on) { document.exitPointerLock?.(); for (const k in keys) keys[k] = false; input.fire = input.aim = false; } }


/* ---------- Jet görevi ---------- */
const JOBJ = { intro: '', dive: 'Jetin üstüne dal', cling: 'Kokpit camını kır', pit: 'Kabin kapısını aç', cabin: 'Muhafızları indir', gem: 'Elması al', zipbag: 'Çantayı kapat', door: 'Kapıyı aç ve çık', fall: 'Uçağına kancalan', exit: '' };
const diveTo = () => isTren() ? train.LAND : !isJet() ? LAND : G.phase === 'fall' ? belly() : TOP;
function jetPhase(n, cp) {
  G.phase = n; G.pt = 0; ui.objective(JOBJ[n]); const L = level(), c = jet.cargo; if (['dive', 'pit', 'cabin', 'gem', 'fall'].includes(n)) G.cp = { n, loot: [...G.loot], total: G.total, clock: 0 };
  const room = (x, z, yaw) => { P.mode = 'walk'; P.pos.set(x, JY + .02, z); P.vel.set(0, 0, 0); P.yaw = yaw; P.pitch = 0; slot('rifle'); }, broken = () => { jet.shield.visible = false; }, opened = () => { jet.pitO = 1.9; jet.cPit.off = true; nav[2].build(); G.alarmOn = true; };
  if (n === 'intro') { P.mode = 'cine'; c.rotation.set(0, 0, 0); say('Hedef altımızda. Özel jet, yanında iki savaş uçağı var. Mavi Ay elması arka odada.', 5); }
  if (n === 'dive') { P.mode = 'dive'; if (cp) { clearEnemies(); c.position.set(-30, JY + 645, 255); P.pos.copy(c.position).add(V(0, -2, 15)); } P.vel.set(0, -18, -16); P.yaw = Math.atan2(-(TOP.x - P.pos.x), -(TOP.z - P.pos.z)); P.pitch = -1.12; slot('grapple'); }
  if (n === 'cling') { c.position.set(-60, JY + 420, 420); say('Tuttun! Ön cam zayıf, kır onu.', 3.5); }
  if (n === 'pit') { clearEnemies(); if (cp) { broken(); room(0, -15.3, Math.PI); } spawn('guard', [[0, -11], [0, -5], [-.5, 1], [.5, 4], [0, 6.6], [.5, -8], [-.5, -2], [0, 2.5], [.5, 5.5], [0, -9.5], [0, 7]].slice(0, L.guards), 2, false); G.need = alive().length; say('Pilotlar sana karışmaz. Kabine geç.', 3.5); slot('rifle'); }
  if (n === 'cabin') { if (cp) { broken(); clearEnemies(); room(0, -15.6, Math.PI); spawn('guard', [[0, -7], [0, -3], [-.5, 1], [.5, 4], [0, 6.6], [.5, -5], [-.5, -1], [0, 2.5], [.5, 5.5], [0, -1.8], [0, 7]].slice(0, L.guards), 2, true); G.need = alive().length; } opened(); G.enemies.forEach((e, i) => { e.on = true; e.react += .5 + i * .35; }); setMusic(2); }
  if (n === 'gem') { if (cp) { broken(); opened(); clearEnemies(); room(0, 6, Math.PI); } say('Kabin temiz. Masalardaki parayı da al, elması sona bırak.', 4.5); }
  if (n === 'zipbag') { G.wave = 1.4; }
  if (n === 'door') { slot('rifle'); ui.toast('Takviye geliyor'); say('Sağdaki kapıyı aç. Ben aşağıda bekliyorum.', 4); }
  if (n === 'fall') { G.alarmOn = false; clearEnemies(); if (cp) { P.pos.set(6, JY + .5, 12); jet.open = 3; jet.door.visible = false; jet.cDoor.off = true; } P.mode = 'dive'; P.vel.set(9, -4, 9); c.position.set(40, JY - 420, -40); c.rotation.set(0, 0, 0); P.yaw = Math.atan2(-(c.position.x - P.pos.x), -(c.position.z - P.pos.z)); P.pitch = -1.2; slot('grapple'); setMusic(1); say('Aşağıdayım, kancayı bana at!', 4); }
  if (n === 'exit') { P.mode = 'exit'; say('Yakaladın. Eve dönüyoruz.', 4); sfx('win'); }
}
function jetIntro(dt) { const k = G.pt, c = jet.cargo; c.position.set(-30 + Math.sin(k * .6) * .6, JY + 645 + Math.sin(k) * .5, 290 - k * 7); P.pos.copy(c.position).add(V(.2, -2.02, lerp(9.6, 12.4, smooth(clamp(k / 4, 0, 1))))); hero.root.rotation.set(0, Math.PI, 0); heroAt(P.pos); if (k > 5.4 || (k > .8 && (input.fire || keys.KeyE || keys.Space || input.use))) { input.fire = false; P.pos.z += 2.5; phase('dive'); } }
function jetIntroCam() { const k = G.pt, c = jet.cargo.position, a = .62 - k * .13; cam.position.set(c.x + Math.sin(a) * 27, c.y + 1.5 + k * .5, c.z + 9 + Math.cos(a) * 21); cam.lookAt(c.x, c.y - .5, c.z + 5); fov(54, 1); }
function jetHook() {
  if (!diving()) return null; const D0 = diveTo(), D = P.pos.distanceTo(D0); if (D > (G.phase === 'fall' ? 200 : 190) || P.pos.y < D0.y - 30) return null;
  return G.phase === 'fall' ? { at: belly(), kind: 'heli' } : { at: TOP.clone(), path: [TOP.clone().add(V(0, .05, 0))], kind: 'roof' };
}
function jetAct(add, R) {
  const F = G.phase; if (F === 'cling') return { label: 'Camı kır', hold: .7, act: jetSmash }; if (P.mode !== 'walk') return null; if (F === 'zipbag') return { label: 'Çantayı kapat', hold: .5, act: () => { sfx('place'); phase('door'); } };
  if (F === 'pit') add(V(0, JY + 1.2, -14), 2.4, 'Kapıyı aç', .35, () => { sfx('door'); shake(.15); phase('cabin'); }); if (F === 'door' && !jet.open) add(V(2.9, JY + 1.4, 10.4), 2.6, 'Kapıyı aç', .9, jetOpen);
  for (const l of jet.loot) if (!l.taken && (l.kind !== 'diamond' || F === 'gem')) add(l.pos, 2.3, l.kind === 'diamond' ? (jet.case.visible ? 'Vitrini kır' : 'Elması al') : `${l.name} al`, l.kind === 'diamond' ? .5 : .28, () => { if (l.kind === 'diamond' && jet.case.visible) { jet.case.visible = false; sfx('glass'); fx.burst(l.pos, 24, 0xdff2ff, 3.5, .07, null, JY + .95, 2); } else take(l); });
  return R.sort((a, b) => a.s - b.s)[0] || null;
}
function jetSmash() { sfx('glass'); shake(.4); jet.shield.visible = false; for (let i = 0; i < 46; i++) { const s = .06 + Math.random() * .2; fx.bit(V((Math.random() - .5) * 3, JY + 3.6 + Math.random(), -19.5 + Math.random() * 2), V((Math.random() - .5) * 4, 1 + Math.random() * 3, 8 + Math.random() * 14), [s, .012, s * .7], 0xcfe0f0, 1.6, 9); } G.zip = { kind: 'drop', at: TOP, path: [V(0, JY + 4.4, -18.1), V(0, JY + .9, -16.1)], t: 1, i: 0, sp: 6 }; P.mode = 'walk'; P.yaw = Math.PI; P.pitch = -.05; phase('pit'); }
function jetOpen() { jet.open = .001; jet.cDoor.off = true; jet.panel.material.map = jet.panel.material.emissiveMap = jet.pT[1]; sfx('boom'); sfx('door'); shake(.8); for (let i = 0; i < 40; i++) fx.bit(V((Math.random() - .5) * 4, JY + .6 + Math.random() * 1.6, 9 + Math.random() * 5), V(8 + Math.random() * 12, Math.random() * 2, (Math.random() - .2) * 6), [.16, .004, .075], i % 2 ? 0x86a86e : 0xf0e4c6, 2, 1); ui.objective('Atla!'); }
function jetTick(dt, t, A) {
  const F = G.phase; if (F === 'cabin') { ui.objective(`${JOBJ.cabin} ${G.need - A.length}/${G.need}`); if (!A.length) phase('gem'); } if (F === 'zipbag' || F === 'door') { G.wave -= dt; if (G.wave < 0 && G.wave > -50) { G.wave = -99; const r = level().r + level().d * 2; spawn('guard', [[0, -12], [-.5, -10], [.5, -8], [0, -6], [.5, -11], [-.5, -7]].slice(0, 2 + (r > 1) + (r > 3) + (r > 5)), 2, true); } }
  if (jet.open && F === 'door') { const d = V(3.4 - P.pos.x, 0, 11.5 - P.pos.z), D = d.length(); if (D < 5) { const m = P.pos.y; move(P.pos, d.multiplyScalar(2.2 / (D || 1)), dt, .35, 1.8); P.pos.y = m; } shake(.12); if (Math.random() < dt * 30) fx.smoke(V(1 - Math.random() * 3, JY + .5 + Math.random() * 2, 9 + Math.random() * 5), 1, .8, 0xe8dcd4, .22, .1, .5); if (P.pos.x > 2.85) { P.pos.x = 5.5; phase('fall'); } }
  if (F === 'cling') { shake(.08); P.pos.copy(TOP); P.vel.set(0, 0, 0); } if (F === 'fall' || F === 'exit') { const k = Math.max(0, (F === 'exit' ? 6 : 0) + G.pt - 3), g = jet.group; g.rotation.z = Math.min(.5, k * .05); g.rotation.x = Math.min(.1, k * .01); g.position.x = -k * k * .6; g.position.z = -k * 3; if (Math.random() < dt * 20 && F === 'fall') fx.smoke(V(g.position.x + 3, g.position.y + 1.5, g.position.z + 13), 1, 4, 0xe8d8d4, .3, .5, 1.2); }
  if (F === 'fall') jet.cargo.position.y = JY - 420 + Math.sin(t) * .6;
  if (['pit', 'cabin', 'gem', 'zipbag', 'door'].includes(F) && !G.zip && P.pos.y < JY - 3) { P.pos.set(0, JY + .1, 9.5); P.vel.set(0, 0, 0); }
}
const jetMark = () => ({ dive: V(0, JY + 5, -17), cling: V(0, JY + 3.9, -19.6), pit: V(0, JY + 1.3, -14), gem: P.pos.z < 7.5 ? V(0, JY + 1.5, 8) : V(0, JY + 1.75, 13.3), door: V(2.9, JY + 1.4, 11.4), fall: belly() });

/* ---------- Oyuncu eylemleri ---------- */
let shakeA = 0; const shake = a => { shakeA = Math.max(shakeA, a); };
export function slot(n) { if (P.slot === n || P.rel > 0 && n !== 'rifle' && (P.rel = 0, vm.rel = 0, 0)) return; P.slot = n; vm.set(n); ui.slot(n); }
const look = () => V(-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch));
function hookTarget() { // kancanın tutunacağı yer
  if (isJet()) return jetHook(); const o = cam.position, d = look(), ok = (p, deg, max) => { tmp.subVectors(p, o); const D = tmp.length(); return D < max && tmp.dot(d) / D > Math.cos(deg * Math.PI / 180); };
  if (G.phase === 'dive') { const A = diveTo(), D = P.pos.distanceTo(A); return D < 190 && P.pos.y > A.y + 4 ? { at: A.clone().add(V(0, .5, 0)), path: [A.clone()], kind: 'roof' } : null; }
  if (G.phase === 'getaway' && G.pt > 2.5) { const h = heli.g.position.clone().add(V(0, -1.8, 0)); if (ok(h, 13, 75)) return { at: h, kind: 'heli' }; }
  if (inB(P.pos)) { if (bank.colliders.sky.off && Math.hypot(P.pos.x, P.pos.z - 10) < 13 && P.pos.z > -5 && (d.y > .3 || G.phase === 'escape' && P.ground)) return { at: V(0, ROOF + .4, 4.9), path: [V(clamp(P.pos.x, -3, 3), 10, clamp(P.pos.z, 6, 14)), V(0, ROOF + 1, 6), V(0, ROOF + .1, 3.2)], kind: 'sky' }; }
  const s = P.fp > .5 ? 0 : 3.4, h = rayBoxes(tmp.copy(o).addScaledVector(d, s).clone(), d, 75, col); if (!h || h.t < 2) return null; const p = o.clone().addScaledVector(d, s + h.t), n = V(h.nx, h.ny, h.nz);
  if (isTren() && inside(P.pos)) return null;
  if (isCity() && !inB(P.pos) && P.pos.y < ROOF - .5 && Math.abs(p.x) < 19.3 && p.z > -24.3 && p.z < 26.2) { // bankanın neresine tutunursa tutunsun çatıya çıkar
    const L = h.nz > 0 || h.ny ? V(clamp(p.x, -17, 17), 0, 24.2) : h.nz < 0 ? V(clamp(p.x, -17, 17), 0, -22.4) : V(h.nx * 17.4, 0, clamp(p.z, -22, 24)), U = V(L.x + h.nx * 3, ROOF + 1.9, L.z + (h.nx ? 0 : h.nz < 0 ? -3 : 3)); return { at: V(U.x - (h.nx ? h.nx : 0), ROOF + 1, U.z), path: [U, L.setY(ROOF + .1)], kind: 'wall' }; }
  if (!inB(P.pos) && !h.ny && h.box.y1 - p.y < 26 && (h.nx ? h.box.x1 - h.box.x0 : h.box.z1 - h.box.z0) > .95) { const T = h.box.y1; return { at: V(p.x, T, p.z), path: [V(p.x + n.x * .7, T + 1.1, p.z + n.z * .7), V(p.x - n.x, T + .1, p.z - n.z)], kind: 'wall' }; } return { at: p, path: [h.ny > 0 ? p.clone().add(V(0, .1, 0)) : p.clone().addScaledVector(n, .8).add(V(0, -1.6, 0))], kind: 'pt' };
}
function useHook() { if (G.zip || P.cd > 0 || P.mode === 'exit') return; const h = hookTarget(); P.cd = .5; sfx('hook'); if (!h) { ui.toast(diving() ? 'Biraz daha yaklaş' : 'Kanca tutunacak yer bulamadı'); return; } G.zip = { ...h, t: 0, i: 0, sp: 8 }; }
function shoot() {
  if (P.rel > 0 || P.cd > 0 || vm.sw < 1) return; if (P.mag <= 0) { sfx('empty'); P.cd = .25; reload(); return; } P.mag--; P.cd = .095; P.shotT = 0; sfx('shot'); vm.kick = 1; vm.flash.visible = true; vm.flash.rotation.z = Math.random() * 6; G.fl = .045; P.ry += .0085 * (input.aim ? .7 : 1); P.rx += (Math.random() - .5) * .007;
  const sp = (input.aim ? .003 : .016) + Math.min(.02, Math.hypot(P.vel.x, P.vel.z) * .0022), d = look().add(V((Math.random() - .5) * sp * 2, (Math.random() - .5) * sp * 2, (Math.random() - .5) * sp * 2)).normalize(), s = P.fp > .5 ? 0 : G.camD * .95, o = cam.position.clone().addScaledVector(d, s);
  const right = V(Math.cos(P.yaw), 0, -Math.sin(P.yaw)), mz = P.fp > .5 ? cam.position.clone().addScaledVector(look(), .9).addScaledVector(right, input.aim ? 0 : .13).add(V(0, input.aim ? -.09 : -.13, 0)) : hero.J.gun.getWorldPosition(V()).addScaledVector(look(), .8); flashL.position.copy(mz); if (P.fp < .5) fx.flash(mz, .7);
  let h = rayBoxes(o, d, 220, col); if (h?.box.tag === 'glass') { fx.impact(o.clone().addScaledVector(d, h.t), V(h.nx, h.ny, h.nz), 'glass'); h = rayBoxes(o, d, 220, col, 'glass'); } let T = h ? h.t : 120, who = null, head = false;
  for (const e of G.enemies) if (e.hp > 0) { const p = e.pos, a = TOUCH ? .1 : .02, r = rayBoxes(o, d, T, [{ x0: p.x - .34 - a, x1: p.x + .34 + a, y0: p.y, y1: p.y + 1.5, z0: p.z - .34 - a, z1: p.z + .34 + a }, { x0: p.x - .22 - a, x1: p.x + .22 + a, y0: p.y + 1.5, y1: p.y + 2, z0: p.z - .22 - a, z1: p.z + .22 + a, head: 1 }]); if (r) { T = r.t; who = e; head = !!r.box.head; } }
  const B = G.boss; if (B?.hp > 0) { const r = rayBoxes(o, d, T, B.boxes()); if (r) { T = r.t; who = null; const at = o.clone().addScaledVector(d, T); fx.tracer(mz, at); fx.burst(at, 5, [0xfff0d0, 0xffc97a], 4, .05); B.hurt(34); return; } }
  const at = o.addScaledVector(d, T); fx.tracer(mz, at); mis()?.shot?.(); if (who) { fx.burst(at, 5, [0xfff0d0, 0xffc97a], 3, .035); who.hurt(head ? 105 : 34, head, d); } else if (h) fx.impact(at, V(h.nx, h.ny, h.nz), h.box.tag); G.enemies.forEach(e => { if (e.hp > 0 && e.lvl === lvlOf(P.pos.y) && e.pos.distanceTo(P.pos) < 45) e.on = true; });
  fx.bit(mz.clone().addScaledVector(look(), -.5), right.clone().multiplyScalar(2 + Math.random()).add(V(0, 2, 0)), P.fp > .5 ? [.006, .006, .017] : [.018, .018, .045], 0xe0a93f, 1, 14, P.pos.y + .01);
}
export function reload() { if (P.rel > 0 || P.mag >= 30 || P.slot !== 'rifle') return; if (P.res <= 0) { P.res = 30; ui.toast('Son şarjör'); } P.rel = .0001; sfx('reload'); }
function interact() { // yakındaki eylem
  const p = P.pos, d = look(), R = []; const add = (pos, r, label, hold, act) => { tmp.subVectors(pos, V(p.x, p.y + 1.5, p.z)); const D = tmp.length(); if (D < r) { const f = tmp.dot(d) / D; if (f > .55 || D < 1.1) R.push({ label, hold, act, s: D - f * 2 }); } };
  if (isJet()) return G.zip ? null : jetAct(add, R);
  if (P.mode !== 'walk' || G.zip) return null; const ma = mis()?.act?.(add, R); if (ma) return ma; if (isTren()) return R.sort((a, b) => a.s - b.s)[0] || null;
  if (G.phase === 'glass' || G.phase === 'roof' && !alive().length) { if (p.y > 11 && Math.abs(p.x) < 6 && Math.abs(p.z - 10) < 7.2) return { label: 'Camı kır', hold: .55, act: smash }; }
  if (G.phase === 'vault') add(V(0, 1.6, -11.8), 3, 'Patlayıcı yerleştir', 1.1, plant);
  if (bank.colliders.door.off || G.job === 'muze') for (const l of bank.loot) if (!l.taken && !(l.kind === 'diamond' && G.job === 'muze' && G.phase !== 'crown')) add(l.pos, l.kind === 'diamond' ? 2.6 : 2.3, l.kind === 'diamond' ? (bank.case.visible ? 'Vitrini kır' : l.get || 'Elması al') : `${l.name} al`, l.kind === 'diamond' ? .5 : .28, () => l.kind === 'diamond' && bank.case.visible ? crack() : take(l));
  for (const k of bank.packs) if (!k.used && (k.kind === 'ammo' || P.hp < 95)) add(k.pos, 1.9, k.kind === 'med' ? 'İyileş' : 'Cephane al', .5, () => { k.used = true; k.mesh.visible = false; sfx('pick'); if (k.kind === 'med') { P.hp = Math.min(100, P.hp + 60); ui.toast('+60 can'); } else { P.res += 90; ui.toast('+90 mermi'); } });
  return R.sort((a, b) => a.s - b.s)[0] || null;
}
function smash() { sfx('glass'); shake(.25); bank.skylight.visible = false; bank.colliders.sky.off = true; for (let i = 0; i < 90; i++) { const a = V((Math.random() - .5) * 8, ROOF + .4, 10 + (Math.random() - .5) * 10), s = .08 + Math.random() * .3; fx.bit(a, V((Math.random() - .5) * 2, Math.random() * 2 - 1, (Math.random() - .5) * 2), [s, .012, s * (.4 + Math.random() * .7)], 0xffe2c4, 3.2, 13, .03); } const c = V(clamp(P.pos.x, -2.6, 2.6), P.pos.y, clamp(P.pos.z, 7, 13)); G.zip = { kind: 'drop', path: [c.clone().add(V(0, 1.2, 0))], t: 1, i: 0, sp: 7, at: c }; P.yaw += angDelta(P.yaw, 0) * .999; phase('lobby'); }
function plant() { P.charges--; ui.ammo(P); sfx('place'); const m = G.charge = new THREE.Mesh(geo('charge'), mats.cloth); m.scale.setScalar(2); m.position.set(0, 1.75, -11.18); scene.add(m); phase('fuse'); G.fuse = 4.2; say('Dört saniye. Geri çekil!', 3); slot('rifle'); }
function explode() { const o = V(0, 2, -11.4), d = P.pos.distanceTo(o); G.charge.removeFromParent(); sfx('boom'); shake(clamp(1.3 - d / 22, .3, 1)); flashL.position.copy(o).add(V(0, 0, 1.5)); G.fl = .3; G.flI = 900; for (let i = 0; i < 5; i++) fx.flash(o.clone().add(V((i - 2) * .7, Math.random(), .5)), 5); fx.smoke(o, 14, 3.2, 0x6d6060, .75, 1.6, 3.2, 3); fx.burst(o, 50, [0x9aa0ac, 0x4a2418, 0xd6a643], 10, .16, V(0, 0, 1), .05, 3); for (let i = 0; i < 60; i++) fx.bit(o.clone().add(V((Math.random() - .5) * 3, Math.random() * 2, -1.5)), V((Math.random() - .5) * 5, 3 + Math.random() * 4, 2 + Math.random() * 7), [.16, .004, .075], 0x86a86e, 4.5, 2.4, .03); if (d < 6) damage(55 * (1 - d / 7), o); openVault(); if (P.hp > 0) { phase('loot'); G.enemies.forEach(e => e); } }
function crack() { bank.case.visible = false; sfx('glass'); fx.burst(V(0, 1.4, -20.4), 24, 0xdff2ff, 3.5, .08, null, .95, 2); }
function take(l) { l.taken = true; l.mesh.visible = false; G.loot.push(l); G.total += l.value; slot('bag'); G.bagT = 1.5; if (isJet() && l.kind === 'diamond') { setTimeout(() => vm.addLoot(l.mesh, G.loot.length - 1), 160); ui.gain(l.value, true); sfx('diamond'); phase('zipbag'); return; } setTimeout(() => vm.addLoot(l.mesh, G.loot.length - 1), 160); ui.gain(l.value, l.kind === 'diamond'); sfx(l.kind === 'diamond' ? 'diamond' : 'cash'); if (l.kind === 'diamond') { G.bagT = 2.2; G.next = [mis()?.after || 'escape', 1.6]; } }
function press() { if (P.slot === 'grapple') useHook(); else if (P.slot === 'bag') slot('rifle'); else if (P.slot === 'charge') { const a = interact(); if (a && G.phase === 'vault') a.act(); else ui.toast('Patlayıcı yalnızca kasa kapısında işe yarar'); } }

/* ---------- Kare ---------- */
function heroAt(p) { hero.root.position.copy(p); }
function drawRope(a, b) { rope.visible = true; rope.position.copy(a).lerp(b, .5); rope.scale.z = a.distanceTo(b); rope.lookAt(b); const c = rope.userData.claw; c.visible = true; c.position.copy(b); c.lookAt(a); }
export function frame(dt) {
  G.t += dt; const t = G.t; city.update(dt, t); heli.spin(dt, t); if (isJet() && jet.group.visible) jet.update(dt, t);
  if (G.state === 'menu') { office.update(dt, t); renderer.info.reset(); renderer.clear(); if (composer) { G.r1.scene = office.scene; G.r1.camera = office.cam; G.r2.enabled = false; grade.uniforms.blur.value = grade.uniforms.hurt.value = grade.uniforms.red.value = 0; bloom.strength = .3; composer.render(dt); } else renderer.render(office.scene, office.cam); return; }
  if (G.state === 'load') return; if (composer) { G.r1.scene = scene; G.r1.camera = cam; }
  if (G.state === 'play') step(dt, t); else if (G.state === 'dead') { P.pitch = damp(P.pitch, -.4, 2, dt); G.deadY = damp(G.deadY ?? 0, -1.2, 3, dt); G.sh2 = 0; G.enemies.forEach(e => e.update(dt, t)); fx.update(dt); camera(dt, t); } else if (G.state === 'done') { exitCam(dt, t); fx.update(dt); } if (G.state !== 'dead') G.deadY = 0;
  // ışık durumu
  G.alarm = damp(G.alarm, G.alarmOn ? 1 : 0, 2, dt); const ins = inside(cam.position) ? 1 : 0, JT = isJet(), TH = G.th; G.ins = damp(G.ins || 0, ins, 5, dt); const pul = .55 + .45 * Math.sin(t * 5), al = G.alarm * pul;
  const dim = isTren() ? 1 - train.dark * .55 : 1; scene.environmentIntensity = lerp(.62, .2, G.ins) * TH.env * dim; hemi.intensity = lerp(.95, .42, G.ins) * TH.hemi * dim; sun.intensity = TH.sunI * (isTren() ? 1 - train.dark : 1); scene.fog.density = JT || isTren() ? TH.den : P.mode === 'dive' || P.mode === 'exit' || P.mode === 'cine' ? .00042 : TH.den; renderer.toneMappingExposure = lerp(1.0, 1.2, G.ins) * TH.exp;
  const vis = JT ? G.phase !== 'exit' : P.pos.y < 60; for (const l of lights) { const k = l.userData.k; l.intensity = vis ? l.userData.i * (k === 'r' ? al * 1.35 : k === 'c' ? 1.6 : 1.35 - G.alarm * .3) : 0; } G.fl = Math.max(0, (G.fl || 0) - dt); flashL.intensity = G.fl > 0 ? (G.flI || 26) : 0; if (!G.fl) { G.flI = 0; vm.flash.visible = false; }
  M.alarm.emissiveIntensity = al * 5; M.warm.emissiveIntensity = 1.6 - G.alarm * .7; bank.beamMat.opacity = G.alarm * .13; bank.beacons.forEach((b, i) => { b.rotation.y = t * 4 + i * 1.3; b.visible = G.alarm > .02 && vis; }); bank.shaft.material.opacity = .05 * (1 - G.alarm * .4); police.tick(t);
  sun.target.position.copy(P.pos); if (P.mode === 'dive' || P.mode === 'cine') sun.target.position.lerp(V(0, JT ? JY : 0, 0), .6); const ext = JT ? (inJet(P.pos) ? 30 : 60) : P.pos.y > 60 ? 170 : P.pos.y > 9 ? 55 : 34, sc = sun.shadow.camera; if (sc.right !== ext) { sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.far = 620; sc.near = 1; sc.updateProjectionMatrix(); } const tx = ext * 2 / q.sh; sun.target.position.set(Math.round(sun.target.position.x / tx) * tx, Math.round(sun.target.position.y / tx) * tx, Math.round(sun.target.position.z / tx) * tx); sun.position.copy(sun.target.position).addScaledVector(SUN, 300); sun.target.updateMatrixWorld();
  if (save.quality !== 'yuksek') { sun.shadow.autoUpdate = false; if ((G.fr = (G.fr || 0) + 1) % 2) sun.shadow.needsUpdate = true; }
  sky.dome.position.copy(cam.position); city.sea.position.x = cam.position.x * 0; render(dt);
}
function render(dt) {
  if (G.skip) return;
  const fp = P.fp > .6 && P.mode !== 'exit' && P.hp > 0; hero.root.visible = !fp && !(P.fp > .25 && P.fp <= .6); renderer.info.reset();
  if (composer) { G.r2.enabled = fp; const sp = P.mode === 'dive' || G.zip ? clamp(P.vel.length() / 60, 0, 1) : 0, u = grade.uniforms; u.blur.value = damp(u.blur.value, P.mode === 'dive' || G.zip ? sp * .8 : 0, 6, dt); u.hurt.value = Math.max(0, 1 - P.hurtT * 1.6) * .9 + (P.hp < 35 && P.hp > 0 ? .45 : 0); u.red.value = G.alarm * G.ins; bloom.strength = .34; composer.render(dt); }
  else { renderer.clear(); renderer.render(scene, cam); if (fp) { renderer.clearDepth(); renderer.render(vm.scene, vm.cam); } }
}
function step(dt, t) {
  G.time += dt; G.pt += dt; P.cd -= dt; P.hurtT += dt; P.shotT += dt; const L = level();
  const mx = clamp((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + input.x, -1, 1), my = clamp((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + input.y, -1, 1), sprint = keys.ShiftLeft || keys.ShiftRight || input.sprint, jump = keys.Space || input.jump;
  P.ry = damp(P.ry, 0, 9, dt); const rc = P.ry * dt * 14; P.pitch = clamp(P.pitch + rc * .8, -1.45, 1.45); P.yaw += P.rx * dt * 9; P.rx = damp(P.rx, 0, 9, dt);
  const fwd = V(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)), right = V(-fwd.z, 0, fwd.x), F = G.phase; let pose = 'idle', lines = false;
  /* --- hareket kipleri --- */
  P.duck = P.mode === 'walk' && !G.zip && (!!keys.KeyC || !!input.duck || P.duck && near(P.pos, .35).some(b => P.pos.x + .33 > b.x0 && P.pos.x - .33 < b.x1 && P.pos.z + .33 > b.z0 && P.pos.z - .33 < b.z1 && b.y0 > P.pos.y + .9 && b.y0 < P.pos.y + 1.78)); P.dk = damp(P.dk, P.duck ? 1 : 0, 12, dt); if (G.bombs.length) bombs(dt);
  if (F === 'intro' && isJet()) jetIntro(dt);
  else if (F === 'intro') { const k = G.pt, h = heli.g; const I = G.th.intro; h.position.set(I[0] - k * 2, I[1], I[2] - k * 9); h.rotation.set(-.12, .2, .05); P.pos.copy(h.position).add(V(-1.9, -1.9, .4)); P.yaw = .2; hero.root.rotation.set(0, 1.2, 0); heroAt(P.pos); if (k > 5.2 || (k > .8 && (input.fire || keys.KeyE || keys.Space || input.use))) { input.fire = false; phase('dive'); } }
  else if (G.zip) { zip(dt); pose = (P.pos.y > 60 || diving()) && !inside(P.pos) ? 'sky' : 'hook'; lines = P.vel.length() > 22; }
  else if (P.mode === 'dive') {
    const D0 = diveTo(), tgt = V(D0.x, 0, D0.z).sub(V(P.pos.x, 0, P.pos.z)), left = Math.max(.6, (P.pos.y - D0.y - 28) / 62); tgt.multiplyScalar(1 / left).clampLength(0, 70); const want = fwd.clone().multiplyScalar(36 + my * 12).addScaledVector(right, mx * 30).lerp(tgt, .72), vy = sprint ? -98 : -58; P.vel.x = damp(P.vel.x, want.x, 1.6, dt); P.vel.z = damp(P.vel.z, want.z, 1.6, dt); P.vel.y = damp(P.vel.y, vy, .9, dt); P.pos.addScaledVector(P.vel, dt); pose = sprint ? 'dive' : 'sky'; lines = true;
    if (isJet() || isTren()) { if (P.pos.y < D0.y - (isTren() ? 2 : 45)) { ui.toast('Kanca kaçtı, bir daha'); phase(F, true); } }
    else if (P.pos.y < 62) { P.mode = 'chute'; sfx('chute'); phase('street'); P.vel.y *= .3; ui.toast('Kanca kaçtı, paraşüt açıldı'); } }
  else if (P.mode === 'chute') { const w = fwd.clone().multiplyScalar(6 + my * 6).addScaledVector(right, mx * 6); P.vel.x = damp(P.vel.x, w.x, 2, dt); P.vel.z = damp(P.vel.z, w.z, 2, dt); P.vel.y = damp(P.vel.y, -11, 3, dt); pose = 'hang'; const r = move(P.pos, P.vel, dt, .35, 1.8); chute.visible = true; chute.position.copy(P.pos).add(V(0, 3.6, 0)); if (r.g) { P.mode = 'walk'; chute.visible = false; sfx('land'); if (P.pos.y > 11 && P.pos.y < 13 && Math.abs(P.pos.x) < 19 && P.pos.z > -24 && P.pos.z < 26) phase('roof'); } }
  else if (P.mode === 'walk') walk(dt, mx, my, sprint, jump, fwd, right);
  else if (P.mode === 'exit') { exit(dt); pose = 'hang'; lines = false; }
  P.fp = damp(P.fp, inside(P.pos) && P.mode === 'walk' && (isJet() || P.pos.y < 9.9) ? 1 : 0, 9, dt);
  /* --- görev --- */
  const A = alive(); if (isJet()) jetTick(dt, t, A); mis()?.tick(dt, t, A);
  if (F === 'roof') { ui.objective(A.length ? `${OBJ.roof} ${3 - A.length}/3` : OBJ.glass); if (!A.length) { phase('glass'); say('Temiz. Tavan camını kır ve içeri atla.', 4); } }
  if (F === 'street' && isCity() && P.mode === 'walk' && P.pos.y > 11.3 && Math.abs(P.pos.x) < 19 && P.pos.z > -24 && P.pos.z < 26) phase('roof');
  if (F === 'lobby') { ui.objective(`${OBJ.lobby} ${G.need - A.length}/${G.need}`); if (!A.length) phase('vault'); }
  if (F === 'fuse') { const o = Math.ceil(G.fuse * (G.fuse < 2 ? 5 : 2)); G.fuse -= dt; if (Math.ceil(G.fuse * (G.fuse < 2 ? 5 : 2)) !== o) sfx('beep'); ui.objective(`Uzaklaş! ${Math.max(0, G.fuse).toFixed(1)}`); if (G.fuse <= 0) explode(); }
  if (F === 'escape' && P.pos.y > 11.3 && P.mode === 'walk' && !G.zip) phase('getaway');
  if (G.next) { G.next[1] -= dt; if (G.next[1] < 0) { const n = G.next[0]; G.next = null; phase(n); } }
  if (G.alarmOn && !G.swat && isCity()) { G.clock -= dt; if (G.clock <= 0) { G.clock = 0; callSwat(); } } if (G.swat && !['getaway', 'exit'].includes(F)) { G.wave -= dt; if (G.wave < 0) { G.wave = 9 - L.r; if (A.length < L.swat) swatWave(); } }
  if (F === 'getaway') { const h = heli.g, to = isTren() ? V(9, 15 + Math.sin(t * 1.3) * .5, -4) : V(17, 28 + Math.sin(t * 1.3) * .5, 38), k = smooth(clamp(G.pt / 4.5, 0, 1)); h.position.lerpVectors(V(160, 95, 230), to, k); h.rotation.set(lerp(-.2, .03, k), lerp(.7, 1.9, k), Math.sin(t) * .03); } else if (F === 'dive' && !isJet()) { heli.g.position.add(V(-8 * dt, 5 * dt, 22 * dt)); } heli.g.visible = !isJet() && ['intro', 'dive', 'getaway', 'exit'].includes(F);
  /* --- silah --- */
  const act = interact(), use = keys.KeyE || input.use; if (act) { const same = G.act === act.label; G.act = act.label; G.hold = use && !G.used ? (same ? G.hold || 0 : 0) + dt : 0; if (G.hold >= act.hold) { G.hold = 0; G.used = true; act.act(); } } else { G.act = null; G.hold = 0; } if (!use) G.used = false;
  const canShoot = P.mode === 'walk' && !G.zip && P.slot === 'rifle', hk = P.slot === 'grapple' || diving() ? hookTarget() : null; if (input.fire) { if (canShoot) shoot(); else if (!input.was && F !== 'intro') press(); } input.was = input.fire; if (keys.KeyE && !act && !G.usedH && ['dive', 'fall', 'getaway', 'street', 'escape'].includes(F) && !G.zip) { slot('grapple'); useHook(); } G.usedH = keys.KeyE;
  ui.prompt(act ? [act.label, G.hold / act.hold, 'E'] : F === 'intro' ? ['Atla', 0, 'E'] : G.zip ? null : diving() ? (hk ? ['Kancayı at', 0, 'E', 1] : ['Dal', clamp(1 - (P.pos.y - diveTo().y) / 640, 0, 1), 'Shift']) : hk && ['heli', 'sky'].includes(hk.kind) ? ['Kancayı at', 0, 'E', 1] : F === 'escape' && inB(P.pos) && Math.hypot(P.pos.x, P.pos.z - 10) < 9 ? ['Yukarı kancalan', 0, 'E', 1] : null);
  if (P.rel > 0) { P.rel += dt / 1.5; vm.rel = P.rel; if (P.rel >= 1) { P.rel = 0; vm.rel = 0; const n = Math.min(30 - P.mag, P.res); P.mag += n; P.res -= n; } }
  if (G.bagT > 0 && P.slot === 'bag') { G.bagT -= dt; if (input.fire || input.aim || G.bagT <= 0 && (G.swat || F === 'escape')) slot('rifle'); }
  if (P.hurtT > 6 && P.hp < L.heal) P.hp = Math.min(L.heal, P.hp + dt * 5);
  if (TOUCH && canShoot && (input.fire || input.aim)) assist(dt);
  /* --- düşman, efekt, karakter --- */
  G.nt = (G.nt || 0) - dt; if (G.nt < 0) { G.nt = .35; if (isJet()) nav[2].field(clamp(P.pos.x, -2.4, 2.4), clamp(P.pos.z, -19.5, 14.5)); else if (isCity()) nav[0].field(clamp(P.pos.x, -23, 23), clamp(P.pos.z, -23, 45)); if (isCity()) nav[1].field(clamp(P.pos.x, -18, 18), clamp(P.pos.z, -23, 24)); }
  G.sh2 = 0; if (P.mode !== 'dive' && P.mode !== 'cine') G.enemies.forEach(e => e.update(dt, t)); else G.enemies.forEach(e => animate(e.c, dt)); G.shooters = G.sh2;
  const D = bank.door, dv = D.userData.v; if (dv) { dv.v.y -= 16 * dt; D.position.addScaledVector(dv.v, dt); D.rotation.x += dv.w.x * dt; D.rotation.z += dv.w.z * dt; if (D.position.y < .4) { D.position.y = .35; D.rotation.x = -1.5; D.userData.v = null; sfx('door'); shake(.3); fx.smoke(D.position, 6, 1.6, 0xb9a89a, .5, .6, 1.6, 2); } } if (bank.front.userData.v) { const f = bank.front; f.rotation.x = Math.max(-1.56, f.rotation.x - dt * 4); f.position.z = lerp(f.position.z, 0, .1); if (f.rotation.x <= -1.5) { f.visible = false; f.userData.v = 0; } }
  bank.diamond.mesh.rotation.y = t * .8; fx.update(dt); fx.lines(lines || isJet() && P.mode === 'cling', cam.position, isJet() ? tmp.copy(P.vel).add(V(0, 0, -75)).clone() : P.vel);
  if (F !== 'intro') { const sp = Math.hypot(P.vel.x, P.vel.z), aim = canShoot && P.fp < .5, H = hero.root; if (P.mode === 'walk' && !G.zip) { const fy = aim || P.slot === 'grapple' ? P.yaw : sp > .5 ? Math.atan2(-P.vel.x, -P.vel.z) : H.rotation.y; H.rotation.set(0, H.rotation.y + angDelta(H.rotation.y, fy) * Math.min(1, dt * 14), 0); pose = aim ? 'aim' : P.slot === 'grapple' ? 'hook' : 'idle'; } else if (P.mode === 'cling') { pose = 'cling'; H.rotation.set(-.35, 0, 0); } else if (P.mode === 'dive' || diving()) { const yw = Math.atan2(-P.vel.x, -P.vel.z); H.rotation.x = damp(H.rotation.x, pose === 'dive' ? -2.5 : -1.35, 5, dt); H.rotation.y = damp(H.rotation.y, H.rotation.y + angDelta(H.rotation.y, yw), 6, dt); H.rotation.z = damp(H.rotation.z, -mx * .5, 4, dt); } else if (P.mode !== 'exit') { const yw = Math.atan2(-P.vel.x, -P.vel.z); H.rotation.set(damp(H.rotation.x, 0, 7, dt), H.rotation.y + angDelta(H.rotation.y, yw) * Math.min(1, dt * 8), 0); }
    heroAt(P.pos); if (diving()) H.position.y += .6; if (P.mode === 'cling') H.position.y -= .5; const d = V(P.vel.x, 0, P.vel.z), n = d.length() || 1; animate(hero, dt, { pose, speed: P.mode === 'walk' ? sp : 0, fwd: aim ? d.dot(fwd) / n : 1, side: aim ? d.dot(right) / n : 0, pitch: P.pitch, air: P.mode === 'walk' && !P.ground, duck: P.dk }); } else animate(hero, dt, { pose: 'hang' });
  const hand = () => P.fp > .5 ? cam.position.clone().addScaledVector(look(), .7).addScaledVector(right, .18).add(V(0, -.14, 0)) : hero.J.grap.getWorldPosition(V()); hero.root.updateMatrixWorld(); if (G.zip && G.zip.at && G.zip.kind !== 'drop') { const k = clamp(G.zip.t / .16, 0, 1), a = hand(); drawRope(a, a.clone().lerp(G.zip.kind === 'heli' ? belly() : G.zip.at, k)); } else if (P.mode === 'exit') drawRope(hand(), belly()); else rope.visible = rope.userData.claw.visible = false; vm.claw.visible = hero.J.claw.visible = !rope.visible;
  if (P.mode === 'exit') exitCam(dt, t); else if (F === 'intro') isJet() ? jetIntroCam() : introCam(t); else camera(dt, t);
  vm.update(dt, { ads: input.aim && canShoot, speed: P.ground ? Math.hypot(P.vel.x, P.vel.z) : 0, dx: G.mx || 0, dy: G.my || 0, alarm: G.alarm, inside: inside(P.pos), t }); G.mx = G.my = 0;
  /* --- ses --- */
  const sp = P.vel.length(), air = P.mode === 'dive' || P.mode === 'chute' || P.mode === 'exit' || P.mode === 'cine'; if (isJet()) { const o = jet.open && inJet(P.pos); loop('wind', inJet(P.pos) ? (o ? .3 : .05) : .2 + clamp(sp / 250, 0, .35), o ? .6 : .3); } else loop('wind', air || isTren() && !inside(P.pos) ? .16 + clamp(sp / 250, 0, .35) : P.pos.y > 9 ? .07 : .015, clamp(sp / 90, 0, 1)); loop('alarm', G.alarmOn ? (inside(P.pos) ? .035 : .012) : 0); const hd = isJet() ? (F === 'intro' || F === 'fall' || F === 'exit' ? cam.position.distanceTo(jet.cargo.position) : 999) : heli.g.visible ? cam.position.distanceTo(heli.g.position) : 999; loop('rotor', clamp(1 - hd / 130, 0, 1) * .8); loop('siren', G.swat && P.mode !== 'exit' ? (inB(P.pos) ? .008 : .02) : 0);
  hudUpdate(A, hk);
}
function walk(dt, mx, my, sprint, jump, fwd, right) {
  const m = Math.hypot(mx, my) || 1, sp = (P.duck ? 2.5 : input.aim ? 2.7 : sprint && my > .2 ? 7.6 : 5) * Math.min(1, Math.hypot(mx, my)), w = fwd.clone().multiplyScalar(my / m).addScaledVector(right, mx / m).multiplyScalar(sp), k = P.ground ? 12 : 2.5; P.vel.x = damp(P.vel.x, w.x, k, dt); P.vel.z = damp(P.vel.z, w.z, k, dt); P.vel.y -= 21 * dt; if (jump && P.ground) { P.vel.y = 7.2; P.ground = false; sfx('jump'); }
  const vy = P.vel.y, was = P.ground, r = move(P.pos, P.vel, dt, .35, P.duck ? 1.12 : 1.8, P.ground); P.ground = r.g; if (r.g && !was && vy < -7) { sfx('land'); shake(clamp(-vy / 40, .1, .5)); P.dip = clamp(-vy * .02, 0, .4); fx.smoke(V(P.pos.x, P.pos.y + .1, P.pos.z), 5, .9, 0xbfae9f, .35, .3, .8, .8); if (vy < -19) damage(8); }
  P.pos.x = clamp(P.pos.x, -165, 165); P.pos.z = clamp(P.pos.z, -165, 180); const s = Math.hypot(P.vel.x, P.vel.z); if (P.ground && s > 1) { P.step += s * dt; if (P.step > 2.1) { P.step = 0; sfx('step'); } }
}
function zip(dt) {
  const z = G.zip; z.t += dt; if (z.t < .16) { P.vel.multiplyScalar(.98); P.pos.addScaledVector(P.vel, dt * (P.mode === 'dive' ? 1 : .2)); return; } if (!z.hit) { z.hit = 1; if (z.kind !== 'drop') { sfx('clank'); shake(.12); } }
  if (z.kind === 'heli') { G.zip = null; const c = carrier().position; G.ex = { t: 0, p: c.clone(), r: P.pos.distanceTo(c), a: P.pos.clone() }; phase('exit'); return; }
  const to = z.path[z.i], d = to.clone().sub(P.pos), D = d.length(), big = P.mode === 'dive'; z.sp = Math.min(z.sp + dt * (big ? 90 : 60), big ? 78 : 26); const v = z.i === z.path.length - 1 ? Math.min(z.sp, Math.max(5, D * 2.6)) : z.sp; d.multiplyScalar(1 / (D || 1)); P.vel.copy(d).multiplyScalar(v); if (D <= v * dt + .05) { P.pos.copy(to); if (++z.i >= z.path.length) { G.zip = null; P.vel.set(0, z.kind === 'sky' || z.kind === 'drop' ? 0 : 1, 0); P.ground = false; if (isJet() && G.phase === 'dive') { sfx('land'); shake(.4); P.yaw = .25; P.pitch = -.42; P.mode = 'cling'; P.vel.set(0, 0, 0); phase('cling'); return; } if (G.phase === 'dive') { sfx('land'); shake(.4); if (isTren()) { P.yaw = 0; P.pitch = -.05; P.mode = 'walk'; phase('roofs'); } else { P.yaw = 2.55; P.pitch = -.05; phase('roof'); } } if (z.kind === 'drop') P.vel.y = -2; else if (G.phase !== 'getaway') slot('rifle'); } } else P.pos.addScaledVector(P.vel, dt);
}
function exit(dt) {
  const e = G.ex, h = carrier(), J = isJet(), sl = J ? .3 : 1; e.t += dt; const k = e.t, a = smooth(clamp(k / 3.5, 0, 1)); h.position.set(e.p.x + k * 3 * a * sl, e.p.y + (a * 14 + k * 3.2) * sl, e.p.z + a * k * 15 * (J ? -.3 : 1)); h.rotation.set(damp(h.rotation.x, J ? .05 : -.22 * a, 3, dt), J ? 0 : h.rotation.y + angDelta(h.rotation.y, Math.PI + .18) * Math.min(1, dt * 1.2), Math.sin(k) * .05);
  const sw = Math.sin(k * 1.5) * Math.max(.06, .35 - k * .04), len = lerp(e.r, 7.5, smooth(clamp(k / 3, 0, 1))), hang = h.position.clone().add(V(sw * len * .5, -len - (J ? 2.6 : 1.9), len * (J ? .45 : -.22) * a)); P.pos.lerpVectors(e.a, hang, smooth(clamp(k / 1.1, 0, 1))); hero.root.rotation.set(J ? -.45 : -.15 + sw * .3, J ? sw : Math.PI + .2 + sw, 0); P.vel.set(3, 3, J ? 165 : 15 * a); if (k > 9) finish();
}
function exitCam(dt, t) { if (G.state === 'done') { G.ex.t += dt; exit2(dt); } const k = G.ex.t, a = isJet() ? 2.5 - k * .14 : .5 + k * .16, r = 9 + Math.min(6, k), c = P.pos.clone().add(V(Math.sin(a) * r, 1.2 + Math.sin(k * .3) * 1.4, -Math.cos(a) * r)); cam.position.lerp(c, k < .1 ? .2 : 1 - Math.exp(-dt * 4)); const l = P.pos.clone().lerp(carrier().position, isJet() ? .36 : .42); cam.lookAt(l); cam.rotation.z += Math.sin(t * .7) * .015; fov(62, dt); }
function exit2(dt) { const v = (isJet() ? V(1, 1, -4) : V(4, 2.2, 17)).multiplyScalar(dt); carrier().position.add(v); P.pos.add(v); heroAt(P.pos); hero.root.updateMatrixWorld(); drawRope(hero.J.grap.getWorldPosition(V()), belly()); }
function introCam(t) { const k = G.pt, a = -.7 - k * .17, h = heli.g.position; cam.position.set(h.x + Math.sin(a) * 15, h.y + 2.6 - k * .35, h.z + Math.cos(a) * 15); cam.lookAt(P.pos.x, P.pos.y + 1, P.pos.z); fov(54, 1); }
function fov(v, dt) { if (G.asp < 1) v = clamp(2 * Math.atan(Math.tan(v * Math.PI / 360) * lerp(1.45, 1, G.asp)) * 180 / Math.PI, v, 98); const n = damp(cam.fov, v, 10, dt); if (Math.abs(n - cam.fov) > .01) { cam.fov = n; cam.updateProjectionMatrix(); } }
function camera(dt, t) {
  shakeA = damp(shakeA, 0, 5, dt); P.dip = damp(P.dip || 0, 0, 8, dt); const d = look(), eye = V(P.pos.x, P.pos.y + 1.68 - P.dk * .62 - P.dip + (G.deadY || 0), P.pos.z), right = V(Math.cos(P.yaw), 0, -Math.sin(P.yaw)); let back = 3.1, side = .62, up = .22;
  if (diving()) { back = 6.2; side = 0; up = 1.5; } else if (P.mode === 'cling') { back = 5.2; side = 1.5; up = 1.7; } else if (G.zip || P.mode === 'chute') { back = 5; side = .5; up = .6; } else if (input.aim && P.slot === 'rifle') { back = 1.75; side = .55; up = .08; }
  G.b = damp(G.b ?? back, back, 7, dt); G.s = damp(G.s ?? side, side, 7, dt); G.u = damp(G.u ?? up, up, 7, dt); const k = 1 - smooth(clamp(P.fp, 0, 1)), off = d.clone().multiplyScalar(-G.b).addScaledVector(right, G.s).add(V(0, G.u, 0)), D = off.length(); off.multiplyScalar(1 / D); const h = diving() || P.mode === 'cling' ? null : rayBoxes(eye, off, D + .25, col); G.camD = Math.max(.3, Math.min(D, h ? h.t - .25 : D)) * k; cam.position.copy(eye).addScaledVector(off, G.camD);
  const s = shakeA * .06; cam.rotation.set(P.pitch + Math.sin(t * 47) * s, P.yaw + Math.sin(t * 39) * s, Math.sin(t * 31) * s * .8 + (G.deadY || 0) * -.25);
  const sp = P.vel.length(); if (isJet() && P.fp > .5) cam.rotation.z += Math.sin(t * .6) * .012; fov(diving() ? 72 + clamp(sp / 9, 0, 14) : P.fp > .5 ? (input.aim && P.slot === 'rifle' && !P.rel ? 46 : 74) : input.aim && P.slot === 'rifle' ? 50 : G.zip ? 80 : 68, dt); const n = P.pos.y > 60 && !(isJet() && P.fp > .01) ? (isJet() && P.mode !== 'cling' ? 2 : .5) : .08; if (cam.near !== n) { cam.near = n; cam.updateProjectionMatrix(); }
}
function assist(dt) { let best = null, ba = .13; const d = look(); for (const e of [...alive(), ...(G.boss?.hp > 0 ? [{ eye: () => G.boss.pos.clone() }] : [])]) { const p = e.eye(1.2), v = p.sub(cam.position), D = v.length(); if (D > 60) continue; const a = Math.acos(clamp(v.dot(d) / D, -1, 1)); if (a < ba && see(cam.position, e.eye(1.3))) { ba = a; best = v; } } if (best) { P.yaw += angDelta(P.yaw, Math.atan2(-best.x, -best.z)) * Math.min(1, dt * 6); P.pitch += (Math.asin(best.y / best.length()) - P.pitch) * Math.min(1, dt * 5); } }
const pv = V(); function project(p) { pv.copy(p).project(cam); tmp.copy(p).sub(cam.position); const behind = tmp.dot(cam.getWorldDirection(V())) < 0; return { x: (pv.x * .5 + .5) * innerWidth, y: (-pv.y * .5 + .5) * innerHeight, behind }; }
function hudUpdate(A, hk) {
  const F = G.phase, air = isJet() || ['intro', 'dive', 'exit'].includes(F) || P.mode === 'chute'; ui.top(air ? [`${Math.max(0, Math.round(P.pos.y))} m`, `${Math.round(isJet() ? Math.hypot(P.vel.y * 1.6, 225 + Math.sin(G.t * .4) * 6) * 3.6 : P.vel.length() * 3.6)} km/h`] : mis()?.top?.() ? mis().top() : G.swat ? ['Polis içeride', money(G.total)] : G.alarmOn ? [`Polis ${Math.floor(G.clock / 60)}:${String(Math.floor(G.clock % 60)).padStart(2, '0')}`, money(G.total)] : [`${Math.round(P.pos.y)} m`, money(G.total)], G.swat);
  ui.stats(P); const aimP = P.slot === 'rifle' && input.aim && P.fp > .5; ui.cross(F !== 'intro' && P.mode !== 'exit' && !aimP, hk ? 'hook' : '', 5 + Math.min(14, Math.hypot(P.vel.x, P.vel.z) * 1.1 + (P.shotT < .15 ? 6 : 0)));
  const mk = { dive: V(0, ROOF + 2, 2), street: V(0, ROOF + 1, 25), glass: V(0, ROOF + .8, 10), vault: V(0, 2.2, -11.8), loot: inB(P.pos) && P.pos.z < -12.5 ? V(0, 1.75, -20.4) : V(0, 2.2, -12), escape: inB(P.pos) && P.pos.z < -6 ? V(0, 2.2, -5.5) : V(0, 9.5, 10), getaway: heli.g.position, ...(isJet() && jetMark()), ...mis()?.mark() }[F]; ui.marker(mk ? { ...project(mk), d: Math.round(cam.position.distanceTo(mk)) } : null);
  const ex = [...G.bombs.map(b => ({ ...project(b.p.clone().add(V(0, .7, 0))), n: 'BOMBA', h: b.t / 2.4, v: 1 })), ...(G.boss?.hp > 0 ? [{ ...project(G.boss.pos.clone().add(V(0, 3.4, 0))), n: 'HELİKOPTER', h: G.boss.hp / G.boss.max, v: 1 }] : []), ...A.filter(e => !e.on && e.sus > .04).map(e => ({ ...project(e.eye(2.25)), n: '?', h: e.sus, v: see(cam.position, e.eye(1.7)) }))].filter(e => e.v && !e.behind);
  ui.tags(ex.concat(A.filter(e => e.on && e.pos.distanceTo(P.pos) < 34).slice(0, 8).map(e => ({ ...project(e.eye(2.25)), n: e.name, h: e.hp / e.max, v: see(cam.position, e.eye(1.7)) })).filter(e => e.v && !e.behind)));
}

/* ---------- Girdi ---------- */
export function addLook(dx, dy, touch) { if (G.state !== 'play') return; const s = (touch ? .0052 : .0021) * save.sens * (input.aim && P.slot === 'rifle' ? .6 : 1); P.yaw -= dx * s; P.pitch = clamp(P.pitch - dy * s, -1.45, 1.45); G.mx = (G.mx || 0) + dx; G.my = (G.my || 0) + dy; }
export { keys, input };
export const applyQuality = () => location.reload();
window.oyun = { see, damage, jet: () => jet, train: () => train, mis, level, Enemy, G, P, input, keys, frame, phase, get enemies() { return G.enemies; }, bank: () => bank, heli: () => heli.g, get cam() { return cam; }, info: () => renderer.info.render, startMission, slot, useHook, alive };
