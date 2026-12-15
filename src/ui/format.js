// Textos e pedaços de HTML reaproveitados: ícones de atributo, estrelas, cartões de herói, botões de upgrade.
// (Parte do antigo main.js, dividido na 0.9.29. Veja docs/ARQUITETURA.md.)

// ---------- Textos ----------

function describeCell(x, y) {
  const parts = [`(${x}, ${y})`];
  const obj = game.map.getObject(x, y);
  if (!obj) parts.push('Vazio');
  else {
    const def = getObjectDef(obj.type);
    if (obj.type === ObjectType.DESTRUTIVO && obj.maxHp <= 1) parts.push(obj.type, 'Qualquer explosão destrói');
    else parts.push(obj.type, def.destructible ? `Vida ${fmt(obj.hp)}/${obj.maxHp}` : 'Indestrutível');
    if (def.coins) parts.push(`Drop ${def.coins.toLocaleString('pt-BR')} moeda(s)`);
  }
  const bomb = game.bombAt(x, y);
  if (bomb) parts.push(`Bomba de ${bomb.owner.name} (${bomb.timer.toFixed(1)}s, poder ${bomb.power}, distância ${bomb.range})`);
  return parts.join(' · ');
}

// Valor de um atributo: base e, se houver, o bônus somado (Fusão + Upgrade +
// Equipamentos) em verde depois de uma seta para cima: "12 ⬆9". O detalhe de cada
// origem fica na dica do mouse.
function upArrow() { return '<i class="up-arrow" aria-hidden="true"></i>'; }

function statText(h, key) {
  const fusion = (h.fusionBonus && h.fusionBonus[key]) || 0;
  const up = (h.upgradeBonus && h.upgradeBonus[key]) || 0;
  const eq = h.equipment ? heroEquipStat(h, key) : 0;
  const extra = fusion + up + eq;
  const asc = ASCENSION_STATS.includes(key) && h.ascensions ? ' title="Valor base com Ascensão"' : '';
  const parts = [fusion && `Evolução +${fusion}`, up && `Upgrade +${up}`, eq && `Equipamentos +${eq}`].filter(Boolean).join(' · ');
  return `<span${asc}>${heroBaseStat(h, key)}</span>`
    + (extra ? `<span class="stat-extra" title="Bônus: ${parts}">${upArrow()}${extra}</span>` : '');
}

function statsLine(h) {
  return `<span class="stat-pair">${statIcon('poder')}${statText(h, 'poder')}</span> <span class="stat-pair">${statIcon('velocidade')}${statText(h, 'velocidade')}</span>`
    + ` <span class="stat-pair">${statIcon('estamina')}${statText(h, 'estamina')}</span>`
    + ` <span class="stat-pair">${statIcon('bombas')}${heroBombCount(h)}</span> <span class="stat-pair">${statIcon('distancia')}${heroBombRange(h)}</span>`;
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
        <b>${h.name}</b> <span class="rarity" style="color:${rarityColor(h.rarity)}">${rarityIcon(h.rarity)}${h.rarity}</span>
        <span class="badge" title="Nível máximo: ${heroMaxLevel(h)}">Nv. ${h.level}${h.level >= heroMaxLevel(h) ? ' (máx.)' : `/${heroMaxLevel(h)}`}</span>
        ${starsBadge(h)}
        <span class="status">${heroStatus(h)}</span>
      </div>
      ${full ? `<div class="stats">${statsLine(h)}</div>` : ''}
      <div class="bar energy ${lowEnergy ? 'low' : ''}" title="Energia ${fmt(h.energy)}/${maxEnergy}"><div style="width:${energyPct}%"></div></div>
      <div class="stats"><span class="ico-battery"></span>Bateria ${fmt(h.energy)}/${maxEnergy} · Bombas disponíveis ${heroBombCount(h) - h.activeBombs}/${heroBombCount(h)}</div>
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
    // 0.9.64: estrela em pixel art; o 1º conjunto é a dourada da referência.
    html += layer < 0 ? pixelStar('vazia', 'px-star star-empty')
      : pixelStar(layer === 0 ? 'dourada' : STAR_SET_COLORS[layer], `px-star star-set${layer}`);
  }
  const asc = h.ascensions ? ` <span class="asc-badge" title="Ascensão: ${h.ascensions}/${heroAscensionLimit(h)}">${pixelStar('ascensao')}${h.ascensions}</span>` : '';
  return `<span class="stars" title="Elevação: ${n}/${HERO_MAX_STARS} Estrelas">${html}</span>${asc}`;
}

function elevationAction(h) {
  const cost = heroElevationCost(h);
  if (cost === null) {
    const limit = heroStarLimit(h);
    return { label: limit ? `Elevação ${pixelStar()}${h.stars || 0}/${limit} · máxima (${h.rarity})` : `Elevação · indisponível (${h.rarity})`,
      act: 'elevate', cls: 'secondary elevate', disabled: true };
  }
  return {
    label: `Elevação ${pixelStar()}${(h.stars || 0) + 1} · ${cost.toLocaleString('pt-BR')} Essências`,
    act: 'elevate', cls: 'secondary elevate', disabled: game.essence.coins + 1e-9 < cost,
  };
}

function doElevate(hero) {
  const cost = heroElevationCost(hero);
  if (cost === null || !game.elevateHero(hero)) return;
  showToast(`${hero.name} recebeu a ${hero.stars}ª Estrela! Nível máximo: ${heroMaxLevel(hero)} · -${cost.toLocaleString('pt-BR')} Essências`);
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
  showToast(`${hero.name}: ${r.done > 1 ? `${r.done} upgrades, ` : ''}Nv. ${hero.level - r.done} → ${hero.level} · ${gains} · ${paid}${heroLevelRoom(hero) <= 0 ? ' · chegou ao nível máximo' : ''}`);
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
    { label: 'Equipamento', act: 'equip', cls: 'secondary' },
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

// Recarga de uma casa em % da Bateria por minuto (ex.: "8%").
function fmtHousePct(def) {
  return `${(def.rechargePct * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
}

// Ícone de raridade (0.9.36): gema em pixel art (src/sprites/rarity.js). A forma
// mostra a família e o contorno dourado mostra que é "Super".
function rarityIcon(rarity, cls = 'rarity-icon') {
  const src = RARITY_ICONS[rarity];
  return src ? `<img class="${cls}" src="${src}" alt="" title="${rarity}">` : '';
}
