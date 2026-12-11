// Loja rotativa de heróis.
//
// - Sempre mostra SHOP_SIZE heróis com raridade aleatória.
// - Botão de rolagem troca os heróis. Com rolagem gratuita, não custa nada;
//   depois, cada rolagem custa 5 moedas a mais que a anterior (5, 10, 15, ...).
// - A cada 1 hora: a loja atualiza sozinha, o custo volta a 5 e o jogador
//   ganha 1 rolagem gratuita. Rolagens gratuitas não acumulam (máximo 1).

const SHOP_SIZE = 5;
const SHOP_REFRESH_SECONDS = 60 * 60;
const SHOP_REROLL_COST_STEP = 5;
const SHOP_MAX_FREE_ROLLS = 1;

class Shop {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.offers = [];
    this.freeRolls = SHOP_MAX_FREE_ROLLS; // a primeira rolagem é gratuita
    this.paidRolls = 0;                   // rolagens pagas desde o último reset
    this.timeToRefresh = SHOP_REFRESH_SECONDS;
    this.restock();
  }

  restock() {
    this.offers = Array.from({ length: SHOP_SIZE }, () => randomHeroData(this.rng));
  }

  // Compra a oferta da posição index. A vaga fica vazia ("Vendido") até a
  // próxima rolagem ou atualização. Retorna os dados do herói, ou null.
  buy(index, wallet) {
    const offer = this.offers[index];
    if (!offer || !wallet.spend(rarityPrice(offer.rarity))) return null;
    this.offers[index] = null;
    return offer;
  }

  // Custo da próxima rolagem (0 se houver rolagem gratuita).
  get rerollCost() {
    return this.freeRolls > 0 ? 0 : (this.paidRolls + 1) * SHOP_REROLL_COST_STEP;
  }

  // Rola a loja. Retorna true se conseguiu (gratuita ou com saldo).
  reroll(wallet) {
    if (this.freeRolls > 0) {
      this.freeRolls--;
    } else {
      if (!wallet.spend(this.rerollCost)) return false;
      this.paidRolls++;
    }
    this.restock();
    return true;
  }

  // Atualização automática a cada 1 hora de jogo.
  update(dt) {
    this.timeToRefresh -= dt;
    while (this.timeToRefresh <= 0) {
      this.timeToRefresh += SHOP_REFRESH_SECONDS;
      this.restock();
      this.paidRolls = 0;
      this.freeRolls = Math.min(SHOP_MAX_FREE_ROLLS, this.freeRolls + 1);
    }
  }
}
