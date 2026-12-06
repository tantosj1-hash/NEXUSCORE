// =====================================================================
// CapySus: Refúgio da Lagoa — protótipo beta (arquivo único, offline)
// Sem dependências externas, sem rede, sem eval/innerHTML com dados do usuário.
// =====================================================================

// ---------- Utilidades ----------
const $ = (s) => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
const fmt = (s) => Math.max(0, Math.ceil(s)).toString();

/** Cria elemento DOM com segurança (texto sempre via textContent). */
function el(tag, props, ...kids) {
  const e = document.createElement(tag);
  if (props) for (const k in props) {
    const v = props[k];
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const c of kids) if (c != null) e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return e;
}
/** Limpa texto digitado: remove caracteres de controle/invisíveis e limita o tamanho. */
function cleanText(s, max) {
  return String(s || '').normalize('NFC').replace(/[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁠-⁯﻿]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
  else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

// ---------- Dados do GDD ----------
const COATS = [
  { n: 'Caramelo Clássico', c: '#b9773a' }, { n: 'Castanho Avermelhado', c: '#8e3f24' }, { n: 'Areia Dourada', c: '#d9b26a' },
  { n: 'Café Escuro', c: '#4a3020' }, { n: 'Creme Albino', c: '#efe2c8' }, { n: 'Musgo Cinzento', c: '#7d8571' },
  { n: 'Terracota', c: '#c0603d' }, { n: 'Azul Névoa', c: '#7f9bb3' }, { n: 'Mel', c: '#e0a030' },
  { n: 'Oliva', c: '#7a7a2e' }, { n: 'Malva Suave', c: '#b08aa8' }, { n: 'Ardósia Noturna', c: '#3f4756' },
];
const PATTERNS = ['Focinho Escuro', 'Mancha Dorsal', 'Listras de Filhote', 'Patas de Meia', 'Sardas na Bochecha', 'Barriga Clara'];
const ACCS = ['Tangerina', 'Patinho Amarelo', 'Broto de Folha', 'Chapéu de Palha', 'Tiara Floral', 'Gorro de Aviador', 'Boia de Cintura', 'Cachecol de Folha'];
const SCARVES = ['#e63946', '#ffd60a', '#4cc9f0', '#52b788', '#f72585', '#ffffff', '#f4a261', '#4361ee', '#a3e635', '#9d4edd', '#111111', '#2ec4b6'];
const SCARF_NAMES = ['vermelho', 'amarelo', 'celeste', 'verde', 'rosa', 'branco', 'laranja', 'azul', 'lima', 'roxo', 'preto', 'turquesa'];
const SHAPES = ['círculo', 'triângulo', 'quadrado', 'losango', 'estrela', 'hexágono'];
const BOT_NAMES = ['Pipoca', 'Bolota', 'Tapioca', 'Paçoca', 'Cocada', 'Mandioca', 'Biscoito', 'Caju', 'Pitanga', 'Jambo', 'Quindim', 'Pamonha', 'Cuscuz', 'Canjica'];

const TASKS = {
  tangerinas: { n: 'Equilibrar Tangerinas', zone: 'Quiosque de Frutas', kind: 'R', dur: 5 },
  vitoria: { n: 'Limpar Vitória-Régia', zone: 'Praia da Areia', kind: 'R', dur: 5 },
  lampioes: { n: 'Acender Lampiões', zone: 'Deck de Madeira', kind: 'R', dur: 6 },
  temperatura: { n: 'Temperatura Termal', zone: 'Fontes Termais', kind: 'M', dur: 8 },
  caixas: { n: 'Organizar Caixas', zone: 'Deck de Madeira', kind: 'M', dur: 8 },
  regar: { n: 'Regar Brotos de Bambu', zone: 'Estufa', kind: 'M', dur: 7 },
  corda: { n: 'Corda da Ponte', zone: 'Ponte de Bambu', kind: 'M', dur: 7 },
  colheita: { n: 'Colheita e Entrega', zone: 'Estufa → Quiosque', kind: 'L', dur: 12 },
};

