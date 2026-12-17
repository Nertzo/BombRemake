// Laboratório (0.9.12): abas Re-Roll de Habilidade e Ascensão.
// Usa `game`, `$`, `setHTML`, `fusionSlotInfo`,
// `findOwnedHero`, `abilityIcons`, `essenceIcon`, `fmtEssence`, `fmtCost`,
// `showToast`, `showMessage`, `saveGame` e `renderPanels` da interface (src/ui).

let rerollHeroId = null;
let lastRerollText = '';
let ascensionHeroId = null;
let lastAscensionText = '';

// ---------- Re-Roll de Habilidade ----------

function renderReroll() {
  if (!findOwnedHero(rerollHeroId)) rerollHeroId = null;
  const h = findOwnedHero(rerollHeroId);
  $('reroll-pick').textContent = h ? 'Trocar herói' : 'Escolher um Herói';
  setHTML('reroll-info', h
    ? `${selectedHeroSlot(h)}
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

$('reroll-pick').addEventListener('click', () => {
  openCardPicker({
    title: 'Escolher herói para o Re-Roll',
    candidates: fusionCandidates,
    selected: rerollHeroId ? [rerollHeroId] : [],
    onOk: ([id]) => { rerollHeroId = id; lastRerollText = ''; renderReroll(); },
  });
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
  $('ascension-pick').textContent = h ? 'Trocar herói' : 'Escolher um Herói';
  setHTML('ascension-info', h
    ? `${selectedHeroSlot(h)}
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
      return `<div>${statIcon(k)} base ${now.toLocaleString('pt-BR')} → <b>${(now + heroNextAscensionGain(h)).toLocaleString('pt-BR')}</b></div>`;
    };
    setHTML('ascension-preview', `
      <div><b>${(h.ascensions || 0) + 1}ª Ascensão:</b> +${heroNextAscensionGain(h)} no valor base de Poder, Velocidade e Estamina.</div>
      ${ASCENSION_STATS.map(row).join('')}
      <div>Custo: ${essenceIcon()} ${fmtEssence(cost)} Essências (você tem ${fmtEssence(game.essence.coins)})</div>
      ${short ? `<div class="warn">Faltam ${fmtEssence(cost - game.essence.coins)} Essências.</div>` : ''}`);
    btn.disabled = short;
    btn.innerHTML = `Ascender · ${essenceIcon()} ${fmtEssence(cost)}`;
  }
  setHTML('ascension-result', lastAscensionText);
}

$('ascension-pick').addEventListener('click', () => {
  openCardPicker({
    title: 'Escolher herói para ascender',
    candidates: fusionCandidates,
    selected: ascensionHeroId ? [ascensionHeroId] : [],
    onOk: ([id]) => { ascensionHeroId = id; lastAscensionText = ''; renderAscension(); },
  });
});

$('ascension-confirm').addEventListener('click', () => {
  const h = findOwnedHero(ascensionHeroId);
  if (!h) return;
  const cost = heroAscensionCost(h);
  if (!game.ascendHero(h)) return;
  lastAscensionText = `${pixelStar('ascensao')} ${h.name} ascendeu (${h.ascensions}/${heroAscensionLimit(h)}): base ${ASCENSION_STATS.map((k) => `${statIcon(k)}${heroBaseStat(h, k).toLocaleString('pt-BR')}`).join(' ')} · -${fmtEssence(cost)} Essências`;
  saveGame(game);
  renderAscension();
  renderPanels();
});

// ---------- Treinador (0.9.14; configuração 0.9.16) ----------
// Botão na aba Heróis: compra (10.000 moedas). Depois de contratado, o mesmo
// botão abre a configuração: liga/desliga, de quantos em quantos heróis novos
// no Depósito ele valida, e os filtros de raridade e de habilidade (só para
// os heróis do Depósito).

function trainerRules() {
  return `<p>O Treinador é a melhor forma de automatizar as trocas dos seus heróis cansados e escolher os melhores no Depósito para formar seu time no Banco de Heróis. Utilize filtros específicos para que, sempre que conseguir um herói com uma habilidade específica ou os atributos que você procura, ele seja atribuído automaticamente ao seu Banco de Heróis, trocando o piorzinho deles.</p>`;
}

function trainerLiveText() {
  const t = game.trainer;
  const pool = game.depot.filter((h) => trainerAccepts(t.filters, h)).length;
  return `Status: <b style="color:${t.active ? '#4cd964' : '#aaa'}">${t.active ? 'Trabalhando' : 'Pausado'}</b> · trocas feitas: ${t.swaps}`
    + `<br>Heróis novos no Depósito: <b>${Math.min(t.arrivals, t.batch)}/${t.batch}</b> para a próxima validação`
    + `<br>No Depósito, <b>${pool.toLocaleString('pt-BR')}</b> de ${game.depot.length.toLocaleString('pt-BR')} heróis passam nos filtros`;
}

function trainerFilterChips(kind) {
  const f = game.trainer.filters;
  if (kind === 'rarities') {
    return Rarity.map((r) => `<label class="tf-chip" style="--tier:${rarityColor(r)}">
      <input type="checkbox" data-tf="rarities" value="${r}"${f.rarities.includes(r) ? ' checked' : ''}><span>${rarityIcon(r)}${r}</span></label>`).join('');
  }
  return Object.values(Ability).map((a) => `<label class="tf-chip ab">
      <input type="checkbox" data-tf="abilities" value="${a}"${f.abilities.includes(a) ? ' checked' : ''}>${abilityIcon(a)}<span>${a}</span></label>`).join('');
}

function renderTrainer() {
  const t = game.trainer;
  const btn = $('trainer-action');
  if (!t.owned) {
    const short = game.wallet.coins + 1e-9 < TRAINER_PRICE;
    $('trainer-body').innerHTML = `
      <p>Contrate o Treinador para automatizar a troca de heróis.</p>${trainerRules()}
      <div class="trainer-status">Preço: <span class="coin"></span> <b>${TRAINER_PRICE.toLocaleString('pt-BR')}</b> moedas (pagamento único)
      ${short ? `<br><span class="muted">Faltam ${(TRAINER_PRICE - game.wallet.coins).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} moedas.</span>` : ''}</div>`;
    btn.textContent = `Contratar · ${TRAINER_PRICE.toLocaleString('pt-BR')} moedas`;
    btn.disabled = short;
    btn.className = 'primary';
    return;
  }
  $('trainer-body').innerHTML = `
    <div class="trainer-status" id="trainer-live">${trainerLiveText()}</div>
    <h4>Configuração</h4>
    <label class="tf-batch">Validar o Depósito a cada
      <select id="trainer-batch">${TRAINER_BATCH_OPTIONS.map((n) => `<option value="${n}"${n === t.batch ? ' selected' : ''}>${n}</option>`).join('')}</select>
      herói(s) novo(s) no Depósito</label>
    <label class="tf-check"><input type="checkbox" id="trainer-autoequip"${t.autoEquip !== false ? ' checked' : ''}>
      Equipar sempre os melhores itens nos melhores heróis do Banco</label>
    <p class="muted">Usa os itens do Inventário e os que os heróis do Banco já têm: em cada slot (Cabeça, Peito, Mãos, Pés), o melhor item vai para o herói mais forte, o segundo melhor para o segundo e assim por diante; os Artefatos vão de 4 em 4 (maior raridade primeiro). Itens de heróis no Depósito não são mexidos.</p>
    <p class="muted">Os filtros valem só para o Depósito de Heróis: o Treinador só considera os heróis com uma raridade marcada <b>e</b> pelo menos uma habilidade marcada. O que não está marcado ele ignora.</p>
    <div class="tf-head"><b>Raridades</b>
      <span><button class="secondary" data-tf-all="rarities">Todas</button><button class="secondary" data-tf-none="rarities">Nenhuma</button></span></div>
    <div class="tf-grid">${trainerFilterChips('rarities')}</div>
    <div class="tf-head"><b>Habilidades</b>
      <span><button class="secondary" data-tf-all="abilities">Todas</button><button class="secondary" data-tf-none="abilities">Nenhuma</button></span></div>
    <div class="tf-grid ab">${trainerFilterChips('abilities')}</div>
    <details class="tf-rules"><summary>Como o Treinador funciona</summary>${trainerRules()}
      <p class="muted">Ao Renascer, o Treinador também é resetado.</p></details>`;
  btn.textContent = t.active ? 'Pausar Treinador' : 'Ligar Treinador';
  btn.disabled = false;
  btn.className = t.active ? 'secondary' : 'primary';
}

// Filtros mudaram: salva e valida o Depósito de novo no próximo quadro.
function trainerFiltersChanged() {
  game.requestTrainerCheck();
  saveGame(game);
  setHTML('trainer-live', trainerLiveText());
}

$('trainer-body').addEventListener('change', (e) => {
  const t = game.trainer;
  if (e.target.id === 'trainer-autoequip') {
    t.autoEquip = e.target.checked;
    t.equipKey = null;
    saveGame(game);
    return;
  }
  if (e.target.id === 'trainer-batch') {
    t.batch = Number(e.target.value) || TRAINER_DEFAULT_BATCH;
    trainerFiltersChanged();
    return;
  }
  const box = e.target.closest('input[data-tf]');
  if (!box) return;
  const list = t.filters[box.dataset.tf];
  const i = list.indexOf(box.value);
  if (box.checked && i === -1) list.push(box.value);
  if (!box.checked && i !== -1) list.splice(i, 1);
  trainerFiltersChanged();
});
$('trainer-body').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-tf-all], button[data-tf-none]');
  if (!btn) return;
  const kind = btn.dataset.tfAll || btn.dataset.tfNone;
  const all = kind === 'rarities' ? [...Rarity] : Object.values(Ability);
  game.trainer.filters[kind] = btn.dataset.tfAll ? all : [];
  document.querySelectorAll(`#trainer-body input[data-tf="${kind}"]`).forEach((el) => { el.checked = !!btn.dataset.tfAll; });
  trainerFiltersChanged();
});

function updateTrainerDot() {
  const dot = $('trainer-dot');
  dot.className = `trainer-dot ${game.trainer.owned ? (game.trainer.active ? 'on' : 'off') : ''}`;
}

$('open-trainer').addEventListener('click', () => { renderTrainer(); $('trainer-modal').classList.add('open'); });
$('trainer-close').addEventListener('click', () => $('trainer-modal').classList.remove('open'));
$('trainer-action').addEventListener('click', () => {
  const t = game.trainer;
  if (!t.owned) {
    if (!game.buyTrainer()) return;
    showToast('Treinador contratado! Ele já está organizando os seus heróis.');
  } else {
    t.active = !t.active;
    if (t.active) game.requestTrainerCheck();
    showToast(t.active ? 'Treinador ligado.' : 'Treinador pausado.');
  }
  saveGame(game);
  renderTrainer();
  updateTrainerDot();
  renderPanels();
});
updateTrainerDot();
// Com a janela aberta, o status e as trocas atualizam sozinhos.
// Só o texto de status é atualizado (os filtros não são redesenhados).
setInterval(() => {
  if (!$('trainer-modal').classList.contains('open')) return;
  if (game.trainer.owned && $('trainer-live')) setHTML('trainer-live', trainerLiveText());
  else if (!game.trainer.owned) renderTrainer();
}, 1000);
