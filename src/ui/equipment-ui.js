// Janela de Equipamento do herói (0.9.46): carta no meio, 4 slots de
// Equipamento (Chapéu, Camisa, Luva, Bota) à esquerda e 4 de Artefato à direita.
// Abre pelo botão "Equipamento" no Banco de Heróis e no Depósito.

let equipHeroId = null;
let equipPickSlot = null; // slot escolhido: mostra os itens do Inventário desse tipo

function equipHero() {
  return game.heroes.find((h) => h.id === equipHeroId) || game.depot.find((h) => h.id === equipHeroId) || null;
}

function openEquipment(hero) {
  equipHeroId = hero.id;
  equipPickSlot = null;
  renderEquipment();
  $('equip-modal').classList.add('open');
}

function equipSlotHTML(hero, slot) {
  const item = hero.equipment[slot];
  const active = equipPickSlot === slot ? ' active' : '';
  return `<button class="equip-slot${item ? ' filled' : ''}${active}" data-equip-slot="${slot}">
    <span class="equip-slot-name">${ITEM_SLOT_LABELS[slot]}</span>
    ${item ? `${itemCellHTML(item)}<span class="equip-slot-bonus">${itemBonusHTML(item)}</span>` : '<span class="muted">Vazio</span>'}
  </button>`;
}

function renderEquipment() {
  const hero = equipHero();
  if (!hero) { $('equip-modal').classList.remove('open'); return; }
  const totals = ['poder', 'velocidade', 'estamina'].map((k) => {
    const eq = heroEquipStat(hero, k);
    return `<span class="stat-pair">${statIcon(k)} ${fmtN(heroStat(hero, k))}${eq ? ` <span class="equip-plus">(+${fmtN(eq)})</span>` : ''}</span>`;
  }).join('');
  const artifacts = hero.artifacts.map((a, i) => `<div class="equip-slot artifact" title="Artefatos chegam numa próxima atualização">
      <span class="equip-slot-name">Artefato ${i + 1}</span>${a ? itemCellHTML(a) : '<span class="muted">Em breve</span>'}</div>`).join('');

  let picker = '';
  if (equipPickSlot) {
    const current = hero.equipment[equipPickSlot];
    const options = [];
    game.inventory.slots.forEach((it, i) => {
      if (it && it.kind === ItemKind.EQUIPAMENTO && it.slot === equipPickSlot) options.push({ it, i });
    });
    options.sort((a, b) => compareItems(a.it, b.it));
    picker = `<div class="equip-picker">
      <div class="equip-picker-head"><b>${ITEM_SLOT_LABELS[equipPickSlot]}</b> no Inventário (${options.length})
        ${current ? `<button class="secondary" data-equip-act="unequip">Tirar ${ITEM_SLOT_LABELS[equipPickSlot]}</button>` : ''}</div>
      <div class="equip-options">${options.length
        ? options.map(({ it, i }) => `<button class="equip-option" data-equip-act="equip" data-inv="${i}">${itemCellHTML(it)}<span>${itemBonusHTML(it)}</span></button>`).join('')
        : `<span class="muted">Nenhum ${ITEM_SLOT_LABELS[equipPickSlot]} no Inventário.</span>`}</div>
    </div>`;
  }

  setHTML('equip-body', `
    <div class="equip-layout">
      <div class="equip-col">${EQUIP_SLOTS.map((s) => equipSlotHTML(hero, s)).join('')}</div>
      <div class="equip-center">${heroCardTile(hero)}<div class="equip-totals">${totals}</div></div>
      <div class="equip-col">${artifacts}</div>
    </div>
    ${picker || '<div class="muted equip-hint">Clique num slot de Equipamento para escolher um item do Inventário. Cada item só entra no slot do tipo dele.</div>'}`);
}

$('equip-body').addEventListener('click', (e) => {
  const hero = equipHero();
  if (!hero) return;
  const slotBtn = e.target.closest('[data-equip-slot]');
  if (slotBtn) {
    const slot = slotBtn.dataset.equipSlot;
    equipPickSlot = equipPickSlot === slot ? null : slot;
    renderEquipment();
    return;
  }
  const act = e.target.closest('[data-equip-act]');
  if (!act) return;
  if (act.dataset.equipAct === 'equip') {
    const item = game.inventory.slots[Number(act.dataset.inv)];
    if (game.equipItem(hero, Number(act.dataset.inv))) showToast(`${hero.name} equipou ${itemName(item)}.`);
  } else if (act.dataset.equipAct === 'unequip') {
    if (!game.unequipItem(hero, equipPickSlot)) showToast('Inventário cheio: libere um espaço para tirar o item.');
  }
  saveGame(game);
  renderEquipment();
  renderPanels();
});
$('equip-close').addEventListener('click', () => { $('equip-modal').classList.remove('open'); renderPanels(); });
