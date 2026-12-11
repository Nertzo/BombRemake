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

// Valor efetivo de um atributo, mostrando o bônus de fusão separado: "12 (+5)".
function statText(h, key) {
  const bonus = (h.fusionBonus && h.fusionBonus[key]) || 0;
  return bonus ? `${h.stats[key]} <span class="bonus">(+${bonus})</span>` : `${h.stats[key]}`;
}

function statsLine(h) {
  return `Poder ${statText(h, 'poder')} · Velocidade ${statText(h, 'velocidade')} · Estamina ${statText(h, 'estamina')}`
    + ` · Bombas ${h.stats.bombas} · Distância ${h.stats.distancia}`;
}

function heroStatus(h) {
  if (h.location === HeroLocation.CASA) {
    if (h.stamina >= heroMaxStamina(h)) return 'Na casa · estamina cheia';
    return `Na casa · +${fmt(game.staminaPerMinute(h))}/min`;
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
  const maxStamina = heroMaxStamina(h);
  const stamPct = (100 * h.stamina) / maxStamina;
  const classes = ['hero', clickable ? 'clickable' : '', h.id === selectedId ? 'selected' : ''].join(' ');
  return `
    <div class="${classes}" data-id="${h.id}">
      <div class="hero-head">
        <span class="dot" style="background:${rarityColor(h.rarity)}">${h.id}</span>
        <b>${h.name}</b> <span class="rarity">${h.rarity}</span>
        <span class="badge">Nv. ${h.level}</span>
        <span class="status">${heroStatus(h)}</span>
      </div>
      ${full ? `<div class="stats">${statsLine(h)}</div>` : ''}
      <div class="bar"><div style="width:${stamPct}%"></div></div>
      <div class="stats">Estamina ${fmt(h.stamina)}/${maxStamina} · Bombas disponíveis ${s.bombas - h.activeBombs}/${s.bombas}</div>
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

// Botões da aba Heróis: Melhorar e Trabalhar (tira da casa e manda para o mapa).
// No mapa o herói já recupera 0,5 de estamina por minuto sozinho.
function heroTabActions(h) {
  const onMap = h.location === HeroLocation.MAPA;
  return [
    upgradeAction(h),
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
    $('map-title').textContent = `Mapa nº ${game.mapNumber} · ${game.mapsCompleted} mapa(s) concluído(s)`;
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
  game.missions.refresh();
  const missionsLeft = DAILY_MISSIONS.filter((m) => !game.missions.isCompleted(m)).length;
  $('missions-badge').textContent = missionsLeft > 0 ? missionsLeft : '';
  if ($('missions-modal').classList.contains('open')) renderMissions();
  if ($('lab-modal').classList.contains('open')) renderFusion();

  if (activeTab === 'roleta' && typeof renderWheelPanel === 'function') renderWheelPanel();

  if (activeTab === 'herois') {
    const full = game.isHeroLimitReached;
    $('heroes-count').textContent = `${game.heroes.length}/${HERO_LIMIT} heróis`
      + (full ? ' · limite atingido (venda ou funda heróis para liberar vaga)' : '');
    $('caged-count').textContent = caged > 0
      ? `${caged} herói(s) preso(s) em jaula esperando para ser libertado(s)`
      : 'Nenhum herói preso em jaula';
    $('release-hero').disabled = caged === 0 || full;
    $('release-hero').textContent = caged > 0 && full ? 'Limite de heróis' : 'Libertar';
    setHTML('all-heroes', game.heroes.map((h) => heroCard(h, { actions: heroTabActions(h) })).join('') || emptyBox('Nenhum herói.'));
  }

  if (activeTab === 'loja') {
    const { shop, wallet, house } = game;
    $('shop-note').textContent = `${game.heroes.length}/${HERO_LIMIT} heróis · com o limite cheio, os heróis comprados esperam em "Libertar" na aba Heróis.`;
    const buy = $('shop-buy');
    buy.textContent = `${shop.price.toLocaleString('pt-BR')} Compra`;
    buy.disabled = wallet.coins < shop.price;
    $('shop-qty').textContent = `x${shop.quantity}`;

    const owned = house.current;
    $('house-shop-note').textContent = owned
      ? `Sua casa: ${owned.id} · restaura ${owned.staminaPerMinute} de estamina por minuto`
      : 'Na casa, os heróis alocados descansam e recuperam estamina.';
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
    setHTML('house-tier-list', HOUSE_TIERS.map((t) => `<span>${house.tier === t.tier ? '✔ ' : ''}<b>Tier ${t.tier}</b> · ${t.staminaPerMinute}/min · ${t.price.toLocaleString('pt-BR')}</span>`).join(''));
  }

  if (activeTab === 'casa') {
    const { house } = game;
    // Sem casa: só a mensagem. A compra fica na aba Loja.
    $('house-empty').hidden = house.owned;
    $('house-content').hidden = !house.owned;
    if (house.owned) {
      const c = house.current;
      $('house-info').innerHTML = `<b>${c.id}</b> · Tier ${c.tier} · restaura <b>${c.staminaPerMinute}</b> de estamina por minuto`;
    }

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
  const shopBuy = e.target.closest('#shop-buy');
  if (shopBuy) {
    if (!shopBuy.disabled) {
      const results = game.buyShopHeroes();
      if (results) showBuyResults(results);
    }
    renderPanels();
    return;
  }
  if (e.target.closest('#shop-qty')) {
    game.shop.cycleQuantity();
    renderPanels();
    return;
  }
  const houseBuy = e.target.closest('#buy-house');
  if (houseBuy) {
    if (!houseBuy.disabled) game.buyHouse(selectedHouseTier);
    renderPanels();
    return;
  }
  const btn = e.target.closest('button[data-act]');
  if (btn) {
    const hero = game.heroes.find((h) => h.id === Number(btn.dataset.id));
    if (hero && btn.dataset.act === 'to-house') game.sendToHouse(hero);
    if (hero && btn.dataset.act === 'to-map' && !btn.disabled) game.sendToMap(hero);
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
  if (!offlineRunning) drainEvents();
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
      <span>Poder ${statText(h, 'poder')}</span><span>Velocidade ${statText(h, 'velocidade')}</span>
      <span>Estamina ${statText(h, 'estamina')}</span><span>Bombas ${s.bombas}</span>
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
      <div>Poder <b>${heroStat(hero, 'poder')}</b> → <b>${heroStat(hero, 'poder') + HERO_UPGRADE_POWER}</b></div>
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
    const where = h.location === HeroLocation.CASA ? 'Na casa' : 'No mapa';
    return `
      <div class="sell-row">
        <span class="dot" style="background:${rarityColor(h.rarity)}">${h.id}</span>
        <div class="sell-info">
          <div><b>${h.name}</b> <span class="rarity">${h.rarity}</span> <span class="badge">${where}</span></div>
          <div class="stats">P ${heroStat(h, 'poder')} · V ${heroStat(h, 'velocidade')} · E ${heroStat(h, 'estamina')} · B ${s.bombas} · D ${s.distancia} · ${h.abilities.size} hab.</div>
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

// ---------- Loja: compra de heróis e casa ----------

let selectedHouseTier = Math.min(HOUSE_TIERS.length, game.house.tier + 1);

$('house-tier-select').innerHTML = HOUSE_TIERS
  .map((t) => `<option value="${t.tier}">Tier ${t.tier}</option>`).join('');
$('house-tier-select').addEventListener('change', (e) => {
  selectedHouseTier = Number(e.target.value);
  renderPanels();
});

$('shop-chances').innerHTML = RARITY_CHANCES
  .map((r) => `<span><i style="background:${rarityColor(r.rarity)}"></i>${r.rarity} · ${r.chance.toLocaleString('pt-BR')}%</span>`)
  .join('');

function showBuyResults(results) {
  const caged = results.filter((r) => r.caged).length;
  $('buy-result-title').textContent = results.length === 1 ? 'Herói comprado!' : `${results.length} heróis comprados!`;
  $('buy-result-note').textContent = caged > 0
    ? `${caged} herói(s) ficaram esperando em "Libertar" na aba Heróis (limite de ${HERO_LIMIT}).`
    : 'Os heróis já foram para o mapa trabalhar.';
  const sorted = [...results].sort((a, b) => Rarity.indexOf(b.hero.rarity) - Rarity.indexOf(a.hero.rarity));
  $('buy-result-list').innerHTML = sorted.map(({ hero: h, caged: c }) => `
    <div class="result-row">
      <span class="rarity-pill" style="background:${rarityColor(h.rarity)}">${h.rarity}</span>
      <span class="stats">${statsLine(h)} · ${h.abilities.size} hab.</span>
      ${c ? '<span class="badge">Libertar</span>' : ''}
    </div>`).join('');
  $('buy-result-modal').classList.add('open');
}
$('buy-result-ok').addEventListener('click', () => $('buy-result-modal').classList.remove('open'));

// ---------- Laboratório · Fusão (aba Heróis) ----------

let fusionLeftId = null;
let fusionRightId = null;
let fusionConfirming = false;

function heroOptionLabel(h) {
  return `#${h.id} ${h.name} · ${h.rarity} · P ${heroStat(h, 'poder')} V ${heroStat(h, 'velocidade')} E ${heroStat(h, 'estamina')}`;
}

function fillHeroSelect(id, selected, exclude) {
  const html = '<option value="">Escolha um herói</option>' + game.heroes
    .map((h) => `<option value="${h.id}" ${h.id === exclude ? 'disabled' : ''}>${heroOptionLabel(h)}</option>`).join('');
  const el = $(id);
  if (el.dataset.html !== html) {
    el.innerHTML = html;
    el.dataset.html = html;
  }
  el.value = selected ? String(selected) : '';
}

function fusionSlotInfo(h) {
  if (!h) return '<div class="muted">Nenhum herói escolhido.</div>';
  return `<div><span class="rarity">${h.rarity}</span> · Nv. ${h.level}</div><div class="stats">${statsLine(h)}</div>`;
}

function renderFusion() {
  const byId = (id) => game.heroes.find((h) => h.id === id) || null;
  if (!byId(fusionLeftId)) fusionLeftId = null;
  if (!byId(fusionRightId)) fusionRightId = null;
  const left = byId(fusionLeftId);
  const right = byId(fusionRightId);
  fillHeroSelect('fusion-left', fusionLeftId, fusionRightId);
  fillHeroSelect('fusion-right', fusionRightId, fusionLeftId);
  setHTML('fusion-left-info', fusionSlotInfo(left));
  setHTML('fusion-right-info', fusionSlotInfo(right));

  const ok = game.canFuse(left, right);
  let preview = game.heroes.length < 2 ? '<span class="muted">Você precisa de pelo menos 2 heróis.</span>' : '';
  if (ok) {
    const lines = FUSION_STATS.map((k) => {
      const before = heroStat(left, k);
      const gain = heroStat(right, k);
      return `${ATTRIBUTES[k].label}: ${before} → <b>${before + gain}</b> <span class="bonus">(+${gain})</span>`;
    });
    preview = `<div>${lines.join(' · ')}</div><div class="muted">${right.name} será destruído.</div>`;
  }
  setHTML('fusion-preview', preview);
  const btn = $('fusion-confirm');
  btn.disabled = !ok;
  btn.className = fusionConfirming && ok ? 'danger' : 'primary';
  btn.textContent = fusionConfirming && ok ? 'Confirmar fusão' : 'Fundir';
}

$('open-lab').addEventListener('click', () => {
  fusionConfirming = false;
  renderFusion();
  $('lab-modal').classList.add('open');
});
$('lab-close').addEventListener('click', () => $('lab-modal').classList.remove('open'));
$('fusion-left').addEventListener('change', (e) => {
  fusionLeftId = Number(e.target.value) || null;
  fusionConfirming = false;
  renderFusion();
});
$('fusion-right').addEventListener('change', (e) => {
  fusionRightId = Number(e.target.value) || null;
  fusionConfirming = false;
  renderFusion();
});
$('fusion-confirm').addEventListener('click', () => {
  const left = game.heroes.find((h) => h.id === fusionLeftId);
  const right = game.heroes.find((h) => h.id === fusionRightId);
  if (!game.canFuse(left, right)) return;
  if (!fusionConfirming) {
    fusionConfirming = true; // primeiro clique: pede confirmação
    renderFusion();
    return;
  }
  game.fuseHeroes(left, right);
  if (selectedId === right.id) selectedId = null;
  fusionConfirming = false;
  fusionRightId = null;
  saveGame(game);
  $('lab-modal').classList.remove('open');
  showHeroPopup(left, 'Fusão concluída!', `${right.name} foi destruído e os atributos dele viraram bônus.`);
  renderPanels();
});

// ---------- Missões diárias (aba Mapa) ----------

function renderMissions() {
  game.missions.refresh();
  const s = secondsUntilMidnight();
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  $('missions-reset').textContent = `As missões resetam em ${hh}:${mm} (meia-noite). Cada uma só pode ser concluída 1 vez por dia; a recompensa é entregue na hora.`;
  setHTML('missions-list', DAILY_MISSIONS.map((m) => {
    const done = game.missions.isCompleted(m);
    const prog = game.missions.progress(m);
    return `
      <div class="mission ${done ? 'done' : ''}">
        <div class="mission-head"><b>${m.label}</b><span>${done ? 'Concluída ✔' : `${prog}/${m.goal}`}</span></div>
        <div class="bar"><div style="width:${(100 * prog) / m.goal}%"></div></div>
        <div class="muted">Recompensa: ${missionRewardText(m)}</div>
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
  setTimeout(() => el.remove(), TOAST_SECONDS * 1000);
}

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
      const events = game.events.splice(0);
      const MAX_EVENTS = 6;
      $('offline-body').innerHTML = `
        <p>Enquanto você esteve fora por <b>${formatDuration(r.seconds)}</b>:</p>
        <div class="offline-summary">
          <div><span class="coin"></span> <b>+${coins}</b> moedas</div>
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

if (starterHero) {
  showHeroPopup(starterHero, 'Seu primeiro herói!', 'Presente de boas-vindas. Ele já está no mapa trabalhando.');
} else {
  const away = offlineSecondsFor(game);
  if (away > 0) runOfflineProgress(away);
}
requestAnimationFrame(frame);
