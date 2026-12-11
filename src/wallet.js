// Carteira do jogador.
// O saldo é guardado em centésimos (inteiro) para não acumular erro de
// arredondamento: 0,01 moeda = 1 centésimo.

class Wallet {
  constructor(coins = 0) {
    this.cents = Math.round(coins * 100);
  }

  get coins() {
    return this.cents / 100;
  }

  add(coins) {
    this.cents += Math.round(coins * 100);
  }

  // Tira moedas se houver saldo. Retorna true se conseguiu.
  spend(coins) {
    const c = Math.round(coins * 100);
    if (c > this.cents) return false;
    this.cents -= c;
    return true;
  }

  format() {
    return this.coins.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
}
