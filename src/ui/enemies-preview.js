// Prévia dos inimigos do modo Aventura (0.9.71), no painel do Administrador:
// cada inimigo passa por parado, andando para os 4 lados, dano e morte.
// 0.9.84: ao lado, o sprite 16x16 no estilo dos heróis (src/sprites/enemy-chibi.js),
// andando para a frente, para os lados e de costas.

const ENEMY_PREVIEW_STEPS = [
  ['parado', 'direita', 'Parado', 2.0],
  ['andando', 'direita', 'Andando → direita', 1.6],
  ['andando', 'esquerda', 'Andando ← esquerda', 1.6],
  ['andando', 'frente', 'Andando ↓ frente', 1.6],
  ['andando', 'costas', 'Andando ↑ costas', 1.6],
  ['dano', 'direita', 'Levando dano', 0.6],
  ['evaporar', 'direita', 'Morte: evaporar', 1.4],
  ['parado', 'direita', 'Parado', 0.8],
  ['desintegrar', 'direita', 'Morte: desintegrar', 1.4],
];
let enemyPreviewRaf = null;

function openEnemyPreview() {
  $('enemy-preview-grid').innerHTML = ENEMY_DEFS.map((e) => `
    <div class="enemy-preview-cell"><div class="enemy-preview-pair"><canvas width="120" height="120" data-enemy="${e.id}"></canvas><canvas width="80" height="120" data-chibi="${e.id}"></canvas></div>
      <b>${e.name}</b><span class="muted" data-enemy-label="${e.id}"></span></div>`).join('');
  $('enemy-preview-modal').classList.add('open');
  const start = performance.now();
  const total = ENEMY_PREVIEW_STEPS.reduce((s, st) => s + st[3], 0);
  const step = (now) => {
    if (!$('enemy-preview-modal').classList.contains('open')) { enemyPreviewRaf = null; return; }
    let t = ((now - start) / 1000) % total;
    let cur = ENEMY_PREVIEW_STEPS[0];
    for (const st of ENEMY_PREVIEW_STEPS) { if (t < st[3]) { cur = st; break; } t -= st[3]; }
    const [anim, dir, label] = cur;
    // andar: o desenho vai e volta um pouco na direção
    const move = anim === 'andando' ? Math.sin(t * 3) * 14 : 0;
    const dx = dir === 'direita' ? move : dir === 'esquerda' ? -move : 0;
    const dy = dir === 'frente' ? move * 0.6 : dir === 'costas' ? -move * 0.6 : 0;
    for (const c of document.querySelectorAll('#enemy-preview-grid canvas[data-enemy]')) {
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(60 + dx, 100 + dy, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
      drawEnemy(ctx, enemyDef(c.dataset.enemy), anim, t, 60 + dx, 100 + dy, 120, dir);
    }
    // Sprite 16x16: mesma direção, com os quadros de caminhada dos heróis.
    const walking = anim === 'andando';
    const cdir = dir === 'frente' ? 'front' : dir === 'costas' ? 'back' : walking ? 'side' : 'front';
    const frame = walking ? Math.floor(t * 8) % 4 : -1;
    for (const c of document.querySelectorAll('#enemy-preview-grid canvas[data-chibi]')) {
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(40 + dx * 0.5, 104 + dy, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save();
      ctx.translate(40 + dx * 0.5, 0);
      if (dir === 'esquerda' && walking) ctx.scale(-1, 1);
      ctx.drawImage(enemyChibiSprite(c.dataset.chibi, cdir, frame), -32, 40 + dy, 64, 64);
      ctx.restore();
    }
    for (const el of document.querySelectorAll('[data-enemy-label]')) el.textContent = label;
    enemyPreviewRaf = requestAnimationFrame(step);
  };
  if (!enemyPreviewRaf) enemyPreviewRaf = requestAnimationFrame(step);
}

$('enemy-preview-open').addEventListener('click', openEnemyPreview);
$('enemy-preview-close').addEventListener('click', () => $('enemy-preview-modal').classList.remove('open'));
