// Aba Inventário (0.9.46): Box com grade 15x6, comprar Box, Organizar e Reciclar.
// O visual dos itens é provisório (gema da raridade + nome do tipo).

let inventoryBox = 0;              // Box aberta (0 = Box 1)
let recycleMode = false;           // escolhendo itens para Reciclar
const recycleSelected = new Set(); // posições marcadas
let recycleAnchor = null;          // última posição clicada (Shift+Click)
let lastInventoryKey = '';

// Quadradinho de um item (Inventário e janela de Equipamento).
function itemCellHTML(item, extra = '') {
  if (!item) return '';
  // 0.9.65: o desenho do item no centro e a gema da raridade no canto.
  return `<div class="item-chip" style="--rc:${rarityColor(item.rarity)}" title="${itemName(item)}">
    <img class="item-sprite" src="${itemSpriteURL(item)}" alt="">${rarityIcon(item.rarity, 'rarity-icon item-rarity')}${extra}</div>`;
}

// Bônus em texto simples (pop-ups).
function itemBonusText(item) {
  const b = itemStatBonus(item);
  return ['poder', 'velocidade', 'estamina'].filter((k) => b[k]).map((k) => `${ATTRIBUTES[k].label} +${fmtN(b[k])}`).join(', ');
}

// Bônus com os ícones de atributo.
function itemBonusHTML(item) {
  const b = itemStatBonus(item);
  return ['poder', 'velocidade', 'estamina'].filter((k) => b[k]).map((k) => `${statIcon(k)}+${fmtN(b[k])}`).join(' ');
}

function inventoryKey() {
  return `${inventoryBox}|${game.inventory.boxes}|${recycleMode}|${[...recycleSelected].join(',')}|`
    + game.inventory.slots.map((it) => (it ? it.id : '')).join(',');
}

function renderInventoryPage(force = false) {
  const key = inventoryKey();
  if (!force && key === lastInventoryKey) return;
  lastInventoryKey = key;
  const inv = game.inventory;
  if (inventoryBox >= inv.boxes) inventoryBox = inv.boxes - 1;
  const start = inventoryBox * INVENTORY_BOX_SIZE;

  const tabs = Array.from({ length: inv.boxes }, (_, i) =>
    `<button class="secondary bag-box-tab ${i === inventoryBox ? 'active' : ''}" data-inv-box="${i}">${i + 1}</button>`).join('')
    + `<button class="primary bag-box-buy" id="inv-buy-box" title="Comprar mais uma Box (${fmtN(INVENTORY_BOX_PRICE)} moedas)"`
    + `${game.wallet.coins + 1e-9 < INVENTORY_BOX_PRICE ? ' disabled' : ''}>+</button>`;

  let cells = '';
  for (let i = start; i < start + INVENTORY_BOX_SIZE; i++) {
    const item = inv.slots[i];
    const sel = recycleSelected.has(i) ? ' selected' : '';
    cells += `<div class="bag-cell${item ? ' filled' : ''}${sel}" data-inv-slot="${i}">${itemCellHTML(item)}</div>`;
  }

  const selEssence = [...recycleSelected].reduce((s, i) => s + (inv.slots[i] ? itemRecycleEssence(inv.slots[i]) : 0), 0);
  const recycleBar = recycleMode
    ? `<div class="bag-recycle-bar">
        <span>${recycleSelected.size} item(ns) marcado(s) · <b>+${fmtN(selEssence)} Essências</b></span>
        <span class="muted">Clique para marcar · Shift+Click marca tudo entre dois itens</span>
        <button class="secondary" id="inv-select-all">Selecionar tudo</button>
        <button class="secondary" id="inv-recycle-cancel">Cancelar</button>
        <button class="danger" id="inv-recycle"${recycleSelected.size ? '' : ' disabled'}>Reciclar ${recycleSelected.size || ''}</button>
      </div>`
    : `<div class="bag-recycle-bar"><button class="danger" id="inv-recycle">Reciclar</button></div>`;

  setHTML('inventory-body', `
    <div class="bag-top">
      <div class="bag-box-tabs">${tabs}</div>
      <span class="muted">${game.inventoryCount}/${game.inventoryCapacity} itens</span>
      <button class="secondary" id="inv-sort">Organizar</button>
    </div>
    <div class="bag-grid" style="--cols:${INVENTORY_COLS}">${cells}</div>
    ${recycleBar}
    <div class="muted bag-help">Ainda não há como ganhar itens: eles chegam com o modo Aventura. Equipe pelo botão <b>Equipamento</b> no Banco de Heróis ou no Depósito.</div>`);
}

function inventoryItemPopup(i) {
  const item = game.inventory.slots[i];
  if (!item) return;
  const bonus = item.kind === ItemKind.ARTEFATO
    ? item.powers.map((p) => artifactPowerText(p, item.rarity)).join('; ')
    : itemBonusText(item);
  showMessage(itemName(item), `${item.kind === ItemKind.ARTEFATO ? 'Artefato' : `Equipamento de ${ITEM_SLOT_LABELS[item.slot]}`} · ${item.rarity}`
    + ` · ${bonus || '—'} · Reciclar: ${fmtN(itemRecycleEssence(item))} Essências`);
}

$('page-inventario').addEventListener('click', (e) => {
  const t = e.target;
  const boxBtn = t.closest('[data-inv-box]');
  if (boxBtn) { inventoryBox = Number(boxBtn.dataset.invBox); renderInventoryPage(); return; }
  if (t.closest('#inv-buy-box')) {
    const btn = t.closest('#inv-buy-box');
    if (btn.disabled) return;
    showMessage('Comprar Box?', `Mais uma Box (grade ${INVENTORY_COLS}x${INVENTORY_ROWS}, ${INVENTORY_BOX_SIZE} espaços) por ${fmtN(INVENTORY_BOX_PRICE)} moedas.`, {
      okLabel: `Comprar · ${fmtN(INVENTORY_BOX_PRICE)}`,
      onOk: () => {
        if (game.buyInventoryBox()) {
          inventoryBox = game.inventory.boxes - 1;
          showToast(`Box ${game.inventory.boxes} comprada!`);
          saveGame(game);
        }
        renderInventoryPage(true);
      },
    });
    return;
  }
  if (t.closest('#inv-sort')) {
    game.sortInventory();
    recycleSelected.clear();
    recycleAnchor = null;
    saveGame(game);
    renderInventoryPage(true);
    return;
  }
  if (t.closest('#inv-recycle-cancel')) {
    recycleMode = false; recycleSelected.clear(); recycleAnchor = null;
    renderInventoryPage(true);
    return;
  }
  if (t.closest('#inv-select-all')) {
    game.inventory.slots.forEach((it, i) => { if (it) recycleSelected.add(i); });
    renderInventoryPage(true);
    return;
  }
  const recycleBtn = t.closest('#inv-recycle');
  if (recycleBtn) {
    if (recycleBtn.disabled) return;
    if (!recycleMode) { recycleMode = true; renderInventoryPage(true); return; }
    const r = game.recycleItems([...recycleSelected]);
    recycleSelected.clear(); recycleAnchor = null; recycleMode = false;
    if (r.count) showToast(`${r.count} item(ns) reciclado(s): +${fmtN(r.essence)} Essências`);
    saveGame(game);
    renderInventoryPage(true);
    renderPanels();
    return;
  }
  const cell = t.closest('[data-inv-slot]');
  if (!cell) return;
  const i = Number(cell.dataset.invSlot);
  if (!recycleMode) { inventoryItemPopup(i); return; }
  if (!game.inventory.slots[i]) return;
  if (e.shiftKey && recycleAnchor !== null) {
    // Shift+Click: marca os dois itens e todos entre eles na grade.
    const [a, b] = recycleAnchor < i ? [recycleAnchor, i] : [i, recycleAnchor];
    for (let k = a; k <= b; k++) if (game.inventory.slots[k]) recycleSelected.add(k);
  } else if (recycleSelected.has(i)) {
    recycleSelected.delete(i);
  } else {
    recycleSelected.add(i);
  }
  recycleAnchor = i;
  renderInventoryPage(true);
});
