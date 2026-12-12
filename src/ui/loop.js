// Loop de quadros (frame) e registro de erros mostrado nas Configurações.
// (Parte do antigo main.js, dividido na 0.9.29. Veja docs/ARQUITETURA.md.)

// ---------- Loop ----------

let last = performance.now();
let panelTimer = 0;
function frame(now) {
  // Agenda o próximo quadro antes de tudo: se algo der erro neste quadro, o
  // jogo continua rodando em vez de travar de vez.
  requestAnimationFrame(frame);
  // 0.9.9i: o horário do quadro pode vir um pouco ANTES do `last` (ao voltar
  // para a aba, `last` é posto com performance.now()). Tempo negativo deixava
  // o herói andando com progresso negativo e o desenho pedia um quadro de
  // caminhada que não existe (erro "drawHeroes ... not of type").
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  // Cada parte tem a sua proteção: um erro no desenho não para o jogo, e um
  // erro no jogo não congela a tela nem os botões.
  try {
    if (!paused && !offlineRunning) {
      const speed = Number(speedSelect.value);
      // Passos pequenos para a simulação ficar estável em velocidade alta
      const steps = Math.ceil(speed);
      for (let i = 0; i < steps; i++) game.update((dt * speed) / steps);
    }
  } catch (err) {
    logError('jogo', err);
  }
  try {
    if (!offlineRunning) {
      drainEvents();
      drainCoinDrops();
    }
  } catch (err) {
    logError('avisos', err);
  }
  try {
    // O alvo do herói selecionado (Tracking) só aparece para o Administrador.
    drawGame(ctx, game, hover, selectedId, isAdmin()); // o mapa fica sempre na tela (0.9.20)
    // Aba Casa: cena da casa com os heróis andando (house-ui.js).
    if (activeTab === 'casa' && typeof drawHouseScene === 'function') drawHouseScene();
  } catch (err) {
    logError('desenho do mapa', err);
  }
  panelTimer -= dt;
  if (panelTimer <= 0) {
    panelTimer = PANEL_REFRESH_SECONDS;
    try {
      renderPanels();
    } catch (err) {
      logError('telas', err);
    }
  }
}

// ---------- Registro de erros (0.9.7v) ----------
// Erros capturados ficam guardados (os 10 últimos) e aparecem nas
// Configurações, para o jogador poder mandar o texto se algo travar.
const ERROR_STORAGE_KEY = 'bomber-idle-errors';
let errorLog = [];
try { errorLog = JSON.parse(localStorage.getItem(ERROR_STORAGE_KEY)) || []; } catch { errorLog = []; }
// 0.9.28: cada erro guarda a versão em que aconteceu. Ao abrir uma versão
// nova, os erros de versões antigas (já corrigidos ou não) são descartados,
// para não aparecerem como se fossem da versão atual.
const GAME_VERSION = (document.getElementById('game-version') || {}).textContent || '';
errorLog = errorLog.filter((e) => e && e.version === GAME_VERSION);
try { localStorage.setItem(ERROR_STORAGE_KEY, JSON.stringify(errorLog)); } catch { /* nada */ }
const lastErrorAt = {};

function logError(where, err) {
  console.error(`Erro (${where}):`, err);
  const message = String((err && err.stack) || err).slice(0, 600);
  const key = where + message.slice(0, 80);
  if (lastErrorAt[key] && Date.now() - lastErrorAt[key] < 10000) return; // não repete o mesmo erro a cada quadro
  lastErrorAt[key] = Date.now();
  errorLog.push({ time: Date.now(), where, message, version: GAME_VERSION });
  if (errorLog.length > 10) errorLog = errorLog.slice(-10);
  try { localStorage.setItem(ERROR_STORAGE_KEY, JSON.stringify(errorLog)); } catch { /* sem espaço: só não guarda */ }
}

function renderErrorLog() {
  // Erros da IA capturados dentro do jogo entram no mesmo registro.
  for (const e of game.errorLog.splice(0)) logError(e.where, e.message);
  const box = $('error-log');
  box.hidden = errorLog.length === 0;
  $('error-log-text').value = errorLog.map((e) =>
    `[${new Date(e.time).toLocaleString('pt-BR')}] ${e.where} (versão ${e.version})\n${e.message}`).join('\n\n');
}
