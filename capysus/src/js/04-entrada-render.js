// ---------- Entrada do jogador ----------
const keys = new Set();
const joy = { active: false, id: null, dx: 0, dy: 0 };
window.addEventListener('keydown', (e) => {
  const tgt = e.target;
  if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'SELECT')) { if (e.key === 'Escape') tgt.blur(); return; }
  const k = e.key.toLowerCase();
  keys.add(k);
  if (G.modal) {
    if (k === 'escape') closeModal();
    else if (G.modal.game && G.modal.game.key) G.modal.game.key(k, true);
    if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
    return;
  }
  if (k === 'escape') { if (!$('#bigMap').classList.contains('hidden')) toggleMap(false); else if (!$('#sabPanel').classList.contains('hidden')) closeSab(); else if (G.state === 'play') setPause(!G.paused); return; }
  if (G.state !== 'play' || G.paused) return;
  if (k === 'e' || k === ' ') { e.preventDefault(); doUse(); }
  else if (k === 'r') doReport();
  else if (k === 'q') doKill();
  else if (k === 'f') openSab();
  else if (k === 'm' || k === 'tab') { e.preventDefault(); toggleMap(); }
  if (k.startsWith('arrow')) e.preventDefault();
});
window.addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); keys.delete(k); if (G.modal && G.modal.game && G.modal.game.key) G.modal.game.key(k, false); });
window.addEventListener('blur', () => keys.clear());

const joyEl = $('#joy'), knob = $('#joyKnob');
function joySet(cx, cy) {
  const r = joyEl.getBoundingClientRect(), mx = r.left + r.width / 2, my = r.top + r.height / 2;
  let dx = cx - mx, dy = cy - my; const d = Math.hypot(dx, dy), m = r.width / 2 - 10;
  if (d > m) { dx = (dx / d) * m; dy = (dy / d) * m; }
  joy.dx = dx / m; joy.dy = dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`;
}
joyEl.addEventListener('pointerdown', (e) => { joy.active = true; joy.id = e.pointerId; joyEl.setPointerCapture(e.pointerId); joySet(e.clientX, e.clientY); });
joyEl.addEventListener('pointermove', (e) => { if (joy.active && e.pointerId === joy.id) joySet(e.clientX, e.clientY); });
const joyEnd = () => { joy.active = false; joy.dx = joy.dy = 0; knob.style.transform = ''; };
joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd);
if (matchMedia('(pointer:coarse)').matches) joyEl.classList.remove('hidden');

function moveHuman(dt) {
  const p = G.me;
  if (p.inTunnel > 0) { p.inTunnel -= dt; return; }
  if (G.modal || G.paused) return;
  let ix = 0, iy = 0;
  if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
  if (keys.has('d') || keys.has('arrowright')) ix += 1;
  if (keys.has('w') || keys.has('arrowup')) iy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) iy += 1;
  if (joy.active) { ix = joy.dx; iy = joy.dy; }
  const m = Math.hypot(ix, iy);
  if (m > 0.1) {
    const sp = speedOf(p) * Math.min(1, m) / Math.max(1, m);
    p.x += ix * sp * dt; p.y += iy * sp * dt; if (Math.abs(ix) > 0.1) p.face = ix > 0 ? 1 : -1; p.walk += dt * 10;
    if (p.alive) resolveCollision(p); else { p.x = clamp(p.x, 20, W - 20); p.y = clamp(p.y, 20, H - 20); }
    p.moving = true;
  } else p.moving = false;
}

// O que o jogador pode usar agora?
function useTarget() {
  const p = G.me, s = G.sab;
  const near = (st) => dist(p, st) < USE_R;
  if (p.alive) {
    if (s.heat.on && near(ST.valveA)) return { kind: 'valve', lbl: 'VÁLVULA', st: ST.valveA };
    if (s.heat.on && near(ST.valveB)) return { kind: 'valve', lbl: 'VÁLVULA', st: ST.valveB };
    if (s.lights && near(ST.switches)) return { kind: 'switches', lbl: 'INTERRUPTOR' };
    if (s.fog > 0 && near(ST.fan)) return { kind: 'fan', lbl: 'VENTILADOR' };
    if (p.traitor) { const tn = TUNNELS.find((t) => near(t)); if (tn) return { kind: 'tunnel', lbl: 'TÚNEL', tn }; }
    if (near(ST.bell)) return { kind: 'bell', lbl: 'SINO' };
  }
  for (const t of p.tasks) {
    if (t.done) continue;
    if (near(taskStation(t))) return { kind: p.traitor ? 'fake' : 'task', lbl: p.traitor ? 'FINGIR' : 'TAREFA', t };
  }
  return null;
}
function doUse() {
  if (G.state !== 'play' || G.modal || G.paused) return;
  const u = useTarget(); if (!u) return;
  SFX.click();
  if (u.kind === 'task') openTask(u.t);
  else if (u.kind === 'fake') openFake(u.t);
  else if (u.kind === 'valve') openValve(u.st);
  else if (u.kind === 'switches') openSwitches();
  else if (u.kind === 'fan') openFan();
  else if (u.kind === 'tunnel') useTunnel(G.me, u.tn);
  else if (u.kind === 'bell') {
    if (G.sab.heat.on) return toast('Não dá para tocar o sino durante o Superaquecimento!');
    if (G.bellCd > 0) return toast(`O sino está esfriando… ${fmt(G.bellCd)}s`);
    if (G.meetingsLeft[G.me.id] <= 0) return toast('Você já usou seu toque de sino nesta partida.');
    G.meetingsLeft[G.me.id]--; callMeeting(G.me, null);
  }
}
function reportableBody() { const p = G.me; if (!p.alive) return null; return G.bodies.find((b) => dist(p, b) < 150 && canSeePoint(p, b.x, b.y)) || null; }
function doReport() { if (G.state !== 'play' || G.modal || G.paused) return; const b = reportableBody(); if (b) callMeeting(G.me, b); }
function killTarget() {
  const p = G.me; if (!p.alive || !p.traitor || p.killCd > 0 || p.inTunnel > 0) return null;
  let best = null, bd = 75;
  for (const q of alivePacific()) { const d = dist(p, q); if (d < bd && canSee(p, q)) { bd = d; best = q; } }
  return best;
}
function doKill() { if (G.state !== 'play' || G.modal || G.paused) return; const v = killTarget(); if (v) { eliminate(G.me, v); } }

// ---------- Loop ----------
const cv = $('#game'), ctx = cv.getContext('2d');
let DPR = 1, VW = 0, VH = 0, ZOOM = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1); VW = innerWidth; VH = innerHeight;
  cv.width = VW * DPR; cv.height = VH * DPR; fogCv.width = cv.width; fogCv.height = cv.height;
  ZOOM = clamp(Math.min(VW, VH) / 760, 0.55, 1.25);
}
const fogCv = document.createElement('canvas'), fctx = fogCv.getContext('2d');
addEventListener('resize', resize);

let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (G.state === 'play' && !G.paused) update(dt);
  if (G.state !== 'menu') render(now / 1000);
  requestAnimationFrame(frame);
}
function update(dt) {
  G.time += dt;
  G.bellCd = Math.max(0, G.bellCd - dt);
  moveHuman(dt);
  if (G.me.traitor && G.me.alive) G.me.killCd = Math.max(0, G.me.killCd - dt);
  for (const p of G.players) if (!p.human) { botThink(p, dt); if (G.state !== 'play') return; }
  updateSabotage(dt);
  if (G.state !== 'play') return;
  // O que eu vejo (registro "visto por último")
  G.seeT = (G.seeT || 0) - dt;
  if (G.seeT <= 0) { G.seeT = 0.3; for (const q of G.players) if (q !== G.me && q.alive && canSee(G.me, q)) G.seenByMe[q.id] = { zone: zoneAt(q.x, q.y), t: G.time }; }
  // Tarefa visual do humano
  if (G.modal && G.modal.kind === 'task') G.me.tasking = { id: G.modal.t.id, visual: true }; else G.me.tasking = null;
  G.me.faking = !!(G.modal && G.modal.kind === 'fake');
  updateHud(dt);
}

// ---------- Renderização ----------
const mapCv = document.createElement('canvas'); mapCv.width = W; mapCv.height = H;
(function prerenderMap() {
  const c = mapCv.getContext('2d');
  // grama ao entardecer
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#6c9a4f'); g.addColorStop(1, '#55803f');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '40,70,30' : '140,170,90'},${rand(0.08, 0.2)})`; c.fillRect(rand(0, W), rand(0, H), 2, rand(3, 7)); }
  // trilhas de terra
  c.strokeStyle = 'rgba(170,130,80,.55)'; c.lineCap = 'round'; c.lineWidth = 70;
  const paths = [[[400, 540], [400, 800], [360, 1060]], [[680, 335], [900, 450], [1200, 800]], [[1720, 295], [1500, 450], [1200, 800]], [[2020, 520], [2020, 800], [2020, 1060]], [[1200, 800], [1650, 800], [2020, 800]], [[1200, 800], [760, 800], [400, 800]], [[1200, 800], [1200, 450]], [[1200, 800], [1200, 1120]]];
  for (const pth of paths) { c.beginPath(); c.moveTo(...pth[0]); for (const pt of pth.slice(1)) c.lineTo(...pt); c.stroke(); }
  // Praia
  c.fillStyle = '#e6d199'; roundRect(c, 760, 0, 880, 450, 60); c.fill();
  for (let i = 0; i < 500; i++) { c.fillStyle = 'rgba(180,150,90,.35)'; c.fillRect(rand(780, 1620), rand(160, 440), 2, 2); }
  // Deck de madeira
  c.fillStyle = '#9c6b3f'; c.fillRect(40, 40, 640, 500);
  c.strokeStyle = 'rgba(60,35,15,.45)'; c.lineWidth = 2; for (let y = 40; y < 540; y += 26) { c.beginPath(); c.moveTo(40, y); c.lineTo(680, y); c.stroke(); }
  for (let y = 40, k = 0; y < 540; y += 26, k++) for (let x = 40 + (k % 2) * 60; x < 680; x += 120) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 26); c.stroke(); }
  // Quiosque
  c.fillStyle = '#c99a62'; c.fillRect(1720, 40, 640, 480);
  c.fillStyle = 'rgba(255,255,255,.08)'; for (let x = 1720; x < 2360; x += 40) for (let y = 40; y < 520; y += 40) if (((x + y) / 40) % 2 === 0) c.fillRect(x, y, 40, 40);
  // Fontes termais
  c.fillStyle = '#8b8677'; c.fillRect(40, 1060, 640, 500);
  for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(${randi(90, 140)},${randi(90, 130)},${randi(80, 110)},.6)`; c.beginPath(); c.ellipse(rand(50, 670), rand(1070, 1550), rand(8, 22), rand(6, 14), rand(0, 3), 0, 7); c.fill(); }
  for (const [x, y, r] of [[240, 1380, 70], [470, 1250, 55]]) { const pg = c.createRadialGradient(x, y, 5, x, y, r); pg.addColorStop(0, '#9ff3f0'); pg.addColorStop(1, '#3fa7b5'); c.fillStyle = pg; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = '#d7cfb8'; c.lineWidth = 8; c.stroke(); }
  // Estufa
  c.fillStyle = '#7da577'; c.fillRect(1720, 1060, 640, 500);
  c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 2; for (let x = 1720; x < 2360; x += 64) { c.beginPath(); c.moveTo(x, 1060); c.lineTo(x, 1560); c.stroke(); }
  // Água rasa + lagoa funda
  for (const r of SHALLOW) { const wg = c.createLinearGradient(r.x, r.y, r.x, r.y + r.h); wg.addColorStop(0, '#3c8fae'); wg.addColorStop(1, '#58a9c2'); c.fillStyle = wg; roundRect(c, r.x, r.y, r.w, r.h, 50); c.fill(); }
  c.fillStyle = '#21597a'; roundRect(c, 860, 1200, 680, 400, 40); c.fill();
  for (let i = 0; i < 90; i++) { c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 2; const x = rand(770, 1630), y = rand(1130, 1590); c.beginPath(); c.arc(x, y, rand(6, 16), 0.2, 1.3); c.stroke(); }
  for (let i = 0; i < 40; i++) { c.strokeStyle = 'rgba(255,255,255,.18)'; const x = rand(770, 1630), y = rand(5, 160); c.beginPath(); c.arc(x, y, rand(6, 16), 0.2, 1.3); c.stroke(); }
  // vitórias-régias
  for (let i = 0; i < 14; i++) { const x = rand(790, 1610), y = i < 7 ? rand(20, 150) : rand(1140, 1190); c.fillStyle = '#4f9a48'; c.beginPath(); c.arc(x, y, rand(12, 20), 0.3, Math.PI * 2); c.lineTo(x, y); c.fill(); }
  // Ponte de bambu
  c.fillStyle = '#c8a95a'; c.fillRect(BRIDGE.x, BRIDGE.y, BRIDGE.w, BRIDGE.h);
  c.strokeStyle = '#8c7232'; c.lineWidth = 3; for (let x = BRIDGE.x; x < BRIDGE.x + BRIDGE.w; x += 14) { c.beginPath(); c.moveTo(x, BRIDGE.y); c.lineTo(x, BRIDGE.y + BRIDGE.h); c.stroke(); }
  c.fillStyle = '#6e5a26'; c.fillRect(BRIDGE.x, BRIDGE.y - 4, BRIDGE.w, 6); c.fillRect(BRIDGE.x, BRIDGE.y + BRIDGE.h - 2, BRIDGE.w, 6);
  // Pedra Central
  const sg = c.createRadialGradient(CENTER.x, CENTER.y, 20, CENTER.x, CENTER.y, 220); sg.addColorStop(0, '#b7ad9c'); sg.addColorStop(1, '#8c8373');
  c.fillStyle = sg; c.beginPath(); c.arc(CENTER.x, CENTER.y, 210, 0, 7); c.fill();
  c.strokeStyle = 'rgba(60,50,40,.35)'; c.lineWidth = 3; for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(CENTER.x, CENTER.y, rand(80, 200), rand(0, 6), rand(0, 6) + 0.6); c.stroke(); }
  // Nomes das zonas no chão
  c.font = 'bold 30px system-ui,sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(255,240,210,.28)';
  for (const z of ZONES) c.fillText(z.n.toUpperCase(), z.x + z.w / 2, z.n === 'Ponte de Bambu' ? 1290 : z.n === 'Praia da Areia' ? 430 : z.y + z.h - 24);
  c.fillText('PEDRA CENTRAL', CENTER.x, CENTER.y - 150);
})();
function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

function drawShape(c, k, x, y, r, fill, stroke) {
  c.beginPath();
  if (k === 0) c.arc(x, y, r, 0, 7);
  else if (k === 1) { c.moveTo(x, y - r); c.lineTo(x + r * 0.95, y + r * 0.75); c.lineTo(x - r * 0.95, y + r * 0.75); c.closePath(); }
  else if (k === 2) c.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
  else if (k === 3) { c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); }
  else if (k === 4) { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r * 1.05; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); }
  else { for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); }
  c.fillStyle = fill; c.fill(); if (stroke) { c.strokeStyle = stroke; c.lineWidth = 2; c.stroke(); }
}
function drawBadge(c, p, x, y, s = 1) {
  const col = SCARVES[p.scarf];
  drawShape(c, p.shape, x, y, 11 * s, col, '#1a1020');
  c.fillStyle = (p.scarf === 5 || p.scarf === 1 || p.scarf === 8) ? '#111' : '#fff';
  c.font = `900 ${11 * s}px system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(String(p.num), x, y + (p.shape === 1 ? 2 * s : 0.5));
  c.textBaseline = 'alphabetic';
}
/** Desenha uma capivara (vista lateral 2D estilizada) centrada em (x,y). */
function drawCapy(c, p, x, y, t, o = {}) {
  const coat = COATS[p.coat].c, dark = shade(coat, -0.35), light = shade(coat, 0.45);
  const f = o.face || p.face || 1;
  const bob = o.moving ? Math.sin(p.walk) * 2 : 0;
  c.save(); c.translate(x, y + bob);
  if (o.lying) c.rotate(f * 1.35);
  c.scale(f, 1);
  // sombra
  if (!o.lying && !o.ghost) { c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 18 - bob, 26, 7, 0, 0, 7); c.fill(); }
  // patas
  const legC = p.pattern === 3 ? light : dark;
  const lp = o.moving ? Math.sin(p.walk) * 3 : 0;
  c.fillStyle = dark;
  for (const [lx, ph] of [[-16, 1], [-7, -1], [8, 1], [16, -1]]) { c.fillRect(lx - 3, 8 + ph * lp * 0.3, 6, 10); c.fillStyle = legC; c.fillRect(lx - 3, 14 + ph * lp * 0.3, 6, 4); c.fillStyle = dark; }
  // boia (atrás)
  if (p.acc === 6) { c.strokeStyle = '#ff6b8a'; c.lineWidth = 7; c.beginPath(); c.ellipse(0, 4, 30, 13, 0, Math.PI, Math.PI * 2); c.stroke(); }
  // corpo
  c.fillStyle = coat; c.strokeStyle = dark; c.lineWidth = 2;
  c.beginPath(); c.ellipse(-2, 0, 27, 17, 0, 0, 7); c.fill(); c.stroke();
  // padrões
  if (p.pattern === 1) { c.fillStyle = dark; c.beginPath(); c.ellipse(-4, -9, 15, 6, 0, 0, 7); c.fill(); }
  if (p.pattern === 2) { c.strokeStyle = light; c.lineWidth = 2.5; for (const sx of [-14, -6, 2]) { c.beginPath(); c.moveTo(sx, -10); c.quadraticCurveTo(sx + 3, 0, sx, 9); c.stroke(); } }
  if (p.pattern === 5) { c.fillStyle = light; c.beginPath(); c.ellipse(-2, 9, 18, 6, 0, 0, 7); c.fill(); }
  // cabeça
  c.fillStyle = coat; c.strokeStyle = dark; c.lineWidth = 2;
  c.beginPath(); c.ellipse(22, -9, 13, 12, -0.2, 0, 7); c.fill(); c.stroke();
  c.beginPath(); roundRect(c, 24, -14, 17, 13, 6); c.fillStyle = p.pattern === 0 ? dark : coat; c.fill(); c.stroke();
  c.fillStyle = '#2a1a12'; c.fillRect(37, -12, 3, 3); // narina
  c.fillStyle = dark; c.beginPath(); c.arc(14, -19, 4, 0, 7); c.fill(); // orelha
  if (o.lying || o.ghost && o.sleep) { c.strokeStyle = '#1a0f0a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(21, -13); c.lineTo(27, -13); c.stroke(); }
  else { c.fillStyle = '#1a0f0a'; c.beginPath(); c.arc(25, -13, 2.2, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(25, -14.5, 1, 1); }
  if (p.pattern === 4) { c.fillStyle = dark; for (const [sx, sy] of [[28, -5], [31, -3], [26, -2]]) { c.beginPath(); c.arc(sx, sy, 1.3, 0, 7); c.fill(); } }
  // lenço (camada 3)
  if (!o.noScarf) {
    c.fillStyle = SCARVES[p.scarf]; c.strokeStyle = '#1a1020'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(9, -14); c.quadraticCurveTo(15, -4, 13, 6); c.lineTo(7, 7); c.quadraticCurveTo(9, -4, 4, -12); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(11, 4); c.lineTo(17, 14); c.lineTo(9, 12); c.closePath(); c.fill(); c.stroke();
  }
  // acessório (camada 4)
  drawAcc(c, p.acc);
  c.restore();
}
function drawAcc(c, a) {
  if (a === 0) { c.fillStyle = '#ff8c1a'; c.beginPath(); c.arc(20, -27, 7, 0, 7); c.fill(); c.fillStyle = '#3b9a3b'; c.beginPath(); c.ellipse(23, -34, 4, 2, -0.5, 0, 7); c.fill(); }
  else if (a === 1) { c.fillStyle = '#ffd60a'; c.beginPath(); c.ellipse(18, -26, 8, 6, 0, 0, 7); c.fill(); c.beginPath(); c.arc(24, -32, 4.5, 0, 7); c.fill(); c.fillStyle = '#ff8c1a'; c.fillRect(28, -33, 4, 2); c.fillStyle = '#000'; c.fillRect(25, -34, 1.5, 1.5); }
  else if (a === 2) { c.strokeStyle = '#3c8d2f'; c.lineWidth = 2; c.beginPath(); c.moveTo(20, -20); c.lineTo(20, -30); c.stroke(); c.fillStyle = '#6bd35b'; c.beginPath(); c.ellipse(15, -31, 6, 3, 0.4, 0, 7); c.fill(); c.beginPath(); c.ellipse(25, -32, 6, 3, -0.4, 0, 7); c.fill(); }
  else if (a === 3) { c.fillStyle = '#e8c66a'; c.beginPath(); c.ellipse(21, -21, 17, 4, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(21, -26, 9, 7, 0, Math.PI, 0); c.fill(); c.fillStyle = '#c0392b'; c.fillRect(12, -24, 18, 3); }
  else if (a === 4) { for (const [fx, col] of [[12, '#ff7eb6'], [19, '#fff'], [26, '#ffd60a']]) { c.fillStyle = col; c.beginPath(); c.arc(fx, -22, 3.6, 0, 7); c.fill(); c.fillStyle = '#e07a00'; c.beginPath(); c.arc(fx, -22, 1.3, 0, 7); c.fill(); } }
  else if (a === 5) { c.fillStyle = '#6b4226'; c.beginPath(); c.ellipse(21, -18, 12, 8, 0, Math.PI, 0); c.fill(); c.fillStyle = '#9ad1ff'; c.strokeStyle = '#333'; c.lineWidth = 1.5; for (const gx of [16, 26]) { c.beginPath(); c.arc(gx, -21, 3.5, 0, 7); c.fill(); c.stroke(); } }
  else if (a === 6) { c.strokeStyle = '#ffffff'; c.lineWidth = 7; c.beginPath(); c.ellipse(0, 4, 30, 13, 0, 0, Math.PI); c.stroke(); c.strokeStyle = '#ff6b8a'; c.setLineDash([8, 8]); c.beginPath(); c.ellipse(0, 4, 30, 13, 0, 0, Math.PI); c.stroke(); c.setLineDash([]); }
  else if (a === 7) { c.fillStyle = '#4caf50'; for (const [lx, ly, r] of [[-10, -14, 0.3], [-2, -16, 0], [6, -15, -0.3]]) { c.beginPath(); c.ellipse(lx, ly, 7, 3.5, r, 0, 7); c.fill(); } }
}

const cam = { x: CENTER.x, y: CENTER.y };
function render(t) {
  const me = G.me; if (!me) return;
  cam.x += (me.x - cam.x) * 0.2; cam.y += (me.y - cam.y) * 0.2;
  const z = ZOOM * DPR;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0f0a14'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(z, 0, 0, z, cv.width / 2 - cam.x * z, cv.height / 2 - cam.y * z);
  ctx.drawImage(mapCv, 0, 0);
  // vapor das fontes / superaquecimento
  const heat = G.sab.heat.on;
  for (const [x, y, r] of [[240, 1380, 70], [470, 1250, 55]]) {
    for (let i = 0; i < 3; i++) { const k = (t * 0.4 + i / 3) % 1; ctx.fillStyle = `rgba(255,255,255,${0.25 * (1 - k)})`; ctx.beginPath(); ctx.arc(x + Math.sin(t + i) * 15, y - k * 60, r * 0.4 + k * 20, 0, 7); ctx.fill(); }
    if (heat) { ctx.fillStyle = `rgba(255,80,40,${0.25 + 0.15 * Math.sin(t * 8)})`; ctx.beginPath(); ctx.arc(x, y, r + 6, 0, 7); ctx.fill(); }
  }
  drawStations(t);
  // cipós
  for (const c of activeVines()) {
    ctx.fillStyle = '#2f6b25'; ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.strokeStyle = '#86c94f'; ctx.lineWidth = 3; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(c.x + rand(0, c.w), c.y); ctx.quadraticCurveTo(c.x + rand(0, c.w), c.y + c.h / 2, c.x + rand(0, c.w), c.y + c.h); ctx.stroke(); }
  }
  // corpos (capivaras desacordadas na névoa)
  for (const b of G.bodies) {
    if (me.alive && !canSeePoint(me, b.x, b.y)) continue;
    const p = G.players[b.id];
    ctx.fillStyle = `rgba(140,90,200,${0.35 + 0.1 * Math.sin(t * 3)})`; ctx.beginPath(); ctx.ellipse(b.x, b.y + 4, 40, 22, 0, 0, 7); ctx.fill();
    drawCapy(ctx, p, b.x, b.y, t, { lying: true });
    ctx.fillStyle = '#e9d8ff'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.fillText('z z', b.x + 10, b.y - 26 - Math.sin(t * 2) * 3);
  }
  // capivaras
  const seen = G.players.filter((p) => {
    if (p === me) return true;
    if (p.inTunnel > 0) return false;
    if (!me.alive) return true;
    if (!p.alive) return false;
    return canSee(me, p);
  }).sort((a, b) => a.y - b.y);
  for (const p of seen) {
    const ghost = !p.alive;
    ctx.save(); if (ghost) ctx.globalAlpha = 0.45;
    const moving = p.human ? !!p.moving : !!(p.path && p.path.length) && p.state !== 'task';
    const fy = ghost ? Math.sin(t * 2 + p.id) * 4 - 6 : 0;
    const hideId = p !== me && fogHides(p) && me.alive;
    drawCapy(ctx, p, p.x, p.y + fy, t, { moving, ghost, noScarf: hideId });
    ctx.restore();
    if (p.tasking && p.tasking.visual) for (let i = 0; i < 5; i++) { const a = t * 3 + (i * Math.PI * 2) / 5; ctx.fillStyle = i % 2 ? '#fff6a8' : '#9ff3f0'; ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * 34, p.y - 8 + Math.sin(a) * 22, 3, 0, 7); ctx.fill(); }
    if (!hideId) {
      ctx.font = 'bold 13px system-ui,sans-serif'; ctx.textAlign = 'center';
      drawBadge(ctx, p, p.x - ctx.measureText(p.name).width / 2 - 14, p.y - 37 + fy, 0.9);
      ctx.font = 'bold 13px system-ui,sans-serif'; ctx.textAlign = 'center';
      const red = (me.traitor && p.traitor) || (G.reveal && p.traitor);
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(p.name + (ghost ? ' 👻' : ''), p.x, p.y - 33 + fy);
      ctx.fillStyle = red ? '#ff6b7a' : '#fff'; ctx.fillText(p.name + (ghost ? ' 👻' : ''), p.x, p.y - 33 + fy);
    } else { ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillText('???', p.x, p.y - 36); }
  }
  // copas das árvores por cima
  for (const o of OBST) {
    if (o.kind === 'tree') { ctx.fillStyle = '#2f5a2b'; ctx.beginPath(); ctx.arc(o.x, o.y, o.r + 14, 0, 7); ctx.fill(); ctx.fillStyle = '#3f7a35'; ctx.beginPath(); ctx.arc(o.x - 8, o.y - 8, o.r, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,190,120,.18)'; ctx.beginPath(); ctx.arc(o.x - 14, o.y - 14, o.r * 0.5, 0, 7); ctx.fill(); }
    else if (o.kind === 'palm') { ctx.fillStyle = '#6b4a22'; ctx.beginPath(); ctx.arc(o.x, o.y, 8, 0, 7); ctx.fill(); ctx.fillStyle = '#3d8b3d'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(o.x + Math.cos(i) * 18, o.y + Math.sin(i) * 18, 22, 7, i, 0, 7); ctx.fill(); } }
    else if (o.kind === 'rock' || o.kind === 'stone') { ctx.fillStyle = o.kind === 'stone' ? '#7e7466' : '#8f8a80'; ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.beginPath(); ctx.arc(o.x - o.r * 0.3, o.y - o.r * 0.3, o.r * 0.45, 0, 7); ctx.fill(); }
    else if (o.kind === 'bush') { ctx.fillStyle = 'rgba(52,110,48,.92)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(o.x + Math.cos(i * 1.3) * 14, o.y + Math.sin(i * 1.3) * 10, o.r * 0.7, 0, 7); ctx.fill(); } }
    else if (o.kind === 'fence') { ctx.fillStyle = '#5e3b1d'; ctx.fillRect(o.x, o.y, o.w, o.h); ctx.fillStyle = '#7a4f28'; ctx.fillRect(o.x + 2, o.y + 2, o.w - 4, 4); }
    else if (o.t === 'r' && o.kind === 'glass') { ctx.fillStyle = 'rgba(200,235,245,.75)'; ctx.fillRect(o.x, o.y, o.w, o.h); ctx.strokeStyle = '#e9fbff'; ctx.lineWidth = 2; ctx.strokeRect(o.x, o.y, o.w, o.h); }
    else if (o.t === 'r' && (o.kind === 'crate' || o.kind === 'counter' || o.kind === 'stand' || o.kind === 'bed')) {
      ctx.fillStyle = o.kind === 'bed' ? '#5b3b22' : o.kind === 'counter' ? '#8a5a30' : '#a0703c'; ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; ctx.strokeRect(o.x, o.y, o.w, o.h);
      if (o.kind === 'bed') { ctx.fillStyle = '#7bc36a'; for (let x = o.x + 10; x < o.x + o.w; x += 18) { ctx.beginPath(); ctx.arc(x, o.y + o.h / 2, 6, 0, 7); ctx.fill(); } }
      if (o.kind === 'stand' || o.kind === 'counter') { ctx.fillStyle = '#ff8c1a'; for (let x = o.x + 12; x < o.x + o.w - 6; x += 16) { ctx.beginPath(); ctx.arc(x, o.y + 10, 6, 0, 7); ctx.fill(); } }
    }
  }
  for (const o of OBST) if (o.kind === 'rockwall') { ctx.fillStyle = '#77736a'; ctx.fillRect(o.x, o.y, o.w, o.h); ctx.fillStyle = 'rgba(255,255,255,.12)'; for (let x = o.x; x < o.x + o.w; x += 22) ctx.fillRect(x + 2, o.y + 2, 16, Math.min(o.h - 4, 10)); }
  // névoa densa
  if (G.sab.fog > 0) {
    for (let i = 0; i < 14; i++) { const a = t * 0.15 + i; const x = CENTER.x + Math.cos(a * 1.3) * 380, y = CENTER.y + Math.sin(a) * 300; const fg = ctx.createRadialGradient(x, y, 0, x, y, 260); fg.addColorStop(0, 'rgba(225,225,240,.38)'); fg.addColorStop(1, 'rgba(225,225,240,0)'); ctx.fillStyle = fg; ctx.fillRect(x - 260, y - 260, 520, 520); }
  }
  // névoa leve da margem
  ctx.fillStyle = 'rgba(220,235,245,.10)'; for (const r of SHALLOW) ctx.fillRect(r.x, r.y, r.w, r.h);

  // Fog of war
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // tom de entardecer
  const tint = ctx.createLinearGradient(0, 0, 0, cv.height); tint.addColorStop(0, 'rgba(255,120,60,.13)'); tint.addColorStop(1, 'rgba(90,40,120,.16)');
  ctx.fillStyle = tint; ctx.fillRect(0, 0, cv.width, cv.height);
  if (me.alive) {
    const vr = visRadius(me);
    const poly = visPoly(me.x, me.y, vr);
    fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.globalCompositeOperation = 'source-over';
    fctx.clearRect(0, 0, fogCv.width, fogCv.height);
    fctx.fillStyle = G.sab.lights && !me.traitor ? 'rgba(4,6,14,.94)' : 'rgba(12,14,30,.80)'; fctx.fillRect(0, 0, fogCv.width, fogCv.height);
    fctx.globalCompositeOperation = 'destination-out';
    fctx.setTransform(z, 0, 0, z, cv.width / 2 - cam.x * z, cv.height / 2 - cam.y * z);
    const rg = fctx.createRadialGradient(me.x, me.y, vr * 0.55, me.x, me.y, vr);
    rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    fctx.fillStyle = rg; fctx.beginPath(); fctx.moveTo(poly[0], poly[1]); for (let i = 2; i < poly.length; i += 2) fctx.lineTo(poly[i], poly[i + 1]); fctx.closePath(); fctx.fill();
    ctx.drawImage(fogCv, 0, 0);
  }
  drawMini();
}
function drawStations(t) {
  const me = G.me, s = G.sab;
  const glow = (x, y, col, r = 26) => { ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 4); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; };
  const icon = (x, y, ch, bg) => { ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.fill(); ctx.font = '16px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(ch, x, y + 1); ctx.textBaseline = 'alphabetic'; };
  const ICON = { lampioes: '🏮', caixas: '📦', tangerinas: '🍊', colheita2: '🧺', vitoria: '🍃', temperatura: '🌡️', corda: '🪢', regar: '🌱', colheita1: '🍑' };
  for (const k in ICON) icon(ST[k].x, ST[k].y, ICON[k], 'rgba(40,25,50,.55)');
  // tarefas pendentes do jogador
  for (const tk of me.tasks) if (!tk.done) { const st = taskStation(tk); glow(st.x, st.y, me.traitor ? '#c79bff' : '#ffe14d'); }
  // sino
  icon(ST.bell.x, ST.bell.y, '🔔', 'rgba(120,70,20,.8)');
  // estações de sabotagem
  icon(ST.switches.x, ST.switches.y, '🔌', 'rgba(40,25,50,.6)'); icon(ST.fan.x, ST.fan.y, '🌀', 'rgba(40,25,50,.6)');
  icon(ST.valveA.x, ST.valveA.y, '🔧', 'rgba(40,25,50,.6)'); icon(ST.valveB.x, ST.valveB.y, '🔧', 'rgba(40,25,50,.6)');
  if (s.lights) glow(ST.switches.x, ST.switches.y, '#ff5d6c', 32);
  if (s.fog > 0) glow(ST.fan.x, ST.fan.y, '#ff5d6c', 32);
  if (s.heat.on) { const h = valveHolders(); glow(ST.valveA.x, ST.valveA.y, h.A ? '#5bd47a' : '#ff5d6c', 34); glow(ST.valveB.x, ST.valveB.y, h.B ? '#5bd47a' : '#ff5d6c', 34); }
  // túneis (visíveis como tocas; destacados para Traidoras)
  for (const tn of TUNNELS) { ctx.fillStyle = '#3a2614'; ctx.beginPath(); ctx.ellipse(tn.x, tn.y, 20, 11, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 4; ctx.stroke(); if (me.traitor && me.alive) glow(tn.x, tn.y, '#c79bff', 24); }
}

// Minimapa
const mini = $('#mini'), mctx = mini.getContext('2d');
function drawMapTo(c, w, h, big) {
  const sx = w / W, sy = h / H;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
  c.drawImage(mapCv, 0, 0, w, h);
  c.fillStyle = 'rgba(10,8,20,.35)'; c.fillRect(0, 0, w, h);
  const me = G.me, s = G.sab;
  const dot = (x, y, col, r) => { c.fillStyle = col; c.beginPath(); c.arc(x * sx, y * sy, r, 0, 7); c.fill(); };
  for (const tk of me.tasks) if (!tk.done) { const st = taskStation(tk); dot(st.x, st.y, me.traitor ? '#c79bff' : '#ffe14d', big ? 9 : 5); }
  const blink = Math.sin(performance.now() / 150) > 0;
  if (s.lights && blink) dot(ST.switches.x, ST.switches.y, '#ff3b4f', big ? 12 : 7);
  if (s.fog > 0 && blink) dot(ST.fan.x, ST.fan.y, '#ff3b4f', big ? 12 : 7);
  if (s.heat.on && blink) { dot(ST.valveA.x, ST.valveA.y, '#ff3b4f', big ? 12 : 7); dot(ST.valveB.x, ST.valveB.y, '#ff3b4f', big ? 12 : 7); }
  for (const v of activeVines()) { c.fillStyle = '#4caf50'; c.fillRect(v.x * sx - 3, v.y * sy - 3, v.w * sx + 6, v.h * sy + 6); }
  if (me.traitor) for (const tn of TUNNELS) dot(tn.x, tn.y, '#7b4fb0', big ? 6 : 3);
  if (big) { c.font = 'bold 22px system-ui'; c.textAlign = 'center'; c.fillStyle = '#fff4e0'; for (const z of ZONES) c.fillText(z.n, (z.x + z.w / 2) * sx, (z.y + 60) * sy); c.fillText('Pedra Central', CENTER.x * sx, (CENTER.y - 120) * sy); }
  dot(me.x, me.y, '#fff', big ? 10 : 5); dot(me.x, me.y, SCARVES[me.scarf], big ? 6 : 3);
}
function drawMini() { drawMapTo(mctx, mini.width, mini.height, false); }

