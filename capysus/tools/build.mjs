// Gera dist/index.html: um único arquivo offline a partir de src/.
// - junta src/styles.css e src/js/*.js (em ordem alfabética) no HTML de src/index.html;
// - envolve o JavaScript num escopo isolado ('use strict' + IIFE);
// - grava o hash SHA-256 do script na Content-Security-Policy.
// Uso: npm run build   (ou: node tools/build.mjs)
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = (p) => join(root, 'src', p);

const html = readFileSync(src('index.html'), 'utf8');
const css = readFileSync(src('styles.css'), 'utf8');
const files = readdirSync(src('js')).filter((f) => f.endsWith('.js')).sort();
const js = "'use strict';\n(() => {\n" + files.map((f) => readFileSync(src(join('js', f)), 'utf8')).join('') + '})();\n';

// Sintaxe válida antes de gravar (falha cedo em vez de entregar um jogo quebrado)
new Function(js);
if (js.includes('</script')) throw new Error('O JavaScript não pode conter "</script".');

// o navegador calcula o hash de TODO o conteúdo entre <script> e </script>, incluindo a quebra de linha inicial
const hash = createHash('sha256').update('\n' + js, 'utf8').digest('base64');
let out = html.replace('/*@STYLES@*/\n', () => css).replace('/*@SCRIPT@*/\n', () => js);
if (!/script-src '[^']*'/.test(out)) throw new Error('CSP com script-src não encontrada em src/index.html');
out = out.replace(/script-src '[^']*'/, `script-src 'sha256-${hash}'`);

mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist', 'index.html'), out);
console.log(`dist/index.html gerado (${(out.length / 1024).toFixed(0)} KB, ${files.length} módulos) — CSP sha256-${hash}`);
