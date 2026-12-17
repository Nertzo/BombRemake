// Parte da classe Game (src/game.js): Treinador: trocas automáticas entre Depósito, Banco e mapa.
// Os métodos entram em Game.prototype via mixIntoGame (mesma ordem de carregamento do index.html).

// ---------- Equipar automático (1.0.14) ----------
// Valor de um item para o Treinador. Equipamento: soma do bônus de Poder,
// Velocidade e Estamina. Artefato: a raridade primeiro, depois quantos poderes tem.
function trainerItemValue(item) {
  if (item.kind === ItemKind.ARTEFATO) return Rarity.indexOf(item.rarity) * 100 + (item.powers ? item.powers.length : 0);
  const b = itemStatBonus(item);
  return (b.poder || 0) + (b.velocidade || 0) + (b.estamina || 0);
}
// Força do herói SEM os itens (senão quem já tem itens fica sempre na frente).
function trainerHeroRank(h) {
  return ['poder', 'velocidade', 'estamina'].reduce((s, k) => s + heroStat(h, k) - heroEquipStat(h, k), 0);
}
const TRAINER_EQUIP_SECONDS = 3;

class GameTrainerPart {
  // ---------- Treinador (0.9.14) ----------
  buyTrainer() {
    if (this.trainer.owned || !this.wallet.spend(TRAINER_PRICE)) return false;
    this.trainer.owned = true;
    this.trainer.active = true;
    this.trainer.pending = true; // valida o Depósito logo ao contratar
    return true;
  }

  // Pede uma validação no próximo quadro (ex.: filtros mudaram).
  requestTrainerCheck() {
    this.trainer.pending = true;
  }

  // 1) Vaga no mapa + herói descansando (Descanso ou Casa) com a Bateria
  //    100%: vai trabalhar, mesmo que o jogador o tenha mandado descansar.
  // 2) O melhor herói do Depósito (por status) troca de lugar com o pior do
  //    Banco, se for mais forte. Não olha a Energia: não troca um herói
  //    cansado por um descansado.
  runTrainer(dt) {
    const t = this.trainer;
    if (!t.owned || !t.active) return;
    // 1.0.14: equipa os melhores itens nos melhores heróis do Banco (a cada 3 s).
    if (t.autoEquip) {
      t.equipClock = (t.equipClock || 0) - dt;
      if (t.equipClock <= 0) {
        t.equipClock = TRAINER_EQUIP_SECONDS;
        const moved = this.trainerEquipBest();
        if (moved) this.pushEvent(`Treinador: ${moved} item(ns) trocado(s) para os melhores heróis do Banco.`);
      }
    }
    for (const hero of [...this.houseHeroes, ...this.reserveHeroes]) {
      if (this.isMapFull) break;
      if (isBatteryFull(hero)) this.sendToMap(hero);
    }
    // 0.9.91: vaga no Banco: só o Treinador traz heróis do Depósito sozinho —
    // os melhores que passam nos filtros e que o jogador não guardou
    // (Depositar). Olha a cada 2 segundos.
    t.fillClock = (t.fillClock || 0) - dt;
    if (!this.isHeroLimitReached && t.fillClock <= 0) {
      t.fillClock = 2;
      const pool = this.depot.filter((h) => !h.keepInDepot && trainerAccepts(t.filters, h))
        .sort((a, b) => heroPower(b) - heroPower(a));
      for (const hero of pool) {
        if (this.isHeroLimitReached) break;
        if (!this.allocateFromDepot(hero)) break;
        t.swaps++;
        this.pushEvent(`Treinador: ${hero.name} (${hero.rarity}) saiu do Depósito para a vaga no Banco.`);
      }
    }
    if (!t.pending && t.arrivals < t.batch) return;
    t.pending = false;
    t.arrivals = 0;
    t.checks = (t.checks || 0) + 1;
    // Só os heróis do Depósito que passam nos filtros, ordenados uma vez.
    const pool = this.depot.filter((h) => !h.keepInDepot && trainerAccepts(t.filters, h))
      .sort((a, b) => heroPower(b) - heroPower(a));
    for (const best of pool) {
      if (!this.heroes.length) break;
      const worst = this.heroes.reduce((a, h) => (heroPower(h) < heroPower(a) ? h : a));
      if (heroPower(best) <= heroPower(worst)) break;
      if (!this.swapWithDepot(best, worst)) break;
      t.swaps++;
      this.pushEvent(`Treinador: ${best.name} (${best.rarity}) entrou no Banco no lugar de ${worst.name} (${worst.rarity}), que foi para o Depósito.`);
    }
  }
}

GameTrainerPart.prototype.trainerEquipBest = function trainerEquipBest() {
  // Heróis do Banco, do mais forte (sem itens) para o mais fraco.
  const heroes = [...this.heroes].sort((a, b) => trainerHeroRank(b) - trainerHeroRank(a)
    || Rarity.indexOf(b.rarity) - Rarity.indexOf(a.rarity) || a.id - b.id);
  if (!heroes.length) return 0;
  // Só reorganiza quando algo mudou (heróis, itens do Inventário, força).
  const key = heroes.map((h) => `${h.id}:${trainerHeroRank(h)}`).join(',') + '|'
    + this.inventory.slots.map((it) => (it ? it.id : '')).join(',') + '|'
    + heroes.map((h) => [...EQUIP_SLOTS.map((s) => (h.equipment[s] ? h.equipment[s].id : '')), ...h.artifacts.map((a) => (a ? a.id : ''))].join('.')).join(',');
  if (key === this.trainer.equipKey) return 0;
  // Itens disponíveis: Inventário + o que os heróis do Banco já usam.
  // (Itens de heróis no Depósito não são mexidos.)
  const pool = [...this.inventory.slots.filter(Boolean)];
  for (const h of heroes) {
    for (const s of EQUIP_SLOTS) if (h.equipment[s]) pool.push(h.equipment[s]);
    for (const a of h.artifacts) if (a) pool.push(a);
  }
  const best = (list) => list.sort((a, b) => trainerItemValue(b) - trainerItemValue(a) || Rarity.indexOf(b.rarity) - Rarity.indexOf(a.rarity) || a.id - b.id);
  // Alvo: em cada slot de equipamento, o melhor item vai para o melhor herói;
  // os Artefatos vão de 4 em 4, os melhores para os melhores heróis.
  const target = new Map(heroes.map((h) => [h, { equip: {}, arts: [] }]));
  for (const s of EQUIP_SLOTS) {
    const items = best(pool.filter((it) => it.kind === ItemKind.EQUIPAMENTO && it.slot === s));
    heroes.forEach((h, i) => { target.get(h).equip[s] = items[i] || null; });
  }
  const arts = best(pool.filter((it) => it.kind === ItemKind.ARTEFATO));
  heroes.forEach((h, i) => { target.get(h).arts = arts.slice(i * ARTIFACT_SLOT_COUNT, (i + 1) * ARTIFACT_SLOT_COUNT); });

  // Aplica: tira dos lugares atuais e coloca nos novos; o que sobrar volta
  // para o Inventário (cabe: nenhum slot que tinha item fica vazio).
  let moved = 0;
  const placed = new Set();
  const changed = new Map(); // herói -> Bateria máxima antes
  const mark = (h) => { if (!changed.has(h)) changed.set(h, heroMaxEnergy(h)); };
  for (const h of heroes) {
    const tg = target.get(h);
    for (const s of EQUIP_SLOTS) {
      if (h.equipment[s] !== tg.equip[s]) { mark(h); h.equipment[s] = tg.equip[s]; moved++; }
      if (tg.equip[s]) placed.add(tg.equip[s]);
    }
    // Artefatos que o herói já tem e continua tendo ficam no mesmo slot.
    const keep = new Set(tg.arts);
    const incoming = tg.arts.filter((a) => !h.artifacts.includes(a));
    for (let k = 0; k < ARTIFACT_SLOT_COUNT; k++) {
      const cur = h.artifacts[k];
      if (cur && keep.has(cur)) continue;
      const next = incoming.shift() || null;
      if (cur !== next) { mark(h); h.artifacts[k] = next; moved++; }
    }
    for (const a of tg.arts) placed.add(a);
  }
  if (!moved) { this.trainer.equipKey = key; return 0; }
  // Inventário: tira os itens que foram para heróis e guarda os que saíram deles.
  const leftover = pool.filter((it) => !placed.has(it));
  const inInv = new Set(this.inventory.slots.filter(Boolean));
  this.inventory.slots = this.inventory.slots.map((it) => (it && placed.has(it) ? null : it));
  for (const it of leftover) {
    if (inInv.has(it)) continue;
    const i = this.freeInventorySlot();
    if (i === -1) { // não deveria acontecer; por segurança, recicla em Essência
      this.essence.add(itemRecycleEssence(it));
      continue;
    }
    this.inventory.slots[i] = it;
  }
  for (const [h, before] of changed) {
    syncArtifactAbilities(h, this.rng);
    this.afterEquipChange(h, before);
  }
  this.trainer.equipKey = null; // confere de novo no próximo ciclo (a força dos heróis mudou com os itens não, mas a ordem pode mudar)
  return moved;
};

mixIntoGame(GameTrainerPart);
