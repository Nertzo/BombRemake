// Loja de heróis.
//
// Um botão "Compra": cada herói custa SHOP_HERO_PRICE moedas e a raridade é
// sorteada com a tabela RARITY_CHANCES (heroes.js). Ao lado, um seletor de
// quantidade (x1, x10, x15) compra vários de uma vez, pelo preço proporcional.

const SHOP_HERO_PRICE = 10;
const SHOP_QUANTITIES = Object.freeze([1, 10, 15]);

class Shop {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.quantity = SHOP_QUANTITIES[0];
  }

  get price() {
    return SHOP_HERO_PRICE * this.quantity;
  }

  // Alterna x1 -> x10 -> x15 -> x1.
  cycleQuantity() {
    const i = SHOP_QUANTITIES.indexOf(this.quantity);
    this.quantity = SHOP_QUANTITIES[(i + 1) % SHOP_QUANTITIES.length];
    return this.quantity;
  }

  // Cobra e sorteia `quantity` heróis. Retorna a lista de dados, ou null sem saldo.
  buy(wallet, quantity = this.quantity) {
    if (!wallet.spend(SHOP_HERO_PRICE * quantity)) return null;
    return Array.from({ length: quantity }, () => randomHeroData(this.rng));
  }
}
