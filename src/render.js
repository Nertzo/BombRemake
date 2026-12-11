// Desenho do mapa em um <canvas>. Chão, paredes, blocos, baús, jaula e bomba
// usam os sprites em pixel art de sprites.js (ampliados sem suavização).

const TILE_SIZE = 32;

const COLORS = {
  hover: 'rgba(255, 255, 255, 0.35)',
};

function drawObject(ctx, obj, px, py) {
  const s = TILE_SIZE;
  const sprite = obj.type === ObjectType.BAU_TIER05
    ? rainbowChestFrame(performance.now() / 1000) // brilho em onda, animado
    : SPRITES[obj.type];
  if (sprite) ctx.drawImage(sprite, px, py, s, s);
  if (obj.type === ObjectType.PAREDE || obj.type === ObjectType.DESTRUTIVO) return;

  // Barra de vida de baús e jaulas (só quando já tomaram dano)
  if (obj.hp < obj.maxHp) {
    const w = s - 6;
    ctx.fillStyle = '#300';
    ctx.fillRect(px + 3, py + s - 5, w, 3);
    ctx.fillStyle = '#4cd964';
    ctx.fillRect(px + 3, py + s - 5, w * (obj.hp / obj.maxHp), 3);
  }
}

// Chão pré-desenhado uma vez (o tamanho do mapa não muda).
let floorCache = null;

function floorLayer(map) {
  const w = map.cols * TILE_SIZE;
  const h = map.rows * TILE_SIZE;
  if (floorCache && floorCache.width === w && floorCache.height === h) return floorCache;
  floorCache = document.createElement('canvas');
  floorCache.width = w;
  floorCache.height = h;
  const g = floorCache.getContext('2d');
  g.imageSmoothingEnabled = false;
  for (let y = 0; y < map.rows; y++) {
    for (let x = 0; x < map.cols; x++) g.drawImage(SPRITES.floor, x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
  }
  return floorCache;
}

function drawMap(ctx, map, hover) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(floorLayer(map), 0, 0);

  for (let y = 0; y < map.rows; y++) {
    for (let x = 0; x < map.cols; x++) {
      const obj = map.getObject(x, y);
      if (obj) drawObject(ctx, obj, x * TILE_SIZE, y * TILE_SIZE);
    }
  }

  if (hover) {
    ctx.fillStyle = COLORS.hover;
    ctx.fillRect(hover.x * TILE_SIZE, hover.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
  }
}

// Cores das raridades (0.9.6v), na ordem de Rarity: Comum ... Super Místico.
const RARITY_COLORS = [
  '#c7cdd2', '#30e930', '#3098e9', '#8d1aef', '#efb01a',
  '#ef1a74', '#ef4c1a', '#b02222', '#abdaf8', '#f8dcab',
];

// Versão em tom pastel (misturada com branco), para as bordas das cartas.
function rarityPastel(rarity, mix = 0.45) {
  const hex = rarityColor(rarity).slice(1);
  const c = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${c.map((v) => Math.round(v + (255 - v) * mix)).join(',')})`;
}

function rarityColor(rarity) {
  return RARITY_COLORS[Rarity.indexOf(rarity)] || '#fff';
}

function drawBombs(ctx, game) {
  const s = TILE_SIZE;
  for (const b of game.bombs) {
    const off = b.slide ? b.slide.progress : 0;
    const cx = (b.x + (b.slide ? b.slide.dx * off : 0) + 0.5) * s;
    const cy = (b.y + (b.slide ? b.slide.dy * off : 0) + 0.5) * s;
    // pulsa mais rápido perto de explodir; a faísca do pavio pisca
    const pulse = 1 + 0.08 * Math.sin(game.time * (12 - b.timer * 1.5));
    const size = s * pulse;
    const spark = Math.floor(game.time * 8) % 2 === 0;
    ctx.imageSmoothingEnabled = false;
    // sombra no chão
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.36, s * 0.3, s * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(spark ? SPRITES.bombSpark : SPRITES.bomb, cx - size / 2, cy - size / 2, size, size);
  }
}

// Explosão (0.9.8d): um raio de fogo em cruz, como nas referências.
// 1) O raio sai do centro e corre até o fim do alcance (EXPLOSION_GROW).
// 2) Fica cheio um instante.
// 3) Vai afinando no próprio raio até sumir.
// Camadas de fora para dentro: vermelho, laranja, amarelo e o miolo branco.
const EXPLOSION_GROW = 0.12;   // segundos para o raio chegar ao fim
const EXPLOSION_HOLD = 0.1;    // segundos cheio antes de afinar
const EXPLOSION_LAYERS = [
  { color: '#d8321a', width: 24 },
  { color: '#ff8a1c', width: 18 },
  { color: '#ffd23a', width: 12 },
  { color: '#fff8d0', width: 5 },
];

function drawExplosions(ctx, game) {
  const s = TILE_SIZE;
  for (const e of game.explosions) {
    const center = e.cells[0];
    const age = EXPLOSION_VISUAL_SECONDS - e.timer;
    // Comprimento de cada braço (em células), a partir das células atingidas.
    const arms = [0, 0, 0, 0]; // direita, esquerda, baixo, cima
    for (const c of e.cells) {
      if (c.y === center.y && c.x > center.x) arms[0] = Math.max(arms[0], c.x - center.x);
      if (c.y === center.y && c.x < center.x) arms[1] = Math.max(arms[1], center.x - c.x);
      if (c.x === center.x && c.y > center.y) arms[2] = Math.max(arms[2], c.y - center.y);
      if (c.x === center.x && c.y < center.y) arms[3] = Math.max(arms[3], center.y - c.y);
    }
    const reach = Math.min(1, age / EXPLOSION_GROW);           // 0 -> 1: o raio corre até o fim
    const fadeStart = EXPLOSION_GROW + EXPLOSION_HOLD;
    const fadeLen = EXPLOSION_VISUAL_SECONDS - fadeStart;
    const thin = age <= fadeStart ? 1 : Math.max(0, 1 - (age - fadeStart) / fadeLen); // 1 -> 0: afina
    const cx = (center.x + 0.5) * s;
    const cy = (center.y + 0.5) * s;
    const flicker = Math.sin(game.time * 60 + center.x * 3 + center.y) > 0 ? 2 : 0;
    for (const layer of EXPLOSION_LAYERS) {
      // Largura em passos de 2 px, para manter o visual em pixel.
      const w = Math.round(((layer.width + (layer.width > 10 ? flicker : 0)) * thin) / 2) * 2;
      if (w <= 0) continue;
      const h = w / 2;
      ctx.fillStyle = layer.color;
      const len = (n) => n * s * reach;
      // Braços (terminam meia célula depois do centro da última célula, com ponta arredondada).
      const r = len(arms[0]), l = len(arms[1]), d = len(arms[2]), u = len(arms[3]);
      const tip = (n) => (n > 0 ? s * 0.42 * reach : 0);
      ctx.fillRect(cx, cy - h, r + tip(arms[0]) - h, w);
      ctx.fillRect(cx - l - tip(arms[1]) + h, cy - h, l + tip(arms[1]) - h, w);
      ctx.fillRect(cx - h, cy, w, d + tip(arms[2]) - h);
      ctx.fillRect(cx - h, cy - u - tip(arms[3]) + h, w, u + tip(arms[3]) - h);
      const dot = (x, y, radius) => { ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill(); };
      if (arms[0]) dot(cx + r + tip(arms[0]) - h, cy, h);
      if (arms[1]) dot(cx - l - tip(arms[1]) + h, cy, h);
      if (arms[2]) dot(cx, cy + d + tip(arms[2]) - h, h);
      if (arms[3]) dot(cx, cy - u - tip(arms[3]) + h, h);
      // Centro: uma bola um pouco maior que o raio.
      dot(cx, cy, h * 1.35);
    }
  }
}

function drawHeroes(ctx, game, selectedId, showTargets) {
  const s = TILE_SIZE;
  for (const h of game.mapHeroes) {
    const tx = h.moveTo ? h.x + (h.moveTo.x - h.x) * h.progress : h.x;
    const ty = h.moveTo ? h.y + (h.moveTo.y - h.y) * h.progress : h.y;
    const cx = (tx + 0.5) * s;
    const cy = (ty + 0.5) * s;

    // Alvo reservado pelo herói selecionado (Tracking de Objetivo)
    if (showTargets && h.id === selectedId && h.focus) {
      ctx.strokeStyle = h.focus.shared ? '#ffb142' : '#ff5252';
      ctx.lineWidth = 3;
      ctx.strokeRect(h.focus.x * s + 1.5, h.focus.y * s + 1.5, s - 3, s - 3);
    }

    if (showTargets && h.id === selectedId && h.plan) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(h.plan.spot.x * s + 2, h.plan.spot.y * s + 2, s - 4, s - 4);
      ctx.setLineDash([]);
    }

    // Sprite do herói (pelo nome) sobre uma base na cor da raridade.
    // Sprite de frente, de lado ou de costas conforme a direção em que anda,
    // com os quadros de caminhada; sobe 1 pixel do sprite no meio do passo.
    const pose = h.moveTo
      ? heroWalkPose(h.x, h.y, h.moveTo.x, h.moveTo.y, h.progress, h.facingDir)
      : { dir: h.facingDir || 'front', frame: -1, flip: !!h.facingLeft };
    if (h.moveTo) { h.facingDir = pose.dir; h.facingLeft = pose.flip; }
    const bob = pose.frame % 2 === 1 ? s / 16 : 0;
    const selected = h.id === selectedId;
    // Aura da raridade: brilho na cor da raridade que pulsa devagar.
    const color = rarityColor(h.rarity);
    const pulse = 0.75 + 0.25 * Math.sin(game.time * 3 + h.id);
    const aura = ctx.createRadialGradient(cx, cy - bob, s * 0.1, cx, cy - bob, s * 0.62);
    aura.addColorStop(0, `${color}00`);
    aura.addColorStop(0.55, `${color}${Math.round(150 * pulse).toString(16).padStart(2, '0')}`);
    aura.addColorStop(1, `${color}00`);
    ctx.fillStyle = aura;
    ctx.fillRect(cx - s * 0.65, cy - bob - s * 0.65, s * 1.3, s * 1.3);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.4, s * 0.34, s * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.translate(cx, cy - bob);
    if (pose.flip) ctx.scale(-1, 1);
    ctx.drawImage(heroSprite(h, pose.dir, pose.frame), -s / 2, -s / 2, s, s);
    ctx.restore();

    if (h.state === 'descansando') {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.fillText('zZ', cx + 10, cy - 12);
    }
  }
}

function drawPopups(ctx, game) {
  const s = TILE_SIZE;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of game.popups) {
    const t = 1 - p.timer / (p.duration || COIN_POPUP_SECONDS); // 0 -> 1
    const x = (p.x + 0.5) * s;
    const y = (p.y + 0.5) * s - t * s * 0.8;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.timer / (COIN_POPUP_SECONDS * 0.4)));
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#000';
    ctx.strokeText(p.text, x, y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, x, y);
    ctx.globalAlpha = 1;
  }
}

function drawGame(ctx, game, hover, selectedId, showTargets = false) {
  drawMap(ctx, game.map, hover);
  drawBombs(ctx, game);
  drawExplosions(ctx, game);
  drawHeroes(ctx, game, selectedId, showTargets);
  drawPopups(ctx, game);

  if (game.resetTimer !== null) {
    const w = game.map.cols * TILE_SIZE;
    const h = game.map.rows * TILE_SIZE;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Mapa limpo! Gerando novo mapa...', w / 2, h / 2);
  }
}
