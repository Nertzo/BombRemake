// Aba Casa, parte 3: heróis andando na cena e a interface da aba.
// O fundo vem de house-scenes.js (getHouseScene) e house-art.js.

const HOUSE_WALK_SPEED = 1.6;   // células por segundo
const HOUSE_LOW_ENERGY = 0.2;   // barra vermelha abaixo de 20%

// ---------- Heróis andando ----------

const houseActors = new Map(); // id do herói -> { x, y, path, wait, facingLeft, sleeping }
let houseActorsTier = 0;
let houseLastTime = 0;

function housePath(scene, from, to) {
  const key = (p) => `${p.x},${p.y}`;
  const prev = new Map([[key(from), null]]);
  const queue = [from];
  while (queue.length) {
    const p = queue.shift();
    if (p.x === to.x && p.y === to.y) {
      const path = [];
      for (let q = p; q && key(q) !== key(from); q = prev.get(key(q))) path.unshift(q);
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { x: p.x + dx, y: p.y + dy };
      if (n.x < 0 || n.y < 0 || n.x >= scene.cols || n.y >= HOUSE_ROWS) continue;
      if (scene.blocked.has(key(n)) || prev.has(key(n))) continue;
      prev.set(key(n), p);
      queue.push(n);
    }
  }
  return null;
}

function randomFreeCell(scene) {
  return scene.free[Math.floor(Math.random() * scene.free.length)];
}

function updateHouseActors(scene, heroes, dt) {
  const ids = new Set(heroes.map((h) => h.id));
  for (const id of houseActors.keys()) if (!ids.has(id)) houseActors.delete(id);
  for (const h of heroes) {
    let actor = houseActors.get(h.id);
    if (!actor) {
      const c = randomFreeCell(scene);
      actor = { x: c.x, y: c.y, path: [], wait: Math.random() * 3, facingLeft: Math.random() < 0.5, sleeping: Math.random() < 0.5 };
      houseActors.set(h.id, actor);
    }
    if (actor.path.length) {
      const next = actor.path[0];
      const dx = next.x - actor.x, dy = next.y - actor.y;
      const dist = Math.hypot(dx, dy);
      const step = HOUSE_WALK_SPEED * dt;
      actor.dir = Math.abs(dx) >= Math.abs(dy) ? 'side' : dy > 0 ? 'front' : 'back';
      if (dx) actor.facingLeft = dx < 0;
      if (dist <= step) {
        actor.x = next.x; actor.y = next.y;
        actor.path.shift();
        if (!actor.path.length) { actor.wait = 2 + Math.random() * 5; actor.sleeping = Math.random() < 0.6; }
      } else {
        actor.x += (dx / dist) * step;
        actor.y += (dy / dist) * step;
      }
      actor.walkTime = (actor.walkTime || 0) + dt;
    } else {
      actor.wait -= dt;
      if (actor.wait <= 0) {
        const from = { x: Math.round(actor.x), y: Math.round(actor.y) };
        const path = housePath(scene, from, randomFreeCell(scene));
        actor.path = path || [];
        actor.sleeping = false;
        if (!actor.path.length) actor.wait = 1 + Math.random() * 2;
      }
    }
  }
}

function houseCellSize(cols) {
  const wrap = $('house-scene-wrap');
  const width = Math.max(200, wrap.clientWidth - 8);
  return Math.max(32, Math.min(64, Math.floor(width / cols)));
}

function drawHouseScene() {
  if (!game.house.owned) return;
  const def = game.house.current;
  const scene = getHouseScene(def);
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, houseLastTime ? now - houseLastTime : 0);
  houseLastTime = now;
  if (houseActorsTier !== def.tier) { houseActors.clear(); houseActorsTier = def.tier; }
  const heroes = game.houseHeroes;
  updateHouseActors(scene, heroes, dt);

  const cell = houseCellSize(def.cols);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const canvas = $('house-scene');
  const W = def.cols * cell, H = HOUSE_ROWS * cell;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(scene.bg, 0, 0, W, H);

  // De cima para baixo, para quem está na frente ficar por cima.
  const list = heroes.map((h) => ({ h, a: houseActors.get(h.id) })).filter((e) => e.a).sort((p, q) => p.a.y - q.a.y);
  for (const { h, a } of list) {
    const cx = (a.x + 0.5) * cell;
    const cy = (a.y + 0.5) * cell;
    const walking = a.path.length > 0;
    const dir = a.dir || 'front';
    const frame = walking ? Math.floor((a.walkTime || 0) * HOUSE_WALK_SPEED * 4) % 4 : -1;
    const bob = frame % 2 === 1 ? cell / 16 : 0; // sobe 1 pixel do sprite no meio do passo
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + cell * 0.4, cell * 0.3, cell * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    // Aura da raridade, mais leve que no mapa.
    const color = rarityColor(h.rarity);
    const aura = ctx.createRadialGradient(cx, cy - bob, cell * 0.1, cx, cy - bob, cell * 0.55);
    aura.addColorStop(0, `${color}00`);
    aura.addColorStop(0.6, `${color}70`);
    aura.addColorStop(1, `${color}00`);
    ctx.fillStyle = aura;
    ctx.fillRect(cx - cell * 0.6, cy - bob - cell * 0.6, cell * 1.2, cell * 1.2);
    ctx.save();
    ctx.translate(cx, cy - bob);
    if (dir === 'side' && a.facingLeft) ctx.scale(-1, 1);
    ctx.drawImage(heroSprite(h, dir, frame), -cell / 2, -cell / 2, cell, cell);
    ctx.restore();
    // Barra de energia em cima do herói (vermelha abaixo de 20%).
    const ratio = Math.max(0, Math.min(1, h.energy / heroMaxEnergy(h)));
    const bw = cell * 0.7, bh = Math.max(4, Math.round(cell * 0.1));
    const bx = cx - bw / 2, by = cy - bob - cell * 0.62;
    ctx.fillStyle = '#111';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = '#555a66';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = ratio < HOUSE_LOW_ENERGY ? '#e53935' : '#43c94e';
    ctx.fillRect(bx, by, bw * ratio, bh);
    if (!walking && a.sleeping) {
      const t = now * 1.5 + h.id;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 3;
      ctx.font = `bold ${Math.round(cell * 0.24)}px system-ui, sans-serif`;
      ctx.textAlign = 'left';
      const zy = by - 2 - (t % 1) * cell * 0.15;
      ctx.strokeText('zZ', cx + cell * 0.25, zy);
      ctx.fillText('zZ', cx + cell * 0.25, zy);
    }
  }
}

// ---------- Heróis da casa em grade (0.9.62) ----------
// Cada herói é a carta pequena do Banco com um botão grande embaixo:
// "Colocar na Casa" (cinza com a casa cheia) ou "Enviar para o Mapa".

function houseHeroTile(h, button) {
  const pct = (100 * h.energy) / heroMaxEnergy(h);
  const step = Math.round(pct / 5) * 5;
  const where = h.location === HeroLocation.MAPA ? '⛏️' : h.location === HeroLocation.CASA ? '🏠' : '💤';
  return `<div class="house-cell${button && button.locked ? ' locked' : ''}" data-fav-id="${h.id}">
    ${h.houseFavorite ? `<span class="house-cell-fav" title="Herói Favorito">${pixelStar()}</span>` : ''}
    <div class="inv-tile" style="--rc:${rarityColor(h.rarity)}" title="${h.name} · ${h.rarity}">
      <span class="inv-where">${where}</span>
      <span class="inv-tile-lv">Nv.${h.level}</span>
      ${rarityIcon(h.rarity, 'rarity-icon inv-tile-rarity')}
      ${heroPortrait(h)}
      <span class="inv-tile-name">${h.name}</span>
      <div class="inv-energy${pct < LOW_ENERGY_PERCENT ? ' low' : ''}"><div style="width:${step}%"></div></div>
    </div>
    ${button && button.act ? `<button class="house-cell-btn ${button.cls || ''}" data-act="${button.act}" data-id="${h.id}"${button.disabled ? ' disabled' : ''}${button.title ? ` title="${button.title}"` : ''}>${button.label}</button>` : ''}
  </div>`;
}

function renderHouseGrids() {
  const { house } = game;
  const inHouse = sortHeroes(game.houseHeroes, 'rarity-desc');
  const outside = sortHeroes(game.heroes.filter((h) => h.location !== HeroLocation.CASA), 'rarity-desc');
  const full = !game.hasHouseRoom;
  $('house-title').textContent = `Na casa (${inHouse.length}/${house.capacity})`;
  $('field-title').textContent = `Fora da casa (${outside.length})`;
  const toMapTitle = (h) => (game.isMapFull ? `Mapa cheio (${MAP_ACTIVE_LIMIT})` : !hasEnergyForBomb(h) ? 'Sem energia para trabalhar' : '');
  const empty = Math.max(0, house.capacity - inHouse.length);
  setHTML('house-heroes', inHouse.map((h) => houseHeroTile(h, {
    act: 'to-map', label: 'Enviar para o Mapa', cls: 'primary', disabled: !game.canSendToMap(h), title: toMapTitle(h),
  })).join('') + '<div class="house-empty-slot">Vaga livre</div>'.repeat(empty));
  setHTML('field-heroes', outside.length
    ? outside.map((h) => houseHeroTile(h, {
      act: 'to-house', label: 'Colocar na Casa', cls: 'secondary', disabled: full, title: full ? `Casa cheia (${house.capacity})` : '',
    })).join('')
    : '<div class="muted">Todos os heróis do Banco estão na casa.</div>');
}

// ---------- Janela dos Heróis Favoritos ----------

function renderHouseFavorites() {
  const favs = game.houseFavorites.length;
  const cap = game.house.capacity;
  $('house-fav-count').textContent = `Favoritos: ${favs}/${cap} · toque num herói para marcar ou desmarcar`;
  const list = sortHeroes(game.heroes, 'rarity-desc');
  setHTML('house-fav-grid', list.map((h) => houseHeroTile(h, { locked: !h.houseFavorite && favs >= cap })).join(''));
}

$('house-favorites').addEventListener('click', () => {
  renderHouseFavorites();
  $('house-fav-modal').classList.add('open');
});
$('house-fav-ok').addEventListener('click', () => $('house-fav-modal').classList.remove('open'));
$('house-fav-grid').addEventListener('click', (e) => {
  const cell = e.target.closest('[data-fav-id]');
  if (!cell) return;
  const hero = game.heroes.find((h) => h.id === Number(cell.dataset.favId));
  if (!hero) return;
  if (!game.toggleHouseFavorite(hero)) {
    showToast(`Limite de favoritos: ${game.house.capacity} (o tamanho da casa).`);
    return;
  }
  saveGame(game);
  renderHouseFavorites();
  renderPanels();
});
