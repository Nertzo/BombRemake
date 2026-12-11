// Aviso de atualização do jogo.
//
// De tempos em tempos baixa de novo os arquivos do jogo (index.html e os
// scripts) direto do servidor, sem cache, e compara com o que foi carregado
// ao abrir a página. Se algo mudou (novo commit publicado no GitHub Pages),
// mostra a faixa "O repositório foi atualizado" com o botão Recarregar.
//
// Funciona com qualquer mudança nos arquivos, sem precisar marcar versão.
// Aberto direto do disco (file://) não há servidor para consultar: desliga.

const UPDATE_CHECK_SECONDS = 120;

const updateChecker = (() => {
  const files = [
    location.pathname.endsWith('/') ? location.pathname + 'index.html' : location.pathname,
    ...[...document.scripts].map((s) => s.getAttribute('src')).filter(Boolean),
  ];
  let baseline = null;
  let notified = false;
  let checking = false;

  // Hash simples (FNV-1a) do conteúdo de todos os arquivos.
  function hash(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16);
  }

  // `?check=` evita que o cache do navegador ou da CDN devolva a versão antiga.
  function bust(url) {
    return `${url}${url.includes('?') ? '&' : '?'}check=${Date.now()}`;
  }

  async function snapshot() {
    const texts = await Promise.all(files.map(async (f) => {
      const res = await fetch(bust(f), { cache: 'no-store' });
      if (!res.ok) throw new Error(`${f}: HTTP ${res.status}`);
      return res.text();
    }));
    return texts.map(hash).join('-');
  }

  async function check() {
    if (checking || notified || document.visibilityState === 'hidden') return;
    checking = true;
    try {
      const now = await snapshot();
      if (baseline === null) baseline = now;
      else if (now !== baseline) {
        notified = true;
        document.getElementById('update-banner').hidden = false;
      }
    } catch {
      // Sem internet ou servidor fora do ar: tenta de novo na próxima vez.
    } finally {
      checking = false;
    }
  }

  // Recarrega já com os arquivos novos: baixa de novo cada arquivo pedindo
  // ao navegador para atualizar o cache (cache: 'reload') antes de recarregar,
  // senão ele poderia reaproveitar um script antigo guardado.
  async function reloadWithUpdate() {
    const btn = document.getElementById('update-reload');
    btn.disabled = true;
    btn.textContent = 'Atualizando...';
    try { saveGame(game); } catch { /* recarrega mesmo assim */ }
    try {
      await Promise.all(files.map((f) => fetch(f, { cache: 'reload' })));
    } catch { /* recarrega mesmo assim */ }
    location.reload();
  }

  function start() {
    if (location.protocol === 'file:' || !window.fetch) return;
    document.getElementById('update-reload').addEventListener('click', reloadWithUpdate);
    document.getElementById('update-later').addEventListener('click', () => {
      document.getElementById('update-banner').hidden = true;
    });
    check(); // primeira leitura: a versão que está aberta
    setInterval(check, UPDATE_CHECK_SECONDS * 1000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check();
    });
  }

  return { start, check };
})();

updateChecker.start();
