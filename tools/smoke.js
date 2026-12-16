#!/usr/bin/env node
// Teste rápido no navegador (0.9.29): abre o jogo no PC e num iPhone
// simulado, entra no modo Tesouro, abre cada botão do menu e o
// Laboratório, e falha se aparecer qualquer erro de JavaScript.
//   node tools/smoke.js
// Precisa do Playwright (npm i -D playwright && npx playwright install chromium).
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');

const root = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(root, url === '/' ? 'index.html' : url);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  let failed = false;
  for (const [name, opts] of [['PC', { viewport: { width: 1366, height: 800 } }], ['iPhone', devices['iPhone 13 Pro']]]) {
    const ctx = await browser.newContext(opts);
    await ctx.addInitScript(() => { localStorage.setItem('bomber-idle-dock-open', '1'); localStorage.setItem('bomber-idle-guest', '1'); });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base);
    await page.waitForTimeout(800);
    await page.evaluate(() => { setModeScreen(false); document.querySelectorAll('.modal-backdrop.open').forEach((m) => m.classList.remove('open')); });
    for (const tab of ['herois', 'casa', 'loja', 'roleta', 'rendimento', 'renascer']) {
      await page.click(`.menu-tile[data-tab="${tab}"]`);
      await page.waitForTimeout(250);
      await page.click(`.menu-tile[data-tab="${tab}"]`); // fecha
    }
    await page.evaluate(() => document.getElementById('open-lab')?.click());
    await page.waitForTimeout(250);
    await page.waitForTimeout(1500); // alguns quadros de jogo
    const logged = await page.evaluate(() => (typeof errorLog !== 'undefined' ? errorLog.map((e) => `${e.where}: ${e.message.split('\n')[0]}`) : []));
    const all = [...errors, ...logged];
    console.log(`${all.length ? '✗' : '✓'} ${name}${all.length ? `\n  ${all.join('\n  ')}` : ''}`);
    if (all.length) failed = true;
    await ctx.close();
  }
  await browser.close();
  server.close();
  process.exit(failed ? 1 : 0);
})();
