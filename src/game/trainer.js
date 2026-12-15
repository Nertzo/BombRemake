// Parte da classe Game (src/game.js): Treinador: trocas automáticas entre Depósito, Banco e mapa.
// Os métodos entram em Game.prototype via mixIntoGame (mesma ordem de carregamento do index.html).

class GameTrainerPart {
  // ---------- Treinador (0.9.14) ----------
  buyTrainer() {
    if (this.trainer.owned || !this.wallet.spend(TRAINER_PRICE)) return false;
    this.trainer.owned = true;
    this.trainer.active = true;
    this.trainer.pending = true; // valida o Depósito logo ao contratar
    return true;
  }

  // Pede uma validação no próximo quadro (ex.: filtros mudaram).
  requestTrainerCheck() {
    this.trainer.pending = true;
  }

  // 1) Vaga no mapa + herói descansando (Descanso ou Casa) com a Bateria
  //    100%: vai trabalhar, mesmo que o jogador o tenha mandado descansar.
  // 2) O melhor herói do Depósito (por status) troca de lugar com o pior do
  //    Banco, se for mais forte. Não olha a Energia: não troca um herói
  //    cansado por um descansado.
  runTrainer(dt) {
    const t = this.trainer;
    if (!t.owned || !t.active) return;
    for (const hero of [...this.houseHeroes, ...this.reserveHeroes]) {
      if (this.isMapFull) break;
      if (isBatteryFull(hero)) this.sendToMap(hero);
    }
    // 0.9.91: vaga no Banco: só o Treinador traz heróis do Depósito sozinho —
    // os melhores que passam nos filtros e que o jogador não guardou
    // (Depositar). Olha a cada 2 segundos.
    t.fillClock = (t.fillClock || 0) - dt;
    if (!this.isHeroLimitReached && t.fillClock <= 0) {
      t.fillClock = 2;
      const pool = this.depot.filter((h) => !h.keepInDepot && trainerAccepts(t.filters, h))
        .sort((a, b) => heroPower(b) - heroPower(a));
      for (const hero of pool) {
        if (this.isHeroLimitReached) break;
        if (!this.allocateFromDepot(hero)) break;
        t.swaps++;
        this.pushEvent(`Treinador: ${hero.name} (${hero.rarity}) saiu do Depósito para a vaga no Banco.`);
      }
    }
    if (!t.pending && t.arrivals < t.batch) return;
    t.pending = false;
    t.arrivals = 0;
    t.checks = (t.checks || 0) + 1;
    // Só os heróis do Depósito que passam nos filtros, ordenados uma vez.
    const pool = this.depot.filter((h) => !h.keepInDepot && trainerAccepts(t.filters, h))
      .sort((a, b) => heroPower(b) - heroPower(a));
    for (const best of pool) {
      if (!this.heroes.length) break;
      const worst = this.heroes.reduce((a, h) => (heroPower(h) < heroPower(a) ? h : a));
      if (heroPower(best) <= heroPower(worst)) break;
      if (!this.swapWithDepot(best, worst)) break;
      t.swaps++;
      this.pushEvent(`Treinador: ${best.name} (${best.rarity}) entrou no Banco no lugar de ${worst.name} (${worst.rarity}), que foi para o Depósito.`);
    }
  }
}

mixIntoGame(GameTrainerPart);
