// Parte da classe Game (src/game.js): Economia: Renascer, ganhos de moedas/Essência e debuff de rendimento.
// Os métodos entram em Game.prototype via mixIntoGame (mesma ordem de carregamento do index.html).

class GameEconomyPart {
  // ---------- Renascer (0.9.11) ----------
  get rebirthBonus() {
    return rebirthBonuses(this.rebirths);
  }

  get rebirthGoal() {
    return rebirthGoal(this.rebirths);
  }

  // Corte atual de rendimento pelo saldo (0, 0,2, 0,5 ou 0,8).
  get incomeDebuff() {
    return rebirthDebuff(this.wallet.coins, this.rebirthGoal);
  }

  get canRebirth() {
    return this.wallet.coins + 1e-9 >= this.rebirthGoal;
  }

  // Multiplicador de um ganho: o debuff corta só a base; os bônus de
  // porcentagem (habilidades e Renascer) somam por fora, sem corte.
  gainMultiplier(percentBonus = 0) {
    return Math.max(0, 1 - this.incomeDebuff) + percentBonus;
  }

  // Ganho de moedas (baús usam damageAt; aqui: recompensas e Roleta).
  // Retorna o valor que entrou na carteira.
  earnCoins(base) {
    const coins = Math.round(base * this.gainMultiplier(this.rebirthBonus.coins) * 100) / 100;
    this.wallet.add(coins);
    return coins;
  }

  earnEssence(base) {
    const amount = Math.round(base * this.gainMultiplier(this.rebirthBonus.essence) * 100) / 100;
    this.essence.add(amount);
    return amount;
  }

  // O bônus de raridade de heróis vale para todo sorteio de raridade.
  applyRebirthGlobals() {
    rebirthRareHeroBonus = this.rebirthBonus.rareHero;
  }
}

mixIntoGame(GameEconomyPart);
