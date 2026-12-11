// Aba Roleta: desenho da roda, giro animado e resultado.
// Usa `game`, `$`, `renderPanels` e `showHeroPopup` do main.js.

const wheelCanvas = $('wheel');
const wheelCtx = wheelCanvas.getContext('2d');
const WHEEL_SPIN_SECONDS = 4.5;
const WHEEL_EXTRA_TURNS = 5;
const SLICE_ANGLE = (Math.PI * 2) / WHEEL_SLICES.length;

const SLICE_COLORS = {
  vazio: ['#2f3245', '#383b52'],
  moedas5: '#c99a1e',
  moedas10: '#e8b923',
  moedas50: '#ff9f43',
  moedas150: '#3fd0c9',
  superLendario: rarityColor('Super Lendário'),
};

let wheelRotation = 0;   // rotação atual da roda (radianos, sentido horário)
let wheelSpinning = false;
let autoSpin = null;      // Girar tudo em andamento: { results: [], stop }

function sliceColor(slice, i) {
  if (slice.type === WheelPrize.VAZIO) return SLICE_COLORS.vazio[i % 2];
  if (slice.type === WheelPrize.MOEDAS) {
    if (slice.amount >= 150) return SLICE_COLORS.moedas150;
    if (slice.amount >= 50) return SLICE_COLORS.moedas50;
    return slice.amount >= 10 ? SLICE_COLORS.moedas10 : SLICE_COLORS.moedas5;
  }
  return SLICE_COLORS.superLendario;
}

function drawWheel() {
  const size = wheelCanvas.width;
  const c = size / 2;
  const r = c - 12;
  const ctx = wheelCtx;
  ctx.clearRect(0, 0, size, size);

  // Fatias: a fatia i começa em i * SLICE_ANGLE a partir do topo (sentido horário)
  WHEEL_SLICES.forEach((slice, i) => {
    const start = wheelRotation + i * SLICE_ANGLE - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.arc(c, c, r, start, start + SLICE_ANGLE);
    ctx.closePath();
    ctx.fillStyle = sliceColor(slice, i);
    ctx.fill();
    ctx.strokeStyle = '#1b1c26';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Texto da fatia
    ctx.save();
    ctx.translate(c, c);
    const mid = start + SLICE_ANGLE / 2;
    // No lado esquerdo da roda, gira o texto 180° para não ficar de cabeça para baixo
    const flip = Math.cos(mid) < 0;
    ctx.rotate(flip ? mid + Math.PI : mid);
    ctx.textAlign = flip ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    const isEmpty = slice.type === WheelPrize.VAZIO;
    ctx.fillStyle = isEmpty ? 'rgba(255,255,255,0.45)' : '#111';
    // 32 fatias finas: texto curto (o número de moedas; "S. Lendário" no herói)
    ctx.font = `bold ${slice.type === WheelPrize.MOEDAS ? 14 : 11}px system-ui, sans-serif`;
    const text = slice.label;
    ctx.fillText(text, flip ? -(r - 12) : r - 12, 0);
    ctx.restore();
  });

  // Borda e centro
  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#e8b923';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c, c, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#262838';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.stroke();

  // Ponteiro no topo
  ctx.beginPath();
  ctx.moveTo(c - 14, 2);
  ctx.lineTo(c + 14, 2);
  ctx.lineTo(c, 30);
  ctx.closePath();
  ctx.fillStyle = '#ff5252';
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.stroke();
}

// Rotação que deixa o centro da fatia `index` embaixo do ponteiro.
function targetRotationFor(index, turns = WHEEL_EXTRA_TURNS) {
  const twoPi = Math.PI * 2;
  const base = -(index + 0.5) * SLICE_ANGLE;
  // Pequena variação para não parar sempre no meio exato da fatia
  const jitter = (Math.random() - 0.5) * SLICE_ANGLE * 0.6;
  let target = base + jitter;
  // Sempre gira para frente, com voltas extras
  while (target < wheelRotation) target += twoPi;
  return target + turns * twoPi;
}

function animateSpin(target, onDone, seconds = WHEEL_SPIN_SECONDS) {
  const from = wheelRotation;
  const start = performance.now();
  function step(now) {
    const t = Math.min(1, (now - start) / (seconds * 1000));
    const ease = 1 - Math.pow(1 - t, 4); // desacelera no final
    wheelRotation = from + (target - from) * ease;
    drawWheel();
    if (t < 1) requestAnimationFrame(step);
    else {
      wheelRotation %= Math.PI * 2;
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
  $('wheel-result-title').textContent = result.coins > 0 ? 'Você ganhou!' : 'Não foi dessa vez...';
  $('wheel-result-body').innerHTML = result.coins > 0
    ? `<div class="price"><span class="coin"></span> +${result.coins} moedas</div>`
    : '<p>A roleta parou no vazio. Volte amanhã para girar de novo!</p>';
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
  animateSpin(targetRotationFor(result.index), () => {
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
  animateSpin(targetRotationFor(result.index, 1), () => {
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
  const coins = results.reduce((sum, r) => sum + r.coins, 0);
  const heroes = results.filter((r) => r.hero);
  const empty = results.filter((r) => !r.coins && !r.hero).length;
  $('wheel-result-title').textContent = `${results.length} giros!`;
  $('wheel-result-body').innerHTML = `
    <div class="price"><span class="coin"></span> +${coins.toLocaleString('pt-BR')} moedas</div>
    <p class="muted">${results.length - empty - heroes.length} com moedas · ${empty} vazio(s) · ${heroes.length} herói(s)</p>
    ${heroes.length ? `<div class="result-list">${heroes.map(({ hero: h, place }) => `
      <div class="result-row">${heroPortrait(h)}
        <span class="rarity-pill" style="background:${rarityColor(h.rarity)}">${h.rarity}</span>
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
