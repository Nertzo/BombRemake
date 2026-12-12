// Aba Rendimento (0.9.9b): quanto um time ou um herói farma de moedas por hora.
//
// Como a estimativa é feita:
// 1) Uma cópia dos heróis joga sozinha num mapa novo, numa simulação à parte
//    (o jogo de verdade não é tocado), por INCOME_SIM_SECONDS de jogo, com a
//    Bateria sempre cheia. Mede, para cada herói, as moedas de baú por hora
//    trabalhando e as bombas por minuto.
// 2) Com isso calcula a fração do tempo que cada herói consegue trabalhar:
//    trabalhando ele gasta Energia (bombas, menos Guardar Energia e
//    Regeneração Explosiva, mais as habilidades de recarga) e descansando
//    recarrega (na Casa do jogador, se tiver, ou no Descanso).
//    Média por hora = moedas/hora trabalhando × fração do tempo trabalhando.
// Não entram recompensas de mapa concluído, missões, Roleta e cupons.
// Usa `game`, `$`, `setHTML`, `heroPortrait`, `rarityColor` e `showTab` da interface (src/ui).

const INCOME_SIM_SECONDS = 30 * 60; // 30 minutos de jogo simulados
const INCOME_SIM_DT = 0.2;
const INCOME_SLICE_MS = 12;         // simula em fatias para a tela não travar
const INCOME_TEAM_SIZE = MAP_ACTIVE_LIMIT; // os 10 melhores do Banco

function incomeRng(seed) {
  let a = seed;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// "Força" do herói para escolher os 10 melhores: Poder + Velocidade +
// Estamina (com bônus); empate: raridade mais alta.
function heroPowerScore(h) {
  return heroStat(h, 'poder') + heroStat(h, 'velocidade') + heroStat(h, 'estamina');
}
function bestTeam() {
  return [...game.heroes]
    .sort((a, b) => heroPowerScore(b) - heroPowerScore(a) || Rarity.indexOf(b.rarity) - Rarity.indexOf(a.rarity))
    .slice(0, INCOME_TEAM_SIZE);
}

// Chave para reaproveitar um cálculo enquanto nada mudou.
function incomeKey(heroes) {
  return heroes.map((h) => `${h.id}:${h.level}:${heroPowerScore(h)}:${h.abilities.size}`).join('|')
    + `#${game.house.tier}:${game.house.upgradeLevel}`;
}

// Fração do tempo que o herói consegue trabalhar, pelo balanço de Energia.
function workFraction(h, bombsPerMinute) {
  const mult = heroRegenMultiplier(h);
  const back = h.abilities.has(Ability.REGEN_EXPLOSIVA) ? ABILITY_VALUES.regenExplosivaPorBomba * mult : 0;
  const workRegen = game.energyPerMinute({ location: HeroLocation.MAPA, abilities: h.abilities });
  const restWhere = game.house.owned ? HeroLocation.CASA : HeroLocation.RESERVA;
  const restRegen = game.energyPerMinute({ location: restWhere, abilities: h.abilities });
  const drain = bombsPerMinute * Math.max(0, heroBombCost(h) - back) - workRegen;
  if (drain <= 0) return 1;
  return restRegen / (drain + restRegen);
}

let incomeRun = null; // simulação em andamento

function runIncomeSim(heroes, onProgress, onDone) {
  if (incomeRun) incomeRun.cancelled = true;
  const run = { cancelled: false };
  incomeRun = run;

  // Cópias dos heróis (sem gastar números de herói do jogo de verdade).
  const savedId = nextHeroId;
  const clones = heroes.map((h) => {
    const c = restoreHero(JSON.parse(JSON.stringify(serializeHero(h))));
    c.source = h;
    return c;
  });
  nextHeroId = savedId;

  const sim = new Game(incomeRng(9091));
  sim.rebirths = game.rebirths; // bônus do Renascer valem na estimativa (o debuff não: saldo zerado)
  sim.trackMission = () => {};                      // sem missões
  sim.completeMap = function () { this.mapsCompleted++; }; // sem recompensas de mapa
  const stats = new Map(clones.map((c) => [c, { bombs: 0, coins: 0 }]));
  const place = sim.placeBomb.bind(sim);
  sim.placeBomb = (hero) => {
    const bomb = place(hero);
    if (bomb && stats.has(hero)) stats.get(hero).bombs++;
    return bomb;
  };
  const damage = sim.damageAt.bind(sim);
  sim.damageAt = (x, y, amount, bomb) => {
    const before = sim.wallet.coins;
    const result = damage(x, y, amount, bomb);
    if (bomb && stats.has(bomb.owner)) stats.get(bomb.owner).coins += sim.wallet.coins - before;
    return result;
  };
  for (const c of clones) {
    sim.addHero(c);
    c.energy = heroMaxEnergy(c);
    c.state = 'trabalhando';
  }
  sim.newMap(); // gera o mapa já com as habilidades de mapa do time

  let t = 0;
  function slice() {
    if (run.cancelled) return;
    const end = performance.now() + INCOME_SLICE_MS;
    while (t < INCOME_SIM_SECONDS && performance.now() < end) {
      sim.update(INCOME_SIM_DT);
      for (const c of clones) c.energy = heroMaxEnergy(c); // Bateria sempre cheia
      t += INCOME_SIM_DT;
    }
    onProgress(t / INCOME_SIM_SECONDS);
    if (t < INCOME_SIM_SECONDS) { setTimeout(slice, 0); return; }
    incomeRun = null;
    const hours = INCOME_SIM_SECONDS / 3600;
    const rows = clones.map((c) => {
      const s = stats.get(c);
      const activePerHour = s.coins / hours;
      const bombsPerMinute = s.bombs / (INCOME_SIM_SECONDS / 60);
      const work = s.bombs ? workFraction(c, bombsPerMinute) : 0;
      return { hero: c.source, activePerHour, bombsPerMinute, work, perHour: activePerHour * work };
    });
    const perHour = rows.reduce((sum, r) => sum + r.perHour, 0);
    const activePerHour = rows.reduce((sum, r) => sum + r.activePerHour, 0);
    onDone({ rows, perHour, activePerHour, maps: sim.mapsCompleted / hours });
  }
  setTimeout(slice, 0);
}

// ---------- Tela ----------

let incomeMode = 'team';
const incomeCache = {}; // chave -> resultado

const fmtCoins = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: v < 100 ? 1 : 0 });

function incomeResultHTML(r, single) {
  const pct = (v) => `${Math.round(v * 100)}%`;
  const avgWork = r.activePerHour > 0 ? r.perHour / r.activePerHour : 0;
  return `
    <div class="income-total">
      <div class="income-big"><span class="coin"></span> ${fmtCoins(r.perHour)} <small>moedas/hora</small></div>
      <div class="muted">≈ ${fmtCoins(r.perHour * 24)} por dia · ${fmtCoins(r.perHour * 24 * 7)} por semana</div>
      <div class="muted">Trabalhando sem parar: ${fmtCoins(r.activePerHour)}/hora · ${single ? 'trabalha' : 'em média trabalha'} ${pct(avgWork)} do tempo (no resto recarrega a Bateria${game.house.owned ? ` na casa ${game.house.current.name}` : ' no Descanso'})</div>
    </div>
    ${single ? '' : `<div class="result-list income-rows">${[...r.rows].sort((a, b) => b.perHour - a.perHour).map((row) => `
      <div class="result-row">${heroPortrait(row.hero)}
        <span class="rarity-pill" style="background:${rarityColor(row.hero.rarity)}">${row.hero.rarity}</span>
        <b>${row.hero.name}</b>
        <span class="income-row-value"><span class="coin"></span> ${fmtCoins(row.perHour)}/h · trabalha ${pct(row.work)}</span>
      </div>`).join('')}</div>`}`;
}

function startIncome(heroes, target, single) {
  const key = (single ? 'h' : 't') + incomeKey(heroes);
  if (incomeCache[key]) { setHTML(target, incomeResultHTML(incomeCache[key], single)); return; }
  setHTML(target, '<div class="income-progress"><div class="bar"><div style="width:0%"></div></div><div class="muted">Simulando 30 minutos de jogo...</div></div>');
  runIncomeSim(heroes, (p) => {
    const bar = document.querySelector(`#${target} .income-progress .bar div`);
    if (bar) bar.style.width = `${Math.round(p * 100)}%`;
  }, (r) => {
    incomeCache[key] = r;
    setHTML(target, incomeResultHTML(r, single));
  });
}

function renderIncomeTeam(force = false) {
  const team = bestTeam();
  setHTML('income-team-list', team.length
    ? team.map((h) => `<span class="income-chip" title="${h.name} · ${h.rarity}">${heroPortrait(h)}</span>`).join('')
    : '');
  if (!team.length) { setHTML('income-team-result', '<div class="muted">Nenhum herói no Banco de Heróis.</div>'); return; }
  if (force) delete incomeCache['t' + incomeKey(team)];
  startIncome(team, 'income-team-result', false);
}

function fillIncomeSelect() {
  const sel = $('income-hero-select');
  const current = sel.value;
  const opt = (h) => `<option value="${h.id}">${h.name} · ${h.rarity} · Nv. ${h.level} · 🔥${heroStat(h, 'poder')} 👟${heroStat(h, 'velocidade')} ⚡${heroStat(h, 'estamina')}</option>`;
  const byScore = (list) => [...list].sort((a, b) => heroPowerScore(b) - heroPowerScore(a));
  sel.innerHTML = '<option value="">Escolha um herói...</option>'
    + `<optgroup label="Banco de Heróis (${game.heroes.length})">${byScore(game.heroes).map(opt).join('')}</optgroup>`
    + (game.depot.length ? `<optgroup label="Depósito de Heróis (${game.depot.length})">${byScore(game.depot).map(opt).join('')}</optgroup>` : '');
  if (current && findOwnedHero(Number(current))) sel.value = current;
}

function renderIncomeHero() {
  const h = findOwnedHero(Number($('income-hero-select').value));
  if (!h) { setHTML('income-hero-result', '<div class="muted">Escolha um herói do Banco ou do Depósito de Heróis para ver quanto ele farma sozinho.</div>'); return; }
  setHTML('income-hero-info', `${heroPortrait(h, 'hero-portrait big')} <b>${h.name}</b> <span class="rarity-pill" style="background:${rarityColor(h.rarity)}">${h.rarity}</span><div class="stats">${statsLine(h)}</div>`);
  startIncome([h], 'income-hero-result', true);
}

function renderIncomePage() {
  $('income-tab-team').classList.toggle('active', incomeMode === 'team');
  $('income-tab-hero').classList.toggle('active', incomeMode === 'hero');
  $('income-team').hidden = incomeMode !== 'team';
  $('income-hero').hidden = incomeMode !== 'hero';
  if (incomeMode === 'team') renderIncomeTeam();
  else { fillIncomeSelect(); renderIncomeHero(); }
}

$('income-tab-team').addEventListener('click', () => { incomeMode = 'team'; renderIncomePage(); });
$('income-tab-hero').addEventListener('click', () => { incomeMode = 'hero'; renderIncomePage(); });
$('income-recalc').addEventListener('click', () => renderIncomeTeam(true));
$('income-hero-select').addEventListener('change', renderIncomeHero);

// Abre a página ao entrar na aba (o cálculo só roda aqui, nunca em segundo plano).
const showTabBeforeIncome = showTab;
showTab = function (tab) {
  showTabBeforeIncome(tab);
  if (tab === 'rendimento') renderIncomePage();
  else if (incomeRun) { incomeRun.cancelled = true; incomeRun = null; }
};
