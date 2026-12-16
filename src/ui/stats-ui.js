// Tela de Estatísticas (0.9.34): tudo que o jogador já fez na conta, com os
// contadores de game.stats (src/stats.js). Janela do menu, no visual retrô.

function fmtPlayTime(seconds) {
  const s = Math.floor(seconds);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${String(m).padStart(2, '0')}min`;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}min`;
  return `${m}min`;
}

const statsInt = (v) => Math.floor(v).toLocaleString('pt-BR');
const statsMoney = (v) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const statsRow = (label, value) => `<div class="stats-row"><span>${label}</span><b>${value}</b></div>`;
const statsBox = (title, body) => `<div class="stats-box"><h4>${title}</h4>${body}</div>`;
const statsBig = (label, value) => `<div class="stats-big"><span class="stats-label">${label}</span><span class="stats-value">${value}</span></div>`;

const STATS_CHEST_ORDER = [ObjectType.BAU_TIER01, ObjectType.BAU_TIER02, ObjectType.BAU_TIER03, ObjectType.BAU_TIER04, ObjectType.BAU_TIER05];
let statsChestIcons = null;

function bestOwnedHero() {
  let best = null;
  let bestScore = -1;
  for (const h of [...game.heroes, ...game.depot]) {
    const score = heroStat(h, 'poder') + heroStat(h, 'velocidade') + heroStat(h, 'estamina');
    if (score > bestScore || (score === bestScore && Rarity.indexOf(h.rarity) > Rarity.indexOf(best.rarity))) { best = h; bestScore = score; }
  }
  return best;
}

let lastStatsHtml = '';
function renderStatsPage() {
  const st = game.stats;
  if (!statsChestIcons) statsChestIcons = Object.fromEntries(STATS_CHEST_ORDER.map((t) => [t, SPRITES[t].toDataURL()]));
  const hours = st.playSeconds / 3600;
  const chestsTotal = STATS_CHEST_ORDER.reduce((n, t) => n + (st.chests[t] || 0), 0);
  const perHour = hours > 0.01 ? st.coinsEarned / hours : 0;
  const best = bestOwnedHero();
  const since = new Date(st.startedAt).toLocaleDateString('pt-BR');

  const top = `<div class="stats-hero">
    ${statsBig('Moedas ganhas', statsInt(st.coinsEarned))}
    ${statsBig('Tempo de jogo', fmtPlayTime(st.playSeconds))}
    ${statsBig('Mapas concluídos', statsInt(st.maps))}
    ${statsBig('Baús quebrados', statsInt(chestsTotal))}
  </div>`;

  const money = statsBox('Moedas e Essência', `<div class="stats-grid">
    ${statsRow('<span class="coin"></span> Moedas ganhas (conta)', statsMoney(st.coinsEarned))}
    ${statsRow('<span class="coin"></span> Moedas ganhas nesta run', statsMoney(game.coinsSinceRebirth))}
    ${statsRow('<span class="coin"></span> Moedas gastas', statsMoney(st.coinsSpent))}
    ${statsRow('<span class="coin"></span> Saldo atual', statsMoney(game.wallet.coins))}
    ${statsRow('<span class="coin"></span> Maior saldo', statsMoney(st.bestCoins))}
    ${statsRow('<span class="coin"></span> Média por hora', statsMoney(perHour))}
    ${statsRow(`${essenceIcon()} Essências ganhas`, statsMoney(st.essenceEarned))}
    ${statsRow(`${essenceIcon()} Essências gastas`, statsMoney(st.essenceSpent))}
    ${statsRow(`${essenceIcon()} Saldo atual`, statsMoney(game.essence.coins))}
  </div>`);

  const chests = statsBox('Baús quebrados', `<div class="stats-chests">
    ${STATS_CHEST_ORDER.map((t) => `<div class="stats-chest" title="${CHEST_NAMES[t]}"><img src="${statsChestIcons[t]}" alt=""><b>${statsInt(st.chests[t] || 0)}</b></div>`).join('')}
  </div>`);

  const map = statsBox('No mapa', `<div class="stats-grid">
    ${statsRow('Mapas concluídos', statsInt(st.maps))}
    ${statsRow(`${statIcon('bombas')} Bombas colocadas`, statsInt(st.bombs))}
    ${statsRow('Blocos destruídos', statsInt(st.blocks))}
    ${statsRow('Jaulas quebradas', statsInt(st.cages))}
    ${statsRow('Cupons encontrados', statsInt(st.coupons))}
  </div>`);

  const byRarity = Rarity.filter((r) => st.heroesByRarity[r])
    .map((r) => statsRow(`<span class="rarity" style="color:${rarityColor(r)}">${rarityIcon(r)}${r}</span>`, statsInt(st.heroesByRarity[r]))).join('');
  const heroes = statsBox('Heróis', `<div class="stats-grid">
    ${statsRow('Heróis conseguidos', statsInt(st.heroesObtained))}
    ${statsRow('No Banco de Heróis', `${game.heroes.length}/${HERO_LIMIT}`)}
    ${statsRow('No Depósito de Heróis', `${game.depot.length}/${DEPOT_LIMIT}`)}
    ${statsRow('Heróis reciclados', statsInt(st.heroesDeleted))}
    ${byRarity}
  </div>`);

  const bestBox = best ? statsBox('Seu melhor herói', `<div class="stats-best">${heroPortrait(best)}
    <div><div><b>${best.name}</b> <span class="rarity" style="color:${rarityColor(best.rarity)}">${rarityIcon(best.rarity)}${best.rarity}</span> <span class="badge">Nv. ${best.level}</span> ${starsBadge(best)}</div>
    <div class="stats">${statsLine(best)}</div></div></div>`) : '';

  const lab = statsBox('Laboratório e melhorias', `<div class="stats-grid">
    ${statsRow('Fusões (10 heróis → 1)', statsInt(st.evolutions))}
    ${statsRow('Evoluções', statsInt(st.fusions))}
    ${statsRow('Heróis usados na Evolução', statsInt(st.heroesFused))}
    ${statsRow('Upgrades', statsInt(st.upgrades))}
    ${statsRow('Elevações (Estrelas)', statsInt(st.elevations))}
    ${statsRow('Ascensões', statsInt(st.ascensions))}
    ${statsRow('Re-Rolls de Habilidade', statsInt(st.rerolls))}
  </div>`);

  const extra = statsBox('Roleta e Renascer', `<div class="stats-grid">
    ${statsRow('Giros na Roleta', statsInt(st.spins))}
    ${statsRow('Perks de Upgrade ganhos', statsInt(st.perks))}
    ${statsRow('Pontos de Renascer', statsInt(game.rebirths))}
  </div>`);

  // Modo Aventura (1.0.4)
  const adv = game.adventure;
  const advBoxes = adv.boxes.reduce((s, n) => s + n, 0);
  const adventure = statsBox('Modo Aventura', `<div class="stats-grid">
    ${statsRow('Fase atual', advPhaseLabel(adv.phase))}
    ${statsRow('Maior fase concluída', st.advBestPhase ? advPhaseLabel(st.advBestPhase) : '—')}
    ${statsRow('Fases concluídas', statsInt(adv.cleared || 0))}
    ${statsRow('Fases jogadas', statsInt(st.adventureRuns))}
    ${statsRow('Chefões derrotados', statsInt(st.advBosses))}
    ${statsRow('Inimigos derrotados', statsInt(st.advKills))}
    ${statsRow('Mortes', statsInt(st.advDeaths))}
    ${statsRow('Desistências', statsInt(st.advGiveUps))}
    ${statsRow(`${essenceIcon()} Essências na Aventura`, statsMoney(st.advEssence))}
    ${statsRow('Chaves Vermelhas achadas', statsInt(st.redKeys))}
    ${statsRow('Chaves guardadas', `${statsInt(game.redKeys || 0)}/${RED_KEY_CAP}`)}
    ${statsRow('Caixas ganhas', statsInt(advBoxes))}
    ${statsRow('Caixas abertas', statsInt(st.advBoxesOpened))}
    ${statsRow('Itens das caixas', statsInt(st.advItems))}
    ${statsRow('Itens obtidos', statsInt(st.itemsObtained))}
    ${statsRow('Itens reciclados', statsInt(st.itemsRecycled))}
  </div>
  <div class="stats-chests">${adv.boxes.map((n, i) => `<div class="stats-chest" title="Caixa Tier ${i + 1}">${lootBoxImg(i + 1, 'stats-loot')}<b>${statsInt(n)}</b></div>`).join('')}</div>`);

  const html = top + money + chests + map + heroes + bestBox + lab + extra + adventure
    + `<div class="muted stats-note">Contando desde ${since}. As estatísticas são da conta inteira: não zeram no Renascer. Tempo de jogo inclui o progresso enquanto você esteve fora.</div>`;
  if (html !== lastStatsHtml) {
    lastStatsHtml = html;
    $('stats-body').innerHTML = html;
  }
}
