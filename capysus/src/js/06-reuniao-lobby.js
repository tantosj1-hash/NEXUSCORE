// ---------- Reunião na Pedra Central ----------
const MEET_T = { short: [10, 25], normal: [15, 35], long: [30, 45] };
let M = null; // estado da reunião
function miniPortrait(p, w = 128, h = 104) {
  const c = el('canvas', { width: w, height: h }); const x = c.getContext('2d');
  x.fillStyle = '#4a3656'; x.fillRect(0, 0, w, h); x.save(); x.scale(w / 128, h / 104);
  x.save(); if (!p.alive) x.globalAlpha = 0.55; x.translate(54, 64); x.scale(1.55, 1.55); drawCapy(x, p, 0, 0, 0, { face: 1, ghost: !p.alive, sleep: !p.alive }); x.restore();
  drawBadge(x, p, 112, 16, 1.2); x.restore(); return c;
}
function chat(p, text) {
  const log = $('#chatLog');
  const line = el('div', { class: p ? 'msg' : 'msg sys' });
  if (p) { const b = el('b', { text: `${p.name} #${p.num}:` }); b.style.color = SCARVES[p.scarf] === '#111111' ? '#aaa' : SCARVES[p.scarf]; line.append(b, text); }
  else line.textContent = text;
  log.append(line); log.scrollTop = log.scrollHeight;
}
function openMeeting(info) {
  const [disc, vote] = MEET_T[G.cfg.meet] || MEET_T.normal;
  M = { info, phase: 'disc', t: disc, voteT: vote, votes: {}, myVote: undefined, timers: [], botVoteAt: {} };
  $('#chatLog').replaceChildren();
  const caller = G.players[info.caller];
  $('#meetTitle').textContent = info.body !== null ? `🔔 ${caller.name} encontrou ${G.players[info.body].name} desacordada!` : `🔔 ${caller.name} tocou o sino de bambu!`;
  chat(null, info.body !== null ? `Corpo encontrado em: ${info.zone}. ${G.players[info.body].name} agora é um Espírito da Lagoa.` : 'Reunião de emergência na Pedra Central.');
  if (!G.me.alive) chat(null, 'Você é um espírito: pode ler, mas não falar nem votar.');
  $('#meeting').classList.remove('hidden');
  $('#chatIn').disabled = !G.me.alive; $('#btnSkip').disabled = true;
  renderVotes();
  scheduleBotTalk(info);
}
function botLines(p, info) {
  const lines = [], mem = p.mem, P = (id) => G.players[id];
  if (!p.alive) return lines;
  const reporter = info.caller === p.id;
  if (!p.traitor) {
    if (reporter && info.body !== null) lines.push(`Achei ${P(info.body).name} em ${info.zone}!`);
    if (mem.sawKill && P(mem.sawKill.k).alive) lines.push(pick([`EU VI! ${tag(P(mem.sawKill.k))} enevoou ${P(mem.sawKill.v).name}!`, `Foi ${tag(P(mem.sawKill.k))}! Vi a névoa saindo dela.`]));
    for (const id in mem.sawTunnel) if (P(id).alive) lines.push(`Vi ${tag(P(id))} entrando num túnel de raízes. Só Traidora faz isso!`);
    if (reporter && info.nearBody.length) lines.push(`${info.nearBody.map((id) => tag(P(id))).join(' e ')} estava perto do corpo…`);
    const myZone = p.mem.lastTask || zoneAt(p.x, p.y); lines.push(pick([`Eu estava em ${myZone}.`, `Tava fazendo tarefa em ${myZone}.`, `Eu tava em ${myZone}, não vi nada.`]));
    const al = Object.keys(mem.alibi).filter((id) => P(id).alive && id != p.id);
    if (al.length && Math.random() < 0.6) { const id = pick(al); lines.push(`${tag(P(id))} é confiável: vi as faíscas da tarefa em ${mem.alibi[id]}.`); }
    const top = topSus(p);
    if (top && !mem.sawKill && mem.sus[top.id] >= 25) lines.push(pick([`Desconfio de ${tag(top)}.`, `${tag(top)} está estranha…`, `Eu votaria em ${tag(top)}.`]));
  } else {
    if (reporter && info.body !== null) lines.push(`Achei ${P(info.body).name} em ${info.zone}! Que horror.`);
    lines.push(pick([`Eu estava em ${p.mem.lastTask}.`, `Tava fazendo tarefa em ${p.mem.lastTask}.`]));
    const accusers = G.players.filter((q) => q.alive && !q.traitor && q.mem && (q.mem.sawKill && q.mem.sawKill.k === p.id || q.mem.sawTunnel[p.id]));
    const scape = accusers[0] || pick(alivePacific().filter((q) => q.id !== p.id)) || null;
    p.scapegoat = scape ? scape.id : null;
    if (accusers.length) lines.push(`Mentira! ${tag(accusers[0])} está tentando me incriminar.`);
    else if (scape && Math.random() < 0.6) lines.push(pick([`Achei ${tag(scape)} meio suspeita…`, `Vi ${tag(scape)} sozinha perto de ${pick(ZONES).n}.`]));
  }
  return lines.slice(0, 3);
}
function topSus(p) { let best = null, bv = -Infinity; for (const q of G.players) { if (q === p || !q.alive) continue; const v = p.mem.sus[q.id]; if (v > bv) { bv = v; best = q; } } return best; }
function scheduleBotTalk(info) {
  const bots = shuffle(G.players.filter((p) => !p.human && p.alive));
  const caller = G.players[info.caller];
  if (!caller.human) { bots.splice(bots.indexOf(caller), 1); bots.unshift(caller); }
  let delay = 600;
  const [disc] = MEET_T[G.cfg.meet] || MEET_T.normal;
  for (const p of bots) {
    const lines = botLines(p, info);
    // acusações públicas influenciam as outras capivaras
    for (const l of lines) {
      const tm = setTimeout(() => { if (!M) return; chat(p, l); hearClaim(p, l); }, delay);
      M.timers.push(tm); delay += rand(700, 1600) * Math.min(1, (disc + 10) / 30);
    }
  }
}
function mentions(text) {
  const out = new Set(); const low = text.toLowerCase();
  for (const q of G.players) {
    if (new RegExp(`#\\s?${q.num}(?!\\d)`).test(low)) out.add(q.id);
    if (low.includes(q.name.toLowerCase())) out.add(q.id);
    if (low.includes(`lenço ${SCARF_NAMES[q.scarf]}`)) out.add(q.id);
  }
  return [...out];
}
function hearClaim(speaker, text) {
  const ids = mentions(text).filter((id) => id !== speaker.id);
  const low = text.toLowerCase();
  const strong = /(eu vi|vi .*enevo|foi .*!|túnel|tunel|vi a névoa)/.test(low);
  const trust = /(confiável|confiavel|inocente|faíscas|faiscas)/.test(low);
  const deny = /(mentira|incriminar)/.test(low);
  for (const b of G.players) {
    if (b.human || !b.alive || b === speaker || b.traitor) continue;
    const cred = clamp(1 - (b.mem.sus[speaker.id] || 0) / 120, 0.2, 1);
    for (const id of ids) {
      if (id === b.id) { b.mem.sus[speaker.id] += 35; continue; } // me acusou? desconfio de quem acusou
      if (trust) b.mem.sus[id] -= 15 * cred;
      else if (deny) b.mem.sus[id] += 6 * cred;
      else b.mem.sus[id] += (strong ? 50 : 14) * cred;
      // menção à zona do corpo sem ter visto: bot cético
    }
  }
}
function sendChat(e) {
  e.preventDefault();
  if (!M || !G.me.alive) return;
  const v = cleanText($('#chatIn').value, 80); $('#chatIn').value = '';
  if (!v) return;
  const now = performance.now(); if (M.lastSend && now - M.lastSend < 800) return; // limite de envio
  M.lastSend = now;
  chat(G.me, v); hearClaim(G.me, v);
  // reação de uma Traidora acusada
  const ids = mentions(v);
  for (const id of ids) { const q = G.players[id]; if (q && !q.human && q.alive && q.traitor && Math.random() < 0.8) M.timers.push(setTimeout(() => M && chat(q, pick([`Eu?! ${G.me.name} está desviando a atenção!`, `Não fui eu! Eu estava em ${q.mem.lastTask}.`])), rand(900, 1800))); }
  for (const id of ids) { const q = G.players[id]; if (q && !q.human && q.alive && !q.traitor && Math.random() < 0.7) M.timers.push(setTimeout(() => M && chat(q, pick([`Não fui eu! Eu estava em ${q.mem.lastTask}.`, `Pode conferir, eu estava fazendo tarefa em ${q.mem.lastTask}.`])), rand(900, 1800))); }
}
$('#chatForm').addEventListener('submit', sendChat);
function renderVotes() {
  const grid = $('#voteGrid'); grid.replaceChildren();
  for (const p of G.players) {
    const ls = p === G.me ? 'Você' : !p.alive ? 'Espírito da Lagoa' : G.seenByMe[p.id] ? `Vista por último: ${G.seenByMe[p.id].zone} (há ${Math.round(G.time - G.seenByMe[p.id].t)}s)` : 'Não vista por você';
    const showRed = (G.me.traitor && p.traitor) || (G.reveal && p.traitor);
    const card = el('button', { type: 'button', class: `vc${!p.alive ? ' dead' : ''}${M.myVote === p.id ? ' sel' : ''}` },
      miniPortrait(p),
      el('div', null, el('div', { class: 'nm', text: `${p.name}${p.human ? ' (você)' : ''}`, style: showRed ? 'color:#ff6b7a' : '' }),
        el('div', { class: 'ls', text: `#${p.num} · ${SHAPES[p.shape]} · lenço ${SCARF_NAMES[p.scarf]}` }),
        el('div', { class: 'ls', text: `${COATS[p.coat].n} · ${PATTERNS[p.pattern]} · ${ACCS[p.acc]}` }),
        el('div', { class: 'ls', text: ls })));
    if (M.votes[p.id] !== undefined && M.phase === 'vote') card.append(el('span', { class: 'voted', text: 'votou' }));
    if (M.phase === 'result') { const vs = el('div', { class: 'votes' }); for (const vid in M.votes) if (M.votes[vid] === p.id) { const i = el('i'); i.style.background = SCARVES[G.players[vid].scarf]; i.title = G.players[vid].name; vs.append(i); } card.querySelector('div').append(vs); }
    const locked = !p.alive || M.phase !== 'vote' || !G.me.alive || M.myVote !== undefined;
    card.setAttribute('aria-disabled', String(locked)); if (locked && p.alive) card.classList.add('locked');
    card.addEventListener('click', () => castMyVote(p.id));
    grid.append(card);
  }
}
function castMyVote(id) { if (!M || M.phase !== 'vote' || M.myVote !== undefined || !G.me.alive || (id !== null && !G.players[id].alive)) return; M.myVote = id; M.votes[G.me.id] = id; SFX.click(); $('#btnSkip').disabled = true; renderVotes(); maybeEndVote(); }
$('#btnSkip').addEventListener('click', () => castMyVote(null));
function botVote(p) {
  if (p.traitor) {
    const partner = (id) => id !== null && G.players[id].traitor;
    // segue a maioria se ela mira uma Pacífica; senão bode expiatório
    const tally = {}; for (const v of Object.values(M.votes)) if (v !== null) tally[v] = (tally[v] || 0) + 1;
    let lead = null, lv = 0; for (const k in tally) if (tally[k] > lv) { lv = tally[k]; lead = +k; }
    if (lead !== null && !partner(lead) && lead !== p.id) return lead;
    if (p.scapegoat !== null && p.scapegoat !== undefined && G.players[p.scapegoat].alive && Math.random() < 0.6) return p.scapegoat;
    return null;
  }
  const top = topSus(p);
  if (top && p.mem.sus[top.id] >= 30) return top.id;
  return null;
}
function meetingTick(dt) {
  if (!M) return;
  M.t -= dt;
  if (M.phase === 'disc') {
    $('#meetPhase').textContent = 'Discussão'; $('#meetInfo').textContent = 'Converse antes da votação. Dica: cite #número ou nome.';
    if (M.t <= 0) { M.phase = 'vote'; M.t = M.voteT; $('#btnSkip').disabled = !G.me.alive; for (const p of alivePlayers()) if (!p.human) M.botVoteAt[p.id] = rand(2, Math.max(3, M.voteT * 0.75)); renderVotes(); chat(null, 'Votação aberta!'); }
  } else if (M.phase === 'vote') {
    $('#meetPhase').textContent = 'Votação'; $('#meetInfo').textContent = G.me.alive ? (M.myVote === undefined ? 'Clique numa capivara para votar, ou pule.' : 'Voto registrado.') : 'Espíritos não votam.';
    const el0 = M.voteT - M.t;
    let changed = false;
    for (const id in M.botVoteAt) if (M.votes[id] === undefined && el0 >= M.botVoteAt[id]) { M.votes[id] = botVote(G.players[id]); changed = true; }
    if (changed) renderVotes();
    if (M.t <= 0 || maybeEndVote(true)) finishVote();
  }
  $('#meetTimer').textContent = M.phase === 'result' ? '' : `${fmt(M.t)}s`;
}
function maybeEndVote(check) { if (!M || M.phase !== 'vote') return false; const all = alivePlayers().every((p) => M.votes[p.id] !== undefined); if (all && !check) { M.t = Math.min(M.t, 1.2); } return all && M.t <= 1.2; }
function finishVote() {
  M.phase = 'result';
  for (const p of alivePlayers()) if (M.votes[p.id] === undefined) M.votes[p.id] = null;
  const tally = {}; let skip = 0;
  for (const v of Object.values(M.votes)) { if (v === null) skip++; else tally[v] = (tally[v] || 0) + 1; }
  let top = null, tv = 0, tie = false;
  for (const k in tally) { if (tally[k] > tv) { tv = tally[k]; top = +k; tie = false; } else if (tally[k] === tv) tie = true; }
  const ejected = (top !== null && !tie && tv > skip) ? G.players[top] : null;
  renderVotes();
  chat(null, ejected ? `${ejected.name} recebeu ${tv} voto(s).` : (tie ? 'Empate! Ninguém foi levado.' : 'A maioria pulou. Ninguém foi levado.'));
  setTimeout(() => showEject(ejected), 2200);
}
function showEject(p) {
  for (const t of M.timers) clearTimeout(t);
  M = null; $('#meeting').classList.add('hidden');
  G.state = 'eject';
  const body = $('#ejectBody'); body.replaceChildren();
  if (p) {
    p.alive = false; p.ejected = true;
    const left = aliveTraitors().length;
    body.append(miniPortrait(p, 256, 208), el('h2', { text: `${p.name} foi levada às Fontes da Purificação…` }),
      el('p', { text: p.traitor ? `${p.name} ERA uma Capi da Névoa. A seiva escura se desfaz no vapor.` : `${p.name} NÃO era uma Capi da Névoa. O bando errou…` }),
      el('p', { class: 'sub', text: `${left} Capi${left === 1 ? '' : 's'} da Névoa ainda no Refúgio.` }));
  } else body.append(el('h2', { text: 'Ninguém foi levado.' }), el('p', { class: 'sub', text: 'A desconfiança paira sobre a lagoa…' }));
  $('#eject').classList.remove('hidden');
  setTimeout(() => {
    $('#eject').classList.add('hidden');
    if (checkWin()) return;
    G.state = 'play';
    spawnAround();
    for (const q of G.players) { q.killCd = Math.max(q.killCd, 12); if (q.mem) { for (const k in q.mem.sus) q.mem.sus[k] *= 0.6; q.mem.sawKill = null; q.mem.nearBody = []; } }
    G.sab.cd = Math.max(G.sab.cd, 12); G.bellCd = 15;
    G.sab.fog = 0; if (G.sab.vines.t > 0) { G.sab.vines = { ids: [], t: 0 }; refreshDynamic(); }
  }, 3600);
}

// ---------- Vitória / derrota ----------
function checkWin() {
  if (G.state === 'end' || G.state === 'menu') return true;
  const t = aliveTraitors().length, pc = alivePacific().length;
  if (t === 0) { endGame('pacific', 'eject'); return true; }
  if (t >= pc) { endGame('traitors', 'parity'); return true; }
  return false;
}
function endGame(winner, why) {
  if (G.state === 'end') return;
  if (M) { for (const tm of M.timers) clearTimeout(tm); M = null; }
  G.state = 'end'; closeModal(); closeSab(); toggleMap(false);
  ['#meeting', '#eject', '#pause'].forEach((s) => $(s).classList.add('hidden'));
  const iWon = (winner === 'traitors') === G.me.traitor;
  (iWon ? SFX.win : SFX.lose)();
  const MSG = {
    tasks: 'As Fontes Termais voltaram a brilhar com calor suave. O Refúgio da Lagoa está preservado!',
    eject: 'Todas as Capis da Névoa foram levadas às Fontes da Purificação. A seiva escura se dissipou.',
    parity: 'A desconfiança venceu. A névoa fria toma conta da lagoa e o bando se dispersa…',
    heat: 'As Fontes Termais transbordaram em vapor escaldante. O vale voltou a ser hostil.',
  };
  const b = $('#endBody'); b.replaceChildren(
    el('h1', { text: iWon ? 'Vitória!' : 'Derrota…' }),
    el('h2', { text: winner === 'pacific' ? '🌿 As Capivaras Pacíficas venceram' : '🌫️ As Capis da Névoa venceram' }),
    el('p', { text: MSG[why] }),
    el('div', { class: 'endRoles' }, ...G.players.map((p) => el('span', { class: p.traitor ? 't' : '', text: `${p.traitor ? '🌫️' : '🌿'} ${p.name} #${p.num}${p.human ? ' (você)' : ''}` }))),
    el('p', { class: 'sub', text: `Tarefas: ${G.doneTasks}/${G.totalTasks} · Tempo: ${Math.floor(G.time / 60)}min ${Math.floor(G.time % 60)}s` }),
  );
  $('#hud').classList.add('hidden'); $('#end').classList.remove('hidden');
}
$('#btnAgain').addEventListener('click', () => { $('#end').classList.add('hidden'); showMenu(); });
$('#btnQuit').addEventListener('click', () => { setPause(false); G.state = 'menu'; closeModal(); $('#hud').classList.add('hidden'); showMenu(); });

// ---------- Lobby / configurações ----------
const STORE_KEY = 'capysus.beta.v1';
const S = { name: '', coat: 0, pattern: 0, acc: 0, players: 8, role: 'random', meet: 'normal', reveal: false, audio: true };
function loadSettings() {
  try {
    const raw = localStorage.getItem(STORE_KEY); if (!raw || raw.length > 2000) return;
    const d = JSON.parse(raw); if (!d || typeof d !== 'object') return;
    // validação estrita (lista branca) — nunca confiar no que está salvo
    if (typeof d.name === 'string') S.name = cleanText(d.name, 12);
    if (Number.isInteger(d.coat) && d.coat >= 0 && d.coat < COATS.length) S.coat = d.coat;
    if (Number.isInteger(d.pattern) && d.pattern >= 0 && d.pattern < PATTERNS.length) S.pattern = d.pattern;
    if (Number.isInteger(d.acc) && d.acc >= 0 && d.acc < ACCS.length) S.acc = d.acc;
    if (Number.isInteger(d.players) && d.players >= 6 && d.players <= 12) S.players = d.players;
    if (['random', 'pacific', 'traitor'].includes(d.role)) S.role = d.role;
    if (['short', 'normal', 'long'].includes(d.meet)) S.meet = d.meet;
    S.reveal = d.reveal === true; S.audio = d.audio !== false;
  } catch (_) { /* armazenamento indisponível ou corrompido: usa padrões */ }
}
function saveSettings() { try { S.audio = G.audioOn; localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (_) { } }
const preview = $('#preview'), pctx = preview.getContext('2d');
function drawPreview() {
  pctx.setTransform(1, 0, 0, 1, 0, 0); pctx.clearRect(0, 0, 440, 340);
  const p = { coat: S.coat, pattern: S.pattern, acc: S.acc, scarf: 0, num: 1, shape: 0, walk: performance.now() / 120, face: 1 };
  pctx.setTransform(3.4, 0, 0, 3.4, 220 - 6 * 3.4, 200);
  drawCapy(pctx, p, 0, 0, 0, { face: 1, moving: true });
  $('#idLine').textContent = `${COATS[S.coat].n} · ${PATTERNS[S.pattern]} · ${ACCS[S.acc]}`;
}
function buildMenu() {
  const sw = $('#coatSw'); sw.replaceChildren();
  COATS.forEach((c, i) => { const b = el('button', { type: 'button', class: `sw${S.coat === i ? ' sel' : ''}`, title: c.n, 'aria-label': c.n }); b.style.background = c.c; b.addEventListener('click', () => { S.coat = i; buildMenu(); }); sw.append(b); });
  const chips = (host, arr, key) => { const h = $(host); h.replaceChildren(); arr.forEach((n, i) => { const b = el('button', { type: 'button', class: `chip${S[key] === i ? ' sel' : ''}`, text: n }); b.addEventListener('click', () => { S[key] = i; buildMenu(); }); h.append(b); }); };
  chips('#patChips', PATTERNS, 'pattern'); chips('#accChips', ACCS, 'acc');
  const sp = $('#selPlayers'); if (!sp.options.length) for (let n = 6; n <= 12; n++) sp.append(el('option', { value: String(n), text: `${n} (${n <= 8 ? 1 : 2} Traidora${n <= 8 ? '' : 's'})` }));
  sp.value = String(S.players); $('#selRole').value = S.role; $('#selMeet').value = S.meet; $('#chkReveal').checked = S.reveal; $('#inName').value = S.name;
}
$('#selPlayers').addEventListener('change', (e) => { const n = parseInt(e.target.value, 10); if (n >= 6 && n <= 12) S.players = n; });
$('#selRole').addEventListener('change', (e) => { if (['random', 'pacific', 'traitor'].includes(e.target.value)) S.role = e.target.value; });
$('#selMeet').addEventListener('change', (e) => { if (['short', 'normal', 'long'].includes(e.target.value)) S.meet = e.target.value; });
$('#chkReveal').addEventListener('change', (e) => { S.reveal = e.target.checked; });
$('#inName').addEventListener('input', (e) => { S.name = cleanText(e.target.value, 12); });
$('#btnRandom').addEventListener('click', () => { S.coat = randi(0, 11); S.pattern = randi(0, 5); S.acc = randi(0, 7); if (!S.name) S.name = pick(BOT_NAMES); buildMenu(); });
let previewRaf = 0;
function previewLoop() { if (G.state === 'menu') { drawPreview(); previewRaf = requestAnimationFrame(previewLoop); } }
function showMenu() { G.state = 'menu'; G.me = null; buildMenu(); $('#menu').classList.remove('hidden'); cancelAnimationFrame(previewRaf); previewLoop(); }

const STORY = [
  ['h2', '📜 O Refúgio e as Capis da Névoa'],
  ['p', 'Durante gerações, o Refúgio da Lagoa foi o lugar mais calmo do mundo: águas mornas, frutas maduras e lampiões acesos ao cair da tarde. Todo o equilíbrio é sustentado pelas Fontes Termais Ancestrais, alimentadas por raízes profundas que irradiam calor suave e fartura.'],
  ['p', 'Nas camadas mais fundas do solo, perto das fendas das Fontes, brotou uma seiva escura e mineral. Algumas capivaras que tocaram nela mantiveram a aparência tranquila, mas despertaram o antigo instinto de escassez e domínio territorial — o mesmo dos bandos famintos que disputavam o vale antes do santuário existir. O bando as chama de Capis da Névoa.'],
  ['p', 'Elas querem colapsar o Refúgio em três frentes: semear desconfiança nas reuniões da Pedra Central, apagar os lampiões e sobrecarregar as Fontes Termais até a lagoa voltar a ser hostil.'],
  ['p', 'Mas o vapor das Fontes também cura: uma Capi da Névoa levada às Fontes da Purificação se liberta da seiva. Ninguém é destruído — capivaras envolvidas pela névoa adormecem e seguem ajudando como Espíritos da Lagoa até o fim da noite.'],
];
const HELP = [
  ['h2', '❓ Como jogar (beta)'],
  ['ul', ['Mover: WASD / setas (no celular, joystick na tela).', 'Usar / tarefa / sino / túnel: E ou Espaço.', 'Reportar corpo: R. Mapa: M ou Tab. Pausa: Esc.', 'Traidora: Q enevoa uma Pacífica próxima (recarga de 25–30s); F abre as sabotagens (recarga global de 30s).']],
  ['h3', 'Capivaras Pacíficas'],
  ['ul', ['Complete os minigames das suas tarefas (contorno amarelo no mapa) para encher a barra de Preservação.', 'Tarefas reais soltam faíscas visíveis: é seu álibi — e quem só finge não brilha.', 'Ache um corpo? Reporte. Toque o sino de bambu na Pedra Central (1 vez por partida).', 'Na reunião, cite #número ou nome no chat — as outras capivaras ouvem e reagem.']],
  ['h3', 'Capis da Névoa (Traidoras)'],
  ['ul', ['Enevoe Pacíficas quando ninguém estiver olhando e use os túneis de raízes (só vocês podem).', 'Sabote: Lampiões, Névoa Densa, Cipós e Superaquecimento Termal (crítico: 35s).', 'Vencem igualando o número de Pacíficas ou se o Superaquecimento não for contido.']],
  ['p', 'Água rasa: 20% mais lenta e com névoa leve — quem está longe na margem fica oculto. Arbustos e árvores bloqueiam a visão.'],
];
function renderInfo(blocks) {
  const b = $('#infoBody'); b.replaceChildren();
  for (const [t, c] of blocks) { if (t === 'ul') b.append(el('ul', { class: 'helpList' }, ...c.map((s) => el('li', { text: s })))); else b.append(el(t, { text: c })); }
  $('#info').classList.remove('hidden');
}
$('#btnHelp').addEventListener('click', () => renderInfo(HELP));
$('#btnStory').addEventListener('click', () => renderInfo(STORY));
$('#btnPauseHelp').addEventListener('click', () => renderInfo(HELP));
$('#btnInfoClose').addEventListener('click', () => $('#info').classList.add('hidden'));

$('#btnStart').addEventListener('click', () => {
  S.name = cleanText($('#inName').value, 12) || 'Capi';
  saveSettings();
  newGame({ name: S.name, coat: S.coat, pattern: S.pattern, acc: S.acc, players: S.players, role: S.role, meet: S.meet });
  G.reveal = S.reveal;
  $('#menu').classList.add('hidden');
  G.state = 'intro';
  const me = G.me, partners = G.players.filter((p) => p.traitor && p !== me);
  const ib = $('#introBody'); ib.replaceChildren(miniPortrait(me, 256, 208));
  if (me.traitor) ib.append(el('h1', { text: 'Corrompa e Colapse o Santuário', style: 'color:#ff8fa3' }), el('p', { text: 'Você é uma Capi da Névoa. A seiva escura sussurra: a harmonia do bando é fraqueza.' }), el('p', { class: 'sub', text: partners.length ? `Sua parceira: ${partners.map(tag).join(', ')}` : 'Você age sozinha nesta noite.' }));
  else ib.append(el('h1', { text: 'Proteja o Refúgio da Lagoa' }), el('p', { text: `Você é uma Capivara Pacífica. Há ${G.players.filter((p) => p.traitor).length} Capi(s) da Névoa entre as ${G.players.length} capivaras.` }), el('p', { class: 'sub', text: 'Faça suas tarefas, observe quem brilha e quem só finge, e confie com cuidado.' }));
  ib.append(el('p', { class: 'sub', text: `Você é ${describe(me)}.` }));
  $('#intro').classList.remove('hidden');
});
$('#btnIntroGo').addEventListener('click', () => {
  $('#intro').classList.add('hidden');
  G.state = 'play'; lastTaskSig = ''; lastAlertSig = '';
  $('#roleTag').textContent = G.me.traitor ? 'CAPI DA NÉVOA' : 'PACÍFICA';
  $('#roleTag').style.cssText = G.me.traitor ? 'background:#5a1f3a;color:#ffc0cf' : 'background:#1f5a34;color:#c6f2d0';
  $('#btnKill').classList.toggle('hidden', !G.me.traitor); $('#btnSab').classList.toggle('hidden', !G.me.traitor);
  $('#hud').classList.remove('hidden');
  cam.x = G.me.x; cam.y = G.me.y;
  toast(G.me.traitor ? 'Ninguém pode saber. Finja tarefas e espere o momento certo.' : 'Siga os contornos amarelos até suas tarefas!', 3500);
});

// tick da reunião junto ao loop principal
let meetLast = performance.now();
(function meetLoop(now) { const dt = Math.min(0.1, (now - meetLast) / 1000); meetLast = now; if (G.state === 'meeting') meetingTick(dt); requestAnimationFrame(meetLoop); })(meetLast);

// ---------- Inicialização ----------
loadSettings(); G.audioOn = S.audio; $('#btnMute').textContent = G.audioOn ? '🔊' : '🔇';
resize(); showMenu(); requestAnimationFrame(frame);
// gancho de teste somente leitura (útil para QA automatizado do beta)
Object.defineProperty(window, '__capysus', { value: Object.freeze({ state: () => G.state, snapshot: () => ({ players: G.players.length, done: G.doneTasks, total: G.totalTasks, alive: alivePlayers().length }) }) });
