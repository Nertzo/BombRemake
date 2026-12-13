// Início da interface: canvas do mapa, carrega o save (ou começa um jogo novo), estado global da tela (game, selectedId, activeTab...), versão Desktop/Mobile, resolução de tela (PC) e troca de abas.
// (Parte do antigo main.js, dividido na 0.9.29. Veja docs/ARQUITETURA.md.)

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);
// Ícone de moeda em pixel art (sprites.js) para todos os .coin da interface
document.documentElement.style.setProperty('--coin-icon', `url(${ICONS.coin})`);
document.documentElement.style.setProperty('--essence-icon', `url(${ICONS.essence})`);
// Essência (0.9.10): ícone e formato (duas casas, como as moedas).
const essenceIcon = () => '<span class="essence"></span>';
const fmtEssence = (v) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const speedSelect = $('speed');

const PANEL_REFRESH_SECONDS = 0.25;

// Continua o jogo salvo no navegador; se não houver, começa um novo.
let game = loadGame();
let starterHero = null;
if (!game) {
  game = new Game();
  // Início do jogo: 1 herói gratuito, com a mesma tabela de raridade da Loja.
  starterHero = game.addHero(randomHero());
  saveGame(game);
}

let hover = null;
let selectedId = null;
let paused = false;
let offlineRunning = false; // calculando o progresso offline (o jogo normal espera)
let activeTab = 'mapa';

canvas.width = game.map.cols * TILE_SIZE;
canvas.height = game.map.rows * TILE_SIZE;

const fmt = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

// ---------- Versão Desktop / Mobile ----------
// O layout se adapta sozinho: body.mobile em telas estreitas (celular, ou
// tablet em pé) e body.desktop no resto. Muda na hora se a tela girar ou a
// janela for redimensionada. O CSS de cada versão fica no index.html.
// Celular deitado (tela baixa com toque) também usa a versão Mobile.
const MOBILE_QUERY = window.matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1024px) and (orientation: portrait), (pointer: coarse) and (max-height: 500px)');
function applyLayout() {
  const mobile = MOBILE_QUERY.matches;
  document.body.classList.toggle('mobile', mobile);
  document.body.classList.toggle('desktop', !mobile);
  if (typeof applyResolution === 'function') applyResolution();
}

// Resolução de tela (0.9.27, só no PC): o jogo é desenhado como se a tela
// tivesse a resolução escolhida e depois ajustado à janela (zoom da página).
// SD deixa tudo maior; QHD deixa tudo menor e com mais espaço. "Automática"
// é o tamanho normal (sem zoom). No celular não vale (zoom 1).
const RESOLUTION_STORAGE_KEY = 'bomber-idle-resolution';
const RESOLUTIONS = { auto: null, sd: [720, 480], hd: [1280, 720], fhd: [1920, 1080], qhd: [2560, 1440] };
let resolutionChoice = 'auto';
let uiZoom = 1;
function applyResolution(choice = resolutionChoice) {
  resolutionChoice = choice in RESOLUTIONS ? choice : 'auto';
  const res = RESOLUTIONS[resolutionChoice];
  const mobile = document.body.classList.contains('mobile');
  uiZoom = !res || mobile ? 1 : Math.min(window.innerWidth / res[0], window.innerHeight / res[1]);
  const root = document.documentElement.style;
  root.zoom = uiZoom === 1 ? '' : String(uiZoom);
  // vh/vw também são ampliados pelo zoom: --vh/--vw são 1% da janela já
  // descontado o zoom (o CSS usa var(--vh, 1vh)).
  if (uiZoom === 1) { root.removeProperty('--vh'); root.removeProperty('--vw'); }
  else {
    root.setProperty('--vh', `${window.innerHeight / uiZoom / 100}px`);
    root.setProperty('--vw', `${window.innerWidth / uiZoom / 100}px`);
  }
  document.querySelectorAll('.res-options .theme-option').forEach((b) => b.classList.toggle('active', b.dataset.res === resolutionChoice));
  try { localStorage.setItem(RESOLUTION_STORAGE_KEY, resolutionChoice); } catch { /* só não lembra */ }
}
window.addEventListener('resize', () => applyResolution());
applyLayout();
MOBILE_QUERY.addEventListener('change', applyLayout);

// Mapa no celular: "Mapa inteiro" (cabe na tela) ou "Ampliar" (células
// maiores, arrastando para os lados).
let mapZoomed = false;
$('map-zoom').addEventListener('click', () => {
  mapZoomed = !mapZoomed;
  document.body.classList.toggle('map-zoomed', mapZoomed);
  $('map-zoom').textContent = mapZoomed ? '🔍 Mapa inteiro' : '🔍 Ampliar mapa';
});

// ---------- Abas ----------

// 0.9.20: o mapa é a tela central o tempo todo. As outras abas (Heróis,
// Casa, Loja, Roleta, Rendimento, Renascer) abrem como janelas na frente
// dele. Cada janela ganha a faixa com o título e o botão de fechar.
const POPUP_PAGES = { casa: 'CASA', loja: 'LOJA', roleta: 'ROLETA', rendimento: 'RENDIMENTO', estatisticas: 'ESTATÍSTICAS', renascer: 'RENASCER', inventario: 'INVENTÁRIO' };
for (const [tab, title] of Object.entries(POPUP_PAGES)) {
  const page = $(`page-${tab}`);
  const scroll = document.createElement('div');
  scroll.className = 'pop-scroll';
  while (page.firstChild) scroll.appendChild(page.firstChild);
  const win = document.createElement('div');
  win.className = 'inv-window pop-window';
  win.innerHTML = `<div class="inv-ribbon">${title}</div><button class="inv-close" data-go="mapa" aria-label="Fechar">✕</button>`;
  win.appendChild(scroll);
  page.classList.add('pop-page');
  page.innerHTML = '<div class="inv-backdrop" data-go="mapa"></div>';
  page.appendChild(win);
}

function showTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.page').forEach((p) => p.classList.toggle('active', p.id === `page-${tab}` || p.id === 'page-mapa'));
  renderPanels();
}

// Menu no canto inferior direito: abre e fecha pela seta (lembra a escolha).
const DOCK_KEY = 'bomber-idle-dock-open';
function setDockOpen(open) {
  $('dock').classList.toggle('open', open);
  $('dock-toggle').setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  try { localStorage.setItem(DOCK_KEY, open ? '1' : '0'); } catch (e) { /* sem localStorage */ }
}
setDockOpen((() => { try { return localStorage.getItem(DOCK_KEY) === '1'; } catch (e) { return false; } })());
$('dock-toggle').addEventListener('click', () => setDockOpen(!$('dock').classList.contains('open')));

document.querySelector('nav').addEventListener('click', (e) => {
  const btn = e.target.closest('.tab');
  if (!btn) return;
  // Clicar de novo na aba aberta fecha a janela e volta para o mapa.
  showTab(btn.dataset.tab === activeTab ? 'mapa' : btn.dataset.tab);
});
