// Depósito de Heróis (lista, Alocar, Reciclar).
// 0.9.87: "Excluir" virou "Reciclar": o herói sai e vira moedas e Essência pela raridade.

const recycleText = (r) => `+${fmtCost(r.coins)} moedas e +${fmtEssence(r.essence)} Essências`;
// (Parte do antigo main.js, dividido na 0.9.29. Veja docs/ARQUITETURA.md.)

// ---------- Depósito (aba Heróis) ----------

let pendingDeleteId = null; // herói esperando o clique de confirmação da exclusão
let swapDepotId = null;     // herói do Depósito escolhido para Alocar
let swapOrder = 'worst';    // 0.9.43: ordem da lista do Alocar (piores status primeiro)
// 0.9.91: grade de 7 colunas no PC e 5 no celular, 100 linhas por página.
const depotPage = () => (document.body.classList.contains('mobile') ? 5 : 7) * 100;
let depotShown = 0;
let depotSort = 'rarity-desc';

function heroInfoBlock(h, extra = '') {
  return `
    ${heroPortrait(h)}
    <span class="rarity-pill" style="background:${rarityColor(h.rarity)}">${rarityIcon(h.rarity)}${h.rarity}</span>
    <div class="depot-info">
      <div><b>${h.name}</b> <span class="badge">Nv. ${h.level}</span>${extra}</div>
      <div class="stats">${statsLine(h)} ${h.abilities.size ? `<span class="ability-row">${abilityIcons(h)}</span>` : '· sem habilidades'}</div>
    </div>`;
}

function renderDepot() {
  queueMicrotask(updateDepotBulkButton);
  const swapHero = game.depot.find((h) => h.id === swapDepotId) || null;
  if (!swapHero) swapDepotId = null;

  // Alocar: escolher um espaço vazio da aba Heróis ou um herói ativo para trocar.
  if (swapHero) {
    const free = HERO_LIMIT - game.heroes.length;
    $('depot-note').textContent = `Alocar ${swapHero.name}: escolha um espaço vazio ou um herói ativo para trocar `
      + '(o herói ativo escolhido vai para o Depósito de Heróis).';
    const where = (h) => `<span class="badge">${h.location === HeroLocation.CASA ? 'Na casa' : h.location === HeroLocation.RESERVA ? 'Descanso' : 'No mapa'}</span>`;
    const emptySlot = free > 0 ? `
      <div class="depot-row empty-slot">
        <div class="depot-info"><b>Espaço vazio</b> <span class="badge">${free} de ${HERO_LIMIT} livre(s)</span>
          <div class="stats">${swapHero.name} sai do Depósito de Heróis e entra no Banco de Heróis${game.isMapFull ? ' (em Descanso: o mapa já tem 10 trabalhando)' : ' (vai trabalhar no mapa)'}.</div></div>
        <button class="primary" data-depot-act="allocate-empty" data-id="${swapHero.id}">Alocar aqui</button>
      </div>` : '';
    setHTML('depot-list', `
      <div class="depot-row marked-swap">${heroInfoBlock(swapHero, ' <span class="badge">Depósito de Heróis</span>')}
        <button class="secondary" data-depot-act="swap-cancel" data-id="${swapHero.id}">Cancelar</button>
      </div>
      <div class="depot-order"><span class="muted">Alocar em:</span>
        <select id="depot-swap-order">
          <option value="worst"${swapOrder === 'worst' ? ' selected' : ''}>Piores status primeiro</option>
          <option value="best"${swapOrder === 'best' ? ' selected' : ''}>Melhores status primeiro</option>
        </select></div>
      ${emptySlot}
      ${[...game.heroes].sort((a, b) => (swapOrder === 'worst' ? 1 : -1) * (heroPowerScore(a) - heroPowerScore(b))).map((h) => `
        <div class="depot-row">${heroInfoBlock(h, ` ${where(h)}`)}
          <button class="primary" data-depot-act="swap-with" data-id="${h.id}">Trocar</button>
        </div>`).join('')}`);
    return;
  }

  $('depot-note').textContent = `${game.depot.length.toLocaleString('pt-BR')}/${DEPOT_LIMIT.toLocaleString('pt-BR')} heróis guardados. `
    + 'Heróis do Depósito de Heróis ficam fora do jogo (não trabalham). Vagas no Banco de Heróis não são preenchidas sozinhas: use "Alocar" ou o Treinador. "Alocar" coloca o herói direto num espaço vazio do Banco de Heróis; com o Banco cheio, escolha um herói ativo para trocar. Também podem ser usados na Fusão e na Evolução.';
  // 0.9.90: grade de cartas, em páginas (o Depósito vai até 10.000 heróis).
  const sorted = sortHeroes(game.depot, depotSort);
  depotShown = Math.max(depotShown, depotPage());
  const shown = sorted.slice(0, depotShown);
  setHTML('depot-list', sorted.length ? `
    <div class="depot-tools"><select id="depot-sort">${CARD_SORTS.map((o) => `<option value="${o.id}"${o.id === depotSort ? ' selected' : ''}>${o.label}</option>`).join('')}</select></div>
    <div class="depot-grid">${shown.map(depotCard).join('')}</div>
    ${sorted.length > shown.length ? `<button type="button" class="secondary card-more" data-depot-act="more">Mostrar mais (${(sorted.length - shown.length).toLocaleString('pt-BR')})</button>` : ''}`
    : emptyBox('O Depósito de Heróis está vazio. Use "Depositar" para guardar heróis do Banco aqui.'));
}

// Carta do Depósito: a carta do herói (raridade e habilidades), o nível e
// os atributos resumidos, e os botões.
function depotCard(h) {
  const confirming = pendingDeleteId === h.id;
  const n = (k) => heroStat(h, k).toLocaleString('pt-BR');
  return `
    <div class="depot-card" data-depot-card="${h.id}" style="--rc:${rarityColor(h.rarity)}">
      ${heroCardTile(h, { cls: 'small' })}
      <div class="depot-card-stats">
        <span>Nv. ${h.level}${h.keepInDepot ? ' · <span title="Depositado por você: não volta sozinho ao Banco">guardado</span>' : ''}</span>
        <span>${statIcon('poder')}${n('poder')} ${statIcon('velocidade')}${n('velocidade')} ${statIcon('estamina')}${n('estamina')}</span>
        <span>${statIcon('bombas')}${heroBombCount(h)} ${statIcon('distancia')}${heroBombRange(h)}</span>
      </div>
      <div class="depot-card-actions">
        <button class="primary" data-depot-act="swap" data-id="${h.id}">Alocar</button>
        <button class="secondary" data-depot-act="equip" data-id="${h.id}">Equipar</button>
        <button class="danger" data-depot-act="delete" data-id="${h.id}" title="Reciclar: ${recycleText(heroRecycleReward(h))}">${confirming ? 'Confirmar' : 'Reciclar'}</button>
      </div>
    </div>`;
}

$('open-depot').addEventListener('click', () => {
  pendingDeleteId = null;
  swapDepotId = null;
  depotShown = depotPage();
  renderDepot();
  $('depot-modal').classList.add('open');
});
$('depot-close').addEventListener('click', () => $('depot-modal').classList.remove('open'));
// Celular (0.9.91): tocar na carta abre as ações do herói numa janela.
function openDepotSheet(hero) {
  $('depot-sheet-title').textContent = hero.name;
  const confirming = pendingDeleteId === hero.id;
  const card = depotCard(hero);
  const wrap = document.createElement('div');
  wrap.innerHTML = card;
  const stats = wrap.querySelector('.depot-card-stats').outerHTML;
  setHTML('depot-sheet-body', `
    <div class="depot-sheet-card">${heroCardTile(hero, { cls: 'small' })}${stats}</div>
    <div class="depot-sheet-actions">
      <button class="primary" data-depot-act="swap" data-id="${hero.id}">Alocar</button>
      <button class="secondary" data-depot-act="equip" data-id="${hero.id}">Equipar</button>
      <button class="danger" data-depot-act="delete" data-id="${hero.id}" title="Reciclar: ${recycleText(heroRecycleReward(hero))}">${confirming ? 'Confirmar' : 'Reciclar'}</button>
    </div>
    <p class="muted" style="text-align:center">Reciclar dá ${recycleText(heroRecycleReward(hero))}.</p>`);
  $('depot-sheet-modal').classList.add('open');
}
$('depot-sheet-close').addEventListener('click', () => { pendingDeleteId = null; $('depot-sheet-modal').classList.remove('open'); });
$('depot-sheet-body').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-depot-act]');
  if (!btn) return;
  const id = Number(btn.dataset.id);
  handleDepotAction(btn);
  const hero = game.depot.find((h) => h.id === id);
  // Reciclar: o 1º toque pede confirmação na mesma janela; nas outras ações a janela fecha.
  if (hero && btn.dataset.depotAct === 'delete' && pendingDeleteId === id) openDepotSheet(hero);
  else $('depot-sheet-modal').classList.remove('open');
});

$('depot-list').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-depot-act]');
  if (!btn && document.body.classList.contains('mobile')) {
    const card = e.target.closest('[data-depot-card]');
    const hero = card && game.depot.find((h) => h.id === Number(card.dataset.depotCard));
    if (hero) { pendingDeleteId = null; openDepotSheet(hero); }
    return;
  }
  handleDepotAction(btn);
});

function handleDepotAction(btn) {
  if (!btn || btn.disabled) return;
  const id = Number(btn.dataset.id);
  const act = btn.dataset.depotAct;
  if (act === 'more') {
    depotShown += depotPage();
    renderDepot();
    return;
  }
  if (act === 'equip') {
    const hero = game.depot.find((h) => h.id === id);
    if (hero) openEquipment(hero);
    return;
  }
  if (act === 'swap-cancel') {
    swapDepotId = null;
    renderDepot();
    return;
  }
  if (act === 'allocate-empty') {
    const hero = game.depot.find((h) => h.id === swapDepotId);
    if (hero && game.allocateFromDepot(hero)) showToast(`${hero.name} foi alocado num espaço vazio do Banco de Heróis.`);
    swapDepotId = null;
    saveGame(game);
    renderDepot();
    renderPanels();
    return;
  }
  if (act === 'swap-with') {
    const incoming = game.depot.find((h) => h.id === swapDepotId);
    const outgoing = game.heroes.find((h) => h.id === id);
    if (incoming && outgoing && game.swapWithDepot(incoming, outgoing)) {
      if (selectedId === outgoing.id) selectedId = null;
      showToast(`${incoming.name} foi alocado no lugar de ${outgoing.name}, que foi para o Depósito de Heróis.`);
    }
    swapDepotId = null;
    saveGame(game);
    renderDepot();
    renderPanels();
    return;
  }
  const hero = game.depot.find((h) => h.id === id);
  if (!hero) return;
  if (act === 'swap') {
    pendingDeleteId = null;
    // Com vaga no Banco de Heróis: aloca direto no espaço vazio, sem segundo clique.
    if (!game.isHeroLimitReached) {
      if (game.allocateFromDepot(hero)) {
        const where = hero.location === HeroLocation.MAPA ? 'e já está trabalhando no mapa' : 'e está em Descanso (o mapa já tem 10 trabalhando)';
        showToast(`${hero.name} foi alocado num espaço vazio do Banco de Heróis ${where}.`);
      }
    } else {
      swapDepotId = id; // Banco cheio: escolher um herói ativo para trocar
    }
  } else if (pendingDeleteId !== id) {
    pendingDeleteId = id; // primeiro clique: pede confirmação
  } else {
    const reward = game.recycleDepotHero(hero);
    pendingDeleteId = null;
    if (reward) showToast(`${hero.name} foi reciclado: ${recycleText(reward)}.`);
  }
  saveGame(game);
  renderDepot();
  renderPanels();
}
// Reciclagem em lote (0.9.33; Reciclar desde a 0.9.87): abre os heróis do
// Depósito em cartas, com os mesmos botões de marcar da Fusão (Marcar todos,
// um por raridade, Limpar) e o filtro de ordem. Pede confirmação antes.
function updateDepotBulkButton() {
  const btn = $('depot-bulk-delete');
  btn.disabled = !game.depot.length || swapDepotId !== null;
}

$('depot-bulk-delete').addEventListener('click', () => {
  if (!game.depot.length) return;
  openCardPicker({
    title: 'Reciclar heróis do Depósito',
    note: 'Marque os heróis do Depósito de Heróis que serão reciclados (viram moedas e Essência). Você confirma no próximo passo.',
    extra: (h) => `<span class="fusion-cost" title="Recompensa por reciclar"><span class="coin"></span> ${fmtCost(heroRecycleReward(h).coins)} + ${essenceIcon()} ${fmtEssence(heroRecycleReward(h).essence)}</span>`,
    candidates: () => [...game.depot],
    multi: true,
    selected: [],
    tools: rarityMarkTools(),
    summary: (picked) => (picked.length
      ? `${picked.length} herói(s) marcado(s) · ${Rarity.filter((r) => picked.some((h) => h.rarity === r)).map((r) => `${r} ${picked.filter((h) => h.rarity === r).length}`).join(' · ')} · ${recycleText(heroesRecycleReward(picked))}`
      : 'Nenhum herói marcado'),
    onOk: (ids) => {
      const set = new Set(ids);
      const doomed = game.depot.filter((h) => set.has(h.id));
      if (!doomed.length) return;
      const total = heroesRecycleReward(doomed);
      showMessage('Reciclar heróis?', `${doomed.length} herói(s) do Depósito de Heróis serão reciclados e saem do jogo para sempre. Você recebe ${recycleText(total)}.`, {
        okLabel: `Reciclar ${doomed.length}`,
        onOk: () => {
          let got = { coins: 0, essence: 0 };
          for (const h of doomed) { const r = game.recycleDepotHero(h); if (r) { got.coins += r.coins; got.essence += r.essence; } }
          pendingDeleteId = null;
          showToast(`${doomed.length} herói(s) reciclado(s): ${recycleText(got)}.`);
          saveGame(game);
          renderDepot();
          renderPanels();
        },
      });
    },
  });
});

$('buy-result-ok').addEventListener('click', () => $('buy-result-modal').classList.remove('open'));

// Ordem da lista do Alocar (0.9.43): piores ou melhores status (Poder + Velocidade + Estamina) primeiro.
$('depot-list').addEventListener('change', (e) => {
  if (e.target.id !== 'depot-swap-order') return;
  swapOrder = e.target.value;
  renderDepot();
});

$('depot-list').addEventListener('change', (e) => {
  if (e.target.id !== 'depot-sort') return;
  depotSort = e.target.value;
  depotShown = depotPage();
  renderDepot();
});

// Depositar (0.9.90): escolhe heróis do Banco para guardar no Depósito.
$('depot-deposit').addEventListener('click', () => {
  if (!game.heroes.length) { showMessage('Banco de Heróis vazio', 'Não há heróis no Banco de Heróis para depositar.'); return; }
  if (game.isDepotFull) { showMessage('Depósito de Heróis cheio', 'Você atingiu o limite máximo no Depósito de Heróis.'); return; }
  openCardPicker({
    title: 'Depositar heróis do Banco',
    note: 'Marque os heróis do Banco de Heróis que vão para o Depósito. Eles ficam guardados e só voltam ao Banco pelo "Alocar" (o Treinador não os traz de volta). A vaga no Banco fica aberta.',
    candidates: () => [...game.heroes],
    multi: true,
    selected: [],
    tools: rarityMarkTools(),
    summary: (picked) => (picked.length ? `${picked.length} herói(s) marcado(s) para depositar` : 'Nenhum herói marcado'),
    onOk: (ids) => {
      const set = new Set(ids);
      let moved = 0;
      for (const h of game.heroes.filter((x) => set.has(x.id))) if (game.depositHero(h)) moved++;
      if (!moved) return;
      if (!game.heroes.some((h) => h.id === bankSelectedId)) bankSelectedId = null;
      showToast(`${moved} herói(s) depositado(s) no Depósito de Heróis.`);
      saveGame(game);
      renderDepot();
      renderPanels();
    },
  });
});
