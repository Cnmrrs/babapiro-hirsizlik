// Karakterler, silah, kanca, çanta, helikopter. Hepsi -z yönüne bakar.
import * as THREE from 'three';
import { V, Kit, damp, lerp, clamp } from './util.js';

const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 });
const gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .16, metalness: .15 });
const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .55 });
export const mats = { cloth, gloss, metal };

export function rifleGeo() {
  const k = new Kit(), b = 0x1b1b21, c = 0x26262e, d = 0x101014;
  k.box(b, 0, .02, -.06, .052, .085, .34, .012).box(c, 0, .07, -.1, .036, .02, .46, .004).box(c, 0, .022, -.37, .05, .062, .3, .012);
  for (let i = 0; i < 9; i++) k.box(d, 0, .084, -.3 + i * .045, .034, .01, .022); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.box(d, s * .026, .022, -.27 - i * .046, .006, .026, .026);
  k.cyl(d, 0, .025, -.6, .012, .012, .18, 10, Math.PI / 2).cyl(b, 0, .025, -.72, .021, .021, .15, 14, Math.PI / 2);
  k.box(c, 0, -.1, -.13, .036, .19, .07, .01, .16).box(d, 0, -.19, -.145, .042, .03, .078, .008, .16).box(c, 0, -.08, .07, .038, .13, .05, .014, -.35).box(c, 0, -.062, -.4, .028, .1, .036, .01);
  k.box(b, 0, .012, .2, .03, .034, .2, .008).box(c, 0, -.012, .32, .042, .13, .08, .014).box(0xd99a2b, .027, .03, -.05, .004, .02, .05).box(0x8a8d94, .027, .045, .03, .004, .018, .06);
  // holografik nişangâh: ortası açık çerçeve
  k.box(b, 0, .092, -.06, .05, .018, .1, .004); for (const s of [-1, 1]) k.box(b, s * .029, .128, -.075, .007, .062, .05, .002); k.box(b, 0, .16, -.075, .065, .008, .05, .002);
  return k.geo();
}
export const SIGHT_Y = .13;
export function grappleGeo() {
  const k = new Kit(); for (let i = 0; i < 6; i++) k.cyl(i % 2 ? 0x17171b : 0xf0bd2c, 0, 0, .1 - i * .05, .036, .036, .05, 16, Math.PI / 2);
  k.cyl(0x2a2a31, 0, 0, -.22, .05, .042, .07, 16, Math.PI / 2).box(0x17171b, 0, -.085, .05, .034, .13, .05, .012, -.25).cyl(0xf0bd2c, 0, 0, .15, .02, .034, .05, 12, Math.PI / 2); return k.geo();
}
export function clawGeo() {
  const k = new Kit(); k.cyl(0xc9ccd4, 0, 0, 0, .02, .03, .14, 12, Math.PI / 2);
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2, g = new THREE.TorusGeometry(.085, .011, 6, 12, 2.5); g.rotateY(Math.PI / 2); g.rotateX(-.4); g.translate(0, .07, -.07); g.rotateZ(a); k.add(g, 0xd6d9e0); } return k.geo();
}
export function chargeGeo() {
  const k = new Kit(); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) k.box(0xc8b27a, (i - 1) * .095, (j - .5) * .15, 0, .088, .142, .06, .008); k.box(0x17171b, 0, 0, .012, .3, .03, .065).box(0x23232b, 0, .03, .045, .16, .1, .03, .006).box(0xff3322, 0, .045, .062, .1, .035, .004);
  k.tor(0xd33030, .05, .1, .03, .05, .006, 0, 0, 0, Math.PI, 10).tor(0x2f6fd3, -.05, .1, .03, .05, .006, 0, 0, 0, Math.PI, 10); return k.geo();
}
export function bagGeo(open) {
  const k = new Kit(), a = 0x1d1d25, b = 0x14141a; k.box(a, 0, .12, .16, .8, .27, .03, .012).box(a, 0, .12, -.16, .8, .27, .03, .012).box(b, 0, 0, 0, .8, .03, .34, .012);
  for (const s of [-1, 1]) k.box(a, s * .4, .12, 0, .035, .27, .34, .012).box(b, s * .44, .1, 0, .06, .16, .22, .02).box(0x3a3a46, s * .22, .13, .18, .035, .26, .012).box(0x8a8d94, s * .22, .2, .19, .045, .03, .01);
  k.tor(b, 0, .08, .2, .11, .014, .5, 0, 0, Math.PI, 14); if (!open) k.box(a, 0, .26, 0, .8, .06, .33, .03).box(0x8a8d94, 0, .292, 0, .74, .006, .012); return k.geo();
}
const G = {}; export const geo = n => G[n] || (G[n] = { rifle: rifleGeo, grapple: grappleGeo, claw: clawGeo, charge: chargeGeo, bag: () => bagGeo(true), bagc: () => bagGeo(false) }[n]());

/* ---------- Karakter ---------- */
export const LOOKS = {
  player: { shirt: 0xc4161c, pants: 0x17171d, shoes: 0xf2eee6, glove: 0x121216, skin: 0xe0a987, head: 'helmet', trim: 0x8e0d12 },
  guard: { shirt: 0x1b1c24, pants: 0x14151b, shoes: 0x0b0b0e, glove: 0xd9a07c, skin: 0xd9a07c, head: 'guard', trim: 0x101117 },
  swat: { shirt: 0x26304a, pants: 0x1c2233, shoes: 0x0d0d10, glove: 0x0f1014, skin: 0xc98f6c, head: 'swat', trim: 0x171d2d },
  heavy: { shirt: 0x4a1a1c, pants: 0x201a1e, shoes: 0x0d0d10, glove: 0x0f1014, skin: 0xc98f6c, head: 'swat', trim: 0xc08a2c },
  boss: { shirt: 0x3a2030, pants: 0x1c1420, shoes: 0x0b0b0e, glove: 0xd9a07c, skin: 0xd6a17c, head: 'boss', trim: 0x24121d },
};
export function makeChar(look) {
  const L = typeof look === 'string' ? LOOKS[look] : look, r = new THREE.Group(), hip = new THREE.Group(), J = { hip }; r.add(hip); hip.position.y = .86;
  const part = (parent, kit, x, y, z, mat = cloth) => { const g = new THREE.Group(); g.position.set(x, y, z); if (kit) { const m = kit.mesh(mat); g.add(m); } parent.add(g); return g; };
  const t = new Kit().box(L.pants, 0, .02, 0, .5, .2, .29, .05).box(L.shirt, 0, .37, 0, .56, .58, .31, .07).box(L.trim, 0, .1, 0, .575, .06, .325, .02);
  if (L.head === 'player' || L.head === 'helmet') t.box(0x101014, 0, .36, .01, .09, .54, .34, .01, 0, 0, .62).box(L.trim, 0, .66, 0, .34, .09, .3, .03).box(0xd8a43a, -.1, .46, -.165, .05, .05, .02, .006);
  if (L.head === 'guard') t.box(0xf3efe8, 0, .5, -.15, .16, .3, .02, .005).box(0x8a1620, 0, .47, -.163, .05, .26, .012, .004).box(0x0d0e13, -.13, .46, -.155, .12, .38, .02, .008, 0, 0, .22).box(0x0d0e13, .13, .46, -.155, .12, .38, .02, .008, 0, 0, -.22).box(0xd6a643, -.18, .54, -.165, .05, .05, .01);
  if (L.head === 'swat') { t.box(0x11141d, 0, .4, 0, .6, .44, .37, .05).box(0xe9e6df, 0, .5, -.188, .3, .08, .006).box(0xe9e6df, 0, .5, .188, .3, .08, .006); for (const s of [-1, 0, 1]) t.box(0x1b2030, s * .17, .28, -.2, .13, .16, .06, .015); }
  if (L.head === 'boss') { t.box(0xf3efe8, 0, .48, -.15, .2, .36, .02, .005).box(0xd6a643, 0, .46, -.163, .055, .3, .012, .004).box(0x24121d, -.14, .44, -.155, .13, .44, .025, .01, 0, 0, .2).box(0x24121d, .14, .44, -.155, .13, .44, .025, .01, 0, 0, -.2).box(0xd2282e, -.19, .55, -.17, .07, .06, .02, .01); for (let i = -3; i <= 3; i++) if (Math.abs(i) > 1) t.box(0x8c7686, i * .075, .36, .156, .006, .54, .004); }
  J.torso = part(hip, t, 0, .06, 0);
  // kafa
  const h = new Kit(); let hm = cloth;
  if (L.head === 'helmet') { hm = gloss; h.sph(0xf6f3ee, 0, .2, 0, .255, 26).box(0x17171c, 0, .17, -.15, .4, .2, .2, .07).box(0xe0a92e, 0, .2, -.17, .37, .15, .2, .07).box(0xe9e5de, 0, .05, -.17, .22, .08, .16, .03); }
  else {
    h.box(L.skin, 0, .19, 0, .36, .38, .36, .11).box(L.skin, 0, -.02, 0, .17, .08, .17, .02).box(0xb87c5c, 0, .17, -.185, .06, .07, .04, .015);
    if (L.head === 'guard') h.box(0x1a1412, 0, .36, .015, .375, .1, .375, .04).box(0x1a1412, 0, .25, .12, .375, .22, .15, .04).box(0x08080b, -.085, .22, -.18, .14, .085, .03, .018).box(0x08080b, .085, .22, -.18, .14, .085, .03, .018).box(0x08080b, 0, .245, -.18, .1, .016, .02).box(0x7d4536, 0, .075, -.178, .1, .018, .01).box(0xdddddd, .185, .18, .02, .02, .06, .04);
    if (L.head === 'swat') h.box(0x14171f, 0, .31, .01, .43, .25, .44, .09).box(0x0b0d12, 0, .22, -.17, .36, .12, .08, .03).box(0x4b6f8f, 0, .22, -.212, .3, .08, .01, .004).box(0x14171f, 0, .07, -.05, .38, .17, .33, .05);
    if (L.head === 'boss') h.cyl(0x21121b, 0, .36, 0, .33, .34, .03, 26).cyl(0x21121b, 0, .45, 0, .18, .2, .17, 22).cyl(0x8e1a20, 0, .39, 0, .203, .206, .05, 22).box(0x4a3a34, 0, .105, -.187, .17, .035, .03, .012).box(0x181014, -.085, .215, -.18, .05, .035, .01).box(0x181014, .085, .215, -.18, .05, .035, .01).box(0x4a3a34, -.085, .262, -.182, .09, .02, .02, .004, 0, 0, -.18).box(0x4a3a34, .085, .262, -.182, .09, .02, .02, .004, 0, 0, .18);
    if (L.head === 'bare') h.box(L.hair || 0x2a1a12, 0, .36, .02, .385, .12, .385, .05).box(L.hair || 0x2a1a12, 0, .24, .13, .385, .26, .14, .05).box(0x181014, -.085, .2, -.18, .045, .05, .01).box(0x181014, .085, .2, -.18, .045, .05, .01).box(0x7d4536, 0, .08, -.18, .1, .018, .01);
  }
  J.head = part(J.torso, h, 0, .68, 0, hm);
  for (const s of [-1, 1]) {
    const a = part(J.torso, new Kit().box(L.shirt, 0, -.15, 0, .2, .38, .23, .06), s * .375, .59, 0), f = part(a, new Kit().box(L.shirt, 0, -.11, 0, .185, .26, .21, .05).box(L.trim, 0, -.225, 0, .2, .05, .225, .015).box(L.glove, 0, -.3, 0, .17, .15, .2, .045), 0, -.3, 0);
    const l = part(hip, new Kit().box(L.pants, 0, -.19, 0, .25, .44, .28, .05), s * .14, .0, 0), c = part(l, new Kit().box(L.pants, 0, -.17, 0, .235, .38, .265, .045).box(L.shoes, 0, -.395, -.035, .25, .13, .37, .045).box(0x0e0e12, 0, -.45, -.035, .255, .03, .38, .01), 0, -.4, 0);
    if (s < 0) { J.aL = a; J.fL = f; J.lL = l; J.cL = c; } else { J.aR = a; J.fR = f; J.lR = l; J.cR = c; }
  }
  const gun = new THREE.Mesh(geo('rifle'), metal); gun.castShadow = true; gun.position.set(.14, .42, -.42); gun.scale.setScalar(1.15); J.torso.add(gun); J.gun = gun;
  const grap = new THREE.Mesh(geo('grapple'), metal); grap.position.set(0, -.36, -.06); grap.rotation.x = -Math.PI / 2; grap.scale.setScalar(1.4); J.fR.add(grap); const claw = new THREE.Mesh(geo('claw'), metal); claw.position.z = -.27; claw.scale.setScalar(.8); grap.add(claw); grap.visible = false; J.grap = grap; J.claw = claw;
  if (L.head === 'helmet') { const b = new THREE.Mesh(geo('bagc'), cloth); b.castShadow = true; b.position.set(0, .24, .22); b.rotation.set(Math.PI / 2, 0, 0); b.scale.set(.85, .9, 1.1); J.torso.add(b); J.bag = b; }
  return { root: r, J, phase: Math.random() * 6, pose: {}, dead: 0 };
}
const P = { // hedef açılar: [x,z]
  idle: { aL: [.05, -.06], aR: [.05, .06], fL: .15, fR: .15, torso: 0 },
  aim: { aL: [1.05, .55], aR: [.55, -.12], fL: .72, fR: 1.15, torso: 0 },
  hook: { aL: [.2, -.25], aR: [1.55, 0], fL: .5, fR: .05, torso: 0 },
  sky: { aL: [.5, -1.25], aR: [.5, 1.25], fL: .9, fR: .9, torso: 0, lL: [-.55, -.28], lR: [-.55, .28], cL: -.75, cR: -.75 },
  dive: { aL: [-.35, -.22], aR: [-.35, .22], fL: .1, fR: .1, torso: 0, lL: [-.08, -.06], lR: [-.08, .06], cL: -.1, cR: -.1 },
  hang: { aL: [.5, -.35], aR: [3.0, .1], fL: .5, fR: .1, torso: 0, lL: [.55, -.05], lR: [.15, .08], cL: -1, cR: -.7 },
  cling: { aL: [1.5, -.5], aR: [1.5, .5], fL: .35, fR: .35, torso: 0, lL: [1.5, -.35], lR: [1.1, .35], cL: -2, cR: -1.7 },
  up: { aL: [2.6, -.35], aR: [2.6, .35], fL: .5, fR: .5, torso: 0, lL: [1.5, -.1], lR: [1.5, .1], cL: -1.4, cR: -1.4 },
  sit: { aL: [.75, .25], aR: [.75, -.25], fL: .85, fR: .85, torso: 0, lL: [1.5, -.1], lR: [1.5, .1], cL: -1.4, cR: -1.4 },
};
export function animate(c, dt, { pose = 'idle', speed = 0, fwd = 1, side = 0, pitch = 0, air = false, duck = 0 } = {}) {
  const J = c.J, p = P[pose], k = 12, d = (o, ax, v) => { o.rotation[ax] = damp(o.rotation[ax], v, k, dt); };
  c.phase += speed * dt * 2.3; const s = Math.sin(c.phase), a = Math.min(1, speed / 5) * .85, up = pose === 'idle' ? a * .8 : 0;
  d(J.aL, 'x', p.aL[0] - s * up + (pose === 'aim' ? pitch * .0 : 0)); d(J.aR, 'x', p.aR[0] + s * up); d(J.aL, 'z', p.aL[1]); d(J.aR, 'z', p.aR[1]); d(J.fL, 'x', p.fL + up * .5); d(J.fR, 'x', p.fR + up * .5);
  if (p.lL) { const w = pose === 'sky' ? Math.sin(c.phase += dt * 9) * .06 : 0; d(J.lL, 'x', p.lL[0] + w); d(J.lR, 'x', p.lR[0] - w); d(J.lL, 'z', p.lL[1]); d(J.lR, 'z', p.lR[1]); d(J.cL, 'x', p.cL); d(J.cR, 'x', p.cR); }
  else if (air) { d(J.lL, 'x', .5); d(J.lR, 'x', -.1); d(J.cL, 'x', -.9); d(J.cR, 'x', -.5); }
  else { d(J.lL, 'x', s * a * fwd + duck * 1.15); d(J.lR, 'x', -s * a * fwd + duck * .5); d(J.lL, 'z', -s * a * side * .6); d(J.lR, 'z', -s * a * side * .6); d(J.cL, 'x', -Math.max(0, Math.cos(c.phase)) * a * 1.2 - duck * 1.7); d(J.cR, 'x', -Math.max(0, -Math.cos(c.phase)) * a * 1.2 - duck * 1.9); }
  d(J.torso, 'x', pose === 'aim' ? pitch * .8 : -Math.min(.22, speed * .025) * fwd); d(J.head, 'x', pose === 'sky' || pose === 'dive' ? .7 : pitch * .2);
  J.hip.position.y = .86 - Math.abs(s) * a * .045 - duck * .36; J.gun.visible = pose === 'aim'; if (J.grap) J.grap.visible = pose === 'hook' || pose === 'hang' || !!c.showGrap;
}

/* ---------- Helikopter ---------- */
export function makeHeli() {
  const g = new THREE.Group(), o = 0x737c50, o2 = 0x4b5236, k = new Kit(); let b = new THREE.SphereGeometry(1, 26, 18); b.scale(1.35, 1.25, 2.7); k.add(b, o, 0, 0, 0).box(o, 0, .1, .9, 2.3, 2.1, 3, .5).box(o2, 0, 1.25, .6, 1.2, .7, 2.6, .25);
  b = new THREE.CylinderGeometry(.22, .6, 5.6, 14); k.add(b, o, 0, .5, 4.9, Math.PI / 2).box(o, 0, 1.2, 7.5, .14, 1.9, .9, .05, -.35).box(o, 0, .55, 7.2, 2.4, .1, .6, .04).box(0xc4161c, 0, .5, 5.8, .9, .9, .25, .2);
  b = new THREE.SphereGeometry(1, 22, 14); b.scale(1.2, .95, 1.5); k.add(b, 0x141c2c, 0, .32, -1.5); for (const s of [-1, 1]) k.cyl(o2, s * 1.15, -1.75, .1, .07, .07, 4.4, 8, Math.PI / 2).cyl(o2, s * 1, -1.35, -.9, .05, .05, .9, 8, 0, 0, s * .3).cyl(o2, s * 1, -1.35, 1.1, .05, .05, .9, 8, 0, 0, s * .3).box(0x0c0e14, s * 1.16, .1, .7, .08, 1.3, 1.5, .03);
  k.cyl(o2, 0, 1.9, .6, .09, .12, .7, 10); g.add(k.mesh(gloss));
  const rot = new THREE.Group(); rot.position.set(0, 2.25, .6); const rk = new Kit(); for (let i = 0; i < 4; i++) rk.add(new THREE.BoxGeometry(5.6, .04, .3).translate(2.9, 0, 0), 0x16161b, 0, 0, 0, 0, i * Math.PI / 2); rk.cyl(0x26262c, 0, 0, 0, .28, .28, .2, 12); rot.add(rk.mesh(metal));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(5.7, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a1620, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false })); rot.add(disc); g.add(rot);
  const tr = new THREE.Group(); tr.position.set(.16, 1.7, 7.7); tr.add(new Kit().box(0x16161b, 0, 0, 0, .03, 1.5, .14).box(0x16161b, 0, 0, 0, .03, .14, 1.5).mesh(metal)); g.add(tr);
  const l = new THREE.Mesh(new THREE.SphereGeometry(.09), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, .5, .4) })); l.position.set(0, -1.2, 1); g.add(l);
  g.scale.setScalar(1.25); return { g, spin(dt, t) { rot.rotation.y += dt * 26; tr.rotation.x += dt * 34; l.visible = t % 1 < .15; } };
}

/* ---------- Birinci şahıs eller ---------- */
export class ViewModel {
  constructor() {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(56, 1, .01, 10); this.root = new THREE.Group(); this.scene.add(this.root);
    this.hemi = new THREE.HemisphereLight(0xffe2cc, 0x5a3038, 1.5); this.key = new THREE.DirectionalLight(0xffc998, 2.2); this.key.position.set(.6, 1, .6); this.rim = new THREE.DirectionalLight(0xff2414, 0); this.rim.position.set(-.8, .9, -.5); this.scene.add(this.hemi, this.key, this.rim);
    const sleeve = () => { const k = new Kit(); k.cyl(0x8c1016, 0, 0, .3, .074, .05, .56, 18, Math.PI / 2); for (let i = 0; i < 8; i++) k.tor(0xb0161d, 0, 0, .06 + i * .066, .054 + i * .0027, .011, 0, 0, 0, Math.PI * 2, 18); k.cyl(0x15151a, 0, 0, .01, .05, .056, .06, 18, Math.PI / 2).box(0x15151a, 0, 0, -.065, .085, .075, .11, .025); for (let i = 0; i < 4; i++) k.box(0x101014, -.033 + i * .022, -.012, -.135, .019, .045, .06, .008, .5); k.box(0x101014, .048, .012, -.08, .024, .03, .075, .01, 0, .3); return k.geo(); };
    const sg = sleeve(), arm = (p, x, y, z, rx, ry, rz = 0) => { const m = new THREE.Mesh(sg, cloth); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); p.add(m); return m; };
    const S = this.slots = {};
    for (const n of ['rifle', 'grapple', 'charge', 'bag']) { S[n] = new THREE.Group(); S[n].visible = false; this.root.add(S[n]); }
    S.rifle.add(new THREE.Mesh(geo('rifle'), metal)); arm(S.rifle, .005, -.1, .1, .45, .22); this.left = arm(S.rifle, -.015, -.05, -.34, .5, -.5);
    this.dot = new THREE.Mesh(new THREE.RingGeometry(.0062, .0075, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, .5, .25), transparent: true })); this.dot.position.set(0, SIGHT_Y, -.09); this.dot2 = new THREE.Mesh(new THREE.CircleGeometry(.0012, 10), this.dot.material); this.dot2.position.copy(this.dot.position); S.rifle.add(this.dot, this.dot2);
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(.34, .34), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.2, 1.2), map: flashTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.flash.position.set(0, .025, -.86); this.flash.visible = false; S.rifle.add(this.flash);
    S.grapple.add(new THREE.Mesh(geo('grapple'), metal)); this.claw = new THREE.Mesh(geo('claw'), metal); this.claw.position.z = -.3; S.grapple.add(this.claw); arm(S.grapple, 0, -.1, .1, .5, .2);
    S.charge.add(new THREE.Mesh(geo('charge'), cloth)); arm(S.charge, .17, -.06, .06, .5, .35); arm(S.charge, -.17, -.06, .06, .5, -.35);
    S.bag.add(new THREE.Mesh(geo('bag'), cloth)); this.fill = []; this.hand = arm(S.bag, .34, .1, .3, .35, .5); this.hand2 = arm(S.bag, -.42, .05, .3, .2, -.3);
    this.cur = 'rifle'; this.sw = 1; this.ads = 0; this.kick = 0; this.bob = 0; this.sx = this.sy = 0; this.rel = 0; this.reach = 0; this.fly = [];
  }
  set(n) { if (this.cur !== n) { this.next = n; this.sw = 0; } }
  addLoot(mesh, n) { // çantaya düşen ganimet
    const m = new THREE.Mesh(mesh.geometry, mesh.material); m.scale.setScalar(mesh.scale.x * .3); const i = n % 9; m.userData = { t: 0, to: V(-.24 + (i % 3) * .24, .06 + (n / 9 | 0) * .06, -.07 + (i / 3 | 0) * .06) }; this.slots.bag.add(m); this.fly.push(m); this.fill.push(m); this.reach = 1;
  }
  clear() { this.fill.forEach(m => m.removeFromParent()); this.fill = []; this.fly = []; }
  update(dt, { ads, speed, dx, dy, alarm, inside, t }) {
    if (this.sw < 1) { const o = this.sw; this.sw = Math.min(1, this.sw + dt * 5); if (o < .5 && this.sw >= .5) this.cur = this.next; }
    for (const n in this.slots) this.slots[n].visible = n === this.cur;
    this.ads = damp(this.ads, ads && this.cur === 'rifle' ? 1 : 0, 14, dt); this.kick = damp(this.kick, 0, 13, dt); this.bob += speed * dt * 1.9; this.sx = damp(this.sx, clamp(dx * .0012, -.05, .05), 9, dt); this.sy = damp(this.sy, clamp(dy * .0012, -.05, .05), 9, dt); this.reach = damp(this.reach, 0, 3.2, dt);
    const a = this.ads, b = Math.min(1, speed / 6) * (1 - a * .85), g = this.slots[this.cur], low = Math.sin(Math.min(1, this.sw) * Math.PI) * .32 * (this.sw < 1 ? 1 : 0), R = this.rel > 0 ? Math.sin(Math.min(1, this.rel) * Math.PI) : 0;
    const base = { rifle: [.17, -.175, -.47], grapple: [.2, -.17, -.42], charge: [0, -.2, -.5], bag: [0, -.46, -.98] }[this.cur];
    g.position.set(lerp(base[0], 0, a) + Math.cos(this.bob) * .012 * b - this.sx, lerp(base[1], -SIGHT_Y, a) - Math.abs(Math.sin(this.bob)) * .014 * b + this.sy - low - R * .1 + Math.sin(t * 1.6) * .003, lerp(base[2], -.3, a) + this.kick * .07);
    g.rotation.set(this.kick * .09 * (1 - a * .7) + this.sy * 1.5 + R * .5, -this.sx * 2 + (1 - a) * (this.cur === 'rifle' ? .05 : 0), R * -.55 + (this.cur === 'bag' ? 0 : 0)); if (this.cur === 'bag') g.rotation.x = .55;
    this.left.position.y = -.05 - R * .16; this.left.position.z = -.34 + R * .18; this.dot.visible = this.dot2.visible = a > .6; this.hand.position.set(.34 - this.reach * .2, .1 + this.reach * .2, .3 - this.reach * .28);
    for (const m of this.fly) { const u = m.userData; u.t = Math.min(1, u.t + dt * 2.6); const q = u.t; m.position.set(lerp(.1, u.to.x, q), lerp(.75, u.to.y, q * q), lerp(-.5, u.to.z, q)); m.rotation.y = (1 - q) * 3; } this.fly = this.fly.filter(m => m.userData.t < 1);
    const p = alarm * (.55 + .45 * Math.sin(t * 5)); this.rim.intensity = p * 5; this.hemi.intensity = inside ? 1.15 - alarm * .35 : 1.5; this.key.intensity = inside ? 1.3 : 2.4;
  }
}
export function flashTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64); const q = g.createRadialGradient(0, 0, 0, 0, 0, 40); q.addColorStop(0, '#fff'); q.addColorStop(.4, '#ffb95a'); q.addColorStop(1, 'rgba(255,90,0,0)'); g.fillStyle = q; for (let i = 0; i < 7; i++) { g.rotate(.9); g.beginPath(); g.ellipse(0, 0, 60 - i * 5, 9, 0, 0, 7); g.fill(); } g.beginPath(); g.arc(0, 0, 34, 0, 7); g.fill(); return new THREE.CanvasTexture(c); }
