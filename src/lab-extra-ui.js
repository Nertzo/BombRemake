// Laboratório (0.9.12): abas Re-Roll de Habilidade e Ascensão.
// Usa `game`, `$`, `setHTML`, `fillHeroSelect`, `fusionSlotInfo`,
// `findOwnedHero`, `abilityIcons`, `essenceIcon`, `fmtEssence`, `fmtCost`,
// `showToast`, `showMessage`, `saveGame` e `renderPanels` do main.js.

let rerollHeroId = null;
let lastRerollText = '';
let ascensionHeroId = null;
let lastAscensionText = '';

// ---------- Re-Roll de Habilidade ----------

function renderReroll() {
  if (!findOwnedHero(rerollHeroId)) rerollHeroId = null;
  const h = findOwnedHero(rerollHeroId);
  fillHeroSelect('reroll-hero', rerollHeroId, []);
  setHTML('reroll-info', h
    ? `${fusionSlotInfo(h)}
       <div class="lab-abilities"><b>Habilidades atuais (${h.abilities.size}):</b> ${abilityIcons(h) || '<span class="muted">nenhuma</span>'}</div>`
    : '<div class="muted">Escolha o herói que vai trocar as habilidades.</div>');
  const btn = $('reroll-confirm');
  if (!h) {
    setHTML('reroll-preview', '');
    btn.disabled = true;
    btn.textContent = 'Re-Roll';
  } else {
    const cost = heroRerollCost(h);
    const count = RARITY_DEFS[h.rarity].abilityCount;
    const short = game.wallet.coins + 1e-9 < cost;
    setHTML('reroll-preview', `
      <div>Todas as ${h.abilities.size} habilidades serão trocadas por <b>${Math.min(count, Object.values(Ability).length)} habilidades sorteadas</b> (o número da raridade ${h.rarity}).</div>
      <div>Custo: <span class="coin"></span> ${fmtCost(cost)} · Re-Rolls feitos neste herói: ${h.rerolls || 0} (o próximo custará ${fmtCost(cost * 2)})</div>
      ${short ? `<div class="warn">Faltam ${fmtCost(cost - game.wallet.coins)} moedas.</div>` : ''}`);
    btn.disabled = short;
    btn.textContent = `Re-Roll · ${fmtCost(cost)} moedas`;
  }
  setHTML('reroll-result', lastRerollText);
}

$('reroll-hero').addEventListener('change', (e) => {
  rerollHeroId = e.target.value ? Number(e.target.value) : null;
  lastRerollText = '';
  renderReroll();
});

$('reroll-confirm').addEventListener('click', () => {
  const h = findOwnedHero(rerollHeroId);
  if (!h) return;
  const cost = heroRerollCost(h);
  const old = game.rerollAbilities(h);
  if (!old) return;
  lastRerollText = `✔ ${h.name}: ${abilityIconsList(old)} → ${abilityIcons(h)} · -${fmtCost(cost)} moedas`;
  saveGame(game);
  renderReroll();
  renderPanels();
});

function abilityIconsList(list) {
  return list.map((a) => abilityIcon(a)).join('');
}

// ---------- Ascensão ----------

function ascensionCostText(h) {
  const parts = [];
  const limit = heroAscensionLimit(h);
  for (let n = 1; n <= limit; n++) {
    const c = n >= 20 ? 5000 : n >= 10 ? 500 : 50;
    if (!parts.length || parts[parts.length - 1].c !== c) parts.push({ from: n, to: n, c });
    else parts[parts.length - 1].to = n;
  }
  return parts.map((p) => `${p.from === p.to ? `${p.from}ª` : `${p.from}ª–${p.to}ª`}: ${fmtEssence(p.c)}`).join(' · ');
}

function renderAscension() {
  if (!findOwnedHero(ascensionHeroId)) ascensionHeroId = null;
  const h = findOwnedHero(ascensionHeroId);
  fillHeroSelect('ascension-hero', ascensionHeroId, []);
  setHTML('ascension-info', h
    ? `${fusionSlotInfo(h)}
       <div>Ascensões: <b>${h.ascensions || 0}/${heroAscensionLimit(h)}</b> (limite da raridade ${h.rarity})</div>
       <div class="muted">Custo por Ascensão: ${ascensionCostText(h)} Essências.</div>`
    : '<div class="muted">Escolha o herói que vai ascender.</div>');
  const btn = $('ascension-confirm');
  const cost = h ? heroAscensionCost(h) : null;
  if (!h) {
    setHTML('ascension-preview', '');
    btn.disabled = true;
    btn.textContent = 'Ascender';
  } else if (cost === null) {
    setHTML('ascension-preview', `<div class="warn">Esse herói já está no limite de Ascensões da raridade ${h.rarity} (${heroAscensionLimit(h)}). Evolua a raridade para liberar mais.</div>`);
    btn.disabled = true;
    btn.textContent = 'Limite de Ascensão';
  } else {
    const short = game.essence.coins + 1e-9 < cost;
    const row = (k) => {
      const now = heroBaseStat(h, k);
      return `<div>${statIcon(k)} base ${now.toLocaleString('pt-BR')} → <b>${(now * 2).toLocaleString('pt-BR')}</b></div>`;
    };
    setHTML('ascension-preview', `
      <div><b>${(h.ascensions || 0) + 1}ª Ascensão:</b> dobra o valor base de Poder, Velocidade e Estamina.</div>
      ${ASCENSION_STATS.map(row).join('')}
      <div>Custo: ${essenceIcon()} ${fmtEssence(cost)} Essências (você tem ${fmtEssence(game.essence.coins)})</div>
      ${short ? `<div class="warn">Faltam ${fmtEssence(cost - game.essence.coins)} Essências.</div>` : ''}`);
    btn.disabled = short;
    btn.innerHTML = `Ascender · ${essenceIcon()} ${fmtEssence(cost)}`;
  }
  setHTML('ascension-result', lastAscensionText);
}

$('ascension-hero').addEventListener('change', (e) => {
  ascensionHeroId = e.target.value ? Number(e.target.value) : null;
  lastAscensionText = '';
  renderAscension();
});

$('ascension-confirm').addEventListener('click', () => {
  const h = findOwnedHero(ascensionHeroId);
  if (!h) return;
  const cost = heroAscensionCost(h);
  if (!game.ascendHero(h)) return;
  lastAscensionText = `✦ ${h.name} ascendeu (${h.ascensions}/${heroAscensionLimit(h)}): base ${ASCENSION_STATS.map((k) => `${statIcon(k)}${heroBaseStat(h, k).toLocaleString('pt-BR')}`).join(' ')} · -${fmtEssence(cost)} Essências`;
  saveGame(game);
  renderAscension();
  renderPanels();
});
