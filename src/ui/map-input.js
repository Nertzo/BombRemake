// Controles do mapa: passar o mouse e clicar num herói (menu de status).
// (Parte do antigo main.js, dividido na 0.9.29. Veja docs/ARQUITETURA.md.)

// ---------- Controles ----------

function cellFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((e.clientX - rect.left) / rect.width) * game.map.cols);
  const y = Math.floor(((e.clientY - rect.top) / rect.height) * game.map.rows);
  return game.map.inBounds(x, y) ? { x, y } : null;
}

canvas.addEventListener('mousemove', (e) => { hover = cellFromEvent(e); });

// Clique num herói do mapa: seleciona e abre o menu com status e habilidades.
// Clique fora de herói fecha o menu.
canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const fx = ((e.clientX - rect.left) / rect.width) * game.map.cols - 0.5;
  const fy = ((e.clientY - rect.top) / rect.height) * game.map.rows - 0.5;
  let best = null;
  let bestDist = 0.75; // até ~3/4 de célula do centro do herói
  for (const h of [...game.mapHeroes, ...game.sleepingHeroes.filter((x) => x.sleepMap === game.mapNumber)]) {
    const hx = h.moveTo ? h.x + (h.moveTo.x - h.x) * h.progress : h.x;
    const hy = h.moveTo ? h.y + (h.moveTo.y - h.y) * h.progress : h.y;
    const d = Math.hypot(hx - fx, hy - fy);
    if (d < bestDist) { best = h; bestDist = d; }
  }
  selectedId = best ? best.id : null;
  renderPanels();
});
canvas.addEventListener('mouseleave', () => { hover = null; });

$('regen').addEventListener('click', () => game.newMap());
$('add-hero').addEventListener('click', () => {
  if (!game.addHero(randomHero())) alert(`Limite de ${HERO_LIMIT} heróis atingido.`);
  renderPanels();
});
function showHeroPopup(h, title, note = 'O herói já foi para o mapa trabalhar.') {
  $('released-title').textContent = title;
  const s = h.stats;
  $('released-hero').innerHTML = `
    ${heroCardTile(h, { cls: 'popup' })}
    <div><b>${h.name}</b></div>
    <div class="released-stats">
      <span>${statIcon('poder')}${statText(h, 'poder')}</span><span>${statIcon('velocidade')}${statText(h, 'velocidade')}</span>
      <span>${statIcon('estamina')}${statText(h, 'estamina')}</span><span>${statIcon('bombas')}${s.bombas}</span>
      <span>${statIcon('distancia')}${s.distancia}</span>
      <span><span class="ico-battery"></span>${heroMaxEnergy(h)}</span>
    </div>
    <div class="muted" style="margin-top:6px">${note}</div>`;
  $('released-modal').classList.add('open');
}

$('release-hero').addEventListener('click', () => {
  const results = game.releaseAllCagedHeroes();
  if (results.length === 1 && results[0].place === HeroPlace.HEROIS) showHeroPopup(results[0].hero, 'Herói libertado!');
  else if (results.length) {
    showBuyResults(results, 0, results.length === 1 ? 'Herói libertado!' : `${results.length} heróis libertados!`);
    if (game.cagedHeroes.length) {
      $('buy-result-note').textContent += ` ${game.cagedHeroes.length} continuam presos: o Depósito de Heróis está cheio.`;
    }
  }
  saveGame(game);
  renderPanels();
});
$('released-ok').addEventListener('click', () => $('released-modal').classList.remove('open'));

$('add-coins').addEventListener('click', () => { game.wallet.add(1000); renderPanels(); });
// Teste (0.9.46): ainda não há como ganhar itens no jogo.
$('map-theme').addEventListener('click', () => {
  game.map.theme = MAP_THEME_LIST[(MAP_THEME_LIST.indexOf(game.map.theme) + 1) % MAP_THEME_LIST.length];
  showToast(`Tema do mapa: ${MAP_THEME_NAMES[game.map.theme]}`);
  renderPanels();
});

$('add-items').addEventListener('click', () => {
  let added = 0;
  for (let i = 0; i < 10; i++) {
    const rarity = Rarity[Math.floor(Math.random() * Rarity.length)];
    if (game.addItem(i % 2 ? randomArtifact(Math.random, rarity) : randomEquipment(Math.random, rarity))) added++;
  }
  showToast(added ? `+${added} itens no Inventário` : 'Inventário cheio');
  renderPanels();
});
$('pause').addEventListener('click', (e) => {
  paused = !paused;
  e.target.textContent = paused ? 'Continuar' : 'Pausar';
});
