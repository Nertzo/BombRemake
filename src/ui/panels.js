// Atualização periódica das telas (renderPanels): carteira, mapa, abas e selos.
// (Parte do antigo main.js, dividido na 0.9.29. Veja docs/ARQUITETURA.md.)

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
    const theme = game.map.theme;
    const wrap = document.querySelector('.map-wrap');
    wrap.classList.toggle('dungeon', theme === MapTheme.DUNGEON);
    wrap.classList.toggle('armazem', theme === MapTheme.ARMAZEM);
    wrap.classList.toggle('santuario', theme === MapTheme.SANTUARIO);
    $('map-title').textContent = `Mapa nº ${game.mapNumber} · ${MAP_THEME_NAMES[theme]} · ${game.mapsCompleted} mapa(s) concluído(s)`
      + (bonusText ? ` · habilidades neste mapa: ${bonusText}` : '');
    $('info').textContent = Object.values(ObjectType).map((t) => `${t}: ${counts[t] || 0}`).join(' · ');
    $('cell-info').textContent = hover
      ? describeCell(hover.x, hover.y)
      : 'Passe o mouse sobre uma célula · clique num herói para ver o alvo dele (quadrado vermelho)';
    renderHeroDetail();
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
  if (activeTab === 'estatisticas' && typeof renderStatsPage === 'function') renderStatsPage();
  if (activeTab === 'inventario' && typeof renderInventoryPage === 'function') renderInventoryPage();

  if (activeTab === 'herois') {
    const full = game.isHeroLimitReached;
    setHTML('heroes-count', `Banco ${game.heroes.length}/${HERO_LIMIT} · ${whereIcon('mapa')} No mapa ${game.mapHeroes.length}/${MAP_ACTIVE_LIMIT}`
      + ` · Depósito ${game.depot.length}/${DEPOT_LIMIT}`
      + (full ? ' · Banco cheio: novos heróis vão para o Depósito' : ''));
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
      ? `Você tem ${totalCoupons} cupom(ns). Um cupom por compra (x1 a x100).`
        + (discount ? ` Com o cupom de ${discount}%, você economiza ${(shop.basePrice - shop.price).toLocaleString('pt-BR')} moeda(s).` : '')
      : 'Nenhum cupom. Blocos destruídos têm 0,1% de chance de deixar um cupom de desconto.';
    // Garantia (1.0.5): Arcano a Cósmico a cada 1000 heróis comprados.
    const pityLeft = SHOP_PITY_ROLLS - shop.pity;
    setHTML('shop-pity', `<b>Garantia:</b> ${shop.pity.toLocaleString('pt-BR')}/${SHOP_PITY_ROLLS.toLocaleString('pt-BR')}`
      + ` <span class="shop-pity-bar"><span style="width:${(100 * shop.pity) / SHOP_PITY_ROLLS}%"></span></span>`
      + ` <span class="muted">${pityLeft > 0 ? `faltam ${pityLeft.toLocaleString('pt-BR')} para` : 'a próxima compra é'} um herói garantido de Arcano a Cósmico.</span>`);

    const owned = house.current;
    $('house-shop-note').textContent = owned
      ? `Sua casa: ${owned.name} · ${owned.capacity} heróis · recarrega ${fmtHousePct(owned)} da Bateria por minuto`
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
    setHTML('house-tier-list', HOUSE_TIERS.map((t) => `<span>${house.tier === t.tier ? '✔ ' : ''}<b>Tier ${t.tier} · ${t.name}</b> · ${t.capacity} heróis · ${fmtHousePct(t)} da Bateria/min · ${t.price.toLocaleString('pt-BR')}</span>`).join(''));
  }

  if (activeTab === 'casa') {
    const { house } = game;
    // Sem casa: só a mensagem. A compra fica na aba Loja.
    $('house-empty').hidden = house.owned;
    $('house-content').hidden = !house.owned;
    if (house.owned) {
      const c = house.current;
      const cut = Math.round(house.upgradeLevel * HOUSE_UPGRADE_TIME_CUT * 100);
      setHTML('house-info', `<b>${c.name}</b> · Tier ${c.tier} · Heróis <b>${game.houseHeroes.length}/${c.capacity}</b> · recarrega <b>${fmtHousePct(c)}</b> da Bateria por minuto`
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

    if (house.owned) renderHouseGrids();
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
  // Habilidades (0.9.61): nome em negrito e a descrição embaixo.
  const desc = tipEl.dataset.desc;
  tip.classList.toggle('with-desc', !!desc);
  if (desc) {
    tip.innerHTML = '<b></b><span class="tip-desc"></span>';
    tip.firstChild.textContent = tipEl.dataset.tip;
    tip.lastChild.textContent = desc;
  } else tip.textContent = tipEl.dataset.tip;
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

// 0.9.85: no celular, os detalhes do herói abrem numa tela própria dentro
// do Banco (com "Voltar"); no PC continuam ao lado da grade.
function setBankDetailOpen(open) {
  const win = $('all-heroes').closest('.inv-window');
  if (win) win.classList.toggle('bank-detail-open', open);
}

function handlePanelPress(target) {
  if (target.closest('.bd-back')) {
    setBankDetailOpen(false);
    return;
  }
  const invCard = target.closest('.inv-tile');
  if (invCard) {
    bankSelectedId = Number(invCard.dataset.bankId);
    renderPanels();
    if (document.body.classList.contains('mobile')) {
      setBankDetailOpen(true);
      $('bank-detail').scrollTop = 0;
    }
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
    if (hero && btn.dataset.act === 'to-house' && !btn.disabled) game.sendToHouse(hero);
    if (hero && btn.dataset.act === 'to-map' && !btn.disabled) game.sendToMap(hero);
    if (hero && btn.dataset.act === 'to-reserve' && !btn.disabled) game.sendToReserve(hero);
    if (hero && btn.dataset.act === 'upgrade' && !btn.disabled) doUpgrade(hero);
    if (hero && btn.dataset.act === 'elevate' && !btn.disabled) doElevate(hero);
    if (hero && btn.dataset.act === 'equip') openEquipment(hero);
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
