// Desenho dos inimigos (0.9.71): carrega as folhas e devolve o quadro certo
// de cada animação. Usado pela prévia do Administrador e, depois, pelo
// modo Aventura.

const enemyImages = {};
function enemyImage(def) {
  if (!enemyImages[def.id]) {
    const img = new Image();
    img.src = def.sheet;
    enemyImages[def.id] = img;
  }
  return enemyImages[def.id];
}

// Quadro de uma animação no tempo t (segundos desde o início dela).
// dir: 'direita', 'esquerda', 'frente' ou 'costas'.
// Animações sem loop (morte, dano) param no último quadro; `done` avisa.
function enemyFrame(def, anim, t, dir = 'direita') {
  const a = ENEMY_ANIMS[anim] || ENEMY_ANIMS.parado;
  let i = Math.floor(t * a.fps);
  const done = !a.loop && i >= a.frames;
  i = a.loop ? i % a.frames : Math.min(a.frames - 1, i);
  return { img: enemyImage(def), sx: i * ENEMY_CELL, sy: a.row * ENEMY_CELL, size: ENEMY_CELL, flip: dir === 'esquerda', done };
}

// Desenha o inimigo com o centro dos pés em (x, y), na altura `size` (px).
function drawEnemy(ctx, def, anim, t, x, y, size, dir = 'direita') {
  const f = enemyFrame(def, anim, t, dir);
  if (!f.img.complete || !f.img.naturalWidth) return f;
  const s = size;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y);
  if (f.flip) ctx.scale(-1, 1);
  // a célula 80x80 tem o chão perto da linha 62
  ctx.drawImage(f.img, f.sx, f.sy, f.size, f.size, -s / 2, -s * (62 / 80), s, s);
  ctx.restore();
  return f;
}
