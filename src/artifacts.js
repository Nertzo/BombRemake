// Artefatos (0.9.48): itens dos 4 slots de Artefato do herói.
//
// Cada Artefato nasce com poderes sorteados (sem repetir), no número da
// raridade dele: Comum/Incomum/Raro 1 · Lendário/Imortal/Arcano 3 ·
// Além/Celestial/Divino 5 · Cósmico 7. O valor de cada poder vem da
// raridade do Artefato (ARTIFACT_POWER_VALUES): os "progressivos" sobem a
// cada Tier; os "fixos" só mudam em alguns Tiers (num Tier sem valor novo,
// vale o do Tier anterior). Vários Artefatos no mesmo herói somam.

const ArtifactPower = Object.freeze({
  BOMBAS: 'bombas',             // +N em Quantidade de Bombas
  RANGE: 'range',               // +N no Range da Bomba
  SLOT: 'slot',                 // +N slots de habilidade (habilidades extras sorteadas)
  MOEDA: 'moeda',               // +% de moedas em tudo que o herói gera (baús e blocos)
  ESSENCIA: 'essencia',         // +% de Essência em tudo que o herói gera
  MOEDA_BAU: 'moedaBau',        // +% de moedas nos baús que o herói quebra
  ESSENCIA_BAU: 'essenciaBau',  // +% de Essência nos baús que o herói quebra
  MOEDA_BLOCO: 'moedaBloco',    // +% de moedas nos blocos (Objeto_Destrutivo)
  ESSENCIA_BLOCO: 'essenciaBloco',
  DANO_BAU: 'danoBau',          // +% de dano em baús
  DANO_JAULA: 'danoJaula',      // +% de dano em jaulas
  GIRO_OURO: 'giroOuro',        // +p.p. de chance de giro ao quebrar baú de ouro
  PERK: 'perk',                 // % de chance de 1 Perk de Upgrade em baú de Diamante/Lendário
  JAULA_RARIDADE: 'jaulaRaridade', // +p.p. em Raro, Lendário, Imortal e Arcano nas jaulas que quebra
  RECARGA: 'recarga',           // recarga da Bateria X% mais rápida
  CUSTO_BOMBA: 'custoBomba',    // bombas gastam X% menos Energia
  // Ainda sem efeito: para o modo Aventura.
  DANO_CRIATURA: 'danoCriatura',
  DANO_CHEFAO: 'danoChefao',
  CHAVE_RUBI: 'chaveRubi',
  CHAVE_SAFIRA: 'chaveSafira',
});

// Valores na ordem de Rarity (Comum ... Cósmico).
const ARTIFACT_POWER_VALUES = Object.freeze({
  [ArtifactPower.BOMBAS]:         [1, 1, 2, 2, 2, 3, 3, 3, 4, 4],
  [ArtifactPower.RANGE]:          [1, 1, 2, 2, 2, 3, 3, 3, 4, 4],
  [ArtifactPower.SLOT]:           [1, 1, 2, 2, 2, 3, 3, 3, 4, 4],
  [ArtifactPower.MOEDA]:          [0.5, 1, 2, 3, 5, 7, 9, 11, 13, 15],
  [ArtifactPower.ESSENCIA]:       [0.5, 1, 2, 3, 5, 7, 9, 11, 13, 15],
  [ArtifactPower.MOEDA_BAU]:      [1, 3, 5, 7.5, 9, 12, 13.5, 15, 17.5, 20],
  [ArtifactPower.ESSENCIA_BAU]:   [1, 3, 5, 7.5, 9, 12, 13.5, 15, 17.5, 20],
  [ArtifactPower.MOEDA_BLOCO]:    [1, 2, 4, 6, 7.5, 9, 11, 13, 15, 15],
  [ArtifactPower.ESSENCIA_BLOCO]: [1, 2, 4, 6, 7.5, 9, 11, 13, 15, 15],
  [ArtifactPower.DANO_BAU]:       [1, 3, 5, 7.5, 9, 13, 15, 17, 20, 25],
  [ArtifactPower.DANO_JAULA]:     [1, 3, 5, 7.5, 9, 13, 15, 17, 20, 25],
  [ArtifactPower.GIRO_OURO]:      [0.5, 0.5, 1, 1, 1, 2.5, 2.5, 3, 5, 5],
  [ArtifactPower.PERK]:           [1, 1, 1.5, 1.5, 1.5, 3, 3, 5, 6.5, 8],
  [ArtifactPower.JAULA_RARIDADE]: [1, 1, 3, 3, 3, 5, 5, 5, 7, 10],
  [ArtifactPower.RECARGA]:        [1, 2, 3, 4, 5, 7.5, 10, 15, 20, 20],
  [ArtifactPower.CUSTO_BOMBA]:    [1, 1.5, 2.5, 3.5, 5, 7.5, 10, 12.5, 15, 20],
  [ArtifactPower.DANO_CRIATURA]:  [1, 1.5, 2.5, 3.5, 5, 7.5, 10, 12.5, 15, 20],
  [ArtifactPower.DANO_CHEFAO]:    [1, 1.5, 2.5, 3.5, 5, 7.5, 10, 12.5, 15, 20],
  [ArtifactPower.CHAVE_RUBI]:     [1, 1.5, 2.5, 3.5, 5, 7.5, 10, 12.5, 15, 20],
  [ArtifactPower.CHAVE_SAFIRA]:   [1, 1.5, 2.5, 3.5, 5, 7.5, 10, 12.5, 15, 20],
});

// Texto de cada poder; {v} vira o valor.
const ARTIFACT_POWER_TEXT = Object.freeze({
  [ArtifactPower.BOMBAS]: '+{v} em Quantidade de Bombas',
  [ArtifactPower.RANGE]: '+{v} no Range da Bomba',
  [ArtifactPower.SLOT]: '+{v} slot(s) de Habilidade',
  [ArtifactPower.MOEDA]: '+{v}% de Ganho de Moeda',
  [ArtifactPower.ESSENCIA]: '+{v}% de Ganho de Essência',
  [ArtifactPower.MOEDA_BAU]: '+{v}% de Moeda em Baús',
  [ArtifactPower.ESSENCIA_BAU]: '+{v}% de Essência em Baús',
  [ArtifactPower.MOEDA_BLOCO]: '+{v}% de Moeda em Blocos',
  [ArtifactPower.ESSENCIA_BLOCO]: '+{v}% de Essência em Blocos',
  [ArtifactPower.DANO_BAU]: '+{v}% de Dano em Baús',
  [ArtifactPower.DANO_JAULA]: '+{v}% de Dano em Jaulas',
  [ArtifactPower.GIRO_OURO]: '+{v}% de chance de +1 Giro em Baús de Ouro',
  [ArtifactPower.PERK]: '{v}% de chance de 1 Perk de Upgrade em Baús de Diamante e Lendário',
  [ArtifactPower.JAULA_RARIDADE]: '+{v}% de heróis Raro, Lendário, Imortal e Arcano nas Jaulas',
  [ArtifactPower.RECARGA]: 'Recarrega a Bateria {v}% mais rápido',
  [ArtifactPower.CUSTO_BOMBA]: 'Bombas gastam {v}% menos Energia',
  [ArtifactPower.DANO_CRIATURA]: '+{v}% de Dano em Criaturas (Aventura)',
  [ArtifactPower.DANO_CHEFAO]: '+{v}% de Dano em Chefões (Aventura)',
  [ArtifactPower.CHAVE_RUBI]: '+{v}% de chance de Chave em Baús Vermelhos (Aventura)',
  [ArtifactPower.CHAVE_SAFIRA]: '+{v}% de chance de Chave em Baús Azuis (Aventura)',
});
// Poderes ainda sem efeito no jogo (aparecem como "Aventura"). 1.0.6: Dano em
// Criaturas, Dano em Chefões e Chave Rubi já funcionam; o Baú Azul ainda não existe.
const ARTIFACT_FUTURE_POWERS = Object.freeze([ArtifactPower.CHAVE_SAFIRA]);

// Quantos poderes um Artefato tem, pela raridade.
const ARTIFACT_POWER_COUNT = Object.freeze([1, 1, 1, 3, 3, 3, 5, 5, 5, 7]);

function artifactPowerValue(power, rarity) {
  return ARTIFACT_POWER_VALUES[power][Rarity.indexOf(rarity)] || 0;
}

function artifactPowerText(power, rarity) {
  const v = artifactPowerValue(power, rarity).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
  return ARTIFACT_POWER_TEXT[power].replace('{v}', v);
}

function randomArtifact(rng = Math.random, rarity = null) {
  const r = rarity || rollRarity(rng);
  const all = Object.values(ArtifactPower);
  const powers = [];
  const count = ARTIFACT_POWER_COUNT[Rarity.indexOf(r)];
  while (powers.length < Math.min(count, all.length)) {
    const left = all.filter((p) => !powers.includes(p));
    powers.push(left[Math.floor(rng() * left.length)]);
  }
  const art = ARTIFACT_ART_TYPES[Math.floor(rng() * ARTIFACT_ART_TYPES.length)];
  return { ...createItem({ kind: ItemKind.ARTEFATO, rarity: r, art }), powers };
}

// Soma de um poder nos Artefatos equipados no herói.
function heroArtifactValue(hero, power) {
  if (!hero || !hero.artifacts) return 0;
  let sum = 0;
  for (const a of hero.artifacts) if (a && a.powers && a.powers.includes(power)) sum += artifactPowerValue(power, a.rarity);
  return sum;
}

// Quantidade de Bombas e Range com os Artefatos.
function heroBombCount(hero) {
  return hero.stats.bombas + heroArtifactValue(hero, ArtifactPower.BOMBAS);
}
function heroBombRange(hero) {
  return hero.stats.distancia + heroArtifactValue(hero, ArtifactPower.RANGE);
}

// Slots de habilidade dos Artefatos: o herói ganha habilidades extras
// sorteadas (que ele ainda não tem), guardadas em hero.artifactAbilities.
// Ao tirar o Artefato, as extras saem; as que ficam são mantidas.
function syncArtifactAbilities(hero, rng = Math.random) {
  const want = heroArtifactValue(hero, ArtifactPower.SLOT);
  let list = (hero.artifactAbilities || []).filter((a) => hero.abilities.has(a));
  while (list.length > want) hero.abilities.delete(list.pop());
  const all = Object.values(Ability);
  while (list.length < want) {
    const left = all.filter((a) => !hero.abilities.has(a));
    if (!left.length) break;
    const a = left[Math.floor(rng() * left.length)];
    hero.abilities.add(a);
    list.push(a);
  }
  hero.artifactAbilities = list;
}

// Tira as habilidades extras (antes de Re-Roll e Evolução trocarem as habilidades base).
function stripArtifactAbilities(hero) {
  for (const a of hero.artifactAbilities || []) hero.abilities.delete(a);
  hero.artifactAbilities = [];
}
