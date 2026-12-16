// Parte da partida: Inventário e Equipamentos (0.9.46).
//
// game.inventory = { boxes, slots } — slots é a grade de todas as Box juntas
// (Box 1 = posições 0..89, Box 2 = 90..179...). Cada posição tem um item ou null.

function createInventory(boxes = INVENTORY_START_BOXES) {
  return { boxes, slots: new Array(boxes * INVENTORY_BOX_SIZE).fill(null) };
}

class GameEquipmentPart {
  get inventoryCapacity() {
    return this.inventory.boxes * INVENTORY_BOX_SIZE;
  }

  get inventoryCount() {
    return this.inventory.slots.reduce((n, it) => n + (it ? 1 : 0), 0);
  }

  // Primeira posição vazia (ou -1).
  freeInventorySlot() {
    return this.inventory.slots.indexOf(null);
  }

  // Guarda um item na primeira posição vazia. false = Inventário cheio.
  addItem(item) {
    const i = this.freeInventorySlot();
    if (i === -1) return false;
    this.inventory.slots[i] = item;
    this.stats.itemsObtained = (this.stats.itemsObtained || 0) + 1;
    return true;
  }

  // Compra mais uma Box (grade 15x6).
  buyInventoryBox() {
    if (!this.wallet.spend(INVENTORY_BOX_PRICE)) return false;
    this.inventory.boxes++;
    for (let i = 0; i < INVENTORY_BOX_SIZE; i++) this.inventory.slots.push(null);
    return true;
  }

  // Organizar: junta os itens no começo, da maior raridade para a menor.
  sortInventory() {
    const items = this.inventory.slots.filter(Boolean).sort(compareItems);
    this.inventory.slots = this.inventory.slots.map((_, i) => items[i] || null);
  }

  // Reciclar: desfaz os itens das posições escolhidas em Essência.
  recycleItems(indices) {
    let essence = 0;
    let count = 0;
    for (const i of new Set(indices)) {
      const item = this.inventory.slots[i];
      if (!item) continue;
      essence += itemRecycleEssence(item);
      this.inventory.slots[i] = null;
      count++;
    }
    if (essence) this.essence.add(essence);
    this.stats.itemsRecycled = (this.stats.itemsRecycled || 0) + count;
    return { count, essence };
  }

  // Equipa o item da posição `index` do Inventário no slot do tipo dele. Se o
  // slot já tinha um item, os dois trocam de lugar.
  equipItem(hero, index) {
    const item = this.inventory.slots[index];
    if (!item || item.kind !== ItemKind.EQUIPAMENTO || !this.ownsHero(hero)) return false;
    const before = heroMaxEnergy(hero);
    const prev = hero.equipment[item.slot] || null;
    hero.equipment[item.slot] = item;
    this.inventory.slots[index] = prev;
    this.afterEquipChange(hero, before);
    return true;
  }

  // Tira o equipamento do slot e guarda no Inventário (precisa de espaço).
  unequipItem(hero, slot) {
    const item = hero.equipment && hero.equipment[slot];
    if (!item) return false;
    const i = this.freeInventorySlot();
    if (i === -1) return false;
    const before = heroMaxEnergy(hero);
    hero.equipment[slot] = null;
    this.inventory.slots[i] = item;
    this.afterEquipChange(hero, before);
    return true;
  }

  // Artefato (0.9.48): vai em qualquer um dos 4 slots de Artefato. Se o slot
  // já tinha um, os dois trocam de lugar.
  equipArtifact(hero, index, slot) {
    const item = this.inventory.slots[index];
    if (!item || item.kind !== ItemKind.ARTEFATO || !this.ownsHero(hero)) return false;
    if (!Number.isInteger(slot) || slot < 0 || slot >= ARTIFACT_SLOT_COUNT) return false;
    const before = heroMaxEnergy(hero);
    this.inventory.slots[index] = hero.artifacts[slot] || null;
    hero.artifacts[slot] = item;
    syncArtifactAbilities(hero, this.rng);
    this.afterEquipChange(hero, before);
    return true;
  }

  unequipArtifact(hero, slot) {
    const item = hero.artifacts && hero.artifacts[slot];
    if (!item) return false;
    const i = this.freeInventorySlot();
    if (i === -1) return false;
    const before = heroMaxEnergy(hero);
    hero.artifacts[slot] = null;
    this.inventory.slots[i] = item;
    syncArtifactAbilities(hero, this.rng);
    this.afterEquipChange(hero, before);
    return true;
  }

  // A Bateria acompanha a Estamina dos equipamentos: quando sobe, a Energia
  // atual sobe junto; quando desce, a Energia é cortada para caber.
  afterEquipChange(hero, maxBefore) {
    const after = heroMaxEnergy(hero);
    if (after > maxBefore) hero.energy += after - maxBefore;
    hero.energy = Math.max(0, Math.min(hero.energy, after));
    this.unstickHero(hero); // perdeu Atravessar Bloco de um Artefato dentro de um bloco
  }

  // Herói que sai do jogo (Fusão, Evolução, exclusão): os itens dele voltam
  // para o Inventário. Sem espaço, o item é reciclado em Essência.
  returnHeroItems(hero) {
    const out = { returned: 0, recycled: 0, essence: 0 };
    const items = [...EQUIP_SLOTS.map((s) => hero.equipment && hero.equipment[s]), ...(hero.artifacts || [])].filter(Boolean);
    for (const item of items) {
      const i = this.freeInventorySlot();
      if (i !== -1) {
        this.inventory.slots[i] = item;
        out.returned++;
      } else {
        out.essence += itemRecycleEssence(item);
        out.recycled++;
      }
    }
    if (out.essence) this.essence.add(out.essence);
    if (hero.equipment) hero.equipment = emptyEquipment();
    if (hero.artifacts) hero.artifacts = new Array(ARTIFACT_SLOT_COUNT).fill(null);
    if (hero.abilities) stripArtifactAbilities(hero);
    if (out.returned || out.recycled) {
      const parts = [];
      if (out.returned) parts.push(`${out.returned} item(ns) voltaram para o Inventário`);
      if (out.recycled) parts.push(`${out.recycled} reciclado(s) por falta de espaço (+${out.essence} Essências)`);
      this.events.push({ text: `Equipamentos de ${hero.name}: ${parts.join('; ')}.`, time: this.time });
    }
    return out;
  }
}

mixIntoGame(GameEquipmentPart);
