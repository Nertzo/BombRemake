// Parte da classe Game (src/game.js): Combate no mapa: dano, bombas, explosões, chute e heróis travados.
// Os métodos entram em Game.prototype via mixIntoGame (mesma ordem de carregamento do index.html).

// Blocos (0.9.43): 1% de chance de soltar 0,01 moeda e 0,01 Essência.
const BLOCK_DROP_CHANCE = 0.01;
const BLOCK_DROP_AMOUNT = 0.01;

class GameCombatPart {
  // Dano em uma célula. Se destruir o objeto, as moedas dele vão para a carteira.
  // bomb: a bomba que causou o dano (Mais Ganho do dono: +10% de moedas no baú).
  damageAt(x, y, amount, bomb = null) {
    const result = this.map.damage(x, y, amount);
    if (result.destroyed) {
      const def = getObjectDef(result.object.type);
      // Artefatos (0.9.48) do herói dono da bomba.
      const owner = bomb ? bomb.owner : null;
      const art = (p) => heroArtifactValue(owner, p) / 100;
      const bonus = def.category === Category.BAU && bomb
        ? (bomb.coinBonus || 0) + art(ArtifactPower.MOEDA) + art(ArtifactPower.MOEDA_BAU) : 0;
      // Renascer (0.9.11): debuff corta a base; Mais Ganho e o bônus do
      // Renascer somam por fora.
      const coins = Math.round((def.coins || 0) * this.gainMultiplier(bonus + this.rebirthBonus.coins) * 100) / 100;
      if (coins > 0) {
        this.wallet.add(coins);
        this.recordIncome('coins', def.coins, bonus + this.rebirthBonus.coins);
        const text = `+${coins.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
        this.popups.push({ x, y, text, color: '#ffd84a', timer: COIN_POPUP_SECONDS });
        if (this.coinDrops.length < 40) this.coinDrops.push({ x, y });
        // Missão "Money! Money! Money!": moedas ganhas no mapa nesta semana.
        if (def.category === Category.BAU) this.trackMission(MissionCounter.MOEDAS, coins);
      }
      // Essência (0.9.10): todo baú dá entre 0,01 e 1,00.
      if (def.category === Category.BAU) {
        const essBase = (1 + Math.floor(this.rng() * 100)) / 100;
        const essExtra = art(ArtifactPower.ESSENCIA) + art(ArtifactPower.ESSENCIA_BAU);
        const essence = this.earnEssence(essBase, essExtra);
        this.recordIncome('essence', essBase, essExtra + this.rebirthBonus.essence);
        this.popups.push({ x, y: y - 0.35, text: `+${essence.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, color: ESSENCE_COLOR, timer: COIN_POPUP_SECONDS });
      }
      // Só o baú de ouro (BauTier03) tem chance de dar um giro extra da Roleta.
      if (result.object.type === WHEEL_SPIN_DROP_TYPE && this.rng() < WHEEL_SPIN_DROP_CHANCE + this.rebirthBonus.spinTicket + art(ArtifactPower.GIRO_OURO)) {
        this.wheel.extraSpins++;
        this.recordIncome('spins');
        this.popups.push({ x, y, text: '+1 Giro!', color: '#7ee8ff', timer: COIN_POPUP_SECONDS * 2, duration: COIN_POPUP_SECONDS * 2 });
        this.pushEvent('Um baú de ouro deu +1 giro na Roleta da Sorte!');
      }
      // Artefato (0.9.48): chance de 1 Perk de Upgrade em baú de Diamante ou Lendário.
      if ((result.object.type === ObjectType.BAU_TIER04 || result.object.type === ObjectType.BAU_TIER05)
        && art(ArtifactPower.PERK) > 0 && this.rng() < art(ArtifactPower.PERK)) {
        this.upgradePerks++;
        this.stats.perks++;
        this.recordIncome('perks');
        this.popups.push({ x, y: y - 0.7, text: '+1 Perk!', color: '#9cffb0', timer: COIN_POPUP_SECONDS * 2, duration: COIN_POPUP_SECONDS * 2 });
        this.pushEvent(`Artefato de ${owner.name}: +1 Perk de Upgrade grátis!`);
      }
      if (def.category === Category.DESTRUTIVO) {
        this.trackMission(MissionCounter.BLOCOS);
        this.stats.blocks++;
        this.recordIncome('blocks');
        // 0.9.43: 1% de chance de soltar 0,01 moeda e 0,01 Essência.
        if (this.rng() < BLOCK_DROP_CHANCE) {
          this.earnCoins(BLOCK_DROP_AMOUNT, art(ArtifactPower.MOEDA) + art(ArtifactPower.MOEDA_BLOCO));
          this.earnEssence(BLOCK_DROP_AMOUNT, art(ArtifactPower.ESSENCIA) + art(ArtifactPower.ESSENCIA_BLOCO));
          this.recordIncome('coins', BLOCK_DROP_AMOUNT, art(ArtifactPower.MOEDA) + art(ArtifactPower.MOEDA_BLOCO) + this.rebirthBonus.coins);
          this.recordIncome('essence', BLOCK_DROP_AMOUNT, art(ArtifactPower.ESSENCIA) + art(ArtifactPower.ESSENCIA_BLOCO) + this.rebirthBonus.essence);
          this.popups.push({ x, y, text: '+0,01', color: '#ffd84a', timer: COIN_POPUP_SECONDS, duration: COIN_POPUP_SECONDS });
        }
        // 0,1% de chance de cair um cupom de desconto para a Loja de heróis.
        if (this.rng() < COUPON_DROP_CHANCE + this.rebirthBonus.coupon) {
          const discount = rollCoupon(this.rng);
          this.shop.addCoupon(discount);
          this.stats.coupons++;
          this.recordIncome('coupons');
          this.popups.push({ x, y, text: `Cupom ${discount}%`, color: '#ff9cf0', timer: COIN_POPUP_SECONDS * 2, duration: COIN_POPUP_SECONDS * 2 });
          this.pushEvent(`Cupom de desconto encontrado: ${discount}% na compra de heróis (Loja)`);
        }
      }
      // Baú Vermelho (0.9.92): dá 1 Chave Vermelha (Modo Aventura).
      if (def.redKey) {
        // Artefato com Chave Rubi (1.0.6): chance de +1 chave extra.
        const keys = 1 + (art(ArtifactPower.CHAVE_RUBI) > 0 && this.rng() < art(ArtifactPower.CHAVE_RUBI) ? 1 : 0);
        this.redKeys = (this.redKeys || 0) + keys;
        this.stats.redKeys += keys;
        for (let k = 0; k < keys; k++) this.recordIncome('keys');
        this.popups.push({ x, y: y - 0.7, text: `+${keys} Chave${keys > 1 ? 's' : ''}!`, color: '#ff6a6a', timer: COIN_POPUP_SECONDS * 2, duration: COIN_POPUP_SECONDS * 2 });
        this.pushEvent(keys > 1 ? `Baú Vermelho: +2 Chaves Vermelhas (Artefato de ${owner.name})!` : 'Baú Vermelho: +1 Chave Vermelha para o Modo Aventura!');
      }
      if (def.category === Category.BAU) {
        this.trackMission(MissionCounter.BAUS);
        this.chestBreaks[result.object.type] = (this.chestBreaks[result.object.type] || 0) + 1;
        this.stats.chests[result.object.type] = (this.stats.chests[result.object.type] || 0) + 1;
        this.recordIncome('chest', result.object.type);
      }
      // Jaula: um herói preso fica esperando ser libertado na aba Heróis.
      // A raridade segue a mesma tabela da Loja.
      if (def.category === Category.JAULA) {
        this.trackMission(MissionCounter.JAULAS);
        this.stats.cages++;
        this.recordIncome('cages');
        // Artefato (0.9.48): +p.p. em Raro, Lendário, Imortal e Arcano nesta jaula.
        const rareBoost = heroArtifactValue(owner, ArtifactPower.JAULA_RARIDADE);
        this.cagedHeroes.push(randomHeroData(this.rng, rollRarity(this.rng, rareBoost)));
        this.popups.push({ x, y, text: '+1 Herói!', color: '#7ee8ff', timer: COIN_POPUP_SECONDS * 1.5, duration: COIN_POPUP_SECONDS * 1.5 });
      }
    }
    return result;
  }

  // Nasce numa célula vazia: nunca em parede, Objeto_Destrutivo, baú, jaula
  // ou bomba; e, se houver espaço, longe de outro herói.
  // Heróis do Banco que estão descansando (Descanso ou Casa) dormem no mapa
  // (0.9.41): só visual, não bloqueiam ninguém. Ficam onde estavam ao sair;
  // num mapa novo (ou se o lugar não estiver vazio) ganham uma célula vazia.
  get sleepingHeroes() {
    return this.heroes.filter((h) => h.location !== HeroLocation.MAPA);
  }

  sleepSpot(hero) {
    const ok = (x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0
      && x < this.map.cols && y < this.map.rows && this.map.isEmpty(x, y);
    if (hero.sleepMap === this.mapNumber && ok(hero.x, hero.y)) return hero;
    if (!ok(hero.x, hero.y)) {
      const busy = new Set([...this.heroes].filter((h) => h !== hero).map((h) => `${h.x},${h.y}`));
      const free = [];
      for (let y = 0; y < this.map.rows; y++) for (let x = 0; x < this.map.cols; x++) {
        if (this.map.isEmpty(x, y) && !busy.has(`${x},${y}`)) free.push({ x, y });
      }
      if (!free.length) return null;
      const cell = free[Math.floor(this.rng() * free.length)];
      hero.x = cell.x; hero.y = cell.y;
    }
    hero.sleepMap = this.mapNumber;
    return hero;
  }

  placeHeroRandomly(hero) {
    const taken = new Set(this.mapHeroes.filter((h) => h !== hero).map((h) => this.map.index(h.x, h.y)));
    const free = [];
    const alone = [];
    for (let y = 0; y < this.map.rows; y++) {
      for (let x = 0; x < this.map.cols; x++) {
        if (!this.map.isEmpty(x, y) || this.bombAt(x, y)) continue;
        free.push({ x, y });
        if (!taken.has(this.map.index(x, y))) alone.push({ x, y });
      }
    }
    const pool = alone.length ? alone : free;
    const cell = pool[Math.floor(this.rng() * pool.length)];
    Object.assign(hero, { x: cell.x, y: cell.y, moveTo: null, progress: 0, path: [], plan: null });
    hero.lastActivity = this.time;
  }

  // 1.0.8: herói no mapa dentro de um bloco/baú sem poder atravessar (perdeu
  // Atravessar Bloco por Re-Roll ou ao tirar um Artefato) vai para uma célula
  // livre. Antes ele ficava preso até o vigia de herói travado agir.
  unstickHero(hero) {
    if (hero.location !== HeroLocation.MAPA || hero.abilities.has(Ability.ATRAVESSAR_BLOCO)) return;
    const blocked = (x, y) => !!this.map.getObject(x, y);
    if (blocked(hero.x, hero.y) || (hero.moveTo && blocked(hero.moveTo.x, hero.moveTo.y))) this.placeHeroRandomly(hero);
  }

  // ---------- Vigia de herói travado (0.9.7v) ----------
  // Um herói no mapa, com Energia, que fica HERO_STUCK_SECONDS sem colocar
  // bomba enquanto ainda há baús ou jaulas é destravado: a IA dele
  // recomeça do zero (alvo, rota, reservas) e a contagem de bombas é
  // conferida com as bombas que estão de fato no mapa. Se travar de novo
  // logo em seguida e estiver parado, ele também muda de lugar no mapa.
  // Também é usado quando a IA de um herói dá erro.
  recoverHero(hero, reason) {
    const standing = !hero.moveTo && !hero.path.length; // parado de fato (não só indo e voltando)
    releaseFocus(hero);
    hero.activeBombs = this.bombs.filter((b) => b.owner === hero).length;
    this.resyncPendingDamage();
    Object.assign(hero, { moveTo: null, progress: 0, path: [], plan: null, idle: false, waitingBomb: false, thinkCooldown: 0 });
    if (hero.state === 'descansando' && hasEnergyForBomb(hero)) hero.state = 'trabalhando';
    const again = hero.lastRecovery !== undefined && this.time - hero.lastRecovery < HERO_STUCK_SECONDS * 3;
    if ((again && standing) || reason === 'erro') this.placeHeroRandomly(hero);
    hero.lastRecovery = this.time;
    hero.lastActivity = this.time;
    this.recoveries = (this.recoveries || 0) + 1;
  }

  checkStuckHero(hero) {
    if (hero.lastActivity === undefined) hero.lastActivity = this.time;
    // A contagem de bombas do herói tem que bater com as bombas dele no mapa
    // (se "achar" que tem bombas no chão que não existem, ele para de bombar).
    if (hero.activeBombs > 0) {
      let owned = 0;
      for (const b of this.bombs) if (b.owner === hero) owned++;
      if (owned !== hero.activeBombs) hero.activeBombs = owned;
    }
    if (this.resetTimer !== null || !hasEnergyForBomb(hero) || !this.hasPriorityLeft()) {
      hero.lastActivity = this.time;
      return;
    }
    if (this.time - hero.lastActivity > HERO_STUCK_SECONDS) this.recoverHero(hero, 'parado');
  }

  // ---------- Regras de passagem ----------

  bombAt(x, y) {
    return this.bombs.find((b) => b.x === x && b.y === y) || null;
  }

  // Bomba "sólida" na célula: bloqueia a passagem e pode ser chutada.
  // Bombas Fantasma (0.9.44) não contam: qualquer herói atravessa.
  solidBombAt(x, y) {
    return this.bombs.find((b) => b.x === x && b.y === y && !b.ghost) || null;
  }

  // O herói pode colocar bomba nesta célula? Com Bomba Fantasma, mesmo que
  // já tenha bomba nela; sem a habilidade, só em célula sem bomba.
  canBombCell(hero, x, y) {
    if (!this.map.isEmpty(x, y)) return false;
    return hero.abilities.has(Ability.BOMBA_FANTASMA) || !this.bombAt(x, y);
  }

  // Herói pode entrar na célula? Paredes nunca; objetos e bombas são
  // "Não Atravessáveis", a não ser com a habilidade Atravessar Bloco.
  canHeroEnter(hero, x, y) {
    const passBlocks = hero.abilities.has(Ability.ATRAVESSAR_BLOCO);
    if (!this.map.canPass(x, y, { canPassObstacles: passBlocks })) return false;
    if (this.solidBombAt(x, y) && !passBlocks) return false;
    return true;
  }

  // Célula livre para uma bomba deslizar (Bombas Fantasma não seguram).
  isFreeForBomb(x, y) {
    return this.map.isEmpty(x, y) && !this.solidBombAt(x, y);
  }

  // ---------- Bombas ----------

  canPlaceBomb(hero) {
    return hero.moveTo === null
      && hasEnergyForBomb(hero)
      && hero.activeBombs < heroBombCount(hero)
      && this.canBombCell(hero, hero.x, hero.y);
  }

  placeBomb(hero) {
    if (!this.canPlaceBomb(hero)) return null;

    // Gasta Energia da Bateria (Guardar Energia: 20% a menos). Arredonda para
    // não acumular erro de ponto flutuante (ex.: 5 x 0,8 = 4).
    hero.energy = Math.max(0, Math.round((hero.energy - heroBombCost(hero)) * 1e6) / 1e6);
    let back = 0;
    // Regeneração Explosiva: devolve 0,2 de Energia por bomba (x1,5 com Regeneração Acelerada).
    if (hero.abilities.has(Ability.REGEN_EXPLOSIVA)) {
      back = ABILITY_VALUES.regenExplosivaPorBomba * heroRegenMultiplier(hero);
      hero.energy = Math.min(heroMaxEnergy(hero), Math.round((hero.energy + back) * 1e6) / 1e6);
    }
    const netCost = Math.max(0, heroBombCost(hero) - back);
    this.recordIncome('energy', netCost); // ritmo offline (0.9.85)
    this.recordIncome('hpW', netCost * mapHpMultiplier(this.mapsCompleted));

    const bomb = {
      owner: hero,
      x: hero.x,
      y: hero.y,
      timer: BOMB_FUSE_SECONDS,
      // Atributos do dono no momento em que a bomba foi colocada
      power: heroStat(hero, 'poder'),
      range: heroBombRange(hero),
      pierce: hero.abilities.has(Ability.EXPLOSAO_ATRAVESSAVEL),
      bauBonus: (hero.abilities.has(Ability.DANO_BAU) ? ABILITY_VALUES.danoBauBonus : 0) + heroArtifactValue(hero, ArtifactPower.DANO_BAU) / 100,
      jaulaBonus: (hero.abilities.has(Ability.DANO_JAULA) ? ABILITY_VALUES.danoJaulaBonus : 0) + heroArtifactValue(hero, ArtifactPower.DANO_JAULA) / 100,
      coinBonus: hero.abilities.has(Ability.MAIS_GANHO) ? ABILITY_VALUES.maisGanhoBonus : 0,
      ghost: hero.abilities.has(Ability.BOMBA_FANTASMA),
      slide: null,
      reserved: [],
    };
    hero.activeBombs++;
    this.stats.bombs++;
    hero.lastActivity = this.time;
    this.bombs.push(bomb);
    this.reserveDamage(bomb);

    if (!hasEnergyForBomb(hero)) {
      hero.state = 'descansando';
      hero.path = [];
      hero.plan = null;
    }
    return bomb;
  }

  bombDamageTo(bomb, obj) {
    const { category } = getObjectDef(obj.type);
    if (category === Category.BAU) return bomb.power * (1 + bomb.bauBonus);
    if (category === Category.JAULA) return bomb.power * (1 + bomb.jaulaBonus);
    return bomb.power;
  }

  // Células atingidas por uma explosão em (x, y).
  // Para na Objeto_Parede (sem dano). Para no primeiro objeto ou bomba, a não
  // ser com Explosão Atravessável, que segue até o fim da distância.
  computeBlast(x, y, range, pierce) {
    const cells = [{ x, y }];
    const hits = [];
    const bombs = [];
    for (const [dx, dy] of DIRS) {
      for (let i = 1; i <= range; i++) {
        const cx = x + dx * i;
        const cy = y + dy * i;
        if (!this.map.inBounds(cx, cy)) break;
        const obj = this.map.getObject(cx, cy);
        if (obj && obj.type === ObjectType.PAREDE) break;
        cells.push({ x: cx, y: cy });
        const b = this.bombAt(cx, cy);
        if (obj) hits.push({ x: cx, y: cy, obj });
        if (b) bombs.push(b);
        // Bomba Fantasma explode junto, mas não segura a explosão.
        if ((obj || (b && !b.ghost)) && !pierce) break;
      }
    }
    return { cells, hits, bombs };
  }

  // Marca o dano que a bomba vai causar, para a IA não mandar bomba
  // em objeto que já vai ser destruído.
  reserveDamage(bomb) {
    this.releaseDamage(bomb);
    const { hits } = this.computeBlast(bomb.x, bomb.y, bomb.range, bomb.pierce);
    for (const { obj } of hits) {
      if (!getObjectDef(obj.type).destructible) continue;
      const dmg = this.bombDamageTo(bomb, obj);
      obj.pending = (obj.pending || 0) + dmg;
      bomb.reserved.push({ obj, dmg });
    }
  }

  releaseDamage(bomb) {
    for (const { obj, dmg } of bomb.reserved) obj.pending -= dmg;
    bomb.reserved = [];
  }

  // Refaz o dano reservado de todos os objetos a partir das bombas que estão
  // de fato no mapa (proteção: corrige qualquer reserva que tenha sobrado).
  resyncPendingDamage() {
    for (const o of this.map.cells) if (o) o.pending = 0;
    for (const b of this.bombs) for (const { obj, dmg } of b.reserved) obj.pending = (obj.pending || 0) + dmg;
  }

  explode(first) {
    const queue = [first];
    while (queue.length) {
      const bomb = queue.shift();
      const idx = this.bombs.indexOf(bomb);
      if (idx === -1) continue; // já explodiu (reação em cadeia)
      this.bombs.splice(idx, 1);
      this.releaseDamage(bomb);
      bomb.owner.activeBombs--;

      // A explosão nunca causa dano a personagens.
      const blast = this.computeBlast(bomb.x, bomb.y, bomb.range, bomb.pierce);
      for (const { x, y, obj } of blast.hits) this.damageAt(x, y, this.bombDamageTo(bomb, obj), bomb);
      for (const b of blast.bombs) queue.push(b); // explosão detona outras bombas
      this.explosions.push({ cells: blast.cells, timer: EXPLOSION_VISUAL_SECONDS });
    }
  }

  // Arremessar Bomba: o herói anda em direção à bomba e ela desliza até
  // encontrar um objeto, outra bomba ou a borda do mapa.
  canKick(bomb, dx, dy) {
    return !bomb.ghost && !bomb.slide && this.isFreeForBomb(bomb.x + dx, bomb.y + dy);
  }

  kick(bomb, dx, dy) {
    if (!this.canKick(bomb, dx, dy)) return false;
    this.releaseDamage(bomb);
    bomb.slide = { dx, dy, progress: 0 };
    return true;
  }

  updateBomb(bomb, dt) {
    if (bomb.slide) {
      bomb.slide.progress += KICK_TILES_PER_SECOND * dt;
      while (bomb.slide && bomb.slide.progress >= 1) {
        bomb.x += bomb.slide.dx;
        bomb.y += bomb.slide.dy;
        bomb.slide.progress -= 1;
        if (!this.isFreeForBomb(bomb.x + bomb.slide.dx, bomb.y + bomb.slide.dy)) {
          bomb.slide = null;
          this.reserveDamage(bomb);
        }
      }
    }
    bomb.timer -= dt;
  }
}

mixIntoGame(GameCombatPart);
