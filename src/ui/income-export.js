// Exportar para IA (1.0.7): na aba Rendimento, gera um arquivo .md com tudo
// que outra IA precisa para analisar o time e simular "em quantos dias ele
// chega a X moedas": estado da conta, todos os heróis do Banco (atributos,
// habilidades, itens), a estimativa do Rendimento, as constantes do jogo e o
// Glossário inteiro em texto (as regras com os números atuais).
// Usa `game`, `$`, `buildGlossary`, `incomeCache`, `incomeKey`, `bestTeam`.

const n2 = (v) => Math.round(v * 100) / 100;

// HTML do Glossário -> texto simples (tabelas viram linhas com " | ").
function htmlToPlainText(html) {
  const root = document.createElement('div');
  root.innerHTML = html;
  for (const img of root.querySelectorAll('img, canvas')) img.replaceWith(img.alt ? `${img.alt} ` : '');
  for (const table of root.querySelectorAll('table')) {
    const lines = [...table.querySelectorAll('tr')].map((tr) => [...tr.children].map((c) => c.textContent.trim().replace(/\s+/g, ' ')).join(' | '));
    const pre = document.createElement('pre');
    pre.textContent = `\n${lines.join('\n')}\n`;
    table.replaceWith(pre);
  }
  const out = [];
  const walk = (node) => {
    if (node.nodeType === 3) { out.push(node.textContent.replace(/\s+/g, ' ')); return; }
    if (node.nodeType !== 1) return;
    const tag = node.tagName;
    if (tag === 'PRE') { out.push(node.textContent); return; }
    if (tag === 'SUMMARY') { out.push(`\n\n## ${node.textContent.trim()}\n`); return; }
    if (tag === 'LI') out.push('\n- ');
    if (['P', 'DIV', 'UL', 'H3', 'H4', 'BR'].includes(tag)) out.push('\n');
    for (const c of node.childNodes) walk(c);
    if (['P', 'DIV', 'UL'].includes(tag)) out.push('\n');
  };
  walk(root);
  return out.join('').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function exportHeroData(h, onMap) {
  const stat = (k) => ({ base: heroBaseStat(h, k), evolucao: (h.fusionBonus && h.fusionBonus[k]) || 0, upgrade: (h.upgradeBonus && h.upgradeBonus[k]) || 0, equipamento: heroEquipStat(h, k), total: heroStat(h, k) });
  return {
    id: h.id, nome: h.name, raridade: h.rarity, nivel: h.level, nivelMaximo: heroMaxLevel(h), estrelas: h.stars || 0, ascensoes: h.ascensions || 0,
    local: h.location, noTimeDoRendimento: onMap,
    poder: stat('poder'), velocidade: stat('velocidade'), estamina: stat('estamina'),
    limiteDeStatus: heroStatLimit(h),
    bombas: heroBombCount(h), range: heroBombRange(h),
    celulasPorSegundo: n2(tilesPerSecond(heroStat(h, 'velocidade'))),
    bateriaMaxima: n2(heroMaxEnergy(h)), bateriaAtual: n2(h.energy || 0), energiaPorBomba: n2(heroBombCost(h)),
    multiplicadorDeRecarga: heroRegenMultiplier(h),
    habilidades: [...h.abilities],
    equipamentos: Object.entries(h.equipment || {}).filter(([, it]) => it).map(([slot, it]) => ({ slot, raridade: it.rarity, bonus: itemStatBonus(it) })),
    artefatos: (h.artifacts || []).filter(Boolean).map((a) => ({ raridade: a.rarity, poderes: a.powers.map((p) => artifactPowerText(p, a.rarity)) })),
  };
}

function buildAiExport() {
  const team = bestTeam();
  const teamIds = new Set(team.map((h) => h.id));
  const income = incomeCache['t' + incomeKey(team)] || null;
  const goal = game.rebirthGoal;
  const pts = rebirthPoints(game.coinsSinceRebirth, game.rebirths);
  const conta = {
    versaoDoJogo: GAME_VERSION,
    exportadoEm: new Date().toISOString(),
    moedas: n2(game.wallet.coins), essencia: n2(game.essence.coins),
    moedasGanhasNestaRun: n2(game.coinsSinceRebirth),
    metaDoRenascer: goal, pontosDeRenascer: game.rebirths, pontosQueEstaRunVale: pts.points, progressoAteProximoPonto: n2(pts.nextRatio),
    debuffAtualDoRenascer: game.incomeDebuff, bonusDoRenascer: game.rebirthBonus,
    mapasConcluidos: game.mapsCompleted, multiplicadorDeVidaDosObjetosAgora: n2(mapHpMultiplier(game.mapsCompleted)),
    casa: game.house.owned ? { tier: game.house.tier, nome: game.house.current.name, capacidade: game.house.capacity, recargaPorMinuto: game.house.rechargePct, upgrade: game.house.upgradeLevel } : null,
    heroisNoBanco: game.heroes.length, heroisNoDeposito: game.depot.length,
    perksDeUpgrade: game.upgradePerks, chavesVermelhas: game.redKeys || 0,
    estatisticas: { moedasGanhasNaConta: n2(game.stats.coinsEarned), maiorSaldo: n2(game.stats.bestCoins), tempoDeJogoHoras: n2(game.stats.playSeconds / 3600), mapas: game.stats.maps },
  };
  const constantes = {
    mapa: { colunas: MAP_COLS, linhas: MAP_ROWS, chanceDeCelulaPreenchida: FILL_CHANCE, sorteioDoObjeto: SPAWN_TABLE.map((e) => ({ tipo: e.type, peso: e.chance })), esperaEntreMapasSegundos: MAP_RESET_DELAY_SECONDS, heroisAtivosNoMapa: MAP_ACTIVE_LIMIT },
    objetos: Object.fromEntries(Object.entries(OBJECT_DEFS).map(([k, d]) => [k, { vidaBase: d.hpOptions ? d.hpOptions[0] : null, moedas: d.coins || 0 }])),
    vidaDosObjetos: { crescimentoPorMapaConcluido: MAP_HP_GROWTH_PER_MAP, formula: '1 + crescimento × mapasConcluidos (sem juros), multiplica a vida de blocos, baús e jaulas' },
    bomba: { pavioSegundos: BOMB_FUSE_SECONDS, energiaPorBomba: ENERGY_PER_BOMB, explosao: 'em cruz até o Range; para no primeiro objeto (menos com Explosão Atravessável); dano = Poder' },
    movimento: { formula: 'células por segundo = 0,8 + 0,2 × Velocidade' },
    bateria: { faixasDeEstamina: ENERGY_STAMINA_TIERS.map((t) => ({ ate: t.upTo === Infinity ? null : t.upTo, energiaPorPonto: t.perPoint })), descansoSemCasaPorMinuto: REST_RECHARGE_PCT, casas: HOUSE_TIERS.map((t) => ({ tier: t.tier, preco: t.price, recargaPorMinuto: t.rechargePct, capacidade: t.capacity })), upgradeDaCasaCortaTempo: HOUSE_UPGRADE_TIME_CUT },
    habilidades: ABILITY_VALUES,
    recompensasPorMapas: MAP_REWARDS,
    renascer: { primeiraMeta: REBIRTH_FIRST_GOAL, crescimentoDaMeta: REBIRTH_GOAL_GROWTH, debuffs: REBIRTH_DEBUFFS, bonusPorPonto: REBIRTH_BONUS },
    upgrade: { custo: `ceil(${HERO_UPGRADE_COST} × ${HERO_UPGRADE_COST_GROWTH}^(nível-1)) moedas`, ganho: `+${HERO_UPGRADE_GAIN} em um atributo sorteado` },
    progressoOffline: { limiteHoras: offlineMaxSeconds(game) / 3600 },
  };
  const rendimento = income ? {
    observacao: 'Estimativa do jogo: 30 min simulados com a Bateria cheia e a vida dos objetos de AGORA; depois multiplica pela fração do tempo que cada herói consegue trabalhar. Não inclui o crescimento da vida dos objetos nos mapas seguintes, recompensas de mapa, missões, Roleta e o debuff do Renascer.',
    moedasPorHora: n2(income.perHour), moedasPorHoraTrabalhandoSemParar: n2(income.activePerHour), mapasPorHora: n2(income.maps),
    porHeroi: income.rows.map((r) => ({ id: r.hero.id, nome: r.hero.name, moedasPorHora: n2(r.perHour), moedasPorHoraTrabalhando: n2(r.activePerHour), bombasPorMinuto: n2(r.bombsPerMinute), fracaoDoTempoTrabalhando: n2(r.work) })),
  } : 'Ainda não calculado: abra a aba Rendimento e espere o cálculo do Time ideal antes de exportar.';

  const json = (v) => '```json\n' + JSON.stringify(v, null, 2) + '\n```';
  return `# Bomber Idle: dados do time para análise e simulação

## Pedido para a IA
Você vai receber os dados do meu time no jogo Bomber Idle (jogo idle de bombas, versão ${GAME_VERSION}) e as regras do jogo com os números atuais.
1. Analise o time: pontos fortes, gargalos (Poder, Velocidade, Bateria, Range, Bombas, habilidades) e o que melhorar primeiro.
2. Simule em quantos dias o time chega a um valor X de moedas ganhas (eu digo o X). Considere:
   - A vida dos objetos cresce ${n2(MAP_HP_GROWTH_PER_MAP * 100)}% (do valor base) a cada mapa concluído, sem juros. Hoje já são ${game.mapsCompleted} mapas (vida ${n2(mapHpMultiplier(game.mapsCompleted))}x). Mais vida = mais bombas por baú = menos moedas por hora com o tempo.
   - Os heróis trabalham até a Bateria acabar e recarregam na Casa (ou no Descanso); só ${MAP_ACTIVE_LIMIT} trabalham no mapa ao mesmo tempo.
   - O debuff do Renascer (corte na base das moedas) quando as moedas ganhas na run passam de 125% da meta.
   - Use a estimativa do Rendimento como ponto de partida (ela é do mapa de agora) e reduza a renda conforme a vida dos objetos sobe.
3. Mostre a conta passo a passo (por exemplo, dia a dia) e diga as suposições.

## Conta
${json(conta)}

## Rendimento (estimativa do jogo)
${json(rendimento)}

## Heróis do Banco (noTimeDoRendimento = está entre os ${MAP_ACTIVE_LIMIT} usados na estimativa)
${json(game.heroes.map((h) => exportHeroData(h, teamIds.has(h.id))))}

## Constantes do jogo
${json(constantes)}

# Regras do jogo (Glossário do jogo, com os números atuais)
${htmlToPlainText(buildGlossary())}
`;
}

function exportForAi() {
  const text = buildAiExport();
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `bomber-idle-time-${new Date().toISOString().slice(0, 10)}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  // Também copia, para colar direto numa conversa com a IA.
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => showToast('Arquivo baixado e texto copiado: cole numa IA para analisar o time.'), () => showToast('Arquivo baixado: envie para uma IA analisar o time.'));
  else showToast('Arquivo baixado: envie para uma IA analisar o time.');
}

$('income-export').addEventListener('click', exportForAi);
