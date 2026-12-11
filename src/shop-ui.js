// Loja (0.9.8e): vitrines visuais.
// - Heróis: carrossel automático, em looping, com todas as skins e nomes.
// - Casa: prévia de cada tier, trocada com as setas ou arrastando para o lado.
// Usa `$`, `HERO_NAMES`, `heroPortrait`, `RARITY_CHANCES`, `HOUSE_TIERS`,
// `getHouseScene`, `game`, `selectedHouseTier` e `renderPanels` dos outros scripts.

// ---------- Carrossel de heróis ----------

function shuffled(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildHeroCarousel() {
  const rarities = RARITY_CHANCES.filter((r) => r.chance > 0).map((r) => r.rarity);
  // Cada skin aparece uma vez, em ordem aleatória, com uma raridade aleatória (só a cor da aura).
  const cards = shuffled(HERO_NAMES).map((name) => {
    const rarity = rarities[Math.floor(Math.random() * rarities.length)];
    const fake = { heroName: name, name, rarity };
    return `<div class="carousel-card" style="--rc:${rarityColor(rarity)}">
      ${heroPortrait(fake, 'hero-portrait carousel-img')}
      <span>${name.toUpperCase()}</span>
    </div>`;
  }).join('');
  // A lista vai duplicada: quando a primeira metade sai da tela, a animação
  // volta ao início sem emenda (looping).
  const track = $('hero-carousel-track');
  track.innerHTML = cards + cards;
  track.style.animationDuration = `${HERO_NAMES.length * 2.2}s`;
}

buildHeroCarousel();

// ---------- Prévia das casas ----------

const HOUSE_PREVIEW_COLS = 12; // casas maiores mostram só o começo da cena
let housePreviewIndex = 0;

function buildHousePreview() {
  const track = $('house-preview-track');
  track.innerHTML = HOUSE_TIERS.map((def) => `
    <div class="house-slide">
      <canvas data-tier="${def.tier}"></canvas>
      <div class="house-slide-info"><b>Tier ${def.tier} · ${def.name}</b><br>
        ${def.capacity} heróis · ${def.energyPerMinute} energia/min · ${def.price.toLocaleString('pt-BR')} moedas</div>
    </div>`).join('');
  for (const canvas of track.querySelectorAll('canvas')) {
    const def = HOUSE_TIERS[Number(canvas.dataset.tier) - 1];
    const { bg } = getHouseScene(def);
    const cols = Math.min(def.cols, HOUSE_PREVIEW_COLS);
    canvas.width = cols * 16;
    canvas.height = bg.height;
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(bg, 0, 0, cols * 16, bg.height, 0, 0, cols * 16, bg.height);
    g.strokeStyle = '#111';
    g.lineWidth = 2;
    g.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);
  }
  $('house-preview-dots').innerHTML = HOUSE_TIERS.map((d, i) => `<button data-i="${i}" aria-label="Tier ${d.tier}"></button>`).join('');
}

function showHousePreview(index, syncSelect = true) {
  housePreviewIndex = (index + HOUSE_TIERS.length) % HOUSE_TIERS.length;
  $('house-preview-track').style.transform = `translateX(-${housePreviewIndex * 100}%)`;
  $('house-preview-dots').querySelectorAll('button').forEach((b, i) => b.classList.toggle('active', i === housePreviewIndex));
  // Ver um tier que ainda dá para comprar já o escolhe para a compra.
  const tier = housePreviewIndex + 1;
  if (syncSelect && tier > game.house.tier && tier !== selectedHouseTier) {
    selectedHouseTier = tier;
    renderPanels();
  }
}

buildHousePreview();
showHousePreview(Math.max(0, Math.min(HOUSE_TIERS.length, game.house.tier + 1) - 1), false);

$('house-preview-prev').addEventListener('click', () => showHousePreview(housePreviewIndex - 1));
$('house-preview-next').addEventListener('click', () => showHousePreview(housePreviewIndex + 1));
$('house-preview-dots').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-i]');
  if (b) showHousePreview(Number(b.dataset.i));
});
// Escolher o tier na lista também mostra a prévia dele.
$('house-tier-select').addEventListener('change', (e) => showHousePreview(Number(e.target.value) - 1, false));

// Arrastar para o lado (celular ou mouse).
(() => {
  const view = $('house-preview-view');
  let startX = null;
  view.addEventListener('pointerdown', (e) => { startX = e.clientX; });
  view.addEventListener('pointerup', (e) => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    startX = null;
    if (Math.abs(dx) > 35) showHousePreview(housePreviewIndex + (dx < 0 ? 1 : -1));
  });
  view.addEventListener('pointercancel', () => { startX = null; });
})();
