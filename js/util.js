// Ortak yardımcılar: matematik, gürültü, prosedürel dokular, statik geometri birleştirici.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = t => t * t * (3 - 2 * t);
export const angDelta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function rng(seed) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Kenarları birbirine oturan (tileable) değer gürültüsü
const H = new Float32Array(65536); { const r = rng(7); for (let i = 0; i < 65536; i++) H[i] = r(); }
const hash = (x, y) => H[((x * 374761 + y * 668265) >>> 0) & 65535];
export function vnoise(x, y, p) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = smooth(x - xi), fy = smooth(y - yi);
  const m = v => ((v % p) + p) % p, a = m(xi), b = m(xi + 1), c = m(yi), d = m(yi + 1);
  return lerp(lerp(hash(a, c), hash(b, c), fx), lerp(hash(a, d), hash(b, d), fx), fy);
}
export function fbm(u, v, p, oct = 5) {
  let s = 0, a = .5, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(u * p + i * 17, v * p + i * 31, p); n += a; a *= .5; p *= 2; }
  return s / n;
}

export function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c;
}
export function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Piksel piksel renk: fn(u,v) -> [r,g,b] (0..255)
export function pix(size, fn) {
  return canvas(size, size, g => {
    const im = g.createImageData(size, size), d = im.data; let i = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const c = fn(x / size, y / size); d[i++] = c[0]; d[i++] = c[1]; d[i++] = c[2]; d[i++] = 255; }
    g.putImageData(im, 0, 0);
  });
}
export function normalTex(size, hfn, k = 2) {
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = hfn(x / size, y / size);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  return tex(pix(size, (u, v) => {
    const x = Math.round(u * size), y = Math.round(v * size);
    const dx = (at(x - 1, y) - at(x + 1, y)) * k * size / 64, dy = (at(x, y + 1) - at(x, y - 1)) * k * size / 64, l = Math.hypot(dx, dy, 1);
    return [(dx / l * .5 + .5) * 255, (dy / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255];
  }), false);
}

const _c = new THREE.Color();
export function paint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, a = new Float32Array(n * 3);
  _c.set(color); for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
// Küçük modeller için parça listesi -> tek geometri (köşe renkli)
export class Kit {
  constructor() { this.g = []; this.seg = 2; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = paint(geo, color);
    g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    this.g.push(g); return this;
  }
  box(color, x, y, z, w, h, d, r = 0, rx = 0, ry = 0, rz = 0) {
    return this.add(r ? new RoundedBoxGeometry(w, h, d, this.seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
  }
  cyl(color, x, y, z, r1, r2, h, seg = 14, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), color, x, y, z, rx, ry, rz); }
  sph(color, x, y, z, r, seg = 16) { return this.add(new THREE.SphereGeometry(r, seg, seg * .7 | 0), color, x, y, z); }
  tor(color, x, y, z, R, r, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2, seg = 20) { return this.add(new THREE.TorusGeometry(R, r, 8, seg, arc), color, x, y, z, rx, ry, rz); }
  geo() { return mergeGeometries(this.g); }
  mesh(mat, cast = true) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = cast; m.receiveShadow = true; return m; }
}

// Statik dünya: malzemeye göre birleşir, doku koordinatları dünya ölçeğinde
export class Static {
  constructor(colliders) { this.map = new Map(); this.col = colliders; }
  geo(mat, geo, x, y, z, { rx = 0, ry = 0, rz = 0, color = 0xffffff } = {}) {
    const g = paint(geo, color);
    g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)));
    const p = g.attributes.position, n = g.attributes.normal, s = 1 / (mat.userData.m || 2), uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      if (ay > ax && ay > az) { uv[i * 2] = p.getX(i) * s; uv[i * 2 + 1] = -p.getZ(i) * s; }
      else { uv[i * 2] = (ax > az ? p.getZ(i) : p.getX(i)) * s; uv[i * 2 + 1] = p.getY(i) * s; }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    if (!this.map.has(mat)) this.map.set(mat, []); this.map.get(mat).push(g); return this;
  }
  // x,z merkez; y taban
  box(mat, x, y, z, w, h, d, { c = true, color, r = 0, tag } = {}) {
    this.geo(mat, r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, { color });
    if (c && this.col) this.solid(x, y, z, w, h, d, tag); return this;
  }
  solid(x, y, z, w, h, d, tag) { const b = { x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h, z0: z - d / 2, z1: z + d / 2, tag }; this.col.push(b); return b; }
  build(parent, cast = true, receive = true) {
    const g = new THREE.Group();
    for (const [mat, list] of this.map) {
      const m = new THREE.Mesh(mergeGeometries(list), mat);
      m.castShadow = cast && !mat.transparent && !mat.userData.noCast; m.receiveShadow = receive; g.add(m);
    }
    parent.add(g); return g;
  }
}

// Işın - kutu testi. Dönen: {t, nx,ny,nz, box}
export function rayBoxes(o, d, max, boxes, skip) {
  let best = max, hit = null, ax = 0, as = 0;
  for (const b of boxes) {
    if (b.off || (skip && b.tag === skip)) continue;
    let t0 = 0, t1 = best, a = -1, s = 0, ok = true;
    for (let i = 0; i < 3; i++) {
      const oo = i === 0 ? o.x : i === 1 ? o.y : o.z, dd = i === 0 ? d.x : i === 1 ? d.y : d.z;
      const lo = i === 0 ? b.x0 : i === 1 ? b.y0 : b.z0, hi = i === 0 ? b.x1 : i === 1 ? b.y1 : b.z1;
      if (Math.abs(dd) < 1e-8) { if (oo < lo || oo > hi) { ok = false; break; } continue; }
      let n = (lo - oo) / dd, f = (hi - oo) / dd, sg = -1; if (n > f) { const q = n; n = f; f = q; sg = 1; }
      if (n > t0) { t0 = n; a = i; s = sg; } if (f < t1) t1 = f; if (t0 > t1) { ok = false; break; }
    }
    if (ok && a >= 0 && t0 < best) { best = t0; hit = b; ax = a; as = s; }
  }
  return hit ? { t: best, nx: ax === 0 ? as : 0, ny: ax === 1 ? as : 0, nz: ax === 2 ? as : 0, box: hit } : null;
}
export const money = n => '$' + Math.round(n).toLocaleString('tr-TR');
