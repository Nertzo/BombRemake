// Parte da classe Game (src/game.js): Casa e Energia: compra/upgrade da Casa, descanso, trabalho e recarga.
// Os métodos entram em Game.prototype via mixIntoGame (mesma ordem de carregamento do index.html).

class GameHousePart {
  buyHouse(tier) {
    return this.house.buy(tier, this.wallet);
  }

  get houseHeroes() {
    return this.heroes.filter((h) => h.location === HeroLocation.CASA);
  }

  // Cada casa tem um limite de heróis (Quarto Comunitário 4 ... Ilha 15).
  get hasHouseRoom() {
    return this.house.owned && this.houseHeroes.length < this.house.capacity;
  }

  // Heróis além do limite da casa voltam para o Descanso (ex.: saves antigos).
  fitHouseCapacity() {
    const extra = this.houseHeroes.slice(this.house.capacity);
    for (const h of extra) this.sendToReserve(h, h.autoRest);
  }

  // ---------- Heróis favoritos (0.9.62) ----------
  // Até o limite da casa. Quando um favorito cansa, ele entra na casa; se ela
  // estiver cheia, sai o herói NÃO favorito com mais Bateria (em %), que vai
  // para o Descanso. Um favorito nunca tira outro favorito.
  get houseFavorites() {
    return this.heroes.filter((h) => h.houseFavorite);
  }

  toggleHouseFavorite(hero) {
    if (!this.heroes.includes(hero)) return false;
    if (hero.houseFavorite) { hero.houseFavorite = false; return true; }
    if (this.houseFavorites.length >= this.house.capacity) return false;
    hero.houseFavorite = true;
    return true;
  }

  // Herói da casa que sai para dar lugar a um favorito (ou null).
  houseEvictionCandidate() {
    let best = null;
    for (const h of this.houseHeroes) {
      if (h.houseFavorite) continue;
      const pct = h.energy / heroMaxEnergy(h);
      if (!best || pct > best.pct) best = { h, pct };
    }
    return best ? best.h : null;
  }

  // Favorito cansado: entra na casa, tirando um não favorito se precisar.
  sendFavoriteToHouse(hero) {
    if (!this.house.owned || !hero.houseFavorite || hero.location === HeroLocation.CASA) return false;
    if (!this.hasHouseRoom) {
      const out = this.houseEvictionCandidate();
      if (!out) return false;
      this.sendToReserve(out, true); // descansa fora e volta ao mapa sozinho
    }
    return this.sendToHouse(hero, true);
  }

  // Mais favoritos que vagas (ex.: saves antigos): desmarca os excedentes.
  fitHouseFavorites() {
    const favs = this.houseFavorites;
    for (const h of favs.slice(this.house.capacity)) h.houseFavorite = false;
  }

  upgradeHouse() {
    return this.house.upgrade(this.wallet);
  }

  // Só é possível alocar heróis na casa depois de comprá-la.
  // auto = true: foi descansar sozinho (Bateria esgotada). Como no Descanso,
  // volta sozinho ao mapa com a Bateria 100% (se houver vaga), e o botão
  // Trabalho manda trabalhar antes disso.
  sendToHouse(hero, auto = false) {
    if (!this.hasHouseRoom || hero.location === HeroLocation.CASA) return false;
    releaseFocus(hero);
    hero.location = HeroLocation.CASA;
    hero.autoRest = auto;
    Object.assign(hero, { moveTo: null, progress: 0, path: [], plan: null, idle: false, waitingBomb: false });
    return true;
  }

  // Botão "Trabalho": o herói vai trabalhar no mapa (máx. 10). Basta ter
  // Energia para 1 bomba; não precisa esperar a Bateria encher.
  canSendToMap(hero) {
    return this.heroes.includes(hero) && hero.location !== HeroLocation.MAPA && !this.isMapFull && hasEnergyForBomb(hero);
  }

  sendToMap(hero) {
    if (!this.canSendToMap(hero)) return false;
    hero.location = HeroLocation.MAPA;
    hero.state = 'trabalhando';
    hero.autoRest = false;
    hero.thinkCooldown = 0;
    this.placeHeroRandomly(hero);
    return true;
  }

  // Energia recarregada por minuto. Passiva só descansando: 0,5 no Descanso,
  // a taxa do tier na Casa, 0 trabalhando no mapa. As habilidades de recarga
  // (Restauração, Regeneração Aprimorada/Master) valem em qualquer lugar, e a
  // Regeneração Acelerada multiplica o total.
  // location: onde calcular (padrão: onde o herói está). Na Casa (0.9.32) a
  // recarga é uma % da Bateria máxima do herói por minuto.
  energyPerMinute(hero, location = hero.location) {
    let base = 0;
    if (location === HeroLocation.CASA) base = this.house.rechargePct * heroMaxEnergy(hero);
    else if (location === HeroLocation.RESERVA) base = REST_RECHARGE_PCT * heroMaxEnergy(hero);
    const a = hero.abilities;
    const extra = (a.has(Ability.RESTAURACAO) ? ABILITY_VALUES.restauracaoPorMinuto : 0)
      + (a.has(Ability.REGEN_APRIMORADA) ? ABILITY_VALUES.regenAprimoradaPorMinuto : 0)
      + (a.has(Ability.REGEN_MASTER) ? ABILITY_VALUES.regenMasterPorMinuto : 0);
    // Regeneração Acelerada: +50% sobre tudo (mapa/Descanso/Casa + habilidades).
    // Upgrade da casa: na casa, o tempo de recarga cai 1% por nível.
    const houseSpeed = location === HeroLocation.CASA ? this.house.speedMultiplier : 1;
    // Artefatos (0.9.48): recarga X% mais rápida.
    return (base + extra) * heroRegenMultiplier(hero) * houseSpeed * (1 + heroArtifactValue(hero, ArtifactPower.RECARGA) / 100);
  }

  regenEnergy(hero, dt) {
    const perMinute = this.energyPerMinute(hero);
    hero.energy = Math.min(heroMaxEnergy(hero), hero.energy + (perMinute / 60) * dt);
  }
}

mixIntoGame(GameHousePart);
