// Recalcula o hash SHA-256 do <script> inline e grava na Content-Security-Policy do index.html.
// Uso: node capysus/tools/atualizar-csp.mjs   (rode sempre que editar o JavaScript do jogo)
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'index.html');
let html = readFileSync(file, 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if (scripts.length !== 1) throw new Error(`Esperado exatamente 1 <script> inline, encontrado ${scripts.length}`);
const hash = createHash('sha256').update(scripts[0][1], 'utf8').digest('base64');
html = html.replace(/script-src '[^']*'/, `script-src 'sha256-${hash}'`);
writeFileSync(file, html);
console.log(`CSP atualizada: sha256-${hash}`);
