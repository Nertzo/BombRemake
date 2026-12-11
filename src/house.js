// Casa: onde os heróis descansam e recarregam a Bateria (Energia por minuto).
// É comprada na Loja. Há 6 tiers (CasaTier01 ... CasaTier06) e o jogador pode
// comprar qualquer tier acima do que já tem, direto, pelo preço cheio.

const HOUSE_TIERS = Object.freeze([
  { id: 'CasaTier01', tier: 1, price: 500, energyPerMinute: 2 },
  { id: 'CasaTier02', tier: 2, price: 2500, energyPerMinute: 5 },
  { id: 'CasaTier03', tier: 3, price: 5500, energyPerMinute: 8 },
  { id: 'CasaTier04', tier: 4, price: 9500, energyPerMinute: 11 },
  { id: 'CasaTier05', tier: 5, price: 15000, energyPerMinute: 14 },
  { id: 'CasaTier06', tier: 6, price: 22000, energyPerMinute: 17 },
]);

function houseTierDef(tier) {
  return HOUSE_TIERS[tier - 1] || null;
}

class House {
  constructor() {
    this.tier = 0; // 0 = ainda não comprou nenhuma casa
  }

  get owned() {
    return this.tier > 0;
  }

  // Casa atual ({ id, tier, price, energyPerMinute }) ou null sem casa.
  get current() {
    return houseTierDef(this.tier);
  }

  get energyPerMinute() {
    return this.current ? this.current.energyPerMinute : 0;
  }

  // Só dá para comprar um tier maior que o atual.
  canBuy(tier, wallet) {
    const def = houseTierDef(tier);
    return !!def && tier > this.tier && wallet.coins >= def.price;
  }

  // Compra o tier escolhido. Retorna true se comprou.
  buy(tier, wallet) {
    const def = houseTierDef(tier);
    if (!def || tier <= this.tier || !wallet.spend(def.price)) return false;
    this.tier = tier;
    return true;
  }
}
