// Salvamento do progresso no navegador (localStorage).
//
// Guarda: carteira, casa, loja, heróis (atributos, estamina, onde estão),
// heróis presos em jaula, o mapa atual com a vida de cada objeto e o tempo.
// Não guarda: bombas que estavam no chão (somem ao recarregar) e animações.

const SAVE_KEY = 'bomber-idle-save';
const SAVE_VERSION = 1;
const AUTOSAVE_SECONDS = 5;

function serializeGame(game) {
  return {
    version: SAVE_VERSION,
    savedAt: Date.now(),
    time: game.time,
    nextHeroId,
    wallet: game.wallet.cents,
    houseTier: game.house.tier,
    wheelLastSpinDay: game.wheel.lastSpinDay,
    shop: {
      offers: game.shop.offers,
      freeRolls: game.shop.freeRolls,
      paidRolls: game.shop.paidRolls,
      timeToRefresh: game.shop.timeToRefresh,
    },
    cagedHeroes: game.cagedHeroes,
    heroes: game.heroes.map((h) => ({
      id: h.id,
      name: h.name,
      rarity: h.rarity,
      level: h.level,
      stats: h.stats,
      abilities: [...h.abilities],
      stamina: h.stamina,
      location: h.location,
      state: h.state,
      x: h.x,
      y: h.y,
    })),
    map: {
      number: game.mapNumber,
      cells: game.map.cells.map((o) => (o ? { t: o.type, hp: o.hp, mh: o.maxHp } : null)),
    },
  };
}

function restoreGame(data) {
  if (!data || data.version !== SAVE_VERSION) throw new Error('Formato de save desconhecido');

  const game = new Game();
  game.time = data.time || 0;
  game.wallet.cents = data.wallet;
  game.house.tier = data.houseTier;
  game.wheel.lastSpinDay = data.wheelLastSpinDay || null; // saves antigos: giro liberado

  Object.assign(game.shop, {
    offers: data.shop.offers,
    freeRolls: data.shop.freeRolls,
    paidRolls: data.shop.paidRolls,
    timeToRefresh: data.shop.timeToRefresh,
  });
  game.cagedHeroes = data.cagedHeroes || [];

  // Mapa: mesmo layout e mesma vida dos objetos de quando foi salvo
  game.mapNumber = data.map.number;
  game.map.cells = data.map.cells.map((c) => (c ? { type: c.t, hp: c.hp, maxHp: c.mh } : null));
  game.bombs = [];
  game.explosions = [];
  game.popups = [];
  game.resetTimer = null;

  game.heroes = data.heroes.map((d) => {
    // level: saves antigos (antes do upgrade existir) não têm nível -> 1
    const h = createHero({ name: d.name, rarity: d.rarity, stats: d.stats, abilities: d.abilities, level: d.level || 1 });
    Object.assign(h, {
      id: d.id,
      stamina: d.stamina,
      location: d.location,
      state: d.state,
      x: d.x,
      y: d.y,
    });
    return h;
  });
  nextHeroId = data.nextHeroId;
  game.lastSavedAt = data.savedAt || null; // usado para o progresso offline

  // Se algum herói do mapa ficou numa posição inválida, reposiciona
  for (const h of game.mapHeroes) {
    if (!game.map.inBounds(h.x, h.y) || !game.canHeroEnter(h, h.x, h.y)) game.placeHeroRandomly(h);
  }
  return game;
}

function saveGame(game) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(serializeGame(game)));
    return true;
  } catch (err) {
    console.warn('Não foi possível salvar o jogo:', err);
    return false;
  }
}

// Retorna o jogo salvo, ou null se não houver save (ou se ele estiver corrompido).
function loadGame() {
  let raw = null;
  try {
    raw = localStorage.getItem(SAVE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    return restoreGame(JSON.parse(raw));
  } catch (err) {
    console.warn('Save inválido, começando um jogo novo:', err);
    return null;
  }
}

// ---------- Progresso offline ----------
// Ao reabrir, o tempo em que o jogo ficou fechado é simulado de verdade
// (heróis trabalham, descansam, a casa recupera estamina e a loja atualiza).

const OFFLINE_MIN_SECONDS = 10;            // menos que isso não conta
const OFFLINE_MAX_SECONDS = 24 * 60 * 60;  // limite de 24 horas
const OFFLINE_STEP_SECONDS = 0.2;          // passo da simulação
const OFFLINE_CHUNK_MS = 25;               // trabalho por pedaço, para a tela não travar

function offlineSecondsFor(game) {
  if (!game.lastSavedAt) return 0;
  const away = (Date.now() - game.lastSavedAt) / 1000;
  return away >= OFFLINE_MIN_SECONDS ? Math.min(away, OFFLINE_MAX_SECONDS) : 0;
}

// Simula `seconds` de jogo em pedaços. onProgress(0..1) a cada pedaço;
// onDone(resumo) no final. Retorna uma função que cancela.
function simulateOffline(game, seconds, onProgress, onDone) {
  const before = {
    coins: game.wallet.coins,
    maps: game.mapNumber,
    caged: game.cagedHeroes.length,
  };
  let done = 0;
  let cancelled = false;

  function chunk() {
    if (cancelled) return;
    const start = performance.now();
    while (done < seconds && performance.now() - start < OFFLINE_CHUNK_MS) {
      const dt = Math.min(OFFLINE_STEP_SECONDS, seconds - done);
      game.update(dt);
      done += dt;
    }
    onProgress(done / seconds);
    if (done < seconds) {
      setTimeout(chunk, 0);
    } else {
      onDone({
        seconds,
        capped: seconds >= OFFLINE_MAX_SECONDS,
        coins: game.wallet.coins - before.coins,
        mapsCleared: game.mapNumber - before.maps,
        caged: game.cagedHeroes.length - before.caged,
      });
    }
  }
  setTimeout(chunk, 0);
  return () => { cancelled = true; };
}

function deleteSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* nada a apagar */ }
}
