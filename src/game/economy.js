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

  // Corte atual de rendimento (0, 0,2, 0,5 ou 0,8). 0.9.63: pela faixa do
  // total de moedas ganhas na run (desde o último Renascer), a partir de 125%
  // da meta.
  get incomeDebuff() {
    return rebirthDebuff(this.coinsSinceRebirth, this.rebirthGoal);
  }

  // 0.9.63: pontos que o Renascer daria agora (0 = ainda não pode).
  get rebirthPointsNow() {
    return rebirthPoints(this.coinsSinceRebirth, this.rebirths);
  }

  // Renascer liberado: o total da run chegou na meta (não custa moedas).
  get canRebirth() {
    return this.coinsSinceRebirth + 1e-9 >= this.rebirthGoal;
  }

  // Multiplicador de um ganho: o debuff corta só a base; os bônus de
  // porcentagem (habilidades e Renascer) somam por fora, sem corte.
  gainMultiplier(percentBonus = 0) {
    return Math.max(0, 1 - this.incomeDebuff) + percentBonus;
  }

  // Ganho de moedas (baús usam damageAt; aqui: recompensas e Roleta).
  // Retorna o valor que entrou na carteira.
  // extra: bônus em fração (Artefatos), soma por fora do debuff como as habilidades.
  earnCoins(base, extra = 0) {
    const coins = Math.round(base * this.gainMultiplier(this.rebirthBonus.coins + extra) * 100) / 100;
    this.wallet.add(coins);
    return coins;
  }

  earnEssence(base, extra = 0) {
    const amount = Math.round(base * this.gainMultiplier(this.rebirthBonus.essence + extra) * 100) / 100;
    this.essence.add(amount);
    return amount;
  }

  // O bônus de raridade de heróis vale para todo sorteio de raridade.
  applyRebirthGlobals() {
    rebirthRareHeroBonus = this.rebirthBonus.rareHero;
  }
}

mixIntoGame(GameEconomyPart);
