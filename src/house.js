// Casa: onde os heróis descansam e recarregam a Bateria (% da Bateria máxima por minuto).
// É comprada na Loja. Há 6 tiers (CasaTier01 ... CasaTier06) e o jogador pode
// comprar qualquer tier acima do que já tem, direto, pelo preço cheio.
// No código continua CasaTier01...06; o jogador vê o `name`.
// capacity: quantos heróis cabem na casa. cols x rows: tamanho da cena da
// aba Casa (6 linhas de altura).

const HOUSE_TIERS = Object.freeze([
  { id: 'CasaTier01', tier: 1, name: 'Quarto Comunitário', price: 50000, rechargePct: 0.01, capacity: 4, cols: 6 },
  { id: 'CasaTier02', tier: 2, name: 'Estúdio', price: 100000, rechargePct: 0.03, capacity: 6, cols: 10 },
  { id: 'CasaTier03', tier: 3, name: 'Apartamento', price: 250000, rechargePct: 0.05, capacity: 8, cols: 15 },
  { id: 'CasaTier04', tier: 4, name: 'Cobertura', price: 500000, rechargePct: 0.08, capacity: 10, cols: 20 },
  { id: 'CasaTier05', tier: 5, name: 'Mansão', price: 750000, rechargePct: 0.11, capacity: 12, cols: 25 },
  { id: 'CasaTier06', tier: 6, name: 'Ilha', price: 1000000, rechargePct: 0.15, capacity: 15, cols: 30 },
]);
const HOUSE_ROWS = 6;

// Upgrade da casa (0.9.8a): cada nível corta 1% do tempo de recarga na casa,
// até 50 níveis (-50% do tempo = recarga 2x mais rápida). O 1º custa 100
// moedas; depois 1000, 2000, 3000... (o nível atual x 1000).
const HOUSE_UPGRADE_MAX = 50;
const HOUSE_UPGRADE_TIME_CUT = 0.01;

function houseUpgradeCost(level) {
  return level <= 0 ? 100 : level * 1000;
}

function houseTierDef(tier) {
  return HOUSE_TIERS[tier - 1] || null;
}

class House {
  constructor() {
    this.tier = 0; // 0 = ainda não comprou nenhuma casa
    this.upgradeLevel = 0; // 0..50, vale para qualquer tier
  }

  get capacity() {
    return this.current ? this.current.capacity : 0;
  }

  // Tempo de recarga cortado em 1% por nível: a velocidade é 1 / (1 - corte).
  get speedMultiplier() {
    return 1 / (1 - HOUSE_UPGRADE_TIME_CUT * this.upgradeLevel);
  }

  get nextUpgradeCost() {
    return this.upgradeLevel >= HOUSE_UPGRADE_MAX ? null : houseUpgradeCost(this.upgradeLevel);
  }

  canUpgrade(wallet) {
    return this.owned && this.nextUpgradeCost !== null && wallet.coins >= this.nextUpgradeCost;
  }

  upgrade(wallet) {
    if (!this.owned || this.nextUpgradeCost === null || !wallet.spend(this.nextUpgradeCost)) return false;
    this.upgradeLevel++;
    return true;
  }

  get owned() {
    return this.tier > 0;
  }

  // Casa atual ({ id, tier, price, rechargePct }) ou null sem casa.
  get current() {
    return houseTierDef(this.tier);
  }

  // Recarga da casa (0.9.32): fração da Bateria máxima do herói por minuto.
  get rechargePct() {
    return this.current ? this.current.rechargePct : 0;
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
