// Tela do Modo Aventura (0.9.92), só no PC: escolha de herói, fase atual,
// partida com câmera (24 x 11 visíveis de um mapa 29 x 11), HUD e resultado.
// A regra fica em src/adventure/ e src/game/adventure.js; aqui só desenho e
// teclado. Reaproveita drawObject, drawBombs, drawExplosions, heroSprite,
// enemyChibiSprite, pickCard, statsLine, abilityIcon e itemSpriteHTML.

const ADV_TS = TILE_SIZE;                    // 32 px por célula
const ADV_VIEW_W = ADV_VIEW_COLS * ADV_TS;   // 768
const ADV_VIEW_H = ADV_ROWS * ADV_TS;        // 352

let advSelectedHeroId = null;
let advRun = null;
let advPaused = false;
let advRaf = null;
let advLast = 0;
const advKeys = [];      // direções apertadas, a última manda
let advBombQueued = false;

// ---------- Pixel art pequena: chave vermelha, coração e portal ----------
function advGridURL(rows, palette) {
  return makeSprite((api) => api.grid(rows, palette), Math.max(rows.length, rows[0].length)).toDataURL();
}
const ADV_KEY_URL = advGridURL([
  '................',
  '..KKKK..........',
  '.KRRRRK.........',
  'KRLKKRRK........',
  'KRK..KRK........',
  'KRK..KRKKKKKKKK.',
  'KRRKKRRRRRRRRRRK',
  '.KRRRRKKKRKKRKK.',
  '..KKKK...KK.KK..',
  '................',
], { K: '#2a0608', R: '#d8283a', L: '#ff9aa2' });
const ADV_HEART_URL = advGridURL([
  '.KK...KK.',
  'KRLK.KRRK',
  'KLRRKRRRK',
  'KRRRRRRDK',
  '.KRRRRDK.',
  '..KRRDK..',
  '...KDK...',
  '....K....',
], { K: '#2a0608', R: '#e43131', L: '#ff9a9a', D: '#a01818' });
const ADV_HEART_EMPTY_URL = advGridURL([
  '.KK...KK.',
  'KGGK.KGGK',
  'KGGGKGGGK',
  'KGGGGGGGK',
  '.KGGGGGK.',
  '..KGGGK..',
  '...KGK...',
  '....K....',
], { K: '#2a1a1a', G: '#5a4a4a' });

// Portal: anéis em pixel art; cinza/roxo desativado, ciano girando ativo.
const advPortalFrames = {};
function advPortalSprite(active, frame) {
  const key = `${active}${frame}`;
  if (advPortalFrames[key]) return advPortalFrames[key];
  const ring = active ? ['#0e3a4a', '#1fb5d8', '#7ff0ff', '#e8ffff'] : ['#2a1a3a', '#5a4a6a', '#7a6a8a', '#9a8aaa'];
  advPortalFrames[key] = makeSprite(({ px }) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const dx = x + 0.5 - 8, dy = (y + 0.5 - 8) * 1.15;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > 7.2) continue;
      const a = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2);
      const band = Math.floor(d * 0.7 + a * 4 + (active ? frame : 0)) % 4;
      px(x, y, d > 6.4 ? ring[0] : ring[band]);
    }
  });
  return advPortalFrames[key];
}

// ---------- Hub ----------
function advIsPC() { return !document.body.classList.contains('mobile'); }

function openAdventure() {
  if (!advIsPC()) { showToast('Modo Aventura: por enquanto só no PC.'); return false; }
  $('adventure-screen').hidden = false;
  showAdventureHub();
  return true;
}

function closeAdventure() {
  stopAdventureLoop();
  advRun = null;
  $('adventure-screen').hidden = true;
}

function showAdventureHub() {
  stopAdventureLoop();
  $('adv-hub').hidden = false;
  $('adv-play-view').hidden = true;
  renderAdventureHub();
}

function advSelectedHero() {
  return game.heroes.find((h) => h.id === advSelectedHeroId) || null;
}

// 1.0.15: um erro no desenho do Hub não deixa mais a tela pela metade: ele
// aparece na própria tela (e no registro de erros) e o botão Modos continua.
function renderAdventureHub() {
  try {
    renderAdventureHubInner();
    $('adv-hub-error').hidden = true;
  } catch (err) {
    logError('Hub do Modo Aventura', err);
    const box = $('adv-hub-error');
    box.hidden = false;
    box.textContent = `Erro ao montar a tela da Aventura: ${String((err && err.message) || err)} — mande esta mensagem para o suporte.`;
  }
}

function renderAdventureHubInner() {
  const phase = game.adventure.phase;
  const world = advWorld(phase);
  const stage = advStage(phase);
  setHTML('adv-keys', `<img src="${ADV_KEY_URL}" alt="" title="Chaves Vermelhas"> ${game.redKeys || 0}`);
  $('adv-world').textContent = `Mundo ${world} · Fase ${advPhaseLabel(phase)}${advIsBossPhase(phase) ? ' · Chefão!' : ''}`;
  const bossImg = SPRITES[AdventureChestType.CHEFAO] ? SPRITES[AdventureChestType.CHEFAO].toDataURL() : '';
  setHTML('adv-path', Array.from({ length: ADV_PHASES_PER_WORLD }, (_, i) => {
    const s = i + 1;
    const cls = s < stage ? 'done' : s === stage ? 'now' : '';
    const boss = s === ADV_PHASES_PER_WORLD;
    return `${i ? '<span class="adv-link"></span>' : ''}<div class="adv-node ${cls}${boss ? ' boss' : ''}" title="${world}-${s}">${boss && bossImg ? `<img src="${bossImg}" alt="">` : `${world}-${s}`}</div>`;
  }).join(''));

  // 1.0.3: com jornada em andamento, só o herói dela pode jogar.
  const journey = game.adventureJourney;
  if (journey) advSelectedHeroId = journey.heroId;
  if (!advSelectedHero()) advSelectedHeroId = (sortHeroes(game.heroes, 'rarity-desc').find((x) => !game.adventureCooldownLeft(x)) || sortHeroes(game.heroes, 'rarity-desc')[0] || {}).id || null;
  setHTML('adv-hero-grid', sortHeroes(game.heroes, 'rarity-desc').map((h) => {
    const cd = game.adventureCooldownLeft(h);
    const locked = (journey && journey.heroId !== h.id) || cd > 0;
    const until = Date.now() + cd;
    const extra = cd > 0 ? `<span class="adv-cd">Volta em <span data-adv-until="${until}">${advFmtLeft(cd)}</span></span>`
      : journey && journey.heroId === h.id ? '<span class="adv-cd on">Em jornada</span>' : '';
    // 1.0.5: herói descansando mostra o tempo que falta em cima da carta.
    const badge = cd > 0 ? `<span class="adv-cd-badge">Descansando<br><span data-adv-until="${until}">${advFmtLeft(cd)}</span></span>` : '';
    return pickCard(h, { picked: h.id === advSelectedHeroId, extra }).replace('class="pick-card', `class="pick-card${locked ? ' adv-locked' : ''}`)
      .replace(/<\/div>\s*$/, `${badge}</div>`);
  }).join('') || '<div class="muted">Nenhum herói no Banco de Heróis.</div>');

  const h = advSelectedHero();
  const jHere = journey && h && journey.heroId === h.id;
  setHTML('adv-detail', h ? `
    <div class="bd-head">${heroPortrait(h)}<div><b>${h.name}</b><br><span style="color:${rarityColor(h.rarity)}">${rarityIcon(h.rarity)}${h.rarity}</span> · Nv. ${h.level}</div></div>
    <div class="stats" style="margin-top:8px">${statsLine(h)}</div>
    ${jHere ? `<div style="margin-top:6px">Em jornada · Vida <b>${Math.ceil(journey.hp).toLocaleString('pt-BR')}</b>/${advHeroMaxHp(h).toLocaleString('pt-BR')} · Escudo <b>${Math.ceil(journey.shield).toLocaleString('pt-BR')}</b></div>` : ''}
    <div class="adv-abilities"><b>Habilidades</b>${[...h.abilities].map((a) => `<span>${abilityIcon(a)} ${a}</span>`).join('') || '<span class="muted">Sem habilidades</span>'}</div>
    <div class="muted" style="margin-top:6px">Na Aventura valem: +Vida, Escudo Reforçado, Regeneração, Explosão Atravessável, Atravessar Bloco e Bomba Fantasma. Artefatos: Bombas, Range, Dano em Criaturas e Dano em Chefões.</div>` : '<div class="muted">Escolha um herói.</div>');

  setHTML('adv-reward-info', `<p>Ao concluir a fase: <b>1 caixa</b> (Tier 1 a 5) com <b>1 a 10 itens</b> (Equipamento ou Artefato). Ela vai para o <b>Inventário</b>; abra lá.</p>
    <div class="adv-box-row">${ADV_BOX_CHANCES.map((c, i) => `<span title="Tier ${i + 1}: ${c}% · ${ADV_BOX_ITEMS[i]} item(ns)">${lootBoxImg(i + 1)}T${i + 1}</span>`).join('')}</div>
    <p>Inimigos: ${essenceIcon()} 1 a 5 Essências cada.</p>
    <p class="muted">Fases concluídas: ${game.adventure.cleared || 0}</p>`);
  const btn = $('adv-play');
  const ok = game.canStartAdventure(h);
  btn.disabled = !ok;
  btn.textContent = journey ? 'CONTINUAR JORNADA' : 'JOGAR · -1 Chave';
  const cdLeft = h ? game.adventureCooldownLeft(h) : 0;
  $('adv-play-note').textContent = !h ? 'Escolha um herói do Banco.'
    : journey && journey.heroId !== h.id ? 'Outro herói está em jornada: só dá para trocar quando ele morrer.'
    : cdLeft > 0 ? `Esse herói morreu na Aventura: volta em ${advFmtLeft(cdLeft)}.`
    : journey ? 'A chave vale para a jornada inteira: as próximas fases são grátis até o herói morrer.'
    : (game.redKeys || 0) <= 0 ? 'Você precisa de 1 Chave Vermelha. Ela sai do Baú Vermelho no Caça ao Tesouro (' + Math.round(RED_CHEST_CHANCE * 100) + '% dos mapas).' : '';
}

function advFmtLeft(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 3600)}h${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m${String(s % 60).padStart(2, '0')}s`;
}

// Contagem regressiva do descanso (1.0.5), a cada segundo, com o Hub aberto.
setInterval(() => {
  if ($('adventure-screen').hidden || $('adv-hub').hidden) return;
  let ended = false;
  for (const el of document.querySelectorAll('[data-adv-until]')) {
    const left = Number(el.dataset.advUntil) - Date.now();
    if (left <= 0) ended = true;
    else el.textContent = advFmtLeft(left);
  }
  if (ended) renderAdventureHub();
}, 1000);

$('adv-hero-grid').addEventListener('click', (e) => {
  const card = e.target.closest('[data-pick-id]');
  if (!card) return;
  if (game.adventureJourney) return; // jornada em andamento: herói travado
  advSelectedHeroId = Number(card.dataset.pickId);
  renderAdventureHub();
});
$('adv-back').addEventListener('click', () => { closeAdventure(); setModeScreen(true); });
$('adv-play').addEventListener('click', () => {
  const run = game.startAdventure(advSelectedHero());
  if (!run) { renderAdventureHub(); return; }
  saveGame(game); // a chave já foi gasta
  advRun = run;
  advPaused = false;
  advKeys.length = 0;
  $('adv-hub').hidden = true;
  $('adv-play-view').hidden = false;
  $('adv-overlay').hidden = true;
  startAdventureLoop();
});
$('add-red-key').addEventListener('click', () => { game.redKeys = (game.redKeys || 0) + 1; showToast('+1 Chave Vermelha'); });

// ---------- Teclado ----------
const ADV_KEY_DIRS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
window.addEventListener('keydown', (e) => {
  if (!advRun || $('adv-play-view').hidden) return;
  const dir = ADV_KEY_DIRS[e.code];
  if (dir) {
    e.preventDefault();
    if (!advKeys.includes(dir)) advKeys.push(dir);
  } else if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) advBombQueued = true;
  } else if (e.code === 'Escape' && advRun.state === 'playing') {
    e.preventDefault();
    setAdventurePaused(!advPaused);
  }
});
window.addEventListener('keyup', (e) => {
  const dir = ADV_KEY_DIRS[e.code];
  if (dir) { const i = advKeys.indexOf(dir); if (i !== -1) advKeys.splice(i, 1); }
});
window.addEventListener('blur', () => { advKeys.length = 0; });
document.addEventListener('visibilitychange', () => { if (document.hidden && advRun && advRun.state === 'playing') setAdventurePaused(true); });

function setAdventurePaused(p) {
  advPaused = p;
  const ov = $('adv-overlay');
  if (!p) { ov.hidden = true; return; }
  ov.hidden = false;
  ov.innerHTML = `<h2>Pausa</h2><p>Fase ${advPhaseLabel(advRun.phase)}</p>
    <div class="adv-actions"><button class="primary" id="adv-resume">Continuar</button><button class="danger" id="adv-giveup">Desistir</button></div>`;
  $('adv-resume').onclick = () => setAdventurePaused(false);
  $('adv-giveup').onclick = () => { advRun.gaveUp = true; advRun.state = 'lost'; advPaused = false; ov.hidden = true; };
}

// ---------- Loop e desenho ----------
function startAdventureLoop() {
  advLast = performance.now();
  const step = (now) => {
    advRaf = requestAnimationFrame(step);
    const dt = Math.min(0.05, (now - advLast) / 1000);
    advLast = now;
    if (!advRun) return;
    if (!advPaused && advRun.state === 'playing') {
      advRun.update(dt, { dir: advKeys[advKeys.length - 1] || null, bomb: advBombQueued });
      game.syncAdventureRun(advRun); // 1.0.4: vida e Escudo vão para o save
      advBombQueued = false;
    }
    // Fim (vitória, derrota ou Desistir): entrega o resultado uma vez só.
    if (advRun.state !== 'playing' && !advRun.finished) {
      advRun.finished = true;
      endAdventureRun();
    }
    drawAdventure();
  };
  stopAdventureLoop();
  advRaf = requestAnimationFrame(step);
}
function stopAdventureLoop() {
  if (advRaf) cancelAnimationFrame(advRaf);
  advRaf = null;
}

let advFloor = null;
function advFloorLayer(map) {
  if (advFloor && advFloor.theme === map.theme) return advFloor;
  const tile = map.theme === MapTheme.DUNGEON ? DUNGEON_SPRITES.floor
    : map.theme === MapTheme.ARMAZEM ? ARMAZEM_SPRITES.floor
    : map.theme === MapTheme.SANTUARIO ? SANTUARIO_SPRITES.floor : SPRITES.floor;
  advFloor = document.createElement('canvas');
  advFloor.theme = map.theme;
  advFloor.width = map.cols * ADV_TS;
  advFloor.height = map.rows * ADV_TS;
  const g = advFloor.getContext('2d');
  g.imageSmoothingEnabled = false;
  for (let y = 0; y < map.rows; y++) for (let x = 0; x < map.cols; x++) g.drawImage(tile, x * ADV_TS, y * ADV_TS, ADV_TS, ADV_TS);
  return advFloor;
}

function advDrawMover(ctx, sprite, m, scale = 1) {
  const s = ADV_TS * scale;
  const cx = Math.round((m.px + 0.5) * ADV_TS), by = Math.round((m.py + 1) * ADV_TS);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(cx, by - 3, s * 0.3, s * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(cx, by - s);
  if (m.dir === 'left') ctx.scale(-1, 1);
  ctx.drawImage(sprite, -s / 2, 0, s, s);
  ctx.restore();
}

function advDirKey(dir) { return dir === 'up' ? 'back' : dir === 'down' ? 'front' : 'side'; }

function drawAdventure() {
  const run = advRun;
  const cv = $('adv-canvas');
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const mapW = run.map.cols * ADV_TS;
  // Câmera: segue o jogador na horizontal (o mapa tem 11 linhas: sem rolagem vertical).
  const camX = Math.max(0, Math.min(mapW - ADV_VIEW_W, (run.player.px + 0.5) * ADV_TS - ADV_VIEW_W / 2));
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.save();
  ctx.translate(-Math.round(camX), 0);
  ctx.drawImage(advFloorLayer(run.map), 0, 0);
  // Portal revelado (desativado ou ativo)
  const P = run.portal;
  if (P.revealed) {
    const frame = Math.floor(run.time * 8) % 4;
    ctx.drawImage(advPortalSprite(run.portalActive, frame), P.x * ADV_TS, P.y * ADV_TS, ADV_TS, ADV_TS);
  }
  for (let y = 0; y < run.map.rows; y++) for (let x = 0; x < run.map.cols; x++) {
    const obj = run.map.getObject(x, y);
    if (!obj) continue;
    // Todos os inimigos mortos e portal ainda escondido: o bloco dele pisca.
    const blink = !P.revealed && run.enemies.length === 0 && x === P.x && y === P.y;
    if (blink) ctx.globalAlpha = 0.35 + 0.65 * (Math.floor(run.time * 6) % 2);
    drawObject(ctx, obj, x * ADV_TS, y * ADV_TS, run.map.theme);
    if (blink) {
      ctx.globalAlpha = 0.5 * (Math.floor(run.time * 6) % 2);
      ctx.fillStyle = '#7ff0ff';
      ctx.fillRect(x * ADV_TS, y * ADV_TS, ADV_TS, ADV_TS);
      ctx.globalAlpha = 1;
    }
  }
  drawBombs(ctx, run);
  for (const e of run.enemies) {
    const frame = e.move ? Math.floor(e.walk * 8) % 4 : -1;
    const sc = e.boss ? e.boss.scale : 1;
    advDrawMover(ctx, enemyChibiSprite(e.type, advDirKey(e.dir), frame), e, sc);
    if (e.hp < e.maxHp) {
      const w = ADV_TS * sc * 0.8, x0 = (e.px + 0.5) * ADV_TS - w / 2, y0 = (e.py + 1) * ADV_TS - ADV_TS * sc - 6;
      ctx.fillStyle = '#300'; ctx.fillRect(x0, y0, w, 4);
      ctx.fillStyle = e.boss ? '#ff4a4a' : '#4cd964'; ctx.fillRect(x0, y0, w * Math.max(0, e.hp / e.maxHp), 4);
    }
  }
  const p = run.player;
  if (!(p.invul > 0 && Math.floor(run.time * 12) % 2)) {
    const frame = p.move ? Math.floor(p.walk * 8) % 4 : -1;
    advDrawMover(ctx, heroSprite(run.hero, advDirKey(p.dir), frame), p);
  }
  drawExplosions(ctx, run);
  ctx.font = 'bold 14px "Jersey 15", sans-serif';
  ctx.textAlign = 'center';
  for (const pp of run.popups) {
    ctx.fillStyle = '#000';
    ctx.fillText(pp.text, (pp.x + 0.5) * ADV_TS + 1, (pp.y + 0.2) * ADV_TS - (1.2 - pp.timer) * 14 + 1);
    ctx.fillStyle = pp.color;
    ctx.fillText(pp.text, (pp.x + 0.5) * ADV_TS, (pp.y + 0.2) * ADV_TS - (1.2 - pp.timer) * 14);
  }
  ctx.restore();
  renderAdventureHud();
}

let advHudKey = '';
function renderAdventureHud() {
  const run = advRun;
  const p = run.player;
  const boss = run.enemies.find((e) => e.boss);
  const active = run.bombs.filter((b) => b.owner === 'player').length;
  const key = [run.phase, Math.ceil(p.hp), Math.ceil(p.shield), run.enemies.length, active, run.essence.toFixed(2), boss ? Math.ceil(boss.hp) : -1, run.portalActive, run.portal.revealed].join('|');
  if (key === advHudKey) return;
  advHudKey = key;
  const hearts = `<img src="${ADV_HEART_URL}" alt=""> <b>${Math.ceil(p.hp).toLocaleString('pt-BR')}</b>/${p.maxHp.toLocaleString('pt-BR')}
    <span class="adv-hp-bar"><div style="width:${(100 * p.hp) / p.maxHp}%"></div></span>
    <span title="Escudo: segura o dano das suas próprias bombas">${statIcon('estamina')}Escudo <b>${Math.ceil(p.shield).toLocaleString('pt-BR')}</b></span>
    <span class="adv-hp-bar adv-shield-bar"><div style="width:${p.maxShield ? (100 * p.shield) / p.maxShield : 0}%"></div></span>`;
  setHTML('adv-hud', `<span class="adv-hud-phase">${advPhaseLabel(run.phase)}</span>
    <span class="adv-hearts">${hearts}</span>
    <span>Inimigos: <b>${run.enemies.length}</b></span>
    <span>${statIcon('bombas')} ${p.bombs - active}/${p.bombs}</span>
    <span>${essenceIcon()} +${fmtEssence(run.essence)}</span>
    ${boss ? `<span>Chefão</span><span class="adv-boss-bar"><div style="width:${Math.max(0, (100 * boss.hp) / boss.maxHp)}%"></div></span>` : ''}`);
}

// ---------- Fim da fase ----------
function endAdventureRun() {
  const run = advRun;
  const res = game.finishAdventure(run);
  saveGame(game);
  renderPanels();
  advKeys.length = 0;
  const ov = $('adv-overlay');
  ov.hidden = false;
  // 1.0.0: na vitória só avisa da caixa; ela vai fechada para o Inventário.
  const healed = res.healed > 0 ? `<div>${abilityIcon(Ability.REGENERACAO)} Regeneração: +${Math.round(res.healed).toLocaleString('pt-BR')} de vida</div>` : '';
  if (res.won && res.boss) {
    const bossImg = SPRITES[AdventureChestType.CHEFAO] ? `<img class="loot-box" src="${SPRITES[AdventureChestType.CHEFAO].toDataURL()}" alt="">` : lootBoxImg(res.tier);
    ov.innerHTML = `<h2>Chefão derrotado! Fase ${advPhaseLabel(run.phase)} concluída!</h2>
      <div class="adv-box-stage" style="--glow:#ff4a4a">${bossImg}</div>
      <div>Baú de Chefão: você ganhou <b>${res.tiers.length} caixa(s)</b>! Elas foram para o Inventário.</div>
      <div class="adv-box-row">${res.tiers.map((t) => `<span>${lootBoxImg(t)}T${t}</span>`).join('')}</div>
      ${healed}
      <div class="adv-actions"><button class="primary" id="adv-continue">Continuar · ${advPhaseLabel(game.adventure.phase)}</button><button class="secondary" id="adv-to-modes">Voltar a Modos</button></div>`;
  } else if (res.won) {
    const tier = res.tier;
    ov.innerHTML = `<h2>Fase ${advPhaseLabel(run.phase)} concluída!</h2>
      <div class="adv-box-stage" style="--glow:${LOOT_BOX_GLOW[tier - 1]}">${lootBoxImg(tier)}</div>
      <div>Você ganhou uma <b>Caixa Tier ${tier}</b>! Ela foi para o Inventário.</div>
      ${healed}
      <div class="adv-actions"><button class="primary" id="adv-continue">Continuar · ${advPhaseLabel(game.adventure.phase)}</button><button class="secondary" id="adv-to-modes">Voltar a Modos</button></div>`;
  } else if (res.gaveUp) {
    ov.innerHTML = `<h2>Você desistiu</h2><p>Fase ${advPhaseLabel(run.phase)} · sem recompensa.</p>
      <div>${run.hero.name} segue na jornada com a vida e o Escudo que sobraram.</div>
      <div class="adv-actions"><button class="primary" id="adv-continue">Continuar</button><button class="secondary" id="adv-to-modes">Voltar a Modos</button></div>`;
  } else {
    ov.innerHTML = `<h2>Derrota</h2><p>Fase ${advPhaseLabel(run.phase)} · a jornada acabou.</p>
      <div>${run.hero.name} morreu: fica fora da Aventura por 24 horas, e a jornada recomeça da fase 1-1.</div>
      <div>${essenceIcon()} +${fmtEssence(res.essence)} Essências · ${res.kills} inimigo(s) derrotado(s)</div>
      <div class="adv-actions"><button class="primary" id="adv-continue">Continuar</button><button class="secondary" id="adv-to-modes">Voltar a Modos</button></div>`;
  }
  $('adv-continue').onclick = () => { advRun = null; showAdventureHub(); };
  $('adv-to-modes').onclick = () => { closeAdventure(); setModeScreen(true); };
}
