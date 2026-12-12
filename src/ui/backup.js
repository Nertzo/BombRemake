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
    saveGame(game); // garante o estado de agora
    const save = JSON.parse(localStorage.getItem(SAVE_KEY));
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
        try {
          localStorage.setItem(SAVE_KEY, JSON.stringify(save));
        } catch (err) {
          autosaveBlocked = false;
          showMessage('Não foi possível restaurar', String(err.message || err));
          return;
        }
        location.reload();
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
