// Upgrade de herói, compra de heróis e casa na Loja, mensagem/confirmação genérica e compra acima do limite do Depósito.
// (Parte do antigo main.js, dividido na 0.9.29. Veja docs/ARQUITETURA.md.)

// ---------- Upgrade de herói (aba Heróis) ----------

function showStatLimit() {
  showMessage('Limite de Status', STAT_LIMIT_MESSAGE);
}

function showMaxLevel(hero) {
  showMessage('Nível máximo', `Esse herói já está no nível máximo (Nv. ${heroMaxLevel(hero)}).`
    + (heroElevationCost(hero) !== null ? ' Use a Elevação para ganhar +1 Estrela e +50 níveis.' : ''));
}

// ---------- Loja: compra de heróis e casa ----------

let selectedHouseTier = Math.min(HOUSE_TIERS.length, game.house.tier + 1);

$('house-tier-select').innerHTML = HOUSE_TIERS
  .map((t) => `<option value="${t.tier}">Tier ${t.tier} · ${t.name}</option>`).join('');
$('house-upgrade').addEventListener('click', () => {
  if (!game.upgradeHouse()) return;
  saveGame(game);
  showToast(`Upgrade da casa: Nv. ${game.house.upgradeLevel}/${HOUSE_UPGRADE_MAX} · -${Math.round(game.house.upgradeLevel * HOUSE_UPGRADE_TIME_CUT * 100)}% no tempo de recarga.`);
  renderPanels();
});
$('shop-coupon').addEventListener('change', (e) => {
  game.shop.selectCoupon(Number(e.target.value));
  saveGame(game);
  renderPanels();
});

$('house-tier-select').addEventListener('change', (e) => {
  selectedHouseTier = Number(e.target.value);
  renderPanels();
});

// Chances com o bônus do Renascer (0.9.11), quando houver. 1.0.5: as 10 raridades.
$('shop-chances').innerHTML = currentRarityChances()
  .filter((r) => r.chance > 0)
  .map((r) => `<span>${rarityIcon(r.rarity)}${r.rarity} · ${r.chance.toLocaleString('pt-BR', { maximumFractionDigits: 6 })}%</span>`)
  .join('');

const PLACE_LABELS = { [HeroPlace.DEPOSITO]: 'Depósito de Heróis', [HeroPlace.LIBERTAR]: 'Libertar' };

function showBuyResults(results, discarded = 0, title = null) {
  $('buy-result-title').textContent = title || (results.length === 1 ? 'Herói comprado!' : `${results.length} heróis comprados!`);
  const inDepot = results.filter((r) => r.place === HeroPlace.DEPOSITO).length;
  const notes = [];
  if (results.length - inDepot > 0) notes.push(`${results.length - inDepot} foram para o mapa trabalhar`);
  if (inDepot > 0) notes.push(`${inDepot} foram para o Depósito de Heróis`);
  if (discarded > 0) notes.push(`${discarded} excluído(s)`);
  $('buy-result-note').textContent = notes.length ? `${notes.join(' · ')}.` : 'Nenhum herói foi guardado.';
  const sorted = [...results].sort((a, b) => Rarity.indexOf(b.hero.rarity) - Rarity.indexOf(a.hero.rarity));
  $('buy-result-list').innerHTML = sorted.map(({ hero: h, place }) => `
    <div class="result-row">
      ${heroPortrait(h)}
      <span class="rarity-pill" style="background:${rarityColor(h.rarity)}">${rarityIcon(h.rarity)}${h.rarity}</span>
      <b>${h.name}</b>
      <span class="stats">${statsLine(h)} · ${h.abilities.size} hab.</span>
      ${PLACE_LABELS[place] ? `<span class="badge">${PLACE_LABELS[place]}</span>` : ''}
    </div>`).join('');
  $('buy-result-modal').classList.add('open');
}

// ---------- Mensagem / confirmação genérica ----------

let messageOnOk = null;
let messageOnCancel = null;

// Sem onOk: só mensagem (botão OK). Com onOk: confirmação (Cancelar / okLabel).
// 1.0.10: cancelLabel/onCancel para escolhas entre duas opções (save na nuvem).
function showMessage(title, text, { onOk = null, okLabel = 'OK', cancelLabel = 'Cancelar', onCancel = null } = {}) {
  $('message-title').textContent = title;
  $('message-text').textContent = text;
  $('message-ok').textContent = okLabel;
  $('message-cancel').textContent = cancelLabel;
  $('message-cancel').hidden = !onOk;
  messageOnOk = onOk;
  messageOnCancel = onCancel;
  $('message-modal').classList.add('open');
}

function closeMessage() {
  $('message-modal').classList.remove('open');
  messageOnOk = null;
  messageOnCancel = null;
}

$('message-cancel').addEventListener('click', () => {
  const fn = messageOnCancel;
  closeMessage();
  if (fn) fn();
});
$('message-ok').addEventListener('click', () => {
  const fn = messageOnOk;
  closeMessage();
  if (fn) fn();
});

// ---------- Compra de heróis: limite do Depósito ----------

function doShopPurchase() {
  const r = game.buyShopHeroes();
  if (r.error === 'depot_full') {
    showMessage('Depósito de Heróis cheio', 'Você atingiu o limite máximo no Depósito de Heróis.');
  } else if (r.results) {
    playSummon(r.results);
  } else if (r.pending) {
    openOverflow();
  }
  saveGame(game);
  renderPanels();
}

function tryShopPurchase() {
  const free = game.freeHeroSlots;
  const qty = game.shop.quantity;
  if (free === 0) {
    showMessage('Depósito de Heróis cheio', 'Você atingiu o limite máximo no Depósito de Heróis.');
    return;
  }
  // Ex.: x10 com 291+ no Depósito (aba Heróis cheia), x15 com 286+.
  if (qty > free) {
    showMessage('Você tem certeza?',
      `Você está com quase o limite e provavelmente perderá personagem nessa compra. `
      + `Só há ${free} vaga(s) livre(s) para ${qty} herói(s); você vai escolher quais excluir.`,
      { onOk: doShopPurchase, okLabel: 'Comprar mesmo assim' });
    return;
  }
  doShopPurchase();
}

// ---------- Compra que passou do limite: escolher quem excluir ----------

let overflowMarked = new Set();

function openOverflow() {
  const list = game.pendingPurchase;
  if (!list) return;
  // Sugestão inicial: marca os mais fracos (menor raridade, menor soma de atributos).
  const need = Math.max(0, list.length - game.freeHeroSlots);
  const power = (d) => Rarity.indexOf(d.rarity) * 1000 + d.stats.poder + d.stats.velocidade + d.stats.estamina;
  const order = list.map((d, i) => i).sort((a, b) => power(list[a]) - power(list[b]));
  overflowMarked = new Set(order.slice(0, need));
  renderOverflow();
  $('overflow-modal').classList.add('open');
}

function renderOverflow() {
  const list = game.pendingPurchase || [];
  const free = game.freeHeroSlots;
  const need = Math.max(0, list.length - free);
  const keep = list.length - overflowMarked.size;
  $('overflow-note').textContent = `Você comprou ${list.length} herói(s), mas só há ${free} vaga(s) livre(s). `
    + `Marque pelo menos ${need} para excluir; os demais vão para o Banco de Heróis/Depósito de Heróis.`;
  const ok = keep <= free;
  const status = $('overflow-status');
  status.textContent = ok
    ? `Ficam ${keep} de ${list.length} · ${overflowMarked.size} serão excluído(s)`
    : `Ficam ${keep}, mas só cabem ${free}: marque mais ${keep - free}`;
  status.className = `overflow-status ${ok ? 'ok' : 'bad'}`;
  $('overflow-confirm').disabled = !ok;
  $('overflow-list').innerHTML = list.map((d, i) => {
    const s = d.stats;
    const marked = overflowMarked.has(i);
    return `
      <div class="depot-row ${marked ? 'marked' : ''}">
        <span class="rarity-pill" style="background:${rarityColor(d.rarity)}">${rarityIcon(d.rarity)}${d.rarity}</span>
        <b>${d.heroName || 'Herói'}</b>
        <div class="depot-info stats">P ${s.poder} · V ${s.velocidade} · E ${s.estamina} · Bombas ${s.bombas} · Range ${s.distancia}
          · ${d.abilities.length ? d.abilities.join(', ') : 'sem habilidades'}</div>
        <label><input type="checkbox" data-overflow="${i}" ${marked ? 'checked' : ''}> Excluir</label>
      </div>`;
  }).join('');
}

$('overflow-list').addEventListener('change', (e) => {
  const box = e.target.closest('input[data-overflow]');
  if (!box) return;
  const i = Number(box.dataset.overflow);
  if (box.checked) overflowMarked.add(i);
  else overflowMarked.delete(i);
  renderOverflow();
});
$('overflow-confirm').addEventListener('click', () => {
  const discarded = overflowMarked.size;
  const results = game.resolvePendingPurchase([...overflowMarked]);
  if (!results) return;
  overflowMarked = new Set();
  $('overflow-modal').classList.remove('open');
  saveGame(game);
  showBuyResults(results, discarded);
  renderPanels();
});
