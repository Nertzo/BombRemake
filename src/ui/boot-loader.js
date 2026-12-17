// Carregador do jogo e armazenamento do save (1.0.9).
//
// O save fica no IndexedDB do navegador: sem o limite de ~5 MB do
// localStorage e sem travar a tela ao salvar. Uma cópia pequena continua no
// localStorage (reserva: navegador sem IndexedDB ou com o IndexedDB com
// problema). Ao abrir, vale o save mais novo dos dois, então quem já tinha um
// save no localStorage passa para o IndexedDB sozinho, no primeiro salvamento.
//
// Como o IndexedDB só responde de forma assíncrona e os scripts do jogo
// precisam do save ao carregar, este arquivo lê o save primeiro e só então
// carrega os scripts do jogo, na ordem em que estão no <template id="game-scripts">.
// Também pede ao navegador armazenamento persistente (não apagar o save
// sozinho) e registra o service worker (jogo instalável e offline).

const SAVE_DB_NAME = 'bomber-idle';
const SAVE_DB_STORE = 'saves';

const saveStore = (() => {
  let dbPromise = null;
  const open = () => {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        if (!('indexedDB' in window)) { reject(new Error('Navegador sem IndexedDB')); return; }
        const req = indexedDB.open(SAVE_DB_NAME, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(SAVE_DB_STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        req.onblocked = () => reject(new Error('IndexedDB bloqueado'));
      });
    }
    return dbPromise;
  };
  const run = (mode, fn) => open().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(SAVE_DB_STORE, mode);
    const req = fn(tx.objectStore(SAVE_DB_STORE));
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Gravação cancelada'));
  }));
  return {
    available: 'indexedDB' in window,
    preloaded: null,   // texto do save lido do IndexedDB antes do jogo carregar
    persisted: null,   // o navegador garantiu não apagar sozinho? (true/false/null = não sabe)
    lastError: null,
    get: (key) => run('readonly', (s) => s.get(key)),
    put: (key, value) => run('readwrite', (s) => s.put(value, key)),
    del: (key) => run('readwrite', (s) => s.delete(key)),
  };
})();

(async () => {
  try {
    // Se o IndexedDB não responder em 3 s, o jogo abre com o localStorage.
    saveStore.preloaded = await Promise.race([
      saveStore.get('save'),
      new Promise((resolve) => setTimeout(() => resolve(null), 3000)),
    ]) || null;
  } catch (err) {
    saveStore.available = false;
    saveStore.lastError = err;
  }
  await loadGameScripts();
})();

// 1.0.13: baixa TODOS os scripts do jogo (em paralelo, até 3 tentativas cada)
// e só então executa, na ordem. Antes, se um arquivo falhasse (rede instável,
// site no meio de uma publicação), o jogo abria incompleto: erros como
// "heroThink is not defined" e, no pior caso, um jogo novo salvando por cima
// do save. Agora, sem todos os arquivos, nada roda e aparece "Tentar de novo".
async function fetchScriptText(src) {
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(src, { cache: attempt ? 'reload' : 'default' });
      if (!res.ok) throw new Error(`${src}: HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  throw lastErr;
}

async function loadGameScripts() {
  const srcs = [...document.getElementById('game-scripts').content.querySelectorAll('script')].map((s) => s.getAttribute('src'));
  let texts;
  try {
    texts = await Promise.all(srcs.map(fetchScriptText));
  } catch (err) {
    showBootError(err);
    return;
  }
  srcs.forEach((src, i) => {
    const el = document.createElement('script');
    // sourceURL: os erros continuam mostrando o nome do arquivo (ex.: src/ai.js).
    el.textContent = `${texts[i]}\n//# sourceURL=${new URL(src, location.href).href}`;
    document.body.appendChild(el); // script inline roda na hora, na ordem
  });
}

function showBootError(err) {
  const box = document.createElement('div');
  box.className = 'boot-error';
  box.innerHTML = '<div class="boot-error-box"><b>Não foi possível carregar o jogo</b>'
    + '<p>A conexão falhou enquanto os arquivos do jogo eram baixados. Seu progresso está salvo e não foi alterado.</p>'
    + '<button type="button">Tentar de novo</button><small></small></div>';
  box.querySelector('small').textContent = String((err && err.message) || err);
  box.querySelector('button').addEventListener('click', () => location.reload());
  document.body.appendChild(box);
}

// Armazenamento persistente: o navegador promete não apagar os dados do site
// para liberar espaço (Chrome decide pelo uso; Firefox pode perguntar).
if (navigator.storage && navigator.storage.persisted) {
  navigator.storage.persisted().then((p) => {
    saveStore.persisted = p;
    if (!p && navigator.storage.persist) return navigator.storage.persist().then((ok) => { saveStore.persisted = ok; });
    return null;
  }).catch(() => {});
}

// Service worker (jogo instalável e abre sem internet). Só em https ou localhost.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

// Botão "Instalar o jogo" (Chrome/Edge/Android): o navegador avisa quando dá.
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  const btn = document.getElementById('install-app');
  if (btn) btn.hidden = false;
});
