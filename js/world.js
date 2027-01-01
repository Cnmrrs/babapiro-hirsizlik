// Dünya: gökyüzü, şehir, deniz, Merkez Bankası. Ön cephe +z (deniz tarafı), zemin y=0.
import * as THREE from 'three';
import { V, rng, clamp, lerp, smooth, fbm, vnoise, canvas, tex, pix, normalTex, Kit, Static } from './util.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const SUN = V(.34, .5, .8).normalize();
export const ROOF = 11.6;
export const inBank = p => p.x > -16.6 && p.x < 16.6 && p.z > -23.2 && p.z < 21.6 && p.y < 10.3;
export const groundY = (x, z) => {
  const m = v => { const q = ((v + 35) % 70 + 70) % 70 - 35; return Math.abs(q) < 26; };
  return m(x) && m(z) && z < 175 ? 0 : -.15;
};

/* ---------- Dokular ve malzemeler ---------- */
export function makeMaterials() {
  const M = {}, std = (o, m = 2) => { const a = new THREE.MeshStandardMaterial({ vertexColors: true, ...o }); a.userData.m = m; return a; };
  const marble = pix(512, (u, v) => {
    const n = fbm(u, v, 4, 5), q = Math.abs(Math.sin((u * 2 + v * 2 + n * 2.6) * Math.PI)), vein = Math.pow(1 - q, 9);
    const gx = (u * 2) % 1, gy = (v * 2) % 1, j = Math.min(gx, 1 - gx, gy, 1 - gy) < .006, dark = (Math.floor(u * 2) + Math.floor(v * 2)) % 2;
    const b = dark ? [122, 62, 54] : [226, 206, 186], k = .9 + n * .2 - vein * (dark ? -.35 : .3); return j ? [150, 112, 60] : b.map(c => clamp(c * k, 0, 255));
  });
  M.floor = std({ map: tex(marble), roughness: .22, metalness: .05 }, 4);
  const wood = pix(512, (u, v) => {
    const n = fbm(u, v, 3, 4), g = Math.sin((u * 14 + n * 5 + Math.sin(v * 6.283) * .3) * 6.283) * .5 + .5, f = vnoise(u * 128, v * 8, 128);
    const k = .62 + g * .3 + f * .16; return [106 * k, 60 * k, 40 * k];
  });
  M.wood = std({ map: tex(wood), roughness: .38 }, 1.6);
  M.plaster = std({ color: 0xf0e2d2, roughness: .85, normalMap: normalTex(128, (u, v) => fbm(u, v, 16, 3), .25) }, 2);
  const lime = pix(512, (u, v) => {
    const row = Math.floor(v * 4), off = row % 2 * .25, bx = ((u + off) * 2) % 1, by = (v * 4) % 1, j = Math.min(bx, 1 - bx) * 2 < .012 || Math.min(by, 1 - by) < .022;
    const n = fbm(u, v, 8, 5), t = .92 + hash2(Math.floor((u + off) * 2) % 2, row) * .1; return (j ? [120, 104, 92] : [214, 196, 176]).map(c => c * (t - .16 + n * .28));
  });
  M.stone = std({ map: tex(lime), roughness: .8, normalMap: normalTex(256, (u, v) => { const row = Math.floor(v * 4), bx = ((u + row % 2 * .25) * 2) % 1, by = (v * 4) % 1; return Math.min(1, Math.min(bx * 2, 2 - bx * 2, by, 1 - by) * 30) * .6 + fbm(u, v, 16, 3) * .3; }, 1) }, 4);
  M.roof = std({ map: tex(pix(512, (u, v) => { const n = vnoise(u * 256, v * 256, 256), e = fbm(u, v, 64, 2), m = fbm(u, v, 3, 3), a = (u * 2) % 1, j = Math.min(a, 1 - a) < .008 ? .7 : 1, k = (.5 + n * .28 + e * .3 + m * .22) * j; return [132 * k, 118 * k, 114 * k]; })), roughness: .95 }, 6);
  const road = pix(512, (u, v) => { const n = fbm(u, v, 64, 2), m = fbm(u, v, 4, 4), k = .6 + n * .35 + m * .35; return [66 * k, 62 * k, 70 * k]; });
  M.road = std({ map: tex(road), roughness: .9 }, 9);
  M.walk = std({ map: tex(pix(256, (u, v) => { const a = (u * 4) % 1, b = (v * 4) % 1, j = Math.min(a, 1 - a, b, 1 - b) < .03, n = fbm(u, v, 16, 3), k = .75 + n * .4; return (j ? [104, 96, 96] : [168, 156, 150]).map(c => c * k); })), roughness: .9 }, 4);
  M.carpet = std({ map: tex(pix(256, (u, v) => { const n = vnoise(u * 128, v * 128, 128), k = .8 + n * .4; return [26 * k, 32 * k, 84 * k]; })), roughness: 1 }, 1.5);
  M.red = std({ map: tex(pix(256, (u, v) => { const n = vnoise(u * 128, v * 128, 128), k = .75 + n * .45; return [132 * k, 26 * k, 30 * k]; })), roughness: 1 }, 1.5);
  M.gold = std({ color: 0xe0a93f, metalness: 1, roughness: .28 });
  M.steel = std({ color: 0xaab0ba, metalness: .9, roughness: .34, normalMap: normalTex(128, (u, v) => vnoise(u * 4, v * 64, 64), .04) }, 1);
  M.dark = std({ color: 0x23222a, metalness: .5, roughness: .5 });
  M.plain = std({ roughness: .75 });
  M.boxes = std({ map: tex(canvas(512, 512, (g) => {
    g.fillStyle = '#5b616c'; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
      const X = x * 128, Y = y * 64, q = g.createLinearGradient(X, Y, X, Y + 64); q.addColorStop(0, '#b9bfca'); q.addColorStop(1, '#868d9a');
      g.fillStyle = q; g.fillRect(X + 4, Y + 4, 120, 56); g.strokeStyle = '#3c414b'; g.lineWidth = 2; g.strokeRect(X + 9, Y + 9, 110, 46);
      g.fillStyle = '#d6a643'; g.fillRect(X + 88, Y + 24, 18, 18); g.fillStyle = '#20222a'; g.fillRect(X + 95, Y + 28, 4, 10);
      g.fillStyle = '#31353e'; g.font = '700 15px sans-serif'; g.fillText(String(101 + y * 4 + x), X + 20, Y + 38);
    }
  })), metalness: .65, roughness: .42 }, 2);
  M.glass = new THREE.MeshStandardMaterial({ color: 0xbfd6e6, transparent: true, opacity: .2, roughness: .04, metalness: .2, vertexColors: true, side: THREE.DoubleSide, depthWrite: false });
  M.alarm = new THREE.MeshStandardMaterial({ color: 0x3a0606, emissive: 0xff1410, emissiveIntensity: 0, vertexColors: true }); M.alarm.userData.noCast = true;
  M.warm = new THREE.MeshStandardMaterial({ color: 0xffe6c0, emissive: 0xffc98a, emissiveIntensity: 1.6, vertexColors: true }); M.warm.userData.noCast = true;
  M.lamp = new THREE.MeshStandardMaterial({ color: 0xff8a2a, emissive: 0xff6a12, emissiveIntensity: 1.5, vertexColors: true }); M.lamp.userData.noCast = true;
  // Cepheler: 4x4 pencere, kat yüksekliği 3.5 m
  const facade = (wall, glass, ww, wh, seed, mull) => {
    const r = rng(seed), lit = []; for (let i = 0; i < 64; i++) lit.push(r() < .26 ? .35 + r() * .65 : 0);
    const draw = em => canvas(512, 512, g => {
      g.fillStyle = em ? '#000' : wall; g.fillRect(0, 0, 512, 512);
      if (!em) for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,255,255'},.05)`; g.fillRect(r() * 512, r() * 512, 2 + r() * 10, 2 + r() * 5); }
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const W = 64 * ww, Hh = 64 * wh, X = x * 64 + (64 - W) / 2, Y = y * 64 + (64 - Hh) / 2, l = lit[(y * 8 + x) % 64];
        if (em) { if (l) { g.fillStyle = `rgba(255,${170 + l * 40 | 0},${90 + l * 50 | 0},${l})`; g.fillRect(X, Y, W, Hh); } continue; }
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X - 2, Y - 3, W + 4, Hh + 5);
        const q = g.createLinearGradient(X, Y, X + W, Y + Hh); q.addColorStop(0, glass[0]); q.addColorStop(1, glass[1]); g.fillStyle = q; g.fillRect(X, Y, W, Hh);
        g.fillStyle = mull; if (ww > .5) g.fillRect(X + W / 2 - 1, Y, 2, Hh); g.fillRect(X - 3, Y + Hh, W + 6, 3);
      }
    });
    return std({ map: tex(draw(false)), emissiveMap: tex(draw(true)), emissive: 0xffffff, emissiveIntensity: .9, roughness: .62, metalness: .08 }, 28);
  };
  M.fac = [
    facade('#b48d78', ['#3b4460', '#8d7f92'], .46, .58, 3, '#e6d6c6'),
    facade('#d9c7b4', ['#3a4058', '#a08c93'], .56, .6, 5, '#7a6658'),
    facade('#5d6278', ['#33405f', '#a7909c'], .88, .74, 9, '#3b3f52'),
    facade('#8c5a48', ['#2f3650', '#84788a'], .44, .6, 13, '#e3d2bf'),
  ];
  return M;
}
function hash2(a, b) { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); }

/* ---------- Gökyüzü: bir kez pişirilir ---------- */
export function makeSky(renderer, scene) {
  const rt = new THREE.WebGLRenderTarget(2048, 1024, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false, uniforms: { sun: { value: V(.38, .1, .92).normalize() } },
    vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u; uniform vec3 sun;
    float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
      return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float f(vec3 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}
    void main(){
      float ph=(u.x-.5)*6.28318,th=(u.y-.5)*3.14159; vec3 d=vec3(cos(th)*cos(ph),sin(th),cos(th)*sin(ph));
      float y=max(d.y,0.),s=max(dot(d,sun),0.),sh=max(dot(normalize(vec3(d.x,.0001,d.z)),normalize(vec3(sun.x,0.,sun.z))),0.);
      vec3 hor=mix(vec3(.56,.33,.36),vec3(1.25,.55,.24),pow(sh,2.5)), mid=mix(vec3(.3,.2,.36),vec3(.62,.3,.38),pow(sh,2.)), top=vec3(.085,.075,.2);
      vec3 c=mix(hor,mid,smoothstep(0.,.2,y)); c=mix(c,top,smoothstep(.12,.75,y));
      c+=vec3(1.3,.62,.25)*pow(s,24.)*.8+vec3(5.,3.4,1.9)*smoothstep(.9988,.9994,s);
      if(d.y>.005){ vec3 p=vec3(d.x,0.,d.z)/(d.y+.13)*1.5; p.y=3.;
        float q=f(p*vec3(1.,1.,1.5)), m=smoothstep(.49,.72,q)*smoothstep(.01,.1,d.y);
        float l=f(p*vec3(1.,1.,1.5)+vec3(sun.x,0.,sun.z)*.3), e=clamp((q-l)*3.5+.45,0.,1.);
        vec3 lit=mix(vec3(.95,.45,.3),vec3(2.1,1.05,.42),pow(sh,2.)), dk=mix(vec3(.2,.14,.27),vec3(.4,.2,.27),sh);
        c=mix(c,mix(dk,lit,e),m*.86);}
      if(d.y<0.) c=mix(hor*.8,vec3(.16,.12,.22),smoothstep(0.,-.3,d.y));
      gl_FragColor=vec4(c,1.);}`
  }));
  const s = new THREE.Scene(); s.add(quad); quad.frustumCulled = false;
  renderer.setRenderTarget(rt); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(null);
  rt.texture.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(rt.texture).texture; pm.dispose();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4200, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: rt.texture }, f: { value: new THREE.Color(0, 0, 0) }, k: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: 'varying vec3 d; void main(){d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d; uniform sampler2D t; uniform vec3 f,k; void main(){vec3 n=normalize(d); vec2 q=vec2(atan(n.z,n.x)*.1591549+.5,asin(n.y)*.3183099+.5);
      gl_FragColor=vec4(mix(texture2D(t,q).rgb*k,f,smoothstep(.025,-.02,n.y)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }));
  dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome); scene.environment = env;
  return { dome, env, rt };
}

/* ---------- Ada ---------- */
const landMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
export function island(R, hh, seed, ring = true) {
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(R * 2, R * 2, 56, 56); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i) / R, Z = p.getZ(i) / R, n = fbm(X * .5 + .5 + seed * .13, Z * .5 + .5, 5, 5), e = clamp(1 - Math.hypot(X, Z) * (.85 + n * .5), 0, 1), rg = 1 - Math.abs(fbm(X * .5 + .5, Z * .5 + .5 + seed * .21, 9, 4) * 2 - 1);
    const h = Math.pow(e, .8) * hh * (.4 + rg * .8) - 3; p.setY(i, h < -2.9 ? -70 : h);
    if (h < 2 + hh * .035) a.set(0xd6b98c); else a.set(0x46552a).lerp(new THREE.Color(0x6d5f4c), clamp(rg * 1.3 - .4 + h / hh * .3, 0, 1)); c[i * 3] = a.r; c[i * 3 + 1] = a.g; c[i * 3 + 2] = a.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, landMat));
  if (ring) { // kıyı boyunca turkuaz sığlık
    const cv = canvas(128, 128, k => { const im = k.createImageData(128, 128), d = im.data; for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const X = x / 64 - 1, Z = y / 64 - 1, n = fbm(X * .5 + .5 + seed * .13, Z * .5 + .5, 5, 5), e = 1 - Math.hypot(X, Z) * (.85 + n * .5), o = (y * 128 + x) * 4, f = Math.exp(-Math.abs(e) * 42), q = Math.exp(-Math.abs(e) * 13); d[o] = 70 + 150 * f; d[o + 1] = 150 + 85 * f; d[o + 2] = 165 + 60 * f; d[o + 3] = Math.hypot(X, Z) > .97 ? 0 : 205 * q; } k.putImageData(im, 0, 0); });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: tex(cv), color: 0xd8cfd6 })); q.rotation.x = -Math.PI / 2; q.position.y = 1 + R * .005; g.add(q); }
  return g;
}

/* ---------- Şehir ---------- */
export function makeCity(scene, M, col, hi) {
  const r = rng(42), B = new Static(col), D = new Static(null), g = new THREE.Group(); scene.add(g);
  const plane = (w, d, x, z, y, m) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); q.rotation.x = -Math.PI / 2; q.position.set(x, y, z); q.receiveShadow = true; g.add(q); return q; };
  const asph = M.road.clone(); asph.vertexColors = false; asph.map = M.road.map.clone(); asph.map.repeat.set(104, 78); plane(940, 702, 0, -165, -.15, asph);
  const coast = (k, y, color) => { const sh = new THREE.Shape(); for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2, n = fbm(i / 90, .3, 6, 4), c = Math.cos(a), q = Math.sin(a), X = c * (1750 + n * 500 - 250) * k, Z = q > 0 ? q * 380 * k : q * (1500 + n * 500) * k; i ? sh.lineTo(X, -(Z - 190 + (k - 1) * 20)) : sh.moveTo(X, -(Z - 190)); } const q = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color, roughness: 1 })); q.rotation.x = -Math.PI / 2; q.position.y = y; q.receiveShadow = true; g.add(q); };
  coast(1.012, -.9, 0xc9a67e); coast(1, -.5, 0x4d4b33);
  const tints = [0xffffff, 0xf3dccb, 0xe0d6e4, 0xffe9cf, 0xd4cbd2];
  const roofStuff = (x, y, z, w, d) => {
    B.box(M.roof, x, y, z, w, .3, d, { c: false });
    for (const s of [-1, 1]) { D.box(M.plain, x + s * (w / 2 - .15), y, z, .3, .9, d, { color: 0xa89a92 }); D.box(M.plain, x, y, z + s * (d / 2 - .15), w, .9, .3, { color: 0xa89a92 }); }
    const n = 1 + (r() * 4 | 0);
    for (let i = 0; i < n; i++) { const sx = 1.4 + r() * 2.6, sh = 1 + r() * 1.8; D.box(M.plain, x + (r() - .5) * (w - 6), y + .3, z + (r() - .5) * (d - 6), sx, sh, 1.4 + r() * 2, { color: [0xb9b3b4, 0x8d8890, 0xc9bcae][r() * 3 | 0] }); }
    if (r() < .25) { const a = x + (r() - .5) * (w - 8), b = z + (r() - .5) * (d - 8); D.geo(M.wood, new THREE.CylinderGeometry(1.6, 1.6, 3, 12), a, y + 3.6, b); D.geo(M.dark, new THREE.ConeGeometry(1.8, 1, 12), a, y + 5.6, b); for (const q of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) D.box(M.dark, a + q[0], y, b + q[1], .16, 2.2, .16); }
  };
  for (let i = -6; i <= 6; i++) for (let j = -7; j <= 2; j++) {
    const cx = i * 70, cz = j * 70; D.box(M.walk, cx, -.15, cz, 52, .15, 52);
    if (!i && !j) continue;
    const park = (i === 1 && j === 0) || r() < .07; if (park) { D.box(M.plain, cx, 0, cz, 44, .04, 44, { color: 0x4c5a30 }); continue; }
    const far = Math.hypot(i, Math.min(j, 0)), nx = r() < .35 ? 1 : 2, nz = r() < .35 ? 1 : 2, lw = 48 / nx, ld = 48 / nz;
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      const w = lw - 2 - r() * 4, d = ld - 2 - r() * 4, x = cx - 24 + lw * (a + .5), z = cz - 24 + ld * (b + .5);
      let h = j > 0 ? 7 + r() * 5 : 12 + r() * 14 + (far > 1.5 ? r() * r() * 75 : 0); if (j < 0 && Math.abs(i) < 2 && j > -2) h = 14 + r() * 10; h = Math.round(h / 3.5) * 3.5;
      const m = M.fac[h > 45 ? 2 : r() * 4 | 0], color = tints[r() * 5 | 0];
      B.box(m, x, 0, z, w, h, d, { color }); D.box(M.plain, x, 0, z, w + .3, 1, d + .3, { color: 0x6f6468 });
      if (h > 30 && r() < .7) { const h2 = 7 + Math.round(r() * 5) * 3.5; B.box(m, x, h, z, w * .66, h2, d * .66, { color }); roofStuff(x, h + h2, z, w * .66, d * .66); B.box(M.roof, x, h, z, w, .3, d, { c: false }); if (r() < .5) D.box(M.dark, x, h + h2, z, .3, 9, .3); }
      else roofStuff(x, h, z, w, d);
    }
  }
  // Yol çizgileri ve yaya geçitleri
  for (let i = -6; i < 6; i++) for (let t = -500; t < 190; t += 7) { const q = ((t + 35) % 70 + 70) % 70 - 35; if (Math.abs(q) < 25) D.box(M.plain, i * 70 + 35, -.14, t, .22, .02, 2.6, { color: 0xe8dccb }); }
  for (let j = -7; j <= 2; j++) for (let t = -440; t < 440; t += 7) { const q = ((t + 35) % 70 + 70) % 70 - 35; if (Math.abs(q) < 25) D.box(M.plain, t, -.14, j * 70 + 35, 2.6, .02, .22, { color: 0xe8dccb }); }
  for (const sx of [-1, 1]) for (let k = 0; k < 9; k++) { D.box(M.plain, sx * 35 - 7.2 + k * 1.8, -.14, 23, .9, .02, 4, { color: 0xe8dccb }); D.box(M.plain, sx * 23, -.14, 35 - 7.2 + k * 1.8, 4, .02, .9, { color: 0xe8dccb }); }
  // Sahil
  D.box(M.plain, 0, -.62, 192, 940, .5, 22, { color: 0xd9b98f }); B.build(g); D.build(g, false);

  // Deniz
  const wn = normalTex(256, (u, v) => fbm(u, v, 6, 5) * .7 + fbm(v, u, 14, 3) * .3, 1.1); wn.repeat.set(330, 330);
  const spk = tex(pix(512, (u, v) => { const n = fbm(u, v, 6, 4), s = vnoise(u * 170, v * 90, 512) > .965 && n > .5 ? 1 : 0, k = .75 + n * .5; return s ? [214, 190, 205] : [50 * k, 44 * k, 78 * k]; })); spk.repeat.set(70, 70);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshStandardMaterial({ map: spk, normalMap: wn, normalScale: new THREE.Vector2(.7, .7), roughness: .24, metalness: .25, envMapIntensity: .7 }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -1.4; g.add(sea);

  // Adalar ve arka tepeler
  const hill = (x, z, ...a) => { const q = island(...a); q.position.set(x, -1.4, z); g.add(q); };
  [[-620, 900, 260, 110], [520, 1150, 330, 150], [60, 1900, 300, 90], [1400, 700, 280, 120], [-1700, 1500, 480, 190], [1700, 2100, 520, 170]].forEach((a, i) => hill(a[0], a[1], a[2], a[3], i + 1));
  [[-900, -900, 620, 190], [0, -1150, 700, 240], [950, -950, 640, 210], [-1400, -200, 520, 150], [1450, -250, 560, 160]].forEach((a, i) => hill(a[0], a[1], a[2], a[3], i + 10, false));

  // Ağaç, lamba, araba (örneklenmiş)
  const inst = (geo, mat, list, cast = true) => { const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach((q, i) => { o.position.set(q.x, q.y || 0, q.z); o.rotation.set(0, q.r || 0, 0); o.scale.setScalar(q.s || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (q.c) m.setColorAt(i, new THREE.Color(q.c)); }); m.castShadow = cast && hi; m.receiveShadow = true; m.frustumCulled = false; g.add(m); return m; };
  const trees = [], lamps = [];
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 2; j++) for (const s of [-1, 1]) for (let t = -18; t <= 18; t += 12) {
    if (!i && !j) { if (Math.abs(t) < 12) trees.push({ x: s * 24.8, z: t, s: .8, r: r() * 6 }); continue; }
    if (r() < .5) trees.push({ x: i * 70 + t + r() * 2, z: j * 70 + s * 24.6, s: .8 + r() * .5, r: r() * 6 }); if (r() < .35) trees.push({ x: i * 70 + s * 24.6, z: j * 70 + t + r() * 2, s: .8 + r() * .5, r: r() * 6 });
  }
  for (let i = 0; i < 26; i++) trees.push({ x: 70 + (r() - .5) * 40, z: (r() - .5) * 40, s: 1 + r() * .7, r: r() * 6 });
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 2; j++) for (const s of [-1, 1]) lamps.push({ x: i * 70 + 25.4 * s, z: j * 70 + 25.4, r: s > 0 ? 0 : Math.PI });
  const tk = new Kit().cyl(0x4a3528, 0, 1.3, 0, .14, .2, 2.6, 7); [[0, 3.6, 0, 1.5], [.8, 3.1, .3, 1], [-.7, 3.2, -.4, 1.05], [.1, 4.6, -.2, 1]].forEach(a => tk.add(new THREE.IcosahedronGeometry(a[3], 1), [0x4f5b2c, 0x5f6631, 0x454f28][(a[0] * 10 + 20 | 0) % 3], a[0], a[1], a[2]));
  inst(tk.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }), trees);
  for (const t of trees) if (Math.hypot(t.x, t.z) < 90) col.push({ x0: t.x - .2, x1: t.x + .2, y0: 0, y1: 2.6, z0: t.z - .2, z1: t.z + .2 });
  inst(new Kit().cyl(0x2c2a30, 0, 2.7, 0, .06, .1, 5.4, 7).box(0x2c2a30, .6, 5.4, 0, 1.3, .1, .14).geo(), M.plain, lamps);
  inst(new THREE.BoxGeometry(.6, .1, .26), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.1, 1.1) }), lamps.map(l => ({ x: l.x + Math.cos(l.r) * 1, z: l.z, y: 5.32, r: l.r })), false);
  const cars = [], cc = [0xb02a2a, 0xe8e4de, 0x2f3b5c, 0x1f1f24, 0x8a8d94, 0xd99a2b, 0x4b6b60];
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 2; j++) for (let t = -20; t <= 20; t += 6.5) {
    if (!i && !j) continue; if (r() < .42) cars.push({ x: i * 70 + t, z: j * 70 + 28, y: -.15, r: r() < .5 ? 0 : Math.PI, c: cc[r() * 7 | 0] }); }
  const moving = []; for (let i = 0; i < 26; i++) { const ax = r() < .5, l = (r() * 7 | 0) - 3, dir = r() < .5 ? 1 : -1; if (!ax && l === 0) continue; moving.push({ ax, l: l * 70 + 35 + dir * (ax ? -3 : 3), dir, p: (r() - .5) * 600, v: 9 + r() * 6, x: 0, z: 0, y: -.15, c: cc[r() * 7 | 0] }); }
  const carMesh = inst(carGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .35 }), [...cars, ...moving]);
  const o = new THREE.Object3D(), n0 = cars.length;
  for (const c of cars) if (Math.hypot(c.x, c.z) < 130) col.push({ x0: c.x - 2.2, x1: c.x + 2.2, y0: -.15, y1: 1.3, z0: c.z - 1, z1: c.z + 1 });
  return { group: g, sea, spk, wn, update(dt, t) {
    if (!g.visible) return;
    wn.offset.set(t * .012, t * .02); spk.offset.set(t * .0006, t * .001);
    moving.forEach((c, i) => { c.p += c.dir * c.v * dt; if (c.p > 320) c.p = -320; if (c.p < -320) c.p = 320; if (c.ax) { o.position.set(c.p, -.15, c.l); o.rotation.y = c.dir > 0 ? 0 : Math.PI; } else { o.position.set(c.l, -.15, c.p * .8 - 90); o.rotation.y = c.dir > 0 ? -Math.PI / 2 : Math.PI / 2; } o.updateMatrix(); carMesh.setMatrixAt(n0 + i, o.matrix); });
    carMesh.instanceMatrix.needsUpdate = true;
  } };
}
export function carGeo(van) {
  const k = new Kit(); k.seg = 1;
  k.box(0xffffff, 0, .62, 0, 4.4, .62, 1.85, .2); if (van) k.box(0xffffff, -.35, 1.45, 0, 3.7, 1.3, 1.8, .18).box(0x10131c, 1.52, 1.5, 0, .1, .7, 1.5); else k.box(0x12151f, -.15, 1.15, 0, 2.3, .6, 1.6, .22).box(0xffffff, -.15, 1.44, 0, 1.7, .09, 1.5, .04);
  for (const x of [-1.35, 1.35]) for (const z of [-.86, .86]) k.cyl(0x0c0c0e, x, .36, z, .36, .36, .24, 14, Math.PI / 2).cyl(0x8a8d94, x, .36, z + Math.sign(z) * .1, .2, .2, .08, 10, Math.PI / 2);
  for (const z of [-.6, .6]) k.box(0xfff2c8, 2.19, .7, z, .06, .16, .36).box(0xa01414, -2.19, .7, z, .06, .14, .36); return k.geo();
}

/* ---------- Banka ---------- */
export function makeBank(scene, M, col) {
  const S = new Static(col), I = new Static(col), g = new THREE.Group(); scene.add(g);
  const R = { group: g, loot: [], colliders: {}, hooks: {} };
  /* dış kabuk */
  for (const s of [-1, 1]) S.box(M.stone, s * 17.75, 0, -1, 2.5, ROOF, 46);
  S.box(M.stone, 0, 0, -23.6, 33, ROOF, .8);
  // Ön duvar: kapı ve pencere boşlukları
  const wins = [-12.5, -7, 7, 12.5], ww = 3.2; let x = -16.5;
  for (const [a, b] of [...wins.slice(0, 2).map(c => [c - ww / 2, c + ww / 2]), [-2.4, 2.4], ...wins.slice(2).map(c => [c - ww / 2, c + ww / 2]), [16.5, 16.5]]) { if (a > x) S.box(M.stone, (a + x) / 2, 0, 21.5, a - x, 10.4, 1); x = b; }
  for (const c of wins) {
    S.box(M.stone, c, 0, 21.5, ww, 1.2, 1).box(M.stone, c, 7.6, 21.5, ww, 2.8, 1); S.box(M.stone, c, 1.05, 22.15, ww + .5, .22, .5, { c: false });
    for (const k of [-.55, .55]) S.box(M.dark, c + k, 1.2, 21.5, .07, 6.4, .1, { c: false }); for (const k of [2.8, 4.4, 6]) S.box(M.dark, c, k, 21.5, ww, .07, .1, { c: false });
    S.box(M.glass, c, 1.2, 21.5, ww, 6.4, .03, { c: false }); S.solid(c, 1.2, 21.5, ww, 6.4, .1, 'glass');
  }
  S.box(M.stone, 0, 4.6, 21.5, 4.8, .8, 1).box(M.stone, 0, 8, 21.5, 4.8, 2.4, 1); S.box(M.glass, 0, 5.4, 21.5, 4.8, 2.6, .03, { c: false }); S.solid(0, 5.4, 21.5, 4.8, 2.6, .1, 'glass');
  for (const k of [-1.2, 0, 1.2]) S.box(M.gold, k, 5.4, 21.5, .06, 2.6, .1, { c: false });
  // Çatı: tavan penceresinin etrafında dört parça
  for (const s of [-1, 1]) S.box(M.roof, s * 11.5, 10.4, -1, 15, 1.2, 46, { c: false }); S.box(M.roof, 0, 10.4, -9.5, 8, 1.2, 29, { c: false }).box(M.roof, 0, 10.4, 18.5, 8, 1.2, 7, { c: false });
  for (const s of [-1, 1]) S.solid(s * 11.5, 10, -1, 15, 1.6, 46); S.solid(0, 10, -9.5, 8, 1.6, 29); S.solid(0, 10, 18.5, 8, 1.6, 7);
  for (const s of [-1, 1]) { S.box(M.stone, s * 18.7, ROOF, -1, .6, 1, 46); S.box(M.stone, s * 18.7, ROOF + 1, -1, .9, .16, 46.3, { c: false }); }
  S.box(M.stone, 0, ROOF, -23.7, 38, 1, .6).box(M.stone, 0, ROOF + 1, -23.7, 38.3, .16, .9, { c: false });
  // Giriş sütunları ve alınlık
  S.box(M.stone, 0, 9.4, 23.8, 38, 2.2, 3.7).box(M.stone, 0, ROOF, 25.4, 38, 1, .6).box(M.stone, 0, ROOF + 1, 25.4, 38.4, .2, 1, { c: false }).box(M.stone, 0, 9.2, 23.9, 38.6, .3, 4, { c: false });
  for (const c of [-16, -9.8, -4.2, 4.2, 9.8, 16]) { S.geo(M.stone, new THREE.CylinderGeometry(.62, .74, 8.2, 22), c, 4.7, 24.4); S.box(M.stone, c, 0, 24.4, 1.9, .6, 1.9, { c: false }).box(M.stone, c, 8.7, 24.4, 1.7, .5, 1.7, { c: false }); S.solid(c, 0, 24.4, 1.5, 9.2, 1.5); }
  const sign = (txt, w, h, px, color = '#f2c66a') => { const t = tex(canvas(1024, 1024 * h / w | 0, (k, W, Hh) => { k.fillStyle = color; k.font = `700 ${px}px "Cinzel","Times New Roman",serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(txt, W / 2, Hh / 2); })); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, metalness: .7, roughness: .35, emissive: 0xffb84a, emissiveMap: t, emissiveIntensity: .35 })); };
  const s1 = sign('MERKEZ  BANKASI', 20, 1.6, 78); s1.position.set(0, 10.5, 25.68); g.add(s1);
  // Çatı ekipmanı: siper
  const ac = (a, b, w, d, h = 1.5) => { S.box(M.plain, a, ROOF, b, w, h, d, { color: 0xb5b0b4, r: .06 }); S.geo(M.dark, new THREE.CylinderGeometry(.5, .5, .08, 18), a, ROOF + h + .04, b); for (let i = 0; i < 5; i++) S.box(M.dark, a, ROOF + .3 + i * .22, b + d / 2 + .01, w * .8, .06, .03, { c: false }); };
  ac(-11, 12, 3, 2); ac(-10, 0, 2.4, 2.4); ac(11, 3, 3, 2.2); ac(12, 14, 2.2, 2.2, 1.3); ac(0, -4, 4, 1.8); ac(-7, -14, 3, 2); ac(8, -13, 2.4, 3);
  S.box(M.stone, 13, ROOF, -19, 5, 2.8, 5).box(M.dark, 13, ROOF, -16.45, 1.3, 2.2, .1, { c: false }).box(M.lamp, 13, ROOF + 2.35, -16.42, .5, .12, .1, { c: false });
  for (const a of [-14.5, 14.5]) { S.geo(M.steel, new THREE.CylinderGeometry(.35, .35, 1.6, 12), a, ROOF + .8, -6); S.geo(M.steel, new THREE.SphereGeometry(.5, 12, 8), a, ROOF + 1.7, -6); }
  // Tavan penceresi kasnağı
  for (const s of [-1, 1]) { S.box(M.dark, s * 4.1, ROOF, 10, .3, .5, 10.5); S.box(M.dark, 0, ROOF, 10 + s * 5.1, 8.5, .5, .3); }
  const sky = new THREE.Group(), pane = new THREE.MeshStandardMaterial({ color: 0xffd9b0, emissive: 0xffb060, emissiveIntensity: .25, transparent: true, opacity: .34, roughness: .05, metalness: .3, side: THREE.DoubleSide });
  const fr = new Static(null); for (let i = 1; i < 4; i++) fr.box(M.dark, -4 + i * 2, ROOF + .36, 10, .1, .12, 10, {}); for (let i = 1; i < 5; i++) fr.box(M.dark, 0, ROOF + .36, 5 + i * 2, 8, .12, .1, {}); fr.build(sky);
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(8, 10), pane); pm.rotation.x = -Math.PI / 2; pm.position.set(0, ROOF + .4, 10); sky.add(pm); g.add(sky); R.skylight = sky; R.colliders.sky = S.solid(0, ROOF - .1, 10, 8, .5, 10, 'sky');

  /* iç mekân */
  const flr = (m, x, z, w, d, y = .01) => I.geo(m, new THREE.BoxGeometry(w, .02, d), x, y, z); flr(M.floor, 0, 4.7, 33, 33); flr(M.red, 0, -9, 33, 6); flr(M.carpet, 0, -17.9, 16, 10.4);
  flr(M.red, 0, 3.5, 3.4, 17, .025); for (const s of [-1, 1]) I.box(M.gold, s * 1.75, .02, 3.5, .1, .03, 17, { c: false });
  // Ön ve yan duvar kaplaması
  for (const s of [-1, 1]) { I.box(M.plaster, s * 16.4, 0, -1, .2, 10, 45, { c: false }); I.box(M.wood, s * 16.25, 0, -1, .16, 1.5, 44, { c: false }); I.box(M.gold, s * 16.18, 1.5, -1, .1, .06, 44, { c: false }).box(M.gold, s * 16.2, 8.6, 7.6, .1, .1, 27, { c: false });
    for (const z of [0, 7, 14]) { I.box(M.wood, s * 16.25, 2.2, z, .1, 5.4, 4.4, { c: false }).box(M.plaster, s * 16.2, 2.4, z, .1, 5, 4, { c: false }); for (const q of [-1.9, 1.9]) I.box(M.gold, s * 16.13, 2.5, z + q, .04, 4.8, .04, { c: false }); } }
  for (const s of [-1, 1]) I.box(M.plaster, s * 9.5, 0, -5.7, 13, 10, .6).box(M.wood, s * 9.9, 0, -5.34, 13, 5, .12, { c: false }).box(M.gold, s * 9.9, 5, -5.34, 13, .08, .16, { c: false });
  I.box(M.plaster, 0, 5, -5.7, 6, 5, .6); for (const s of [-1, 1]) I.box(M.wood, s * 3.15, 0, -5.7, .4, 5.2, .9); I.box(M.wood, 0, 4.9, -5.7, 6.7, .4, .9, { c: false }).box(M.gold, 0, 4.86, -5.7, 6, .05, .95, { c: false });
  const ceil = (m, x, y, z, w, d) => I.geo(m, new THREE.BoxGeometry(w, .12, d), x, y, z);
  for (const s of [-1, 1]) ceil(M.plaster, s * 10.3, 9.95, 8, 12.6, 27); ceil(M.plaster, 0, 9.95, -.2, 8, 10.6); ceil(M.plaster, 0, 9.95, 18.2, 8, 6.4);
  for (const s of [-1, 1]) { // koyu ahşap kiriş + kırmızı alarm şeridi
    I.box(M.wood, s * 9.2, 9.35, 8, .9, .6, 27, { c: false }); I.box(M.alarm, s * 8.7, 9.42, 8, .08, .12, 26.8, { c: false }).box(M.alarm, s * 9.7, 9.42, 8, .08, .12, 26.8, { c: false });
    I.box(M.wood, s * 4.25, 9.3, 10, .5, .8, 10.9, { c: false }); I.box(M.wood, 0, 9.3, 10 + s * 5.2, 9, .8, .5, { c: false }); I.box(M.warm, s * 15.9, 9.55, 8, .2, .1, 26, { c: false }); }
  for (let z = -2; z < 21; z += 5.6) for (const s of [-1, 1]) I.box(M.wood, s * 12.9, 9.55, z, 6.6, .4, .5, { c: false });
  // Sütunlar
  for (const s of [-1, 1]) for (const z of [0, 7.5, 15]) { I.geo(M.plaster, new THREE.CylinderGeometry(.5, .56, 8.2, 24), s * 7.2, 4.9, z); I.box(M.wood, s * 7.2, 0, z, 1.5, .8, 1.5, { c: false }).box(M.gold, s * 7.2, .8, z, 1.36, .1, 1.36, { c: false }).box(M.gold, s * 7.2, 8.9, z, 1.3, .14, 1.3, { c: false }).box(M.wood, s * 7.2, 9.02, z, 1.6, .4, 1.6, { c: false }); I.solid(s * 7.2, 0, z, 1.25, 9, 1.25); }
  // Vezneler
  for (const s of [-1, 1]) {
    I.box(M.wood, s * 11, 0, 6.5, .9, 1.1, 14).box(M.floor, s * 11, 1.1, 6.5, 1.25, .1, 14.3, { c: false, color: 0xffeee0 }).box(M.warm, s * 10.46, 1.02, 6.5, .03, .04, 14, { c: false });
    for (let z = -.2; z < 14; z += 2.24) { I.box(M.gold, s * 10.53, .14, z + .4, .03, .8, 1.7, { c: false }).box(M.wood, s * 10.51, .18, z + .4, .04, .72, 1.6, { c: false }); I.box(M.gold, s * 11, 1.2, z - .3, .06, 1.1, .06, { c: false }); }
    I.box(M.glass, s * 11, 1.3, 6.5, .02, .95, 13.6, { c: false }).box(M.gold, s * 11, 2.3, 6.5, .08, .06, 13.8, { c: false });
    for (const z of [2, 6.5, 11]) { I.box(M.dark, s * 11.9, 1.05, z, .06, .42, .62, { c: false, color: 0x777788 }).box(M.dark, s * 12, 0, z, .6, 1.05, 1.6, { c: false }); I.box(M.lamp, s * 11.35, 1.5, z + .9, .22, .2, .22, { c: false }).box(M.gold, s * 11.35, 1.2, z + .9, .05, .32, .05, { c: false }); }
    I.box(M.stone, s * 4.9, 0, 2.6, 1.9, .95, 1.1, { r: .05 }); I.box(M.stone, s * 4.9, 0, 17.8, 1.9, .95, 1.1, { r: .05 });
    for (const z of [2.6, 17.8]) for (let i = 0; i < 9; i++) I.geo(M.plain, new THREE.ConeGeometry(.16, .9, 5), s * 4.9 + (i % 3 - 1) * .5, 1.3, z + ((i / 3 | 0) - 1) * .26, { rx: (i % 3 - 1) * .3, rz: (i % 2 - .5) * .5, color: i % 2 ? 0x55642f : 0x3f4d26 });
    I.box(M.wood, s * 16.1, 0, 17.6, .2, 3, 1.9, { c: false }).box(M.gold, s * 15.96, 1.35, 17, .06, .16, .06, { c: false });
  }
  // Avizeler yerine pirinç halkalar
  for (const s of [-1, 1]) for (const z of [4, 12]) { I.geo(M.gold, new THREE.TorusGeometry(.95, .05, 8, 28), s * 12.9, 7.6, z, { rx: Math.PI / 2 }); I.geo(M.warm, new THREE.TorusGeometry(.95, .035, 6, 28), s * 12.9, 7.53, z, { rx: Math.PI / 2 }); I.box(M.gold, s * 12.9, 7.6, z, .03, 2, .03, { c: false }); }
  const s2 = sign('MERKEZ BANKASI', 7, .9, 104); s2.position.set(0, 7.2, -5.36); g.add(s2);
  // Ara salon
  ceil(M.plaster, 0, 5.2, -9, 33, 6); I.solid(0, 5.15, -14.6, 33, .6, 18); for (const s of [-1, 1]) { I.box(M.alarm, s * 5, 5.06, -9, .1, .08, 5.9, { c: false }).box(M.wood, s * 5.4, 4.95, -9, .6, .22, 5.9, { c: false }); I.box(M.wood, s * 5.6, 0, -11.55, 3.4, 1, .8).box(M.floor, s * 5.6, 1, -11.55, 3.6, .07, .95, { c: false, color: 0xffeee0 }); for (const q of [-.85, .85]) I.box(M.gold, s * 5.6 + q, .12, -11.13, 1.5, .03, .02, { c: false }).box(M.gold, s * 5.6 + q, .85, -11.13, 1.5, .03, .02, { c: false });
    I.geo(M.lamp, new THREE.CylinderGeometry(.16, .28, .36, 14, 1), s * 6.4, 1.62, -11.55); I.box(M.gold, s * 6.4, 1.05, -11.55, .05, .4, .05, { c: false }); I.box(M.red, s * 11, 0, -7.2, 3, .5, 1).box(M.red, s * 11, .5, -6.8, 3, .55, .3, { c: false }).box(M.wood, s * 11, 0, -10.6, 2.4, .9, 1); }
  // Kasa duvarı ve kasa
  for (const s of [-1, 1]) { I.box(M.wood, s * 9.3, 0, -12.4, 14.4, 5.2, .8); for (let i = 0; i < 5; i++) I.box(M.gold, s * (3.6 + i * 2.6), .3, -11.97, .04, 4.6, .03, { c: false }); I.box(M.stone, s * 12.3, 0, -17.9, 8.2, 5.2, 10.4); I.box(M.boxes, s * 8.15, 0, -17.9, .1, 4.9, 10.2, { c: false }); }
  I.box(M.wood, 0, 4.2, -12.4, 4.4, 1, .8); I.box(M.boxes, 0, 0, -23.1, 16, 4.9, .2, { c: false }); ceil(M.steel, 0, 5.15, -17.9, 16.4, 10.4);
  I.geo(M.steel, new THREE.TorusGeometry(2.42, .3, 12, 44), 0, 2.1, -11.95); for (const s of [-1, 1]) I.box(M.warm, s * 5, 5.05, -17.9, .12, .06, 9, { c: false }).box(M.alarm, s * 7.9, 4.85, -17.9, .08, .1, 10, { c: false });
  for (const s of [-1, 1]) { I.box(M.steel, s * 5.6, 0, -16.2, 1.5, .8, 3.2).box(M.steel, s * 5.6, 0, -20.8, 1.5, .8, 2.8); }
  I.geo(M.plaster, new THREE.BoxGeometry(1.1, .9, 1.1), 0, .45, -20.4); I.box(M.gold, 0, .9, -20.4, 1.25, .08, 1.25, { c: false }).box(M.warm, 0, .03, -20.4, 1.5, .05, 1.5, { c: false }); I.solid(0, 0, -20.4, 1.2, 1.5, 1.2);

  S.build(g); I.build(g);

  /* hareketli parçalar */
  const door = new THREE.Group(), dk = new Kit(); dk.cyl(0xa9afb9, 0, 0, 0, 2.3, 2.3, .5, 48, Math.PI / 2).tor(0x6d737f, 0, 0, .26, 2, .1, 0, 0, 0, Math.PI * 2, 48).tor(0x6d737f, 0, 0, .26, 1.25, .06, 0, 0, 0, Math.PI * 2, 40).cyl(0xd6a643, 0, 0, .34, .34, .4, .3, 20, Math.PI / 2).tor(0xd6a643, 0, 0, .55, .72, .05, 0, 0, 0, Math.PI * 2, 32);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; dk.cyl(0x8a909c, Math.cos(a) * 1.64, Math.sin(a) * 1.64, .3, .13, .13, .16, 10, Math.PI / 2); } for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; dk.cyl(0xd6a643, Math.cos(a) * .36, Math.sin(a) * .36, .55, .035, .035, .72, 8, 0, 0, a - Math.PI / 2); }
  door.add(dk.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .9, roughness: .3 }))); door.position.set(0, 2.1, -12); g.add(door); R.door = door; R.colliders.door = I.solid(0, 0, -12.2, 4.4, 4.4, .9, 'door');
  const fd = new THREE.Group(), fk = new Static(null); for (const s of [-1, 1]) { fk.box(M.wood, s * 1.2, 0, 21.4, 2.3, 4.55, .16); for (const y of [.5, 2.5]) fk.box(M.gold, s * 1.2, y, 21.3, 1.7, .05, .04).box(M.gold, s * 1.2, y + 1.6, 21.3, 1.7, .05, .04); fk.box(M.gold, s * .25, 1.9, 21.25, .07, .6, .1); } fk.build(fd); g.add(fd); R.front = fd; R.colliders.front = I.solid(0, 0, 21.4, 4.8, 4.6, .4, 'front');

  // Kırmızı dönen uyarı ışıkları
  const cone = new THREE.ConeGeometry(1.5, 7, 20, 1, true); cone.translate(0, -3.5, 0); cone.rotateZ(Math.PI / 2);
  const beamT = canvas(8, 128, k => { const q = k.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, '#fff'); q.addColorStop(1, '#000'); k.fillStyle = q; k.fillRect(0, 0, 8, 128); });
  R.beamMat = new THREE.MeshBasicMaterial({ color: 0xff2a18, map: tex(beamT), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  R.beacons = [[-5.8, 9, -4], [5.8, 9, -4], [-5.8, 9, 19.6], [5.8, 9, 19.6], [0, 4.9, -9]].map(p => { const q = new THREE.Group(); q.position.set(...p); const a = new THREE.Mesh(cone, R.beamMat), b = a.clone(); b.rotation.y = Math.PI; if (p[1] < 6) { a.scale.setScalar(.5); b.scale.setScalar(.5); } q.add(a, b); g.add(q); const d = new THREE.Mesh(new THREE.CylinderGeometry(.14, .17, .22, 12), M.alarm); d.position.set(p[0], p[1] + .05, p[2]); g.add(d); return q; });
  // Tavandan süzülen güneş
  const sh = new THREE.BufferGeometry(), dx = -SUN.x / SUN.y * 10.5, dz = -SUN.z / SUN.y * 10.5, vs = [], us = [], t3 = (a, b, c, d) => { for (const q of [a, b, c, a, c, d]) { vs.push(...q[0]); us.push(...q[1]); } };
  for (let i = 0; i <= 4; i++) { const X = -4 + i * 2, Z = 5 + i * 2.5; t3([[X, 10.5, 5], [0, 1]], [[X, 10.5, 15], [1, 1]], [[X + dx, 0, 15 + dz], [1, 0]], [[X + dx, 0, 5 + dz], [0, 0]]); t3([[-4, 10.5, Z], [0, 1]], [[4, 10.5, Z], [1, 1]], [[4 + dx, 0, Z + dz], [1, 0]], [[-4 + dx, 0, Z + dz], [0, 0]]); }
  sh.setAttribute('position', new THREE.Float32BufferAttribute(vs, 3)); sh.setAttribute('uv', new THREE.Float32BufferAttribute(us, 2));
  const st = tex(canvas(4, 128, k => { const q = k.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, '#fff'); q.addColorStop(1, '#000'); k.fillStyle = q; k.fillRect(0, 0, 4, 128); }));
  R.shaft = new THREE.Mesh(sh, new THREE.MeshBasicMaterial({ color: 0xffb070, map: st, transparent: true, opacity: .045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); g.add(R.shaft);

  /* ganimet */
  const cash = new Kit(), rr = rng(5); for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2 + (rr() * 2 | 0); c++) { const X = -.34 + a * .34, Z = -.16 + b * .32, Y = .07 + c * .13; cash.box(0x6f8f5c, X, Y, Z, .3, .12, .17, 0, 0, (rr() - .5) * .14).box(0xf0e4c6, X, Y, Z, .07, .126, .176, 0, 0, 0); }
  const gold = new Kit(); for (let l = 0; l < 3; l++) for (let a = 0; a < 3 - l; a++) for (let b = 0; b < 2; b++) gold.box(0xffc24a, (a - (2 - l) / 2) * .27, .07 + l * .135, (b - .5) * .4, .24, .12, .36, .025);
  const cm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), gm = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: .22, emissive: 0x6a3c06, emissiveIntensity: .35 });
  const cg = cash.geo(), gg = gold.geo(), put = (kind, x, z, v) => { const m = new THREE.Mesh(kind === 'cash' ? cg : gg, kind === 'cash' ? cm : gm); m.position.set(x, .8, z); m.castShadow = m.receiveShadow = true; g.add(m); R.loot.push({ kind, mesh: m, pos: V(x, 1, z), value: v, name: kind === 'cash' ? 'Nakit' : 'Külçe altın' }); };
  for (const s of [-1, 1]) { put('cash', s * 5.5, -15.3, 420000); put('cash', s * 5.5, -17.1, 420000); put('gold', s * 5.5, -20.1, 880000); put('gold', s * 5.5, -21.4, 880000); }
  const dg = diamondGeo(), dm = new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ color: 0x8fd0ff, metalness: .9, roughness: .04, flatShading: true, emissive: 0x2f86ff, emissiveIntensity: .45, envMapIntensity: 3 })); dm.position.set(0, 1.28, -20.4); dm.scale.setScalar(.24); g.add(dm);
  const cs = new THREE.Mesh(new THREE.BoxGeometry(.8, .75, .8), M.glass.clone()); cs.material.vertexColors = false; cs.material.opacity = .07; cs.position.set(0, 1.35, -20.4); g.add(cs); R.case = cs;
  R.diamond = { kind: 'diamond', mesh: dm, pos: V(0, 1.3, -20.4), value: 12500000, name: 'Gece Yıldızı elması' }; R.loot.push(R.diamond);
  // Sağlık ve cephane dolapları
  R.packs = [['med', -15.95, 1.5, -1.5], ['ammo', 15.95, 1.5, -1.5], ['med', 15.9, 1.5, -9], ['ammo', -15.9, 1.5, -9]].map(([k, x, y, z]) => {
    const q = new Kit(); q.box(k === 'med' ? 0xe9e4dc : 0x4c5638, 0, 0, 0, .22, .6, .7, .03); k === 'med' ? q.box(0xd42222, 0, 0, 0, .25, .36, .12).box(0xd42222, 0, 0, 0, .25, .12, .36) : q.box(0xe5b53f, 0, 0, 0, .25, .1, .5); const m = q.mesh(M.plain); m.position.set(x, y, z); g.add(m); return { kind: k, mesh: m, pos: V(x - Math.sign(x) * .8, 1, z), used: false }; });
  R.hooks.sky = V(0, ROOF, 10); return R;
}
export function diamondGeo() {
  const n = 10, p = [], ring = (r, y, o = 0) => Array.from({ length: n }, (_, i) => { const a = (i + o) / n * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), T = ring(.58, .42), M1 = ring(.85, .24, .5), G = ring(1, 0), f = (...v) => v.forEach(q => p.push(...q));
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; f([0, .42, 0], T[j], T[i]); f(T[i], T[j], M1[i]); f(T[j], M1[j], M1[i]); f(M1[i], G[j], G[i]); f(M1[i], M1[j], G[j]); f(G[i], G[j], [0, -.95, 0]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
}
