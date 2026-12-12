// Carteira do jogador.
// O saldo é guardado em centésimos (inteiro) para não acumular erro de
// arredondamento: 0,01 moeda = 1 centésimo.

// Cor provisória da Essência (0.9.10): azul.
const ESSENCE_COLOR = '#3fa9ff';

class Wallet {
  constructor(coins = 0) {
    this.cents = Math.round(coins * 100);
  }

  get coins() {
    return this.cents / 100;
  }

  add(coins) {
    this.cents += Math.round(coins * 100);
    if (this.onAdd && coins > 0) this.onAdd(coins); // estatísticas (0.9.34)
  }

  // Tira moedas se houver saldo. Retorna true se conseguiu.
  spend(coins) {
    const c = Math.round(coins * 100);
    if (c > this.cents) return false;
    this.cents -= c;
    if (this.onSpend && c > 0) this.onSpend(coins);
    return true;
  }

  format() {
    return this.coins.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
}
