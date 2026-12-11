const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);
const speedSelect = $('speed');

const DEBUG_DAMAGE = 10; // dano de teste ao clicar numa célula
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

// ---------- Abas ----------

function showTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.page').forEach((p) => p.classList.toggle('active', p.id === `page-${tab}`));
  renderPanels();
}

document.querySelector('nav').addEventListener('click', (e) => {
  const btn = e.target.closest('.tab');
  if (btn) showTab(btn.dataset.tab);
});

// ---------- Textos ----------

function describeCell(x, y) {
  const parts = [`(${x}, ${y})`];
  const obj = game.map.getObject(x, y);
  if (!obj) parts.push('Vazio');
  else {
    const def = getObjectDef(obj.type);
    parts.push(obj.type, def.destructible ? `Vida ${fmt(obj.hp)}/${obj.maxHp}` : 'Indestrutível');
    if (def.coins) parts.push(`Drop ${def.coins.toLocaleString('pt-BR')} moeda(s)`);
  }
  const bomb = game.bombAt(x, y);
  if (bomb) parts.push(`Bomba de ${bomb.owner.name} (${bomb.timer.toFixed(1)}s, poder ${bomb.power}, distância ${bomb.range})`);
  return parts.join(' · ');
}

function heroStatus(h) {
  if (h.location === HeroLocation.CASA || h.location === HeroLocation.DESCANSO) {
    const where = h.location === HeroLocation.CASA ? 'Na casa' : 'Descansando';
    if (h.stamina >= h.stats.estamina) return `${where} · estamina cheia`;
    return `${where} · +${fmt(game.offMapStaminaPerMinute(h))}/min`;
  }
  if (h.state === 'descansando') return 'Recuperando no mapa';
  if (h.idle) return h.activeBombs > 0 ? 'Esperando explosão' : 'Sem alvos';
  if (h.waitingBomb) return 'Esperando bomba';
  return 'Trabalhando';
}

// action / actions: botão(ões) opcionais { label, act, cls, disabled } dentro do cartão
function heroCard(h, { full = true, clickable = false, action = null, actions = null } = {}) {
  const buttons = actions || (action ? [action] : []);
  const s = h.stats;
  const abilities = h.abilities.size ? [...h.abilities].join(', ') : 'Nenhuma';
  const stamPct = (100 * h.stamina) / s.estamina;
  const classes = ['hero', clickable ? 'clickable' : '', h.id === selectedId ? 'selected' : ''].join(' ');
  return `
    <div class="${classes}" data-id="${h.id}">
      <div class="hero-head">
        <span class="dot" style="background:${rarityColor(h.rarity)}">${h.id}</span>
        <b>${h.name}</b> <span class="rarity">${h.rarity}</span>
        <span class="badge">Nv. ${h.level}</span>
        <span class="status">${heroStatus(h)}</span>
      </div>
      ${full ? `<div class="stats">Poder ${s.poder} · Velocidade ${s.velocidade} · Estamina ${s.estamina} · Bombas ${s.bombas} · Distância ${s.distancia}</div>` : ''}
      <div class="bar"><div style="width:${stamPct}%"></div></div>
      <div class="stats">Estamina ${fmt(h.stamina)}/${s.estamina} · Bombas disponíveis ${s.bombas - h.activeBombs}/${s.bombas}</div>
      ${full ? `<div class="stats">Habilidades: ${abilities}</div>` : ''}
      ${buttons.length ? `<div class="hero-actions">${buttons.map((a) =>
        `<button class="${a.cls || ''}" data-act="${a.act}" data-id="${h.id}" ${a.disabled ? 'disabled' : ''}>${a.label}</button>`).join('')}</div>` : ''}
    </div>`;
}

// Botão "Melhorar" dos cartões da aba Heróis
function upgradeAction(h) {
  if (h.level >= HERO_MAX_LEVEL) return { label: 'Nível máximo', act: 'upgrade', disabled: true };
  return {
    label: `Melhorar · ${HERO_UPGRADE_COST} moedas`,
    act: 'upgrade',
    cls: 'primary',
    disabled: !game.canUpgradeHero(h),
  };
}

// Botões da aba Heróis: Melhorar, Descansar e Trabalhar.
// No mapa: "Trabalhar" desativado. Descansando (ou na casa): "Descansar" desativado.
function heroTabActions(h) {
  const onMap = h.location === HeroLocation.MAPA;
  return [
    upgradeAction(h),
    { label: 'Descansar', act: 'to-rest', disabled: !onMap },
    { label: 'Trabalhar', act: 'to-map', disabled: onMap },
  ];
}

const emptyBox = (text) => `<div class="empty">${text}</div>`;

// Só troca o HTML quando o conteúdo mudou (evita recriar botões à toa).
function setHTML(id, html) {
  const el = $(id);
  if (el.dataset.html !== html) {
    el.innerHTML = html;
    el.dataset.html = html;
  }
}

// ---------- Painéis ----------

function renderPanels() {
  $('wallet').textContent = game.wallet.format();

  if (activeTab === 'mapa') {
    const counts = game.map.countByType();
    $('map-title').textContent = `Mapa nº ${game.mapNumber}`;
    $('info').textContent = Object.values(ObjectType).map((t) => `${t}: ${counts[t] || 0}`).join(' · ');
    $('cell-info').textContent = hover
      ? describeCell(hover.x, hover.y)
      : 'Passe o mouse sobre uma célula · clique para causar 10 de dano · clique num herói para ver o alvo';
    const onMap = game.mapHeroes;
    setHTML('map-heroes', onMap.length
      ? onMap.map((h) => heroCard(h, { full: false, clickable: true })).join('')
      : emptyBox('Nenhum herói no mapa. Envie heróis da Casa para o mapa.'));
  }

  const caged = game.cagedHeroes.length;
  $('caged-badge').textContent = caged > 0 ? caged : '';
  $('wheel-badge').textContent = game.wheel.canSpin() ? '1' : '';

  if (activeTab === 'roleta' && typeof renderWheelPanel === 'function') renderWheelPanel();

  if (activeTab === 'herois') {
    const full = game.isHeroLimitReached;
    $('heroes-count').textContent = `${game.heroes.length}/${HERO_LIMIT} heróis`
      + (full ? ' · limite atingido (venda um herói na Loja para liberar vaga)' : '');
    $('caged-count').textContent = caged > 0
      ? `${caged} herói(s) preso(s) em jaula esperando para ser libertado(s)`
      : 'Nenhum herói preso em jaula';
    $('release-hero').disabled = caged === 0 || full;
    $('release-hero').textContent = caged > 0 && full ? 'Limite de heróis' : 'Libertar';
    setHTML('all-heroes', game.heroes.map((h) => heroCard(h, { actions: heroTabActions(h) })).join('') || emptyBox('Nenhum herói.'));
  }

  if (activeTab === 'loja') {
    const { shop, wallet } = game;
    const secs = Math.max(0, Math.ceil(shop.timeToRefresh));
    $('shop-timer').textContent = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
    $('shop-free').textContent = shop.freeRolls > 0
      ? 'Você tem 1 rolagem gratuita'
      : `Sem rolagem gratuita · próxima rolagem custa ${shop.rerollCost} moedas`;
    const cost = shop.rerollCost;
    const btn = $('shop-reroll');
    btn.textContent = cost === 0 ? 'Rolar loja (grátis)' : `Rolar loja · ${cost} moedas`;
    btn.disabled = wallet.coins < cost;

    setHTML('shop-offers', shop.offers.map((o, i) => {
      if (!o) return '<div class="hero sold"><div class="empty">Vendido</div></div>';
      const s = o.stats;
      const price = rarityPrice(o.rarity);
      const abilities = o.abilities.length ? o.abilities.join(', ') : 'Nenhuma';
      return `
        <div class="hero" style="--rarity:${rarityColor(o.rarity)}">
          <div class="hero-head">
            <span class="dot" style="background:${rarityColor(o.rarity)}"></span>
            <b>${o.rarity}</b>
          </div>
          <div class="stats stat-list">
            Poder ${s.poder}<br>Velocidade ${s.velocidade}<br>Estamina ${s.estamina}<br>
            Bombas ${s.bombas}<br>Distância ${s.distancia}
          </div>
          <div class="stats">Habilidades: ${abilities}</div>
          <button class="primary" data-act="buy-offer" data-index="${i}" ${wallet.coins < price || game.isHeroLimitReached ? 'disabled' : ''}>
            ${game.isHeroLimitReached ? `Limite de ${HERO_LIMIT} heróis` : `Comprar · ${price.toLocaleString('pt-BR')} moedas`}</button>
        </div>`;
    }).join(''));
  }

  if (activeTab === 'casa') {
    const { house, wallet } = game;

    // Pop-up "Comprar Casa" enquanto o jogador não tem a casa
    // Sem casa: só o painel de compra. Com casa: upgrades e listas.
    $('buy-house-panel').hidden = house.owned;
    $('house-content').hidden = !house.owned;
    if (!house.owned) {
      const price = HOUSE_TIERS[0].price;
      $('house-price').textContent = price.toLocaleString('pt-BR');
      $('house-balance').textContent = wallet.coins >= price
        ? `Seu saldo: ${wallet.format()} moedas`
        : `Seu saldo: ${wallet.format()} moedas · faltam ${(price - wallet.coins).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
      $('buy-house').disabled = wallet.coins < price;
    }

    // Upgrades progressivos: só o próximo tier pode ser comprado
    setHTML('house-upgrades', HOUSE_TIERS.map((t) => {
      const isOwned = house.tier >= t.tier;
      const isNext = house.tier + 1 === t.tier;
      let state;
      if (isOwned) state = `<div class="tier-state">${house.tier === t.tier ? 'Tier atual' : 'Comprado'}</div>`;
      else if (isNext) {
        state = `<button class="primary" data-act="buy-tier" ${wallet.coins < t.price ? 'disabled' : ''}>
          Comprar por ${t.price.toLocaleString('pt-BR')} moedas</button>`;
      } else state = `<div class="tier-state">Requer Tier ${t.tier - 1}</div>`;
      const cls = isOwned ? 'owned' : isNext ? '' : 'locked';
      return `
        <div class="tier ${cls}">
          <h4>Tier ${t.tier}${t.tier === 1 ? ' · Base' : ''}</h4>
          <div>Restaura ${t.staminaPerMinute.toLocaleString('pt-BR')} de estamina por minuto</div>
          <div class="muted">Preço: ${t.price.toLocaleString('pt-BR')} moedas</div>
          ${state}
        </div>`;
    }).join(''));

    const inHouse = game.houseHeroes;
    // Lado direito: quem pode ir para a casa (no mapa ou descansando fora dela)
    const onMap = game.heroes.filter((h) => h.location !== HeroLocation.CASA);
    $('house-title').textContent = `Na casa (${inHouse.length})`;
    $('field-title').textContent = `Fora da casa (${onMap.length})`;
    setHTML('house-heroes', inHouse.length
      ? inHouse.map((h) => heroCard(h, { action: { label: 'Enviar para o mapa', act: 'to-map' } })).join('')
      : emptyBox('Nenhum herói na casa.'));
    setHTML('field-heroes', onMap.length
      ? onMap.map((h) => heroCard(h, { action: { label: 'Enviar para a casa', act: 'to-house' } })).join('')
      : emptyBox('Nenhum herói no mapa.'));
  }
}

// pointerdown (e não click): os painéis são redesenhados a cada 0,25s e um
// click poderia começar num elemento e terminar no substituto.
document.querySelector('main').addEventListener('pointerdown', (e) => {
  const go = e.target.closest('button[data-go]');
  if (go) {
    showTab(go.dataset.go);
    return;
  }
  const buyOffer = e.target.closest('button[data-act="buy-offer"]');
  if (buyOffer) {
    if (!buyOffer.disabled) {
      const hero = game.buyShopHero(Number(buyOffer.dataset.index));
      if (hero) showHeroPopup(hero, 'Herói comprado!');
    }
    renderPanels();
    return;
  }
  const reroll = e.target.closest('#shop-reroll');
  if (reroll) {
    if (!reroll.disabled) game.shop.reroll(game.wallet);
    renderPanels();
    return;
  }
  if (e.target.closest('#buy-house') || e.target.closest('button[data-act="buy-tier"]')) {
    if (!e.target.closest('button').disabled) game.house.buyNext(game.wallet);
    renderPanels();
    return;
  }
  const btn = e.target.closest('button[data-act]');
  if (btn) {
    const hero = game.heroes.find((h) => h.id === Number(btn.dataset.id));
    if (hero && btn.dataset.act === 'to-house') game.sendToHouse(hero);
    if (hero && btn.dataset.act === 'to-map' && !btn.disabled) game.sendToMap(hero);
    if (hero && btn.dataset.act === 'to-rest' && !btn.disabled) game.sendToRest(hero);
    if (hero && btn.dataset.act === 'upgrade' && !btn.disabled) openUpgradeConfirm(hero);
    renderPanels();
    return;
  }
  const card = e.target.closest('.hero.clickable');
  if (card) {
    const id = Number(card.dataset.id);
    selectedId = selectedId === id ? null : id;
    renderPanels();
  }
});

// ---------- Loop ----------

let last = performance.now();
let panelTimer = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!paused && !offlineRunning) {
    const speed = Number(speedSelect.value);
    // Passos pequenos para a simulação ficar estável em velocidade alta
    const steps = Math.ceil(speed);
    for (let i = 0; i < steps; i++) game.update((dt * speed) / steps);
  }
  if (activeTab === 'mapa') drawGame(ctx, game, hover, selectedId);
  panelTimer -= dt;
  if (panelTimer <= 0) {
    renderPanels();
    panelTimer = PANEL_REFRESH_SECONDS;
  }
  requestAnimationFrame(frame);
}

// ---------- Controles ----------

function cellFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((e.clientX - rect.left) / rect.width) * game.map.cols);
  const y = Math.floor(((e.clientY - rect.top) / rect.height) * game.map.rows);
  return game.map.inBounds(x, y) ? { x, y } : null;
}

canvas.addEventListener('mousemove', (e) => { hover = cellFromEvent(e); });
canvas.addEventListener('mouseleave', () => { hover = null; });
canvas.addEventListener('click', (e) => {
  if (!isAdmin()) return; // dano por clique é ferramenta de teste
  const cell = cellFromEvent(e);
  if (cell) game.damageAt(cell.x, cell.y, DEBUG_DAMAGE);
});

$('regen').addEventListener('click', () => game.newMap());
$('add-hero').addEventListener('click', () => {
  if (!game.addHero(randomHero())) alert(`Limite de ${HERO_LIMIT} heróis atingido.`);
  renderPanels();
});
function showHeroPopup(h, title, note = 'O herói já foi para o mapa trabalhar.') {
  $('released-title').textContent = title;
  const s = h.stats;
  const abilities = h.abilities.size ? [...h.abilities].join(', ') : 'Nenhuma';
  $('released-hero').innerHTML = `
    <div><b>${h.name}</b></div>
    <div class="released-rarity" style="background:${rarityColor(h.rarity)}">${h.rarity}</div>
    <div class="released-stats">
      <span>Poder ${s.poder}</span><span>Velocidade ${s.velocidade}</span>
      <span>Estamina ${s.estamina}</span><span>Bombas ${s.bombas}</span>
      <span>Distância ${s.distancia}</span>
    </div>
    <div class="muted">Habilidades: ${abilities}</div>
    <div class="muted" style="margin-top:6px">${note}</div>`;
  $('released-modal').classList.add('open');
}

$('release-hero').addEventListener('click', () => {
  const hero = game.releaseCagedHero();
  if (hero) showHeroPopup(hero, 'Herói libertado!');
  renderPanels();
});
$('released-ok').addEventListener('click', () => $('released-modal').classList.remove('open'));

$('add-coins').addEventListener('click', () => { game.wallet.add(1000); renderPanels(); });
$('pause').addEventListener('click', (e) => {
  paused = !paused;
  e.target.textContent = paused ? 'Continuar' : 'Pausar';
});

// ---------- Upgrade de herói (aba Heróis) ----------

let pendingUpgradeId = null;

function openUpgradeConfirm(hero) {
  pendingUpgradeId = hero.id;
  $('upgrade-body').innerHTML = `
    <p>Quer mesmo melhorar <b>${hero.name}</b> (${hero.rarity})?</p>
    <div class="upgrade-diff">
      <div>Nível <b>${hero.level}</b> → <b>${hero.level + 1}</b></div>
      <div>Poder <b>${hero.stats.poder}</b> → <b>${hero.stats.poder + HERO_UPGRADE_POWER}</b></div>
    </div>
    <div class="price"><span class="coin"></span> ${HERO_UPGRADE_COST}</div>`;
  $('upgrade-modal').classList.add('open');
}

function closeUpgradeConfirm() {
  pendingUpgradeId = null;
  $('upgrade-modal').classList.remove('open');
}

$('upgrade-cancel').addEventListener('click', closeUpgradeConfirm);
$('upgrade-confirm').addEventListener('click', () => {
  const hero = game.heroes.find((h) => h.id === pendingUpgradeId);
  if (hero) game.upgradeHero(hero);
  closeUpgradeConfirm();
  renderPanels();
});

// ---------- Venda de heróis (Loja) ----------

let pendingSellId = null; // herói esperando o clique de confirmação

function renderSellList() {
  const onlyOne = game.heroes.length <= 1;
  $('sell-note').textContent = onlyOne
    ? 'Você precisa manter pelo menos 1 herói.'
    : `Valor de venda: ${Math.round(SELL_RATE * 100)}% do preço da loja.`;
  $('sell-list').innerHTML = game.heroes.map((h) => {
    const s = h.stats;
    const value = heroSellValue(h).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
    const confirming = pendingSellId === h.id;
    const where = { casa: 'Na casa', descanso: 'Descansando' }[h.location] || 'No mapa';
    return `
      <div class="sell-row">
        <span class="dot" style="background:${rarityColor(h.rarity)}">${h.id}</span>
        <div class="sell-info">
          <div><b>${h.name}</b> <span class="rarity">${h.rarity}</span> <span class="badge">${where}</span></div>
          <div class="stats">P ${s.poder} · V ${s.velocidade} · E ${s.estamina} · B ${s.bombas} · D ${s.distancia} · ${h.abilities.size} hab.</div>
        </div>
        <button class="${confirming ? 'danger' : 'primary'}" data-sell="${h.id}" ${onlyOne ? 'disabled' : ''}>
          ${confirming ? `Confirmar · +${value}` : `Vender · ${value}`}
        </button>
      </div>`;
  }).join('');
}

$('open-sell').addEventListener('click', () => {
  pendingSellId = null;
  renderSellList();
  $('sell-modal').classList.add('open');
});
$('sell-close').addEventListener('click', () => $('sell-modal').classList.remove('open'));
$('sell-list').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-sell]');
  if (!btn || btn.disabled) return;
  const id = Number(btn.dataset.sell);
  if (pendingSellId !== id) {
    pendingSellId = id; // primeiro clique: pede confirmação
  } else {
    const hero = game.heroes.find((h) => h.id === id);
    if (hero) game.sellHero(hero);
    if (selectedId === id) selectedId = null;
    pendingSellId = null;
  }
  renderSellList();
  renderPanels();
});

// ---------- Configurações: modo Usuário / Administrador ----------

const MODE_STORAGE_KEY = 'bomber-idle-mode';

function isAdmin() {
  return document.body.classList.contains('admin');
}

function setMode(mode) {
  const admin = mode === 'admin';
  document.body.classList.toggle('admin', admin);
  document.querySelectorAll('.mode-option').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  if (!admin) {
    // Modo Usuário: jogo real, sem pausa e em velocidade normal
    paused = false;
    $('pause').textContent = 'Pausar';
    speedSelect.value = '1';
  }
  try { localStorage.setItem(MODE_STORAGE_KEY, mode); } catch { /* sem armazenamento: só não lembra o modo */ }
}

$('open-settings').addEventListener('click', () => $('settings-modal').classList.add('open'));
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
  if (!autosaveBlocked && !offlineRunning) saveGame(game);
}

setInterval(autosave, AUTOSAVE_SECONDS * 1000);
// Salva também ao fechar/recarregar/trocar de aba do navegador
window.addEventListener('pagehide', autosave);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') autosave();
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
      saveGame(game);
      const coins = r.coins.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      $('offline-body').innerHTML = `
        <p>Enquanto você esteve fora por <b>${formatDuration(r.seconds)}</b>:</p>
        <div class="offline-summary">
          <div><span class="coin"></span> <b>+${coins}</b> moedas</div>
          <div><b>${r.mapsCleared}</b> mapa(s) limpo(s)</div>
          ${r.caged > 0 ? `<div><b>+${r.caged}</b> herói(s) em jaula para libertar</div>` : ''}
        </div>
        ${r.capped ? `<p class="muted">O progresso offline vai até ${OFFLINE_MAX_SECONDS / 3600} horas.</p>` : ''}`;
      $('offline-ok').hidden = false;
      renderPanels();
    });
}

$('offline-ok').addEventListener('click', () => $('offline-modal').classList.remove('open'));

if (starterHero) {
  showHeroPopup(starterHero, 'Seu primeiro herói!', 'Presente de boas-vindas. Ele já está no mapa trabalhando.');
} else {
  const away = offlineSecondsFor(game);
  if (away > 0) runOfflineProgress(away);
}
requestAnimationFrame(frame);
