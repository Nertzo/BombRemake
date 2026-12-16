// Avisos no canto da tela, moeda voando até a carteira e animação de cartas da compra.
// (Parte do antigo main.js, dividido na 0.9.29. Veja docs/ARQUITETURA.md.)

// ---------- Avisos (recompensas de mapas e missões) ----------

const TOAST_SECONDS = 6;

function showToast(text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  $('toasts').appendChild(el);
  // No celular, no máximo 3 avisos ao mesmo tempo (os mais antigos saem).
  const max = document.body.classList.contains('mobile') ? 3 : 6;
  const all = $('toasts').children;
  while (all.length > max) all[0].remove();
  setTimeout(() => el.remove(), TOAST_SECONDS * 1000);
}

// Menu do herói selecionado no mapa: status e habilidades.
function renderHeroDetail() {
  const h = game.heroes.find((x) => x.id === selectedId);
  if (!h) {
    setHTML('hero-detail', '');
    $('hero-detail').hidden = true;
    return;
  }
  $('hero-detail').hidden = false;
  const s = h.stats;
  const maxEnergy = heroMaxEnergy(h);
  const energyPct = (100 * h.energy) / maxEnergy;
  const abilities = [...h.abilities].map((a) => `<li>${abilityIcon(a)} <b>${a}</b> <span class="muted">· ${ABILITY_DESCRIPTIONS[a] || ''}</span></li>`).join('');
  setHTML('hero-detail', `
    <div class="hero-detail-head">
      ${heroPortrait(h, 'hero-portrait big')}
      <b>${h.name}</b> <span class="rarity" style="color:${rarityColor(h.rarity)}">${rarityIcon(h.rarity)}${h.rarity}</span> <span class="badge">Nv. ${h.level}</span>
      <button class="secondary detail-close" data-act="close-detail" data-id="${h.id}" aria-label="Fechar">✕</button>
    </div>
    <div class="muted">${heroStatus(h)}</div>
    <div class="detail-stats">
      <span>${statIcon('poder')}<b>${statText(h, 'poder')}</b></span>
      <span>${statIcon('velocidade')}<b>${statText(h, 'velocidade')}</b></span>
      <span>${statIcon('estamina')}<b>${statText(h, 'estamina')}</b></span>
      <span>${statIcon('bombas')}<b>${heroBombCount(h)}</b></span>
      <span>${statIcon('distancia')}<b>${heroBombRange(h)}</b></span>
      <span>Bombas disponíveis <b>${heroBombCount(h) - h.activeBombs}/${heroBombCount(h)}</b></span>
    </div>
    <div class="bar energy ${energyPct < LOW_ENERGY_PERCENT ? 'low' : ''}"><div style="width:${energyPct}%"></div></div>
    <div class="stats"><span class="ico-battery"></span>Bateria ${fmt(h.energy)}/${maxEnergy}</div>
    <div class="detail-abilities-title">Habilidades (${h.abilities.size})</div>
    <ul class="detail-abilities">${abilities || '<li class="muted">Nenhuma</li>'}</ul>`);
}

// ---------- Moeda voando do baú até a carteira (0.9.6v) ----------

const MAX_FLYING_COINS = 24;
let flyingCoins = 0;

function drainCoinDrops() {
  const drops = game.coinDrops.splice(0);
  if (activeTab !== 'mapa' || document.hidden) return;
  const target = document.querySelector('.wallet .coin');
  if (!target) return;
  const rect = canvas.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (!rect.width || !to.width) return;
  for (const d of drops) {
    if (flyingCoins >= MAX_FLYING_COINS) break;
    // Coordenadas da tela -> CSS da página (resolução do PC muda o zoom).
    const z = uiZoom;
    const x0 = (rect.left + ((d.x + 0.5) / game.map.cols) * rect.width) / z;
    const y0 = (rect.top + ((d.y + 0.5) / game.map.rows) * rect.height) / z;
    const x1 = (to.left + to.width / 2) / z;
    const y1 = (to.top + to.height / 2) / z;
    const coin = document.createElement('img');
    coin.src = ICONS.coinFly;
    coin.className = 'coin-fly';
    coin.style.left = `${x0}px`;
    coin.style.top = `${y0}px`;
    document.body.appendChild(coin);
    flyingCoins++;
    const dx = x1 - x0;
    const dy = y1 - y0;
    // sobe um pouco e faz uma curva até a carteira
    const anim = coin.animate([
      { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0.4 },
      { transform: 'translate(-50%, -50%) translate(0px, -22px) scale(1.15)', opacity: 1, offset: 0.18 },
      { transform: `translate(-50%, -50%) translate(${dx * 0.45}px, ${dy * 0.45 - 60}px) scale(1)`, offset: 0.55 },
      { transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(0.7)`, opacity: 0.9 },
    ], { duration: 850 + Math.random() * 200, easing: 'cubic-bezier(0.45, 0, 0.55, 1)' });
    anim.onfinish = () => {
      coin.remove();
      flyingCoins--;
      const wallet = document.querySelector('.wallet');
      wallet.classList.remove('bump');
      void wallet.offsetWidth; // reinicia a animação
      wallet.classList.add('bump');
    };
  }
}

// ---------- Loja: animação de cartas ao comprar (0.9.6v) ----------
// As cartas rolam da direita para a esquerda e param na carta do herói
// comprado (com x10/x15, no mais raro). Depois aparecem todas as cartas.

const SUMMON_CARDS = 44;      // cartas na faixa
const SUMMON_WIN_INDEX = 38;  // onde fica a carta sorteada
const SUMMON_SECONDS = 3.4;
let summonAnim = null;

// Carta estilo TCG (0.9.9h): nome em cima (fonte 8 bits, cor da raridade),
// arte com raios na cor da raridade e a raridade embaixo dela, e a caixa
// com os ícones das habilidades. Borda da carta na cor da raridade.
function heroCardTile(h, { extra = '', cls = '', delay = 0 } = {}) {
  return `
    <div class="hcard ${cls}" style="--rc:${rarityColor(h.rarity)};animation-delay:${delay}ms">
      <div class="hcard-name">${heroBaseName(h).toUpperCase()}</div>
      <div class="hcard-art">${heroPortrait(h, 'hcard-img')}<div class="hcard-rarity">${rarityIcon(h.rarity)}${h.rarity}</div>${extra}</div>
      <div class="hcard-abilities">${abilityIcons(h)}</div>
    </div>`;
}

// Herói "de vitrine" (cartas que só rolam na animação e no carrossel):
// habilidades sorteadas no número da raridade, só para o visual.
function showcaseHero(name, rarity) {
  return { name, heroName: name, rarity, abilities: fillAbilities([], RARITY_DEFS[rarity].abilityCount, Math.random) };
}

function playSummon(results) {
  const sorted = [...results].sort((a, b) => Rarity.indexOf(b.hero.rarity) - Rarity.indexOf(a.hero.rarity));
  const winner = sorted[0].hero;
  const cards = [];
  for (let i = 0; i < SUMMON_CARDS; i++) {
    if (i === SUMMON_WIN_INDEX) cards.push(heroCardTile(winner));
    else cards.push(heroCardTile(showcaseHero(randomHeroName(), rollRarity())));
  }
  const track = $('summon-track');
  track.innerHTML = cards.join('');
  $('summon-title').textContent = results.length === 1 ? 'Comprando herói...' : `Comprando ${results.length} heróis...`;
  $('summon-grid').innerHTML = '';
  $('summon-note').textContent = '';
  $('summon-skip').hidden = false;
  $('summon-ok').hidden = true;
  $('summon-modal').classList.add('open');

  // Posição final: centro da carta sorteada no centro da janela (com uma
  // pequena variação para não parar sempre no meio exato).
  const win = track.children[SUMMON_WIN_INDEX];
  const view = $('summon-window').clientWidth;
  const center = win.offsetLeft + win.offsetWidth / 2;
  const jitter = (Math.random() - 0.5) * win.offsetWidth * 0.5;
  const end = view / 2 - center + jitter;
  summonAnim = track.animate([
    { transform: `translateX(${view}px)` },
    { transform: `translateX(${end}px)` },
  ], { duration: SUMMON_SECONDS * 1000, easing: 'cubic-bezier(0.1, 0.7, 0.15, 1)', fill: 'forwards' });
  summonAnim.onfinish = () => finishSummon(results, sorted, win);
}

function finishSummon(results, sorted, win) {
  summonAnim = null;
  win.classList.add('win');
  $('summon-title').textContent = results.length === 1 ? 'Herói comprado!' : `${results.length} heróis comprados!`;
  const inDepot = results.filter((r) => r.place === HeroPlace.DEPOSITO).length;
  const notes = [];
  if (results.length - inDepot > 0) notes.push(`${results.length - inDepot} no Banco de Heróis`);
  if (inDepot > 0) notes.push(`${inDepot} no Depósito de Heróis`);
  $('summon-note').textContent = `${notes.join(' · ')}.`;
  if (results.length > 1) {
    $('summon-grid').innerHTML = sorted.map(({ hero: h }, i) =>
      heroCardTile(h, { extra: `<div class="hcard-id">#${h.id}</div>`, cls: 'small reveal', delay: i * 60 })).join('');
  }
  $('summon-skip').hidden = true;
  $('summon-ok').hidden = false;
}

// ---------- Abrir caixas do Modo Aventura (1.0.0) ----------
// A mesma roleta da compra de heróis, com cartas de item. Para na carta do
// item mais raro aberto (abrindo 1 caixa ou todas de uma vez).

function itemCardTile(item, { cls = '', delay = 0, guaranteed = false } = {}) {
  const kind = item.kind === ItemKind.ARTEFATO ? 'Artefato' : ITEM_SLOT_LABELS[item.slot];
  return `
    <div class="hcard icard ${cls}${guaranteed ? ' guaranteed' : ''}" style="--rc:${rarityColor(item.rarity)};animation-delay:${delay}ms">
      <div class="hcard-name">${itemName(item).toUpperCase()}</div>
      <div class="hcard-art">${itemSpriteHTML(item, 'hcard-img item-sprite')}<div class="hcard-rarity">${rarityIcon(item.rarity)}${item.rarity}</div></div>
      <div class="hcard-abilities icard-kind">${kind}</div>
    </div>`;
}

function playLootBoxRoll(res) {
  const sorted = [...res.items].sort((a, b) => Rarity.indexOf(b.rarity) - Rarity.indexOf(a.rarity));
  const winner = sorted[0];
  const cards = [];
  for (let i = 0; i < SUMMON_CARDS; i++) {
    if (i === SUMMON_WIN_INDEX) cards.push(itemCardTile(winner));
    else cards.push(itemCardTile(advRandomItem(advRollItemRarity(Math.random), Math.random)));
  }
  const track = $('summon-track');
  track.innerHTML = cards.join('');
  const nBoxes = res.boxes.length;
  $('summon-title').textContent = nBoxes === 1 ? 'Abrindo caixa...' : `Abrindo ${nBoxes} caixas...`;
  $('summon-grid').innerHTML = '';
  $('summon-note').textContent = '';
  $('summon-skip').hidden = false;
  $('summon-ok').hidden = true;
  $('summon-modal').classList.add('open');
  const win = track.children[SUMMON_WIN_INDEX];
  const view = $('summon-window').clientWidth;
  const center = win.offsetLeft + win.offsetWidth / 2;
  const jitter = (Math.random() - 0.5) * win.offsetWidth * 0.5;
  summonAnim = track.animate([
    { transform: `translateX(${view}px)` },
    { transform: `translateX(${view / 2 - center + jitter}px)` },
  ], { duration: SUMMON_SECONDS * 1000, easing: 'cubic-bezier(0.1, 0.7, 0.15, 1)', fill: 'forwards' });
  summonAnim.onfinish = () => {
    summonAnim = null;
    win.classList.add('win');
    $('summon-title').textContent = `${res.items.length} item(ns) de ${nBoxes} caixa(s)!`;
    const notes = [`${res.stored.length} no Inventário`];
    if (res.recycled.length) notes.push(`Inventário cheio: ${res.recycled.length} reciclado(s) em +${fmtN(res.essence)} Essências`);
    if (res.guaranteed.size) notes.push('contorno dourado = raridade garantida');
    $('summon-note').textContent = `${notes.join(' · ')}.`;
    if (res.items.length > 1) {
      $('summon-grid').innerHTML = sorted.map((it, i) =>
        itemCardTile(it, { cls: 'small reveal', delay: Math.min(i, 40) * 40, guaranteed: res.guaranteed.has(it) })).join('');
    }
    $('summon-skip').hidden = true;
    $('summon-ok').hidden = false;
  };
}

$('summon-skip').addEventListener('click', () => { if (summonAnim) summonAnim.finish(); });
$('summon-ok').addEventListener('click', () => $('summon-modal').classList.remove('open'));

function drainEvents() {
  for (const ev of game.events.splice(0)) showToast(ev.text);
}
