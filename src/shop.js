// Loja de heróis.
//
// Um botão "Compra": cada herói custa SHOP_HERO_PRICE moedas e a raridade é
// sorteada com a tabela RARITY_CHANCES (heroes.js). Ao lado, um seletor de
// quantidade (x1, x10, x15, x30, x50, x100) compra vários de uma vez, pelo preço proporcional.

const SHOP_HERO_PRICE = 100; // 0.9.13 (antes 10)
const SHOP_QUANTITIES = Object.freeze([1, 10, 15, 30, 50, 100]); // 0.9.88: +x30, x50 e x100

// Cupons de desconto: caem dos Objeto_Destrutivo (0,1% por bloco destruído)
// e valem só para a compra de heróis. Um cupom por compra (qualquer quantidade).
const COUPON_DROP_CHANCE = 0.001;
const COUPONS = Object.freeze([
  { discount: 5, chance: 80 },
  { discount: 10, chance: 15 },
  { discount: 15, chance: 4.85 },
  { discount: 50, chance: 0.15 },
]);

function emptyCoupons() {
  return Object.fromEntries(COUPONS.map((c) => [c.discount, 0]));
}

// Sorteia o desconto de um cupom (5, 10, 15 ou 50) pela tabela COUPONS.
function rollCoupon(rng = Math.random) {
  const total = COUPONS.reduce((s, c) => s + c.chance, 0);
  let r = rng() * total;
  for (const c of COUPONS) {
    if (r < c.chance) return c.discount;
    r -= c.chance;
  }
  return COUPONS[0].discount;
}

class Shop {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.quantity = SHOP_QUANTITIES[0];
    this.coupons = emptyCoupons(); // { 5: qtd, 10: qtd, 15: qtd, 50: qtd }
    this.selectedCoupon = 0;       // desconto escolhido para a próxima compra (0 = nenhum)
  }

  get basePrice() {
    return SHOP_HERO_PRICE * this.quantity;
  }

  // Desconto que vale na próxima compra (0 se o cupom escolhido acabou).
  get activeDiscount() {
    return this.coupons[this.selectedCoupon] > 0 ? this.selectedCoupon : 0;
  }

  get price() {
    return Math.round(this.basePrice * (100 - this.activeDiscount)) / 100;
  }

  addCoupon(discount) {
    this.coupons[discount] = (this.coupons[discount] || 0) + 1;
  }

  selectCoupon(discount) {
    this.selectedCoupon = this.coupons[discount] > 0 ? discount : 0;
  }

  // Alterna x1 -> x10 -> x15 -> x30 -> x50 -> x100 -> x1.
  cycleQuantity() {
    const i = SHOP_QUANTITIES.indexOf(this.quantity);
    this.quantity = SHOP_QUANTITIES[(i + 1) % SHOP_QUANTITIES.length];
    return this.quantity;
  }

  // Cobra e sorteia `quantity` heróis. Retorna a lista de dados, ou null sem saldo.
  // Com um cupom escolhido, aplica o desconto e gasta 1 cupom.
  buy(wallet, quantity = this.quantity) {
    const discount = this.activeDiscount;
    const price = Math.round(SHOP_HERO_PRICE * quantity * (100 - discount)) / 100;
    if (!wallet.spend(price)) return null;
    if (discount) {
      this.coupons[discount]--;
      if (this.coupons[discount] <= 0) this.selectedCoupon = 0;
    }
    return Array.from({ length: quantity }, () => randomHeroData(this.rng));
  }
}
