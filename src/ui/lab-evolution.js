// Laboratório: Evolução e abas do Laboratório.
// (Parte do antigo main.js, dividido na 0.9.29. Veja docs/ARQUITETURA.md.)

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
  const essCost = main ? evolutionEssenceCost(main.rarity) : 0;
  const enough = game.wallet.coins + 1e-9 >= evoCost;
  const enoughEss = game.essence.coins + 1e-9 >= essCost;
  let preview = '';
  if (main && nextRarity(main.rarity)) {
    const to = nextRarity(main.rarity);
    const def = RARITY_DEFS[to];
    const range = (k) => `${def.stats[k][0]}–${def.stats[k][1]}`;
    preview = `<div><b>${main.rarity}</b> → <b style="color:${rarityColor(to)}">${to}</b> · limite de Status ${RARITY_STAT_LIMITS[main.rarity].toLocaleString('pt-BR')} → <b>${RARITY_STAT_LIMITS[to].toLocaleString('pt-BR')}</b></div>`
      + `<div>Base nova: ${statIcon('poder')}${range('poder')} · ${statIcon('velocidade')}${range('velocidade')} · ${statIcon('estamina')}${range('estamina')} (nunca diminui) · ${statIcon('bombas')}<b>${def.stats.bombas[0]}</b> · ${statIcon('distancia')}<b>${def.stats.distancia[0]}</b> · Habilidades <b>${def.abilityCount}</b></div>`
      + `<div class="muted">Os bônus de Fusão e Upgrade continuam. ${n === EVOLUTION_COST ? `${EVOLUTION_COST} heróis ${main.rarity} serão destruídos.` : ''}</div>`
      + `<div class="${enough ? '' : 'error-text'}">Custo: <span class="coin"></span> <b>${fmtCost(evoCost)}</b>${enough ? '' : ` · faltam ${fmtCost(evoCost - game.wallet.coins)} moedas`}</div>`
      + (essCost ? `<div class="${enoughEss ? '' : 'error-text'}">+ ${essenceIcon()} <b>${fmtEssence(essCost)}</b> Essências${enoughEss ? '' : ` · faltam ${fmtEssence(essCost - game.essence.coins)}`}</div>` : '');
  }
  setHTML('evolution-preview', preview);
  setHTML('evolution-result', lastEvolutionText);
  const btn = $('evolution-confirm');
  btn.disabled = !ok;
  btn.className = evolutionConfirming && ok ? 'danger' : 'primary';
  const evoTxt = main && nextRarity(main.rarity) ? ` · ${fmtCost(evoCost)} moedas${essCost ? ` + ${fmtEssence(essCost)} Essências` : ''}` : '';
  btn.textContent = (evolutionConfirming && ok ? 'Confirmar evolução' : 'Evoluir') + evoTxt;
}

function renderEvolution() {
  if (!findOwnedHero(evolutionMainId)) evolutionMainId = null;
  const main = findOwnedHero(evolutionMainId);
  // Super Místico é o topo: não evolui.
  const top = fusionCandidates().filter((h) => !nextRarity(h.rarity)).map((h) => h.id);
  $('evolution-main-pick').textContent = main ? 'Trocar herói' : 'Escolher um Herói';
  setHTML('evolution-main-info', main
    ? selectedHeroSlot(main) + `<div class="muted">Evolui para <b>${nextRarity(main.rarity)}</b> gastando ${EVOLUTION_COST} heróis ${main.rarity} e <span class="coin"></span> ${fmtCost(EVOLUTION_COIN_COST[main.rarity])}${evolutionEssenceCost(main.rarity) ? ` + ${essenceIcon()} ${fmtEssence(evolutionEssenceCost(main.rarity))}` : ''}.</div>`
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
