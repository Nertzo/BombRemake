// Laboratório: aba Evolução (esquerda/direita, pilha de cartas, custo).
// 0.9.89: esta mecânica se chamava Fusão; agora é Evolução (o nome Fusão foi
// para a aba que junta 10 heróis em 1 da raridade seguinte). Ids internos 'fusion'.
// (Parte do antigo main.js, dividido na 0.9.29. Veja docs/ARQUITETURA.md.)

// ---------- Laboratório · Fusão (aba Heróis) ----------
// Esquerda: 1 herói, que recebe os atributos. Direita: 1 ou mais heróis,
// escolhidos numa lista com caixas de marcação; todos são destruídos.

let fusionLeftId = null;
let fusionRightIds = [];   // heróis da direita (serão destruídos)
let fusionConfirming = false;
let lastFusionText = '';

// Fundir (destruir) heróis destas raridades não pede confirmação.
const FUSION_NO_CONFIRM_RARITIES = Object.freeze(['Comum', 'Incomum', 'Raro']);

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
  const asc = h.ascensions ? ` · <span class="asc-badge">${pixelStar('ascensao')}${h.ascensions}</span>` : '';
  return `<div><b>${h.name}</b> · <span class="rarity">${rarityIcon(h.rarity)}${h.rarity}</span> · Nv. ${h.level}${asc}${where}</div><div class="stats">${statsLine(h)}</div>`;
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
  const cost = game.fusionCost(rights, left);
  const essCost = game.fusionEssenceCost(rights); // Além em diante (0.9.38)
  const enoughCoins = game.wallet.coins + 1e-9 >= cost;
  const enoughEss = game.essence.coins + 1e-9 >= essCost;
  const enough = enoughCoins && enoughEss;
  const ok = valid && enough;
  const missing = [
    enoughCoins ? '' : `faltam ${fmtCost(cost - game.wallet.coins)} moedas`,
    enoughEss ? '' : `faltam ${fmtEssence(essCost - game.essence.coins)} Essências`,
  ].filter(Boolean).join(' · ');
  const costLine = valid
    ? `<div class="${enough ? '' : 'error-text'}">Custo: <span class="coin"></span> <b>${fmtCost(cost)}</b>${essCost ? ` + ${essenceIcon()} <b>${fmtEssence(essCost)}</b>` : ''}${missing ? ` · ${missing}` : ''}</div>` : '';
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
      return `${statIcon(k)} ${before} → <b>${before + gains[k]}</b> <span class="stat-extra">${upArrow()}${gains[k]}</span>${cut}`;
    });
    if (FUSION_STATS.some((k) => raw[k] > gains[k])) {
      lines.push(`<span class="muted">Limite do ${left.rarity}: ${heroStatLimit(left).toLocaleString('pt-BR')} por atributo; o que passar se perde.</span>`);
    }
    const strong = rights.filter((r) => !FUSION_NO_CONFIRM_RARITIES.includes(r.rarity));
    preview = `<div>${lines.join(' · ')}</div>`
      + `<div class="muted">${rights.length === 1 ? `${rights[0].name} será destruído.` : `${rights.length} heróis serão destruídos.`}`
      + `${strong.length ? ` Inclui ${strong.length} herói(s) Lendário ou acima: pede confirmação.` : ''}</div>`
      + costLine;
  }
  setHTML('fusion-preview', preview);
  setHTML('fusion-result', lastFusionText);
  const btn = $('fusion-confirm');
  btn.disabled = !ok;
  btn.className = fusionConfirming && ok ? 'danger' : 'primary';
  const costTxt = valid ? ` · ${fmtCost(cost)} moedas${essCost ? ` + ${fmtEssence(essCost)} Essências` : ''}` : '';
  btn.textContent = fusionConfirming && ok ? `Confirmar evolução${costTxt}`
    : (rights.length > 1 ? `Evoluir com ${rights.length} heróis` : 'Evoluir') + costTxt;
}

$('open-lab').addEventListener('click', () => {
  fusionConfirming = false;
  evolutionConfirming = false;
  lastFusionText = '';
  rfusionText = '';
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
  const cost = game.fusionCost(rights, left);
  if (game.wallet.coins + 1e-9 < cost) { showMessage('Moedas insuficientes', `Essa Evolução custa ${fmtCost(cost)} moedas.`); return; }
  if (!fusionConfirming && fusionNeedsConfirm(rights)) {
    fusionConfirming = true; // primeiro clique: pede confirmação (algum Lendário ou acima)
    renderFusion();
    return;
  }
  const gained = game.fuseMany(left, rights);
  if (!gained) return;
  if (rights.some((r) => r.id === selectedId)) selectedId = null;
  fusionConfirming = false;
  fusionRightIds = []; // o herói da esquerda continua escolhido para a próxima Evolução
  saveGame(game);
  // O Laboratório continua aberto para evoluir de novo.
  const who = rights.length === 1 ? `${rights[0].name} (${rights[0].rarity}) foi usado` : `${rights.length} heróis foram usados`;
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
      return { on: of.length > 0 && of.every((h) => sel.has(h.id)), disabled: !of.length, color: rarityColor(r), label: `${rarityIcon(r)}${r} (${of.length})` };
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
    title: 'Escolher heróis para a Evolução',
    note: `Marque os heróis que serão usados para evoluir ${left.name} (e destruídos).`,
    candidates: () => fusionCandidates().filter((h) => h.id !== fusionLeftId),
    multi: true,
    selected: fusionRightIds,
    extra: (h) => `<span class="fusion-cost" title="Custo para usar este herói na Evolução"><span class="coin"></span> ${fmtCost(Math.ceil(heroFusionCost(h) * heroFusionMultiplier(left)))}${heroFusionEssenceCost(h) ? ` + ${essenceIcon()} ${fmtEssence(heroFusionEssenceCost(h))}` : ''} · dá +${FUSION_STAT_GAIN[h.rarity]} em cada</span>`,
    tools: rarityMarkTools(),
    summary: (picked) => {
      if (!picked.length) return 'Nenhum herói marcado';
      const g = sumGains(picked, findOwnedHero(fusionLeftId));
      return `${picked.length} herói(s) marcado(s) · ${FUSION_STATS.map((k) => `${statIcon(k)}+${g[k]}`).join(' · ')} · <span class="coin"></span> ${fmtCost(game.fusionCost(picked, findOwnedHero(fusionLeftId)))}`;
    },
    onOk: (ids) => {
      fusionRightIds = ids;
      fusionConfirming = false;
      renderFusion();
    },
  });
});
