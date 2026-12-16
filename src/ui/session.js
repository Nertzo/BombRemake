// Salvamento automático, saída/volta da aba e progresso offline.
// (Parte do antigo main.js, dividido na 0.9.29. Veja docs/ARQUITETURA.md.)

// ---------- Salvamento automático ----------

let autosaveBlocked = false;
function autosave() {
  // Durante o cálculo offline não salva: se o jogador fechar no meio,
  // o save antigo continua valendo e o cálculo é refeito na próxima vez.
  // Com a aba escondida também não: o jogo está congelado, e salvar de novo
  // apagaria o tempo fora (que é calculado ao voltar ou ao reabrir).
  if (!autosaveBlocked && !offlineRunning && hiddenAt === null && !saveGame(game)) warnSaveFailed();
}
onSaveError = () => { if (!autosaveBlocked) warnSaveFailed(); };

// 1.0.8: o save falhava em silêncio (só no console). Agora o jogador é avisado,
// no máximo uma vez por minuto, para exportar um backup.
let lastSaveWarning = 0;
function warnSaveFailed() {
  if (Date.now() - lastSaveWarning < 60000) return;
  lastSaveWarning = Date.now();
  showToast('Não foi possível salvar o jogo (armazenamento do navegador cheio?). Exporte um backup em Configurações.');
}

// ---------- Saiu da tela e voltou ----------
// Com a aba escondida (outra aba, outro app no celular, tela bloqueada) o
// navegador congela o jogo. Ao voltar, o tempo fora é simulado: até 10s na
// hora, sem aviso; mais que isso com a tela de "Bem-vindo de volta!".
let hiddenAt = null;

function onLeave() {
  if (hiddenAt !== null) return;
  autosave();
  hiddenAt = Date.now();
}

function onReturn() {
  if (hiddenAt === null) return;
  const away = (Date.now() - hiddenAt) / 1000;
  hiddenAt = null;
  last = performance.now(); // o primeiro quadro não conta o tempo fora
  if (offlineRunning || away <= 0) return;
  if (away < OFFLINE_MIN_SECONDS) {
    for (let t = 0; t < away; t += OFFLINE_STEP_SECONDS) game.update(Math.min(OFFLINE_STEP_SECONDS, away - t));
    autosave();
  } else {
    runOfflineProgress(Math.min(away, offlineMaxSeconds(game)));
  }
}

setInterval(autosave, AUTOSAVE_SECONDS * 1000);
window.addEventListener('pagehide', onLeave);
window.addEventListener('pageshow', (e) => { if (e.persisted) onReturn(); }); // voltou do cache (celular)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') onLeave();
  else onReturn();
});

$('reset-save').addEventListener('click', () => {
  if (!confirm('Apagar todo o progresso salvo e começar do zero? Isso não pode ser desfeito.')) return;
  autosaveBlocked = true; // impede salvar de novo enquanto recarrega
  deleteSave().then(() => location.reload());
});

// ---------- Progresso offline ----------

function formatDuration(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}min`;
  if (m > 0) return `${m}min`;
  return `${Math.floor(seconds)}s`;
}

function runOfflineProgress(seconds) {
  offlineRunning = true;
  $('offline-title').textContent = 'Bem-vindo de volta!';
  $('offline-body').innerHTML = `
    <p>Você ficou fora por <b>${formatDuration(seconds)}</b>. Calculando o que seus heróis fizeram...</p>
    <div class="bar offline-bar"><div id="offline-progress" style="width:0%"></div></div>`;
  $('offline-ok').hidden = true;
  $('offline-modal').classList.add('open');

  simulateOffline(game, seconds,
    (p) => { $('offline-progress').style.width = `${Math.round(p * 100)}%`; },
    (r) => {
      offlineRunning = false;
      game.coinDrops = []; // moedas do tempo fora não voam pela tela
      last = performance.now();
      saveGame(game);
      const coins = r.coins.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const events = game.events.splice(0);
      const MAX_EVENTS = 6;
      $('offline-body').innerHTML = `
        <p>Enquanto você esteve fora por <b>${formatDuration(r.seconds)}</b>:</p>
        <div class="offline-summary">
          <div><span class="coin"></span> <b>+${coins}</b> moedas</div>
          ${r.essence > 0 ? `<div>${essenceIcon()} <b>+${fmtEssence(r.essence)}</b> Essências</div>` : ''}
          <div><b>${r.mapsCleared}</b> mapa(s) limpo(s)</div>
        </div>
        ${offlineDetails(r)}
        ${events.length ? `<div class="muted" style="text-align:left">${events.slice(-MAX_EVENTS).map((ev) => `• ${ev.text}`).join('<br>')}
          ${events.length > MAX_EVENTS ? `<br>… e mais ${events.length - MAX_EVENTS} recompensa(s)` : ''}</div>` : ''}
        ${r.estimated ? `<p class="muted">Calculado na hora pelo ritmo dos seus heróis nos últimos ${Math.min(game.rateLogMinutes, RATE_LOG_MINUTES)} minutos de jogo.</p>` : ''}
        ${r.capped ? `<p class="muted">O progresso offline vai até ${offlineMaxSeconds(game) / 3600} horas (24 h + 2 h por ponto de Renascer).</p>` : ''}`;
      $('offline-ok').hidden = false;
      renderPanels();
    });
}

// Resumo ao voltar (0.9.33): baús quebrados por tier, heróis ganhos, giros,
// cupons e Perks, com atalhos para a tela de cada um.
const OFFLINE_CHEST_ORDER = [ObjectType.BAU_TIER05, ObjectType.BAU_TIER04, ObjectType.BAU_TIER03, ObjectType.BAU_TIER02, ObjectType.BAU_TIER01];
const OFFLINE_MAX_HEROES = 8;

function offlineDetails(r) {
  const chests = OFFLINE_CHEST_ORDER.filter((t) => r.chests[t])
    .map((t) => `<span class="offline-chip" title="${CHEST_NAMES[t]}"><img class="offline-sprite" src="${SPRITES[t].toDataURL()}" alt=""> ×${fmtN(r.chests[t])}</span>`).join('');
  const heroes = [...r.heroes].sort((a, b) => Rarity.indexOf(b.rarity) - Rarity.indexOf(a.rarity));
  const heroList = heroes.slice(0, OFFLINE_MAX_HEROES).map((h) => `<span class="offline-chip">${heroPortrait(h, 'mini-portrait')} <span class="rarity" style="color:${rarityColor(h.rarity)}">${rarityIcon(h.rarity)}${h.rarity}</span></span>`).join('')
    + (heroes.length > OFFLINE_MAX_HEROES ? `<span class="offline-chip">+${heroes.length - OFFLINE_MAX_HEROES}</span>` : '');
  const coupons = Object.entries(r.coupons).map(([d, n]) => `${n}× ${d}%`).join(' · ');
  const rows = [];
  if (chests) rows.push(`<div class="offline-row"><b>Baús quebrados</b><div class="offline-chips">${chests}</div></div>`);
  if (heroes.length) rows.push(`<div class="offline-row"><b>Heróis ganhos (${heroes.length})</b><div class="offline-chips">${heroList}</div></div>`);
  if (r.caged > 0) rows.push(`<div class="offline-row"><b>Heróis em jaula</b> +${r.caged} para libertar</div>`);
  if (r.spins) rows.push(`<div class="offline-row"><b>Giros da Roleta</b> +${r.spins}</div>`);
  if (coupons) rows.push(`<div class="offline-row"><b>Cupons</b> ${coupons}</div>`);
  if (r.perks) rows.push(`<div class="offline-row"><b>Perks de Upgrade</b> +${r.perks}</div>`);
  const go = [];
  if (heroes.length || r.caged > 0 || r.perks) go.push(['herois', r.caged > 0 ? 'Libertar heróis' : 'Ver heróis']);
  if (r.spins) go.push(['roleta', 'Girar a Roleta']);
  if (coupons) go.push(['loja', 'Usar cupons']);
  return (rows.length ? `<div class="offline-details">${rows.join('')}</div>` : '')
    + (go.length ? `<div class="offline-go">${go.map(([tab, label]) => `<button class="secondary" data-offline-go="${tab}">${label}</button>`).join('')}</div>` : '');
}

$('offline-body').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-offline-go]');
  if (!btn) return;
  $('offline-modal').classList.remove('open');
  if (typeof setModeScreen === 'function') setModeScreen(false);
  showTab(btn.dataset.offlineGo);
});

$('offline-ok').addEventListener('click', () => $('offline-modal').classList.remove('open'));
