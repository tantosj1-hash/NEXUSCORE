// ---------- HUD ----------
let toastT = null;
function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
function announce(msg) { toast(msg, 3500); }
let lastTaskSig = '', lastAlertSig = '';
function updateHud() {
  const me = G.me, s = G.sab;
  $('#bar').style.width = `${Math.round((G.doneTasks / G.totalTasks) * 100)}%`;
  // lista de tarefas
  const sig = me.tasks.map((t) => `${t.id}${t.done}${t.stage}`).join('|') + me.traitor + me.alive;
  if (sig !== lastTaskSig) {
    lastTaskSig = sig;
    const ul = $('#taskList'); ul.replaceChildren();
    if (me.traitor) ul.append(el('li', { class: 'sab', text: me.alive ? 'Enevoe Pacíficas, sabote e não seja vista! Tarefas abaixo são FALSAS (fingir não gera faíscas).' : 'Seu espírito ainda pode sabotar? Não — mas observe sua parceira.' }));
    if (!me.alive && !me.traitor) ul.append(el('li', { class: 'sab', text: 'Você é um Espírito da Lagoa: termine suas tarefas para ajudar o bando!' }));
    for (const t of me.tasks) {
      const T = TASKS[t.id];
      const label = t.id === 'colheita' ? (t.stage === 0 ? `${T.n} (1/2) — Estufa` : `${T.n} (2/2) — Quiosque de Frutas`) : `${T.n} — ${T.zone}`;
      ul.append(el('li', { class: t.done ? 'done' : '', text: label }));
    }
  }
  // alertas de sabotagem
  const alerts = [];
  if (s.heat.on) alerts.push(['crit', `🔥 Superaquecimento: ${fmt(s.heat.t)}s — válvulas ${valveHolders().A ? '✔' : '✖'} Fontes / ${valveHolders().B ? '✔' : '✖'} Estufa`]);
  if (s.lights) alerts.push(['', `💡 Lampiões apagados — interruptores no Deck (${s.switches.filter(Boolean).length}/3)`]);
  if (s.fog > 0) alerts.push(['', `🌫️ Névoa densa: ${fmt(s.fog)}s — ventilador na Estufa`]);
  if (s.vines.t > 0) alerts.push(['info', `🌿 Cipós: ${s.vines.ids.map((i) => CHOKES.find((c) => c.id === i).n).join(', ')} (${fmt(s.vines.t)}s)`]);
  const asig = alerts.map((a) => a[1]).join('|');
  if (asig !== lastAlertSig) { lastAlertSig = asig; $('#alerts').replaceChildren(...alerts.map(([k, txt]) => el('div', { class: `alert ${k}`, text: txt }))); }
  $('#zoneTag').textContent = zoneAt(me.x, me.y);
  // botões
  const u = useTarget();
  $('#useLbl').textContent = u ? u.lbl : 'USAR';
  $('#btnUse').disabled = !u;
  $('#btnReport').disabled = !reportableBody();
  if (me.traitor) {
    $('#btnKill').disabled = !killTarget();
    $('#cdKill').textContent = me.alive && me.killCd > 0 ? fmt(me.killCd) : '';
    $('#btnSab').disabled = !me.alive || !canSabotage();
    $('#cdSab').textContent = s.cd > 0 ? fmt(s.cd) : '';
    if (!$('#sabPanel').classList.contains('hidden')) renderSabPanel();
  }
  if (!$('#bigMap').classList.contains('hidden')) drawMapTo(bigCtx, 1200, 800, true);
}
$('#btnUse').addEventListener('click', doUse);
$('#btnReport').addEventListener('click', doReport);
$('#btnKill').addEventListener('click', doKill);
$('#btnSab').addEventListener('click', () => openSab());
$('#miniWrap').addEventListener('click', () => toggleMap());
const bigCtx = $('#bigMapCv').getContext('2d');
function toggleMap(force) { const m = $('#bigMap'); const show = force !== undefined ? force : m.classList.contains('hidden'); m.classList.toggle('hidden', !show); }
$('#bigMap').addEventListener('click', () => toggleMap(false));
function setPause(b) { G.paused = b; $('#pause').classList.toggle('hidden', !b); }
$('#btnPause').addEventListener('click', () => setPause(true));
$('#btnResume').addEventListener('click', () => setPause(false));
$('#btnMute').addEventListener('click', () => { G.audioOn = !G.audioOn; $('#btnMute').textContent = G.audioOn ? '🔊' : '🔇'; saveSettings(); });

// ---------- Painel de sabotagem ----------
let sabChokes = [];
function openSab() { if (!G.me.traitor || !G.me.alive || G.state !== 'play' || G.modal) return; sabChokes = []; $('#sabPanel').classList.remove('hidden'); renderSabPanel(true); }
function closeSab() { $('#sabPanel').classList.add('hidden'); }
$('#btnSabClose').addEventListener('click', closeSab);
let sabSig = '';
function renderSabPanel(force) {
  const ready = canSabotage();
  const sig = `${ready}${sabChokes.join()}${force ? Math.random() : ''}`;
  $('#sabCd').textContent = G.sab.cd > 0 ? `Recarga global: ${fmt(G.sab.cd)}s` : (ready ? 'Pronta! (recarga global de 30s)' : 'Indisponível enquanto há uma sabotagem persistente/crítica ativa.');
  if (sig === sabSig) return; sabSig = sig;
  const list = $('#sabList'); list.replaceChildren();
  for (const sb of SABS) {
    const btn = el('button', { type: 'button', class: sb.id === 'heat' ? 'danger' : 'primary', text: 'Ativar' });
    btn.disabled = !ready || (sb.id === 'vines' && sabChokes.length === 0);
    btn.addEventListener('click', () => { if (doSabotage(sb.id, sabChokes)) closeSab(); });
    const box = el('div', { class: 'sabOpt' }, el('div', null, el('b', { text: sb.n }), el('p', { text: sb.d })), btn);
    list.append(box);
    if (sb.id === 'vines') {
      const chips = el('div', { class: 'chips', style: 'margin:-2px 0 8px 8px' });
      for (const c of CHOKES) {
        const ch = el('button', { type: 'button', class: `chip${sabChokes.includes(c.id) ? ' sel' : ''}`, text: c.n });
        ch.addEventListener('click', () => { if (sabChokes.includes(c.id)) sabChokes = sabChokes.filter((x) => x !== c.id); else if (sabChokes.length < 2) sabChokes.push(c.id); renderSabPanel(true); });
        chips.append(ch);
      }
      list.append(chips);
    }
  }
}

// ---------- Modais de tarefa / minigames ----------
const mg = $('#mg'), gx = mg.getContext('2d');
const MW = 720, MH = 480;
function openModal(kind, title, game, extra = {}) {
  closeSab(); toggleMap(false);
  G.modal = { kind, game, ...extra };
  $('#modalTitle').textContent = title; $('#modalHint').textContent = game.hint || '';
  $('#modal').classList.remove('hidden');
}
function closeModal() { G.modal = null; $('#modal').classList.add('hidden'); keys.clear(); }
$('#btnModalClose').addEventListener('click', closeModal);
function mpos(e) { const r = mg.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * MW, ((e.clientY - r.top) / r.height) * MH]; }
mg.addEventListener('pointerdown', (e) => { if (!G.modal) return; mg.setPointerCapture(e.pointerId); const [x, y] = mpos(e); G.modal.game.down && G.modal.game.down(x, y); e.preventDefault(); });
mg.addEventListener('pointermove', (e) => { if (!G.modal) return; const [x, y] = mpos(e); G.modal.game.move && G.modal.game.move(x, y); });
const mUp = (e) => { if (!G.modal) return; const [x, y] = mpos(e); G.modal.game.up && G.modal.game.up(x, y); };
mg.addEventListener('pointerup', mUp); mg.addEventListener('pointercancel', mUp);
mg.addEventListener('contextmenu', (e) => e.preventDefault());
let mgLast = performance.now();
function modalLoop(now) {
  const dt = Math.min(0.05, (now - mgLast) / 1000); mgLast = now;
  if (G.modal && G.modal.game && !G.paused) {
    gx.setTransform(1, 0, 0, 1, 0, 0);
    const bg = gx.createLinearGradient(0, 0, 0, MH); bg.addColorStop(0, '#2d1f3a'); bg.addColorStop(1, '#170f20');
    gx.fillStyle = bg; gx.fillRect(0, 0, MW, MH);
    G.modal.game.draw(gx, dt);
    if (G.modal && G.state === 'play' && !G.me.alive && G.modal.kind !== 'task') closeModal();
  }
  requestAnimationFrame(modalLoop);
}
requestAnimationFrame(modalLoop);
function txt(c, s, x, y, size = 20, col = '#fff4e0', align = 'center') { c.font = `bold ${size}px system-ui,sans-serif`; c.textAlign = align; c.fillStyle = col; c.fillText(s, x, y); }
function btnRect(c, x, y, w, h, label, on = true) { c.fillStyle = on ? '#e8742a' : '#4a3350'; roundRect(c, x, y, w, h, 12); c.fill(); txt(c, label, x + w / 2, y + h / 2 + 7, 18, on ? '#2a160a' : '#b9a'); }
const inR = (x, y, rx, ry, rw, rh) => x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;

function openTask(t) {
  const T = TASKS[t.id];
  let fin = false;
  const done = () => {
    if (fin) return; fin = true; SFX.ok();
    setTimeout(() => {
      if (!G.modal || G.modal.t !== t) return;
      if (t.id === 'colheita' && t.stage === 0) { t.stage = 1; toast('Cesta cheia! Entregue na bancada do Quiosque de Frutas.'); }
      else { t.done = true; if (!G.me.traitor) taskDone(); toast(`✔ ${T.n} concluída!`); }
      closeModal();
    }, 450);
  };
  const factory = { tangerinas: mgTangerinas, vitoria: mgVitoria, lampioes: mgLampioes, temperatura: mgTemperatura, caixas: mgCaixas, regar: mgRegar, corda: mgCorda, colheita: t.stage === 0 ? mgColheita1 : mgColheita2 }[t.id];
  openModal('task', `${T.n}${t.id === 'colheita' ? (t.stage === 0 ? ' — Etapa 1/2' : ' — Etapa 2/2') : ''}`, factory(done), { t });
}
function openFake(t) {
  const T = TASKS[t.id]; let p = 0;
  openModal('fake', `Fingir: ${T.n}`, {
    hint: 'Você está apenas fingindo. Tarefas reais soltam faíscas — quem observar por muito tempo pode desconfiar.',
    draw(c, dt) { p = Math.min(1, p + dt / T.dur); txt(c, 'Fingindo que está ocupada…', MW / 2, 170, 26); c.fillStyle = '#120c18'; roundRect(c, 160, 220, 400, 30, 15); c.fill(); c.fillStyle = '#9d6bd6'; roundRect(c, 160, 220, 400 * p, 30, 15); c.fill(); txt(c, p >= 1 ? 'Pronto. Saia com naturalidade.' : '', MW / 2, 310, 18, '#c9b8a6'); },
  });
}
function openSwitches() {
  openModal('switches', 'Religar Lampiões — Deck de Madeira', {
    hint: 'Clique nos 3 interruptores para religar a energia dos lampiões.',
    draw(c) { for (let i = 0; i < 3; i++) { const x = 150 + i * 210, on = G.sab.switches[i]; c.fillStyle = '#3a2a44'; roundRect(c, x - 60, 120, 120, 220, 16); c.fill(); c.fillStyle = on ? '#5bd47a' : '#ff5d6c'; roundRect(c, x - 34, on ? 140 : 240, 68, 80, 12); c.fill(); txt(c, on ? 'LIGADO' : 'DESLIGADO', x, 380, 16, on ? '#5bd47a' : '#ff9aa8'); } if (!G.sab.lights) txt(c, 'Luz restaurada!', MW / 2, 440, 22, '#5bd47a'); },
    down(x, y) { for (let i = 0; i < 3; i++) { const sx = 150 + i * 210; if (inR(x, y, sx - 60, 120, 120, 220) && !G.sab.switches[i]) { SFX.click(); fixSwitch(i); if (!G.sab.lights) setTimeout(closeModal, 500); } } },
  });
}
function openFan() {
  let hold = 0, holding = false;
  openModal('fan', 'Ventilador da Estufa', {
    hint: 'Segure o botão para girar o ventilador e dissipar a névoa.',
    draw(c, dt) { if (holding) hold += dt; else hold = Math.max(0, hold - dt); if (hold >= 1.2 && G.sab.fog > 0) { fixFog(); setTimeout(closeModal, 400); }
      const a = performance.now() / (holding ? 60 : 400); c.save(); c.translate(MW / 2, 200); for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.fillStyle = '#9ec1ff'; c.beginPath(); c.ellipse(0, -55, 22, 55, 0, 0, 7); c.fill(); } c.restore(); c.save(); c.translate(MW / 2, 200); c.rotate(a); c.restore();
      btnRect(c, MW / 2 - 120, 360, 240, 60, holding ? 'Girando…' : 'SEGURAR'); c.fillStyle = '#5bd47a'; c.fillRect(MW / 2 - 120, 430, 240 * Math.min(1, hold / 1.2), 8); },
    down() { holding = true; }, up() { holding = false; }, key(k, d) { if (k === ' ' || k === 'e') holding = d; },
  });
}
function openValve(st) {
  const which = st === ST.valveA ? 'Fontes Termais' : 'Estufa', other = st === ST.valveA ? 'Estufa' : 'Fontes Termais';
  openModal('valve', `Válvula de Emergência — ${which}`, {
    hint: `Segure a válvula (clique/toque e mantenha, ou segure E). Alguém precisa segurar a da ${other} ao mesmo tempo por 3s.`,
    draw(c) { const h = valveHolders(), mine = st === ST.valveA ? h.A : h.B, oth = st === ST.valveA ? h.B : h.A;
      c.save(); c.translate(MW / 2, 210); c.rotate(G.modal.holding ? performance.now() / 300 : 0); c.strokeStyle = G.modal.holding ? '#5bd47a' : '#ff5d6c'; c.lineWidth = 14; c.beginPath(); c.arc(0, 0, 90, 0, 7); c.stroke(); for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.fillRect(-6, -90, 12, 90); } c.restore();
      txt(c, `Esta válvula: ${mine ? 'SEGURADA ✔' : 'livre'}`, MW / 2, 350, 20, mine ? '#5bd47a' : '#ff9aa8');
      txt(c, `Válvula da ${other}: ${oth ? `segurada por ${oth.name} ✔` : 'livre ✖'}`, MW / 2, 385, 18, oth ? '#5bd47a' : '#ff9aa8');
      c.fillStyle = '#120c18'; roundRect(c, 210, 410, 300, 20, 10); c.fill(); c.fillStyle = '#5bd47a'; roundRect(c, 210, 410, 300 * Math.min(1, G.sab.heat.fix / 3), 20, 10); c.fill();
      txt(c, `⏱ ${fmt(G.sab.heat.t)}s`, MW / 2, 470, 18, '#ffcf70'); },
    down() { G.modal.holding = true; }, up() { if (G.modal) G.modal.holding = false; }, key(k, d) { if ((k === ' ' || k === 'e') && G.modal) G.modal.holding = d; },
  }, { holding: false });
}

// 1) Equilibrar Tangerinas
function mgTangerinas(done) {
  let pos = 0, dir = 1, speed = 0.8, stack = 0, shake = 0; let band = nb();
  function nb() { const w = 0.16; const s = rand(0.08, 0.92 - w); return [s, s + w]; }
  function hit() { if (stack >= 3) return; if (pos >= band[0] && pos <= band[1]) { stack++; SFX.click(); speed += 0.25; band = nb(); if (stack >= 3) done(); } else { stack = 0; shake = 0.4; speed = 0.8; SFX.bad(); } }
  return {
    hint: 'Clique (ou Espaço) quando o indicador passar na faixa verde. Empilhe 3 tangerinas!',
    draw(c, dt) {
      if (stack < 3) { pos += dir * speed * dt; if (pos > 1) { pos = 1; dir = -1; } if (pos < 0) { pos = 0; dir = 1; } }
      shake = Math.max(0, shake - dt); const sx = shake > 0 ? rand(-6, 6) : 0;
      c.save(); c.translate(MW / 2 - 50 + sx, 300); c.scale(2.6, 2.6);
      drawCapy(c, { coat: G.me.coat, pattern: G.me.pattern, acc: -1, scarf: G.me.scarf, walk: 0, face: 1 }, 0, 0, 0, { face: 1 });
      for (let i = 0; i < stack; i++) { c.fillStyle = '#ff8c1a'; c.beginPath(); c.arc(21, -27 - i * 9, 5, 0, 7); c.fill(); c.fillStyle = '#3b9a3b'; c.fillRect(20.5, -33 - i * 9, 1.5, 2.5); }
      c.restore();
      c.fillStyle = '#120c18'; roundRect(c, 60, 400, 600, 34, 17); c.fill();
      c.fillStyle = '#5bd47a'; c.fillRect(60 + band[0] * 600, 400, (band[1] - band[0]) * 600, 34);
      c.fillStyle = '#fff'; c.fillRect(60 + pos * 600 - 4, 392, 8, 50);
      txt(c, `${stack}/3 tangerinas`, MW / 2, 60, 24);
    },
    down: hit, key(k, d) { if (d && (k === ' ' || k === 'e')) hit(); },
  };
}
// 2) Limpar Vitória-Régia
function mgVitoria(done) {
  const items = Array.from({ length: 4 }, (_, i) => ({ x: rand(60, 420), y: rand(80, 420), kind: i % 2, gone: false, a: rand(0, 6) }));
  const pads = Array.from({ length: 6 }, () => ({ x: rand(40, 460), y: rand(60, 440), r: rand(26, 40) }));
  let drag = null, ox = 0, oy = 0;
  return {
    hint: 'Arraste as 4 folhas secas e galhos para o cesto de compostagem.',
    draw(c, dt) {
      c.fillStyle = '#3c8fae'; roundRect(c, 20, 20, 480, 440, 30); c.fill();
      for (const p of pads) { c.fillStyle = '#4f9a48'; c.beginPath(); c.arc(p.x, p.y, p.r, 0.3, Math.PI * 2); c.lineTo(p.x, p.y); c.fill(); }
      c.fillStyle = '#e6d199'; c.fillRect(500, 20, 200, 440);
      c.fillStyle = '#8a5a30'; roundRect(c, 530, 170, 150, 130, 18); c.fill(); c.fillStyle = '#5e3b1d'; c.fillRect(530, 170, 150, 18); txt(c, 'CESTO', 605, 250, 18, '#ffe9c2');
      for (const it of items) { if (it.gone) continue; if (it !== drag) { it.a += dt; it.x += Math.cos(it.a) * 0.15; }
        c.save(); c.translate(it.x, it.y); c.rotate(it.a * 0.2);
        if (it.kind === 0) { c.fillStyle = '#9b6a2f'; c.beginPath(); c.ellipse(0, 0, 22, 11, 0.4, 0, 7); c.fill(); c.strokeStyle = '#5e3b1d'; c.lineWidth = 2; c.beginPath(); c.moveTo(-18, 6); c.lineTo(18, -6); c.stroke(); }
        else { c.strokeStyle = '#6b4a2a'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-24, 4); c.lineTo(22, -4); c.moveTo(4, 0); c.lineTo(14, -14); c.stroke(); }
        c.restore(); }
      txt(c, `${items.filter((i) => i.gone).length}/4`, 605, 360, 22);
    },
    down(x, y) { for (const it of items) if (!it.gone && Math.hypot(x - it.x, y - it.y) < 30) { drag = it; ox = it.x - x; oy = it.y - y; break; } },
    move(x, y) { if (drag) { drag.x = x + ox; drag.y = y + oy; } },
    up() { if (drag && inR(drag.x, drag.y, 520, 150, 170, 170)) { drag.gone = true; SFX.click(); if (items.every((i) => i.gone)) done(); } drag = null; },
  };
}
// 3) Acender Lampiões
function mgLampioes(done) {
  const posts = [0, 1, 2].map((i) => ({ x: 150 + i * 210, k: randi(1, 7), lit: false }));
  return {
    hint: 'Gire cada válvula de óleo (clique) até a marca ficar no topo verde; depois toque em ACENDER.',
    draw(c) {
      for (const p of posts) {
        c.fillStyle = '#5e3b1d'; c.fillRect(p.x - 5, 60, 10, 150);
        c.fillStyle = p.lit ? '#ffd27a' : '#3a2a44'; roundRect(c, p.x - 26, 40, 52, 56, 10); c.fill();
        if (p.lit) { c.fillStyle = '#ff8c1a'; c.beginPath(); c.ellipse(p.x, 70, 8, 16 + Math.sin(performance.now() / 90) * 2, 0, 0, 7); c.fill(); }
        c.fillStyle = '#2a1d33'; c.beginPath(); c.arc(p.x, 290, 52, 0, 7); c.fill(); c.strokeStyle = '#5bd47a'; c.lineWidth = 6; c.beginPath(); c.arc(p.x, 290, 52, -Math.PI / 2 - 0.25, -Math.PI / 2 + 0.25); c.stroke();
        c.save(); c.translate(p.x, 290); c.rotate((p.k * Math.PI) / 4); c.fillStyle = p.k === 0 ? '#5bd47a' : '#ffcf70'; c.fillRect(-5, -46, 10, 40); c.beginPath(); c.arc(0, 0, 12, 0, 7); c.fill(); c.restore();
        btnRect(c, p.x - 60, 370, 120, 46, p.lit ? 'ACESO' : 'ACENDER', p.k === 0 && !p.lit);
      }
    },
    down(x, y) { for (const p of posts) { if (Math.hypot(x - p.x, y - 290) < 56 && !p.lit) { p.k = (p.k + 1) % 8; SFX.click(); } if (inR(x, y, p.x - 60, 370, 120, 46) && p.k === 0 && !p.lit) { p.lit = true; SFX.ok(); if (posts.every((q) => q.lit)) done(); } } },
  };
}
// 4) Temperatura Termal
function mgTemperatura(done) {
  const sl = [{ x: 110, v: 0.6, n: 'Água fria', col: '#4cc9f0' }, { x: 610, v: 0.2, n: 'Vapor', col: '#ff8c69' }];
  let tm = rand(0, 10), ok = 0, drag = -1, T = 50, finished = false;
  const Y0 = 90, Y1 = 410;
  return {
    hint: 'Ajuste os controles de água fria e vapor para manter o termômetro na faixa verde por 2 segundos.',
    draw(c, dt) {
      tm += dt;
      const drift = 9 * Math.sin(tm * 0.8) + 5 * Math.sin(tm * 2.1 + 1);
      const target = 25 + sl[1].v * 75 - sl[0].v * 45 + drift;
      T += (target - T) * Math.min(1, dt * 3);
      const inBand = T >= 55 && T <= 67;
      if (!finished) { ok = inBand ? ok + dt : 0; if (ok >= 2) { finished = true; done(); } }
      for (const s of sl) { c.fillStyle = '#120c18'; roundRect(c, s.x - 14, Y0, 28, Y1 - Y0, 14); c.fill(); const y = Y1 - s.v * (Y1 - Y0); c.fillStyle = s.col; c.beginPath(); c.arc(s.x, y, 24, 0, 7); c.fill(); txt(c, s.n, s.x, 450, 16); }
      const tx = 360; c.fillStyle = '#120c18'; roundRect(c, tx - 26, 60, 52, 330, 26); c.fill();
      const yb1 = 380 - (67 / 100) * 310, yb0 = 380 - (55 / 100) * 310; c.fillStyle = 'rgba(91,212,122,.35)'; c.fillRect(tx - 60, yb1, 120, yb0 - yb1);
      const ty = 380 - (clamp(T, 0, 100) / 100) * 310; c.fillStyle = inBand ? '#5bd47a' : '#ff5d6c'; c.fillRect(tx - 12, ty, 24, 380 - ty); c.beginPath(); c.arc(tx, 400, 30, 0, 7); c.fill();
      txt(c, `${Math.round(T)}°`, tx + 110, ty + 8, 26, inBand ? '#5bd47a' : '#ffcf70');
      c.fillStyle = '#5bd47a'; c.fillRect(tx - 100, 450, 200 * Math.min(1, ok / 2), 10);
    },
    down(x, y) { sl.forEach((s, i) => { if (Math.abs(x - s.x) < 50 && y > Y0 - 30 && y < Y1 + 30) drag = i; }); this.move(x, y); },
    move(x, y) { if (drag >= 0) sl[drag].v = clamp((Y1 - y) / (Y1 - Y0), 0, 1); },
    up() { drag = -1; },
  };
}
// 5) Organizar Caixas
function mgCaixas(done) {
  const C = 100, OX = 50, OY = 80;
  const pieces = [{ w: 2, h: 2, col: '#c98b4a', tx: 430, ty: 70 }, { w: 2, h: 1, col: '#7fb069', tx: 430, ty: 210 }, { w: 1, h: 2, col: '#4cc9f0', tx: 600, ty: 70 }, { w: 1, h: 1, col: '#f4a261', tx: 600, ty: 210 }].map((p) => ({ ...p, at: null }));
  let sel = null, fin = false;
  const occ = () => { const g = Array(9).fill(null); for (const p of pieces) if (p.at) for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) g[(p.at[1] + y) * 3 + p.at[0] + x] = p; return g; };
  const crate = (c, x, y, w, h, col, hl) => { c.fillStyle = col; roundRect(c, x + 3, y + 3, w - 6, h - 6, 8); c.fill(); c.strokeStyle = hl ? '#fff' : 'rgba(0,0,0,.4)'; c.lineWidth = hl ? 4 : 2; c.stroke(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.moveTo(x + 8, y + 8); c.lineTo(x + w - 8, y + h - 8); c.moveTo(x + w - 8, y + 8); c.lineTo(x + 8, y + h - 8); c.stroke(); };
  return {
    hint: 'Clique numa caixa e depois na célula da grade 3x3 para encaixá-la. Botão direito/tecla R (ou GIRAR) gira a caixa. Clique numa caixa encaixada para devolvê-la.',
    draw(c) {
      c.fillStyle = '#5e3b1d'; c.fillRect(OX - 8, OY - 8, C * 3 + 16, C * 3 + 16);
      for (let i = 0; i < 9; i++) { c.fillStyle = '#9c6b3f'; c.fillRect(OX + (i % 3) * C + 2, OY + ((i / 3) | 0) * C + 2, C - 4, C - 4); }
      for (const p of pieces) if (p.at) crate(c, OX + p.at[0] * C, OY + p.at[1] * C, p.w * C, p.h * C, p.col, false);
      for (const p of pieces) if (!p.at) crate(c, p.tx, p.ty, p.w * 60, p.h * 60, p.col, p === sel);
      btnRect(c, 470, 400, 160, 50, 'GIRAR ⟳', !!sel);
    },
    down(x, y) {
      if (fin) return;
      if (inR(x, y, 470, 400, 160, 50) && sel) { [sel.w, sel.h] = [sel.h, sel.w]; SFX.click(); return; }
      for (const p of pieces) if (!p.at && inR(x, y, p.tx, p.ty, p.w * 60, p.h * 60)) { sel = p; SFX.click(); return; }
      if (inR(x, y, OX, OY, C * 3, C * 3)) {
        const cx = ((x - OX) / C) | 0, cy = ((y - OY) / C) | 0, g = occ();
        const hitP = g[cy * 3 + cx];
        if (hitP) { hitP.at = null; sel = hitP; SFX.click(); return; }
        if (sel) {
          if (cx + sel.w > 3 || cy + sel.h > 3) { SFX.bad(); return; }
          for (let yy = 0; yy < sel.h; yy++) for (let xx = 0; xx < sel.w; xx++) if (g[(cy + yy) * 3 + cx + xx]) { SFX.bad(); return; }
          sel.at = [cx, cy]; sel = null; SFX.click();
          if (occ().every(Boolean)) { fin = true; done(); }
        }
      }
    },
    key(k, d) { if (d && k === 'r' && sel) [sel.w, sel.h] = [sel.h, sel.w]; },
  };
}
// 6) Regar Brotos de Bambu
function mgRegar(done) {
  const pots = [0, 1, 2, 3].map((i) => ({ x: 120 + i * 160, lv: 0, rate: [0.42, 0.55, 0.48, 0.62][i], ok: false, splash: 0 }));
  let hold = -1, fin = false;
  const LO = 0.72, HI = 0.92;
  return {
    hint: 'Segure sobre cada vaso para regar. Solte quando a água estiver na faixa verde — se transbordar, recomeça!',
    draw(c, dt) {
      for (const [i, p] of pots.entries()) {
        if (hold === i && !p.ok) { p.lv += p.rate * dt; if (p.lv > 1) { p.lv = 0; p.splash = 0.6; SFX.bad(); hold = -1; } }
        p.splash = Math.max(0, p.splash - dt);
        c.fillStyle = '#120c18'; roundRect(c, p.x - 18, 70, 36, 200, 10); c.fill();
        c.fillStyle = 'rgba(91,212,122,.35)'; c.fillRect(p.x - 26, 270 - HI * 200, 52, (HI - LO) * 200);
        c.fillStyle = p.ok ? '#5bd47a' : '#4cc9f0'; c.fillRect(p.x - 14, 270 - p.lv * 200, 28, p.lv * 200);
        c.fillStyle = '#b5653a'; c.beginPath(); c.moveTo(p.x - 50, 320); c.lineTo(p.x + 50, 320); c.lineTo(p.x + 38, 420); c.lineTo(p.x - 38, 420); c.closePath(); c.fill();
        c.strokeStyle = '#5bb04a'; c.lineWidth = 6; c.beginPath(); c.moveTo(p.x, 320); c.lineTo(p.x, 320 - 20 - p.lv * 30 - (p.ok ? 20 : 0)); c.stroke();
        if (hold === i) { c.fillStyle = '#9ec1ff'; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(p.x + rand(-10, 10), rand(280, 320), 3, 0, 7); c.fill(); } }
        if (p.splash > 0) txt(c, 'Transbordou!', p.x, 460, 15, '#ff9aa8');
        if (p.ok) txt(c, '✔', p.x, 460, 22, '#5bd47a');
      }
    },
    down(x, y) { pots.forEach((p, i) => { if (Math.abs(x - p.x) < 70 && y > 50 && y < 440 && !p.ok) hold = i; }); },
    up() { if (hold >= 0) { const p = pots[hold]; if (p.lv >= LO && p.lv <= HI) { p.ok = true; SFX.click(); if (!fin && pots.every((q) => q.ok)) { fin = true; done(); } } } hold = -1; },
  };
}
// 7) Corda da Ponte
function mgCorda(done) {
  const cols = ['#e63946', '#ffd60a', '#4cc9f0', '#a3e635'];
  const right = shuffle([0, 1, 2, 3]);
  const conn = [false, false, false, false];
  let drag = null, mx = 0, my = 0;
  const ly = (i) => 100 + i * 95;
  return {
    hint: 'Arraste cada nó da esquerda até o nó da mesma cor à direita para consertar a corda da ponte.',
    draw(c) {
      c.fillStyle = '#c8a95a'; c.fillRect(150, 60, 420, 360); c.strokeStyle = '#8c7232'; c.lineWidth = 3; for (let x = 150; x < 570; x += 16) { c.beginPath(); c.moveTo(x, 60); c.lineTo(x, 420); c.stroke(); }
      for (let i = 0; i < 4; i++) {
        if (conn[i]) { const j = right.indexOf(i); c.strokeStyle = cols[i]; c.lineWidth = 10; c.beginPath(); c.moveTo(100, ly(i)); c.bezierCurveTo(300, ly(i), 420, ly(j), 620, ly(j)); c.stroke(); }
        c.fillStyle = cols[i]; c.beginPath(); c.arc(100, ly(i), 22, 0, 7); c.fill(); c.strokeStyle = '#1a1020'; c.lineWidth = 3; c.stroke();
        c.fillStyle = cols[right[i]]; c.beginPath(); c.arc(620, ly(i), 22, 0, 7); c.fill(); c.stroke();
      }
      if (drag !== null) { c.strokeStyle = cols[drag]; c.lineWidth = 10; c.beginPath(); c.moveTo(100, ly(drag)); c.lineTo(mx, my); c.stroke(); }
    },
    down(x, y) { for (let i = 0; i < 4; i++) if (!conn[i] && Math.hypot(x - 100, y - ly(i)) < 34) { drag = i; mx = x; my = y; } },
    move(x, y) { mx = x; my = y; },
    up(x, y) { if (drag === null) return; for (let j = 0; j < 4; j++) if (Math.hypot(x - 620, y - ly(j)) < 40) { if (right[j] === drag) { conn[drag] = true; SFX.click(); if (conn.every(Boolean)) done(); } else SFX.bad(); } drag = null; },
  };
}
// 8) Colheita e Entrega
function mgColheita1(done) {
  let fruits = [], got = 0, fin = false;
  const reset = () => { const ripe = new Set(shuffle([...Array(9).keys()]).slice(0, 3)); fruits = [...Array(9).keys()].map((i) => ({ x: 170 + (i % 3) * 120 + rand(-15, 15), y: 110 + ((i / 3) | 0) * 110 + rand(-10, 10), ripe: ripe.has(i), taken: false })); got = 0; };
  reset();
  return {
    hint: 'Colha as 3 frutas maduras (laranja). Cuidado: colher uma verde derruba a cesta!',
    draw(c) {
      c.fillStyle = '#2f5a2b'; c.beginPath(); c.ellipse(290, 230, 230, 190, 0, 0, 7); c.fill();
      for (const f of fruits) if (!f.taken) { c.fillStyle = f.ripe ? '#ff8c1a' : '#8bc34a'; c.beginPath(); c.arc(f.x, f.y, 22, 0, 7); c.fill(); c.fillStyle = '#3b6b2f'; c.fillRect(f.x - 2, f.y - 28, 4, 9); }
      c.fillStyle = '#8a5a30'; roundRect(c, 560, 300, 130, 100, 14); c.fill(); txt(c, 'Cesta', 625, 290, 16);
      for (let i = 0; i < got; i++) { c.fillStyle = '#ff8c1a'; c.beginPath(); c.arc(595 + i * 30, 330, 14, 0, 7); c.fill(); }
      txt(c, `${got}/3`, 625, 440, 22);
    },
    down(x, y) { if (fin) return; for (const f of fruits) if (!f.taken && Math.hypot(x - f.x, y - f.y) < 26) { if (f.ripe) { f.taken = true; got++; SFX.click(); if (got >= 3) { fin = true; done(); } } else { SFX.bad(); reset(); } return; } },
  };
}
function mgColheita2(done) {
  let bx = 120, by = 300, drag = false, ox = 0, oy = 0, fin = false;
  return {
    hint: 'Arraste a cesta de frutas até a bancada do Quiosque.',
    draw(c) {
      c.fillStyle = '#8a5a30'; c.fillRect(440, 160, 260, 60); c.fillStyle = '#5e3b1d'; c.fillRect(440, 220, 260, 200); txt(c, 'BANCADA', 570, 200, 18, '#ffe9c2');
      c.fillStyle = '#a0703c'; roundRect(c, bx - 60, by - 40, 120, 80, 14); c.fill(); for (let i = 0; i < 3; i++) { c.fillStyle = '#ff8c1a'; c.beginPath(); c.arc(bx - 30 + i * 30, by - 40, 14, 0, 7); c.fill(); }
    },
    down(x, y) { if (inR(x, y, bx - 60, by - 55, 120, 95)) { drag = true; ox = bx - x; oy = by - y; } },
    move(x, y) { if (drag) { bx = x + ox; by = y + oy; } },
    up() { drag = false; if (!fin && inR(bx, by, 440, 130, 260, 110)) { fin = true; by = 150; done(); } },
  };
}

