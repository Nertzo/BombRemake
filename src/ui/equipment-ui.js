// Janela de Equipamento do herói (0.9.46): carta no meio, 4 slots de
// Equipamento (Chapéu, Peitoral, Luva, Bota) à esquerda e 4 de Artefato à direita.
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

// Lista dos poderes de um Artefato, com os valores da raridade dele.
function artifactPowersHTML(item) {
  return `<ul class="artifact-powers">${item.powers.map((p) =>
    `<li class="${ARTIFACT_FUTURE_POWERS.includes(p) ? 'future' : ''}">${artifactPowerText(p, item.rarity)}</li>`).join('')}</ul>`;
}

// Soma dos poderes de todos os Artefatos do herói.
function artifactSummaryHTML(hero) {
  const powers = Object.values(ArtifactPower).filter((p) => heroArtifactValue(hero, p) > 0);
  if (!powers.length) return '';
  const fmtV = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
  const extra = (hero.artifactAbilities || []).length
    ? `<div>Habilidades extras: ${hero.artifactAbilities.map((a) => `<span class="ab-item">${abilityIcon(a)}<span>${a}</span></span>`).join(' ')}</div>` : '';
  return `<div class="artifact-summary"><b>Total dos Artefatos:</b> ${powers.map((p) =>
    ARTIFACT_POWER_TEXT[p].replace('{v}', fmtV(heroArtifactValue(hero, p)))).join(' · ')}${extra}</div>`;
}

function renderEquipment() {
  const hero = equipHero();
  if (!hero) { $('equip-modal').classList.remove('open'); return; }
  const totals = ['poder', 'velocidade', 'estamina'].map((k) => {
    const eq = heroEquipStat(hero, k);
    return `<span class="stat-pair">${statIcon(k)} ${fmtN(heroStat(hero, k))}${eq ? ` <span class="equip-plus">(+${fmtN(eq)})</span>` : ''}</span>`;
  }).join('');
  const artifacts = hero.artifacts.map((a, i) => {
    const key = `art${i}`;
    return `<button class="equip-slot artifact${a ? ' filled' : ''}${equipPickSlot === key ? ' active' : ''}" data-equip-slot="${key}">
      <span class="equip-slot-name">Artefato ${i + 1}</span>${a ? `${itemCellHTML(a)}<span class="equip-slot-bonus">${a.powers.length} poder(es)</span>` : '<span class="muted">Vazio</span>'}</button>`;
  }).join('');

  let picker = '';
  if (equipPickSlot && equipPickSlot.startsWith('art')) {
    const slot = Number(equipPickSlot.slice(3));
    const current = hero.artifacts[slot];
    const options = [];
    game.inventory.slots.forEach((it, i) => { if (it && it.kind === ItemKind.ARTEFATO) options.push({ it, i }); });
    options.sort((a, b) => compareItems(a.it, b.it));
    picker = `<div class="equip-picker">
      ${current ? `<div class="artifact-current"><b>Artefato ${slot + 1}:</b> ${artifactPowersHTML(current)}</div>` : ''}
      <div class="equip-picker-head"><b>Artefatos</b> no Inventário (${options.length})
        ${current ? '<button class="secondary" data-equip-act="unequip-art">Tirar Artefato</button>' : ''}</div>
      <div class="equip-options">${options.length
        ? options.map(({ it, i }) => `<button class="equip-option artifact-option" data-equip-act="equip-art" data-inv="${i}">${itemCellHTML(it)}${artifactPowersHTML(it)}</button>`).join('')
        : '<span class="muted">Nenhum Artefato no Inventário.</span>'}</div>
    </div>`;
  } else if (equipPickSlot) {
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
    ${artifactSummaryHTML(hero)}
    ${picker || '<div class="muted equip-hint">Clique num slot para escolher um item do Inventário. Equipamentos só entram no slot do tipo deles; Artefatos, em qualquer slot de Artefato.</div>'}`);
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
  } else if (act.dataset.equipAct === 'equip-art') {
    const item = game.inventory.slots[Number(act.dataset.inv)];
    if (game.equipArtifact(hero, Number(act.dataset.inv), Number(equipPickSlot.slice(3)))) showToast(`${hero.name} equipou ${itemName(item)}.`);
  } else if (act.dataset.equipAct === 'unequip-art') {
    if (!game.unequipArtifact(hero, Number(equipPickSlot.slice(3)))) showToast('Inventário cheio: libere um espaço para tirar o Artefato.');
  } else if (act.dataset.equipAct === 'unequip') {
    if (!game.unequipItem(hero, equipPickSlot)) showToast('Inventário cheio: libere um espaço para tirar o item.');
  }
  saveGame(game);
  renderEquipment();
  renderPanels();
});
$('equip-close').addEventListener('click', () => { $('equip-modal').classList.remove('open'); renderPanels(); });
