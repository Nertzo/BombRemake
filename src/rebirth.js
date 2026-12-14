// Renascer (0.9.11): reset completo da conta em troca de bônus permanentes.
//
// - Meta: 1.000.000 de moedas no 1º Renascer (0.9.81; antes 100.000); cada
//   Renascer sobe a meta 25%, arredondando para cima (1.000.000 → 1.250.000 ...).
// - Ao Renascer, cada bônus abaixo soma de novo (são cumulativos e nunca
//   resetam).
// - 0.9.63: o progresso conta o TOTAL de moedas ganhas na run (desde o
//   último Renascer), não o saldo. Renascer não custa nada. Quem passar de
//   várias metas seguidas na mesma run ganha 1 ponto de Renascer por meta
//   (ex.: 1.000.000 + 1.250.000 = 2.250.000 ganhos → 2 pontos).
// - Debuff de rendimento: com o total da run acima de 125% da meta, todos
//   os ganhos de moedas e Essência caem (-20% / -50% / -80%). Bônus de
//   porcentagem (habilidade Mais Ganho e os bônus do Renascer) não são
//   cortados pelo debuff: eles somam por fora e diminuem o efeito dele.

const REBIRTH_FIRST_GOAL = 1000000; // 0.9.81 (antes 100.000)
const REBIRTH_GOAL_GROWTH = 1.25;

// Bônus ganhos a CADA Renascer.
const REBIRTH_BONUS = Object.freeze({
  coins: 0.01,        // +1% de ganho de moedas
  essence: 0.01,      // +1% de ganho de Essência
  rareHero: 0.2,      // 0.9.43: +0,2 ponto percentual em Raro, Lendário, Imortal e Arcano (sai do Comum)
  spinTicket: 0.005,  // +0,5 ponto percentual de giro da Roleta no baú de ouro
  coupon: 0.005,      // +0,5 ponto percentual de cupom nos blocos
  offlineHours: 2,    // 0.9.86: +2 horas no limite do progresso offline (24 h + 2 h por ponto)
});
const REBIRTH_RARE_HERO_RARITIES = Object.freeze(['Raro', 'Lendário', 'Imortal', 'Arcano']);

// Debuff pelo saldo de moedas em relação à meta (do maior para o menor).
// 0.9.63: começa só acima de 25% da meta (125%).
const REBIRTH_DEBUFFS = Object.freeze([
  { at: 5, cut: 0.8 },     // 500% da meta: -80%
  { at: 2, cut: 0.5 },     // 200% da meta: -50%
  { at: 1.25, cut: 0.2 },  // 125% da meta: -20%
]);

// Meta do próximo Renascer, depois de `count` Renasceres.
function rebirthGoal(count) {
  let goal = REBIRTH_FIRST_GOAL;
  for (let i = 0; i < count; i++) goal = Math.ceil(goal * REBIRTH_GOAL_GROWTH);
  return goal;
}

// Pontos de Renascer que o total da run vale, a partir de `count` Renasceres:
// a 1ª meta dá 1 ponto; somando a meta seguinte, 2; e assim por diante.
// Também devolve o progresso até o próximo ponto (0 a 1).
function rebirthPoints(total, count) {
  let points = 0;
  let need = 0;
  for (;;) {
    const goal = rebirthGoal(count + points);
    if (total + 1e-9 < need + goal) return { points, nextRatio: Math.max(0, (total - need) / goal) };
    need += goal;
    points++;
    if (points > 1000) return { points, nextRatio: 0 }; // proteção
  }
}

// Bônus totais com `count` Renasceres.
function rebirthBonuses(count) {
  const out = {};
  for (const [k, v] of Object.entries(REBIRTH_BONUS)) out[k] = v * count;
  return out;
}

// Corte de rendimento (0 a 0,8) para um saldo e uma meta.
function rebirthDebuff(coins, goal) {
  const ratio = coins / goal;
  for (const d of REBIRTH_DEBUFFS) if (ratio >= d.at) return d.cut;
  return 0;
}

// Raridade dos heróis: chances com o bônus do Renascer (em pontos
// percentuais, tirados do Comum, que não fica negativo). Usado por toda
// fonte que sorteia raridade (Loja, jaulas, Roleta, recompensas).
let rebirthRareHeroBonus = 0;
function effectiveRarityChances(extraPP = 0) {
  const add = rebirthRareHeroBonus + extraPP;
  if (!add) return RARITY_CHANCES;
  const list = RARITY_CHANCES.map((r) => ({ ...r }));
  let moved = 0;
  for (const r of list) {
    if (REBIRTH_RARE_HERO_RARITIES.includes(r.rarity)) {
      r.chance += add;
      moved += add;
    }
  }
  const comum = list.find((r) => r.rarity === 'Comum');
  comum.chance = Math.max(0, comum.chance - moved);
  return list;
}
