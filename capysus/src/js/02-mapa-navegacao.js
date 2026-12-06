// ---------- Mapa "Lagoa do Entardecer" ----------
const W = 2400, H = 1600, R = 17;
const ZONES = [
  { n: 'Deck de Madeira', x: 40, y: 40, w: 640, h: 500 },
  { n: 'Quiosque de Frutas', x: 1720, y: 40, w: 640, h: 480 },
  { n: 'Fontes Termais', x: 40, y: 1060, w: 640, h: 500 },
  { n: 'Estufa', x: 1720, y: 1060, w: 640, h: 500 },
  { n: 'Ponte de Bambu', x: 680, y: 1110, w: 1040, h: 460 },
  { n: 'Praia da Areia', x: 760, y: 0, w: 880, h: 450 },
];
const CENTER = { x: 1200, y: 800 };
function zoneAt(x, y) {
  if (Math.hypot(x - CENTER.x, y - CENTER.y) < 230) return 'Pedra Central';
  for (const z of ZONES) if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return z.n;
  return 'Trilhas da Lagoa';
}
// Água rasa (todos podem atravessar, mais devagar, com névoa leve na margem)
const SHALLOW = [{ x: 760, y: 0, w: 880, h: 165 }, { x: 760, y: 1120, w: 880, h: 480 }];
const inShallow = (x, y) => SHALLOW.some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
const BRIDGE = { x: 680, y: 1300, w: 1040, h: 70 };
const onBridge = (x, y) => x >= BRIDGE.x && x <= BRIDGE.x + BRIDGE.w && y >= BRIDGE.y && y <= BRIDGE.y + BRIDGE.h;

const OBST = [];
const addC = (x, y, r, kind, los = true, move = true) => OBST.push({ t: 'c', x, y, r, kind, los, move });
const addR = (x, y, w, h, kind, los = true, move = true) => OBST.push({ t: 'r', x, y, w, h, kind, los, move });
function fenceH(y, x1, x2, gaps, kind) { let x = x1; for (const [a, b] of gaps) { if (a > x) addR(x, y - 7, a - x, 14, kind); x = b; } if (x2 > x) addR(x, y - 7, x2 - x, 14, kind); }
function fenceV(x, y1, y2, gaps, kind) { let y = y1; for (const [a, b] of gaps) { if (a > y) addR(x - 7, y, 14, a - y, kind); y = b; } if (y2 > y) addR(x - 7, y, 14, y2 - y, kind); }

(function buildMap() {
  // Deck de Madeira (cerca com 2 saídas)
  fenceV(680, 40, 540, [[290, 380]], 'fence');
  fenceH(540, 40, 687, [[360, 450]], 'fence');
  addR(250, 290, 80, 60, 'crate');
  // Quiosque de Frutas
  fenceV(1720, 40, 520, [[250, 340]], 'fence');
  fenceH(520, 1713, 2360, [[1975, 2065]], 'fence');
  addR(2130, 370, 180, 36, 'counter');
  addR(1840, 150, 90, 40, 'stand');
  // Fontes Termais (muro de pedra)
  fenceH(1060, 40, 687, [[315, 405]], 'rockwall');
  fenceV(680, 1060, 1560, [[1300, 1370]], 'rockwall');
  addC(240, 1380, 70, 'pool', false, true);
  addC(470, 1250, 55, 'pool', false, true);
  // Estufa (paredes de vidro fosco bloqueiam visão)
  fenceH(1060, 1713, 2360, [[1975, 2065]], 'glass');
  fenceV(1720, 1060, 1560, [[1300, 1370]], 'glass');
  addR(1800, 1140, 150, 30, 'bed'); addR(2120, 1140, 150, 30, 'bed'); addR(2000, 1400, 150, 30, 'bed');
  // Lagoa funda (não dá pé — só a ponte ou a água rasa das bordas)
  addR(860, 1200, 680, 100, 'deep', false, true);
  addR(860, 1370, 680, 230, 'deep', false, true);
  // Pedra Central (mesa de reunião com sino)
  addC(CENTER.x, CENTER.y, 52, 'stone');
  // Árvores, pedras e arbustos (bloqueiam visão)
  const trees = [[230, 700], [240, 900], [560, 660], [570, 920], [130, 800], [940, 560], [1460, 560], [950, 1030], [1470, 1020],
    [800, 880], [1880, 700], [2200, 690], [1880, 920], [2210, 910], [2320, 800], [1640, 470], [1610, 680], [760, 640], [1060, 470], [1340, 470]];
  for (const [x, y] of trees) addC(x, y, 30, 'tree');
  for (const [x, y, r] of [[1110, 600, 26], [1620, 840, 32], [780, 1010, 26], [1640, 1010, 28], [420, 780, 24]]) addC(x, y, r, 'rock');
  for (const [x, y] of [[900, 390], [1500, 400], [1180, 330]]) addC(x, y, 20, 'palm');
  for (const [x, y] of [[1040, 690], [1360, 930], [640, 790], [2040, 800], [1290, 640]]) addC(x, y, 26, 'bush', true, false);
})();

// Passagens estreitas que podem ser bloqueadas por cipós
const CHOKES = [
  { id: 'ponte', n: 'Ponte de Bambu', x: 1180, y: 1293, w: 40, h: 84 },
  { id: 'estufaN', n: 'Porta Norte da Estufa', x: 1970, y: 1050, w: 100, h: 22 },
  { id: 'estufaO', n: 'Porta Oeste da Estufa', x: 1709, y: 1295, w: 22, h: 80 },
  { id: 'deckS', n: 'Trilha do Deck', x: 355, y: 529, w: 100, h: 22 },
  { id: 'fontesN', n: 'Escada das Fontes', x: 310, y: 1049, w: 100, h: 22 },
  { id: 'quiosqueO', n: 'Portão do Quiosque', x: 1709, y: 245, w: 22, h: 100 },
];

// Estações (tarefas, consertos de sabotagem, sino, túneis)
const ST = {
  lampioes: { x: 200, y: 130 }, caixas: { x: 560, y: 440 }, tangerinas: { x: 1885, y: 225 },
  colheita2: { x: 2220, y: 450 }, vitoria: { x: 1200, y: 195 }, temperatura: { x: 170, y: 1170 },
  corda: { x: 1010, y: 1335 }, regar: { x: 2250, y: 1480 }, colheita1: { x: 1880, y: 1220 },
  switches: { x: 100, y: 470 }, fan: { x: 2300, y: 1130 }, valveA: { x: 580, y: 1490 }, valveB: { x: 1820, y: 1490 },
  bell: { x: CENTER.x, y: CENTER.y + 75 },
};
const TUNNELS = [
  { id: 0, x: 620, y: 100, to: 1, n: 'Raiz do Deck' }, { id: 1, x: 600, y: 1130, to: 0, n: 'Raiz das Fontes' },
  { id: 2, x: 1520, y: 300, to: 3, n: 'Banco de Areia' }, { id: 3, x: 2290, y: 1320, to: 2, n: 'Raiz da Estufa' },
  { id: 4, x: 1790, y: 450, to: 5, n: 'Raiz do Quiosque' }, { id: 5, x: 1010, y: 960, to: 4, n: 'Raiz da Pedra' },
];
const USE_R = 64;

// ---------- Segmentos de visão (raycasting) ----------
let SEGS = []; // [x1,y1,x2,y2,minx,miny,maxx,maxy]
function seg(x1, y1, x2, y2) { return [x1, y1, x2, y2, Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)]; }
function rectSegs(o, out) { const { x, y, w, h } = o; out.push(seg(x, y, x + w, y), seg(x + w, y, x + w, y + h), seg(x + w, y + h, x, y + h), seg(x, y + h, x, y)); }
function circSegs(o, out, n = 10) { for (let i = 0; i < n; i++) { const a1 = (i / n) * Math.PI * 2, a2 = ((i + 1) / n) * Math.PI * 2; out.push(seg(o.x + Math.cos(a1) * o.r, o.y + Math.sin(a1) * o.r, o.x + Math.cos(a2) * o.r, o.y + Math.sin(a2) * o.r)); } }
const STATIC_SEGS = [];
for (const o of OBST) if (o.los) (o.t === 'r' ? rectSegs(o, STATIC_SEGS) : circSegs(o, STATIC_SEGS, o.kind === 'bush' ? 8 : 10));
function rebuildSegs() { SEGS = STATIC_SEGS.slice(); for (const c of activeVines()) rectSegs(c, SEGS); }

function segHit(ax, ay, dx, dy, s) { // retorna t do raio (a + t*d) que cruza o segmento s, ou -1
  const ex = s[2] - s[0], ey = s[3] - s[1];
  const den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) return -1;
  const fx = s[0] - ax, fy = s[1] - ay;
  const t = (fx * ey - fy * ex) / den, u = (fx * dy - fy * dx) / den;
  return (t >= 0 && u >= 0 && u <= 1) ? t : -1;
}
function losClear(ax, ay, bx, by) {
  const minx = Math.min(ax, bx), maxx = Math.max(ax, bx), miny = Math.min(ay, by), maxy = Math.max(ay, by);
  const dx = bx - ax, dy = by - ay;
  for (const s of SEGS) {
    if (s[6] < minx || s[4] > maxx || s[7] < miny || s[5] > maxy) continue;
    const t = segHit(ax, ay, dx, dy, s); if (t >= 0 && t <= 1) return false;
  }
  return true;
}
function visPoly(cx, cy, rad, rays = 220) {
  const near = SEGS.filter((s) => !(s[6] < cx - rad || s[4] > cx + rad || s[7] < cy - rad || s[5] > cy + rad));
  const pts = new Float32Array(rays * 2);
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a);
    let best = rad;
    for (const s of near) { const t = segHit(cx, cy, dx, dy, s); if (t >= 0 && t < best) best = t; }
    pts[i * 2] = cx + dx * best; pts[i * 2 + 1] = cy + dy * best;
  }
  return pts;
}

// ---------- Colisão ----------
function moveBlockers() { const a = OBST.filter((o) => o.move); for (const c of activeVines()) a.push({ t: 'r', x: c.x, y: c.y, w: c.w, h: c.h }); return a; }
let BLOCKERS = OBST.filter((o) => o.move);
function resolveCollision(e) {
  for (let pass = 0; pass < 2; pass++) for (const o of BLOCKERS) {
    if (o.t === 'c') {
      const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy), m = o.r + R;
      if (d < m && d > 0.001) { e.x = o.x + (dx / d) * m; e.y = o.y + (dy / d) * m; }
    } else {
      const cx = clamp(e.x, o.x, o.x + o.w), cy = clamp(e.y, o.y, o.y + o.h);
      const dx = e.x - cx, dy = e.y - cy, d = Math.hypot(dx, dy);
      if (d < R) {
        if (d > 0.001) { e.x = cx + (dx / d) * R; e.y = cy + (dy / d) * R; }
        else { // centro dentro do retângulo: empurra pelo menor eixo
          const l = e.x - o.x, r = o.x + o.w - e.x, t = e.y - o.y, b = o.y + o.h - e.y, m = Math.min(l, r, t, b);
          if (m === l) e.x = o.x - R; else if (m === r) e.x = o.x + o.w + R; else if (m === t) e.y = o.y - R; else e.y = o.y + o.h + R;
        }
      }
    }
  }
  e.x = clamp(e.x, 30, W - 30); e.y = clamp(e.y, 30, H - 30);
}

// ---------- Navegação (A* em grade) ----------
const CELL = 20, GC = W / CELL, GR = H / CELL;
const STATIC_BLOCK = new Uint8Array(GC * GR);
const WATER_CELL = new Uint8Array(GC * GR);
let DYN_BLOCK = new Uint8Array(GC * GR);
function cellBlockedBy(o, x, y, pad) {
  if (o.t === 'c') return Math.hypot(x - o.x, y - o.y) < o.r + pad;
  const cx = clamp(x, o.x, o.x + o.w), cy = clamp(y, o.y, o.y + o.h); return Math.hypot(x - cx, y - cy) < pad;
}
for (let gy = 0; gy < GR; gy++) for (let gx = 0; gx < GC; gx++) {
  const x = gx * CELL + CELL / 2, y = gy * CELL + CELL / 2, i = gy * GC + gx;
  if (x < 30 || y < 30 || x > W - 30 || y > H - 30) { STATIC_BLOCK[i] = 1; continue; }
  for (const o of OBST) if (o.move && cellBlockedBy(o, x, y, R + 3)) { STATIC_BLOCK[i] = 1; break; }
  if (inShallow(x, y) && !onBridge(x, y)) WATER_CELL[i] = 1;
}
function rebuildDyn() {
  DYN_BLOCK = new Uint8Array(GC * GR);
  for (const c of activeVines()) {
    for (let gy = Math.max(0, ((c.y - 40) / CELL) | 0); gy <= Math.min(GR - 1, ((c.y + c.h + 40) / CELL) | 0); gy++)
      for (let gx = Math.max(0, ((c.x - 40) / CELL) | 0); gx <= Math.min(GC - 1, ((c.x + c.w + 40) / CELL) | 0); gx++)
        if (cellBlockedBy({ t: 'r', ...c }, gx * CELL + 10, gy * CELL + 10, R + 3)) DYN_BLOCK[gy * GC + gx] = 1;
  }
}
const blockedCell = (i) => STATIC_BLOCK[i] || DYN_BLOCK[i];
function nearestFree(gx, gy) {
  for (let r = 0; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = gx + dx, y = gy + dy; if (x < 0 || y < 0 || x >= GC || y >= GR) continue;
    if (!blockedCell(y * GC + x)) return [x, y];
  }
  return [gx, gy];
}
function lineWalkable(ax, ay, bx, by) {
  const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 10);
  for (let i = 1; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n;
    const gi = ((y / CELL) | 0) * GC + ((x / CELL) | 0);
    if (blockedCell(gi)) return false;
    if (WATER_CELL[gi] && !inShallow(ax, ay)) return false; // evita "cortar" pela água sem necessidade
  }
  return true;
}
const gScore = new Float32Array(GC * GR), came = new Int32Array(GC * GR), closed = new Uint8Array(GC * GR);
function findPath(sx, sy, tx, ty) {
  let [sgx, sgy] = nearestFree((sx / CELL) | 0, (sy / CELL) | 0);
  let [tgx, tgy] = nearestFree((tx / CELL) | 0, (ty / CELL) | 0);
  const start = sgy * GC + sgx, goal = tgy * GC + tgx;
  gScore.fill(Infinity); came.fill(-1); closed.fill(0);
  const heap = []; // [f, idx]
  const push = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  gScore[start] = 0; push(0, start);
  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  let found = false, iter = 0;
  while (heap.length && iter++ < 12000) {
    const [, cur] = pop(); if (closed[cur]) continue; closed[cur] = 1;
    if (cur === goal) { found = true; break; }
    const cx = cur % GC, cy = (cur / GC) | 0;
    for (const [dx, dy, c] of DIRS) {
      const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= GC || ny >= GR) continue;
      const ni = ny * GC + nx; if (blockedCell(ni) || closed[ni]) continue;
      if (dx && dy && (blockedCell(cy * GC + nx) || blockedCell(ny * GC + cx))) continue;
      const g = gScore[cur] + c * (WATER_CELL[ni] ? 1.35 : 1);
      if (g < gScore[ni]) { gScore[ni] = g; came[ni] = cur; push(g + Math.hypot(tgx - nx, tgy - ny), ni); }
    }
  }
  if (!found) return null;
  const raw = []; for (let c = goal; c !== -1; c = came[c]) raw.push({ x: (c % GC) * CELL + 10, y: ((c / GC) | 0) * CELL + 10 });
  raw.reverse(); raw[raw.length - 1] = { x: tx, y: ty };
  // suavização por linha de visada
  const out = []; let a = { x: sx, y: sy }, i = 0;
  while (i < raw.length) {
    let j = raw.length - 1;
    while (j > i && !lineWalkable(a.x, a.y, raw[j].x, raw[j].y)) j--;
    out.push(raw[j]); a = raw[j]; i = j + 1;
  }
  return out;
}

