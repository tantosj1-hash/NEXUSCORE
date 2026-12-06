// ---------- Estado global ----------
const G = {
  state: 'menu', // menu | intro | play | meeting | eject | end
  paused: false, time: 0, players: [], me: null, bodies: [], cfg: null,
  sab: null, totalTasks: 1, doneTasks: 0, meetingsLeft: {}, bellCd: 0,
  modal: null, msgs: [], seenByMe: {}, audioOn: true, reveal: false, trails: [],
};
function activeVines() { return (G.sab && G.sab.vines.t > 0) ? CHOKES.filter((c) => G.sab.vines.ids.includes(c.id)) : []; }
function refreshDynamic() { rebuildSegs(); BLOCKERS = moveBlockers(); rebuildDyn(); }
rebuildSegs();

// ---------- Áudio (WebAudio, sem arquivos) ----------
let AC = null;
function beep(freq = 440, dur = 0.12, type = 'sine', vol = 0.06, slide = 0) {
  if (!G.audioOn) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch (_) { /* áudio indisponível */ }
}
const SFX = {
  ok: () => { beep(660, 0.1, 'triangle'); setTimeout(() => beep(990, 0.14, 'triangle'), 90); },
  bad: () => beep(180, 0.2, 'square', 0.04, -60),
  click: () => beep(520, 0.05, 'triangle', 0.04),
  bell: () => { for (let i = 0; i < 3; i++) setTimeout(() => beep(880, 0.5, 'sine', 0.08, -10), i * 260); },
  mist: () => beep(220, 0.6, 'sawtooth', 0.04, -140),
  alarm: () => { beep(740, 0.18, 'square', 0.035); setTimeout(() => beep(520, 0.18, 'square', 0.035), 200); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.25, 'triangle', 0.06), i * 150)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => beep(f, 0.3, 'sawtooth', 0.04), i * 180)),
};

// ---------- Jogadores ----------
function makePlayer(i, opts) {
  return {
    id: i, name: opts.name, coat: opts.coat, pattern: opts.pattern, acc: opts.acc, scarf: i, num: i + 1, shape: i % SHAPES.length,
    human: !!opts.human, traitor: false, alive: true, x: CENTER.x, y: CENTER.y, vx: 0, vy: 0, face: 1, walk: 0,
    tasks: [], tasking: null, faking: false, inTunnel: 0, killCd: 15, ejected: false,
    // IA
    path: null, goal: null, state: 'idle', stateT: 0, stuckT: 0, lastPos: { x: 0, y: 0 }, mem: null, target: null, fakeStation: null, lastZone: 'Pedra Central',
  };
}
function describe(p) { return `${p.name} (#${p.num}, lenço ${SCARF_NAMES[p.scarf]}, ${COATS[p.coat].n.toLowerCase()})`; }
function tag(p) { return `${p.name} #${p.num}`; }

function assignTasks(p, n) {
  const R_ = ['tangerinas', 'vitoria', 'lampioes'], M_ = ['temperatura', 'caixas', 'regar', 'corda'];
  const dist_ = n <= 8 ? [3, 2, 1] : [3, 3, 1];
  const list = [...shuffle(R_.slice()).slice(0, dist_[0]), ...shuffle(M_.slice()).slice(0, dist_[1]), 'colheita'];
  p.tasks = shuffle(list).map((id) => ({ id, done: false, stage: 0 }));
}
function taskStation(t) { return t.id === 'colheita' ? (t.stage === 0 ? ST.colheita1 : ST.colheita2) : ST[t.id]; }

function newGame(cfg) {
  G.cfg = cfg; G.time = 0; G.bodies = []; G.trails = []; G.seenByMe = {}; G.bellCd = 15; G.paused = false;
  G.sab = { cd: 20, lights: false, switches: [false, false, false], fog: 0, vines: { ids: [], t: 0 }, heat: { on: false, t: 0, fix: 0 }, fanHold: 0 };
  const n = cfg.players;
  const coats = shuffle([...Array(12).keys()].filter((c) => c !== cfg.coat));
  const names = shuffle(BOT_NAMES.slice()).filter((nm) => nm.toLowerCase() !== cfg.name.toLowerCase());
  G.players = [];
  const humanIdx = randi(0, n - 1);
  for (let i = 0, b = 0; i < n; i++) {
    if (i === humanIdx) G.players.push(makePlayer(i, { name: cfg.name, coat: cfg.coat, pattern: cfg.pattern, acc: cfg.acc, human: true }));
    else { G.players.push(makePlayer(i, { name: names[b], coat: coats[b % coats.length], pattern: randi(0, PATTERNS.length - 1), acc: randi(0, ACCS.length - 1) })); b++; }
  }
  G.me = G.players[humanIdx];
  const nT = n <= 8 ? 1 : 2;
  let pool = G.players.filter((p) => !p.human);
  let traitors = [];
  if (cfg.role === 'traitor') { traitors.push(G.me); traitors.push(...shuffle(pool).slice(0, nT - 1)); }
  else if (cfg.role === 'pacific') traitors = shuffle(pool).slice(0, nT);
  else traitors = shuffle(G.players.slice()).slice(0, nT);
  for (const t of traitors) t.traitor = true;
  const killCd = n <= 8 ? 25 : 30;
  G.killCdMax = killCd;
  G.totalTasks = 0; G.doneTasks = 0; G.meetingsLeft = {};
  for (const p of G.players) {
    assignTasks(p, n);
    if (!p.traitor) G.totalTasks += p.tasks.length;
    p.killCd = 15; G.meetingsLeft[p.id] = 1;
    p.mem = { seen: {}, sus: {}, sawKill: null, sawTunnel: {}, alibi: {}, fakeT: {}, nearBody: [], lastTask: 'Pedra Central' };
    for (const q of G.players) p.mem.sus[q.id] = 0;
  }
  spawnAround();
  refreshDynamic();
}
function spawnAround() {
  const alive = G.players;
  alive.forEach((p, i) => {
    const a = (i / alive.length) * Math.PI * 2;
    p.x = CENTER.x + Math.cos(a) * 140; p.y = CENTER.y + Math.sin(a) * 140; p.face = Math.cos(a) > 0 ? -1 : 1;
    p.path = null; p.goal = null; p.state = 'idle'; p.stateT = rand(0.2, 2); p.tasking = null; p.faking = false; p.inTunnel = 0; p.target = null;
    resolveCollision(p);
  });
}
const alivePlayers = () => G.players.filter((p) => p.alive);
const aliveTraitors = () => G.players.filter((p) => p.alive && p.traitor);
const alivePacific = () => G.players.filter((p) => p.alive && !p.traitor);

// ---------- Visão ----------
const BASE_VIS = 330;
function visRadius(p) {
  let r = BASE_VIS;
  if (!p.alive) return 2000;
  if (G.sab.lights && !p.traitor) r *= 0.35;
  if (inShallow(p.x, p.y) && !onBridge(p.x, p.y)) r *= 0.85;
  return r;
}
/** a consegue ver b? (alcance + linha de visada + névoa da margem) */
function canSee(a, b) {
  if (!b.alive && b !== a) return false; // espíritos são invisíveis aos vivos
  if (b.inTunnel > 0) return false;
  const d = dist(a, b), r = visRadius(a);
  if (d > r) return false;
  if (inShallow(b.x, b.y) && !onBridge(b.x, b.y) && d > r * 0.6) return false; // ponto cego da margem
  return losClear(a.x, a.y, b.x, b.y);
}
const canSeePoint = (a, x, y) => dist(a, { x, y }) <= visRadius(a) && losClear(a.x, a.y, x, y);
function fogHides(p) { // névoa densa: oculta nome e lenço no centro e na água rasa
  return G.sab.fog > 0 && (Math.hypot(p.x - CENTER.x, p.y - CENTER.y) < 520 || inShallow(p.x, p.y));
}

// ---------- Sabotagens ----------
const SABS = [
  { id: 'lights', n: 'Apagar Lampiões', d: 'Reduz a visão das Pacíficas em 65% até alguém religar 3 interruptores no Deck de Madeira.' },
  { id: 'fog', n: 'Névoa Densa da Margem', d: 'Oculta nomes e lenços no centro e na água rasa por 20s (ou até ligarem o ventilador da Estufa).' },
  { id: 'vines', n: 'Bloqueio de Cipós', d: 'Fecha até 2 passagens estreitas por 12s.' },
  { id: 'heat', n: 'Superaquecimento Termal', d: 'CRÍTICA: 35s. Exige 2 capivaras segurando válvulas nas Fontes e na Estufa ao mesmo tempo por 3s.' },
];
function sabotageBusy() { const s = G.sab; return s.lights || s.fog > 0 || s.vines.t > 0 || s.heat.on; }
function canSabotage() { return G.state === 'play' && G.sab.cd <= 0 && !G.sab.heat.on && !G.sab.lights; }
function doSabotage(id, chokes) {
  if (!canSabotage()) return false;
  const s = G.sab;
  if (id === 'lights') { s.lights = true; s.switches = [false, false, false]; announce('💡 Os lampiões se apagaram! Religue os interruptores no Deck.'); }
  else if (id === 'fog') { s.fog = 20; s.fanHold = 0; announce('🌫️ Névoa densa na margem! Ligue o ventilador da Estufa.'); }
  else if (id === 'vines') {
    const ids = (chokes && chokes.length ? chokes : shuffle(CHOKES.map((c) => c.id)).slice(0, 2)).slice(0, 2);
    s.vines = { ids, t: 12 }; refreshDynamic();
    // empurra quem estiver dentro do cipó
    for (const p of G.players) if (p.alive) resolveCollision(p);
    announce(`🌿 Cipós bloquearam: ${ids.map((i) => CHOKES.find((c) => c.id === i).n).join(' e ')}.`);
  } else if (id === 'heat') { s.heat = { on: true, t: 35, fix: 0 }; announce('🔥 SUPERAQUECIMENTO TERMAL! Segurem as válvulas nas Fontes e na Estufa!'); }
  s.cd = 30; SFX.alarm();
  for (const p of G.players) if (!p.human) { p.path = null; p.state = 'idle'; p.stateT = 0; }
  return true;
}
function valveHolders() {
  const hold = { A: null, B: null };
  for (const p of G.players) {
    if (!p.alive) continue;
    const holding = p.human ? (G.modal && G.modal.kind === 'valve' && G.modal.holding) : p.state === 'valve';
    if (!holding) continue;
    if (dist(p, ST.valveA) < USE_R + 10) hold.A = p; else if (dist(p, ST.valveB) < USE_R + 10) hold.B = p;
  }
  return hold;
}
function updateSabotage(dt) {
  const s = G.sab;
  s.cd = Math.max(0, s.cd - dt);
  if (s.fog > 0) { s.fog -= dt; if (s.fog <= 0) { s.fog = 0; toast('A névoa se dissipou.'); } }
  if (s.vines.t > 0) { s.vines.t -= dt; if (s.vines.t <= 0) { s.vines = { ids: [], t: 0 }; refreshDynamic(); toast('Os cipós cederam.'); } }
  if (s.heat.on) {
    s.heat.t -= dt;
    const h = valveHolders();
    if (h.A && h.B) { s.heat.fix += dt; if (s.heat.fix >= 3) { s.heat.on = false; toast('✅ Fontes Termais estabilizadas!'); SFX.ok(); if (G.modal && G.modal.kind === 'valve') closeModal(); } }
    else s.heat.fix = Math.max(0, s.heat.fix - dt * 2);
    if (Math.floor(s.heat.t) !== Math.floor(s.heat.t + dt) && s.heat.t > 0) SFX.alarm();
    if (s.heat.t <= 0) endGame('traitors', 'heat');
  }
}
function fixSwitch(i) { const s = G.sab; if (!s.lights) return; s.switches[i] = true; if (s.switches.every(Boolean)) { s.lights = false; toast('💡 Lampiões religados!'); SFX.ok(); } }
function fixFog() { if (G.sab.fog > 0) { G.sab.fog = 0; toast('🌀 Ventilador ligado — a névoa se foi.'); SFX.ok(); } }

// ---------- Eliminação, relatos e reuniões ----------
function eliminate(killer, victim) {
  if (!victim.alive || victim.traitor || !killer.alive) return;
  victim.alive = false; victim.tasking = null;
  if (victim.human && G.modal) closeModal();
  G.bodies.push({ x: victim.x, y: victim.y, id: victim.id, zone: zoneAt(victim.x, victim.y), t: G.time });
  killer.killCd = G.killCdMax;
  killer.x = victim.x + (killer.x < victim.x ? -6 : 6); killer.y = victim.y; resolveCollision(killer);
  SFX.mist();
  // testemunhas
  for (const w of G.players) {
    if (!w.alive || w === killer || w.human) continue;
    if (canSee(w, killer) || canSeePoint(w, victim.x, victim.y) && dist(w, killer) < 260) {
      if (!w.traitor) { w.mem.sawKill = { k: killer.id, v: victim.id }; w.mem.sus[killer.id] = 200; }
    }
  }
  if (victim.human) toast('Você foi envolvida pela névoa… agora é um Espírito da Lagoa. Continue ajudando com as tarefas!', 4500);
  checkWin();
}
function useTunnel(p, tn) {
  const to = TUNNELS[tn.to];
  // quem viu a entrada no túnel sabe que é Traidora
  for (const w of G.players) if (w.alive && w !== p && !w.human && !w.traitor && canSee(w, p)) { w.mem.sawTunnel[p.id] = true; w.mem.sus[p.id] = 200; }
  p.inTunnel = 0.6; p.x = to.x; p.y = to.y + 26; resolveCollision(p); p.path = null;
}

function callMeeting(caller, body) {
  if (G.state !== 'play') return;
  if (G.modal) closeModal();
  SFX.bell();
  G.state = 'meeting';
  const info = { caller: caller.id, body: body ? body.id : null, zone: body ? body.zone : null, nearBody: [] };
  if (body) {
    for (const q of alivePlayers()) if (q !== caller && Math.hypot(q.x - body.x, q.y - body.y) < 240 && canSee(caller, q)) info.nearBody.push(q.id);
  }
  G.bodies = [];
  openMeeting(info);
}

// ---------- IA das capivaras ----------
function botGo(p, x, y, state, data) {
  p.path = findPath(p.x, p.y, x, y) || [{ x, y }]; p.goal = { x, y, data }; p.state = state; p.stuckT = 0;
}
function followPath(p, dt, speed) {
  if (!p.path || !p.path.length) return true;
  const t = p.path[0], dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy);
  if (d < 8) { p.path.shift(); return !p.path.length; }
  const step = Math.min(d, speed * dt);
  p.x += (dx / d) * step; p.y += (dy / d) * step; p.face = dx > 0 ? 1 : dx < 0 ? -1 : p.face; p.walk += dt * 10;
  if (p.alive) resolveCollision(p);
  return false;
}
function speedOf(p) { if (!p.alive) return 200; return (inShallow(p.x, p.y) && !onBridge(p.x, p.y)) ? 180 * 0.8 : 180; }

function nearestPendingTask(p) {
  let best = null, bd = Infinity;
  for (const t of p.tasks) { if (t.done) continue; const s = taskStation(t), d = dist(p, s); if (d < bd) { bd = d; best = t; } }
  return best;
}
function perceive(p) {
  // memória do bot: últimas zonas vistas, álibis visuais, tarefas falsas, corpos
  for (const q of G.players) {
    if (q === p || !q.alive) continue;
    if (!canSee(p, q)) continue;
    p.mem.seen[q.id] = { zone: zoneAt(q.x, q.y), t: G.time };
    if (!p.traitor) {
      if (q.tasking && q.tasking.visual) { if (!p.mem.alibi[q.id]) { p.mem.alibi[q.id] = zoneAt(q.x, q.y); p.mem.sus[q.id] -= 30; } }
      if (q.faking) { p.mem.fakeT[q.id] = (p.mem.fakeT[q.id] || 0) + 0.25; if (p.mem.fakeT[q.id] > 2.5 && p.mem.fakeT[q.id] < 2.8) p.mem.sus[q.id] += 30; }
    }
  }
  if (p.alive && G.state === 'play') for (const b of G.bodies) {
    if (canSeePoint(p, b.x, b.y)) {
      if (p.traitor && Math.random() < 0.75) continue; // Traidoras às vezes ignoram corpos
      if (!p.traitor) for (const q of G.players) if (q.alive && q !== p && Math.hypot(q.x - b.x, q.y - b.y) < 240 && canSee(p, q)) { p.mem.sus[q.id] += 30; p.mem.nearBody.push(q.id); }
      callMeeting(p, b); return;
    }
  }
}
function botThink(p, dt) {
  if (p.inTunnel > 0) { p.inTunnel -= dt; return; }
  p.percT = (p.percT || 0) - dt;
  if (p.percT <= 0 && p.alive) { p.percT = 0.25; perceive(p); if (G.state !== 'play') return; }
  const s = G.sab;
  // emergências (Pacíficas vivas e bots Traidores fingindo ajudar às vezes)
  if (p.alive && !p.traitor) {
    if (s.heat.on && p.state !== 'valve' && p.state !== 'toValve') {
      const h = valveHolders();
      const needA = !h.A && !G.players.some((q) => q !== p && q.state === 'toValve' && q.goal && q.goal.data === 'A');
      const needB = !h.B && !G.players.some((q) => q !== p && q.state === 'toValve' && q.goal && q.goal.data === 'B');
      const dA = dist(p, ST.valveA), dB = dist(p, ST.valveB);
      const want = needA && needB ? (dA < dB ? 'A' : 'B') : needA ? 'A' : needB ? 'B' : null;
      if (want && (p.id % 3 !== 0 || alivePacific().length <= 3)) { const v = want === 'A' ? ST.valveA : ST.valveB; p.tasking = null; botGo(p, v.x, v.y, 'toValve', want); }
    } else if (s.lights && p.state !== 'toSwitch' && p.state !== 'fixSwitch' && (p.id % 2 === 0) && !p.tasking) { p.tasking = null; botGo(p, ST.switches.x, ST.switches.y, 'toSwitch'); }
    else if (s.fog > 0 && p.state !== 'toFan' && p.state !== 'fixFan' && p.id % 4 === 1 && !p.tasking) { botGo(p, ST.fan.x, ST.fan.y, 'toFan'); }
  }
  if (p.traitor && p.alive) traitorBrain(p, dt);
  const sp = speedOf(p);
  switch (p.state) {
    case 'idle': {
      p.stateT -= dt; if (p.stateT > 0) break;
      if (p.traitor && p.alive) { const t = pick(p.tasks), stn = taskStation(t); p.fakeStation = t; botGo(p, stn.x + rand(-20, 20), stn.y + rand(-10, 10), 'toFake'); break; }
      const t = nearestPendingTask(p);
      if (t) { const stn = taskStation(t); botGo(p, stn.x + rand(-12, 12), stn.y + rand(-8, 8), 'toTask', t); }
      else { const z = pick(ZONES); botGo(p, z.x + rand(60, z.w - 60), z.y + rand(60, z.h - 60), 'wander'); }
      break;
    }
    case 'wander': case 'toTask': case 'toFake': case 'toValve': case 'toSwitch': case 'toFan': case 'flee': {
      if (p.alive) { // anti-travamento
        p.stuckT += dt;
        if (p.stuckT > 1.2) { if (dist(p, p.lastPos) < 6) { p.path = p.goal ? findPath(p.x + rand(-20, 20), p.y + rand(-20, 20), p.goal.x, p.goal.y) : null; if (!p.path) { p.state = 'idle'; p.stateT = 0.3; } } p.lastPos = { x: p.x, y: p.y }; p.stuckT = 0; }
      }
      const arrived = p.alive ? followPath(p, dt, sp) : ghostMove(p, dt, sp);
      if (!arrived) break;
      if (p.state === 'toTask') { const t = p.goal.data; p.state = 'task'; p.stateT = TASKS[t.id].dur * (t.id === 'colheita' ? 0.9 : 1.8) + rand(1.5, 4.5); /* bots mais lentos que humanos: dá tempo de jogo à Traidora */ p.tasking = { id: t.id, visual: true }; }
      else if (p.state === 'toFake') { p.state = 'fake'; p.stateT = rand(3, 7); p.faking = true; p.mem.lastTask = zoneAt(p.x, p.y); }
      else if (p.state === 'toValve') { p.state = s.heat.on ? 'valve' : 'idle'; }
      else if (p.state === 'toSwitch') { p.state = 'fixSwitch'; p.stateT = 5; }
      else if (p.state === 'toFan') { p.state = 'fixFan'; p.stateT = 2; }
      else { p.state = 'idle'; p.stateT = rand(0.5, 2.5); }
      break;
    }
    case 'task': {
      p.stateT -= dt;
      if (p.stateT <= 0) {
        const t = p.goal.data; p.tasking = null; p.mem.lastTask = zoneAt(p.x, p.y);
        if (t.id === 'colheita' && t.stage === 0) t.stage = 1; else { t.done = true; if (!p.traitor) taskDone(); }
        p.state = 'idle'; p.stateT = rand(0.3, 1.5);
      }
      break;
    }
    case 'fake': { p.stateT -= dt; if (p.stateT <= 0) { p.faking = false; p.state = 'idle'; p.stateT = rand(0.5, 2); } break; }
    case 'valve': { if (!s.heat.on) { p.state = 'idle'; p.stateT = 0.5; } break; }
    case 'fixSwitch': { p.stateT -= dt; if (!s.lights) { p.state = 'idle'; break; } if (p.stateT <= 0) { s.switches = [true, true, false]; fixSwitch(2); p.state = 'idle'; } break; }
    case 'fixFan': { p.stateT -= dt; if (s.fog <= 0) { p.state = 'idle'; break; } if (p.stateT <= 0) { fixFog(); p.state = 'idle'; } break; }
    case 'hunt': case 'chase': break; // controlados por traitorBrain
  }
}
function ghostMove(p, dt, sp) { // espíritos atravessam obstáculos
  if (!p.goal) return true;
  const dx = p.goal.x - p.x, dy = p.goal.y - p.y, d = Math.hypot(dx, dy);
  if (d < 6) return true;
  const st = Math.min(d, sp * dt); p.x += (dx / d) * st; p.y += (dy / d) * st; p.face = dx >= 0 ? 1 : -1; p.walk += dt * 6; return false;
}
function witnessesOf(killer, victim) {
  return G.players.filter((w) => w.alive && w !== killer && w !== victim && !w.traitor && (canSee(w, killer) || canSee(w, victim)));
}
function traitorBrain(p, dt) {
  p.killCd = Math.max(0, p.killCd - dt);
  // sabotagem ocasional
  if (canSabotage() && !G.me.traitor && Math.random() < dt * 0.035) {
    const r = Math.random(); doSabotage(r < 0.15 ? 'heat' : r < 0.45 ? 'lights' : r < 0.75 ? 'fog' : 'vines');
  } else if (canSabotage() && G.me.traitor && !G.me.alive && Math.random() < dt * 0.03) { doSabotage(pick(['lights', 'fog', 'vines'])); }
  if (p.state === 'chase') {
    const v = G.players[p.target];
    if (!v || !v.alive || p.killCd > 0 || G.time > p.chaseUntil) { p.state = 'idle'; p.stateT = 0.5; p.target = null; return; }
    if (dist(p, v) < 60) {
      if (witnessesOf(p, v).length === 0) {
        eliminate(p, v);
        // fuga: túnel próximo ou caminhada
        const tn = TUNNELS.find((t) => dist(p, t) < 260);
        if (tn && Math.random() < 0.7) { botGo(p, tn.x, tn.y + 20, 'flee'); p.fleeTunnel = tn; }
        else { const z = pick(ZONES); botGo(p, z.x + z.w / 2, z.y + z.h / 2, 'flee'); }
      } else { p.state = 'idle'; p.stateT = rand(1, 3); }
      return;
    }
    p.repath = (p.repath || 0) - dt;
    if (p.repath <= 0) { p.path = findPath(p.x, p.y, v.x, v.y); p.repath = 0.4; }
    followPath(p, dt, speedOf(p) * 1.02);
    return;
  }
  if (p.state === 'flee' && p.fleeTunnel && dist(p, p.fleeTunnel) < 40) { useTunnel(p, p.fleeTunnel); p.fleeTunnel = null; p.state = 'idle'; p.stateT = 1; return; }
  if (p.killCd <= 0 && G.state === 'play' && p.state !== 'flee') {
    // escolhe alvo isolado à vista
    const targets = alivePacific().filter((v) => canSee(p, v) && dist(p, v) < 300);
    for (const v of shuffle(targets)) {
      const wit = G.players.filter((w) => w.alive && w !== p && w !== v && !w.traitor && (canSee(w, v) || canSee(w, p)));
      if (wit.length === 0) { p.state = 'chase'; p.target = v.id; p.chaseUntil = G.time + 4; p.faking = false; p.repath = 0; return; }
    }
  }
}

function taskDone() {
  G.doneTasks++;
  if (G.doneTasks >= G.totalTasks) endGame('pacific', 'tasks');
}

