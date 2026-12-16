// Laboratório: abas do Laboratório e a aba Fusão (fusão de raridade).
// (Parte do antigo main.js, dividido na 0.9.29. Veja docs/ARQUITETURA.md.)
//
// 0.9.89: os nomes trocaram. "Fusão" agora é juntar 10 heróis da mesma
// raridade para criar 1 herói novo da raridade seguinte (antes "Evolução",
// com herói principal). "Evolução" é a antiga Fusão (o herói da esquerda
// ganha atributos dos da direita), em src/ui/lab-fusion.js.
// Por compatibilidade, os ids internos continuam: 'evolution' = aba Fusão e
// 'fusion' = aba Evolução.

let labTab = 'evolution'; // abre na Fusão
let evolutionConfirming = false;
let rfusionTarget = null;
let rfusionText = '';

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

// ---------- Aba Fusão: 10 heróis → 1 da raridade seguinte (0.9.89) ----------

function rfusionUseBank() { return $('rfusion-bank').checked; }

// A partir do Lendário pede confirmação (gasta heróis raros).
function rfusionNeedsConfirm(plan) {
  return plan.steps.some((st) => st.count && Rarity.indexOf(st.from) >= Rarity.indexOf('Lendário'));
}

function renderEvolution() {
  const useBank = rfusionUseBank();
  const pool = game.rarityFusionPool(useBank);
  const countOf = (r) => pool.filter((h) => h.rarity === r).length;
  const have = Rarity.filter((r) => countOf(r)).map((r) => `${rarityIcon(r)}${r} ${fmtCost(countOf(r))}`);
  setHTML('rfusion-have', `Você tem ${useBank ? 'no Banco e no Depósito' : 'no Depósito'}: ${have.length ? have.join(' · ') : 'nenhum herói'}.`);

  // Um botão por raridade (menos Comum): quantos heróis dela dá para criar agora.
  const plans = {};
  const targets = Rarity.slice(1, Rarity.indexOf(RARITY_FUSION_MAX) + 1); // 1.0.5: até Além
  for (const r of targets) plans[r] = game.planRarityFusion(r, useBank);
  if (rfusionTarget && !(plans[rfusionTarget] && plans[rfusionTarget].final)) rfusionTarget = null;
  setHTML('rfusion-targets', targets.map((r) => {
    const n = plans[r].final;
    return `<button class="secondary${rfusionTarget === r ? ' active' : ''}" data-rfusion="${r}" ${n ? '' : 'disabled'}>
      <span>${rarityIcon(r)}${r}</span><span class="rf-count">${n ? `×${fmtCost(n)}` : '—'}</span></button>`;
  }).join(''));

  const btn = $('evolution-confirm');
  const plan = rfusionTarget ? plans[rfusionTarget] : null;
  if (!plan) {
    setHTML('rfusion-preview', `<div class="muted">Escolha acima a raridade que você quer criar. O número mostra quantos dá para fazer agora com os seus heróis${useBank ? '' : ' do Depósito'}, moedas e Essência.</div>`);
    btn.disabled = true;
    btn.className = 'primary';
    btn.textContent = 'Fundir';
  } else {
    const used = plan.steps.reduce((s, st) => s + st.count * EVOLUTION_COST, 0);
    const steps = plan.steps.filter((st) => st.count);
    setHTML('rfusion-preview', `<ul class="evo-batch-steps">${steps.map((st) =>
      `<li>${fmtCost(st.count * EVOLUTION_COST)} ${st.from} → <b style="color:${rarityColor(st.to)}">${fmtCost(st.count)} ${st.to}</b></li>`).join('')}</ul>`
      + `<div>Resultado: <b>${fmtCost(plan.final)}</b> herói(s) <b style="color:${rarityColor(rfusionTarget)}">${rfusionTarget}</b> novo(s) · ${fmtCost(used)} heróis usados (os mais fracos primeiro).</div>`
      + `<div>Custo: <span class="coin"></span> <b>${fmtCost(plan.coins)}</b>${plan.essence ? ` + ${essenceIcon()} <b>${fmtEssence(plan.essence)}</b>` : ''}</div>`
      + (plan.stop ? `<div class="error-text">Limitado pela falta de ${plan.stop}.</div>` : ''));
    btn.disabled = false;
    btn.className = evolutionConfirming ? 'danger' : 'primary';
    btn.textContent = evolutionConfirming
      ? `Confirmar: ${fmtCost(plan.final)} ${rfusionTarget}`
      : `Fundir · ${fmtCost(plan.final)} ${rfusionTarget} · ${fmtCost(plan.coins)} moedas${plan.essence ? ` + ${fmtEssence(plan.essence)} Essências` : ''}`;
  }
  setHTML('rfusion-result', rfusionText);
}

$('rfusion-targets').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-rfusion]');
  if (!b || b.disabled) return;
  rfusionTarget = b.dataset.rfusion;
  evolutionConfirming = false;
  renderEvolution();
});
$('rfusion-bank').addEventListener('change', () => { evolutionConfirming = false; renderEvolution(); });

$('evolution-confirm').addEventListener('click', () => {
  if (!rfusionTarget) return;
  const useBank = rfusionUseBank();
  const plan = game.planRarityFusion(rfusionTarget, useBank);
  if (!plan || !plan.final) { renderEvolution(); return; }
  if (!evolutionConfirming && rfusionNeedsConfirm(plan)) {
    evolutionConfirming = true; // primeiro clique: pede confirmação (gasta Lendário ou acima)
    renderEvolution();
    return;
  }
  evolutionConfirming = false;
  const target = rfusionTarget;
  const result = game.fuseRarity(target, useBank);
  if (!result) { renderEvolution(); return; }
  if (!findOwnedHero(selectedId)) selectedId = null;
  saveGame(game);
  const steps = result.steps.filter((st) => st.count);
  rfusionText = `✔ Fusão: ${steps.map((st) => `${fmtCost(st.count * EVOLUTION_COST)} ${st.from} → ${fmtCost(st.count)} ${st.to}`).join(' · ')}.`;
  if (result.created.length) {
    const best = result.created.slice(0, 8).map((h) => `${heroPortrait(h)}<b>${h.name}</b>`).join(' ');
    rfusionText += `<div>Novos ${target}: ${best}${result.created.length > 8 ? ` e mais ${result.created.length - 8}` : ''}</div>`;
  }
  showToast(`Fusão: ${fmtCost(result.final)} herói(s) ${target} novo(s)!`);
  renderEvolution();
  renderPanels();
});
