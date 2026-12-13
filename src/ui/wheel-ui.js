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

// Rolo de jackpot (0.9.51): os prêmios descem numa coluna, de cima para
// baixo, e o prêmio sorteado para na faixa do meio, entre as setas.
const REEL_ROW = 60;          // altura de cada prêmio no rolo (px do canvas)
const REEL_VISIBLE = 5;       // prêmios visíveis (o do meio é o sorteado)
const REEL_MIN_ROWS = 150;    // giro normal: desce pelo menos isso de prêmios
const REEL_AUTO_ROWS = 24;    // Girar tudo: giro curto

let reelPos = 0;              // prêmio na faixa do meio (fracionado durante o giro)

// Cor do texto: escuro em fundos claros, branco nos outros.
function reelTextColor(hex) {
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.72 ? '#1d1b2c' : '#ffffff';
}

function drawWheel() {
  const ctx = wheelCtx;
  const W = wheelCanvas.width, H = wheelCanvas.height;
  const N = WHEEL_SLICES.length;
  const cy = H / 2;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#1b1d2c';
  ctx.fillRect(0, 0, W, H);

  // O prêmio k fica em y = meio - (k - reelPos) * altura: quando reelPos
  // sobe, os prêmios descem.
  const base = Math.floor(reelPos);
  const half = Math.ceil(REEL_VISIBLE / 2) + 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '30px "Jersey 15", system-ui, sans-serif';
  for (let k = base - half; k <= base + half; k++) {
    const i = ((k % N) + N) % N;
    const slice = WHEEL_SLICES[i];
    const y = cy - (k - reelPos) * REEL_ROW - REEL_ROW / 2;
    const color = sliceColor(slice, i);
    ctx.fillStyle = color;
    ctx.fillRect(34, y + 3, W - 68, REEL_ROW - 6);
    // Luz em cima e sombra embaixo (estilo pixel)
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(34, y + 3, W - 68, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(34, y + REEL_ROW - 7, W - 68, 4);
    const text = reelTextColor(color);
    if (text === '#ffffff') {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillText(slice.label, W / 2 + 2, y + REEL_ROW / 2 + 2);
    }
    ctx.fillStyle = text;
    ctx.fillText(slice.label, W / 2, y + REEL_ROW / 2);
  }

  // Sombra em cima e embaixo: o rolo parece um cilindro
  const fade = ctx.createLinearGradient(0, 0, 0, H);
  fade.addColorStop(0, 'rgba(10,10,20,0.85)');
  fade.addColorStop(0.32, 'rgba(10,10,20,0)');
  fade.addColorStop(0.68, 'rgba(10,10,20,0)');
  fade.addColorStop(1, 'rgba(10,10,20,0.85)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, W, H);

  // Faixa do meio (prêmio sorteado) com moldura dourada
  ctx.strokeStyle = '#ffd84a';
  ctx.lineWidth = 4;
  ctx.strokeRect(30, cy - REEL_ROW / 2, W - 60, REEL_ROW);
  // Setas dos dois lados
  ctx.fillStyle = '#ff5252';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  for (const [x0, x1] of [[4, 28], [W - 4, W - 28]]) {
    ctx.beginPath();
    ctx.moveTo(x0, cy - 14);
    ctx.lineTo(x1, cy);
    ctx.lineTo(x0, cy + 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Moldura do rolo
  ctx.strokeStyle = '#e8b923';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);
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
