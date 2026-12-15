// Seletor de heróis em cartas (0.9.15), usado no Laboratório (Fusão,
// Evolução, Re-Roll de Habilidade e Ascensão) no lugar das listas de texto.
// Mostra os heróis do Banco e do Depósito como cartas, com filtro de ordem.
// Usa `$`, `heroCardTile`, `statIcon`, `heroStat`, `rarityColor` e
// `findOwnedHero` da interface (src/ui).

const CARD_SORTS = Object.freeze([
  { id: 'rarity-desc', label: 'Raridade: maior → menor' },
  { id: 'rarity-asc', label: 'Raridade: menor → maior' },
  { id: 'poder-desc', label: 'Poder: maior → menor' },
  { id: 'poder-asc', label: 'Poder: menor → maior' },
  { id: 'velocidade-desc', label: 'Velocidade: maior → menor' },
  { id: 'velocidade-asc', label: 'Velocidade: menor → maior' },
  { id: 'estamina-desc', label: 'Estamina: maior → menor' },
  { id: 'estamina-asc', label: 'Estamina: menor → maior' },
]);
const CARD_PAGE = 120; // cartas desenhadas por vez (o Depósito pode ter 1.000)

function heroTotalStats(h) {
  return heroStat(h, 'poder') + heroStat(h, 'velocidade') + heroStat(h, 'estamina');
}

// Ordena por um dos filtros. Empates: raridade, depois status, depois id.
function sortHeroes(list, sortId) {
  const [key, dir] = sortId.split('-');
  const sign = dir === 'asc' ? 1 : -1;
  // 0.9.90: calcula as chaves uma vez (o Depósito pode ter 10.000 heróis).
  const keyed = list.map((h) => ({
    h, r: Rarity.indexOf(h.rarity), t: heroTotalStats(h),
    v: key === 'rarity' ? Rarity.indexOf(h.rarity) : heroStat(h, key),
  }));
  keyed.sort((a, b) => sign * (a.v - b.v) || b.r - a.r || b.t - a.t || a.h.id - b.h.id);
  return keyed.map((k) => k.h);
}

// Melhor herói (topo da pilha): maior raridade, depois maiores status.
function bestHero(list) {
  return sortHeroes(list, 'rarity-desc')[0] || null;
}

// Carta com os status embaixo (nível, Poder, Velocidade, Estamina, onde está).
function pickCard(h, { picked = false, extra = '' } = {}) {
  const where = h.location === HeroLocation.DEPOSITO ? '<span class="pick-where">Depósito</span>' : '<span class="pick-where bank">Banco</span>';
  const asc = h.ascensions ? ` <span class="asc-badge">${pixelStar('ascensao')}${h.ascensions}</span>` : '';
  return `
    <div class="pick-card${picked ? ' picked' : ''}" role="button" tabindex="0" data-pick-id="${h.id}" style="--rc:${rarityColor(h.rarity)}">
      ${heroCardTile(h, { cls: 'small' })}
      <span class="pick-check">✔</span>
      <span class="pick-stats">
        <span>Nv. ${h.level}${asc} · ${where}</span>
        <span>${statIcon('poder')}${heroStat(h, 'poder').toLocaleString('pt-BR')} ${statIcon('velocidade')}${heroStat(h, 'velocidade').toLocaleString('pt-BR')} ${statIcon('estamina')}${heroStat(h, 'estamina').toLocaleString('pt-BR')}</span>
        ${extra}
      </span>
    </div>`;
}

// Herói escolhido, mostrado no Laboratório: a carta e os status.
function selectedHeroSlot(h, note = '') {
  if (!h) return '';
  return `<div class="picked-slot">${pickCard(h, { extra: note })}</div>`;
}

// Pilha de cartas (Fusão, direita; Evolução): o topo é o melhor herói.
function heroDeck(list) {
  if (!list.length) return '';
  const top = bestHero(list);
  const under = Math.min(3, list.length - 1);
  const layers = Array.from({ length: under }, (_, i) => `<div class="deck-layer" style="--i:${under - i}"></div>`).join('');
  return `<div class="hero-deck">${layers}<div class="deck-top">${pickCard(top)}</div>
    ${list.length > 1 ? `<span class="deck-count">×${list.length}</span>` : ''}</div>`;
}

// ---------- Janela ----------

let cardPicker = null;     // { opts, selection: Set, shown }
let cardSort = 'rarity-desc';

// opts: { title, note, candidates(): heróis, multi, selected: ids,
//         extra(h): html sob a carta, tools: [{label, run(list, selection)}],
//         summary(picked): html, onOk(ids) }
function openCardPicker(opts) {
  cardSort = 'rarity-desc'; // o filtro sempre começa na maior raridade
  cardPicker = { opts, selection: new Set(opts.selected || []), shown: CARD_PAGE };
  $('card-picker-title').textContent = opts.title;
  $('card-picker-note').innerHTML = opts.note || '';
  $('card-picker-sort').value = cardSort;
  $('card-picker-ok').hidden = !opts.multi;
  renderCardPicker();
  $('card-picker-modal').classList.add('open');
  $('card-picker-grid').scrollTop = 0;
}

function closeCardPicker() {
  $('card-picker-modal').classList.remove('open');
  cardPicker = null;
}

function cardPickerList() {
  return sortHeroes(cardPicker.opts.candidates(), cardSort);
}

function renderCardPicker() {
  const { opts, selection } = cardPicker;
  const list = cardPickerList();
  const shown = list.slice(0, cardPicker.shown);
  $('card-picker-grid').innerHTML = shown.length
    ? shown.map((h) => pickCard(h, { picked: selection.has(h.id), extra: opts.extra ? opts.extra(h) : '' })).join('')
      + (list.length > shown.length ? `<button type="button" class="secondary card-more" id="card-picker-more">Mostrar mais (${list.length - shown.length})</button>` : '')
    : '<div class="empty muted">Nenhum herói disponível.</div>';
  renderCardPickerTools(list);
  updateCardPickerSummary();
}

function renderCardPickerTools(list) {
  const { opts, selection } = cardPicker;
  const tools = (opts.tools || []).map((t, i) => {
    const info = t.state ? t.state(list, selection) : {};
    return `<button type="button" class="secondary tier${info.on ? ' on' : ''}" data-tool="${i}"${info.color ? ` style="--tier:${info.color}"` : ''}${info.disabled ? ' disabled' : ''}>${info.label || t.label}</button>`;
  }).join('');
  $('card-picker-tools').innerHTML = tools;
  $('card-picker-tools').hidden = !tools;
}

function updateCardPickerSummary() {
  const { opts, selection } = cardPicker;
  if (!opts.multi) { $('card-picker-summary').hidden = true; return; }
  const picked = [...selection].map(findOwnedHero).filter(Boolean);
  $('card-picker-summary').hidden = false;
  $('card-picker-summary').innerHTML = opts.summary ? opts.summary(picked) : `${picked.length} herói(s) marcado(s)`;
  document.querySelectorAll('#card-picker-grid .pick-card').forEach((el) => {
    el.classList.toggle('picked', selection.has(Number(el.dataset.pickId)));
  });
}

$('card-picker-grid').addEventListener('click', (e) => {
  if (!cardPicker) return;
  if (e.target.closest('#card-picker-more')) {
    cardPicker.shown += CARD_PAGE;
    renderCardPicker();
    return;
  }
  const card = e.target.closest('.pick-card');
  if (!card) return;
  const id = Number(card.dataset.pickId);
  const { opts, selection } = cardPicker;
  if (!opts.multi) {
    const done = opts.onOk;
    closeCardPicker();
    done([id]);
    return;
  }
  if (selection.has(id)) selection.delete(id);
  else selection.add(id);
  renderCardPickerTools(cardPickerList());
  updateCardPickerSummary();
});

$('card-picker-tools').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-tool]');
  if (!btn || btn.disabled || !cardPicker) return;
  const tool = cardPicker.opts.tools[Number(btn.dataset.tool)];
  tool.run(cardPickerList(), cardPicker.selection);
  renderCardPickerTools(cardPickerList());
  updateCardPickerSummary();
});

$('card-picker-sort').innerHTML = CARD_SORTS.map((s) => `<option value="${s.id}">${s.label}</option>`).join('');
$('card-picker-sort').addEventListener('change', (e) => {
  cardSort = e.target.value;
  if (cardPicker) renderCardPicker();
});
$('card-picker-cancel').addEventListener('click', closeCardPicker);
$('card-picker-ok').addEventListener('click', () => {
  if (!cardPicker) return;
  const ids = cardPickerList().map((h) => h.id).filter((id) => cardPicker.selection.has(id));
  const done = cardPicker.opts.onOk;
  closeCardPicker();
  done(ids);
});
