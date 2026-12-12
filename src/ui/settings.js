// Configurações: modo Administrador oculto (5 cliques), tema, tamanho da fonte, resolução (botões) e registro de erros.
// (Parte do antigo main.js, dividido na 0.9.29. Veja docs/ARQUITETURA.md.)

// ---------- Configurações: modo Usuário / Administrador ----------

const MODE_STORAGE_KEY = 'bomber-idle-mode';

function isAdmin() {
  return document.body.classList.contains('admin');
}

function setMode(mode) {
  const admin = mode === 'admin';
  document.body.classList.toggle('admin', admin);
  document.querySelectorAll('.mode-option').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  // 0.9.9j: a escolha de modo só aparece nas Configurações com o modo
  // Administrador ligado (ele é ativado clicando 5x rápido na engrenagem).
  $('admin-mode-section').hidden = !admin;
  if (!admin) {
    // Modo Usuário: jogo real, sem pausa e em velocidade normal
    paused = false;
    $('pause').textContent = 'Pausar';
    speedSelect.value = '1';
  }
  try { localStorage.setItem(MODE_STORAGE_KEY, mode); } catch { /* sem armazenamento: só não lembra o modo */ }
}

function openSettings() {
  renderErrorLog();
  $('settings-modal').classList.add('open');
}

// Acesso oculto ao modo Administrador: 5 cliques rápidos na engrenagem.
// Cada clique espera um instante antes de abrir as Configurações (a janela
// cobriria a engrenagem e impediria os próximos cliques).
const ADMIN_TAPS = 5;
const ADMIN_TAP_GAP_MS = 450;
let gearTaps = 0;
let gearTimer = null;
$('open-settings').addEventListener('click', () => {
  clearTimeout(gearTimer);
  gearTaps += 1;
  if (gearTaps >= ADMIN_TAPS) {
    gearTaps = 0;
    if (!isAdmin()) {
      setMode('admin');
      showToast('🔧 Modo Administrador ativado.');
    }
    openSettings();
    return;
  }
  gearTimer = setTimeout(() => { gearTaps = 0; openSettings(); }, ADMIN_TAP_GAP_MS);
});

// ---------- Tema: Escuro, Claro ou do Sistema (0.9.9j) ----------
const THEME_STORAGE_KEY = 'bomber-idle-theme';
const systemDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
let themeChoice = 'dark';
function applyTheme(choice) {
  themeChoice = ['dark', 'light', 'system'].includes(choice) ? choice : 'dark';
  const light = themeChoice === 'light' || (themeChoice === 'system' && systemDark && !systemDark.matches);
  document.documentElement.classList.toggle('theme-light', light);
  document.querySelectorAll('.theme-option[data-theme]').forEach((b) => b.classList.toggle('active', b.dataset.theme === themeChoice));
  try { localStorage.setItem(THEME_STORAGE_KEY, themeChoice); } catch { /* só não lembra */ }
}
document.querySelector('.theme-options').addEventListener('click', (e) => {
  const opt = e.target.closest('.theme-option');
  if (opt) applyTheme(opt.dataset.theme);
});
if (systemDark) {
  const onSystemChange = () => { if (themeChoice === 'system') applyTheme('system'); };
  if (systemDark.addEventListener) systemDark.addEventListener('change', onSystemChange);
  else if (systemDark.addListener) systemDark.addListener(onSystemChange);
}
{
  let savedTheme = 'dark';
  try { savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || 'dark'; } catch { /* padrão */ }
  applyTheme(savedTheme);
}
// Tamanho da fonte (0.9.22): escala todos os font-size em px da folha de
// estilo do jogo. Médio = tamanhos originais.
const FONT_STORAGE_KEY = 'bomber-idle-font-size';
const FONT_SCALES = { small: 0.85, medium: 1, large: 1.18 };
const fontBaseSizes = new Map();
let fontChoice = 'medium';
function collectFontRules(rules, out) {
  for (const r of rules) {
    if (r.style && r.style.fontSize && /px$/.test(r.style.fontSize)) out.push(r);
    if (r.cssRules) collectFontRules(r.cssRules, out);
  }
}
function applyFontSize(choice) {
  fontChoice = FONT_SCALES[choice] ? choice : 'medium';
  const scale = FONT_SCALES[fontChoice];
  if (!fontBaseSizes.size) {
    const rules = [];
    for (const sheet of document.styleSheets) {
      try { collectFontRules(sheet.cssRules, rules); } catch { /* folha externa */ }
    }
    for (const r of rules) {
      fontBaseSizes.set(r, { px: parseFloat(r.style.fontSize), prio: r.style.getPropertyPriority('font-size') });
    }
  }
  for (const [r, { px, prio }] of fontBaseSizes) {
    r.style.setProperty('font-size', `${Math.round(px * scale)}px`, prio);
  }
  document.documentElement.dataset.fontSize = fontChoice;
  document.querySelectorAll('.font-options .theme-option').forEach((b) => b.classList.toggle('active', b.dataset.font === fontChoice));
  try { localStorage.setItem(FONT_STORAGE_KEY, fontChoice); } catch { /* só não lembra */ }
}
document.querySelector('.res-options').addEventListener('click', (e) => {
  const opt = e.target.closest('.theme-option');
  if (opt) applyResolution(opt.dataset.res);
});
{
  let savedRes = 'auto';
  try { savedRes = localStorage.getItem(RESOLUTION_STORAGE_KEY) || 'auto'; } catch { /* padrão */ }
  applyResolution(savedRes);
}
document.querySelector('.font-options').addEventListener('click', (e) => {
  const opt = e.target.closest('.theme-option');
  if (opt) applyFontSize(opt.dataset.font);
});
{
  let savedFont = 'medium';
  try { savedFont = localStorage.getItem(FONT_STORAGE_KEY) || 'medium'; } catch { /* padrão */ }
  applyFontSize(savedFont);
}
$('error-log-copy').addEventListener('click', () => {
  const text = $('error-log-text');
  text.select();
  try { navigator.clipboard.writeText(text.value); } catch { document.execCommand('copy'); }
  showToast('Erros copiados.');
});
$('error-log-clear').addEventListener('click', () => {
  errorLog = [];
  try { localStorage.removeItem(ERROR_STORAGE_KEY); } catch { /* nada */ }
  renderErrorLog();
});
$('settings-close').addEventListener('click', () => $('settings-modal').classList.remove('open'));
document.querySelector('.mode-options').addEventListener('click', (e) => {
  const opt = e.target.closest('.mode-option');
  if (!opt) return;
  setMode(opt.dataset.mode);
  $('settings-modal').classList.remove('open');
});

let savedMode = 'usuario';
try { savedMode = localStorage.getItem(MODE_STORAGE_KEY) || 'usuario'; } catch { /* usa o padrão */ }
setMode(savedMode);
