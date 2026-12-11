// Desenho do mapa em um <canvas>. Gráficos provisórios: formas e cores simples.

const TILE_SIZE = 32;

const COLORS = {
  floor: '#4a4f6a',
  grid: 'rgba(0, 0, 0, 0.25)',
  hover: 'rgba(255, 255, 255, 0.35)',
  [ObjectType.PAREDE]: '#c9a27a',
  destrutivo: { 10: '#8a6a4a', 30: '#6e5238', 100: '#4f3a28' },
  [ObjectType.BAU_TIER01]: '#a0652e',
  [ObjectType.BAU_TIER02]: '#9aa3ad',
  [ObjectType.BAU_TIER03]: '#e8b923',
  [ObjectType.BAU_TIER04]: '#5fd4f0',
  [ObjectType.JAULA]: '#6b6b78',
};

const RAINBOW = ['#ff5252', '#ffb142', '#ffe74c', '#4cd964', '#4aa8ff', '#a66cff'];

function drawObject(ctx, obj, px, py) {
  const s = TILE_SIZE;
  const def = getObjectDef(obj.type);

  if (obj.type === ObjectType.PAREDE) {
    ctx.fillStyle = COLORS[obj.type];
    ctx.fillRect(px, py, s, s);
    return;
  }

  if (obj.type === ObjectType.DESTRUTIVO) {
    ctx.fillStyle = COLORS.destrutivo[obj.maxHp];
    ctx.fillRect(px + 3, py + 3, s - 6, s - 6);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(obj.maxHp, px + s / 2, py + s / 2);
  } else if (def.category === Category.BAU) {
    if (obj.type === ObjectType.BAU_TIER05) {
      const grad = ctx.createLinearGradient(px + 4, 0, px + s - 4, 0);
      RAINBOW.forEach((c, i) => grad.addColorStop(i / (RAINBOW.length - 1), c));
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = COLORS[obj.type];
    }
    ctx.fillRect(px + 4, py + 8, s - 8, s - 14);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(px + 4, py + 14, s - 8, 2);   // tampa
    ctx.fillRect(px + s / 2 - 2, py + 13, 4, 5); // fechadura
  } else if (obj.type === ObjectType.JAULA) {
    ctx.strokeStyle = COLORS[obj.type];
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 5, py + 5, s - 10, s - 10);
    for (let i = 1; i <= 3; i++) {
      const bx = px + 5 + ((s - 10) / 4) * i;
      ctx.beginPath();
      ctx.moveTo(bx, py + 5);
      ctx.lineTo(bx, py + s - 5);
      ctx.stroke();
    }
  }

  // Barra de vida (só quando já tomou dano)
  if (obj.hp < obj.maxHp) {
    const w = s - 6;
    ctx.fillStyle = '#300';
    ctx.fillRect(px + 3, py + s - 5, w, 3);
    ctx.fillStyle = '#4cd964';
    ctx.fillRect(px + 3, py + s - 5, w * (obj.hp / obj.maxHp), 3);
  }
}

function drawMap(ctx, map, hover) {
  ctx.fillStyle = COLORS.floor;
  ctx.fillRect(0, 0, map.cols * TILE_SIZE, map.rows * TILE_SIZE);

  for (let y = 0; y < map.rows; y++) {
    for (let x = 0; x < map.cols; x++) {
      const obj = map.getObject(x, y);
      if (obj) drawObject(ctx, obj, x * TILE_SIZE, y * TILE_SIZE);
    }
  }

  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= map.cols; x++) {
    ctx.moveTo(x * TILE_SIZE + 0.5, 0);
    ctx.lineTo(x * TILE_SIZE + 0.5, map.rows * TILE_SIZE);
  }
  for (let y = 0; y <= map.rows; y++) {
    ctx.moveTo(0, y * TILE_SIZE + 0.5);
    ctx.lineTo(map.cols * TILE_SIZE, y * TILE_SIZE + 0.5);
  }
  ctx.stroke();

  if (hover) {
    ctx.fillStyle = COLORS.hover;
    ctx.fillRect(hover.x * TILE_SIZE, hover.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
  }
}

const RARITY_COLORS = [
  '#d9d9d9', '#4cd964', '#2fb8a6', '#4aa8ff', '#a66cff',
  '#ff6ad5', '#ffb142', '#ff5252', '#00e5ff', '#fff36b',
];

function rarityColor(rarity) {
  return RARITY_COLORS[Rarity.indexOf(rarity)] || '#fff';
}

function drawBombs(ctx, game) {
  const s = TILE_SIZE;
  for (const b of game.bombs) {
    const off = b.slide ? b.slide.progress : 0;
    const cx = (b.x + (b.slide ? b.slide.dx * off : 0) + 0.5) * s;
    const cy = (b.y + (b.slide ? b.slide.dy * off : 0) + 0.5) * s;
    const pulse = 1 + 0.08 * Math.sin(game.time * (12 - b.timer * 1.5));
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.32 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rarityColor(b.owner.rarity);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(Math.ceil(b.timer), cx, cy);
  }
}

function drawExplosions(ctx, game) {
  const s = TILE_SIZE;
  for (const e of game.explosions) {
    const a = Math.max(0, e.timer / EXPLOSION_VISUAL_SECONDS);
    ctx.fillStyle = `rgba(255, 140, 30, ${0.75 * a})`;
    for (const c of e.cells) ctx.fillRect(c.x * s + 2, c.y * s + 2, s - 4, s - 4);
    ctx.fillStyle = `rgba(255, 240, 140, ${0.8 * a})`;
    for (const c of e.cells) ctx.fillRect(c.x * s + 10, c.y * s + 10, s - 20, s - 20);
  }
}

function drawHeroes(ctx, game, selectedId) {
  const s = TILE_SIZE;
  for (const h of game.mapHeroes) {
    const tx = h.moveTo ? h.x + (h.moveTo.x - h.x) * h.progress : h.x;
    const ty = h.moveTo ? h.y + (h.moveTo.y - h.y) * h.progress : h.y;
    const cx = (tx + 0.5) * s;
    const cy = (ty + 0.5) * s;

    // Alvo reservado pelo herói selecionado (Tracking de Objetivo)
    if (h.id === selectedId && h.focus) {
      ctx.strokeStyle = h.focus.shared ? '#ffb142' : '#ff5252';
      ctx.lineWidth = 3;
      ctx.strokeRect(h.focus.x * s + 1.5, h.focus.y * s + 1.5, s - 3, s - 3);
    }

    if (h.id === selectedId && h.plan) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(h.plan.spot.x * s + 2, h.plan.spot.y * s + 2, s - 4, s - 4);
      ctx.setLineDash([]);
    }

    ctx.fillStyle = rarityColor(h.rarity);
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = h.id === selectedId ? '#fff' : '#111';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#111';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(h.id, cx, cy + 1);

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

function drawGame(ctx, game, hover, selectedId) {
  drawMap(ctx, game.map, hover);
  drawBombs(ctx, game);
  drawExplosions(ctx, game);
  drawHeroes(ctx, game, selectedId);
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
