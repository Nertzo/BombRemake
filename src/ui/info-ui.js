// Informações (0.9.9j): glossário das mecânicas do jogo, aberto pelas
// Configurações. Os números vêm direto das constantes do jogo, então o
// glossário acompanha qualquer ajuste de balanceamento.
// Usa `$`, `statIcon`, `abilityIcon`, `heroPortrait`, `SPRITES`, `ICONS` e
// as tabelas de heroes.js, objects.js, generator.js, shop.js, wheel.js,
// house.js, missions.js e game.js.

const fmtN = (v, digits = 2) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: digits });
const pctN = (v, digits = 3) => `${fmtN(v * 100, digits)}%`;

// Explicação completa de cada habilidade (o menu do mapa usa a versão curta).
const ABILITY_GLOSSARY = {
  [Ability.DANO_BAU]: `As bombas do herói causam +${fmtN(ABILITY_VALUES.danoBauBonus * 100)}% de dano em baús.`,
  [Ability.DANO_JAULA]: `As bombas do herói causam +${fmtN(ABILITY_VALUES.danoJaulaBonus * 100)}% de dano em jaulas.`,
  [Ability.EXPLOSAO_ATRAVESSAVEL]: 'A explosão não para no primeiro bloco, baú ou jaula: atravessa e atinge tudo até o fim do Range. Só a parede indestrutível segura a explosão. Vale também no Modo Aventura.',
  [Ability.GUARDAR_ENERGIA]: 'Cada bomba custa 20% menos Energia (0,8 em vez de 1).',
  [Ability.RESTAURACAO]: '+0,5 de Energia por minuto, em qualquer lugar (mapa, Descanso ou Casa).',
  [Ability.ARREMESSAR_BOMBA]: `O herói chuta bombas: ao andar contra uma bomba, ela desliza (${KICK_TILES_PER_SECOND} células por segundo) até bater em algo.`,
  [Ability.ATRAVESSAR_BLOCO]: 'O herói anda através de blocos, baús, jaulas e bombas. Só a parede indestrutível o bloqueia. Vale também no Modo Aventura.',
  [Ability.REGEN_ACELERADA]: 'Multiplica por 1,5 toda recarga da Bateria: Descanso, Casa e as outras habilidades de recarga (inclusive a Regeneração Explosiva).',
  [Ability.REGEN_APRIMORADA]: '+1,5 de Energia por minuto, em qualquer lugar.',
  [Ability.REGEN_MASTER]: '+5 de Energia por minuto, em qualquer lugar.',
  [Ability.REGEN_EXPLOSIVA]: 'Devolve 0,2 de Energia a cada bomba colocada.',
  [Ability.RARIDADE_BAU]: '+5% de chance para cada baú do Tier 2 ao 5 no próximo mapa; o que eles ganham sai do Tier 1. Soma por herói trabalhando com a habilidade quando o mapa é gerado (2 heróis: +100%).',
  [Ability.CHANCE_BAU]: '+5% de baús no próximo mapa. Vale uma vez só, se algum herói trabalhando no mapa tiver a habilidade quando o mapa é gerado (não soma entre heróis).',
  [Ability.CHANCE_JAULA]: '+5% de jaulas no próximo mapa. Vale uma vez só, se algum herói trabalhando no mapa tiver a habilidade quando o mapa é gerado (não soma entre heróis).',
  [Ability.MAIS_GANHO]: '+10% de moedas nos baús que as bombas do herói destroem.',
  [Ability.VIDA_EXTRA]: `Só no Modo Aventura: a vida do herói (a Estamina) fica ${fmtN(ABILITY_VALUES.vidaExtraBonus * 100)}% maior.`,
  [Ability.ESCUDO_REFORCADO]: `Só no Modo Aventura: o dano que bate no Escudo cai ${fmtN(ABILITY_VALUES.escudoReforcadoReducao * 100)}%, então o Escudo dura mais.`,
  [Ability.REGENERACAO]: `Só no Modo Aventura: ao concluir uma fase, o herói recupera ${fmtN(ABILITY_VALUES.regeneracaoPorFase * 100)}% da vida máxima (a vida continua de uma fase para a outra na jornada).`,
  [Ability.BOMBA_FANTASMA]: 'As bombas do herói são fantasmas: ele pode colocá-las numa célula que já tem bomba, qualquer herói atravessa elas e elas não podem ser chutadas (Arremessar Bomba). A explosão é normal e não é segurada por outras Bombas Fantasma. Vale também no Modo Aventura.',
};

const ATTRIBUTE_GLOSSARY = {
  poder: 'Dano de cada explosão das bombas do herói em baús, jaulas e blocos.',
  velocidade: 'Rapidez para andar no mapa: 0,8 + 0,2 × Velocidade células por segundo.',
  estamina: `Tamanho da Bateria: de 1 a 30 de Estamina, cada ponto vale 50 de Energia; de 31 a 50, 5 por ponto; de 51 em diante, 2 por ponto (ex.: 30 = ${fmtN(staminaToEnergy(30))}, 50 = ${fmtN(staminaToEnergy(50))}, 100 = ${fmtN(staminaToEnergy(100))}).`,
  bombas: 'Quantas bombas o herói pode ter no mapa ao mesmo tempo. Fixa pela raridade.',
  distancia: 'Quantas células a explosão alcança em cada direção. Fixo pela raridade.',
};

const CHEST_NAMES = {
  [ObjectType.BAU_TIER01]: 'Baú Tier 1 · Madeira',
  [ObjectType.BAU_TIER02]: 'Baú Tier 2 · Ferro',
  [ObjectType.BAU_TIER03]: 'Baú Tier 3 · Ouro',
  [ObjectType.BAU_TIER04]: 'Baú Tier 4 · Diamante',
  [ObjectType.BAU_TIER05]: 'Baú Tier 5 · Lendário',
};

function infoSprite(canvas) {
  return `<img class="info-sprite" src="${canvas.toDataURL()}" alt="">`;
}

// Ícone em pixel art no título de uma seção (0.9.41: no lugar dos emojis).
function infoIcon(src) {
  return src ? `<img class="info-title-icon" src="${src}" alt="">` : '';
}
const INFO_ICONS = {
  jogo: () => ICONS.bombas,
  atributos: () => ICONS.poder,
  bateria: () => BATTERY_ICON_URL,
  raridades: () => RARITY_ICONS['Lendário'],
  habilidades: () => ABILITY_ICONS[Ability.RARIDADE_BAU],
  upgrade: () => MENU_ICONS.rendimento,
  lab: () => MENU_ICONS.laboratorio,
  baus: () => SPRITES[ObjectType.BAU_TIER03].toDataURL(),
  roleta: () => MENU_ICONS.roleta,
  casas: () => MENU_ICONS.casa,
  loja: () => MENU_ICONS.loja,
  renascer: () => MENU_ICONS.renascer,
  missoes: () => MENU_ICONS.estatisticas,
  equipamentos: () => MENU_ICONS.inventario,
  aventura: () => SPRITES[AdventureChestType.VERMELHO].toDataURL(),
};
const infoTitle = (key, text) => `${infoIcon(INFO_ICONS[key]())}${text}`;

function infoSection(title, body, open = false) {
  return `<details${open ? ' open' : ''}><summary>${title}</summary><div class="info-section">${body}</div></details>`;
}

function infoTable(headers, rows) {
  return `<div class="table-wrap"><table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>`
    + `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function rarityLabel(r) {
  return `<b style="color:${rarityColor(r)}">${rarityIcon(r)}${r}</b>`;
}

function buildGlossary() {
  const sections = [];
  const spawnTotal = SPAWN_TABLE.reduce((s, e) => s + e.chance, 0);
  const spawnChance = (type) => (SPAWN_TABLE.find((e) => e.type === type).chance / spawnTotal) * FILL_CHANCE;

  sections.push(infoSection(infoTitle('jogo', 'Como o jogo funciona'), `
    <p>Os heróis andam sozinhos pelo mapa colocando bombas. Cada bomba explode em <b>${BOMB_FUSE_SECONDS} segundos</b>, em cruz, até o Range do herói.</p>
    <ul>
      <li><b>Baús</b> dão moedas. <b>Jaulas</b> prendem heróis que você liberta em "Libertar" (aba Heróis). <b>Blocos</b> podem soltar cupons de desconto.</li>
      <li>Quando todos os baús e jaulas do mapa acabam, o mapa é concluído e outro é gerado.</li>
      <li>Os heróis miram sempre o baú ou jaula livre mais próximo, pela melhor rota. Blocos soltos são a última prioridade.</li>
      <li><b>Banco de Heróis:</b> até ${HERO_LIMIT} heróis, dos quais até ${MAP_ACTIVE_LIMIT} trabalham no mapa ao mesmo tempo.</li>
      <li><b>Depósito de Heróis:</b> até ${fmtN(DEPOT_LIMIT)} heróis guardados, fora do jogo. Vagas no Banco não são preenchidas sozinhas a partir do Depósito: só pelo Alocar ou pelo Treinador (que não traz de volta os heróis que você depositou). Loja, jaula e recompensas entregam no Banco primeiro.</li>
      <li>O jogo continua rendendo com a página fechada: ao voltar, o progresso do tempo fora é calculado.</li>
      <li><b>${infoIcon(MENU_ICONS.treinador)}Treinador</b> (aba Heróis, ${fmtN(TRAINER_PRICE)} moedas, pagamento único): com vaga no mapa, manda trabalhar quem está descansando com a Bateria 100%; e troca o herói de melhores status do Depósito pelo de piores status do Banco. Ele olha só os status (Poder + Velocidade + Estamina), nunca a Energia. A troca é validada quando o Depósito recebe heróis novos (a cada 1, 5, 10, 25 ou 50, você escolhe; padrão ${TRAINER_DEFAULT_BATCH}). Clicando de novo no Treinador você configura filtros de raridade e de habilidade: no Depósito ele só considera heróis com uma raridade marcada e pelo menos uma habilidade marcada.</li>
    </ul>`, true));

  sections.push(infoSection(infoTitle('atributos', 'Atributos'), Object.keys(ATTRIBUTE_GLOSSARY).map((k) => `
    <div class="info-row">${statIcon(k)}<div><b>${ATTRIBUTES[k].label}</b><br>${ATTRIBUTE_GLOSSARY[k]}</div></div>`).join('')
    + `<p class="muted">Nos cartões, o número verde depois da seta é a soma dos bônus de Evolução, Upgrade e Equipamentos; passe o mouse (ou toque) para ver cada um.</p>`));

  sections.push(infoSection(infoTitle('bateria', 'Bateria e Energia'), `
    <ul>
      <li>Cada bomba colocada gasta <b>1 de Energia</b> da Bateria (Bateria: 50 de Energia por ponto de Estamina até 30, 5 por ponto de 31 a 50 e 2 por ponto acima de 50, contando base, Evolução, Upgrade e Ascensão).</li>
      <li><b>Trabalhando no mapa</b> o herói não recarrega sozinho; só as habilidades de recarga funcionam.</li>
      <li><b>Descanso:</b> recarrega ${pctN(REST_RECHARGE_PCT, 1)} da Bateria máxima por minuto, cerca de 3h20 do zero ao cheio (+ habilidades).</li>
      <li><b>Casa:</b> recarrega uma porcentagem da Bateria máxima do herói por minuto, conforme o tier (veja "Casas"), + habilidades. Assim, heróis com Bateria grande não demoram mais para encher.</li>
      <li>Quando a Energia acaba, o herói vai descansar sozinho (na Casa, se você tiver e houver vaga). Ele volta sozinho ao mapa com a Bateria 100% cheia.</li>
      <li>O botão <b>Trabalho</b> manda o herói de volta antes disso, desde que tenha Energia para 1 bomba e haja vaga no mapa. A barra fica vermelha abaixo de 20%.</li>
    </ul>`));

  sections.push(infoSection(infoTitle('raridades', 'Raridades'), infoTable(
    ['Raridade', 'Chance na Loja', 'Atributos base', 'Bombas / Range', 'Habilidades', 'Limite de Status', 'Custo na Evolução', 'Dá na Evolução', 'Fundir 10 custa', 'Reciclar dá'],
    Rarity.map((r) => {
      const def = RARITY_DEFS[r];
      const chance = currentRarityChances().find((c) => c.rarity === r).chance;
      const next = Rarity[Rarity.indexOf(r) + 1];
      return [
        rarityLabel(r),
        chance > 0 ? `${fmtN(chance, 3)}%` : '<span class="muted">Fusão / Roleta</span>',
        `${def.stats.poder[0]}–${def.stats.poder[1]}`,
        `${def.stats.bombas[0]} / ${def.stats.distancia[0]}`,
        def.abilityCount,
        fmtN(RARITY_STAT_LIMITS[r]),
        `${fmtN(FUSION_COIN_COST[r])}${FUSION_ESSENCE_COST[r] ? ` + ${fmtN(FUSION_ESSENCE_COST[r])} Essências` : ''}`,
        `+${FUSION_STAT_GAIN[r]} em cada`,
        next ? `${fmtN(EVOLUTION_COIN_COST[r])}${evolutionEssenceCost(r) ? ` + ${fmtN(evolutionEssenceCost(r))} Essências` : ''} → ${next}` : '—',
        `${fmtN(HERO_RECYCLE_REWARD[r][0])} moedas + ${fmtN(HERO_RECYCLE_REWARD[r][1])} Essências`,
      ];
    }),
  ) + `<p class="muted">Limite de Status: o máximo de Poder, Velocidade e Estamina (base + Evolução) de cada raridade. O bônus de Upgrade pode passar do limite. Reciclar: no Depósito de Heróis, o herói sai do jogo e vira moedas e Essência.</p>`));

  sections.push(infoSection(infoTitle('habilidades', 'Habilidades'), `<p>Cada herói nasce com habilidades sorteadas, no número da raridade dele (Comum 1 … Cósmico 10), sem repetir.</p>`
    + Object.values(Ability).map((a) => `
      <div class="info-row">${abilityIcon(a)}<div><b>${a}</b><br>${ABILITY_GLOSSARY[a] || ''}</div></div>`).join('')));

  const upgradeCost = (lv) => fmtN(heroUpgradeCost(lv));
  sections.push(infoSection(infoTitle('upgrade', 'Upgrade e Elevação'), `
    <p><b>Upgrade (botão Melhorar):</b> sobe 1 nível e dá <b>+${HERO_UPGRADE_GAIN} em um atributo sorteado</b> (Poder, Velocidade ou Estamina). Esse bônus pode passar do limite de Status.</p>
    <ul>
      <li>Custa ${upgradeCost(1)} moedas no Nv. 1 e fica 6% mais caro a cada nível (Nv. 50 → ${upgradeCost(50)}, Nv. 100 → ${upgradeCost(100)}, Nv. 150 → ${upgradeCost(150)}).</li>
      <li>Nível máximo: ${HERO_MAX_LEVEL}, mais ${LEVELS_PER_STAR} por Estrela de Elevação (até ${HERO_MAX_LEVEL + LEVELS_PER_STAR * HERO_MAX_STARS}).</li>
      <li>O botão ao lado escolhe a quantidade: 1x, 10x, 50x, 100x, 1000x ou Máximo (o que o seu dinheiro pagar).</li>
      <li><b>Perk de Upgrade:</b> um upgrade grátis. Ganho a cada 25 mapas e na Roleta; é usado antes das moedas.</li>
    </ul>
    <p><b>Elevação:</b> dá 1 Estrela, até o limite da raridade: ${Rarity.map((r) => `${r} ${ELEVATION_STAR_LIMITS[r]}`).join(' · ')}. Cada Estrela libera +${LEVELS_PER_STAR} níveis de Upgrade. As Estrelas aparecem em 5 posições que mudam de cor a cada conjunto de 5: ${STAR_SET_NAMES.map((n, i) => `<b style="color:${STAR_SET_COLORS[i]}">${n}</b>`).join(' › ')}.</p>
    ${infoTable(['Estrela', 'Visual', 'Custo', 'Nível máximo'], ELEVATION_COSTS.map((c, i) => [`${i + 1}`, starsBadge({ stars: i + 1 }), `${fmtN(c)} Essências`, fmtN(HERO_MAX_LEVEL + LEVELS_PER_STAR * (i + 1))]))}
    <p class="muted">As Estrelas são do herói: não passam para outro na Evolução nem na Fusão.</p>`));

  sections.push(infoSection(infoTitle('lab', 'Laboratório: Fusão, Evolução, Re-Roll e Ascensão'), `
    <p><b>Fusão:</b> junte <b>${EVOLUTION_COST} heróis da mesma raridade</b> para criar <b>1 herói novo, sorteado, da raridade seguinte</b> (não precisa de herói principal). Na aba, cada botão de raridade mostra quantos heróis dela dá para criar agora: o jogo funde em cascata, a partir das raridades abaixo (ex.: 900 Comuns = 90 Incomuns ou 9 Raros). Usa primeiro os mais fracos, do Depósito (ou também do Banco, se marcar). Vai até <b>${RARITY_FUSION_MAX}</b>: Celestial, Divino e Cósmico só saem da Loja. Custa moedas pela raridade gastada e, para Além, também Essência (tabela "Raridades"). Gastar Lendário ou acima pede confirmação.</p>
    <p><b>Garantia da Loja:</b> a cada ${fmtN(SHOP_PITY_ROLLS)} heróis comprados, o próximo sai garantido: ${SHOP_PITY_TABLE.map((e) => `${e.rarity} ${fmtN(e.chance)}%`).join(' · ')}. Você está em ${fmtN(game.shop.pity)}/${fmtN(SHOP_PITY_ROLLS)}.</p>
    <p><b>Evolução:</b> os heróis da direita são destruídos e o da esquerda ganha um valor fixo em Poder, Velocidade e Estamina pela raridade de cada um (${Rarity.map((r) => `${r} +${FUSION_STAT_GAIN[r]}`).join(', ')}), até o limite de Status da raridade; o que passar se perde. <b>Custo:</b> o da raridade de cada herói usado (tabela acima), e cada herói já usado no da esquerda deixa as próximas Evoluções nele 1% mais caras (100 heróis = ×2,7).</p>
    <ul>
      <li>Cada herói da direita custa moedas pela raridade (tabela "Raridades"), mais o custo de todos os heróis que já foram usados nele.</li>
      <li>Evoluções com Lendário ou acima na direita pedem confirmação.</li>
    </ul>
    <p><b>Re-Roll de Habilidade:</b> troca todas as habilidades do herói por outras sorteadas, no número da raridade. Custa ${fmtN(REROLL_BASE_COST)} moedas e dobra a cada Re-Roll do mesmo herói.</p>
    <p><b>Ascensão:</b> gasta Essência e soma ao <b>valor base</b> de Poder, Velocidade e Estamina (fica fora do limite de Status). O ganho cresce junto com o custo: ${[...ASCENSION_TIERS].reverse().map((t, i, a) => `${t.from}ª${a[i + 1] ? ` à ${a[i + 1].from - 1}ª` : ' em diante'}: <b>+${t.gain}</b> por ${fmtN(t.cost)} Essências`).join(' · ')}. Ao lado do nível do herói aparece ${pixelStar('ascensao')}N (Ascensões feitas).</p>
    ${infoTable(['Raridade', 'Ascensões máximas'], Rarity.map((r) => [rarityLabel(r), ASCENSION_LIMITS[r]]))}`));

  sections.push(infoSection(infoTitle('equipamentos', 'Equipamentos e Inventário'), `
    <p>Cada herói tem <b>4 slots de Equipamento</b> (Cabeça, Peito, Mãos e Pés) e <b>4 slots de Artefato</b>. Cada Equipamento só entra no slot do tipo dele; Artefatos (Colar, Anel, Pergaminho, Livro ou Poção: só muda o desenho) entram em qualquer slot de Artefato. Abra pelo botão <b>Equipamento</b> no Banco de Heróis ou no Depósito.</p>
    <p>O bônus dos equipamentos soma aos atributos do herói e fica fora do limite de Status. Cabeça: Estamina · Mãos: Poder · Pés: Velocidade · Peito: os três, com valor menor.</p>
    ${infoTable(['Raridade', 'Cabeça / Mãos / Pés', 'Peito (cada)', 'Reciclar'], Rarity.map((r, i) => [rarityLabel(r), `+${EQUIP_MAIN_VALUES[i]}`, `+${EQUIP_SHIRT_VALUES[i]}`, `${fmtN(ITEM_RECYCLE_ESSENCE[i])} Essências`]))}
    <p><b>Inventário:</b> cada Box é uma grade ${INVENTORY_COLS}x${INVENTORY_ROWS} (${INVENTORY_BOX_SIZE} itens). Começa com ${INVENTORY_START_BOXES} Box; cada Box nova custa ${fmtN(INVENTORY_BOX_PRICE)} moedas. "Organizar" ordena da maior raridade para a menor. "Reciclar" desfaz os itens marcados em Essência (Shift+Click marca tudo entre dois itens).</p>
    <p class="muted">Quando um herói sai do jogo (Fusão, Evolução ou Reciclar), os itens dele voltam para o Inventário; sem espaço, são reciclados em Essência. O Renascer zera Inventário, itens e Box.</p>
    <p><b>Artefatos:</b> nascem com poderes sorteados, sem repetir: ${Rarity.map((r, i) => `${r} ${ARTIFACT_POWER_COUNT[i]}`).join(' · ')}. O valor de cada poder vem da raridade do Artefato, e vários Artefatos no mesmo herói somam. Os ganhos de moeda e Essência valem para o que esse herói quebra e somam por fora do debuff do Renascer. "Slot de Habilidade" dá habilidades extras sorteadas enquanto o Artefato estiver equipado.</p>
    ${infoTable(['Poder', ...Rarity.map((r) => rarityIcon(r))], Object.values(ArtifactPower).map((p) => [
      ARTIFACT_POWER_TEXT[p].replace('{v}', 'X').replace('+X', '+X'),
      ...ARTIFACT_POWER_VALUES[p].map((v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 3 })),
    ]))}
    <p class="muted">Dano em Criaturas, Dano em Chefões e Chaves de Baús Vermelhos e Azuis ainda não têm efeito: são para o modo Aventura.</p>`));

  const chestTypes = [ObjectType.BAU_TIER01, ObjectType.BAU_TIER02, ObjectType.BAU_TIER03, ObjectType.BAU_TIER04, ObjectType.BAU_TIER05];
  sections.push(infoSection(infoTitle('baus', 'Baús, jaulas e blocos'), infoTable(
    ['', 'Objeto', 'Vida', 'Recompensa', 'Chance por célula'],
    [
      ...chestTypes.map((t) => {
        const def = OBJECT_DEFS[t];
        const extra = t === WHEEL_SPIN_DROP_TYPE ? ` · ${pctN(WHEEL_SPIN_DROP_CHANCE, 0)} de chance de +1 giro na Roleta` : '';
        return [infoSprite(SPRITES[t]), CHEST_NAMES[t], fmtN(def.hpOptions[0]), `${fmtN(def.coins)} moedas + ${essenceIcon()} 0,01 a 1,00 Essência${extra}`, pctN(spawnChance(t))];
      }),
      [infoSprite(SPRITES[ObjectType.JAULA]), 'Jaula', fmtN(OBJECT_DEFS[ObjectType.JAULA].hpOptions[0]), '1 herói preso (chances da Loja)', pctN(spawnChance(ObjectType.JAULA))],
      [infoSprite(DUNGEON_SPRITES.block), 'Bloco', '1', `${pctN(COUPON_DROP_CHANCE, 1)} de chance de cupom · ${pctN(BLOCK_DROP_CHANCE, 0)} de chance de 0,01 moeda + ${essenceIcon()} 0,01 Essência`, pctN(spawnChance(ObjectType.DESTRUTIVO))],
      [infoSprite(DUNGEON_SPRITES.wall), 'Parede', 'Indestrutível', '—', 'Fixa'],
    ],
  ) + `<p>${essenceIcon()} <b>Essência:</b> moeda azul nova. Todo baú dá um valor sorteado entre 0,01 e 1,00 (também sai na Roleta). Ela paga a Elevação (50 Essências na 1ª Estrela e +50 a cada uma), a Ascensão e a Fusão para Além, Celestial, Divino e Cósmico.</p>
    <p><b>Cupons de desconto</b> (só para comprar heróis na Loja): ${COUPONS.map((c) => `${c.discount}% (${fmtN(c.chance)}% dos cupons)`).join(' · ')}.</p>
    <p><b>Vida cresce com os mapas:</b> a cada mapa concluído, a vida de blocos, baús e jaulas sobe ${pctN(MAP_HP_GROWTH_PER_MAP, 1)} (sem juros: ${fmtN(1 / MAP_HP_GROWTH_PER_MAP, 0)} mapas = 2x). Agora: ${pctN(mapHpMultiplier(game.mapsCompleted) - 1, 0)} a mais. A tabela mostra a vida do mapa nº 1.</p>
    <p class="muted">"Chance por célula": de cada célula livre do mapa. As habilidades Raridade de Baú, Chance de Baú e Chance de Jaula mudam essas chances no próximo mapa.</p>`));

  const total = WHEEL_SLICES.length;
  const prizeName = (s) => (s.type === WheelPrize.HEROI && !s.rarities ? 'Herói aleatório (chances da Loja)' : wheelPrizeLabel(s));
  sections.push(infoSection(infoTitle('roleta', 'Roleta da Sorte'), `
    <p>1 giro grátis por dia (reseta à meia-noite) + giros extras (baú de ouro, missão SpeedRun de Mapa e a própria Roleta). ${total} fatias com a mesma chance.</p>
    ${infoTable(['Prêmio', 'Fatias', 'Chance'], [
      ['Ganhou Nada', total - WHEEL_PRIZES.reduce((s, p) => s + p.count, 0), pctN((total - WHEEL_PRIZES.reduce((s, p) => s + p.count, 0)) / total, 2)],
      ...WHEEL_PRIZES.map((p) => [prizeName(p.slice), p.count, pctN(p.count / total, 2)]),
    ])}`));

  sections.push(infoSection(infoTitle('casas', 'Casas'), infoTable(
    ['Casa', 'Heróis', 'Recarga', 'Preço'],
    HOUSE_TIERS.map((d) => [`Tier ${d.tier} · ${d.name}`, d.capacity, `${fmtHousePct(d)} da Bateria/min`, `${fmtN(d.price)} moedas`]),
  ) + `<p><b>Upgrade da Casa:</b> cada nível corta ${fmtN(HOUSE_UPGRADE_TIME_CUT * 100)}% do tempo de recarga na casa, até ${HOUSE_UPGRADE_MAX} níveis. Custa ${fmtN(houseUpgradeCost(0))} moedas no primeiro nível e depois 1.000, 2.000, 3.000…</p>`));

  sections.push(infoSection(infoTitle('loja', 'Loja'), `
    <ul>
      <li>Cada herói custa <b>${SHOP_HERO_PRICE} moedas</b>; a raridade é sorteada com as chances da tabela "Raridades". Compre 1, 10 ou 15 de uma vez.</li>
      <li>Um cupom vale para a compra inteira (x1, x10, x15, x30, x50 ou x100) e é gasto na compra.</li>
      <li>Com o Banco cheio, os heróis comprados vão para o Depósito de Heróis.</li>
    </ul>`));

  const rb = rebirthBonuses(1);
  sections.push(infoSection(infoTitle('aventura', 'Modo Aventura (PC)'), `
    <p>Modo PVE, só no PC: você controla 1 herói do Banco (trabalhando ou descansando) com <b>W A S D</b> ou as setas e coloca bombas com <b>Espaço</b>. A vida do herói é a <b>Estamina</b> (1 ponto = 1 de vida). Encostar num inimigo tira ${ADV_ENEMY.contactDamage}; ser pego por uma explosão tira o dano inteiro dela (o Poder de quem colocou). <b>Escudo</b>: 1 ponto de Estamina = ${ADV_SHIELD_PER_STAMINA} de Escudo; ele segura primeiro o dano das <b>suas próprias bombas</b> (não das bombas de inimigos) e não volta durante a fase. Poder = dano de cada explosão. Velocidade: de 1 a ${ADV_SPEED_CAP_AT} sobe em linha reta de ${ADV_SPEED_MIN} a ${ADV_SPEED_MAX} células por segundo; acima de ${ADV_SPEED_CAP_AT} fica no teto. <b>Jornada:</b> o herói segue de fase em fase com a vida e o Escudo que sobraram; só dá para trocar de herói quando ele morre, e o herói morto fica 24 horas fora da Aventura. Desistir não dá recompensa. Na morte, a jornada recomeça da fase 1-1. Fechar o jogo no meio da fase conta como Desistir. As bombas explodem em ${String(ADV_FUSE_SECONDS).replace(".", ",")} segundos. Bombas e Range iguais aos do Caça ao Tesouro.</p>
    <p><b>Chave Vermelha:</b> cada jornada custa 1 (as fases seguintes são grátis até o herói morrer). Ela sai do <b>Baú Vermelho</b> no Caça ao Tesouro (${fmtN(OBJECT_DEFS[AdventureChestType.VERMELHO].hpOptions[0])} de vida, ${pctN(RED_CHEST_CHANCE, 0)} dos mapas, no máximo 1 por mapa). Com ${RED_KEY_CAP} chaves guardadas ele não aparece mais; volta quando você tiver menos de ${RED_KEY_CAP}. Você tem <b>${game.redKeys || 0}</b>.</p>
    <p><b>Fases:</b> Mundo-Fase (1-1 a 1-10, depois 2-1...). Mapa de ${ADV_COLS} x ${ADV_ROWS} (a câmera mostra ${ADV_VIEW_COLS} x ${ADV_ROWS}). ${ADV_ENEMY.minCount} a ${ADV_ENEMY.maxCount} inimigos do mesmo tipo, com ${ADV_ENEMY.baseHp} de vida (+10% por fase) e velocidade +0,1% por fase; andam à toa e perseguem quando veem você em linha reta. Cada um deixa 1 a 5 Essências. A fase 10 de cada mundo tem um chefão; vencê-lo dá o <b>Baú de Chefão</b>, com ${ADV_BOSS_BOXES_MIN} a ${ADV_BOSS_BOXES_MAX} caixas.</p>
    <p><b>Portal:</b> escondido num bloco. Só funciona quando todos os inimigos morrem; se você ainda não achou, o bloco dele pisca. Explodir o portal já revelado chama o dobro de inimigos da fase, que perseguem você, e o portal reaparece em outro lugar, indestrutível.</p>
    <p><b>Caixa da fase</b>: vai fechada para o <b>Inventário</b>; lá, <b>Abrir caixa</b> sorteia os itens (Equipamento ou Artefato, com a mesma chance):</p>
    ${infoTable(['Caixa', 'Chance', 'Itens', 'Garantia (50%)'], ADV_BOX_CHANCES.map((c, i) => [`${lootBoxImg(i + 1, 'info-loot')} Tier ${i + 1}`, `${fmtN(c, 6)}%`, ADV_BOX_ITEMS[i], ADV_BOX_GUARANTEE_MIN[i] ? `1 item de ${ADV_BOX_GUARANTEE_MIN[i]} a Cósmico` : '—']))}
    <p class="muted">Raridade dos itens: ${ADV_ITEM_RARITY_CHANCES.map((r) => `${r.rarity} ${fmtN(r.chance, 6)}%`).join(' · ')}.</p>`));

  sections.push(infoSection(infoTitle('renascer', 'Renascer'), `
    <p>Na aba Renascer, quando o <b>total de moedas ganhas na run</b> (desde o último Renascer, mesmo as já gastas) chega na meta (${fmtN(REBIRTH_FIRST_GOAL)} no 1º ponto, +25% a cada ponto, arredondando para cima), você pode Renascer, sem custo: a conta é resetada por completo e você ganha bônus permanentes. Se o total passar também da meta seguinte, ganha +1 ponto por meta extra (ex.: ${fmtN(REBIRTH_FIRST_GOAL)} + ${fmtN(rebirthGoal(1))} = ${fmtN(REBIRTH_FIRST_GOAL + rebirthGoal(1))} → 2 pontos). Você tem <b>${game.rebirths}</b> ponto(s) de Renascer.</p>
    <p><b>Bônus de cada ponto de Renascer</b> (somam a cada ponto e nunca são apagados):</p>
    <ul>
      <li>+${pctN(rb.coins, 2)} de ganho de moedas e +${pctN(rb.essence, 2)} de ganho de Essência.</li>
      <li>+${fmtN(rb.rareHero)} pontos percentuais em Raro, Lendário, Imortal e Arcano (sai do Comum).</li>
      <li>+${fmtN(rb.spinTicket * 100)} ponto percentual de giro da Roleta no baú de ouro e +${fmtN(rb.coupon * 100)} de cupom nos blocos.</li>
      <li>+${fmtN(rb.offlineHours)} horas no limite do progresso offline (24 h sem Renascer; agora ${fmtN(24 + rebirthBonuses(game.rebirths).offlineHours)} h).</li>
    </ul>
    <p><b>Debuff de rendimento:</b> começa quando o total da run passa 25% da meta (125%). Todos os ganhos de moedas e Essência caem: ${[...REBIRTH_DEBUFFS].reverse().map((d) => `${pctN(d.at, 0)} da meta: -${pctN(d.cut, 0)}`).join(' · ')}. Gastar moedas não muda a faixa (ela conta o total ganho). Bônus de porcentagem (Mais Ganho e Renascer) não são cortados.</p>
    <p class="muted">Mantidos ao Renascer: os bônus, o giro grátis do dia e as Missões Semanais. O resto (moedas, Essência, heróis, Casa, Perks, cupons, giros extras) recomeça do zero, com 1 herói gratuito.</p>`));

  sections.push(infoSection(infoTitle('missoes', 'Missões e recompensas de mapa'), `
    <p><b>Missões Semanais</b> (resetam toda segunda-feira). Cada etapa dá uma recompensa; a última etapa dá também a recompensa final.</p>
    ${infoTable(['Missão', 'Etapas', 'Recompensa da etapa', 'Recompensa final'], WEEKLY_MISSIONS.map((m) => [
      `<b>${m.label}</b><br><span class="muted">${m.desc}</span>`,
      m.goals.map((g) => fmtN(g)).join(' › '),
      m.stageRewards ? `${missionRewardText(m.stageRewards[0])} (dobra a cada etapa)` : missionRewardText(m.stageReward),
      missionRewardText(m.finalReward),
    ]))}
    <p><b>Recompensas por mapas concluídos:</b></p>
    <ul>${MAP_REWARDS.map((r) => `<li>A cada ${r.every} mapas: ${r.coins ? `+${fmtN(r.coins)} moedas` : r.perks ? `+${r.perks} Perk de Upgrade` : `1 herói ${r.heroAmong.join(', ')} (mesma chance)`}</li>`).join('')}</ul>`));

  return sections.join('');
}

let glossaryBuilt = false;
$('open-info').addEventListener('click', () => {
  if (!glossaryBuilt) {
    $('info-body').innerHTML = buildGlossary();
    glossaryBuilt = true;
  }
  $('settings-modal').classList.remove('open');
  $('info-modal').classList.add('open');
});
$('info-close').addEventListener('click', () => $('info-modal').classList.remove('open'));
