// Parte da classe Game (src/game.js): Heróis: Banco, Depósito, compras da Loja, jaulas e alocação.
// Os métodos entram em Game.prototype via mixIntoGame (mesma ordem de carregamento do index.html).

class GameRosterPart {
  get reserveHeroes() {
    return this.heroes.filter((h) => h.location === HeroLocation.RESERVA);
  }

  get isMapFull() {
    return this.mapHeroes.length >= MAP_ACTIVE_LIMIT;
  }

  get isHeroLimitReached() {
    return this.heroes.length >= HERO_LIMIT;
  }

  // Adiciona um herói ao Banco de Heróis: vai trabalhar no mapa se houver
  // vaga entre os 10 ativos, senão fica em Descanso. Retorna null se o Banco
  // já tiver 15.
  addHero(hero) {
    if (this.isHeroLimitReached) return null;
    const toMap = !this.isMapFull;
    this.heroes.push(hero);
    hero.location = toMap ? HeroLocation.MAPA : HeroLocation.RESERVA;
    hero.autoRest = !toMap; // sem vaga: espera em Descanso e entra sozinho quando abrir vaga
    if (toMap) this.placeHeroRandomly(hero);
    return hero;
  }

  // Botão "Descanso": tira o herói do mapa (ou da casa) e ele descansa fora
  // do mapa, liberando a vaga dele entre os 10 ativos.
  // auto = true: foi descansar sozinho (Bateria esgotada). Esse herói volta a
  // trabalhar sozinho quando a Bateria encher e houver vaga no mapa; quem o
  // jogador manda descansar pelo botão fica descansando até clicar em Trabalho.
  // Descanso automático (Bateria esgotada): Casa se houver, senão Descanso.
  restAutomatically(hero) {
    // Favorito (0.9.62): entra na casa mesmo cheia, tirando um não favorito.
    if (hero.houseFavorite && this.sendFavoriteToHouse(hero)) {
      hero.state = 'trabalhando';
      return;
    }
    if (this.hasHouseRoom) {
      this.sendToHouse(hero, true);
      hero.state = 'trabalhando';
    } else {
      this.sendToReserve(hero, true);
    }
  }

  sendToReserve(hero, auto = false) {
    if (!this.heroes.includes(hero) || hero.location === HeroLocation.RESERVA) return false;
    releaseFocus(hero);
    Object.assign(hero, { autoRest: auto, location: HeroLocation.RESERVA, moveTo: null, progress: 0, path: [], plan: null, idle: false, waitingBomb: false });
    return true;
  }

  // Liberta o próximo herói das jaulas quebradas: ele entra na lista de
  // heróis e vai trabalhar no mapa. Retorna o herói, ou null se não houver.
  // Liberta todos os heróis das jaulas de uma vez: os primeiros vão para o
  // mapa enquanto houver vaga na aba Heróis, o restante vai para o Depósito.
  // Se o Depósito também encher, os que sobrarem continuam presos.
  // Retorna a lista de { hero, place }.
  releaseAllCagedHeroes() {
    const results = [];
    while (this.cagedHeroes.length && this.freeHeroSlots > 0) {
      results.push(this.grantHero(this.cagedHeroes.shift()));
    }
    return results;
  }

  get isDepotFull() {
    return this.depot.length >= DEPOT_LIMIT;
  }

  // Vagas livres somando a aba Heróis e o Depósito.
  get freeHeroSlots() {
    return Math.max(0, HERO_LIMIT - this.heroes.length) + Math.max(0, DEPOT_LIMIT - this.depot.length);
  }

  // Guarda um herói no Depósito. Retorna false se estiver cheio.
  addToDepot(hero) {
    if (this.isDepotFull) return false;
    Object.assign(hero, { location: HeroLocation.DEPOSITO, moveTo: null, progress: 0, path: [], plan: null, idle: false, waitingBomb: false });
    this.depot.push(hero);
    this.trainer.arrivals++;
    return true;
  }

  // Entrega um herói novo: aba Heróis (mapa) se houver vaga, senão Depósito.
  // Com os dois cheios, espera em "Libertar" para não se perder.
  // Retorna { hero, place } (place: HeroPlace).
  grantHero(data) {
    const hero = createHero(data);
    const place = this.addHero(hero) ? HeroPlace.HEROIS : this.addToDepot(hero) ? HeroPlace.DEPOSITO : null;
    if (place) {
      this.stats.heroesObtained++;
      this.stats.heroesByRarity[hero.rarity] = (this.stats.heroesByRarity[hero.rarity] || 0) + 1;
      return { hero, place };
    }
    this.cagedHeroes.push(data);
    return { hero, place: HeroPlace.LIBERTAR };
  }

  // Compra na Loja (x1, x10, x15, x30, x50 ou x100).
  // - { error: 'depot_full' }: sem nenhuma vaga (nada é cobrado);
  // - { error: 'no_coins' }: sem saldo;
  // - { results: [{ hero, place }] }: todos couberam;
  // - { pending: true }: passou do espaço livre; os heróis sorteados ficam em
  //   pendingPurchase até o jogador escolher quais excluir (resolvePendingPurchase).
  buyShopHeroes(quantity = this.shop.quantity) {
    if (this.pendingPurchase) return { error: 'pending' };
    const free = this.freeHeroSlots;
    if (free === 0) return { error: 'depot_full' };
    const list = this.shop.buy(this.wallet, quantity);
    if (!list) return { error: 'no_coins' };
    if (list.length <= free) return { results: list.map((data) => this.grantHero(data)) };
    this.pendingPurchase = list;
    return { pending: true };
  }

  // Conclui a compra pendente: `discard` são os índices dos heróis que o
  // jogador quer excluir. O restante precisa caber nas vagas livres.
  resolvePendingPurchase(discard) {
    const list = this.pendingPurchase;
    if (!list) return null;
    const drop = new Set(discard);
    const keep = list.filter((_, i) => !drop.has(i));
    if (keep.length > this.freeHeroSlots) return null;
    this.pendingPurchase = null;
    return keep.map((data) => this.grantHero(data));
  }

  // Alocar num espaço vazio: o herói sai do Depósito e entra no Banco de
  // Heróis (no mapa se houver vaga entre os 10, senão na Reserva).
  // Só quando o Banco tem vaga.
  allocateFromDepot(hero) {
    const idx = this.depot.indexOf(hero);
    if (idx === -1 || this.isHeroLimitReached) return false;
    this.depot.splice(idx, 1);
    hero.keepInDepot = false;
    hero.thinkCooldown = 0;
    hero.state = 'trabalhando';
    this.addHero(hero);
    if (hero.location === HeroLocation.MAPA && !hasEnergyForBomb(hero)) this.sendToReserve(hero);
    return true;
  }

  // Herói do Depósito com o maior Tier (raridade). Empate: o de mais
  // atributos (Poder + Velocidade + Estamina); depois, o mais antigo.
  bestDepotHero() {
    const total = (h) => heroStat(h, 'poder') + heroStat(h, 'velocidade') + heroStat(h, 'estamina');
    let best = null;
    for (const h of this.depot) {
      if (h.keepInDepot) continue; // depositado pelo jogador: só sai pelo Alocar (0.9.90)
      if (!best) { best = h; continue; }
      const d = Rarity.indexOf(h.rarity) - Rarity.indexOf(best.rarity) || total(h) - total(best) || best.id - h.id;
      if (d > 0) best = h;
    }
    return best;
  }

  // 0.9.3v: com vaga no Banco de Heróis, aloca do Depósito o herói de maior
  // Tier. Desde a 0.9.91 só o Treinador chama isto (não roda mais sozinho).
  // Retorna os heróis alocados.
  autoAllocateFromDepot() {
    const moved = [];
    while (!this.isHeroLimitReached && this.depot.length) {
      const hero = this.bestDepotHero();
      if (!this.allocateFromDepot(hero)) break;
      moved.push(hero);
    }
    if (moved.length) {
      const names = moved.map((h) => `${h.name} (${h.rarity})`).join(', ');
      this.pushEvent(`Vaga no Banco de Heróis: ${names} ${moved.length > 1 ? 'saíram' : 'saiu'} do Depósito de Heróis.`);
    }
    return moved;
  }

  // Alocar no lugar de um herói ativo (troca): o herói do Depósito assume o
  // lugar dele (no mapa, na mesma célula, ou na casa) e o herói ativo vai
  // para o Depósito, na mesma posição da lista.
  swapWithDepot(depotHero, activeHero) {
    const di = this.depot.indexOf(depotHero);
    const ai = this.heroes.indexOf(activeHero);
    if (di === -1 || ai === -1) return false;
    const { location, x, y } = activeHero;
    Object.assign(activeHero, { location: HeroLocation.DEPOSITO, moveTo: null, progress: 0, path: [], plan: null, idle: false, waitingBomb: false });
    this.depot[di] = activeHero;
    this.heroes[ai] = depotHero;
    Object.assign(depotHero, { location, moveTo: null, progress: 0, path: [], plan: null, idle: false, waitingBomb: false, thinkCooldown: 0 });
    depotHero.state = 'trabalhando';
    if (location === HeroLocation.MAPA) {
      depotHero.x = x;
      depotHero.y = y;
      // Célula com objeto (o herói que saiu atravessava blocos): vai para outra vazia.
      if (!this.map.isEmpty(x, y)) this.placeHeroRandomly(depotHero);
    }
    return true;
  }

  // Depositar (0.9.90): leva um herói do Banco para o Depósito. Ele fica
  // marcado (keepInDepot) para não voltar sozinho ao Banco nem pelo
  // Treinador; sai do Depósito só pelo Alocar. Retorna true se foi.
  depositHero(hero) {
    const idx = this.heroes.indexOf(hero);
    if (idx === -1 || this.isDepotFull) return false;
    releaseFocus(hero);
    this.heroes.splice(idx, 1);
    hero.state = 'trabalhando';
    this.addToDepot(hero);
    hero.keepInDepot = true;
    return true;
  }

  // Recicla um herói do Depósito (0.9.87): sai do jogo e vira moedas e
  // Essência pela raridade. Retorna { coins, essence } ou null.
  recycleDepotHero(hero) {
    if (!this.depot.includes(hero)) return null;
    const reward = heroRecycleReward(hero);
    this.deleteDepotHero(hero);
    if (reward.coins) this.wallet.add(reward.coins);
    if (reward.essence) this.essence.add(reward.essence);
    return reward;
  }

  // Exclui um herói do Depósito de vez.
  deleteDepotHero(hero) {
    const idx = this.depot.indexOf(hero);
    if (idx === -1) return false;
    this.depot.splice(idx, 1);
    hero.location = null;
    this.returnHeroItems(hero);
    this.stats.heroesDeleted++;
    return true;
  }

  // Laboratório · Fusão: o herói da direita é destruído e o da esquerda recebe
  // o Poder, a Velocidade e a Estamina dele (valores efetivos), guardados como
  // bônus separado dos atributos base.
  // Os dois heróis podem estar na aba Heróis ou no Depósito.
  ownsHero(hero) {
    return this.heroes.includes(hero) || this.depot.includes(hero);
  }

  // Tira um herói do jogo (destruído na Fusão ou na Evolução).
  removeOwnedHero(hero) {
    releaseFocus(hero);
    const list = this.heroes.includes(hero) ? this.heroes : this.depot;
    const i = list.indexOf(hero);
    if (i !== -1) list.splice(i, 1);
    hero.location = null;
    this.returnHeroItems(hero);
  }
}

mixIntoGame(GameRosterPart);
