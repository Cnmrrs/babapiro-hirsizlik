// Giriş noktası: yükleme, menü, kariyer, girdi bağlama
import { boot, G, P, keys, input, addLook, startMission, retry, toMenu, pause, slot, reload } from './game.js';
import { ui } from './ui.js';
import { initAudio, sfx, mute } from './audio.js';
import { money, clamp } from './util.js';
import { save, store, reset, TOUCH, RANKS, rankIx, isBoss, JOBS, CREW, OPS, DIFF } from './config.js';
const $ = id => document.getElementById(id), cv = $('c'); let tab = 'isler', pick = {};

/* ---------- Menü ---------- */
const LINES = ['Yeni yüz sensin demek. Masada dört iş var, hepsi zor. Paranın çoğu benim, şansın senin.', 'Fena değilsin. Muhafız sayısını artırmışlar, haberin olsun.', 'Adın duyulmaya başladı. Payını yükselttim.', 'Sağ kolumsun. Bir iki iş daha, sonra bu koltuğu konuşuruz.', 'Koltuk senin. Ekibini topla, işleri sen dağıt.'];
function menu() {
  const r = rankIx(), R = RANKS[r], N = RANKS[r + 1]; ui.show('menu', true); ui.show('result', false); ui.show('dead', false); ui.show('pause', false); $('rank').textContent = R.n; $('cash').textContent = money(save.cash); $('rank-b').style.width = (N ? (save.rep - R.rep) / (N.rep - R.rep) * 100 : 100) + '%'; $('rank-n').textContent = N ? `${N.n} olmana ${N.rep - save.rep} itibar` : `${save.done} soygun tamamlandı`; $('line').textContent = LINES[r]; $('line-w').textContent = isBoss() ? 'Eski patron' : 'Patron'; render();
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function render() {
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab)); const e = $('body');
  if (tab === 'isler') e.innerHTML = `<div class="row"><span>Zorluk</span><div class="seg">${DIFF.map((d, i) => `<button id="d-${i}" data-d="${i}" aria-pressed="${save.diff === i}">${d.n}</button>`).join('')}</div></div>` + JOBS.map(j => `<article class="${j.open ? 'open' : 'lock'}"><div><h2>${j.n}</h2><p>${j.d}</p></div><small>${j.pay}</small>${j.open ? `<button id="go-${j.id}" data-go="${j.id}" class="main">İşe başla</button>` : ''}</article>`).join('');
  if (tab === 'ekip') e.innerHTML = isBoss() ? crewHTML() : `<article class="lock"><div><h2>Ekip, patron olunca açılır</h2><p>Adam tutar, onları işe yollar, paydan yüzde yetmişini alırsın. Patronluğa ${RANKS.at(-1).rep - save.rep} itibar kaldı; temiz bir soygun 100 ile 175 arası kazandırır.</p></div></article><ol class="ranks">${RANKS.map((r, i) => `<li class="${i <= rankIx() ? 'on' : ''}"><span>${r.n}</span><b>${i === RANKS.length - 1 ? 'Payın tamamı' : 'Yüzde ' + Math.round(r.cut * 100) + ' pay'}</b></li>`).join('')}</ol>`;
  if (tab === 'ayar') e.innerHTML = `<label class="row" for="sens"><span>Bakış hassasiyeti</span><input id="sens" type="range" min=".4" max="2.2" step=".1" value="${save.sens}"></label><div class="row"><span>Grafik</span><div class="seg">${[['dusuk', 'Düşük'], ['orta', 'Orta'], ['yuksek', 'Yüksek']].map(([k, n]) => `<button id="q-${k}" data-q="${k}" aria-pressed="${save.quality === k}">${n}</button>`).join('')}</div></div><div class="row"><span>Ses</span><button id="snd" aria-pressed="${save.sound}">${save.sound ? 'Açık' : 'Kapalı'}</button></div><div class="row"><span>İlerlemeyi sıfırla</span><button id="wipe">Sıfırla</button></div><p class="note">Grafik değişince oyun yeniden yüklenir. İlerleme bu tarayıcıda saklanır.</p>`;
}
const busy = id => Object.values(save.ops).some(o => o.m.includes(id)), left = o => Math.max(0, o.end - Date.now()), mmss = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const chance = (ids, need) => clamp(CREW.filter(c => ids.includes(c.id)).reduce((a, c) => a + c.s, 0) / need * .85, 0, .95);
function crewHTML() {
  return `<div class="crew">${CREW.map(c => `<div class="${save.crew[c.id] ? 'in' : ''}"><i style="--s:#${c.shirt.toString(16).padStart(6, '0')}"></i><div><b>${c.n}</b><span>${c.r}, beceri ${c.s}</span></div>${save.crew[c.id] ? `<em>${busy(c.id) ? 'İşte' : 'Hazır'}</em>` : `<button data-hire="${c.id}" id="hire-${c.id}" ${save.cash < c.cost ? 'disabled' : ''}>${money(c.cost)}</button>`}</div>`).join('')}</div>` + OPS.map(o => {
    const a = save.ops[o.id], p = pick[o.id] || [], free = CREW.filter(c => save.crew[c.id] && !busy(c.id)); return `<article class="open op"><div><h2>${o.n}</h2><p>${o.min} dakika, ganimet ${money(o.pay)}</p></div>${a ? (left(a) ? `<small data-end="${a.end}">${mmss(left(a))}</small>` : `<button class="main" id="col-${o.id}" data-collect="${o.id}">Payı topla</button>`) : free.length ? `<div class="chips">${free.map(c => `<button id="p-${o.id}-${c.id}" data-pick="${o.id}:${c.id}" aria-pressed="${p.includes(c.id)}">${c.n}</button>`).join('')}</div><button class="main" id="send-${o.id}" data-send="${o.id}" ${p.length ? '' : 'disabled'}>${p.length ? `Yolla, şans yüzde ${Math.round(chance(p, o.need) * 100)}` : 'Adam seç'}</button>` : `<small>${Object.keys(save.crew).length ? 'Boşta adam yok' : 'Önce adam tut'}</small>`}</article>`; }).join('') + (save.log[0] ? `<p class="note">${esc(save.log[0])}</p>` : '');
}
setInterval(() => { if (G.state === 'menu' && tab === 'ekip' && isBoss()) document.querySelectorAll('[data-end]').forEach(e => { const l = Math.max(0, e.dataset.end - Date.now()); l ? e.textContent = mmss(l) : render(); }); }, 500);
$('menu').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b || b.disabled) return; initAudio(); sfx('ui'); const d = b.dataset;
  if (d.tab) { tab = d.tab; render(); } else if (d.go) play(() => startMission(d.go));
  else if (d.d) { save.diff = +d.d; store(); render(); }
  else if (d.q) { save.quality = d.q; store(); location.reload(); } else if (b.id === 'snd') { save.sound = !save.sound; store(); mute(save.sound); render(); } else if (b.id === 'wipe') { if (b.dataset.sure) { reset(); pick = {}; toMenu(); menu(); } else { b.dataset.sure = 1; b.textContent = 'Emin misin?'; } }
  else if (d.hire) { const c = CREW.find(c => c.id === d.hire); if (save.cash >= c.cost) { save.cash -= c.cost; save.crew[c.id] = 1; store(); sfx('cash'); menu(); } }
  else if (d.pick) { const [o, c] = d.pick.split(':'), p = pick[o] ||= []; p.includes(c) ? p.splice(p.indexOf(c), 1) : p.push(c); render(); }
  else if (d.send) { const o = OPS.find(o => o.id === d.send), p = (pick[o.id] || []).filter(c => !busy(c)); if (!p.length) return render(); save.ops[o.id] = { m: p, end: Date.now() + o.min * 60000, c: chance(p, o.need) }; for (const k in pick) pick[k] = pick[k].filter(c => !p.includes(c)); store(); render(); }
  else if (d.collect) { const o = OPS.find(o => o.id === d.collect), a = save.ops[o.id]; if (!a || left(a)) return; delete save.ops[o.id]; if (Math.random() < a.c) { const v = Math.round(o.pay * .7); save.cash += v; save.log = [`${o.n} işi tamam. Payın ${money(v)}.`]; sfx('diamond'); } else { const v = Math.min(save.cash, Math.round(o.pay * .1)); save.cash -= v; save.log = [`${o.n} işi bozuldu. Kefalet için ${money(v)} ödedin.`]; sfx('lose'); } store(); menu(); }
});
$('menu').addEventListener('input', e => { if (e.target.id === 'sens') { save.sens = +e.target.value; store(); } });

/* ---------- Ekran düğmeleri ---------- */
function lock() { if (document.body.classList.contains('touch')) return; try { const p = cv.requestPointerLock?.(); p?.catch?.(() => { }); } catch { } }
function play(fn) { initAudio(); Object.keys(keys).forEach(k => keys[k] = false); input.fire = input.aim = input.use = input.jump = input.duck = false; $('b-duck').classList.remove('lit'); input.x = input.y = 0; fn(); lock(); }
$('retry').onclick = () => play(retry); $('quit').onclick = () => { toMenu(); menu(); }; $('resume').onclick = () => { pause(false); lock(); }; $('leave').onclick = () => { pause(false); toMenu(); menu(); }; $('res-go').onclick = () => { toMenu(); menu(); }; $('res-again').onclick = () => play(() => startMission()); $('b-pause').onclick = () => pause(true);

/* ---------- Klavye ve fare ---------- */
const SL = { Digit1: 'grapple', Digit2: 'rifle', Digit3: 'charge', Digit4: 'bag' };
addEventListener('keydown', e => { if (G.state === 'pause' && e.code === 'Escape' && !e.repeat) return; if (G.state !== 'play') return; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; if (SL[e.code] && G.phase !== 'intro') slot(SL[e.code]); if (e.code === 'KeyR') reload(); if (e.code === 'KeyP' || e.code === 'Escape') pause(true); });
addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; input.fire = input.aim = false; });
let locked = false; document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === cv; if (locked && !l && G.state === 'play') pause(true); locked = l; }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('mousedown', e => { if (G.state !== 'play' || document.body.classList.contains('touch')) return; if (!locked) lock(); if (e.button === 0) input.fire = true; if (e.button === 2) input.aim = true; }); addEventListener('mouseup', e => { if (e.button === 0) input.fire = false; if (e.button === 2) input.aim = false; });
addEventListener('mousemove', e => { if (G.state === 'play' && !document.body.classList.contains('touch')) addLook(clamp(e.movementX, -250, 250), clamp(e.movementY, -250, 250)); });
addEventListener('wheel', e => { if (G.state !== 'play' || G.phase === 'intro') return; const o = ['grapple', 'rifle', 'charge', 'bag']; slot(o[(o.indexOf(P.slot) + (e.deltaY > 0 ? 1 : 3)) % 4]); }, { passive: true });
$('slots').addEventListener('pointerdown', e => { const b = e.target.closest('.slot'); if (b) { e.preventDefault(); slot(b.dataset.slot); } });

/* ---------- Dokunmatik ---------- */
if (TOUCH) document.body.classList.add('touch'); addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
let st = null, lk = null; const stick = $('stick'), nub = $('nub');
cv.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || G.state !== 'play') return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { } if (G.phase === 'intro') { input.use = true; setTimeout(() => input.use = false, 120); } if (e.clientX < innerWidth * .42 && !st) { st = { id: e.pointerId, x: e.clientX, y: e.clientY }; stick.style.transform = `translate(${st.x - 60}px,${st.y - 60}px)`; stick.classList.add('on'); } else if (!lk) lk = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => { if (st?.id === e.pointerId) { let x = e.clientX - st.x, y = e.clientY - st.y; const m = Math.hypot(x, y), k = Math.min(1, m / 52); x = x / (m || 1) * k; y = y / (m || 1) * k; input.x = Math.abs(x) < .12 ? 0 : x; input.y = Math.abs(y) < .12 ? 0 : -y; input.sprint = input.sprintB || m > 62 && y < -.7; nub.style.transform = `translate(${x * 42}px,${y * 42}px)`; } else if (lk?.id === e.pointerId) { addLook(e.clientX - lk.x, e.clientY - lk.y, true); lk.x = e.clientX; lk.y = e.clientY; } });
const up = e => { if (st?.id === e.pointerId) { st = null; input.x = input.y = 0; input.sprint = !!input.sprintB; nub.style.transform = ''; stick.classList.remove('on'); } if (lk?.id === e.pointerId) lk = null; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
const hold = (id, on, off, drag) => { const b = $(id); let px = 0, py = 0, pid = null; b.addEventListener('pointerdown', e => { e.preventDefault(); pid = e.pointerId; try { b.setPointerCapture(pid); } catch { } px = e.clientX; py = e.clientY; b.classList.add('on'); on(); }); if (drag) b.addEventListener('pointermove', e => { if (e.pointerId === pid) { addLook(e.clientX - px, e.clientY - py, true); px = e.clientX; py = e.clientY; } }); const end = e => { if (e.pointerId !== pid) return; pid = null; b.classList.remove('on'); off?.(); }; b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); };
hold('b-fire', () => input.fire = true, () => input.fire = false, true); hold('b-aim', () => { input.aim = !input.aim; $('b-aim').classList.toggle('lit', input.aim); }, null, true); hold('b-jump', () => { input.jump = true; if (/dive|fall/.test(G.phase)) input.sprint = input.sprintB = true; }, () => { input.jump = false; input.sprint = input.sprintB = false; }); hold('b-rel', () => reload()); hold('b-duck', () => { input.duck = !input.duck; $('b-duck').classList.toggle('lit', input.duck); });
hold('prompt', () => { if ($('prompt').classList.contains('ready')) keys.KeyE = true; else if (/dive|fall/.test(G.phase)) input.sprint = input.sprintB = true; else input.use = true; }, () => { keys.KeyE = false; input.use = false; input.sprint = input.sprintB = false; });
for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault());

/* ---------- Başlat ---------- */
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ save }));
const start = async d => { if (d?.save) Object.assign(save, d.save); try { await boot(cv, (p, t) => { $('load-b').style.width = p * 100 + '%'; $('load-t').textContent = t; }); ui.show('load', false); toMenu(); menu(); } catch (e) { console.error(e); $('load-t').textContent = 'Oyun açılamadı. Tarayıcında WebGL 2 kapalı olabilir; güncel bir Chrome, Safari veya Edge ile dene.'; } };
hot?.ready ? hot.ready(start) : start(hot?.data);
