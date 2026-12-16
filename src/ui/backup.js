// Backup do progresso (0.9.30): exportar e importar o save num arquivo.
//
// Formato .bidle: o mesmo JSON do save (save.js), dentro de um envelope
// { app, format, version, exportedAt, save }, compactado com gzip pelo
// próprio navegador (CompressionStream). Fica pequeno (o JSON repete muito
// os mesmos nomes, e o gzip reduz cerca de 10x) e abre rápido: descompactar
// e ler JSON é nativo do navegador.
// Navegador sem CompressionStream: o arquivo sai como JSON puro, com a
// mesma extensão; a importação aceita os dois (detecta o gzip pelos 2
// primeiros bytes).

const BACKUP_APP = 'bomber-idle';
const BACKUP_FORMAT = 1;
const BACKUP_EXT = '.bidle';
const BACKUP_LAST_KEY = 'bomber-idle-last-backup';

async function gzipText(text) {
  if (typeof CompressionStream === 'undefined') return new Blob([text]);
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Response(stream).blob();
}

async function readBackupText(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const gz = bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (!gz) return new TextDecoder().decode(bytes);
  if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador não consegue abrir backups compactados.');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

function formatKB(bytes) {
  return bytes < 1024 ? `${bytes} bytes` : `${(bytes / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} KB`;
}

function renderBackupStatus() {
  const box = $('backup-status');
  if (!box) return;
  let last = null;
  try { last = JSON.parse(localStorage.getItem(BACKUP_LAST_KEY)); } catch { /* nunca exportou */ }
  box.textContent = last
    ? `Último backup: ${new Date(last.at).toLocaleString('pt-BR')} (${formatKB(last.size)})`
    : 'Você ainda não fez nenhum backup.';
}

async function exportBackup() {
  try {
    const save = serializeGame(game); // o estado de agora (1.0.9: não lê mais o localStorage)
    saveGame(game);
    const envelope = { app: BACKUP_APP, format: BACKUP_FORMAT, version: GAME_VERSION, exportedAt: Date.now(), save };
    const blob = await gzipText(JSON.stringify(envelope));
    const day = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `bomber-idle-${day}${BACKUP_EXT}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    try { localStorage.setItem(BACKUP_LAST_KEY, JSON.stringify({ at: Date.now(), size: blob.size })); } catch { /* só não lembra */ }
    renderBackupStatus();
    showToast(`Backup exportado (${formatKB(blob.size)}).`);
  } catch (err) {
    logError('backup', err);
    showMessage('Não foi possível exportar', String(err.message || err));
  }
}

async function importBackup(file) {
  let envelope;
  try {
    envelope = JSON.parse(await readBackupText(file));
    if (!envelope || envelope.app !== BACKUP_APP || !envelope.save) throw new Error('Este arquivo não é um backup do Bomber Idle.');
    if (envelope.format > BACKUP_FORMAT) throw new Error('Backup feito numa versão mais nova do jogo. Atualize a página e tente de novo.');
    restoreGame(envelope.save); // valida: lança erro se o save estiver corrompido
  } catch (err) {
    showMessage('Backup inválido', String(err.message || err));
    return;
  }
  const when = new Date(envelope.exportedAt).toLocaleString('pt-BR');
  showMessage('Restaurar backup?',
    `Backup de ${when} (versão ${envelope.version || '?'}). O progresso atual será substituído por ele. Isso não pode ser desfeito.`,
    {
      okLabel: 'Restaurar',
      onOk: () => {
        const save = envelope.save;
        // O tempo entre o backup e agora não vira progresso offline.
        save.savedAt = Date.now();
        autosaveBlocked = true;
        if (!writeSaveText(JSON.stringify(save))) {
          autosaveBlocked = false;
          showMessage('Não foi possível restaurar', 'O navegador não deixou gravar o save.');
          return;
        }
        flushSave().then(() => location.reload());
      },
    });
}

$('backup-export').addEventListener('click', exportBackup);
$('backup-import').addEventListener('click', () => $('backup-file').click());
$('backup-file').addEventListener('change', (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = ''; // permite escolher o mesmo arquivo de novo
  if (file) importBackup(file);
});
renderBackupStatus();

// ---------- Onde o save fica (1.0.9) ----------
// Mostra nas Configurações: IndexedDB ou localStorage, armazenamento
// persistente, espaço usado e se o jogo está instalado.
const isStandaloneApp = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const isAppleMobile = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function formatBytes(b) {
  const u = [['GB', 2 ** 30], ['MB', 2 ** 20], ['KB', 2 ** 10]].find(([, v]) => b >= v);
  return u ? `${(b / u[1]).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${u[0]}` : `${b} bytes`;
}

async function renderStorageStatus() {
  const box = $('storage-status');
  if (!box) return;
  const where = hasSaveStore()
    ? (saveStore.lastError ? 'IndexedDB do navegador (o último salvamento falhou: exporte um backup)' : 'IndexedDB do navegador, com uma cópia de reserva no localStorage quando cabe')
    : 'localStorage do navegador (este navegador não liberou o IndexedDB)';
  const persisted = saveStore && saveStore.persisted;
  const lines = [`<b>Local:</b> ${where}.`];
  lines.push(persisted === true
    ? '<b>Armazenamento persistente:</b> sim, o navegador não apaga o save sozinho para liberar espaço.'
    : '<b>Armazenamento persistente:</b> ainda não concedido. O navegador pode apagar os dados do site se faltar espaço. Instalar o jogo ajuda.');
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const { usage, quota } = await navigator.storage.estimate();
      if (quota) lines.push(`<b>Espaço:</b> ${formatBytes(usage || 0)} usados de ${formatBytes(quota)} disponíveis para o site.`);
    }
  } catch { /* sem estimativa */ }
  if (isStandaloneApp()) lines.push('<b>Jogo instalado:</b> sim.');
  else if (isAppleMobile()) lines.push('<b>iPhone/iPad:</b> no Safari, dados de sites que ficam 7 dias sem uso podem ser apagados. Para evitar, instale: botão Compartilhar → "Adicionar à Tela de Início", e jogue pelo ícone.');
  box.innerHTML = lines.join('<br>');
  $('install-help').textContent = !isStandaloneApp() && !installPrompt && !isAppleMobile()
    ? 'Para instalar: no Chrome ou Edge, use o ícone de instalar na barra de endereço (ou o menu → "Instalar Bomber Idle").' : '';
}

$('install-app').hidden = !installPrompt;
$('install-app').addEventListener('click', async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  const { outcome } = await installPrompt.userChoice;
  installPrompt = null;
  $('install-app').hidden = true;
  if (outcome === 'accepted') showToast('Jogo instalado! Abra pelo ícone para jogar como app.');
  renderStorageStatus();
});
$('open-settings').addEventListener('click', () => setTimeout(renderStorageStatus, 0));
renderStorageStatus();

// ---------- Lembrete de backup (1.0.9) ----------
// Com mais de 1 hora de jogo e 7 dias (ou nunca) sem exportar, avisa uma vez
// por dia, 30 s depois de abrir o jogo.
const BACKUP_REMIND_KEY = 'bomber-idle-backup-reminded';
const BACKUP_REMIND_DAYS = 7;
setTimeout(() => {
  if (game.stats.playSeconds < 3600) return;
  let last = null;
  let reminded = 0;
  try { last = JSON.parse(localStorage.getItem(BACKUP_LAST_KEY)); reminded = Number(localStorage.getItem(BACKUP_REMIND_KEY)) || 0; } catch { /* sem dados */ }
  const days = last ? (Date.now() - last.at) / 86400000 : Infinity;
  if (days < BACKUP_REMIND_DAYS || Date.now() - reminded < 86400000) return;
  try { localStorage.setItem(BACKUP_REMIND_KEY, String(Date.now())); } catch { /* só não lembra */ }
  showToast(last
    ? `Faz ${Math.floor(days)} dias desde o seu último backup. Exporte um em Configurações → Backup do progresso.`
    : 'Você ainda não fez nenhum backup do progresso. Exporte um em Configurações → Backup do progresso.');
}, 30000);
