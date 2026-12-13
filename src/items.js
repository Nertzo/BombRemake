// Equipamentos e Artefatos (0.9.46).
//
// Itens têm as mesmas raridades dos heróis (Comum a Cósmico). Equipamentos
// vão nos 4 slots de Equipamento do herói, cada um no seu tipo (Chapéu só no
// slot de Chapéu, etc.); Artefatos vão nos 4 slots de Artefato (ainda sem
// itens: chegam numa próxima atualização).
//
// Nomes internos dos tipos: chapeu, camisa, luva, bota (o texto para o
// jogador fica em ITEM_SLOT_LABELS).

const ItemKind = Object.freeze({ EQUIPAMENTO: 'equipamento', ARTEFATO: 'artefato' });

const EquipSlot = Object.freeze({ CHAPEU: 'chapeu', CAMISA: 'camisa', LUVA: 'luva', BOTA: 'bota' });
const EQUIP_SLOTS = Object.freeze([EquipSlot.CHAPEU, EquipSlot.CAMISA, EquipSlot.LUVA, EquipSlot.BOTA]);
const ITEM_SLOT_LABELS = Object.freeze({
  [EquipSlot.CHAPEU]: 'Cabeça', [EquipSlot.CAMISA]: 'Peito', [EquipSlot.LUVA]: 'Mãos', [EquipSlot.BOTA]: 'Pés', // 0.9.68
});
const ARTIFACT_SLOT_COUNT = 4;

// Atributo que cada equipamento aumenta. A Camisa aumenta os três, com valor
// menor; Chapéu (Estamina), Luva (Poder) e Bota (Velocidade) aumentam um só.
const EQUIP_SLOT_STATS = Object.freeze({
  [EquipSlot.CHAPEU]: ['estamina'],
  [EquipSlot.CAMISA]: ['poder', 'velocidade', 'estamina'],
  [EquipSlot.LUVA]: ['poder'],
  [EquipSlot.BOTA]: ['velocidade'],
});

// Valor por raridade, na ordem de Rarity (Comum ... Cósmico). Tabela da 0.9.47.
const EQUIP_MAIN_VALUES = Object.freeze([2, 6, 10, 20, 30, 50, 70, 100, 150, 300]); // Chapéu, Luva, Bota
const EQUIP_SHIRT_VALUES = Object.freeze([1, 3, 6, 10, 20, 30, 40, 80, 125, 250]);  // Camisa (cada atributo)

// Essência ao Reciclar um item (Equipamento ou Artefato), por raridade (0.9.47).
const ITEM_RECYCLE_ESSENCE = Object.freeze([5, 15, 30, 50, 85, 150, 350, 700, 1250, 2000]);

// Inventário: cada Box é uma grade 15x6. Começa com 3; cada Box nova custa 5.000.
const INVENTORY_COLS = 15;
const INVENTORY_ROWS = 6;
const INVENTORY_BOX_SIZE = INVENTORY_COLS * INVENTORY_ROWS;
const INVENTORY_START_BOXES = 3;
const INVENTORY_BOX_PRICE = 5000;

let nextItemId = 1;

// Desenho dos Artefatos (0.9.65): só visual, sem efeito nos poderes.
const ARTIFACT_ART_TYPES = Object.freeze(['colar', 'anel', 'pergaminho', 'livro', 'pocao']); // anel: 0.9.66
const ARTIFACT_ART_LABELS = Object.freeze({ colar: 'Colar', anel: 'Anel', pergaminho: 'Pergaminho', livro: 'Livro', pocao: 'Poção' });

function createItem({ kind = ItemKind.EQUIPAMENTO, slot, rarity = 'Comum', art = null }) {
  if (!Rarity.includes(rarity)) throw new Error(`Raridade desconhecida: ${rarity}`);
  if (kind === ItemKind.EQUIPAMENTO && !EQUIP_SLOTS.includes(slot)) throw new Error(`Tipo de equipamento desconhecido: ${slot}`);
  // look (0.9.68): modelo do desenho (Peito e Poção têm vários). Só visual.
  const item = { id: nextItemId++, kind, slot, rarity, look: Math.floor(Math.random() * 1000) };
  if (kind === ItemKind.ARTEFATO) {
    item.art = ARTIFACT_ART_TYPES.includes(art) ? art : ARTIFACT_ART_TYPES[Math.floor(Math.random() * ARTIFACT_ART_TYPES.length)];
  }
  return item;
}

// Bônus de atributo de um item: { poder, velocidade, estamina }.
function itemStatBonus(item) {
  const out = { poder: 0, velocidade: 0, estamina: 0 };
  if (!item || item.kind !== ItemKind.EQUIPAMENTO) return out;
  const r = Rarity.indexOf(item.rarity);
  const value = item.slot === EquipSlot.CAMISA ? EQUIP_SHIRT_VALUES[r] : EQUIP_MAIN_VALUES[r];
  for (const k of EQUIP_SLOT_STATS[item.slot]) out[k] = value || 0;
  return out;
}

function itemRecycleEssence(item) {
  return ITEM_RECYCLE_ESSENCE[Rarity.indexOf(item.rarity)] || 0;
}

function itemName(item) {
  return item.kind === ItemKind.ARTEFATO ? `${ARTIFACT_ART_LABELS[item.art] || 'Artefato'} ${item.rarity}` : `${ITEM_SLOT_LABELS[item.slot]} · ${item.rarity}`;
}

// Equipamento sorteado (tipo aleatório; raridade pelas chances da Loja se não vier).
function randomEquipment(rng = Math.random, rarity = null) {
  const slot = EQUIP_SLOTS[Math.floor(rng() * EQUIP_SLOTS.length)];
  return createItem({ slot, rarity: rarity || rollRarity(rng) });
}

// Slots vazios de um herói novo.
function emptyEquipment() {
  return { [EquipSlot.CHAPEU]: null, [EquipSlot.CAMISA]: null, [EquipSlot.LUVA]: null, [EquipSlot.BOTA]: null };
}

// Soma dos equipamentos do herói em um atributo (fora do limite de Status).
function heroEquipStat(hero, key) {
  if (!hero.equipment) return 0;
  let sum = 0;
  for (const slot of EQUIP_SLOTS) {
    const item = hero.equipment[slot];
    if (item) sum += itemStatBonus(item)[key] || 0;
  }
  return sum;
}

// Ordem do "Organizar": maior raridade primeiro, depois o tipo e o mais antigo.
function compareItems(a, b) {
  return Rarity.indexOf(b.rarity) - Rarity.indexOf(a.rarity)
    || (a.kind === b.kind ? 0 : a.kind === ItemKind.EQUIPAMENTO ? -1 : 1)
    || EQUIP_SLOTS.indexOf(a.slot) - EQUIP_SLOTS.indexOf(b.slot)
    || a.id - b.id;
}

// Save: só os campos do item (sem referências).
function restoreItem(d) {
  if (!d || !Rarity.includes(d.rarity)) return null;
  const kind = d.kind === ItemKind.ARTEFATO ? ItemKind.ARTEFATO : ItemKind.EQUIPAMENTO;
  if (kind === ItemKind.EQUIPAMENTO && !EQUIP_SLOTS.includes(d.slot)) return null;
  const item = { id: Math.floor(Number(d.id)) || nextItemId++, kind, slot: d.slot, rarity: d.rarity };
  item.look = Number.isFinite(d.look) ? Math.floor(d.look) : (Math.abs(item.id) * 7919) % 1000; // 0.9.68
  if (kind === ItemKind.ARTEFATO) {
    const valid = Object.values(ArtifactPower);
    item.slot = null;
    // Artefatos de antes da 0.9.65 não tinham desenho: escolhe pelo id.
    item.art = ARTIFACT_ART_TYPES.includes(d.art) ? d.art : ARTIFACT_ART_TYPES[Math.abs(item.id) % ARTIFACT_ART_TYPES.length];
    item.powers = Array.isArray(d.powers) ? [...new Set(d.powers.filter((p) => valid.includes(p)))] : [];
  }
  if (item.id >= nextItemId) nextItemId = item.id + 1;
  return item;
}
