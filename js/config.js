// Ayarlar, kayıt ve kariyer verisi
export const TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window && innerWidth < 1100;
export const KEY = 'patronun-isleri-v1';
const base = { rep: 0, cash: 0, done: 0, best: 0, sens: 1, diff: 1, quality: TOUCH ? 'orta' : 'yuksek', sound: true, crew: {}, ops: {}, log: [] };
export const save = { ...base };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { }
export const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
export const reset = () => { const { sens, quality, sound, diff } = save; Object.assign(save, structuredClone(base), { sens, quality, sound, diff }); store(); };

// Rütbeler: itibar eşiği ve ganimetten alınan pay
export const RANKS = [
  { n: 'Çaylak', rep: 0, cut: .3 }, { n: 'Soyguncu', rep: 100, cut: .4 }, { n: 'Usta', rep: 260, cut: .5 }, { n: 'Sağ kol', rep: 460, cut: .65 }, { n: 'Patron', rep: 700, cut: 1 },
];
export const rankIx = (rep = save.rep) => RANKS.reduce((a, r, i) => rep >= r.rep ? i : a, 0);
export const isBoss = () => rankIx() === RANKS.length - 1;

export const JOBS = [
  { id: 'ucak', n: 'Özel jet', d: 'Üç bin metrede jetin üstüne in, kokpitten gir, Mavi Ay elmasını alıp atla.', pay: '29,2 milyon dolara kadar', open: true },
  { id: 'banka', n: 'Merkez Bankası', d: 'Çatıdan gir, kasayı patlat, Gece Yıldızı elmasını al, helikopterle kaç.', pay: '17,7 milyon dolara kadar', open: true },
  { id: 'tren', n: 'Altın treni', d: 'Giden trenin üstünde koş, tabelalarda eğil, kasayı delerken vagonu savun.', pay: '22,3 milyon dolara kadar', open: true },
  { id: 'muze', n: 'Şehir müzesi', d: 'Gece gizlice gir. Kameraları ve lazerleri geç, kraliyet tacını al.', pay: '24,7 milyon dolara kadar', open: true },
];
export const CREW = [
  { id: 'kazim', n: 'Kasa Kâzım', r: 'Kasa uzmanı', s: 30, cost: 1500000, shirt: 0x6a4a2a },
  { id: 'selin', n: 'Sessiz Selin', r: 'Sızma', s: 36, cost: 2600000, shirt: 0x3a3f66 },
  { id: 'deniz', n: 'Gazcı Deniz', r: 'Sürücü', s: 26, cost: 1100000, shirt: 0x2f5a52 },
  { id: 'bora', n: 'Barut Bora', r: 'Patlayıcı', s: 42, cost: 3800000, shirt: 0x7a2a22 },
];
export const OPS = [
  { id: 'kuyumcu', n: 'Kuyumcu', min: 1, need: 30, pay: 900000 },
  { id: 'zirhli', n: 'Zırhlı araç', min: 4, need: 65, pay: 3200000 },
  { id: 'liman', n: 'Liman deposu', min: 12, need: 100, pay: 8500000 },
];
// Zorluk: seçilen ayar ve rütbe birlikte belirler
export const DIFF = [{ n: 'Normal', rep: 0 }, { n: 'Zor', rep: 25 }, { n: 'Kâbus', rep: 60 }];
export const level = () => { const r = rankIx(), d = clampD(save.diff); return { r, d, guards: 5 + r + d * 2, swat: 5 + r + d, hp: (90 + r * 14) * [1, 1.15, 1.35][d], dmg: (5 + r * 1.3) * [1, 1.5, 2.1][d], acc: Math.min(.72, .34 + r * .05 + [0, .09, .17][d]), time: (150 - r * 8) * [1, .8, .6][d], shooters: 2 + d + (r > 1), gap: [1, .75, .55][d], heal: [60, 45, 30][d], bomb: [0, 9, 5.5][d] }; };
const clampD = d => d === 0 || d === 2 ? d : 1;
