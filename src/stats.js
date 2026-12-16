// Estatísticas do jogador (0.9.34): contadores de tudo que acontece no jogo,
// para a tela de Estatísticas. Ficam no save e NÃO são apagadas no Renascer
// (são da conta inteira). Só dados: a tela fica em src/ui/stats-ui.js.

function createStats() {
  return {
    startedAt: Date.now(),  // quando as estatísticas começaram a contar
    playSeconds: 0,         // tempo de jogo (inclui o progresso offline)
    coinsEarned: 0, coinsSpent: 0,
    essenceEarned: 0, essenceSpent: 0,
    bestCoins: 0,           // maior saldo de moedas já alcançado
    maps: 0, bombs: 0, blocks: 0, cages: 0,
    chests: {},             // baús quebrados por tipo (BauTier01...)
    heroesObtained: 0, heroesByRarity: {}, heroesDeleted: 0,
    fusions: 0, heroesFused: 0, evolutions: 0, upgrades: 0,
    elevations: 0, ascensions: 0, rerolls: 0,
    spins: 0, coupons: 0, perks: 0,
    itemsObtained: 0, itemsRecycled: 0, // 1.0.8: já eram contados, mas sumiam ao carregar o save
    // Modo Aventura (1.0.4)
    adventureRuns: 0, advBestPhase: 0, advDeaths: 0, advGiveUps: 0, advKills: 0,
    advEssence: 0, advBosses: 0, advBoxesOpened: 0, advItems: 0, redKeys: 0,
  };
}

// Junta um save (que pode ser antigo, sem algum campo) com os valores padrão.
function restoreStats(data, fallback = {}) {
  const s = createStats();
  if (!data) {
    s.maps = fallback.maps || 0; // saves anteriores à 0.9.34: aproveita o que existe
    return s;
  }
  for (const [k, v] of Object.entries(data)) {
    if (!(k in s)) continue;
    if (typeof s[k] === 'object') s[k] = { ...(v || {}) };
    else if (Number.isFinite(v)) s[k] = v;
  }
  return s;
}
