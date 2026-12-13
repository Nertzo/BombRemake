// Aba Roleta: rolo de jackpot, giro animado e resultado.
// Usa `game`, `$`, `renderPanels` e `showHeroPopup` da interface (src/ui).

const wheelCanvas = $('wheel');
const wheelCtx = wheelCanvas.getContext('2d');
const WHEEL_SPIN_SECONDS = 4.5;

const SLICE_COLORS = {
  vazio: ['#2f3245', '#383b52'],
  moedas10: '#c99a1e',
  moedas25: '#e8b923',
  moedas50: '#ff9f43',
  moedas150: '#3fd0c9',
  moedas500: '#ffffff',
  moedas10000: '#ff2d2d',
  cupom: { 5: '#f7a8e0', 10: '#e86fd0', 15: '#c03fb0', 50: '#8a1a7a' },
  perk1: '#9bbcff',
  perk: '#4f8cff',
  giros: '#7ee8ff',
  essencia: ESSENCE_COLOR,
  heroiAleatorio: '#a8e05f',
};

let wheelSpinning = false;
let autoSpin = null;      // Girar tudo em andamento: { results: [], stop }

function sliceColor(slice, i) {
  if (slice.type === WheelPrize.VAZIO) return SLICE_COLORS.vazio[i % 2];
  if (slice.type === WheelPrize.MOEDAS) {
    if (slice.amount >= 10000) return SLICE_COLORS.moedas10000;
    if (slice.amount >= 500) return SLICE_COLORS.moedas500;
    if (slice.amount >= 150) return SLICE_COLORS.moedas150;
    if (slice.amount >= 50) return SLICE_COLORS.moedas50;
    return slice.amount >= 25 ? SLICE_COLORS.moedas25 : SLICE_COLORS.moedas10;
  }
  if (slice.type === WheelPrize.CUPOM) return SLICE_COLORS.cupom[slice.discount];
  if (slice.type === WheelPrize.PERK) return slice.amount === 1 ? SLICE_COLORS.perk1 : SLICE_COLORS.perk;
  if (slice.type === WheelPrize.GIROS) return SLICE_COLORS.giros;
  if (slice.type === WheelPrize.ESSENCIA) return SLICE_COLORS.essencia;
  if (!slice.rarities) return SLICE_COLORS.heroiAleatorio;
  return rarityColor(slice.rarities[0]);
}

// Rolo de jackpot (0.9.51; visual 16 bits na 0.9.56): os prêmios descem
// numa coluna, de cima para baixo, e o prêmio sorteado para na faixa do
// meio, entre as setas. Tudo é desenhado numa grade de "pixels" de 3 px
// (REEL_PX), com contornos em degraus, cores em dois tons e sombra em
// faixas, como as caixas e botões do jogo.
const REEL_PX = 3;            // tamanho de 1 pixel do desenho (px do canvas)
const REEL_ROW = 60;          // altura de cada prêmio no rolo (px do canvas)
const REEL_VISIBLE = 5;       // prêmios visíveis (o do meio é o sorteado)
const REEL_MIN_ROWS = 150;    // giro normal: desce pelo menos isso de prêmios
const REEL_AUTO_ROWS = 24;    // Girar tudo: giro curto

let reelPos = 0;              // prêmio na faixa do meio (fracionado durante o giro)

// Cor mais escura (k < 1) ou mais clara (k > 1).
function reelShade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    .map((v) => Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1)));
  return `rgb(${ch.join(',')})`;
}

// Retângulo em "pixels" do desenho.
function reelRect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x * REEL_PX, y * REEL_PX, w * REEL_PX, h * REEL_PX);
}

// Caixa com contorno em degraus (cantos "mordidos") e preenchimento em dois
// tons, como os botões do jogo. Medidas em pixels do desenho.
function reelBox(ctx, x, y, w, h, { outline, top, bottom, light }) {
  reelRect(ctx, x + 1, y, w - 2, h, outline);
  reelRect(ctx, x, y + 1, w, h - 2, outline);
  const ih = h - 2;
  reelRect(ctx, x + 1, y + 1, w - 2, Math.ceil(ih / 2), top);
  reelRect(ctx, x + 1, y + 1 + Math.ceil(ih / 2), w - 2, Math.floor(ih / 2), bottom);
  if (light) reelRect(ctx, x + 2, y + 1, w - 4, 1, light);
}

// Texto em fonte pixel com contorno escuro nos 4 lados (como nos botões).
function reelText(ctx, text, cx, cy, color, outline) {
  ctx.font = '30px "Jersey 15", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = outline;
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [2, 2]]) ctx.fillText(text, cx + dx, cy + dy);
  ctx.fillStyle = color;
  ctx.fillText(text, cx, cy);
}

// Seta em pixels (triângulo em degraus) apontando para dentro.
function reelArrow(ctx, x, cy, dir) {
  for (let i = 0; i < 6; i++) {
    const h = (6 - i) * 2 - 1;
    const col = dir > 0 ? x + i : x - i;
    reelRect(ctx, col, cy - Math.floor(h / 2) - 1, 1, h + 2, '#5a0b0b');
  }
  for (let i = 0; i < 5; i++) {
    const h = (5 - i) * 2 - 1;
    const col = dir > 0 ? x + i : x - i;
    reelRect(ctx, col, cy - Math.floor(h / 2), 1, h, i === 0 ? '#ff8a8a' : '#ec4a4a');
  }
}

function drawWheel() {
  const ctx = wheelCtx;
  const W = wheelCanvas.width, H = wheelCanvas.height;
  const GW = W / REEL_PX, GH = H / REEL_PX; // grade: 140 x 100
  const N = WHEEL_SLICES.length;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, W, H);

  // Gabinete azul (como a caixa do Banco de Heróis): contorno escuro em
  // degraus, luz em cima e à esquerda, sombra embaixo e à direita.
  reelRect(ctx, 1, 0, GW - 2, GH, '#0d2a4d');
  reelRect(ctx, 0, 1, GW, GH - 2, '#0d2a4d');
  reelRect(ctx, 1, 1, GW - 2, GH - 2, '#2d68a8');
  reelRect(ctx, 2, 1, GW - 4, 1, '#5fa8e8');
  reelRect(ctx, 1, 2, 1, GH - 4, '#5fa8e8');
  reelRect(ctx, 2, GH - 2, GW - 4, 1, '#1e4f86');
  reelRect(ctx, GW - 2, 2, 1, GH - 4, '#1e4f86');

  // Janela do rolo (fundo escuro)
  const wx = 12, wy = 4, ww = GW - 24, wh = GH - 8;
  reelRect(ctx, wx, wy, ww, wh, '#0b1730');
  ctx.save();
  ctx.beginPath();
  ctx.rect(wx * REEL_PX, wy * REEL_PX, ww * REEL_PX, wh * REEL_PX);
  ctx.clip();

  // O prêmio k fica no meio menos (k - reelPos) linhas: quando reelPos
  // sobe, os prêmios descem. A posição anda de pixel em pixel do desenho.
  const rowPx = REEL_ROW / REEL_PX; // 20 pixels do desenho por prêmio
  const midY = GH / 2;
  const base = Math.floor(reelPos);
  const half = Math.ceil(REEL_VISIBLE / 2) + 1;
  for (let k = base - half; k <= base + half; k++) {
    const i = ((k % N) + N) % N;
    const slice = WHEEL_SLICES[i];
    const y = Math.round(midY - (k - reelPos) * rowPx - rowPx / 2);
    const color = sliceColor(slice, i);
    reelBox(ctx, wx + 3, y + 1, ww - 6, rowPx - 2, {
      outline: reelShade(color, 0.3), top: color, bottom: reelShade(color, 0.78), light: reelShade(color, 1.45),
    });
    reelText(ctx, slice.label, W / 2, (y + rowPx / 2) * REEL_PX + 1, '#ffffff', reelShade(color, 0.25));
  }

  // Sombra em faixas (em vez de degradê): o rolo parece um cilindro.
  const bands = [0.7, 0.5, 0.3, 0.15];
  bands.forEach((a, b) => {
    ctx.fillStyle = `rgba(5, 10, 25, ${a})`;
    ctx.fillRect(wx * REEL_PX, (wy + b * 5) * REEL_PX, ww * REEL_PX, 5 * REEL_PX);
    ctx.fillRect(wx * REEL_PX, (wy + wh - (b + 1) * 5) * REEL_PX, ww * REEL_PX, 5 * REEL_PX);
  });
  ctx.restore();

  // Moldura da janela (contorno escuro com luz embaixo, "afundada")
  reelRect(ctx, wx - 1, wy - 1, ww + 2, 1, '#081428');
  reelRect(ctx, wx - 1, wy, 1, wh, '#081428');
  reelRect(ctx, wx + ww, wy, 1, wh, '#3a7ccc');
  reelRect(ctx, wx - 1, wy + wh, ww + 2, 1, '#3a7ccc');

  // Faixa do prêmio sorteado: moldura dourada em degraus (2 tons)
  const sy = midY - rowPx / 2;
  const sx = wx + 1, sw = ww - 2;
  reelRect(ctx, sx + 1, sy - 1, sw - 2, 2, '#5a3a00');
  reelRect(ctx, sx + 1, sy + rowPx - 1, sw - 2, 2, '#5a3a00');
  reelRect(ctx, sx - 1, sy + 1, 2, rowPx - 2, '#5a3a00');
  reelRect(ctx, sx + sw - 1, sy + 1, 2, rowPx - 2, '#5a3a00');
  reelRect(ctx, sx + 1, sy, sw - 2, 1, '#ffd84a');
  reelRect(ctx, sx + 1, sy + rowPx - 1, sw - 2, 1, '#e8a020');
  reelRect(ctx, sx, sy + 1, 1, rowPx - 2, '#ffd84a');
  reelRect(ctx, sx + sw - 1, sy + 1, 1, rowPx - 2, '#e8a020');

  // Setas vermelhas dos dois lados, no gabinete
  reelArrow(ctx, 4, midY, 1);
  reelArrow(ctx, GW - 5, midY, -1);
}

// Posição do rolo que deixa o prêmio `index` na faixa do meio, sempre
// descendo pelo menos `minRows` prêmios.
function targetReelFor(index, minRows = REEL_MIN_ROWS) {
  const N = WHEEL_SLICES.length;
  let target = Math.floor(reelPos) + minRows;
  target += (((index - target) % N) + N) % N;
  return target;
}

function animateSpin(target, onDone, seconds = WHEEL_SPIN_SECONDS) {
  const from = reelPos;
  const start = performance.now();
  function step(now) {
    const t = Math.min(1, (now - start) / (seconds * 1000));
    const ease = 1 - Math.pow(1 - t, 4); // desacelera no final
    reelPos = from + (target - from) * ease;
    drawWheel();
    if (t < 1) requestAnimationFrame(step);
    else {
      reelPos = target % WHEEL_SLICES.length;
      drawWheel();
      onDone();
    }
  }
  requestAnimationFrame(step);
}

function showWheelResult(result) {
  if (result.hero) {
    const notes = {
      [HeroPlace.HEROIS]: 'Você ganhou um herói! Ele já está no mapa trabalhando.',
      [HeroPlace.DEPOSITO]: `Você ganhou um herói! Como você já tem ${HERO_LIMIT}, ele foi para o Depósito na aba Heróis.`,
      [HeroPlace.LIBERTAR]: 'Você ganhou um herói! Como o Depósito está cheio, ele ficou esperando em "Libertar" na aba Heróis.',
    };
    showHeroPopup(result.hero, 'Roleta da Sorte!', notes[result.place]);
    return;
  }
  const won = result.slice.type !== WheelPrize.VAZIO;
  $('wheel-result-title').textContent = won ? 'Você ganhou!' : 'Não foi dessa vez...';
  let body = '<p>Ganhou nada. Tente de novo no próximo giro!</p>';
  if (result.coins > 0) body = `<div class="price"><span class="coin"></span> +${result.coins.toLocaleString('pt-BR')} moedas</div>`;
  else if (result.coupon) body = `<div class="price">🎟️ Cupom de ${result.coupon}%</div><p class="muted">Desconto na compra de heróis (Loja).</p>`;
  else if (result.perks) body = `<div class="price">⬆ +${result.perks} Perks de Upgrade</div><p class="muted">Upgrades grátis no Banco de Heróis.</p>`;
  else if (result.spins) body = `<div class="price">🎡 +${result.spins} giros</div><p class="muted">Giros extras da Roleta.</p>`;
  else if (result.essence) body = `<div class="price">${essenceIcon()} +${fmtEssence(result.essence)} Essências</div><p class="muted">Uma moeda nova; o uso dela chega em breve.</p>`;
  $('wheel-result-body').innerHTML = body;
  $('wheel-result-modal').classList.add('open');
}

function renderWheelPanel() {
  const can = game.wheel.canSpin();
  const daily = game.wheel.hasDailySpin();
  const extra = game.wheel.extraSpins;
  const btn = $('wheel-spin');
  btn.disabled = !can || wheelSpinning;
  // Girar tudo: aparece com 2 ou mais giros; durante o giro automático vira "Parar".
  const all = $('wheel-spin-all');
  const spins = game.wheel.spinsAvailable();
  all.hidden = !autoSpin && spins < 2;
  all.disabled = autoSpin ? autoSpin.stop : wheelSpinning;
  all.textContent = autoSpin ? (autoSpin.stop ? 'Parando...' : `Parar (${autoSpin.results.length} girados · faltam ${spins})`) : `Girar tudo (${spins})`;
  btn.textContent = wheelSpinning ? 'Girando...'
    : daily ? 'Girar (grátis)' : extra > 0 ? `Girar (giro extra · ${extra})` : 'Já girou hoje';
  const extraText = extra > 0 ? ` + ${extra} giro${extra > 1 ? 's' : ''} extra${extra > 1 ? 's' : ''}` : '';
  if (daily) {
    $('wheel-status').textContent = `Você tem 1 giro gratuito hoje${extraText}.`;
  } else if (extra > 0) {
    $('wheel-status').textContent = `Você tem ${extra} giro${extra > 1 ? 's' : ''} extra${extra > 1 ? 's' : ''}.`;
  } else {
    const s = secondsUntilMidnight();
    const hh = String(Math.floor(s / 3600)).padStart(2, '0');
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    $('wheel-status').textContent = `Próximo giro em ${hh}:${mm}:${ss}`;
  }
}

$('wheel-spin').addEventListener('click', () => {
  if (wheelSpinning) return;
  const result = game.spinWheel();
  if (!result) return;
  saveGame(game); // salva na hora: recarregar a página não dá outro giro
  wheelSpinning = true;
  renderWheelPanel();
  animateSpin(targetReelFor(result.index), () => {
    wheelSpinning = false;
    renderPanels();
    showWheelResult(result);
  });
});

// ---------- Girar tudo (0.9.9a) ----------
// Gira todos os giros disponíveis seguidos, com um giro curto, sem precisar
// clicar. No fim mostra o resumo (moedas somadas e heróis ganhos).
const AUTO_SPIN_SECONDS = 0.9;

function autoSpinNext() {
  if (!autoSpin) return;
  const result = !autoSpin.stop && game.spinWheel();
  if (!result) { finishAutoSpin(); return; }
  saveGame(game);
  autoSpin.results.push(result);
  wheelSpinning = true;
  renderWheelPanel();
  animateSpin(targetReelFor(result.index, REEL_AUTO_ROWS), () => {
    wheelSpinning = false;
    renderPanels();
    autoSpinNext();
  }, AUTO_SPIN_SECONDS);
}

function finishAutoSpin() {
  const results = autoSpin.results;
  autoSpin = null;
  wheelSpinning = false;
  renderPanels();
  if (!results.length) return;
  const sum = (k) => results.reduce((s, r) => s + (r[k] || 0), 0);
  const coins = sum('coins');
  const heroes = results.filter((r) => r.hero);
  const empty = results.filter((r) => r.slice.type === WheelPrize.VAZIO).length;
  const coupons = {};
  for (const r of results) if (r.coupon) coupons[r.coupon] = (coupons[r.coupon] || 0) + 1;
  const extras = [
    ...Object.keys(coupons).map((d) => `🎟️ ${coupons[d]}x cupom ${d}%`),
    sum('perks') ? `⬆ +${sum('perks')} Perks de Upgrade` : '',
    sum('spins') ? `🎡 +${sum('spins')} giros` : '',
    sum('essence') ? `${essenceIcon()} +${fmtEssence(sum('essence'))} Essências` : '',
  ].filter(Boolean);
  $('wheel-result-title').textContent = `${results.length} giros!`;
  $('wheel-result-body').innerHTML = `
    <div class="price"><span class="coin"></span> +${coins.toLocaleString('pt-BR')} moedas</div>
    ${extras.length ? `<p>${extras.join(' · ')}</p>` : ''}
    <p class="muted">${results.length - empty} prêmio(s) · ${empty}x Ganhou Nada · ${heroes.length} herói(s)</p>
    ${heroes.length ? `<div class="result-list">${heroes.map(({ hero: h, place }) => `
      <div class="result-row">${heroPortrait(h)}
        <span class="rarity-pill" style="background:${rarityColor(h.rarity)}">${rarityIcon(h.rarity)}${h.rarity}</span>
        <b>${h.name}</b>${PLACE_LABELS[place] ? `<span class="badge">${PLACE_LABELS[place]}</span>` : ''}
      </div>`).join('')}</div>` : ''}`;
  $('wheel-result-modal').classList.add('open');
}

$('wheel-spin-all').addEventListener('click', () => {
  if (autoSpin) { autoSpin.stop = true; renderWheelPanel(); return; }
  if (wheelSpinning || game.wheel.spinsAvailable() < 1) return;
  autoSpin = { results: [], stop: false };
  autoSpinNext();
});

$('wheel-result-ok').addEventListener('click', () => $('wheel-result-modal').classList.remove('open'));

$('wheel-reset').addEventListener('click', () => {
  game.wheel.lastSpinDay = null; // admin: libera o giro de hoje
  renderPanels();
});

drawWheel();
