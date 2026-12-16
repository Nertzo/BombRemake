// Aviso de versão nova (1.0.12). O jogo aberto confere o version.json do site
// (gerado pelo tools/version.js) 30 s depois de abrir, a cada 5 minutos e ao
// voltar para a aba. Se o site tiver uma versão diferente da que está rodando,
// mostra uma faixa no topo com "Atualizar agora": salva o jogo e recarrega.
// Não recarrega sozinho (não interrompe uma fase da Aventura, por exemplo).

const UPDATE_CHECK_SECONDS = 5 * 60;
const UPDATE_SNOOZE_MS = 30 * 60 * 1000; // "Depois": volta a avisar em 30 min
const RUNNING_BUILD = (() => {
  const s = document.querySelector('script[src*="boot-loader.js"]');
  const m = s && /[?&]v=([^&]+)/.exec(s.getAttribute('src'));
  return m ? m[1] : GAME_VERSION;
})();
let updateSnoozedUntil = 0;
let updateFound = null;

async function checkForUpdate() {
  if (Date.now() < updateSnoozedUntil || !navigator.onLine) return;
  try {
    const res = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const info = await res.json();
    if (info && info.build && info.build !== RUNNING_BUILD) showUpdateBanner(info);
  } catch { /* sem internet ou arquivo ausente: tenta depois */ }
}

function showUpdateBanner(info) {
  updateFound = info;
  $('update-version').textContent = info.version || info.build;
  $('update-banner').hidden = false;
}

$('update-now').addEventListener('click', async () => {
  $('update-now').disabled = true;
  $('update-now').textContent = 'Atualizando...';
  try {
    if (!autosaveBlocked) saveGame(game);
    await flushSave();
    // Logado: manda o progresso para a nuvem antes (sem internet, segue assim mesmo).
    if (typeof cloud !== 'undefined' && cloud.user && !cloud.busy) await Promise.race([cloudUpload(), new Promise((r) => setTimeout(r, 4000))]).catch(() => {});
  } finally {
    location.reload();
  }
});
$('update-later').addEventListener('click', () => {
  $('update-banner').hidden = true;
  updateSnoozedUntil = Date.now() + UPDATE_SNOOZE_MS;
});

setTimeout(checkForUpdate, 30000);
setInterval(checkForUpdate, UPDATE_CHECK_SECONDS * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForUpdate(); });
