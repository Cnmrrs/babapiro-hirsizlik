// Tren ve müze görevleri. Ortak motor game.js'te; buradaki nesneler kancaları doldurur.
import * as THREE from 'three';
import { V, clamp, damp, angDelta, rayBoxes } from './util.js';
import { makeHeli } from './chars.js';
import { RY, DECK, HATCH, GATE_Y } from './tren.js';

export const THEMES = {
  banka: { fog: [.42, .27, .33], den: .0007, tint: [1, 1, 1], sun: 0xffc69a, sunI: 3.3, hemiC: 0xb99cc4, hemi: 1, env: 1, exp: 1, far: 5200, intro: [96, 652, 470] },
  ucak: { fog: [.36, .23, .31], den: .00012, tint: [1, 1, 1], sun: 0xffc69a, sunI: 3.3, hemiC: 0xb99cc4, hemi: 1, env: 1, exp: 1, far: 17000, intro: [0, 0, 0] },
  tren: { fog: [.56, .35, .29], den: .0017, tint: [1.1, .93, .84], sun: 0xffc090, sunI: 3.5, hemiC: 0xc9a9b0, hemi: 1, env: .95, exp: 1, far: 5200, intro: [30, 190, 175] },
  muze: { fog: [.045, .055, .12], den: .0011, tint: [.13, .17, .38], sun: 0x9fb8ff, sunI: 1.15, hemiC: 0x7f92d0, hemi: .8, env: .62, exp: 1.22, far: 5200, intro: [80, 430, 380] },
};

export function makeMissions(A) {
  const { G, P, ui, sfx, say, fx, scene, train: T, muze: R, nav, level, Enemy, spawn, alive, clearEnemies, phase, slot, shake, damage, see } = A;
  const obj = (n, O) => { G.phase = n; G.pt = 0; ui.objective(O[n]); }, save = n => { G.cp = { n, loot: [...G.loot], total: G.total, clock: G.clock }; };
  const packs = (list, add) => { for (const k of list) if (!k.used && (k.kind === 'ammo' || P.hp < 95)) add(k.pos, 2, k.kind === 'med' ? 'İyileş' : 'Cephane al', .5, () => { k.used = true; k.mesh.visible = false; sfx('pick'); if (k.kind === 'med') { P.hp = Math.min(100, P.hp + 60); ui.toast('+60 can'); } else { P.res += 90; ui.toast('+90 mermi'); } }); };

  /* ================= TREN ================= */
  const TO = { intro: '', dive: 'Trenin son vagonuna in', roofs: 'Altın vagonuna ulaş', hatch: 'Kapağa patlayıcı yerleştir', hfuse: 'Uzaklaş!', gold: 'Vagona gir', drill: 'Matkabı koru', loot: 'Altınları topla, yumurta en son', cut: 'Vagonları ayır', up: 'Çatıya çık', boss: 'Helikopteri düşür', getaway: 'Kancayı helikoptere at', exit: '' };
  const Z = { c1: [-1.3, 1.3, 20.9, 33.1], c2: [-1.25, 1.25, 9.1, 18.2], c3: [-1.3, 1.3, -9.1, 3.1], c4: [-1.3, 1.3, -24, -17], in: [-1, 1, -20.2, -10.4] };
  const man = (type, x, y, z, zone, on) => { const e = new Enemy(type, x, z, 3, on, { y: y + .05, zone }); G.enemies.push(e); return e; };
  const heavyOr = (k, d) => level().d >= d ? 'heavy' : k;
  const roofMen = () => { const L = level(), n = L.guards; const S = [['guard', .7, RY, 24, Z.c1], ['guard', -.6, RY, 30, Z.c1], ['guard', .2, DECK, 14, Z.c2], [heavyOr('guard', 1), -.4, DECK, 10.2, Z.c2], ['guard', -.5, RY, 0, Z.c3], ['guard', .8, RY, -6, Z.c3], ['guard', 0, RY, -19, Z.c4], ['guard', .8, DECK, 17, Z.c2], [heavyOr('guard', 2), .4, RY, -3, Z.c3], ['guard', -.8, RY, -22, Z.c4], ['guard', 0, RY, 26.5, Z.c1]]; S.slice(0, n + 1).forEach(a => man(...a, false)); };
  const room = (x, y, z, yaw = 0) => { P.mode = 'walk'; P.pos.set(x, y, z); P.vel.set(0, 0, 0); P.yaw = yaw; P.pitch = 0; };

  // Düşman helikopter
  const ch = makeHeli(); ch.g.rotation.order = 'YXZ'; ch.g.visible = false; scene.add(ch.g); ch.g.children[0].material = ch.g.children[0].material.clone(); ch.g.children[0].material.color.set(0x5d6688);
  const aimL = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 1, 6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, .3, .2), transparent: true, opacity: .8, fog: false })); aimL.visible = false; scene.add(aimL);
  const boss = { hp: 0, max: 1, pos: V(), boxes() { const p = this.pos; return [{ x0: p.x - 2.1, x1: p.x + 2.1, y0: p.y - 2, y1: p.y + 2.2, z0: p.z - 2.8, z1: p.z + 2.8 }]; }, hurt(d) { if (this.hp <= 0) return; this.hp -= d; ui.hit(this.hp <= 0, false); sfx('hit'); if (this.hp <= 0) { this.fall = 0; aimL.visible = false; sfx('boom'); sfx('kill'); shake(.7); G.kills++; } } };
  const startBoss = () => { const L = level(); boss.max = boss.hp = 1500 * [1, 1.5, 2.1][L.d] + L.r * 200; boss.a = 2.2; boss.cd = 2.5; boss.aim = boss.burst = 0; boss.fall = -1; boss.pos.set(60, 34, 90); ch.g.visible = true; G.boss = boss; boss.lag = P.pos.clone(); };
  const bossTick = (dt, t) => {
    if (!G.boss) return; const L = level(), c = ch.g, tgt = V(P.pos.x, P.pos.y + 1 - P.dk * .4, P.pos.z); ch.spin(dt, t);
    if (boss.hp <= 0) { boss.fall += dt; boss.pos.add(V(9 * dt, (-3 - boss.fall * 13) * dt, T.v * .8 * dt)); c.rotation.y += dt * 6; c.rotation.z = .5; if (Math.random() < dt * 40) fx.smoke(boss.pos, 1, 3.4, 0x2a2426, .7, 1, 2, 1.2); if (Math.random() < dt * 9) fx.flash(boss.pos, 5); if (boss.fall > 2.6) { for (let i = 0; i < 4; i++) fx.flash(boss.pos.clone().add(V(i - 2, i, 0)), 9); fx.smoke(boss.pos, 10, 7, 0x4a4040, .8, 2, 3, 4); sfx('boom'); shake(.5); G.boss = null; c.visible = false; if (G.phase === 'boss') phase('getaway'); return; } c.position.copy(boss.pos); return; }
    boss.a += dt * (.28 + L.d * .07) * (boss.aim > 0 || boss.burst > 0 ? .35 : 1); const w = V(P.pos.x + Math.cos(boss.a) * 21, RY + 8 + Math.sin(t * .7) * 2.5, P.pos.z + Math.sin(boss.a) * 25); boss.pos.lerp(w, 1 - Math.exp(-dt * 1.3)); c.position.copy(boss.pos); const d = tgt.clone().sub(boss.pos), yw = Math.atan2(-d.x, -d.z); c.rotation.y += angDelta(c.rotation.y, yw) * Math.min(1, dt * 3); c.rotation.x = -.16; c.rotation.z = Math.sin(t) * .1; boss.lag.lerp(tgt, 1 - Math.exp(-dt * (2.6 + L.d * .7)));
    if (T.dark > .3) { boss.cd = Math.max(boss.cd, 1); boss.aim = boss.burst = 0; aimL.visible = false; return; }
    const nose = boss.pos.clone().addScaledVector(d.normalize(), 3.4).add(V(0, -1, 0)); if (boss.burst > 0) { boss.burst -= dt; boss.sh = (boss.sh || 0) - dt; if (boss.sh < 0) { boss.sh = .085; const at = boss.lag.clone().add(V((Math.random() - .5) * 1.2, (Math.random() - .5) * .8, (Math.random() - .5) * 1.2)), q = at.clone().sub(nose), D = q.length(); q.multiplyScalar(1 / D); const h = rayBoxes(nose, q, D + 6, A.col || [], 'glass'), clear = see(nose, tgt), e = nose.clone().addScaledVector(q, h ? h.t : D + 6); fx.flash(nose, 1.6); fx.tracer(nose, e); sfx('eshot', .9); if (h) fx.impact(e, V(h.nx, h.ny, h.nz), ''); if (clear && at.distanceTo(tgt) < 1.05) damage(L.dmg * (.7 + L.d * .2), nose); } if (boss.burst <= 0) boss.cd = (2.6 + Math.random()) * L.gap; }
    else if (boss.aim > 0) { boss.aim -= dt; aimL.visible = boss.aim % .2 < .14; aimL.position.copy(nose).lerp(boss.lag, .5); aimL.scale.z = nose.distanceTo(boss.lag); aimL.lookAt(boss.lag); if (boss.aim <= 0) { boss.burst = 1.05 + L.d * .2; aimL.visible = false; } }
    else { aimL.visible = false; boss.cd -= dt; if (boss.cd < 0) { boss.aim = 1; sfx('beep'); } }
  };
  const gateOn = z => { const q = T.gates.find(q => !q.on); if (q) { q.on = q.g.visible = true; q.warn = q.hit = false; q.g.position.z = z; } };
  const tren = {
    after: 'cut', top: () => ['Altın treni', `${Math.round(T.v * 3.6)} km/sa`],
    reset() { G.boss = null; ch.g.visible = aimL.visible = false; if (G.charge) G.charge.removeFromParent(); },
    retry() { G.boss = null; ch.g.visible = aimL.visible = false; },
    duckAt: z => T.gates.some(q => q.on && Math.abs(q.g.position.z - z + 7) < 13),
    phase(n, cp) {
      obj(n, TO); const L = level(); if (['roofs', 'hatch', 'drill', 'cut', 'boss'].includes(n)) save(n);
      const open = k => { if (k > 0) T.blow(); if (k > 1) T.openRear(); if (k > 2) T.openSafe(); };
      if (n === 'intro') { P.mode = 'cine'; say('Altın treni altımızda. Son vagona in, çatıdan öne doğru ilerle.', 4.5); }
      if (n === 'dive') { P.mode = 'dive'; if (cp) { clearEnemies(); P.pos.set(20, 185, 130); } roofMen(); P.vel.set(0, -18, -14); P.yaw = Math.atan2(-(T.LAND.x - P.pos.x), -(T.LAND.z - P.pos.z)); P.pitch = -.95; slot('grapple'); }
      if (n === 'roofs') { G.gT = 4; slot('rifle'); A.setMusic(2); if (cp) { clearEnemies(); roofMen(); room(0, RY + .1, 46); } say('Alçak tabelalara dikkat, görünce eğil. Aşağı düşersen biter.', 4.5); }
      if (n === 'hatch') { if (cp) { T.hatch.visible = true; T.colliders.hatch.off = false; G.alarmOn = false; G.charge?.removeFromParent(); P.charges = 2; clearEnemies(); room(0, RY + .1, -8.5); } say('Altın vagonu bu. Çatıdaki kapağı patlat.', 3.5); }
      if (n === 'gold') { G.alarmOn = true; for (const [x, z, t] of [[-.3, -18.8, 'guard'], [.3, -20, heavyOr('guard', 1)]]) man(t, x, DECK, z, Z.in, true).react = 1; say('Aşağıda iki kişi var. Atla ve temizle.', 3); }
      if (n === 'drill') { if (cp) { clearEnemies(); open(1); room(0, DECK + .1, -19.4, Math.PI); G.alarmOn = true; } T.drill.visible = true; G.dr = 0; G.drN = 0; G.drT = 2.5; T.openRear(); sfx('door'); say('Matkap çalışıyor. Arka kapıdan gelecekler, siper al.', 4); A.setMusic(2); }
      if (n === 'loot') { T.openSafe(); sfx('door'); shake(.3); say('Kasa açıldı! Altınları al, yumurtayı sona bırak.', 4); }
      if (n === 'cut') { if (cp) { clearEnemies(); open(3); room(0, DECK + .1, -22.4); } slot('rifle'); say('Lokomotif bizi karakola götürüyor. Öndeki kolu çek.', 3.5); }
      if (n === 'up') { say('Ayrıldık. Kapağın altından çatıya çık.', 3.5); }
      if (n === 'boss') { G.gT = 5; if (cp) { clearEnemies(); open(3); if (!T.cutT) T.cut(); room(0, RY + .1, -9); } T.packs.forEach(p => { if (!p.pos.low && p.pos.z < 0) { p.used = false; p.mesh.visible = true; } }); startBoss(); for (let i = 0; i < 1 + L.d; i++) man('guard', i % 2 ? -.7 : .7, RY, -2 + i * 2, Z.c3, true); say('Polis helikopteri! Lazeri görünce sandık arkasına saklan.', 4); A.setMusic(2); }
      if (n === 'getaway') { G.alarmOn = false; slot('grapple'); A.heli.g.position.set(160, 95, 230); say('Harikaydı! Yaklaşıyorum, kancayı bana at.', 4); }
      if (n === 'exit') { P.mode = 'exit'; G.alarmOn = false; clearEnemies(); A.setMusic(1); say('Altınlar bizde. Gidiyoruz.', 4); sfx('win'); }
      return true;
    },
    tick(dt, t, list) {
      const F = G.phase; T.update(dt, t, A.cam.position.z); bossTick(dt, t); if (F === 'intro' || F === 'dive' || F === 'exit') return; const w = P.mode === 'walk' && !G.zip, inn = A.inside(P.pos);
      if (F === 'roofs' || F === 'boss') { G.gT -= dt; if (G.gT < 0) { gateOn(P.pos.z - T.v * 6.5); G.gT = (F === 'boss' ? 12 : 8.5) * (1 - level().d * .16) + Math.random() * 4; } }
      for (const q of T.gates) if (q.on) { const z = q.g.position.z, d = P.pos.z - z; if (!q.warn && d < T.v * 1.5 && d > 0 && P.pos.y > RY - .8 && !inn) { q.warn = true; ui.toast(document.body.classList.contains('touch') ? 'EĞİL!' : 'EĞİL! (C)'); sfx('beep'); } if (!q.hit && d < .4 && d > -2.5) { q.hit = true; if (!inn && P.mode !== 'exit' && P.pos.y + (P.duck ? 1.12 : 1.8) > GATE_Y && P.pos.y < GATE_Y + 1) { damage(38 + level().d * 12, V(P.pos.x, P.pos.y, P.pos.z - 5)); P.vel.z = 9; P.vel.y = 3; P.ground = false; sfx('clank'); shake(.9); } } }
      if (P.hp > 0 && P.pos.y < .7 && P.mode !== 'exit' && !G.zip) { ui.toast('Trenden düştün'); damage(999); return; }
      if (F === 'roofs' && P.pos.z < -10.6 && P.pos.y > RY - .3) phase('hatch');
      if (F === 'hfuse') { const o = Math.ceil(G.fuse * 2); G.fuse -= dt; if (Math.ceil(G.fuse * 2) !== o) sfx('beep'); ui.objective(`Uzaklaş! ${Math.max(0, G.fuse).toFixed(1)}`); if (G.fuse <= 0) { const c = V(0, RY + .2, HATCH), d = P.pos.distanceTo(c); G.charge.removeFromParent(); T.blow(); sfx('boom'); shake(clamp(1.2 - d / 18, .3, 1)); A.flash(c, 700, .25); for (let i = 0; i < 4; i++) fx.flash(c.clone().add(V(i * .5 - 1, .4, 0)), 4); fx.smoke(c, 12, 2.8, 0x6d6060, .75, 1.4, 2.6, 2); fx.burst(c, 34, [0x9aa0ac, 0x4a2418, 0xd6a643], 9, .13, V(0, 1, 0)); if (d < 5) damage(60 * (1 - d / 6), c); if (P.hp > 0) phase('gold'); } }
      if (F === 'gold') { if (inn) ui.objective('Vagonu temizle'); if (inn && !list.some(e => e.pos.y < 3 && e.pos.z < -11)) G.rdy = true; else G.rdy = false; if (G.rdy) ui.objective('Matkabı kasaya tak'); }
      if (F === 'drill') { const L = level(), need = 20 + L.d * 4, tot = 4 + L.d * 2 + L.r; G.dr += dt * (inn ? 1 : 0); T.drill.position.z = -20.5 + Math.sin(t * 60) * .008; if (Math.random() < dt * 26) fx.bit(V(.1, DECK + 1.1, -20.8), V((Math.random() - .5) * 3, Math.random() * 2, 2 + Math.random() * 2), [.03, .03, .03], 0xffc24a, .6, 12, DECK); ui.objective(`Matkabı koru, yüzde ${Math.min(100, Math.round(G.dr / need * 100))}`); G.drT -= dt; if (G.drT < 0 && G.drN < tot && list.length < 2 + L.d) { G.drT = 2.6 - L.d * .5; man(G.drN % 4 === 3 && L.d ? 'heavy' : 'guard', G.drN % 2 ? .25 : -.25, DECK, -10.6, Z.in, true); G.drN++; } if (G.dr > need) phase('loot'); }
      if (F === 'up' && P.pos.y > RY - .2 && w) phase('boss'); if (F === 'boss' && !G.boss) phase('getaway');
    },
    act(add) {
      const F = G.phase, in0 = A.inside(P.pos); packs(T.packs, add);
      if (F === 'hatch') add(V(0, RY + .1, HATCH), 3, 'Patlayıcı yerleştir', 1, () => { P.charges--; sfx('place'); G.charge = A.chargeMesh(); G.charge.rotation.x = -Math.PI / 2; G.charge.position.set(0, RY + .2, HATCH); scene.add(G.charge); phase('hfuse'); G.fuse = 3.8; slot('rifle'); });
      if (F === 'gold' && G.rdy) add(V(0, DECK + 1.1, -20.9), 2.4, 'Matkabı tak', .9, () => { sfx('place'); phase('drill'); });
      if (F === 'loot' || F === 'cut') for (const l of T.loot) if (!l.taken) add(l.pos, 2.1, l.kind === 'diamond' ? 'Yumurtayı al' : 'Külçe al', l.kind === 'diamond' ? .6 : .28, () => A.take(l));
      if (F === 'cut') add(V(0, DECK + 1.1, -24.5), 2.3, 'Kolu çek', .8, () => { T.lever.rotation.x = -.6; T.cut(); sfx('door'); sfx('clank'); shake(.7); phase('up'); });
      if (in0 && ['up', 'hatch', 'boss', 'getaway'].includes(F) && Math.abs(P.pos.z - HATCH) < 1.7 || in0 && F === 'gold' && G.rdy && Math.abs(P.pos.z - HATCH) < .5 && P.pitch > .6) return { label: 'Yukarı çık', hold: .3, act: () => { sfx('hook'); G.zip = { kind: 'drop', at: V(0, RY, HATCH), path: [V(0, 2.4, HATCH), V(0, RY + 1, HATCH), V(0, RY + .3, HATCH + 2.1)], t: 1, i: 0, sp: 7 }; } };
      return null;
    },
    mark: () => ({ dive: T.LAND, roofs: V(0, RY + 1.2, -12), hatch: V(0, RY + .6, HATCH), gold: G.rdy ? V(0, DECK + 1.4, -20.9) : V(0, RY, HATCH), drill: null, loot: V(0, DECK + 1.5, -22.4), cut: V(0, DECK + 1.3, -24.5), up: V(0, 3.6, HATCH), boss: null, getaway: A.heli.g.position }),
  };

  /* ================= MÜZE ================= */
  const MO = { sneak: 'Görünmeden güvenlik panosuna ulaş', laser: 'Lazer galerisini geç', crown: 'Tacı al' }, ROUTES = [[[-8, 17], [8, 17]], [[13.8, 1], [13.8, 17]], [[-14.4, 15], [-14.4, 0]], [[-7, 3.2], [7, 3.2]], [[-10.6, -7.5], [-10.6, -20]], [[-6.8, -12.6], [-6.8, -20.5], [-12, -20.5], [-12, -14]], [[0, -7], [0, -17]], [[-9.8, 9], [-9.8, 14]], [[6.9, -3], [6.9, 12]], [[-14.6, -7.5], [-14.6, -10.5], [-9.9, -10.9]], [[-2.4, -14.5], [2.4, -14.5]], [[10, 0], [-9, 0]], [[-12, 19], [-12, 8]]];
  const torch = new THREE.ConeGeometry(2.9, 9, 24, 1, true).translate(0, -4.5, 0).rotateX(Math.PI / 2), tm = new THREE.MeshBasicMaterial({ color: 0xffd890, map: R.coneT, transparent: true, opacity: .15, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const stealth = () => G.job === 'muze' && !G.alarmOn && ['sneak', 'laser', 'crown'].includes(G.phase);
  const alarm = why => { if (G.alarmOn) return; G.alarmOn = true; G.seen = true; G.clock = level().time * .45; alive().forEach(e => { e.on = true; e.react += .4; }); ui.toast(why); say('Seni gördüler! Polis gelmeden tacı al.', 3.5); A.setMusic(2); shake(.2); };
  const guards = () => { const n = Math.min(ROUTES.length, 6 + level().d * 2 + level().r); ROUTES.slice(0, n).forEach((r, i) => { const e = new Enemy('guard', r[0][0], r[0][1], 0, false, { route: r }); const c = new THREE.Mesh(torch, tm); c.position.set(0, 1.45, -.3); c.rotation.x = -.13; e.c.root.add(c); e.cone = c; if (G.phase !== 'sneak' && i === 4) e.ri = 1; G.enemies.push(e); }); };
  const gates = (l, c) => { R.lgateO = l ? 1 : 0; R.gateO = c ? 1 : 0; R.colliders.lgate.off = !!l; R.colliders.gate.off = !!c; nav[0].build(); };
  const off = () => { R.camOff = true; R.panel.material.map = R.panel.material.emissiveMap = R.pT[1]; R.cams.forEach(c => c.g.children[1].visible = false); };
  const quiet = () => { G.alarmOn = false; G.swat = false; G.clock = 0; G.alarm = 0; };
  const muze = {
    reset() { R.reset(); G.seen = false; },
    retry() { if (['sneak', 'laser', 'crown'].includes(G.cp?.n)) { quiet(); R.colliders.front.off = false; R.front.visible = true; R.front.rotation.set(0, 0, 0); R.front.position.set(0, 0, 0); R.front.userData.v = 0; } },
    bonus(b) { if (!G.seen) b.push(['Taç alınana dek kimse görmedi', 40]); },
    top: () => G.alarmOn || !A.inside(P.pos) ? null : ['Gizlilik', P.duck ? 'Sessiz' : Math.hypot(P.vel.x, P.vel.z) > 5.5 ? 'Gürültülü' : 'Normal'],
    phase(n, cp) {
      if (n === 'lobby') { phase('sneak'); return true; }
      if (n === 'escape') { G.alarmOn = true; gates(true, true); R.laserOff = true; clearEnemies(); sfx('door'); spawn('guard', [[-11, 4], [11, 2], [0, 15], [-6, 9], [6, 9]].slice(0, 2 + level().d), 0, true); A.setMusic(2); return false; }
      if (!MO[n]) return false;
      obj(n, MO); save(n); R.skylight.visible = false; R.colliders.sky.off = true;
      if (n === 'sneak') { clearEnemies(); gates(false, false); R.camOff = R.laserOff = false; guards(); slot('rifle'); A.setMusic(1); if (cp) { P.mode = 'walk'; P.pos.set(0, .05, 10); P.yaw = 0; } P.pitch = 0; say('Işıklara girme, eğilerek yürü. Arkadan yaklaşıp bayıltabilirsin. Pano soldaki odanın dibinde.', 6); }
      if (n === 'laser') { off(); gates(true, false); if (cp) { clearEnemies(); guards(); P.mode = 'walk'; P.pos.set(-11, .05, -20.6); P.yaw = 0; } say('Kameralar kapandı, sağdaki galeri açıldı. Lazerlere değme: zıpla, eğil, zamanla.', 5.5); }
      if (n === 'crown') { off(); gates(true, false); if (cp) { clearEnemies(); guards(); P.mode = 'walk'; P.pos.set(9, .05, -20.4); P.yaw = Math.PI / 2; } say('Taç yan odada. Alınca alarm kesin çalar, hazır ol.', 4); }
      return true;
    },
    sense(e, dt, eye, to, dist) { // gizlilikte devriye ve görüş
      if (G.job !== 'muze' || !stealth() || e.lvl) { if (!e.lvl || P.pos.y > 9) { if (dist < 24 && see(eye, to) && P.mode !== 'zip') alive().forEach(o => { if (o.lvl === e.lvl) o.on = true; }); } return [0, 0]; }
      if (e.cone) e.cone.visible = true; const L = level(), f = V(-Math.sin(e.yaw), 0, -Math.cos(e.yaw)), calm = G.phase === 'sneak' && G.pt < 3.5, dx = to.x - eye.x, dz = to.z - eye.z, n = Math.hypot(dx, dz) || 1, dot = (f.x * dx + f.z * dz) / n, run = Math.hypot(P.vel.x, P.vel.z), near = P.pos.y < 4 && !G.zip, R0 = (P.duck ? 8 : 13) + L.d, sees = !calm && near && dist < R0 && dot > .8 && see(eye, to), hears = !calm && near && !P.duck && (run > 5.5 && dist < 7.5 || dist < 1.7);
      if (sees) e.sus += dt * (dist < 4 ? 3.2 : 1.15 + L.d * .35) * (P.duck ? .65 : 1); else if (hears) e.sus = Math.max(e.sus, Math.min(.75, e.sus + dt * 1.4)); else e.sus = Math.max(0, e.sus - dt * .28);
      if (L.d) for (const o of G.enemies) if (o.hp <= 0 && !o.found) { const a = o.pos.x - e.pos.x, b = o.pos.z - e.pos.z, m = Math.hypot(a, b); if (m < 8 && (f.x * a + f.z * b) / (m || 1) > .75 && see(eye, V(o.pos.x, .5, o.pos.z))) { o.found = true; alarm('Baygın muhafız bulundu'); } }
      if (e.sus >= 1) { alarm('Muhafız seni gördü'); return [0, 0]; }
      let mx = 0, mz = 0, yw = e.yaw; if (e.sus > .3) yw = Math.atan2(-dx, -dz); else if (e.wait > 0) { e.wait -= dt; yw = e.yaw + Math.sin(G.t * 1.3 + e.ri) * dt * .9; } else { const q = e.route[e.ri % e.route.length], a = q[0] - e.pos.x, b = q[1] - e.pos.z, m = Math.hypot(a, b); if (m < .35 || (e.stk = (e.lastM !== undefined && Math.abs(e.lastM - m) < .002 ? (e.stk || 0) + dt : 0)) > 1.2) { e.ri++; e.stk = 0; e.wait = 1.1 + Math.random() * 1.4; } else { mx = a / m; mz = b / m; yw = Math.atan2(-mx, -mz); } e.lastM = m; }
      e.yaw += angDelta(e.yaw, yw) * Math.min(1, dt * 4.5); return [mx, mz];
    },
    shot() { if (stealth()) alarm('Silah sesi duyuldu'); },
    tick(dt, t, list) {
      const F = G.phase, inn = A.inside(P.pos); R.laserTick(t); R.gate.position.y = damp(R.gate.position.y, R.gateO ? 2.95 : 0, 3, dt); R.lgate.position.y = damp(R.lgate.position.y, R.lgateO ? 2.95 : 0, 3, dt); R.crown.rotation.y = t * .6; for (const l of R.loot) if (l.pic) l.pic.visible = !l.taken; for (const e of G.enemies) if (e.cone) e.cone.visible = !e.on && e.hp > 0;
      const st = stealth(); for (const c of R.cams) { c.g.rotation.set(c.pitch, c.yaw + Math.sin(t * .55 + c.yaw) * c.am, 0); if (R.camOff || !inn || F === 'sneak' && G.pt < 3.5) { c.sus = 0; continue; } const d = V(0, 0, -1).applyEuler(c.g.rotation), v = V(P.pos.x, P.pos.y + 1 - P.dk * .4, P.pos.z).sub(c.g.position), D = v.length(), hit = st && D < 11.5 && v.dot(d) / D > .962 && see(c.g.position, v.clone().add(c.g.position)); c.sus = clamp(c.sus + dt * (hit ? 1.5 + level().d * .4 : -.6), 0, 1); c.mat.color.set(c.sus > .05 ? 0xff3a20 : 0x46c8ff); c.mat.opacity = .2 + c.sus * .3; if (c.sus >= 1) { c.sus = 0; alarm('Kamera seni yakaladı'); } }
      G.lz = (G.lz || 0) - dt; if (!R.laserOff && inn && P.pos.x > 5.6 && P.pos.z < -6 && P.hp > 0) for (const l of R.lasers) if (l.on && G.lz < 0) { const h = P.duck ? 1.12 : 1.8, x = Math.abs(l.a.x - l.b.x) < .1 ? Math.abs(l.a.x - P.pos.x) < .3 : true, y = Math.abs(l.a.y - l.b.y) > 1 || l.a.y > P.pos.y - .02 && l.a.y < P.pos.y + h; if (x && y && Math.abs(l.a.z - P.pos.z) < .27) { G.lz = .9; damage(12 + level().d * 6, V(P.pos.x, 1, l.a.z - 1)); sfx('clank'); if (P.hp > 0) alarm('Lazere değdin'); } }
      if (F === 'laser' && P.pos.z < -19 && P.pos.x > 5) phase('crown');
    },
    act(add) {
      if (G.phase === 'sneak') add(R.PANEL, 2.3, 'Panoyu kapat', 1.2, () => { sfx('ui'); sfx('door'); phase('laser'); });
      if (stealth()) for (const e of alive()) { const d = e.pos.distanceTo(P.pos), f = V(-Math.sin(e.yaw), 0, -Math.cos(e.yaw)), b = V(P.pos.x - e.pos.x, 0, P.pos.z - e.pos.z).normalize(); if (!e.lvl && d < 1.9 && f.dot(b) < .15) return { label: 'Bayılt', hold: .3, act: () => { e.hp = 0; e.fall = 0; e.fd = 1; e.ammo = 18; e.c.J.gun.visible = false; G.kills++; sfx('hit'); sfx('land'); ui.toast('Sessizce halledildi'); } }; }
      return null;
    },
    mark: () => ({ sneak: P.pos.z > -5 ? V(-11, 1.8, -5) : V(-11, 1.7, -22.7), laser: P.pos.x < 5.5 || P.pos.z > -5 ? V(11, 1.8, -5) : V(10.8, 1.5, -20), crown: V(0, 1.6, -20.4) }),
  };
  return { tren, muze };
}
