#!/usr/bin/env node
// Troca a versão do jogo num comando só (0.9.29):
//   node tools/version.js 0.9.30
// Atualiza o rodapé e o ?v= de todos os scripts do index.html (o ?v= faz o
// navegador baixar os arquivos novos em vez de usar os guardados).
//   node tools/version.js 0.9.30 --scripts-only
// Só troca o ?v= (update "ainda": o rodapé continua igual), usando
// 0.9.30 como número interno.
const fs = require('fs');
const path = require('path');

const [next, flag] = process.argv.slice(2);
if (!next || !/^[\w.-]+$/.test(next)) {
  console.error('Uso: node tools/version.js <versão> [--scripts-only]');
  process.exit(1);
}
const file = path.join(__dirname, '..', 'index.html');
let html = fs.readFileSync(file, 'utf8');
let count = 0;
html = html.replace(/(<script src="[^"?]+)(?:\?v=[^"]*)?"/g, (_, src) => { count++; return `${src}?v=${next}"`; });
if (flag !== '--scripts-only') html = html.replace(/(id="game-version">)[^<]*</, `$1${next}<`);
fs.writeFileSync(file, html);
// version.json (1.0.12): o jogo aberto confere este arquivo para avisar que há
// versão nova no site. build = o ?v= dos scripts (muda também no --scripts-only).
const footer = (html.match(/id="game-version">([^<]*)</) || [])[1] || next;
fs.writeFileSync(path.join(__dirname, '..', 'version.json'), `${JSON.stringify({ version: footer, build: next })}\n`);
console.log(`${count} scripts com ?v=${next}${flag === '--scripts-only' ? '' : ` · rodapé ${next}`}`);
