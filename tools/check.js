#!/usr/bin/env node
// Verificação rápida do projeto (0.9.29). Rode antes de cada envio:
//   node tools/check.js
// 1. Sintaxe de todos os scripts de src/.
// 2. index.html carrega cada script de src/ exatamente uma vez, todos existem,
//    e todos usam o mesmo ?v= que a versão do rodapé.
// 3. Nomes globais repetidos: todos os scripts dividem o mesmo escopo global,
//    então dois arquivos com `const x` (ou `function x`) no topo quebram o
//    segundo arquivo inteiro. Este é o erro mais fácil de cometer ao crescer.
// 4. boot.js é o último script.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const problems = [];
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
  d.isDirectory() ? walk(path.join(dir, d.name)) : d.name.endsWith('.js') ? [path.join(dir, d.name)] : []);
const files = walk(path.join(root, 'src')).map((f) => path.relative(root, f).split(path.sep).join('/'));

// 1. Sintaxe
for (const f of files) {
  try { execFileSync(process.execPath, ['--check', path.join(root, f)], { stdio: 'pipe' }); }
  catch (e) { problems.push(`Sintaxe em ${f}:\n${String(e.stderr).trim()}`); }
}

// 2. index.html
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const version = (html.match(/id="game-version">([^<]+)</) || [])[1];
const scripts = [...html.matchAll(/<script src="([^"?]+)(?:\?v=([^"]+))?"><\/script>/g)].map((m) => ({ file: m[1], v: m[2] }));
for (const f of files) {
  const n = scripts.filter((s) => s.file === f).length;
  if (n === 0) problems.push(`${f} existe mas não está no index.html`);
  if (n > 1) problems.push(`${f} aparece ${n} vezes no index.html`);
}
for (const s of scripts) {
  if (!fs.existsSync(path.join(root, s.file))) problems.push(`index.html carrega ${s.file}, que não existe`);
  if (s.v !== version) problems.push(`${s.file} usa ?v=${s.v}, mas o rodapé está em ${version}`);
}
if (scripts.length && !scripts[scripts.length - 1].file.endsWith('/boot.js')) problems.push('src/ui/boot.js precisa ser o último script do index.html');

// 3. Globais repetidos (declarações no início da linha = topo do arquivo)
const owners = new Map();
for (const s of scripts) {
  if (!fs.existsSync(path.join(root, s.file))) continue;
  const src = fs.readFileSync(path.join(root, s.file), 'utf8');
  for (const m of src.matchAll(/^(?:const|let|var|class|function\*?|async function)\s+([A-Za-z_$][\w$]*)/gm)) {
    const name = m[1];
    if (!owners.has(name)) owners.set(name, []);
    owners.get(name).push(s.file);
  }
}
for (const [name, where] of owners) {
  if (where.length > 1) problems.push(`Nome global "${name}" declarado em mais de um lugar: ${where.join(', ')}`);
}

if (problems.length) {
  console.error(`✗ ${problems.length} problema(s):\n\n${problems.join('\n\n')}`);
  process.exit(1);
}
console.log(`✓ ${files.length} scripts ok · versão ${version} · ${owners.size} nomes globais sem repetição`);
