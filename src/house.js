// Casa: onde os heróis descansam e recuperam estamina.
// É comprada com moedas e tem 3 tiers, comprados em ordem (1 -> 2 -> 3).

const HOUSE_TIERS = Object.freeze([
  { tier: 1, price: 500, staminaPerMinute: 1 }, // compra da casa
  { tier: 2, price: 1000, staminaPerMinute: 2 },
  { tier: 3, price: 5000, staminaPerMinute: 5 },
]);

class House {
  constructor() {
    this.tier = 0; // 0 = ainda não comprou a casa
  }

  get owned() {
    return this.tier > 0;
  }

  // Tier atual ({ tier, price, staminaPerMinute }) ou null sem casa.
  get current() {
    return HOUSE_TIERS[this.tier - 1] || null;
  }

  // Próxima compra disponível, ou null se já está no tier máximo.
  get next() {
    return HOUSE_TIERS[this.tier] || null;
  }

  get staminaPerMinute() {
    return this.current ? this.current.staminaPerMinute : 0;
  }

  // Compra a próxima etapa (casa ou upgrade). Retorna true se comprou.
  buyNext(wallet) {
    const next = this.next;
    if (!next || !wallet.spend(next.price)) return false;
    this.tier = next.tier;
    return true;
  }
}
