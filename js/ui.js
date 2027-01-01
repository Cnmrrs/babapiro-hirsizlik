// HUD ve ekranlar (DOM). Oyun mantığı burada yok.
import { money } from './util.js';
import { RANKS, save } from './config.js';
const $ = id => document.getElementById(id), cache = {}, T = {};
const set = (id, v) => { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } };
const show = (id, on) => { const k = 'v' + id; if (cache[k] !== on) { cache[k] = on; $(id).hidden = !on; } };
const SL = [['grapple', 'Kanca'], ['rifle', 'Tüfek'], ['charge', 'Patlayıcı'], ['bag', 'Çanta']];
const tagPool = [];
export const ui = {
  icons(m) { $('slots').innerHTML = SL.map(([k, n], i) => `<button class="slot" data-slot="${k}" id="slot-${k}" aria-label="${n}"><i>${i + 1}</i><b id="n-${k}"></b><img src="${m[k === 'bag' ? 'bagc' : k]}" alt=""><span>${n}</span></button>`).join(''); },
  hud(on) { show('hud', on); if (on) { show('menu', false); show('dead', false); show('result', false); show('pause', false); } document.body.classList.toggle('playing', on); },
  objective(t) { set('obj', t || ''); },
  top([a, b], hot) { set('top-a', a); set('top-b', b); if (cache.hot !== hot) { cache.hot = hot; $('top').classList.toggle('hot', !!hot); } },
  say(who, t, s) { $('say-who').textContent = who; $('say-t').textContent = t; show('say', true); clearTimeout(T.say); T.say = setTimeout(() => show('say', false), s * 1000); },
  toast(t) { const e = $('toast'); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); },
  slot(n) { document.querySelectorAll('.slot').forEach(e => e.classList.toggle('on', e.dataset.slot === n)); cache.slot = n; },
  ammo() { },
  stats(P) { const h = Math.ceil(P.hp); if (cache.hp !== h) { cache.hp = h; $('hp').style.width = h + '%'; $('hp').style.background = h > 50 ? '#3ecb55' : h > 25 ? '#f0b02c' : '#e23325'; set('hp-n', String(h)); } if ($('n-rifle')) { set('n-rifle', P.rel > 0 ? '…' : String(P.mag)); set('n-grapple', '∞'); set('n-charge', String(P.charges)); set('mag', P.slot === 'rifle' ? `${P.mag} / ${P.res}` : ''); if (cache.slot !== P.slot) this.slot(P.slot); } },
  cross(on, kind, gap) { show('cross', on); if (!on) return; const c = $('cross'); gap = Math.round(gap); if (cache.gap !== gap) { cache.gap = gap; c.style.setProperty('--g', gap + 'px'); } if (cache.ck !== kind) { cache.ck = kind; c.className = kind; } },
  hit(kill, head) { const e = $('hitm'); e.className = ''; void e.offsetWidth; e.className = kill ? 'go kill' : 'go'; if (kill && head) this.toast('Kafadan'); },
  hurt(a) { const e = document.createElement('i'); e.style.transform = `rotate(${-a}rad)`; $('dirs').append(e); setTimeout(() => e.remove(), 700); },
  gain(v, big) { const e = document.createElement('div'); e.className = big ? 'big' : ''; e.textContent = '+' + money(v); $('gains').append(e); setTimeout(() => e.remove(), big ? 2200 : 1300); },
  prompt(p) { show('prompt', !!p); if (!p) return; set('pr-k', document.body.classList.contains('touch') ? 'Dokun' : p[2]); set('pr-t', p[0]); const w = Math.round(Math.min(1, p[1]) * 100); if (cache.pw !== w) { cache.pw = w; $('pr-b').style.width = w + '%'; } if (cache.ph !== p[3]) { cache.ph = p[3]; $('prompt').classList.toggle('ready', !!p[3]); } },
  marker(m) { show('mark', !!m); if (!m) return; const W = innerWidth, H = innerHeight, p = 46; let { x, y } = m; if (m.behind) { x = W - x; y = H - 150; } x = Math.max(p, Math.min(W - p, x)); y = Math.max(104, Math.min(H - 190, y)); $('mark').style.transform = `translate(${x | 0}px,${y | 0}px)`; set('mark-d', m.d + ' m'); },
  tags(L) { while (tagPool.length < L.length) { const e = document.createElement('div'); e.innerHTML = '<span></span><i><b></b></i>'; $('tags').append(e); tagPool.push(e); } tagPool.forEach((e, i) => { const t = L[i]; e.hidden = !t; if (t) { e.style.transform = `translate(${t.x | 0}px,${t.y | 0}px)`; e.firstChild.textContent = t.n; e.lastChild.firstChild.style.width = t.h * 100 + '%'; } }); },
  dead(total) { show('hud', false); $('dead-t').textContent = total ? `Çantanda ${money(total)} vardı. Son kontrol noktasından devam edebilirsin.` : 'Son kontrol noktasından devam edebilirsin.'; show('dead', true); document.body.classList.remove('playing'); $('retry').focus(); },
  pause(on) { show('pause', on); document.body.classList.toggle('playing', !on); if (on) $('resume').focus(); },
  result(r) {
    show('hud', false); document.body.classList.remove('playing'); const g = {}; r.loot.forEach(l => { (g[l.name] ||= { n: 0, v: 0 }).n++; g[l.name].v += l.value; });
    $('res-total').textContent = money(r.total); $('res-rows').innerHTML = Object.entries(g).map(([n, o]) => `<li><span>${n}${o.n > 1 ? ' × ' + o.n : ''}</span><b>${money(o.v)}</b></li>`).join('') + (r.cut < 1 ? `<li class="cut"><span>Patronun payı, yüzde ${Math.round(100 - r.cut * 100)}</span><b>−${money(r.total - r.mine)}</b></li>` : '') + `<li class="mine"><span>Senin payın</span><b>${money(r.mine)}</b></li>`;
    $('res-rep').innerHTML = r.bonus.map(b => `<li><span>${b[0]}</span><b>+${b[1]}</b></li>`).join(''); $('res-time').textContent = `${Math.floor(r.time / 60)} dk ${Math.floor(r.time % 60)} sn`; $('res-rank').textContent = r.now > r.old ? (r.now === RANKS.length - 1 ? 'Artık patron sensin. Ekibini kurabilirsin.' : `Yeni rütben: ${RANKS[r.now].n}. Payın yüzde ${Math.round(RANKS[r.now].cut * 100)} oldu.`) : r.now < RANKS.length - 1 ? `${RANKS[r.now + 1].n} olmana ${RANKS[r.now + 1].rep - save.rep} itibar kaldı.` : 'Kasa senin, pay senin.'; $('res-rank').classList.toggle('up', r.now > r.old); setTimeout(() => { show('result', true); $('res-go').focus(); }, 300);
  },
  show,
};
