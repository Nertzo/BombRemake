// Laboratório: Evolução e abas do Laboratório.
// (Parte do antigo main.js, dividido na 0.9.29. Veja docs/ARQUITETURA.md.)

// ---------- Laboratório: Evolução (0.9.8v) ----------
// O herói principal sobe 1 raridade gastando EVOLUTION_COST heróis da mesma
// raridade. Além, Celestial, Divino e Cósmico não saem na Loja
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
  // Cósmico é o topo: não evolui.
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
  renderEvolutionBatch();
}

$('evolution-main-pick').addEventListener('click', () => {
  openCardPicker({
    title: 'Escolher herói principal',
    note: 'O herói principal sobe 1 raridade. Cósmico é o topo e não aparece aqui.',
    candidates: () => fusionCandidates().filter((h) => nextRarity(h.rarity)),
    selected: evolutionMainId ? [evolutionMainId] : [],
    onOk: ([id]) => {
      if (id !== evolutionMainId) evolutionIds.clear();
      evolutionMainId = id;
      evolutionConfirming = false;
      autoMarkEvolution(); // 0.9.83: já marca os 10 mais fracos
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
function autoMarkEvolution() {
  const main = findOwnedHero(evolutionMainId);
  const list = evolutionCandidates(main);
  evolutionIds = new Set(list.length >= EVOLUTION_COST ? list.slice(0, EVOLUTION_COST).map((h) => h.id) : []);
}
$('evolution-auto').addEventListener('click', () => {
  autoMarkEvolution();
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
  // 0.9.83: Comum, Incomum e Raro evoluem direto; do Lendário para cima pede confirmação.
  if (!evolutionConfirming && Rarity.indexOf(main.rarity) >= Rarity.indexOf('Lendário')) {
    evolutionConfirming = true; // primeiro clique: pede confirmação
    updateEvolutionStatus();
    return;
  }
  const result = game.evolveHero(main, picked);
  evolutionConfirming = false;
  if (!result) return;
  if (picked.some((h) => h.id === selectedId)) selectedId = null;
  evolutionIds.clear();
  if (nextRarity(main.rarity)) autoMarkEvolution(); // 0.9.83: já deixa os próximos 10 marcados
  saveGame(game);
  lastEvolutionText = `✔ ${main.name} evoluiu: ${result.from} → <b>${result.to}</b>! `
    + FUSION_STATS.map((k) => `${statIcon(k)}${heroStat(main, k)}`).join(' · ');
  showToast(`${main.name} evoluiu para ${result.to}!`);
  renderEvolution();
  renderPanels();
});

// ---------- Evolução em lote, em cascata (0.9.83) ----------
let evoBatchConfirming = false;
let evoBatchText = '';

function evoBatchUseBank() { return $('evo-batch-bank').checked; }

function renderEvolutionBatch() {
  const fromSel = $('evo-batch-from');
  const toSel = $('evo-batch-to');
  const pool = game.evolutionBatchPool(evoBatchUseBank());
  const countOf = (r) => pool.filter((h) => h.rarity === r).length;
  const prevFrom = fromSel.value;
  const prevTo = toSel.value;
  fromSel.innerHTML = Rarity.slice(0, -1).map((r) => `<option value="${r}">${r} (${countOf(r)})</option>`).join('');
  fromSel.value = Rarity.includes(prevFrom) && prevFrom !== Rarity[Rarity.length - 1] ? prevFrom
    : (Rarity.slice(0, -1).find((r) => countOf(r) > EVOLUTION_COST) || Rarity[0]);
  const fi = Rarity.indexOf(fromSel.value);
  toSel.innerHTML = Rarity.slice(fi + 1).map((r) => `<option value="${r}">${r}</option>`).join('');
  toSel.value = Rarity.indexOf(prevTo) > fi ? prevTo : Rarity[fi + 1];
  const plan = game.planEvolutionBatch(fromSel.value, toSel.value, evoBatchUseBank());
  const btn = $('evo-batch-run');
  const total = plan ? plan.steps.reduce((s, st) => s + st.count, 0) : 0;
  if (!plan || !total) {
    const need = EVOLUTION_COST + 1;
    setHTML('evo-batch-preview', `<div class="muted">Precisa de pelo menos ${need} heróis ${fromSel.value} ${evoBatchUseBank() ? 'no Banco e no Depósito' : 'no Depósito'} (você tem ${countOf(fromSel.value)})${plan && plan.stop ? `, e de ${plan.stop} para a primeira evolução` : ''}.</div>`);
    btn.disabled = true;
    btn.className = 'primary';
    btn.textContent = 'Evoluir em lote';
  } else {
    const used = plan.steps.reduce((s, st) => s + st.count * EVOLUTION_COST, 0);
    const last = plan.steps.filter((st) => st.count).pop();
    setHTML('evo-batch-preview', `<ul class="evo-batch-steps">${plan.steps.map((st) =>
      `<li>${st.from} → <b style="color:${rarityColor(st.to)}">${st.to}</b>: <b>${st.count}</b> evolução(ões) (de ${st.have} heróis ${st.from})</li>`).join('')}</ul>`
      + `<div>Resultado: <b>${plan.final}</b> herói(s) <b style="color:${rarityColor(last.to)}">${last.to}</b>${last.to !== toSel.value ? ` · não chega em ${toSel.value}` : ''} · ${fmtN(used)} heróis gastos.</div>`
      + `<div>Custo: <span class="coin"></span> <b>${fmtCost(plan.coins)}</b>${plan.essence ? ` + ${essenceIcon()} <b>${fmtEssence(plan.essence)}</b>` : ''}</div>`
      + (plan.stop ? `<div class="error-text">Para antes por falta de ${plan.stop}.</div>` : ''));
    btn.disabled = false;
    btn.className = evoBatchConfirming ? 'danger' : 'primary';
    btn.textContent = evoBatchConfirming ? `Confirmar: ${total} evoluções` : `Evoluir em lote · ${total} evoluções`;
  }
  setHTML('evo-batch-result', evoBatchText);
}

for (const id of ['evo-batch-from', 'evo-batch-to', 'evo-batch-bank']) {
  $(id).addEventListener('change', () => { evoBatchConfirming = false; renderEvolutionBatch(); });
}
$('evo-batch-run').addEventListener('click', () => {
  const from = $('evo-batch-from').value;
  const to = $('evo-batch-to').value;
  if (!evoBatchConfirming) { evoBatchConfirming = true; renderEvolutionBatch(); return; }
  evoBatchConfirming = false;
  const result = game.evolveBatch(from, to, evoBatchUseBank());
  if (!result) { renderEvolutionBatch(); return; }
  if (!findOwnedHero(selectedId)) selectedId = null;
  saveGame(game);
  const total = result.steps.reduce((s, st) => s + st.count, 0);
  const last = result.steps.filter((st) => st.count).pop();
  evoBatchText = `✔ ${total} evoluções: ${result.steps.map((st) => `${st.count}× ${st.from} → ${st.to}`).join(' · ')}. Agora você tem ${result.final} herói(s) ${last.to} novo(s).`;
  showToast(`Evolução em lote: ${result.final} herói(s) ${last.to}!`);
  renderEvolution();
  renderPanels();
});
