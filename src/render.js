// Desenho do mapa em um <canvas>. Chão, paredes, blocos, baús, jaula e bomba
// usam os sprites em pixel art de sprites.js (ampliados sem suavização).

const TILE_SIZE = 32;

const COLORS = {
  hover: 'rgba(255, 255, 255, 0.35)',
};

// Tema Dungeon (0.9.53): coluna de pedra no lugar da parede e, nos blocos,
// caixa ou vaso (escolhido pela posição, sempre o mesmo na mesma célula).
const THEMED_OBJECT_INSET = 2; // px de folga de cada lado

function themedSprite(obj, theme, cx, cy) {
  if (theme === MapTheme.SANTUARIO) {
    if (obj.type === ObjectType.PAREDE) return SANTUARIO_SPRITES.pillar;
    if (obj.type === ObjectType.DESTRUTIVO) return SANTUARIO_SPRITES.vase;
    return null;
  }
  if (theme === MapTheme.ARMAZEM) {
    if (obj.type === ObjectType.PAREDE) return ARMAZEM_SPRITES.altar;
    if (obj.type === ObjectType.DESTRUTIVO) return ARMAZEM_SPRITES.barrel;
    return null;
  }
  if (theme !== MapTheme.DUNGEON) return null;
  if (obj.type === ObjectType.PAREDE) return DUNGEON_SPRITES.wall;
  if (obj.type === ObjectType.DESTRUTIVO) return ((cx * 7 + cy * 13) % 5 === 0) ? DUNGEON_SPRITES.pot : DUNGEON_SPRITES.block;
  return null;
}

function drawObject(ctx, obj, px, py, theme = MapTheme.DUNGEON) {
  const s = TILE_SIZE;
  const sprite = themedSprite(obj, theme, px / s, py / s)
    || (obj.type === ObjectType.BAU_TIER05
      ? legendaryChestFrame(performance.now() / 1000) // brilho passando, animado
      : SPRITES[obj.type]);
  if (sprite && sprite.width === CHEST_SPRITE_W) drawChestSprite(ctx, sprite, px, py, s);
  // 0.9.59: barril (Armazém) e vaso (Santuário) 2 px menores de cada lado.
  else if (sprite && (sprite === ARMAZEM_SPRITES.barrel || sprite === SANTUARIO_SPRITES.vase)) {
    ctx.drawImage(sprite, px + THEMED_OBJECT_INSET, py + THEMED_OBJECT_INSET, s - THEMED_OBJECT_INSET * 2, s - THEMED_OBJECT_INSET * 2);
  }
  else if (sprite) ctx.drawImage(sprite, px, py, s, s);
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
  if (floorCache && floorCache.width === w && floorCache.height === h && floorCache.theme === map.theme) return floorCache;
  floorCache = document.createElement('canvas');
  floorCache.theme = map.theme;
  const tile = map.theme === MapTheme.DUNGEON ? DUNGEON_SPRITES.floor
    : map.theme === MapTheme.ARMAZEM ? ARMAZEM_SPRITES.floor
    : map.theme === MapTheme.SANTUARIO ? SANTUARIO_SPRITES.floor : SPRITES.floor;
  floorCache.width = w;
  floorCache.height = h;
  const g = floorCache.getContext('2d');
  g.imageSmoothingEnabled = false;
  for (let y = 0; y < map.rows; y++) {
    for (let x = 0; x < map.cols; x++) g.drawImage(tile, x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
  }
  return floorCache;
}

function drawMap(ctx, map, hover) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(floorLayer(map), 0, 0);

  for (let y = 0; y < map.rows; y++) {
    for (let x = 0; x < map.cols; x++) {
      const obj = map.getObject(x, y);
      if (obj) drawObject(ctx, obj, x * TILE_SIZE, y * TILE_SIZE, map.theme);
    }
  }

  if (hover) {
    ctx.fillStyle = COLORS.hover;
    ctx.fillRect(hover.x * TILE_SIZE, hover.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
  }
}

// Cores das raridades (0.9.6v), na ordem de Rarity: Comum ... Cósmico.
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
    ctx.fillStyle = b.ghost ? 'rgba(20,60,140,0.22)' : 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.36, s * 0.3, s * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    // Bomba Fantasma flutua um pouco
    const gy = b.ghost ? Math.sin(game.time * 3 + b.x) * s * 0.04 : 0;
    const sprite = b.ghost ? (spark ? SPRITES.bombGhostSpark : SPRITES.bombGhost) : (spark ? SPRITES.bombSpark : SPRITES.bomb);
    ctx.drawImage(sprite, cx - size / 2, cy - size / 2 + gy, size, size);
  }
}

// Explosão (0.9.8f): estilo 16 bits, "travada" em quadros (15 por segundo).
// Sprites 16x16 em pixel art: centro, meio do braço e ponta, em 4 tamanhos.
// Quadros: o raio corre até o fim em 2 quadros, fica cheio (bordas tremendo
// de um quadro para o outro) e depois afina em degraus até sumir.
const EXPLOSION_FPS = 15;
const EXPLOSION_SIZE_BY_FRAME = [0, 0, 0, 0, 1, 1, 2, 3]; // 8 quadros
const EXPLOSION_HALF = [7, 6, 4, 2];                       // meia largura (px de 16)
const EXPLOSION_COLORS = ['#7a1008', '#d8321a', '#ff8a1c', '#ffd23a', '#fff8d0'];
const explosionSprites = {};

function explosionLayers(half) {
  return [half, half - 1, half - 2, half - 3.5, half - 5].map((v) => Math.max(0, Math.round(v)));
}

// kind: 'mid' (meio do braço), 'end' (ponta, apontando para a direita) ou 'center'.
function explosionSprite(kind, size, phase) {
  const key = `${kind}${size}${phase}`;
  if (explosionSprites[key]) return explosionSprites[key];
  const layers = explosionLayers(EXPLOSION_HALF[size]);
  const sprite = makeSprite(({ px }) => {
    for (let i = 0; i < layers.length; i++) {
      if (!layers[i]) continue;
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const dy = Math.abs(y + 0.5 - 8), dx = Math.abs(x + 0.5 - 8);
          // Chamas: as duas camadas de fora têm "dentes" que mudam a cada quadro.
          const bump = i < 2 && (x + phase * 2) % 4 < 2 ? 1 : 0;
          let h = layers[i] + bump;
          let inside;
          if (kind === 'center') {
            inside = (dx + dy) * 0.5 + Math.max(dx, dy) * 0.5 < layers[i] + 1.5;
          } else {
            if (kind === 'end') h -= Math.max(0, x - (15 - EXPLOSION_HALF[size]));
            inside = dy < h;
          }
          if (inside) px(x, y, EXPLOSION_COLORS[i]);
        }
      }
    }
  });
  explosionSprites[key] = sprite;
  return sprite;
}

function drawExplosions(ctx, game) {
  const s = TILE_SIZE;
  ctx.imageSmoothingEnabled = false;
  for (const e of game.explosions) {
    const center = e.cells[0];
    const frame = Math.floor((EXPLOSION_VISUAL_SECONDS - e.timer) * EXPLOSION_FPS);
    if (frame >= EXPLOSION_SIZE_BY_FRAME.length) continue;
    const size = EXPLOSION_SIZE_BY_FRAME[frame];
    const phase = frame % 2;
    // Comprimento de cada braço: direita, baixo, esquerda, cima.
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    const arms = dirs.map(([dx, dy]) => {
      let n = 0;
      for (const c of e.cells) {
        const k = dx ? (c.x - center.x) * dx : (c.y - center.y) * dy;
        if (k > 0 && (dx ? c.y === center.y : c.x === center.x)) n = Math.max(n, k);
      }
      return n;
    });
    const draw = (sprite, x, y, angle, half = false) => {
      ctx.save();
      ctx.translate((x + 0.5) * s, (y + 0.5) * s);
      ctx.rotate(angle);
      if (half) ctx.drawImage(sprite, 8, 0, 8, 16, 0, -s / 2, s / 2, s);
      else ctx.drawImage(sprite, -s / 2, -s / 2, s, s);
      ctx.restore();
    };
    dirs.forEach(([dx, dy], d) => {
      const full = arms[d];
      if (!full) return;
      // 1º quadro: o raio está na metade do caminho.
      const reach = frame === 0 ? Math.max(1, Math.ceil(full / 2)) : full;
      const angle = (d * Math.PI) / 2;
      draw(explosionSprite('mid', size, phase), center.x, center.y, angle, true); // do centro até a borda
      for (let i = 1; i <= reach; i++) {
        draw(explosionSprite(i === reach ? 'end' : 'mid', size, phase), center.x + dx * i, center.y + dy * i, angle);
      }
    });
    draw(explosionSprite('center', size, phase), center.x, center.y, 0);
  }
}

// Heróis descansando dormem no mapa (0.9.41): deitados, sem aura, com "Z"
// em pixel subindo. Desenhados antes das bombas, embaixo de tudo.
function drawSleepingHeroes(ctx, game, selectedId) {
  const s = TILE_SIZE;
  ctx.imageSmoothingEnabled = false;
  for (const h of game.sleepingHeroes) {
    if (!game.sleepSpot(h)) continue;
    const cx = (h.x + 0.5) * s;
    const cy = (h.y + 0.5) * s;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.3, s * 0.42, s * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    if (h.id === selectedId) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(cx, cy + s * 0.12);
    ctx.rotate(-Math.PI / 2); // deitado
    ctx.globalAlpha = 0.9;
    ctx.drawImage(heroSprite(h, 'front', -1), -s * 0.4, -s * 0.4, s * 0.8, s * 0.8);
    ctx.restore();
    // "Z" subindo: 2 letras em ciclo, cada uma some ao chegar no topo.
    ctx.font = `${Math.round(s * 0.28)}px "Press Start 2P", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1a1030';
    ctx.fillStyle = '#e8f4ff';
    for (let i = 0; i < 2; i++) {
      const t = ((game.time * 0.5 + i * 0.5 + h.id * 0.37) % 1);
      ctx.globalAlpha = t < 0.8 ? 1 : (1 - t) / 0.2;
      const zx = Math.round(cx + s * (0.22 + t * 0.15));
      const zy = Math.round(cy - s * (0.1 + t * 0.45));
      ctx.strokeText('Z', zx, zy);
      ctx.fillText('Z', zx, zy);
    }
    ctx.globalAlpha = 1;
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
  drawSleepingHeroes(ctx, game, selectedId);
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
