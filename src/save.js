// Salvamento do progresso no navegador: IndexedDB (1.0.9, via saveStore de
// src/ui/boot-loader.js), com uma cópia de reserva no localStorage.
//
// Guarda: carteira, casa, loja, heróis (atributos, bônus de fusão, Energia da Bateria,
// onde estão), Depósito, compra pendente da Loja, heróis presos em jaula,
// missões diárias, mapas concluídos,
// o mapa atual com a vida de cada objeto e o tempo.
// Não guarda: bombas que estavam no chão (somem ao recarregar) e animações.

const SAVE_KEY = 'bomber-idle-save';
const SAVE_VERSION = 2;
// Versão 1: loja com 5 vagas e re-roll, casa com 3 tiers, local "descanso",
// baús com os nomes antigos. Ainda é carregada (convertida na hora).
const SUPPORTED_SAVE_VERSIONS = [1, 2];
const AUTOSAVE_SECONDS = 5;

// Saves antigos: "Herói #12" ganha um dos nomes novos ("Ninja #12"), e os
// nomes trocados na 0.9.5v viram os novos (Princesa -> Gato Gordo, Arqueiro
// -> Doge, Rei -> Cowboy).
function renameSavedHero(d) {
  const name = d.name || '';
  if (/^Herói #\d+$/.test(name)) return `${randomHeroName()} #${d.id}`;
  const m = name.match(/^(.*) (#\d+)$/);
  if (m && HERO_NAME_RENAMES[m[1]]) return `${HERO_NAME_RENAMES[m[1]]} ${m[2]}`;
  return d.name;
}

// 0.9.45: nomes novos das raridades. Saves sem `rarityNames` usam os nomes
// antigos: todo texto (e chave) igual a um nome antigo vira o novo, numa
// passada só (Raro -> Incomum e Super Raro -> Raro não se confundem).
const RARITY_NAMES_VERSION = 2;
const OLD_RARITY_NAMES = Object.freeze({
  Raro: 'Incomum', 'Super Raro': 'Raro', Épico: 'Lendário', Lendário: 'Imortal', 'Super Lendário': 'Arcano',
  Mega: 'Além', 'Super Mega': 'Celestial', Místico: 'Divino', 'Super Místico': 'Cósmico',
});

function renameSavedRarities(value) {
  if (typeof value === 'string') return Object.hasOwn(OLD_RARITY_NAMES, value) ? OLD_RARITY_NAMES[value] : value;
  if (Array.isArray(value)) return value.map(renameSavedRarities);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[renameSavedRarities(k)] = renameSavedRarities(v);
    return out;
  }
  return value;
}

// 1.0.8: o save guarda só o que difere do padrão de um herói novo (zeros,
// itens vazios, flags desligadas...). Com 10.000 heróis no Depósito o save
// passava de 5,8 MB e o navegador (limite de ~5 MB) parava de salvar sem
// avisar. restoreHero já preenche o que falta com os padrões.
const allZero = (o) => !o || Object.values(o).every((v) => !v);
function serializeHero(h) {
  const out = fullHeroData(h);
  if (allZero(out.fusionBonus)) delete out.fusionBonus;
  if (allZero(out.upgradeBonus)) delete out.upgradeBonus;
  for (const k of ['fusionCostExtra', 'fusionCount', 'keepInDepot', 'stars', 'ascensions', 'rerolls', 'autoRest', 'houseFavorite']) if (!out[k]) delete out[k];
  if (!out.equipment || Object.values(out.equipment).every((v) => !v)) delete out.equipment;
  if (!out.artifacts || out.artifacts.every((v) => !v)) delete out.artifacts;
  if (!out.artifactAbilities.length) delete out.artifactAbilities;
  if (out.state === 'trabalhando') delete out.state;
  if (out.location === HeroLocation.DEPOSITO) { delete out.location; delete out.x; delete out.y; }
  return out;
}

function fullHeroData(h) {
  return {
    id: h.id,
    name: h.name,
    rarity: h.rarity,
    level: h.level,
    stats: h.stats,
    fusionBonus: h.fusionBonus,
    upgradeBonus: h.upgradeBonus,
    fusionCostExtra: h.fusionCostExtra || 0,
    fusionCount: h.fusionCount || 0,
    keepInDepot: !!h.keepInDepot,
    stars: h.stars || 0,
    ascensions: h.ascensions || 0,
    rerolls: h.rerolls || 0,
    equipment: h.equipment || null,
    artifacts: h.artifacts || null,
    artifactAbilities: h.artifactAbilities || [],
    abilities: [...h.abilities],
    energy: h.energy,
    location: h.location,
    autoRest: !!h.autoRest,
    houseFavorite: !!h.houseFavorite,
    state: h.state,
    x: h.x,
    y: h.y,
  };
}

const ENERGY_MODEL = 3; // 0.9.19: Energia por Estamina em faixas
let restoringOldEnergyModel = false;

function restoreHero(d) {
  // level: saves antigos (antes do upgrade existir) não têm nível -> 1
  const h = createHero({
    name: renameSavedHero(d),
    rarity: d.rarity, stats: d.stats, abilities: d.abilities, level: d.level || 1, fusionBonus: d.fusionBonus, upgradeBonus: d.upgradeBonus,
  });
  // Saves antes da versão 0.7 guardavam a estamina atual (0 a Estamina): vira
  // Energia na mesma proporção da Bateria (x50).
  let energy = d.energy ?? (d.stamina ?? 0) * 50;
  // 0.9.19: a Bateria mudou de 2 de Energia por Estamina para as faixas
  // (50/5/2). Saves anteriores mantêm a mesma porcentagem da Bateria.
  if (restoringOldEnergyModel) {
    const st = (d.stats?.estamina || 0) * 2 ** Math.max(0, Math.floor(Number(d.ascensions) || 0))
      + (d.fusionBonus?.estamina || 0) + (d.upgradeBonus?.estamina || 0);
    if (st > 0) energy = (energy / (st * 2)) * staminaToEnergy(st);
  }
  // 0.8v: Quantidade de Bombas e Range da Bomba vêm da raridade (createHero).
  Object.assign(h, { id: d.id, energy, location: d.location || HeroLocation.DEPOSITO, state: d.state || 'trabalhando', autoRest: !!d.autoRest, houseFavorite: !!d.houseFavorite, x: d.x ?? 0, y: d.y ?? 0, fusionCostExtra: Math.max(0, Number(d.fusionCostExtra) || 0), fusionCount: Math.max(0, Math.floor(Number(d.fusionCount) || 0)), keepInDepot: !!d.keepInDepot,
    stars: Math.max(0, Math.min(HERO_MAX_STARS, Math.floor(Number(d.stars) || 0))),
    ascensions: Math.max(0, Math.floor(Number(d.ascensions) || 0)),
    rerolls: Math.max(0, Math.floor(Number(d.rerolls) || 0)) });
  // Equipamentos (0.9.46): cada item só no slot do tipo dele.
  if (d.equipment) {
    for (const slot of EQUIP_SLOTS) {
      const item = restoreItem(d.equipment[slot]);
      if (item && item.kind === ItemKind.EQUIPAMENTO && item.slot === slot) h.equipment[slot] = item;
    }
  }
  if (Array.isArray(d.artifacts)) {
    d.artifacts.slice(0, ARTIFACT_SLOT_COUNT).forEach((a, i) => {
      const item = restoreItem(a);
      if (item && item.kind === ItemKind.ARTEFATO) h.artifacts[i] = item;
    });
  }
  // Habilidades extras dos slots de Artefato (já estão em d.abilities).
  h.artifactAbilities = (Array.isArray(d.artifactAbilities) ? d.artifactAbilities : []).filter((a) => h.abilities.has(a));
  syncArtifactAbilities(h);
  // Bateria pela Ascensão (a Estamina base dobra) e pela troca para 2 de Energia por Estamina.
  h.energy = Math.min(h.energy, heroMaxEnergy(h));
  // 0.9.8v: atributos acima do limite da raridade são cortados para o limite.
  clampHeroStats(h);
  return h;
}

function serializeGame(game) {
  return {
    version: SAVE_VERSION,
    rarityNames: RARITY_NAMES_VERSION,
    energyModel: ENERGY_MODEL,
    savedAt: Date.now(),
    time: game.time,
    nextHeroId,
    // Inventário (0.9.46): Box compradas e a grade com os itens (null = vazio).
    inventory: { boxes: game.inventory.boxes, slots: game.inventory.slots },
    nextItemId,
    wallet: game.wallet.cents,
    essence: game.essence.cents,
    rebirths: game.rebirths,
    coinsSinceRebirth: game.coinsSinceRebirth,
    houseTier: game.house.tier,
    houseUpgrade: game.house.upgradeLevel,
    wheelLastSpinDay: game.wheel.lastSpinDay,
    wheelExtraSpins: game.wheel.extraSpins,
    shopQuantity: game.shop.quantity,
    coupons: game.shop.coupons,
    selectedCoupon: game.shop.selectedCoupon,
    shopPity: game.shop.pity,         // 1.0.5
    mapsCompleted: game.mapsCompleted,
    stats: game.stats,
    // Missões semanais (0.9.9a)
    missions: {
      week: game.missions.week,
      counters: game.missions.counters,
      stages: game.missions.stages,
    },
    upgradePerks: game.upgradePerks,
    upgradeQuantity: game.upgradeQuantity,
    trainer: { owned: game.trainer.owned, active: game.trainer.active, swaps: game.trainer.swaps, arrivals: game.trainer.arrivals, batch: game.trainer.batch, filters: game.trainer.filters, autoEquip: game.trainer.autoEquip !== false },
    cagedHeroes: game.cagedHeroes,
    redKeys: game.redKeys || 0,       // 0.9.92
    adventure: game.adventure,        // 0.9.92
    rateLog: (game.rateLog || []).map(packIncomeMinute), // ritmo recente (0.9.85)
    heroes: game.heroes.map(serializeHero),
    depot: game.depot.map(serializeHero),
    pendingPurchase: game.pendingPurchase,
    map: {
      number: game.mapNumber,
      bonuses: game.mapBonuses,
      theme: game.map.theme,
      cells: game.map.cells.map((o) => (o ? { t: o.type, hp: o.hp, mh: o.maxHp } : null)),
    },
  };
}

function restoreGame(data) {
  if (!data || !SUPPORTED_SAVE_VERSIONS.includes(data.version)) throw new Error('Formato de save desconhecido');
  if ((data.rarityNames || 1) < RARITY_NAMES_VERSION) data = renameSavedRarities(data);

  const game = new Game();
  restoringOldEnergyModel = (data.energyModel || 0) < ENERGY_MODEL;
  game.time = data.time || 0;
  game.wallet.cents = data.wallet;
  game.essence.cents = Number.isFinite(data.essence) ? data.essence : 0;
  game.rebirths = Math.max(0, Math.floor(Number(data.rebirths) || 0)); // Renascer (0.9.11)
  // 0.9.38: saves antigos começam com o saldo atual (nunca menos que ele).
  game.coinsSinceRebirth = Math.max(Number(data.coinsSinceRebirth) || 0, game.wallet.coins);
  if (data.trainer) {
    const d = data.trainer;
    const f = d.filters || {};
    Object.assign(game.trainer, {
      owned: !!d.owned, active: d.active !== false, swaps: Math.max(0, Number(d.swaps) || 0),
      arrivals: Math.max(0, Number(d.arrivals) || 0),
      batch: TRAINER_BATCH_OPTIONS.includes(d.batch) ? d.batch : TRAINER_DEFAULT_BATCH,
      autoEquip: d.autoEquip !== false, // 1.0.14: equipar os melhores itens (ligado por padrão)
      // Saves antigos (sem filtros): tudo marcado.
      filters: {
        rarities: Array.isArray(f.rarities) ? f.rarities.filter((r) => Rarity.includes(r)) : [...Rarity],
        abilities: Array.isArray(f.abilities) ? f.abilities.filter((a) => Object.values(Ability).includes(a)) : Object.values(Ability),
      },
      pending: !!d.owned, // valida uma vez ao abrir o jogo
    });
  }
  game.applyRebirthGlobals();
  game.house.tier = Math.max(0, Math.min(HOUSE_TIERS.length, data.houseTier || 0));
  game.house.upgradeLevel = Math.max(0, Math.min(HOUSE_UPGRADE_MAX, Math.floor(data.houseUpgrade || 0)));
  game.wheel.lastSpinDay = data.wheelLastSpinDay || null; // saves antigos: giro liberado
  game.wheel.extraSpins = data.wheelExtraSpins || 0;

  if (SHOP_QUANTITIES.includes(data.shopQuantity)) game.shop.quantity = data.shopQuantity;
  for (const c of COUPONS) game.shop.coupons[c.discount] = Math.max(0, (data.coupons && data.coupons[c.discount]) || 0);
  game.shop.selectCoupon(data.selectedCoupon || 0);
  game.shop.pity = Math.max(0, Math.min(SHOP_PITY_ROLLS, Math.floor(Number(data.shopPity) || 0)));
  game.mapsCompleted = data.mapsCompleted || 0;
  game.stats = restoreStats(data.stats, { maps: game.mapsCompleted }); // 0.9.34
  // 1.0.7: saves de antes das Estatísticas (0.9.34) começaram a contar do zero,
  // com moedas já ganhas fora da conta. O total da conta nunca é menor que o
  // desta run nem que o maior saldo que você já teve.
  game.stats.coinsEarned = Math.max(game.stats.coinsEarned, game.coinsSinceRebirth, game.stats.bestCoins);
  game.redKeys = Math.max(0, Math.floor(Number(data.redKeys) || 0));
  if (data.adventure && Number(data.adventure.phase) >= 1) {
    game.adventure = { phase: Math.floor(data.adventure.phase), cleared: Math.max(0, Math.floor(Number(data.adventure.cleared) || 0)),
      boxes: Array.isArray(data.adventure.boxes) && data.adventure.boxes.length === 5 ? data.adventure.boxes.map((v) => Math.max(0, Number(v) || 0)) : [0, 0, 0, 0, 0],
      // 1.0.0: caixas guardadas no Inventário, ainda fechadas
      unopened: Array.isArray(data.adventure.unopened) && data.adventure.unopened.length === 5 ? data.adventure.unopened.map((v) => Math.max(0, Math.floor(Number(v) || 0))) : [0, 0, 0, 0, 0],
      // 1.0.3: jornada em andamento e herói morto descansando 24 h
      journey: data.adventure.journey && Number.isFinite(data.adventure.journey.heroId)
        ? { heroId: data.adventure.journey.heroId, hp: Math.max(1, Number(data.adventure.journey.hp) || 1), shield: Math.max(0, Number(data.adventure.journey.shield) || 0) } : null,
      inRun: data.adventure.inRun && Number.isFinite(data.adventure.inRun.heroId) ? { phase: Number(data.adventure.inRun.phase) || 1, heroId: data.adventure.inRun.heroId } : null,
      cooldowns: Object.fromEntries(Object.entries(data.adventure.cooldowns || {}).filter(([, t]) => Number(t) > Date.now()).map(([k, t]) => [k, Number(t)])) };
  }
  game.rateLog = Array.isArray(data.rateLog) ? data.rateLog.map(unpackIncomeMinute).filter(Boolean).slice(-RATE_LOG_MINUTES) : [];
  // Saves antigos tinham Missões Diárias: a semana começa do zero.
  if (data.missions && data.missions.week) {
    game.missions.week = data.missions.week;
    game.missions.counters = data.missions.counters || {};
    game.missions.stages = data.missions.stages || {};
  }
  game.missions.refresh();
  game.upgradePerks = Math.max(0, Math.floor(data.upgradePerks || 0));
  if (UPGRADE_QUANTITIES.includes(data.upgradeQuantity)) game.upgradeQuantity = data.upgradeQuantity;
  game.cagedHeroes = data.cagedHeroes || [];

  // Mapa: mesmo layout e mesma vida dos objetos de quando foi salvo
  game.mapNumber = data.map.number;
  game.mapBonuses = data.map.bonuses || {};
  // Save antigo (sem tema ou com o tema Padrão, que saiu na 0.9.60): sorteia um tema.
  game.map.theme = MAP_THEME_LIST.includes(data.map.theme) ? data.map.theme : randomMapTheme();
  game.map.cells = data.map.cells.map((c) => {
    if (!c) return null;
    const type = LEGACY_OBJECT_TYPES[c.t] || c.t;
    // 0.8.4v: Objeto_Destrutivo tem vida 1 (saves antigos tinham 10/30/100).
    if (type === ObjectType.DESTRUTIVO) return { type, hp: c.hp || 1, maxHp: c.mh || 1 };
    return { type, hp: c.hp, maxHp: c.mh };
  });
  // 1.0.8: mapa já concluído (salvo durante a espera do próximo mapa) ou save
  // antigo sem baús/jaulas: gera um mapa novo depois de carregar os heróis.
  // Antes, um bloco virava um baú grátis e o mapa concluído era jogado de novo.
  const mapDone = !game.map.hasPriorityLeft();
  game.bombs = [];
  game.explosions = [];
  game.popups = [];
  game.resetTimer = null;

  game.heroes = data.heroes.map((d) => {
    const h = restoreHero(d);
    // O local "descanso" não existe mais: esses heróis voltam para o mapa.
    if (h.location !== HeroLocation.CASA && h.location !== HeroLocation.RESERVA) h.location = HeroLocation.MAPA;
    return h;
  });
  // Máximo de 10 heróis ativos no mapa (saves antigos tinham até 15): o resto vai para a Reserva.
  for (const h of game.mapHeroes.slice(MAP_ACTIVE_LIMIT)) h.location = HeroLocation.RESERVA;
  // 0.8.1v: herói sem Energia não fica mais no mapa; vai para o Descanso.
  for (const h of game.mapHeroes) {
    if (h.state === 'descansando' || !hasEnergyForBomb(h)) Object.assign(h, { location: HeroLocation.RESERVA, state: 'trabalhando', autoRest: true });
  }
  // 0.9.8a: cada casa tem limite de heróis; o excesso vai para o Descanso.
  game.fitHouseCapacity();
  game.fitHouseFavorites();
  game.depot = (data.depot || []).map((d) => Object.assign(restoreHero(d), { location: HeroLocation.DEPOSITO }));
  game.pendingPurchase = data.pendingPurchase || null;
  // Heróis ainda não criados (jaulas, compra pendente): nomes trocados na 0.9.5v.
  for (const d of [...game.cagedHeroes, ...(game.pendingPurchase || [])]) {
    if (d && HERO_NAME_RENAMES[d.heroName]) d.heroName = HERO_NAME_RENAMES[d.heroName];
  }
  nextHeroId = data.nextHeroId;
  if (data.inventory) {
    const boxes = Math.max(INVENTORY_START_BOXES, Math.floor(Number(data.inventory.boxes) || 0));
    game.inventory = createInventory(boxes);
    (data.inventory.slots || []).slice(0, boxes * INVENTORY_BOX_SIZE).forEach((d, i) => { game.inventory.slots[i] = restoreItem(d); });
  }
  nextItemId = Math.max(nextItemId, Math.floor(Number(data.nextItemId) || 1));
  game.lastSavedAt = data.savedAt || null; // usado para o progresso offline

  if (mapDone) game.newMap();
  // Se algum herói do mapa ficou numa posição inválida, reposiciona. 1.0.8:
  // quem tem Atravessar Bloco pode estar dentro de um bloco (antes era teleportado).
  for (const h of game.mapHeroes) {
    if (!game.map.inBounds(h.x, h.y) || !game.canHeroEnter(h, h.x, h.y)) game.placeHeroRandomly(h);
  }
  game.resolveInterruptedAdventure(); // 1.0.4: fase da Aventura aberta quando o jogo fechou
  return game;
}

// Cópia de reserva no localStorage só até este tamanho (o limite do
// navegador é ~5 MB e é dividido com outros dados do site). Acima disso o
// save fica só no IndexedDB.
const LOCAL_SAVE_MAX_CHARS = 1500000;
const hasSaveStore = () => typeof saveStore !== 'undefined' && saveStore.available;
let pendingSaveWrite = Promise.resolve();
let onSaveError = null; // a interface avisa o jogador (src/ui/session.js)

// Grava o texto do save. Retorna true se pelo menos um lugar aceitou na hora
// (o IndexedDB termina depois; falha nele chama onSaveError).
function writeSaveText(text) {
  let ok = false;
  if (hasSaveStore()) {
    ok = true;
    pendingSaveWrite = saveStore.put('save', text).then(() => { saveStore.lastError = null; }, (err) => {
      saveStore.lastError = err;
      console.warn('Não foi possível salvar no IndexedDB:', err);
      if (onSaveError) onSaveError(err);
    });
  }
  if (text.length <= LOCAL_SAVE_MAX_CHARS || !hasSaveStore()) {
    try {
      localStorage.setItem(SAVE_KEY, text);
      ok = true;
    } catch (err) {
      console.warn('Não foi possível salvar no localStorage:', err);
    }
  } else {
    try { localStorage.removeItem(SAVE_KEY); } catch { /* nada */ }
  }
  return ok;
}

function saveGame(game) {
  return writeSaveText(JSON.stringify(serializeGame(game)));
}

// Espera a gravação no IndexedDB terminar (antes de recarregar a página).
function flushSave() {
  return pendingSaveWrite.catch(() => {});
}

// Hora do save, lida do começo do texto (sem precisar ler tudo).
function savedAtOf(text) {
  const m = /"savedAt":(\d+)/.exec(text.slice(0, 400));
  return m ? Number(m[1]) : 0;
}

// Retorna o jogo salvo, ou null se não houver save (ou se ele estiver corrompido).
// Com save nos dois lugares, vale o mais novo; se ele estiver corrompido, tenta o outro.
function loadGame() {
  let local = null;
  try { local = localStorage.getItem(SAVE_KEY); } catch { /* sem localStorage */ }
  const idb = typeof saveStore !== 'undefined' ? saveStore.preloaded : null;
  const options = [idb, local].filter(Boolean).sort((a, b) => savedAtOf(b) - savedAtOf(a));
  for (const raw of options) {
    try {
      return restoreGame(JSON.parse(raw));
    } catch (err) {
      console.warn('Save inválido:', err);
    }
  }
  return null;
}

// ---------- Progresso offline ----------
// Ao reabrir, o tempo em que o jogo ficou fechado é simulado de verdade
// (heróis trabalham, recarregam a Bateria e concluem mapas).

const OFFLINE_MIN_SECONDS = 10;            // menos que isso não conta
const OFFLINE_MAX_SECONDS = 24 * 60 * 60;  // limite base de 24 horas
// 0.9.86: cada ponto de Renascer soma +2 horas ao limite (24 → 26 → 28 ...).
function offlineMaxSeconds(game) {
  return OFFLINE_MAX_SECONDS + rebirthBonuses(game.rebirths || 0).offlineHours * 3600;
}
const OFFLINE_STEP_SECONDS = 0.2;          // passo da simulação
const OFFLINE_CHUNK_MS = 25;               // trabalho por pedaço, para a tela não travar

function offlineSecondsFor(game) {
  if (!game.lastSavedAt) return 0;
  const away = (Date.now() - game.lastSavedAt) / 1000;
  return away >= OFFLINE_MIN_SECONDS ? Math.min(away, offlineMaxSeconds(game)) : 0;
}

// Simula `seconds` de jogo em pedaços. onProgress(0..1) a cada pedaço;
// onDone(resumo) no final. Retorna uma função que cancela.
// 0.9.85: o tempo fora é entregue na hora pelo ritmo recente do jogador
// (src/game/offline.js). Só quando ainda não há ritmo registrado (menos de
// 10 minutos de jogo) o jogo simula um pedaço de verdade antes — no máximo
// 10 minutos — para medir o ritmo, e entrega o resto na hora.
const OFFLINE_SAMPLE_SECONDS = 10 * 60;
function simulateOffline(game, seconds, onProgress, onDone) {
  const simSeconds = game.rateLogMinutes >= RATE_MIN_MINUTES ? 0 : Math.min(seconds, OFFLINE_SAMPLE_SECONDS);
  const before = {
    coins: game.wallet.coins,
    essence: game.essence.coins,
    maps: game.mapsCompleted,
    caged: game.cagedHeroes.length,
    heroIds: new Set([...game.heroes, ...game.depot].map((h) => h.id)),
    spins: game.wheel.extraSpins,
    perks: game.upgradePerks,
    coupons: { ...game.shop.coupons },
    chests: { ...game.chestBreaks },
  };
  let done = 0;
  let cancelled = false;

  function chunk() {
    if (cancelled) return;
    const start = performance.now();
    while (done < simSeconds && performance.now() - start < OFFLINE_CHUNK_MS) {
      const dt = Math.min(OFFLINE_STEP_SECONDS, simSeconds - done);
      try {
        game.update(dt);
      } catch (err) {
        // Um erro não pode deixar o jogo preso na tela de cálculo: encerra aqui.
        console.error('Erro no progresso offline:', err);
        done = simSeconds;
        break;
      }
      done += dt;
    }
    onProgress(simSeconds ? done / simSeconds : 1);
    if (done < simSeconds) {
      setTimeout(chunk, 0);
    } else {
      let estimated = 0;
      try {
        estimated = game.applyOfflineEstimate(seconds - done);
      } catch (err) {
        console.error('Erro no progresso offline:', err);
      }
      onDone({
        seconds: done + estimated,
        estimated,
        capped: seconds >= offlineMaxSeconds(game),
        coins: game.wallet.coins - before.coins,
        essence: game.essence.coins - before.essence,
        mapsCleared: game.mapsCompleted - before.maps,
        caged: game.cagedHeroes.length - before.caged,
        // Resumo ao voltar (0.9.33)
        heroes: [...game.heroes, ...game.depot].filter((h) => !before.heroIds.has(h.id)),
        spins: Math.max(0, game.wheel.extraSpins - before.spins),
        perks: Math.max(0, game.upgradePerks - before.perks),
        coupons: Object.fromEntries(Object.entries(game.shop.coupons).map(([k, v]) => [k, Math.max(0, v - (before.coupons[k] || 0))]).filter(([, v]) => v > 0)),
        chests: Object.fromEntries(Object.entries(game.chestBreaks).map(([k, v]) => [k, v - (before.chests[k] || 0)]).filter(([, v]) => v > 0)),
      });
    }
  }
  setTimeout(chunk, 0);
  return () => { cancelled = true; };
}

// Apaga o save dos dois lugares. Retorna uma promessa (espere antes de recarregar).
function deleteSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* nada a apagar */ }
  if (typeof saveStore !== 'undefined') saveStore.preloaded = null;
  return hasSaveStore() ? saveStore.del('save').catch(() => {}) : Promise.resolve();
}
