const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);
// Ícone de moeda em pixel art (sprites.js) para todos os .coin da interface
document.documentElement.style.setProperty('--coin-icon', `url(${ICONS.coin})`);
document.documentElement.style.setProperty('--essence-icon', `url(${ICONS.essence})`);
// Essência (0.9.10): ícone e formato (duas casas, como as moedas).
const essenceIcon = () => '<span class="essence"></span>';
const fmtEssence = (v) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const speedSelect = $('speed');

const PANEL_REFRESH_SECONDS = 0.25;

// Continua o jogo salvo no navegador; se não houver, começa um novo.
let game = loadGame();
let starterHero = null;
if (!game) {
  game = new Game();
  // Início do jogo: 1 herói gratuito, com a mesma tabela de raridade da Loja.
  starterHero = game.addHero(randomHero());
  saveGame(game);
}

let hover = null;
let selectedId = null;
let paused = false;
let offlineRunning = false; // calculando o progresso offline (o jogo normal espera)
let activeTab = 'mapa';

canvas.width = game.map.cols * TILE_SIZE;
canvas.height = game.map.rows * TILE_SIZE;

const fmt = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

// ---------- Versão Desktop / Mobile ----------
// O layout se adapta sozinho: body.mobile em telas estreitas (celular, ou
// tablet em pé) e body.desktop no resto. Muda na hora se a tela girar ou a
// janela for redimensionada. O CSS de cada versão fica no index.html.
// Celular deitado (tela baixa com toque) também usa a versão Mobile.
const MOBILE_QUERY = window.matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1024px) and (orientation: portrait), (pointer: coarse) and (max-height: 500px)');
function applyLayout() {
  const mobile = MOBILE_QUERY.matches;
  document.body.classList.toggle('mobile', mobile);
  document.body.classList.toggle('desktop', !mobile);
  if (typeof applyResolution === 'function') applyResolution();
}

// Resolução de tela (0.9.27, só no PC): o jogo é desenhado como se a tela
// tivesse a resolução escolhida e depois ajustado à janela (zoom da página).
// SD deixa tudo maior; QHD deixa tudo menor e com mais espaço. "Automática"
// é o tamanho normal (sem zoom). No celular não vale (zoom 1).
const RESOLUTION_STORAGE_KEY = 'bomber-idle-resolution';
const RESOLUTIONS = { auto: null, sd: [720, 480], hd: [1280, 720], fhd: [1920, 1080], qhd: [2560, 1440] };
let resolutionChoice = 'auto';
let uiZoom = 1;
function applyResolution(choice = resolutionChoice) {
  resolutionChoice = choice in RESOLUTIONS ? choice : 'auto';
  const res = RESOLUTIONS[resolutionChoice];
  const mobile = document.body.classList.contains('mobile');
  uiZoom = !res || mobile ? 1 : Math.min(window.innerWidth / res[0], window.innerHeight / res[1]);
  const root = document.documentElement.style;
  root.zoom = uiZoom === 1 ? '' : String(uiZoom);
  // vh/vw também são ampliados pelo zoom: --vh/--vw são 1% da janela já
  // descontado o zoom (o CSS usa var(--vh, 1vh)).
  if (uiZoom === 1) { root.removeProperty('--vh'); root.removeProperty('--vw'); }
  else {
    root.setProperty('--vh', `${window.innerHeight / uiZoom / 100}px`);
    root.setProperty('--vw', `${window.innerWidth / uiZoom / 100}px`);
  }
  document.querySelectorAll('.res-options .theme-option').forEach((b) => b.classList.toggle('active', b.dataset.res === resolutionChoice));
  try { localStorage.setItem(RESOLUTION_STORAGE_KEY, resolutionChoice); } catch { /* só não lembra */ }
}
window.addEventListener('resize', () => applyResolution());
applyLayout();
MOBILE_QUERY.addEventListener('change', applyLayout);

// Mapa no celular: "Mapa inteiro" (cabe na tela) ou "Ampliar" (células
// maiores, arrastando para os lados).
let mapZoomed = false;
$('map-zoom').addEventListener('click', () => {
  mapZoomed = !mapZoomed;
  document.body.classList.toggle('map-zoomed', mapZoomed);
  $('map-zoom').textContent = mapZoomed ? '🔍 Mapa inteiro' : '🔍 Ampliar mapa';
});

// ---------- Abas ----------

// 0.9.20: o mapa é a tela central o tempo todo. As outras abas (Heróis,
// Casa, Loja, Roleta, Rendimento, Renascer) abrem como janelas na frente
// dele. Cada janela ganha a faixa com o título e o botão de fechar.
const POPUP_PAGES = { casa: 'CASA', loja: 'LOJA', roleta: 'ROLETA', rendimento: 'RENDIMENTO', renascer: 'RENASCER' };
for (const [tab, title] of Object.entries(POPUP_PAGES)) {
  const page = $(`page-${tab}`);
  const scroll = document.createElement('div');
  scroll.className = 'pop-scroll';
  while (page.firstChild) scroll.appendChild(page.firstChild);
  const win = document.createElement('div');
  win.className = 'inv-window pop-window';
  win.innerHTML = `<div class="inv-ribbon">${title}</div><button class="inv-close" data-go="mapa" aria-label="Fechar">✕</button>`;
  win.appendChild(scroll);
  page.classList.add('pop-page');
  page.innerHTML = '<div class="inv-backdrop" data-go="mapa"></div>';
  page.appendChild(win);
}

function showTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.page').forEach((p) => p.classList.toggle('active', p.id === `page-${tab}` || p.id === 'page-mapa'));
  renderPanels();
}

// Menu no canto inferior direito: abre e fecha pela seta (lembra a escolha).
const DOCK_KEY = 'bomber-idle-dock-open';
function setDockOpen(open) {
  $('dock').classList.toggle('open', open);
  $('dock-toggle').setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  try { localStorage.setItem(DOCK_KEY, open ? '1' : '0'); } catch (e) { /* sem localStorage */ }
}
setDockOpen((() => { try { return localStorage.getItem(DOCK_KEY) === '1'; } catch (e) { return false; } })());
$('dock-toggle').addEventListener('click', () => setDockOpen(!$('dock').classList.contains('open')));

document.querySelector('nav').addEventListener('click', (e) => {
  const btn = e.target.closest('.tab');
  if (!btn) return;
  // Clicar de novo na aba aberta fecha a janela e volta para o mapa.
  showTab(btn.dataset.tab === activeTab ? 'mapa' : btn.dataset.tab);
});

// ---------- Textos ----------

function describeCell(x, y) {
  const parts = [`(${x}, ${y})`];
  const obj = game.map.getObject(x, y);
  if (!obj) parts.push('Vazio');
  else {
    const def = getObjectDef(obj.type);
    if (obj.type === ObjectType.DESTRUTIVO) parts.push(obj.type, 'Qualquer explosão destrói');
    else parts.push(obj.type, def.destructible ? `Vida ${fmt(obj.hp)}/${obj.maxHp}` : 'Indestrutível');
    if (def.coins) parts.push(`Drop ${def.coins.toLocaleString('pt-BR')} moeda(s)`);
  }
  const bomb = game.bombAt(x, y);
  if (bomb) parts.push(`Bomba de ${bomb.owner.name} (${bomb.timer.toFixed(1)}s, poder ${bomb.power}, distância ${bomb.range})`);
  return parts.join(' · ');
}

// Valor de um atributo com os bônus separados do valor base:
// "12 (+5) (⬆2)" = base 12, +5 da fusão, +2 dos upgrades.
function statText(h, key) {
  const bonus = (h.fusionBonus && h.fusionBonus[key]) || 0;
  const up = (h.upgradeBonus && h.upgradeBonus[key]) || 0;
  const asc = ASCENSION_STATS.includes(key) && h.ascensions ? ' title="Valor base com Ascensão"' : '';
  return `<span${asc}>${heroBaseStat(h, key)}</span>`
    + (bonus ? ` <span class="bonus" title="Bônus de fusão">(+${bonus})</span>` : '')
    + (up ? ` <span class="up-bonus" title="Bônus de upgrade">(⬆${up})</span>` : '');
}

function statsLine(h) {
  return `<span class="stat-pair">${statIcon('poder')}${statText(h, 'poder')}</span> <span class="stat-pair">${statIcon('velocidade')}${statText(h, 'velocidade')}</span>`
    + ` <span class="stat-pair">${statIcon('estamina')}${statText(h, 'estamina')}</span>`
    + ` <span class="stat-pair">${statIcon('bombas')}${h.stats.bombas}</span> <span class="stat-pair">${statIcon('distancia')}${h.stats.distancia}</span>`;
}

function heroStatus(h) {
  if (h.location === HeroLocation.CASA) {
    if (h.energy >= heroMaxEnergy(h)) return 'Na casa · bateria cheia';
    return `Na casa · +${fmt(game.energyPerMinute(h))} energia/min${h.autoRest ? ' · volta sozinho com 100%' : ''}`;
  }
  if (h.location === HeroLocation.RESERVA) {
    if (isBatteryFull(h)) return 'Descanso · bateria cheia';
    return `Descanso · +${fmt(game.energyPerMinute(h))} energia/min${h.autoRest ? ' · volta sozinho com 100%' : ''}`;
  }
  if (h.idle) return h.activeBombs > 0 ? 'Esperando explosão' : 'Sem alvos';
  if (h.waitingBomb) return 'Esperando bomba';
  return 'Trabalhando';
}

// action / actions: botão(ões) opcionais { label, act, cls, disabled } dentro do cartão
function heroCard(h, { full = true, clickable = false, action = null, actions = null } = {}) {
  const buttons = actions || (action ? [action] : []);
  const s = h.stats;
  const maxEnergy = heroMaxEnergy(h);
  const energyPct = (100 * h.energy) / maxEnergy;
  const lowEnergy = energyPct < LOW_ENERGY_PERCENT; // barra vermelha abaixo de 20%
  const classes = ['hero', clickable ? 'clickable' : '', h.id === selectedId ? 'selected' : ''].join(' ');
  return `
    <div class="${classes}" data-id="${h.id}">
      <div class="hero-head">
        ${heroPortrait(h)}
        <b>${h.name}</b> <span class="rarity" style="color:${rarityColor(h.rarity)}">${h.rarity}</span>
        <span class="badge" title="Nível máximo: ${heroMaxLevel(h)}">Nv. ${h.level}${h.level >= heroMaxLevel(h) ? ' (máx.)' : `/${heroMaxLevel(h)}`}</span>
        ${starsBadge(h)}
        <span class="status">${heroStatus(h)}</span>
      </div>
      ${full ? `<div class="stats">${statsLine(h)}</div>` : ''}
      <div class="bar energy ${lowEnergy ? 'low' : ''}" title="Energia ${fmt(h.energy)}/${maxEnergy}"><div style="width:${energyPct}%"></div></div>
      <div class="stats"><span class="ico-battery"></span>Bateria ${fmt(h.energy)}/${maxEnergy} · Bombas disponíveis ${s.bombas - h.activeBombs}/${s.bombas}</div>
      ${full ? `<div class="stats">${h.abilities.size ? `<span class="ability-row">${abilityIcons(h)}</span>` : 'Sem habilidades'}</div>` : ''}
      ${buttons.length ? `<div class="hero-actions">${buttons.map((a) =>
        `<button class="${a.cls || ''}" data-act="${a.act}" data-id="${h.id}" ${a.disabled ? 'disabled' : ''}>${a.label}</button>`).join('')}</div>` : ''}
    </div>`;
}

// Botões "Melhorar" e quantidade (0.9.9c). Um clique já melhora, sem
// confirmação. Com Perk grátis que cobre tudo: "Melhora Gratuita".
const qtyLabel = (q) => (q === 'max' ? 'Máximo' : `${q}x`);

// Quantos upgrades o clique vai fazer neste herói e quanto custa.
function upgradePlan(h) {
  const q = game.upgradeQuantity;
  const room = game.upgradeRoom(h);
  const count = q === 'max' ? game.maxUpgrades(h) : Math.min(q, room);
  const free = Math.min(count, game.upgradePerks);
  const coins = game.upgradeCoins(h, count);
  const affordable = q === 'max' ? count > 0 : count > 0 && game.wallet.coins + 1e-9 >= coins;
  return { count, free, coins, affordable, atLimit: room <= 0 };
}

function upgradeAction(h) {
  const p = upgradePlan(h);
  let label;
  if (p.atLimit) label = `Nível máximo (${heroMaxLevel(h)})`;
  else if (p.count > 0 && p.free === p.count) label = p.count > 1 ? `Melhora Gratuita (${p.count}x)` : 'Melhora Gratuita';
  else if (p.free > 0) label = `Melhorar ${p.count}x · ${p.free} grátis + ${p.coins.toLocaleString('pt-BR')} moedas`;
  else if (game.upgradeQuantity === 'max') label = p.count > 0 ? `Melhorar ${p.count.toLocaleString('pt-BR')}x · ${p.coins.toLocaleString('pt-BR')} moedas` : 'Melhorar · sem moedas';
  else label = `Melhorar ${p.count > 1 ? `${p.count}x ` : ''}· ${p.coins.toLocaleString('pt-BR')} moedas`;
  // No nível máximo o botão fica clicável para mostrar o aviso.
  return { label, act: 'upgrade', cls: 'primary', disabled: !p.atLimit && !p.affordable };
}

// Elevação (0.9.9g): Estrelas do herói (0 a 25), cada uma +50 de nível máximo.
// 25 Estrelas em 5 posições (0.9.10): cada conjunto de 5 pinta as posições
// por cima do anterior. Ex.: 7 Estrelas = 2 azuis + 3 douradas.
function starsBadge(h) {
  const n = h.stars || 0;
  let html = '';
  for (let i = 0; i < STARS_PER_SET; i++) {
    const layer = n > i ? Math.floor((n - 1 - i) / STARS_PER_SET) : -1;
    html += layer < 0 ? '<i class="star-empty">★</i>'
      : `<i class="star-set${layer}" style="color:${STAR_SET_COLORS[layer]}">★</i>`;
  }
  const asc = h.ascensions ? ` <span class="asc-badge" title="Ascensão: ${h.ascensions}/${heroAscensionLimit(h)}">✦${h.ascensions}</span>` : '';
  return `<span class="stars" title="Elevação: ${n}/${HERO_MAX_STARS} Estrelas">${html}</span>${asc}`;
}

function elevationAction(h) {
  const cost = heroElevationCost(h);
  if (cost === null) return { label: `Elevação ★${HERO_MAX_STARS}/${HERO_MAX_STARS} · máxima`, act: 'elevate', cls: 'secondary elevate', disabled: true };
  return {
    label: `Elevação ★${(h.stars || 0) + 1} · ${cost.toLocaleString('pt-BR')} moedas`,
    act: 'elevate', cls: 'secondary elevate', disabled: game.wallet.coins + 1e-9 < cost,
  };
}

function doElevate(hero) {
  const cost = heroElevationCost(hero);
  if (cost === null || !game.elevateHero(hero)) return;
  showToast(`★ ${hero.name} recebeu a ${hero.stars}ª Estrela! Nível máximo: ${heroMaxLevel(hero)} · -${cost.toLocaleString('pt-BR')} moedas`);
  saveGame(game);
}

function upgradeQtyAction() {
  return { label: qtyLabel(game.upgradeQuantity), act: 'upgrade-qty', cls: 'secondary qty' };
}

function doUpgrade(hero) {
  if (heroLevelRoom(hero) <= 0) { showMaxLevel(hero); return; }
  const p = upgradePlan(hero);
  if (!p.affordable) return;
  const r = game.upgradeHeroMany(hero, p.count);
  if (!r.done) return;
  const gains = HERO_UPGRADE_STATS.filter((k) => r.gains[k]).map((k) => `${ATTRIBUTES[k].label} +${r.gains[k]}`).join(', ');
  const paid = [r.perksUsed ? `${r.perksUsed} Perk(s)` : '', r.coinsSpent ? `${r.coinsSpent.toLocaleString('pt-BR')} moedas` : ''].filter(Boolean).join(' + ');
  showToast(`⬆ ${hero.name}: ${r.done > 1 ? `${r.done} upgrades, ` : ''}Nv. ${hero.level - r.done} → ${hero.level} · ${gains} · ${paid}${heroLevelRoom(hero) <= 0 ? ' · chegou ao nível máximo' : ''}`);
  saveGame(game);
}

// Botões do Banco de Heróis: Melhorar, Trabalho (vai para o mapa, máx. 10)
// e Descanso (sai do mapa, recarrega a Bateria e libera a vaga).
// O botão do estado atual fica marcado.
const LOW_ENERGY_PERCENT = 20;

function heroTabActions(h) {
  const working = h.location === HeroLocation.MAPA;
  let workLabel = 'Trabalho';
  if (!working && game.isMapFull) workLabel = `Trabalho · mapa cheio (${MAP_ACTIVE_LIMIT})`;
  else if (!working && !hasEnergyForBomb(h)) workLabel = 'Trabalho · sem energia';
  return [
    upgradeAction(h),
    upgradeQtyAction(),
    elevationAction(h),
    { label: workLabel, act: 'to-map', cls: working ? 'toggle on' : 'toggle', disabled: !working && !game.canSendToMap(h) },
    { label: h.location === HeroLocation.CASA ? 'Na casa' : 'Descanso', act: 'to-reserve',
      cls: working ? 'toggle' : 'toggle on', disabled: h.location === HeroLocation.CASA },
  ];
}

const emptyBox = (text) => `<div class="empty">${text}</div>`;

// Banco de Heróis em lista (0.9.17): uma linha por herói, sempre na mesma
// ordem (raridade, depois ordem de chegada), trabalhando ou descansando.
// Carta à esquerda; à direita nome, atributos, habilidades, botões e, por
// último, a barra de energia.
// ---------- Banco de Heróis em pop-up (0.9.20) ----------
// Esquerda: cartas de todos os heróis do Banco (ordem pelo filtro, fixa:
// ninguém pula de lugar ao trabalhar ou descansar). Direita: detalhes do
// herói escolhido, com os botões de Melhorar, Elevação, Trabalho e Descanso.
let bankSelectedId = null;
let bankSort = 'rarity-desc';

function bankCardTile(h) {
  const pct = (100 * h.energy) / heroMaxEnergy(h);
  const step = Math.round(pct / 5) * 5; // a barra muda de 5 em 5% (menos redesenho)
  const where = h.location === HeroLocation.MAPA ? '⛏️' : h.location === HeroLocation.CASA ? '🏠' : '💤';
  return `<div class="inv-tile${h.id === bankSelectedId ? ' selected' : ''}" data-bank-id="${h.id}" style="--rc:${rarityColor(h.rarity)}" title="${h.name} · ${h.rarity}">
    <span class="inv-where">${where}</span>
    <span class="inv-tile-lv">Nv.${h.level}</span>
    ${heroPortrait(h)}
    <span class="inv-tile-name">${h.name}</span>
    <div class="inv-energy${pct < LOW_ENERGY_PERCENT ? ' low' : ''}"><div style="width:${step}%"></div></div>
  </div>`;
}

function bankDetail(h) {
  if (!h) return '<div class="muted">Nenhum herói no Banco.</div>';
  const maxEnergy = heroMaxEnergy(h);
  const energyPct = (100 * h.energy) / maxEnergy;
  const whereLabel = h.location === HeroLocation.MAPA ? '⛏️ No mapa' : h.location === HeroLocation.CASA ? '🏠 Na casa' : '💤 Descanso';
  const abilities = [...h.abilities];
  const st = (k) => `<span class="stat-pair">${statIcon(k)} ${statText(h, k)}</span>`;
  return `
    <div class="bd-head">
      ${heroPortrait(h)}
      <div>
        <div class="bd-name">${h.name}</div>
        <div class="bd-rarity" style="color:${rarityColor(h.rarity)}">${h.rarity}</div>
        <div><span class="badge">Nv. ${h.level}${h.level >= heroMaxLevel(h) ? ' (máx.)' : `/${heroMaxLevel(h)}`}</span> ${starsBadge(h)}</div>
        <div class="muted">${whereLabel}</div>
      </div>
    </div>
    <div class="bd-box"><div class="bd-title">Atributos</div>
      <div class="bd-stats">${st('poder')}${st('velocidade')}${st('estamina')}
        <span class="stat-pair">${statIcon('bombas')} ${h.stats.bombas}</span>
        <span class="stat-pair">${statIcon('distancia')} ${h.stats.distancia}</span></div></div>
    <div class="bd-box"><div class="bd-title">Habilidades (${abilities.length})</div>
      <div class="bank-abilities">${abilities.length
        ? abilities.map((a) => `<span class="ab-item">${abilityIcon(a)}<span>${a}</span></span>`).join('')
        : '<span class="muted">Sem habilidades</span>'}</div></div>
    <div class="bd-box"><div class="hero-actions">${heroTabActions(h).map((a) =>
      `<button class="${a.cls || ''}" data-act="${a.act}" data-id="${h.id}" ${a.disabled ? 'disabled' : ''}>${a.label}</button>`).join('')}</div></div>
    <div class="bd-box bd-energy">
      <div><span class="ico-battery"></span>Bateria <b>${fmt(h.energy)}/${fmt(maxEnergy)}</b> · Bombas ${h.stats.bombas - h.activeBombs}/${h.stats.bombas}</div>
      <div class="bar energy ${energyPct < LOW_ENERGY_PERCENT ? 'low' : ''}"><div style="width:${energyPct}%"></div></div>
      <div class="muted">${heroStatus(h)}</div>
    </div>`;
}

function renderBankPopup() {
  if (typeof CARD_SORTS === 'undefined') return; // card-picker.js ainda carregando
  const sel = $('bank-sort');
  if (!sel.options.length) {
    sel.innerHTML = CARD_SORTS.map((s) => `<option value="${s.id}">${s.label}</option>`).join('');
    sel.value = bankSort;
  }
  const list = sortHeroes(game.heroes, bankSort);
  if (!list.some((h) => h.id === bankSelectedId)) bankSelectedId = list[0] ? list[0].id : null;
  const free = HERO_LIMIT - list.length;
  setHTML('all-heroes', list.map(bankCardTile).join('')
    + '<div class="inv-free small">Vaga livre</div>'.repeat(Math.max(0, free)));
  setHTML('bank-detail', bankDetail(list.find((h) => h.id === bankSelectedId)));
}

$('bank-sort').addEventListener('change', (e) => { bankSort = e.target.value; renderPanels(); });

function bankOrder(list) {
  return [...list].sort((a, b) => Rarity.indexOf(b.rarity) - Rarity.indexOf(a.rarity) || a.id - b.id);
}

function bankRow(h) {
  const maxEnergy = heroMaxEnergy(h);
  const energyPct = (100 * h.energy) / maxEnergy;
  const lowEnergy = energyPct < LOW_ENERGY_PERCENT;
  const where = h.location === HeroLocation.MAPA ? 'work' : h.location === HeroLocation.CASA ? 'house' : 'rest';
  const whereLabel = { work: '⛏️ No mapa', house: '🏠 Na casa', rest: '💤 Descanso' }[where];
  const abilities = [...h.abilities];
  return `
    <div class="bank-row${h.id === selectedId ? ' selected' : ''}" data-id="${h.id}" style="--rc:${rarityColor(h.rarity)}">
      <div class="bank-card">${heroCardTile(h, { cls: 'small' })}</div>
      <div class="bank-info">
        <div class="bank-title">
          <b>${h.name}</b>
          <span class="rarity-tag">${h.rarity}</span>
          <span class="badge" title="Nível máximo: ${heroMaxLevel(h)}">Nv. ${h.level}${h.level >= heroMaxLevel(h) ? ' (máx.)' : `/${heroMaxLevel(h)}`}</span>
          ${starsBadge(h)}
          <span class="where ${where}">${whereLabel}</span>
        </div>
        <div class="stats">${statsLine(h)}</div>
        <div class="bank-abilities">${abilities.length
          ? abilities.map((a) => `<span class="ab-item">${abilityIcon(a)}<span>${a}</span></span>`).join('')
          : '<span class="muted">Sem habilidades</span>'}</div>
        <div class="hero-actions">${heroTabActions(h).map((a) =>
          `<button class="${a.cls || ''}" data-act="${a.act}" data-id="${h.id}" ${a.disabled ? 'disabled' : ''}>${a.label}</button>`).join('')}</div>
        <div class="bank-energy">
          <div class="stats"><span class="ico-battery"></span>Bateria ${fmt(h.energy)}/${maxEnergy} · Bombas ${h.stats.bombas - h.activeBombs}/${h.stats.bombas} · <span class="muted">${heroStatus(h)}</span></div>
          <div class="bar energy ${lowEnergy ? 'low' : ''}" title="Energia ${fmt(h.energy)}/${maxEnergy}"><div style="width:${energyPct}%"></div></div>
        </div>
      </div>
    </div>`;
}

// Só troca o HTML quando o conteúdo mudou (evita recriar botões à toa).
function setHTML(id, html) {
  const el = $(id);
  if (el.dataset.html !== html) {
    el.innerHTML = html;
    el.dataset.html = html;
  }
}

// ---------- Painéis ----------

let lastRosterKey = '';

function renderPanels() {
  $('wallet').textContent = game.wallet.format();
  $('essence-wallet').textContent = game.essence.format();

  {
    const counts = game.map.countByType();
    const b = game.mapBonuses || {};
    const pct = (v) => `+${fmt(Math.round(v * 1000) / 10)}%`;
    const bonusText = [b.chanceBau ? `Baús ${pct(b.chanceBau)}` : '', b.chanceJaula ? `Jaulas ${pct(b.chanceJaula)}` : '',
      b.raridadeBau ? `Baús raros ${pct(b.raridadeBau)}` : ''].filter(Boolean).join(', ');
    $('map-title').textContent = `Mapa nº ${game.mapNumber} · ${game.mapsCompleted} mapa(s) concluído(s)`
      + (bonusText ? ` · habilidades neste mapa: ${bonusText}` : '');
    $('info').textContent = Object.values(ObjectType).map((t) => `${t}: ${counts[t] || 0}`).join(' · ');
    $('cell-info').textContent = hover
      ? describeCell(hover.x, hover.y)
      : 'Passe o mouse sobre uma célula · clique num herói para ver o alvo dele (quadrado vermelho)';
    renderHeroDetail();
    const onMap = game.mapHeroes;
    setHTML('map-heroes', onMap.length
      ? onMap.map((h) => heroCard(h, { full: false, clickable: true })).join('')
      : emptyBox('Nenhum herói no mapa. Envie heróis da Casa para o mapa.'));
  }

  const caged = game.cagedHeroes.length;
  $('caged-badge').textContent = caged > 0 ? caged : '';
  $('wheel-badge').textContent = game.wheel.spinsAvailable() || '';
  $('rebirth-badge').textContent = game.canRebirth ? '!' : '';
  // Com o menu fechado, uma bolinha na seta avisa que há algo novo.
  $('dock-dot').classList.toggle('on', !!(caged || game.wheel.spinsAvailable() || game.canRebirth));
  game.missions.refresh();
  const missionsLeft = WEEKLY_MISSIONS.filter((m) => !game.missions.isCompleted(m)).length;
  $('missions-badge').textContent = missionsLeft > 0 ? missionsLeft : '';
  if ($('missions-modal').classList.contains('open')) renderMissions();
  // Laboratório e Depósito de Heróis não são redesenhados sozinhos: com
  // centenas de heróis isso pesava no celular e trocava os botões no meio do
  // toque. Eles são desenhados ao abrir e a cada ação.
  // Só redesenha se a lista de heróis mudou (ex.: o Depósito preencheu o Banco).
  const rosterKey = `${game.heroes.length}/${game.depot.length}`;
  if (rosterKey !== lastRosterKey) {
    lastRosterKey = rosterKey;
    if ($('lab-modal').classList.contains('open')) renderLab();
    if ($('depot-modal').classList.contains('open')) renderDepot();
  }
  $('depot-badge').textContent = game.depot.length > 0 ? game.depot.length : '';
  if (game.errorLog.length) renderErrorLog();

  if (activeTab === 'roleta' && typeof renderWheelPanel === 'function') renderWheelPanel();
  if (activeTab === 'renascer' && typeof renderRebirthPage === 'function') renderRebirthPage();

  if (activeTab === 'herois') {
    const full = game.isHeroLimitReached;
    $('heroes-count').textContent = `Banco ${game.heroes.length}/${HERO_LIMIT} · ⛏️ No mapa ${game.mapHeroes.length}/${MAP_ACTIVE_LIMIT}`
      + ` · Depósito ${game.depot.length}/${DEPOT_LIMIT}`
      + (full ? ' · Banco cheio: novos heróis vão para o Depósito' : '');
    $('caged-count').textContent = caged > 0
      ? `${caged} herói(s) preso(s) em jaula esperando para ser libertado(s)`
      : 'Nenhum herói preso em jaula';
    const noRoom = game.freeHeroSlots === 0;
    $('release-hero').disabled = caged === 0 || noRoom;
    $('release-label').textContent = caged > 0 && noRoom ? 'Depósito cheio' : caged > 1 ? `Libertar (${caged})` : 'Libertar';
    renderBankPopup();
  }

  if (activeTab === 'loja') {
    const { shop, wallet, house } = game;
    $('shop-note').textContent = `Banco de Heróis ${game.heroes.length}/${HERO_LIMIT} · Depósito de Heróis ${game.depot.length}/${DEPOT_LIMIT}`
      + ` · com o Banco cheio, os heróis comprados vão para o Depósito de Heróis.`;
    const buy = $('shop-buy');
    const discount = shop.activeDiscount;
    const html = discount
      ? `<s>${shop.basePrice.toLocaleString('pt-BR')}</s> ${shop.price.toLocaleString('pt-BR')} Compra`
      : `${shop.price.toLocaleString('pt-BR')} Compra`;
    if (buy.innerHTML !== html) buy.innerHTML = html;
    buy.disabled = wallet.coins < shop.price;
    $('shop-qty').textContent = `x${shop.quantity}`;

    // Cupons: escolher um para a próxima compra (só para heróis).
    const totalCoupons = COUPONS.reduce((s, c) => s + shop.coupons[c.discount], 0);
    const couponSelect = $('shop-coupon');
    const options = `<option value="0">Sem cupom</option>` + COUPONS.map((c) =>
      `<option value="${c.discount}" ${shop.coupons[c.discount] ? '' : 'disabled'}>Cupom ${c.discount}% (${shop.coupons[c.discount]})</option>`).join('');
    if (couponSelect.dataset.html !== options) {
      couponSelect.innerHTML = options;
      couponSelect.dataset.html = options;
    }
    if (Number(couponSelect.value) !== discount) couponSelect.value = String(discount);
    $('shop-coupon-note').textContent = totalCoupons
      ? `🎟️ Você tem ${totalCoupons} cupom(ns). Um cupom por compra (x1, x10 ou x15).`
        + (discount ? ` Com o cupom de ${discount}%, você economiza ${(shop.basePrice - shop.price).toLocaleString('pt-BR')} moeda(s).` : '')
      : '🎟️ Nenhum cupom. Blocos destruídos têm 0,1% de chance de deixar um cupom de desconto.';

    const owned = house.current;
    $('house-shop-note').textContent = owned
      ? `Sua casa: ${owned.name} · ${owned.capacity} heróis · recarrega ${owned.energyPerMinute} de Energia por minuto`
      : 'Na casa, os heróis alocados descansam e recarregam a Bateria.';
    if (selectedHouseTier <= house.tier) selectedHouseTier = Math.min(HOUSE_TIERS.length, house.tier + 1);
    const tierSelect = $('house-tier-select');
    if (Number(tierSelect.value) !== selectedHouseTier) tierSelect.value = String(selectedHouseTier);
    for (const opt of tierSelect.options) {
      const disabled = Number(opt.value) <= house.tier;
      if (opt.disabled !== disabled) opt.disabled = disabled;
    }
    const def = houseTierDef(selectedHouseTier);
    const houseBtn = $('buy-house');
    if (house.tier >= HOUSE_TIERS.length) {
      houseBtn.textContent = 'Tier máximo';
      houseBtn.disabled = true;
    } else {
      houseBtn.textContent = `${def.price.toLocaleString('pt-BR')} Compra`;
      houseBtn.disabled = !house.canBuy(selectedHouseTier, wallet);
    }
    setHTML('house-tier-list', HOUSE_TIERS.map((t) => `<span>${house.tier === t.tier ? '✔ ' : ''}<b>Tier ${t.tier} · ${t.name}</b> · ${t.capacity} heróis · ${t.energyPerMinute} energia/min · ${t.price.toLocaleString('pt-BR')}</span>`).join(''));
  }

  if (activeTab === 'casa') {
    const { house } = game;
    // Sem casa: só a mensagem. A compra fica na aba Loja.
    $('house-empty').hidden = house.owned;
    $('house-content').hidden = !house.owned;
    if (house.owned) {
      const c = house.current;
      const cut = Math.round(house.upgradeLevel * HOUSE_UPGRADE_TIME_CUT * 100);
      setHTML('house-info', `<b>${c.name}</b> · Tier ${c.tier} · Heróis <b>${game.houseHeroes.length}/${c.capacity}</b> · recarrega <b>${c.energyPerMinute}</b> de Energia por minuto`
        + (cut ? ` · Upgrade: <b>-${cut}%</b> no tempo de recarga` : ''));
      const cost = house.nextUpgradeCost;
      const up = $('house-upgrade');
      const label = cost === null ? `Upgrade máximo (-${cut}%)`
        : `Upgrade · Nv. ${house.upgradeLevel}/${HOUSE_UPGRADE_MAX} → <span class="coin"></span> ${cost.toLocaleString('pt-BR')}`;
      if (up.dataset.label !== label) { up.innerHTML = label; up.dataset.label = label; }
      up.disabled = !house.canUpgrade(game.wallet);
      setHTML('house-upgrade-note', cost === null
        ? 'A casa chegou ao upgrade máximo: o tempo de recarga na casa caiu 50%.'
        : `Cada upgrade corta 1% do tempo de recarga dos heróis na casa (até 50%). Próximo: -${cut + 1}%.`);
    }

    const inHouse = game.houseHeroes;
    // Lado direito: quem pode ir para a casa (no mapa ou descansando fora dela)
    const onMap = game.heroes.filter((h) => h.location !== HeroLocation.CASA);
    $('house-title').textContent = `Na casa (${inHouse.length}/${house.capacity})`;
    $('field-title').textContent = `Fora da casa (${onMap.length})`;
    setHTML('house-heroes', inHouse.length
      ? inHouse.map((h) => heroCard(h, { action: {
        label: game.isMapFull ? `Mapa cheio (${MAP_ACTIVE_LIMIT})` : hasEnergyForBomb(h) ? 'Enviar para o mapa' : 'Sem energia',
        act: 'to-map', disabled: !game.canSendToMap(h) } })).join('')
      : emptyBox('Nenhum herói na casa.'));
    setHTML('field-heroes', onMap.length
      ? onMap.map((h) => heroCard(h, { action: {
        label: game.hasHouseRoom ? 'Enviar para a casa' : `Casa cheia (${house.capacity})`,
        act: 'to-house', disabled: !game.hasHouseRoom } })).join('')
      : emptyBox('Nenhum herói no mapa.'));
  }
}

// Botões dos painéis. Os painéis são redesenhados a cada 0,25s, então um
// "click" poderia começar num botão e terminar no substituto dele:
// - mouse: age já no pointerdown;
// - toque (celular): age no pointerup, se o dedo não se mexeu (assim rolar a
//   lista passando por cima de um botão não aperta o botão). Usa o elemento
//   tocado no início, mesmo que o painel tenha sido redesenhado no meio.
const TAP_MAX_MOVE = 10; // px
let pendingTap = null;

document.querySelector('main').addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') {
    if (e.button === 0) handlePanelPress(e.target);
    return;
  }
  pendingTap = { id: e.pointerId, x: e.clientX, y: e.clientY, target: e.target };
});
document.addEventListener('pointerup', (e) => {
  const tap = pendingTap;
  pendingTap = null;
  if (!tap || tap.id !== e.pointerId) return;
  if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > TAP_MAX_MOVE) return;
  handlePanelPress(tap.target);
});
document.addEventListener('pointercancel', () => { pendingTap = null; }); // virou rolagem

// Balão com o nome do atributo (0.9.8f). Fica fora dos painéis (que são
// redesenhados a cada 0,25 s), num elemento fixo na tela:
// - mouse: aparece ao passar sobre o ícone e some ao sair;
// - toque: aparece ao tocar no ícone e some sozinho depois de 1,5 s.
const STAT_TIP_TOUCH_SECONDS = 1.5;
let statTipTimer = null;
function showStatTip(tipEl) {
  let tip = $('stat-tooltip');
  if (!tip) {
    tip = document.createElement('div');
    tip.id = 'stat-tooltip';
    document.body.appendChild(tip);
  }
  const r = tipEl.getBoundingClientRect();
  tip.textContent = tipEl.dataset.tip;
  tip.hidden = false;
  const half = tip.offsetWidth / 2 + 4;
  const z = uiZoom;
  const x = Math.min(window.innerWidth / z - half, Math.max(half, (r.left + r.width / 2) / z));
  tip.style.left = `${x}px`;
  tip.style.top = `${Math.max(tip.offsetHeight + 4, r.top / z - 6)}px`;
}
function hideStatTip() {
  const tip = $('stat-tooltip');
  if (tip) tip.hidden = true;
}
document.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse') return;
  const el = e.target.closest && e.target.closest('.stat-tip');
  if (el) showStatTip(el);
  else hideStatTip();
});
document.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') return;
  const el = e.target.closest && e.target.closest('.stat-tip');
  clearTimeout(statTipTimer);
  if (!el) { hideStatTip(); return; }
  showStatTip(el);
  statTipTimer = setTimeout(hideStatTip, STAT_TIP_TOUCH_SECONDS * 1000);
});
window.addEventListener('scroll', hideStatTip, true);

function handlePanelPress(target) {
  const invCard = target.closest('.inv-tile');
  if (invCard) {
    bankSelectedId = Number(invCard.dataset.bankId);
    renderPanels();
    return;
  }
  const go = target.closest('[data-go]');
  if (go) {
    showTab(go.dataset.go);
    return;
  }
  const shopBuy = target.closest('#shop-buy');
  if (shopBuy) {
    if (!shopBuy.disabled) tryShopPurchase();
    renderPanels();
    return;
  }
  if (target.closest('#shop-qty')) {
    game.shop.cycleQuantity();
    renderPanels();
    return;
  }
  const houseBuy = target.closest('#buy-house');
  if (houseBuy) {
    if (!houseBuy.disabled) game.buyHouse(selectedHouseTier);
    renderPanels();
    return;
  }
  const btn = target.closest('button[data-act]');
  if (btn) {
    const hero = game.heroes.find((h) => h.id === Number(btn.dataset.id));
    if (btn.dataset.act === 'close-detail') selectedId = null;
    if (hero && btn.dataset.act === 'to-house') game.sendToHouse(hero);
    if (hero && btn.dataset.act === 'to-map' && !btn.disabled) game.sendToMap(hero);
    if (hero && btn.dataset.act === 'to-reserve' && !btn.disabled) game.sendToReserve(hero);
    if (hero && btn.dataset.act === 'upgrade' && !btn.disabled) doUpgrade(hero);
    if (hero && btn.dataset.act === 'elevate' && !btn.disabled) doElevate(hero);
    if (btn.dataset.act === 'upgrade-qty') {
      const i = UPGRADE_QUANTITIES.indexOf(game.upgradeQuantity);
      game.upgradeQuantity = UPGRADE_QUANTITIES[(i + 1) % UPGRADE_QUANTITIES.length];
      saveGame(game);
    }
    renderPanels();
    return;
  }
  const card = target.closest('.hero.clickable');
  if (card) {
    const id = Number(card.dataset.id);
    selectedId = selectedId === id ? null : id;
    renderPanels();
  }
}

// ---------- Loop ----------

let last = performance.now();
let panelTimer = 0;
function frame(now) {
  // Agenda o próximo quadro antes de tudo: se algo der erro neste quadro, o
  // jogo continua rodando em vez de travar de vez.
  requestAnimationFrame(frame);
  // 0.9.9i: o horário do quadro pode vir um pouco ANTES do `last` (ao voltar
  // para a aba, `last` é posto com performance.now()). Tempo negativo deixava
  // o herói andando com progresso negativo e o desenho pedia um quadro de
  // caminhada que não existe (erro "drawHeroes ... not of type").
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  // Cada parte tem a sua proteção: um erro no desenho não para o jogo, e um
  // erro no jogo não congela a tela nem os botões.
  try {
    if (!paused && !offlineRunning) {
      const speed = Number(speedSelect.value);
      // Passos pequenos para a simulação ficar estável em velocidade alta
      const steps = Math.ceil(speed);
      for (let i = 0; i < steps; i++) game.update((dt * speed) / steps);
    }
  } catch (err) {
    logError('jogo', err);
  }
  try {
    if (!offlineRunning) {
      drainEvents();
      drainCoinDrops();
    }
  } catch (err) {
    logError('avisos', err);
  }
  try {
    // O alvo do herói selecionado (Tracking) só aparece para o Administrador.
    drawGame(ctx, game, hover, selectedId, isAdmin()); // o mapa fica sempre na tela (0.9.20)
    // Aba Casa: cena da casa com os heróis andando (house-ui.js).
    if (activeTab === 'casa' && typeof drawHouseScene === 'function') drawHouseScene();
  } catch (err) {
    logError('desenho do mapa', err);
  }
  panelTimer -= dt;
  if (panelTimer <= 0) {
    panelTimer = PANEL_REFRESH_SECONDS;
    try {
      renderPanels();
    } catch (err) {
      logError('telas', err);
    }
  }
}

// ---------- Registro de erros (0.9.7v) ----------
// Erros capturados ficam guardados (os 10 últimos) e aparecem nas
// Configurações, para o jogador poder mandar o texto se algo travar.
const ERROR_STORAGE_KEY = 'bomber-idle-errors';
let errorLog = [];
try { errorLog = JSON.parse(localStorage.getItem(ERROR_STORAGE_KEY)) || []; } catch { errorLog = []; }
// 0.9.28: cada erro guarda a versão em que aconteceu. Ao abrir uma versão
// nova, os erros de versões antigas (já corrigidos ou não) são descartados,
// para não aparecerem como se fossem da versão atual.
const GAME_VERSION = (document.getElementById('game-version') || {}).textContent || '';
errorLog = errorLog.filter((e) => e && e.version === GAME_VERSION);
try { localStorage.setItem(ERROR_STORAGE_KEY, JSON.stringify(errorLog)); } catch { /* nada */ }
const lastErrorAt = {};

function logError(where, err) {
  console.error(`Erro (${where}):`, err);
  const message = String((err && err.stack) || err).slice(0, 600);
  const key = where + message.slice(0, 80);
  if (lastErrorAt[key] && Date.now() - lastErrorAt[key] < 10000) return; // não repete o mesmo erro a cada quadro
  lastErrorAt[key] = Date.now();
  errorLog.push({ time: Date.now(), where, message, version: GAME_VERSION });
  if (errorLog.length > 10) errorLog = errorLog.slice(-10);
  try { localStorage.setItem(ERROR_STORAGE_KEY, JSON.stringify(errorLog)); } catch { /* sem espaço: só não guarda */ }
}

function renderErrorLog() {
  // Erros da IA capturados dentro do jogo entram no mesmo registro.
  for (const e of game.errorLog.splice(0)) logError(e.where, e.message);
  const box = $('error-log');
  box.hidden = errorLog.length === 0;
  $('error-log-text').value = errorLog.map((e) =>
    `[${new Date(e.time).toLocaleString('pt-BR')}] ${e.where} (versão ${e.version})\n${e.message}`).join('\n\n');
}

// ---------- Controles ----------

function cellFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((e.clientX - rect.left) / rect.width) * game.map.cols);
  const y = Math.floor(((e.clientY - rect.top) / rect.height) * game.map.rows);
  return game.map.inBounds(x, y) ? { x, y } : null;
}

canvas.addEventListener('mousemove', (e) => { hover = cellFromEvent(e); });

// Clique num herói do mapa: seleciona e abre o menu com status e habilidades.
// Clique fora de herói fecha o menu.
canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const fx = ((e.clientX - rect.left) / rect.width) * game.map.cols - 0.5;
  const fy = ((e.clientY - rect.top) / rect.height) * game.map.rows - 0.5;
  let best = null;
  let bestDist = 0.75; // até ~3/4 de célula do centro do herói
  for (const h of game.mapHeroes) {
    const hx = h.moveTo ? h.x + (h.moveTo.x - h.x) * h.progress : h.x;
    const hy = h.moveTo ? h.y + (h.moveTo.y - h.y) * h.progress : h.y;
    const d = Math.hypot(hx - fx, hy - fy);
    if (d < bestDist) { best = h; bestDist = d; }
  }
  selectedId = best ? best.id : null;
  renderPanels();
});
canvas.addEventListener('mouseleave', () => { hover = null; });

$('regen').addEventListener('click', () => game.newMap());
$('add-hero').addEventListener('click', () => {
  if (!game.addHero(randomHero())) alert(`Limite de ${HERO_LIMIT} heróis atingido.`);
  renderPanels();
});
function showHeroPopup(h, title, note = 'O herói já foi para o mapa trabalhar.') {
  $('released-title').textContent = title;
  const s = h.stats;
  $('released-hero').innerHTML = `
    ${heroCardTile(h, { cls: 'popup' })}
    <div><b>${h.name}</b></div>
    <div class="released-stats">
      <span>${statIcon('poder')}${statText(h, 'poder')}</span><span>${statIcon('velocidade')}${statText(h, 'velocidade')}</span>
      <span>${statIcon('estamina')}${statText(h, 'estamina')}</span><span>${statIcon('bombas')}${s.bombas}</span>
      <span>${statIcon('distancia')}${s.distancia}</span>
      <span><span class="ico-battery"></span>${heroMaxEnergy(h)}</span>
    </div>
    <div class="muted" style="margin-top:6px">${note}</div>`;
  $('released-modal').classList.add('open');
}

$('release-hero').addEventListener('click', () => {
  const results = game.releaseAllCagedHeroes();
  if (results.length === 1 && results[0].place === HeroPlace.HEROIS) showHeroPopup(results[0].hero, 'Herói libertado!');
  else if (results.length) {
    showBuyResults(results, 0, results.length === 1 ? 'Herói libertado!' : `${results.length} heróis libertados!`);
    if (game.cagedHeroes.length) {
      $('buy-result-note').textContent += ` ${game.cagedHeroes.length} continuam presos: o Depósito de Heróis está cheio.`;
    }
  }
  saveGame(game);
  renderPanels();
});
$('released-ok').addEventListener('click', () => $('released-modal').classList.remove('open'));

$('add-coins').addEventListener('click', () => { game.wallet.add(1000); renderPanels(); });
$('pause').addEventListener('click', (e) => {
  paused = !paused;
  e.target.textContent = paused ? 'Continuar' : 'Pausar';
});

// ---------- Upgrade de herói (aba Heróis) ----------

function showStatLimit() {
  showMessage('Limite de Status', STAT_LIMIT_MESSAGE);
}

function showMaxLevel(hero) {
  showMessage('Nível máximo', `Esse herói já está no nível máximo (Nv. ${heroMaxLevel(hero)}).`
    + (heroElevationCost(hero) !== null ? ' Use a Elevação para ganhar +1 Estrela e +50 níveis.' : ''));
}

// ---------- Loja: compra de heróis e casa ----------

let selectedHouseTier = Math.min(HOUSE_TIERS.length, game.house.tier + 1);

$('house-tier-select').innerHTML = HOUSE_TIERS
  .map((t) => `<option value="${t.tier}">Tier ${t.tier} · ${t.name}</option>`).join('');
$('house-upgrade').addEventListener('click', () => {
  if (!game.upgradeHouse()) return;
  saveGame(game);
  showToast(`🏠 Upgrade da casa: Nv. ${game.house.upgradeLevel}/${HOUSE_UPGRADE_MAX} · -${Math.round(game.house.upgradeLevel * HOUSE_UPGRADE_TIME_CUT * 100)}% no tempo de recarga.`);
  renderPanels();
});
$('shop-coupon').addEventListener('change', (e) => {
  game.shop.selectCoupon(Number(e.target.value));
  saveGame(game);
  renderPanels();
});

$('house-tier-select').addEventListener('change', (e) => {
  selectedHouseTier = Number(e.target.value);
  renderPanels();
});

// Chances com o bônus do Renascer (0.9.11), quando houver.
$('shop-chances').innerHTML = currentRarityChances()
  .filter((r) => r.chance > 0) // Mega e acima: só pela Evolução
  .map((r) => `<span><i style="background:${rarityColor(r.rarity)}"></i>${r.rarity} · ${r.chance.toLocaleString('pt-BR', { maximumFractionDigits: 3 })}%</span>`)
  .join('');

const PLACE_LABELS = { [HeroPlace.DEPOSITO]: 'Depósito de Heróis', [HeroPlace.LIBERTAR]: 'Libertar' };

function showBuyResults(results, discarded = 0, title = null) {
  $('buy-result-title').textContent = title || (results.length === 1 ? 'Herói comprado!' : `${results.length} heróis comprados!`);
  const inDepot = results.filter((r) => r.place === HeroPlace.DEPOSITO).length;
  const notes = [];
  if (results.length - inDepot > 0) notes.push(`${results.length - inDepot} foram para o mapa trabalhar`);
  if (inDepot > 0) notes.push(`${inDepot} foram para o Depósito de Heróis`);
  if (discarded > 0) notes.push(`${discarded} excluído(s)`);
  $('buy-result-note').textContent = notes.length ? `${notes.join(' · ')}.` : 'Nenhum herói foi guardado.';
  const sorted = [...results].sort((a, b) => Rarity.indexOf(b.hero.rarity) - Rarity.indexOf(a.hero.rarity));
  $('buy-result-list').innerHTML = sorted.map(({ hero: h, place }) => `
    <div class="result-row">
      ${heroPortrait(h)}
      <span class="rarity-pill" style="background:${rarityColor(h.rarity)}">${h.rarity}</span>
      <b>${h.name}</b>
      <span class="stats">${statsLine(h)} · ${h.abilities.size} hab.</span>
      ${PLACE_LABELS[place] ? `<span class="badge">${PLACE_LABELS[place]}</span>` : ''}
    </div>`).join('');
  $('buy-result-modal').classList.add('open');
}

// ---------- Mensagem / confirmação genérica ----------

let messageOnOk = null;

// Sem onOk: só mensagem (botão OK). Com onOk: confirmação (Cancelar / okLabel).
function showMessage(title, text, { onOk = null, okLabel = 'OK' } = {}) {
  $('message-title').textContent = title;
  $('message-text').textContent = text;
  $('message-ok').textContent = okLabel;
  $('message-cancel').hidden = !onOk;
  messageOnOk = onOk;
  $('message-modal').classList.add('open');
}

function closeMessage() {
  $('message-modal').classList.remove('open');
  messageOnOk = null;
}

$('message-cancel').addEventListener('click', closeMessage);
$('message-ok').addEventListener('click', () => {
  const fn = messageOnOk;
  closeMessage();
  if (fn) fn();
});

// ---------- Compra de heróis: limite do Depósito ----------

function doShopPurchase() {
  const r = game.buyShopHeroes();
  if (r.error === 'depot_full') {
    showMessage('Depósito de Heróis cheio', 'Você atingiu o limite máximo no Depósito de Heróis.');
  } else if (r.results) {
    playSummon(r.results);
  } else if (r.pending) {
    openOverflow();
  }
  saveGame(game);
  renderPanels();
}

function tryShopPurchase() {
  const free = game.freeHeroSlots;
  const qty = game.shop.quantity;
  if (free === 0) {
    showMessage('Depósito de Heróis cheio', 'Você atingiu o limite máximo no Depósito de Heróis.');
    return;
  }
  // Ex.: x10 com 291+ no Depósito (aba Heróis cheia), x15 com 286+.
  if (qty > free) {
    showMessage('Você tem certeza?',
      `Você está com quase o limite e provavelmente perderá personagem nessa compra. `
      + `Só há ${free} vaga(s) livre(s) para ${qty} herói(s); você vai escolher quais excluir.`,
      { onOk: doShopPurchase, okLabel: 'Comprar mesmo assim' });
    return;
  }
  doShopPurchase();
}

// ---------- Compra que passou do limite: escolher quem excluir ----------

let overflowMarked = new Set();

function openOverflow() {
  const list = game.pendingPurchase;
  if (!list) return;
  // Sugestão inicial: marca os mais fracos (menor raridade, menor soma de atributos).
  const need = Math.max(0, list.length - game.freeHeroSlots);
  const power = (d) => Rarity.indexOf(d.rarity) * 1000 + d.stats.poder + d.stats.velocidade + d.stats.estamina;
  const order = list.map((d, i) => i).sort((a, b) => power(list[a]) - power(list[b]));
  overflowMarked = new Set(order.slice(0, need));
  renderOverflow();
  $('overflow-modal').classList.add('open');
}

function renderOverflow() {
  const list = game.pendingPurchase || [];
  const free = game.freeHeroSlots;
  const need = Math.max(0, list.length - free);
  const keep = list.length - overflowMarked.size;
  $('overflow-note').textContent = `Você comprou ${list.length} herói(s), mas só há ${free} vaga(s) livre(s). `
    + `Marque pelo menos ${need} para excluir; os demais vão para o Banco de Heróis/Depósito de Heróis.`;
  const ok = keep <= free;
  const status = $('overflow-status');
  status.textContent = ok
    ? `Ficam ${keep} de ${list.length} · ${overflowMarked.size} serão excluído(s)`
    : `Ficam ${keep}, mas só cabem ${free}: marque mais ${keep - free}`;
  status.className = `overflow-status ${ok ? 'ok' : 'bad'}`;
  $('overflow-confirm').disabled = !ok;
  $('overflow-list').innerHTML = list.map((d, i) => {
    const s = d.stats;
    const marked = overflowMarked.has(i);
    return `
      <div class="depot-row ${marked ? 'marked' : ''}">
        <span class="rarity-pill" style="background:${rarityColor(d.rarity)}">${d.rarity}</span>
        <b>${d.heroName || 'Herói'}</b>
        <div class="depot-info stats">P ${s.poder} · V ${s.velocidade} · E ${s.estamina} · Bombas ${s.bombas} · Range ${s.distancia}
          · ${d.abilities.length ? d.abilities.join(', ') : 'sem habilidades'}</div>
        <label><input type="checkbox" data-overflow="${i}" ${marked ? 'checked' : ''}> Excluir</label>
      </div>`;
  }).join('');
}

$('overflow-list').addEventListener('change', (e) => {
  const box = e.target.closest('input[data-overflow]');
  if (!box) return;
  const i = Number(box.dataset.overflow);
  if (box.checked) overflowMarked.add(i);
  else overflowMarked.delete(i);
  renderOverflow();
});
$('overflow-confirm').addEventListener('click', () => {
  const discarded = overflowMarked.size;
  const results = game.resolvePendingPurchase([...overflowMarked]);
  if (!results) return;
  overflowMarked = new Set();
  $('overflow-modal').classList.remove('open');
  saveGame(game);
  showBuyResults(results, discarded);
  renderPanels();
});

// ---------- Depósito (aba Heróis) ----------

let pendingDeleteId = null; // herói esperando o clique de confirmação da exclusão
let swapDepotId = null;     // herói do Depósito escolhido para Alocar

function heroInfoBlock(h, extra = '') {
  return `
    ${heroPortrait(h)}
    <span class="rarity-pill" style="background:${rarityColor(h.rarity)}">${h.rarity}</span>
    <div class="depot-info">
      <div><b>${h.name}</b> <span class="badge">Nv. ${h.level}</span>${extra}</div>
      <div class="stats">${statsLine(h)} ${h.abilities.size ? `<span class="ability-row">${abilityIcons(h)}</span>` : '· sem habilidades'}</div>
    </div>`;
}

function renderDepot() {
  const swapHero = game.depot.find((h) => h.id === swapDepotId) || null;
  if (!swapHero) swapDepotId = null;

  // Alocar: escolher um espaço vazio da aba Heróis ou um herói ativo para trocar.
  if (swapHero) {
    const free = HERO_LIMIT - game.heroes.length;
    $('depot-note').textContent = `Alocar ${swapHero.name}: escolha um espaço vazio ou um herói ativo para trocar `
      + '(o herói ativo escolhido vai para o Depósito de Heróis).';
    const where = (h) => `<span class="badge">${h.location === HeroLocation.CASA ? 'Na casa' : h.location === HeroLocation.RESERVA ? 'Descanso' : 'No mapa'}</span>`;
    const emptySlot = free > 0 ? `
      <div class="depot-row empty-slot">
        <div class="depot-info"><b>Espaço vazio</b> <span class="badge">${free} de ${HERO_LIMIT} livre(s)</span>
          <div class="stats">${swapHero.name} sai do Depósito de Heróis e entra no Banco de Heróis${game.isMapFull ? ' (em Descanso: o mapa já tem 10 trabalhando)' : ' (vai trabalhar no mapa)'}.</div></div>
        <button class="primary" data-depot-act="allocate-empty" data-id="${swapHero.id}">Alocar aqui</button>
      </div>` : '';
    setHTML('depot-list', `
      <div class="depot-row marked-swap">${heroInfoBlock(swapHero, ' <span class="badge">Depósito de Heróis</span>')}
        <button class="secondary" data-depot-act="swap-cancel" data-id="${swapHero.id}">Cancelar</button>
      </div>
      <div class="muted" style="margin:4px 0">Alocar em:</div>
      ${emptySlot}
      ${game.heroes.map((h) => `
        <div class="depot-row">${heroInfoBlock(h, ` ${where(h)}`)}
          <button class="primary" data-depot-act="swap-with" data-id="${h.id}">Trocar</button>
        </div>`).join('')}`);
    return;
  }

  $('depot-note').textContent = `${game.depot.length}/${DEPOT_LIMIT} heróis guardados. `
    + 'Heróis do Depósito de Heróis ficam fora do jogo (não trabalham). Quando abre vaga no Banco de Heróis, o herói de maior Tier do Depósito entra sozinho. "Alocar" coloca o herói direto num espaço vazio do Banco de Heróis; com o Banco cheio, escolha um herói ativo para trocar. Também podem ser usados na Fusão.';
  const sorted = [...game.depot].sort((a, b) => Rarity.indexOf(b.rarity) - Rarity.indexOf(a.rarity) || a.id - b.id);
  setHTML('depot-list', sorted.length ? sorted.map((h) => {
    const confirming = pendingDeleteId === h.id;
    return `
      <div class="depot-row">${heroInfoBlock(h)}
        <button class="primary" data-depot-act="swap" data-id="${h.id}">Alocar</button>
        <button class="danger" data-depot-act="delete" data-id="${h.id}">${confirming ? 'Confirmar exclusão' : 'Excluir'}</button>
      </div>`;
  }).join('') : emptyBox('O Depósito de Heróis está vazio.'));
}

$('open-depot').addEventListener('click', () => {
  pendingDeleteId = null;
  swapDepotId = null;
  renderDepot();
  $('depot-modal').classList.add('open');
});
$('depot-close').addEventListener('click', () => $('depot-modal').classList.remove('open'));
$('depot-list').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-depot-act]');
  if (!btn || btn.disabled) return;
  const id = Number(btn.dataset.id);
  const act = btn.dataset.depotAct;
  if (act === 'swap-cancel') {
    swapDepotId = null;
    renderDepot();
    return;
  }
  if (act === 'allocate-empty') {
    const hero = game.depot.find((h) => h.id === swapDepotId);
    if (hero && game.allocateFromDepot(hero)) showToast(`${hero.name} foi alocado num espaço vazio do Banco de Heróis.`);
    swapDepotId = null;
    saveGame(game);
    renderDepot();
    renderPanels();
    return;
  }
  if (act === 'swap-with') {
    const incoming = game.depot.find((h) => h.id === swapDepotId);
    const outgoing = game.heroes.find((h) => h.id === id);
    if (incoming && outgoing && game.swapWithDepot(incoming, outgoing)) {
      if (selectedId === outgoing.id) selectedId = null;
      showToast(`${incoming.name} foi alocado no lugar de ${outgoing.name}, que foi para o Depósito de Heróis.`);
    }
    swapDepotId = null;
    saveGame(game);
    renderDepot();
    renderPanels();
    return;
  }
  const hero = game.depot.find((h) => h.id === id);
  if (!hero) return;
  if (act === 'swap') {
    pendingDeleteId = null;
    // Com vaga no Banco de Heróis: aloca direto no espaço vazio, sem segundo clique.
    if (!game.isHeroLimitReached) {
      if (game.allocateFromDepot(hero)) {
        const where = hero.location === HeroLocation.MAPA ? 'e já está trabalhando no mapa' : 'e está em Descanso (o mapa já tem 10 trabalhando)';
        showToast(`${hero.name} foi alocado num espaço vazio do Banco de Heróis ${where}.`);
      }
    } else {
      swapDepotId = id; // Banco cheio: escolher um herói ativo para trocar
    }
  } else if (pendingDeleteId !== id) {
    pendingDeleteId = id; // primeiro clique: pede confirmação
  } else {
    game.deleteDepotHero(hero);
    pendingDeleteId = null;
  }
  saveGame(game);
  renderDepot();
  renderPanels();
});
$('buy-result-ok').addEventListener('click', () => $('buy-result-modal').classList.remove('open'));

// ---------- Laboratório · Fusão (aba Heróis) ----------
// Esquerda: 1 herói, que recebe os atributos. Direita: 1 ou mais heróis,
// escolhidos numa lista com caixas de marcação; todos são destruídos.

let fusionLeftId = null;
let fusionRightIds = [];   // heróis da direita (serão destruídos)
let fusionConfirming = false;
let lastFusionText = '';

// Fundir (destruir) heróis destas raridades não pede confirmação.
const FUSION_NO_CONFIRM_RARITIES = Object.freeze(['Comum', 'Raro', 'Super Raro']);

function fusionNeedsConfirm(rights) {
  return rights.some((r) => !FUSION_NO_CONFIRM_RARITIES.includes(r.rarity));
}

// Heróis que podem entrar na Fusão: os da aba Heróis e os do Depósito.
function fusionCandidates() {
  return [...game.heroes, ...game.depot];
}

function findOwnedHero(id) {
  return fusionCandidates().find((h) => h.id === id) || null;
}

function fusionRights() {
  return fusionRightIds.map(findOwnedHero).filter(Boolean);
}

function fusionSlotInfo(h) {
  if (!h) return '<div class="muted">Nenhum herói escolhido.</div>';
  const where = h.location === HeroLocation.DEPOSITO ? ' · <span class="badge">Depósito de Heróis</span>' : '';
  const asc = h.ascensions ? ` · <span class="asc-badge">✦${h.ascensions}</span>` : '';
  return `<div><b>${h.name}</b> · <span class="rarity">${h.rarity}</span> · Nv. ${h.level}${asc}${where}</div><div class="stats">${statsLine(h)}</div>`;
}

// Resumo da direita: 1 herói mostra os detalhes; vários mostram as raridades e os nomes.
function fusionRightInfo(rights) {
  if (!rights.length) return '<div class="muted">Nenhum herói escolhido.</div>';
  return heroDeck(rights) + (rights.length > 1 ? fusionRightCounts(rights) : '');
}

// Contagem por raridade sob a pilha da direita.
function fusionRightCounts(rights) {
  const byRarity = {};
  for (const r of rights) byRarity[r.rarity] = (byRarity[r.rarity] || 0) + 1;
  const counts = Rarity.filter((r) => byRarity[r]).map((r) => `${byRarity[r]} ${r}`).join(' · ');
  return `<div class="deck-summary"><b>${rights.length} heróis</b> · ${counts}</div>`;
}

// Soma do que os heróis da direita dão. Com `left`, corta no limite de
// Status da raridade dele (o que passar do limite se perde).
function sumGains(rights, left = null) {
  const total = { poder: 0, velocidade: 0, estamina: 0 };
  for (const r of rights) for (const k of FUSION_STATS) total[k] += FUSION_STAT_GAIN[r.rarity] || 0;
  if (left) for (const k of FUSION_STATS) total[k] = Math.min(total[k], heroStatRoom(left, k));
  return total;
}

// Valor em moedas para os custos do Laboratório (0.9.9f).
const fmtCost = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

function renderFusion() {
  if (!findOwnedHero(fusionLeftId)) fusionLeftId = null;
  fusionRightIds = fusionRightIds.filter((id) => id !== fusionLeftId && findOwnedHero(id));
  const left = findOwnedHero(fusionLeftId);
  const rights = fusionRights();
  $('fusion-left-pick').textContent = left ? 'Trocar herói' : 'Escolher um Herói';
  setHTML('fusion-left-info', left ? selectedHeroSlot(left) : '<div class="muted">Nenhum herói escolhido.</div>');
  setHTML('fusion-right-info', fusionRightInfo(rights));
  const pickBtn = $('fusion-right-pick');
  pickBtn.textContent = rights.length ? `Escolher heróis (${rights.length} escolhido${rights.length > 1 ? 's' : ''})` : 'Escolher heróis';
  pickBtn.disabled = !left;

  const valid = !!left && rights.length > 0 && rights.every((r) => game.canFuse(left, r));
  const cost = game.fusionCost(rights);
  const enough = game.wallet.coins + 1e-9 >= cost;
  const ok = valid && enough;
  const costLine = valid
    ? `<div class="${enough ? '' : 'error-text'}">Custo: <span class="coin"></span> <b>${fmtCost(cost)}</b>${enough ? '' : ` · faltam ${fmtCost(cost - game.wallet.coins)} moedas`}</div>` : '';
  let preview = '';
  if (fusionCandidates().length < 2) preview = '<span class="muted">Você precisa de pelo menos 2 heróis.</span>';
  else if (!left) preview = '<span class="muted">Escolha primeiro o herói da esquerda.</span>';
  if (left && isHeroAtStatLimit(left)) {
    preview = `<span class="error-text">${STAT_LIMIT_MESSAGE}</span> <span class="muted">(limite do ${left.rarity}: ${heroStatLimit(left).toLocaleString('pt-BR')})</span>`;
  } else if (valid) {
    const raw = sumGains(rights);
    const gains = sumGains(rights, left);
    const lines = FUSION_STATS.map((k) => {
      const before = heroStat(left, k);
      const cut = raw[k] > gains[k] ? ' <span class="muted">(limite)</span>' : '';
      return `${statIcon(k)} ${before} → <b>${before + gains[k]}</b> <span class="bonus">(+${gains[k]})</span>${cut}`;
    });
    if (FUSION_STATS.some((k) => raw[k] > gains[k])) {
      lines.push(`<span class="muted">Limite do ${left.rarity}: ${heroStatLimit(left).toLocaleString('pt-BR')} por atributo; o que passar se perde.</span>`);
    }
    const strong = rights.filter((r) => !FUSION_NO_CONFIRM_RARITIES.includes(r.rarity));
    preview = `<div>${lines.join(' · ')}</div>`
      + `<div class="muted">${rights.length === 1 ? `${rights[0].name} será destruído.` : `${rights.length} heróis serão destruídos.`}`
      + `${strong.length ? ` Inclui ${strong.length} herói(s) Épico ou acima: pede confirmação.` : ''}</div>`
      + costLine;
  }
  setHTML('fusion-preview', preview);
  setHTML('fusion-result', lastFusionText);
  const btn = $('fusion-confirm');
  btn.disabled = !ok;
  btn.className = fusionConfirming && ok ? 'danger' : 'primary';
  const costTxt = valid ? ` · ${fmtCost(cost)} moedas` : '';
  btn.textContent = fusionConfirming && ok ? `Confirmar fusão${costTxt}`
    : (rights.length > 1 ? `Fundir ${rights.length} heróis` : 'Fundir') + costTxt;
}

$('open-lab').addEventListener('click', () => {
  fusionConfirming = false;
  evolutionConfirming = false;
  lastFusionText = '';
  lastEvolutionText = '';
  renderLab();
  $('lab-modal').classList.add('open');
});
$('lab-close').addEventListener('click', () => $('lab-modal').classList.remove('open'));
$('fusion-left-pick').addEventListener('click', () => {
  openCardPicker({
    title: 'Escolher herói da esquerda',
    note: 'Este herói ganha Poder, Velocidade e Estamina pela raridade de cada herói da direita.',
    candidates: fusionCandidates,
    selected: fusionLeftId ? [fusionLeftId] : [],
    onOk: ([id]) => {
      fusionLeftId = id;
      fusionRightIds = fusionRightIds.filter((r) => r !== id);
      fusionConfirming = false;
      renderFusion();
    },
  });
});
$('fusion-confirm').addEventListener('click', () => {
  const left = findOwnedHero(fusionLeftId);
  const rights = fusionRights();
  if (!left || !rights.length || !rights.every((r) => game.canFuse(left, r))) return;
  if (isHeroAtStatLimit(left)) { showStatLimit(); return; }
  const cost = game.fusionCost(rights);
  if (game.wallet.coins + 1e-9 < cost) { showMessage('Moedas insuficientes', `Essa fusão custa ${fmtCost(cost)} moedas.`); return; }
  if (!fusionConfirming && fusionNeedsConfirm(rights)) {
    fusionConfirming = true; // primeiro clique: pede confirmação (algum Épico ou acima)
    renderFusion();
    return;
  }
  const gained = game.fuseMany(left, rights);
  if (!gained) return;
  if (rights.some((r) => r.id === selectedId)) selectedId = null;
  fusionConfirming = false;
  fusionRightIds = []; // o herói da esquerda continua escolhido para a próxima fusão
  saveGame(game);
  // O Laboratório continua aberto para fundir de novo.
  const who = rights.length === 1 ? `${rights[0].name} (${rights[0].rarity}) foi fundido` : `${rights.length} heróis foram fundidos`;
  lastFusionText = `✔ ${who} em ${left.name}: `
    + FUSION_STATS.map((k) => `${statIcon(k)}+${gained[k]}`).join(' · ')
    + ` · <span class="coin"></span> -${fmtCost(cost)}`;
  renderFusion();
  renderPanels();
});

// ---------- Fusão: escolher vários heróis da direita (cartas, 0.9.15) ----------

// Botões de marcar (0.9.9e): "Marcar todos", um por raridade (com quantos
// heróis existem dela) e "Limpar". Clicar num Tier já todo marcado desmarca.
function rarityMarkTools() {
  const allTool = {
    label: 'Marcar todos',
    state: (list, sel) => {
      const on = list.length > 0 && list.every((h) => sel.has(h.id));
      return { on, disabled: !list.length, label: `${on ? 'Desmarcar todos' : 'Marcar todos'} (${list.length})` };
    },
    run: (list, sel) => {
      const on = list.every((h) => sel.has(h.id));
      for (const h of list) if (on) sel.delete(h.id); else sel.add(h.id);
    },
  };
  const tiers = Rarity.map((r) => ({
    label: r,
    state: (list, sel) => {
      const of = list.filter((h) => h.rarity === r);
      return { on: of.length > 0 && of.every((h) => sel.has(h.id)), disabled: !of.length, color: rarityColor(r), label: `${r} (${of.length})` };
    },
    run: (list, sel) => {
      const of = list.filter((h) => h.rarity === r);
      const on = of.every((h) => sel.has(h.id));
      for (const h of of) if (on) sel.delete(h.id); else sel.add(h.id);
    },
  }));
  return [allTool, ...tiers, { label: 'Limpar', run: (list, sel) => sel.clear() }];
}

$('fusion-right-pick').addEventListener('click', () => {
  const left = findOwnedHero(fusionLeftId);
  if (!left) return;
  openCardPicker({
    title: 'Escolher heróis para fundir',
    note: `Marque os heróis que serão fundidos em ${left.name} (e destruídos).`,
    candidates: () => fusionCandidates().filter((h) => h.id !== fusionLeftId),
    multi: true,
    selected: fusionRightIds,
    extra: (h) => `<span class="fusion-cost" title="Custo para fundir este herói"><span class="coin"></span> ${fmtCost(heroFusionCost(h))} · dá +${FUSION_STAT_GAIN[h.rarity]} em cada</span>`,
    tools: rarityMarkTools(),
    summary: (picked) => {
      if (!picked.length) return 'Nenhum herói marcado';
      const g = sumGains(picked, findOwnedHero(fusionLeftId));
      return `${picked.length} herói(s) marcado(s) · ${FUSION_STATS.map((k) => `${statIcon(k)}+${g[k]}`).join(' · ')} · <span class="coin"></span> ${fmtCost(game.fusionCost(picked))}`;
    },
    onOk: (ids) => {
      fusionRightIds = ids;
      fusionConfirming = false;
      renderFusion();
    },
  });
});

// ---------- Laboratório: Evolução (0.9.8v) ----------
// O herói principal sobe 1 raridade gastando EVOLUTION_COST heróis da mesma
// raridade. Mega, Super Mega, Místico e Super Místico não saem na Loja
// (só aqui ou, desde a 0.9.9g, na Roleta).

let labTab = 'fusion';
let evolutionMainId = null;
let evolutionIds = new Set();
let evolutionConfirming = false;
let lastEvolutionText = '';

// Abas do Laboratório: Fusão, Evolução, Re-Roll e Ascensão (0.9.12).
const LAB_TABS = ['fusion', 'evolution', 'reroll', 'ascension'];
function renderLab() {
  for (const t of LAB_TABS) {
    $(`lab-${t}-tab`).classList.toggle('active', labTab === t);
    $(`lab-${t}`).hidden = labTab !== t;
    $(`${t}-confirm`).hidden = labTab !== t;
  }
  if (labTab === 'fusion') renderFusion();
  else if (labTab === 'evolution') renderEvolution();
  else if (labTab === 'reroll') renderReroll();
  else renderAscension();
}

$('lab-fusion-tab').addEventListener('click', () => { labTab = 'fusion'; fusionConfirming = false; renderLab(); });
$('lab-evolution-tab').addEventListener('click', () => { labTab = 'evolution'; evolutionConfirming = false; renderLab(); });
$('lab-reroll-tab').addEventListener('click', () => { labTab = 'reroll'; renderLab(); });
$('lab-ascension-tab').addEventListener('click', () => { labTab = 'ascension'; renderLab(); });

function nextRarity(rarity) {
  return Rarity[Rarity.indexOf(rarity) + 1] || null;
}

// Heróis da mesma raridade do principal (Banco e Depósito), mais fracos primeiro.
function evolutionCandidates(main) {
  if (!main) return [];
  const power = (h) => FUSION_STATS.reduce((s, k) => s + heroStat(h, k), 0);
  return fusionCandidates()
    .filter((h) => h !== main && h.rarity === main.rarity)
    .sort((a, b) => power(a) - power(b) || a.id - b.id);
}

function evolutionPicked(main) {
  return evolutionCandidates(main).filter((h) => evolutionIds.has(h.id));
}

function updateEvolutionStatus() {
  const main = findOwnedHero(evolutionMainId);
  const picked = evolutionPicked(main);
  const n = picked.length;
  $('evolution-count').textContent = main
    ? `${n}/${EVOLUTION_COST} heróis ${main.rarity} marcados${n > EVOLUTION_COST ? ` · desmarque ${n - EVOLUTION_COST}` : ''}`
    : '';
  if (!main) setHTML('evolution-list', '');
  else if (evolutionCandidates(main).length) setHTML('evolution-list', n ? heroDeck(picked) : '');
  const ok = !!main && game.canEvolve(main, picked);
  const evoCost = main ? EVOLUTION_COIN_COST[main.rarity] : 0;
  const enough = game.wallet.coins + 1e-9 >= evoCost;
  let preview = '';
  if (main && nextRarity(main.rarity)) {
    const to = nextRarity(main.rarity);
    const def = RARITY_DEFS[to];
    const range = (k) => `${def.stats[k][0]}–${def.stats[k][1]}`;
    preview = `<div><b>${main.rarity}</b> → <b style="color:${rarityColor(to)}">${to}</b> · limite de Status ${RARITY_STAT_LIMITS[main.rarity].toLocaleString('pt-BR')} → <b>${RARITY_STAT_LIMITS[to].toLocaleString('pt-BR')}</b></div>`
      + `<div>Base nova: ${statIcon('poder')}${range('poder')} · ${statIcon('velocidade')}${range('velocidade')} · ${statIcon('estamina')}${range('estamina')} (nunca diminui) · ${statIcon('bombas')}<b>${def.stats.bombas[0]}</b> · ${statIcon('distancia')}<b>${def.stats.distancia[0]}</b> · Habilidades <b>${def.abilityCount}</b></div>`
      + `<div class="muted">Os bônus de Fusão e Upgrade continuam. ${n === EVOLUTION_COST ? `${EVOLUTION_COST} heróis ${main.rarity} serão destruídos.` : ''}</div>`
      + `<div class="${enough ? '' : 'error-text'}">Custo: <span class="coin"></span> <b>${fmtCost(evoCost)}</b>${enough ? '' : ` · faltam ${fmtCost(evoCost - game.wallet.coins)} moedas`}</div>`;
  }
  setHTML('evolution-preview', preview);
  setHTML('evolution-result', lastEvolutionText);
  const btn = $('evolution-confirm');
  btn.disabled = !ok;
  btn.className = evolutionConfirming && ok ? 'danger' : 'primary';
  const evoTxt = main && nextRarity(main.rarity) ? ` · ${fmtCost(evoCost)} moedas` : '';
  btn.textContent = (evolutionConfirming && ok ? 'Confirmar evolução' : 'Evoluir') + evoTxt;
}

function renderEvolution() {
  if (!findOwnedHero(evolutionMainId)) evolutionMainId = null;
  const main = findOwnedHero(evolutionMainId);
  // Super Místico é o topo: não evolui.
  const top = fusionCandidates().filter((h) => !nextRarity(h.rarity)).map((h) => h.id);
  $('evolution-main-pick').textContent = main ? 'Trocar herói' : 'Escolher um Herói';
  setHTML('evolution-main-info', main
    ? selectedHeroSlot(main) + `<div class="muted">Evolui para <b>${nextRarity(main.rarity)}</b> gastando ${EVOLUTION_COST} heróis ${main.rarity} e <span class="coin"></span> ${fmtCost(EVOLUTION_COIN_COST[main.rarity])}.</div>`
    : '<div class="muted">Escolha o herói que vai evoluir.</div>');
  const list = evolutionCandidates(main);
  const valid = new Set(list.map((h) => h.id));
  for (const id of [...evolutionIds]) if (!valid.has(id)) evolutionIds.delete(id);
  $('evolution-tools').hidden = !main || !list.length;
  if (main && !list.length) setHTML('evolution-list', emptyBox(`Nenhum outro herói ${main.rarity} no Banco ou no Depósito de Heróis.`));
  $('evolution-need').textContent = main && list.length < EVOLUTION_COST
    ? `Você tem ${list.length} de ${EVOLUTION_COST} heróis ${main.rarity} necessários.` : '';
  updateEvolutionStatus();
}

$('evolution-main-pick').addEventListener('click', () => {
  openCardPicker({
    title: 'Escolher herói principal',
    note: 'O herói principal sobe 1 raridade. Super Místico é o topo e não aparece aqui.',
    candidates: () => fusionCandidates().filter((h) => nextRarity(h.rarity)),
    selected: evolutionMainId ? [evolutionMainId] : [],
    onOk: ([id]) => {
      if (id !== evolutionMainId) evolutionIds.clear();
      evolutionMainId = id;
      evolutionConfirming = false;
      renderEvolution();
    },
  });
});
$('evolution-pick').addEventListener('click', () => {
  const main = findOwnedHero(evolutionMainId);
  if (!main) return;
  openCardPicker({
    title: `Escolher ${EVOLUTION_COST} heróis ${main.rarity}`,
    note: `Marque ${EVOLUTION_COST} heróis ${main.rarity}: eles serão destruídos para evoluir ${main.name}.`,
    candidates: () => evolutionCandidates(main),
    multi: true,
    selected: [...evolutionIds],
    tools: [
      { label: `Marcar ${EVOLUTION_COST} mais fracos`, run: (list, sel) => { sel.clear(); for (const h of evolutionCandidates(main).slice(0, EVOLUTION_COST)) sel.add(h.id); } },
      { label: 'Limpar', run: (list, sel) => sel.clear() },
    ],
    summary: (picked) => `${picked.length}/${EVOLUTION_COST} heróis ${main.rarity} marcados${picked.length > EVOLUTION_COST ? ` · desmarque ${picked.length - EVOLUTION_COST}` : ''}`,
    onOk: (ids) => {
      evolutionIds = new Set(ids);
      evolutionConfirming = false;
      updateEvolutionStatus();
    },
  });
});
$('evolution-auto').addEventListener('click', () => {
  evolutionIds = new Set(evolutionCandidates(findOwnedHero(evolutionMainId)).slice(0, EVOLUTION_COST).map((h) => h.id));
  evolutionConfirming = false;
  updateEvolutionStatus();
});
$('evolution-clear').addEventListener('click', () => {
  evolutionIds.clear();
  evolutionConfirming = false;
  updateEvolutionStatus();
});
$('evolution-confirm').addEventListener('click', () => {
  const main = findOwnedHero(evolutionMainId);
  const picked = evolutionPicked(main);
  if (!main || !game.canEvolve(main, picked)) return;
  if (!evolutionConfirming) {
    evolutionConfirming = true; // primeiro clique: pede confirmação
    updateEvolutionStatus();
    return;
  }
  const result = game.evolveHero(main, picked);
  evolutionConfirming = false;
  if (!result) return;
  if (picked.some((h) => h.id === selectedId)) selectedId = null;
  evolutionIds.clear();
  saveGame(game);
  lastEvolutionText = `✔ ${main.name} evoluiu: ${result.from} → <b>${result.to}</b>! `
    + FUSION_STATS.map((k) => `${statIcon(k)}${heroStat(main, k)}`).join(' · ');
  showToast(`🧬 ${main.name} evoluiu para ${result.to}!`);
  renderEvolution();
  renderPanels();
});

// ---------- Missões semanais (aba Mapa, 0.9.9a) ----------

function renderMissions() {
  game.missions.refresh();
  const s = secondsUntilWeekReset();
  const dd = Math.floor(s / 86400);
  const hh = Math.floor((s % 86400) / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  $('missions-reset').textContent = `As missões resetam em ${dd}d ${hh}h ${mm}min (toda segunda-feira, 00:00). `
    + 'A cada etapa alcançada a recompensa é entregue na hora; a última etapa dá também a recompensa de conclusão.';
  const num = (v) => Math.floor(v).toLocaleString('pt-BR');
  setHTML('missions-list', WEEKLY_MISSIONS.map((m) => {
    const done = game.missions.isCompleted(m);
    const stage = game.missions.stage(m);
    const count = game.missions.count(m);
    const goal = game.missions.nextGoal(m);
    const steps = m.goals.map((g, i) => `<span class="mission-step ${i < stage ? 'ok' : i === stage ? 'now' : ''}">${i < stage ? '✔ ' : ''}${num(g)}</span>`).join('');
    return `
      <div class="mission ${done ? 'done' : ''}">
        <div class="mission-head"><b>${m.label}</b><span>${done ? 'Concluída ✔' : `Etapa ${stage + 1}/${m.goals.length} · ${num(count)}/${num(goal)}`}</span></div>
        <div class="muted">${m.desc}</div>
        <div class="bar"><div style="width:${Math.min(100, (100 * count) / goal)}%"></div></div>
        <div class="mission-steps">${steps}</div>
        <div class="muted">${done ? 'Todas as etapas concluídas' : `Próxima etapa: <b>${missionRewardText(stageRewardAt(m, stage + 1))}</b>`} · Conclusão: <b>${missionRewardText(m.finalReward)}</b></div>
      </div>`;
  }).join(''));
}

$('open-missions').addEventListener('click', () => {
  renderMissions();
  $('missions-modal').classList.add('open');
});
$('missions-close').addEventListener('click', () => $('missions-modal').classList.remove('open'));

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

// Descrição curta de cada habilidade (menu do herói no mapa).
const ABILITY_DESCRIPTIONS = {
  [Ability.DANO_BAU]: '+5% de dano em baús',
  [Ability.DANO_JAULA]: '+10% de dano em jaulas',
  [Ability.EXPLOSAO_ATRAVESSAVEL]: 'A explosão atravessa objetos até o fim do Range',
  [Ability.GUARDAR_ENERGIA]: 'Bombas custam 20% menos Energia',
  [Ability.RESTAURACAO]: '+0,5 de Energia por minuto',
  [Ability.ARREMESSAR_BOMBA]: 'Chuta bombas para longe',
  [Ability.ATRAVESSAR_BLOCO]: 'Anda através de blocos',
  [Ability.REGEN_ACELERADA]: '+50% em toda recarga da Bateria',
  [Ability.REGEN_APRIMORADA]: '+1,5 de Energia por minuto',
  [Ability.REGEN_MASTER]: '+5 de Energia por minuto',
  [Ability.REGEN_EXPLOSIVA]: '+0,2 de Energia por bomba colocada',
  [Ability.RARIDADE_BAU]: 'Baús mais raros no próximo mapa',
  [Ability.CHANCE_BAU]: '+5% de baús no próximo mapa',
  [Ability.CHANCE_JAULA]: '+5% de jaulas no próximo mapa',
  [Ability.MAIS_GANHO]: '+10% de moedas nos baús que destrói',
};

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
      <b>${h.name}</b> <span class="rarity" style="color:${rarityColor(h.rarity)}">${h.rarity}</span> <span class="badge">Nv. ${h.level}</span>
      <button class="secondary detail-close" data-act="close-detail" data-id="${h.id}" aria-label="Fechar">✕</button>
    </div>
    <div class="muted">${heroStatus(h)}</div>
    <div class="detail-stats">
      <span>${statIcon('poder')}<b>${statText(h, 'poder')}</b></span>
      <span>${statIcon('velocidade')}<b>${statText(h, 'velocidade')}</b></span>
      <span>${statIcon('estamina')}<b>${statText(h, 'estamina')}</b></span>
      <span>${statIcon('bombas')}<b>${s.bombas}</b></span>
      <span>${statIcon('distancia')}<b>${s.distancia}</b></span>
      <span>Bombas disponíveis <b>${s.bombas - h.activeBombs}/${s.bombas}</b></span>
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
      <div class="hcard-art">${heroPortrait(h, 'hcard-img')}<div class="hcard-rarity">${h.rarity}</div>${extra}</div>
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

$('summon-skip').addEventListener('click', () => { if (summonAnim) summonAnim.finish(); });
$('summon-ok').addEventListener('click', () => $('summon-modal').classList.remove('open'));

function drainEvents() {
  for (const ev of game.events.splice(0)) showToast(ev.text);
}

// ---------- Configurações: modo Usuário / Administrador ----------

const MODE_STORAGE_KEY = 'bomber-idle-mode';

function isAdmin() {
  return document.body.classList.contains('admin');
}

function setMode(mode) {
  const admin = mode === 'admin';
  document.body.classList.toggle('admin', admin);
  document.querySelectorAll('.mode-option').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  // 0.9.9j: a escolha de modo só aparece nas Configurações com o modo
  // Administrador ligado (ele é ativado clicando 5x rápido na engrenagem).
  $('admin-mode-section').hidden = !admin;
  if (!admin) {
    // Modo Usuário: jogo real, sem pausa e em velocidade normal
    paused = false;
    $('pause').textContent = 'Pausar';
    speedSelect.value = '1';
  }
  try { localStorage.setItem(MODE_STORAGE_KEY, mode); } catch { /* sem armazenamento: só não lembra o modo */ }
}

function openSettings() {
  renderErrorLog();
  $('settings-modal').classList.add('open');
}

// Acesso oculto ao modo Administrador: 5 cliques rápidos na engrenagem.
// Cada clique espera um instante antes de abrir as Configurações (a janela
// cobriria a engrenagem e impediria os próximos cliques).
const ADMIN_TAPS = 5;
const ADMIN_TAP_GAP_MS = 450;
let gearTaps = 0;
let gearTimer = null;
$('open-settings').addEventListener('click', () => {
  clearTimeout(gearTimer);
  gearTaps += 1;
  if (gearTaps >= ADMIN_TAPS) {
    gearTaps = 0;
    if (!isAdmin()) {
      setMode('admin');
      showToast('🔧 Modo Administrador ativado.');
    }
    openSettings();
    return;
  }
  gearTimer = setTimeout(() => { gearTaps = 0; openSettings(); }, ADMIN_TAP_GAP_MS);
});

// ---------- Tema: Escuro, Claro ou do Sistema (0.9.9j) ----------
const THEME_STORAGE_KEY = 'bomber-idle-theme';
const systemDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
let themeChoice = 'dark';
function applyTheme(choice) {
  themeChoice = ['dark', 'light', 'system'].includes(choice) ? choice : 'dark';
  const light = themeChoice === 'light' || (themeChoice === 'system' && systemDark && !systemDark.matches);
  document.documentElement.classList.toggle('theme-light', light);
  document.querySelectorAll('.theme-option[data-theme]').forEach((b) => b.classList.toggle('active', b.dataset.theme === themeChoice));
  try { localStorage.setItem(THEME_STORAGE_KEY, themeChoice); } catch { /* só não lembra */ }
}
document.querySelector('.theme-options').addEventListener('click', (e) => {
  const opt = e.target.closest('.theme-option');
  if (opt) applyTheme(opt.dataset.theme);
});
if (systemDark) {
  const onSystemChange = () => { if (themeChoice === 'system') applyTheme('system'); };
  if (systemDark.addEventListener) systemDark.addEventListener('change', onSystemChange);
  else if (systemDark.addListener) systemDark.addListener(onSystemChange);
}
{
  let savedTheme = 'dark';
  try { savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || 'dark'; } catch { /* padrão */ }
  applyTheme(savedTheme);
}
// Tamanho da fonte (0.9.22): escala todos os font-size em px da folha de
// estilo do jogo. Médio = tamanhos originais.
const FONT_STORAGE_KEY = 'bomber-idle-font-size';
const FONT_SCALES = { small: 0.85, medium: 1, large: 1.18 };
const fontBaseSizes = new Map();
let fontChoice = 'medium';
function collectFontRules(rules, out) {
  for (const r of rules) {
    if (r.style && r.style.fontSize && /px$/.test(r.style.fontSize)) out.push(r);
    if (r.cssRules) collectFontRules(r.cssRules, out);
  }
}
function applyFontSize(choice) {
  fontChoice = FONT_SCALES[choice] ? choice : 'medium';
  const scale = FONT_SCALES[fontChoice];
  if (!fontBaseSizes.size) {
    const rules = [];
    for (const sheet of document.styleSheets) {
      try { collectFontRules(sheet.cssRules, rules); } catch { /* folha externa */ }
    }
    for (const r of rules) {
      fontBaseSizes.set(r, { px: parseFloat(r.style.fontSize), prio: r.style.getPropertyPriority('font-size') });
    }
  }
  for (const [r, { px, prio }] of fontBaseSizes) {
    r.style.setProperty('font-size', `${Math.round(px * scale)}px`, prio);
  }
  document.documentElement.dataset.fontSize = fontChoice;
  document.querySelectorAll('.font-options .theme-option').forEach((b) => b.classList.toggle('active', b.dataset.font === fontChoice));
  try { localStorage.setItem(FONT_STORAGE_KEY, fontChoice); } catch { /* só não lembra */ }
}
document.querySelector('.res-options').addEventListener('click', (e) => {
  const opt = e.target.closest('.theme-option');
  if (opt) applyResolution(opt.dataset.res);
});
{
  let savedRes = 'auto';
  try { savedRes = localStorage.getItem(RESOLUTION_STORAGE_KEY) || 'auto'; } catch { /* padrão */ }
  applyResolution(savedRes);
}
document.querySelector('.font-options').addEventListener('click', (e) => {
  const opt = e.target.closest('.theme-option');
  if (opt) applyFontSize(opt.dataset.font);
});
{
  let savedFont = 'medium';
  try { savedFont = localStorage.getItem(FONT_STORAGE_KEY) || 'medium'; } catch { /* padrão */ }
  applyFontSize(savedFont);
}
$('error-log-copy').addEventListener('click', () => {
  const text = $('error-log-text');
  text.select();
  try { navigator.clipboard.writeText(text.value); } catch { document.execCommand('copy'); }
  showToast('Erros copiados.');
});
$('error-log-clear').addEventListener('click', () => {
  errorLog = [];
  try { localStorage.removeItem(ERROR_STORAGE_KEY); } catch { /* nada */ }
  renderErrorLog();
});
$('settings-close').addEventListener('click', () => $('settings-modal').classList.remove('open'));
document.querySelector('.mode-options').addEventListener('click', (e) => {
  const opt = e.target.closest('.mode-option');
  if (!opt) return;
  setMode(opt.dataset.mode);
  $('settings-modal').classList.remove('open');
});

let savedMode = 'usuario';
try { savedMode = localStorage.getItem(MODE_STORAGE_KEY) || 'usuario'; } catch { /* usa o padrão */ }
setMode(savedMode);

// ---------- Salvamento automático ----------

let autosaveBlocked = false;
function autosave() {
  // Durante o cálculo offline não salva: se o jogador fechar no meio,
  // o save antigo continua valendo e o cálculo é refeito na próxima vez.
  // Com a aba escondida também não: o jogo está congelado, e salvar de novo
  // apagaria o tempo fora (que é calculado ao voltar ou ao reabrir).
  if (!autosaveBlocked && !offlineRunning && hiddenAt === null) saveGame(game);
}

// ---------- Saiu da tela e voltou ----------
// Com a aba escondida (outra aba, outro app no celular, tela bloqueada) o
// navegador congela o jogo. Ao voltar, o tempo fora é simulado: até 10s na
// hora, sem aviso; mais que isso com a tela de "Bem-vindo de volta!".
let hiddenAt = null;

function onLeave() {
  if (hiddenAt !== null) return;
  autosave();
  hiddenAt = Date.now();
}

function onReturn() {
  if (hiddenAt === null) return;
  const away = (Date.now() - hiddenAt) / 1000;
  hiddenAt = null;
  last = performance.now(); // o primeiro quadro não conta o tempo fora
  if (offlineRunning || away <= 0) return;
  if (away < OFFLINE_MIN_SECONDS) {
    for (let t = 0; t < away; t += OFFLINE_STEP_SECONDS) game.update(Math.min(OFFLINE_STEP_SECONDS, away - t));
    autosave();
  } else {
    runOfflineProgress(Math.min(away, OFFLINE_MAX_SECONDS));
  }
}

setInterval(autosave, AUTOSAVE_SECONDS * 1000);
window.addEventListener('pagehide', onLeave);
window.addEventListener('pageshow', (e) => { if (e.persisted) onReturn(); }); // voltou do cache (celular)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') onLeave();
  else onReturn();
});

$('reset-save').addEventListener('click', () => {
  if (!confirm('Apagar todo o progresso salvo e começar do zero? Isso não pode ser desfeito.')) return;
  autosaveBlocked = true; // impede salvar de novo enquanto recarrega
  deleteSave();
  location.reload();
});

// ---------- Progresso offline ----------

function formatDuration(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}min`;
  if (m > 0) return `${m}min`;
  return `${Math.floor(seconds)}s`;
}

function runOfflineProgress(seconds) {
  offlineRunning = true;
  $('offline-title').textContent = 'Bem-vindo de volta!';
  $('offline-body').innerHTML = `
    <p>Você ficou fora por <b>${formatDuration(seconds)}</b>. Calculando o que seus heróis fizeram...</p>
    <div class="bar offline-bar"><div id="offline-progress" style="width:0%"></div></div>`;
  $('offline-ok').hidden = true;
  $('offline-modal').classList.add('open');

  simulateOffline(game, seconds,
    (p) => { $('offline-progress').style.width = `${Math.round(p * 100)}%`; },
    (r) => {
      offlineRunning = false;
      game.coinDrops = []; // moedas do tempo fora não voam pela tela
      last = performance.now();
      saveGame(game);
      const coins = r.coins.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const events = game.events.splice(0);
      const MAX_EVENTS = 6;
      $('offline-body').innerHTML = `
        <p>Enquanto você esteve fora por <b>${formatDuration(r.seconds)}</b>:</p>
        <div class="offline-summary">
          <div><span class="coin"></span> <b>+${coins}</b> moedas</div>
          ${r.essence > 0 ? `<div>${essenceIcon()} <b>+${fmtEssence(r.essence)}</b> Essências</div>` : ''}
          <div><b>${r.mapsCleared}</b> mapa(s) limpo(s)</div>
          ${r.caged > 0 ? `<div><b>+${r.caged}</b> herói(s) em jaula para libertar</div>` : ''}
        </div>
        ${events.length ? `<div class="muted" style="text-align:left">${events.slice(-MAX_EVENTS).map((ev) => `• ${ev.text}`).join('<br>')}
          ${events.length > MAX_EVENTS ? `<br>… e mais ${events.length - MAX_EVENTS} recompensa(s)` : ''}</div>` : ''}
        ${r.capped ? `<p class="muted">O progresso offline vai até ${OFFLINE_MAX_SECONDS / 3600} horas.</p>` : ''}`;
      $('offline-ok').hidden = false;
      renderPanels();
    });
}

$('offline-ok').addEventListener('click', () => $('offline-modal').classList.remove('open'));

// Compra que passou do limite e ficou sem escolha (ex.: a página foi fechada).
if (game.pendingPurchase) openOverflow();

if (starterHero) {
  showHeroPopup(starterHero, 'Seu primeiro herói!', 'Presente de boas-vindas. Ele já está no mapa trabalhando.');
} else {
  const away = offlineSecondsFor(game);
  if (away > 0) runOfflineProgress(away);
}
requestAnimationFrame(frame);
