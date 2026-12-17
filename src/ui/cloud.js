// Login e save na nuvem (1.0.10), com Supabase (src/ui/cloud-config.js).
//
// - Jogar sem conta continua igual: o save fica só no aparelho.
// - Com conta: ao entrar (e ao abrir o jogo), o save da nuvem é comparado com
//   o do aparelho. Durante o jogo, o save sobe a cada CLOUD_SYNC_SECONDS e ao
//   sair da aba. O save local continua existindo (joga sem internet e
//   sincroniza quando ela voltar).
// - Cada aparelho lembra qual versão da nuvem ele já conhece (knownCloudAt,
//   o savedAt da última versão que ele baixou ou enviou). Se a nuvem tiver uma
//   versão mais nova que essa (outro aparelho jogou):
//     · aparelho sem progresso desde a última sincronização -> baixa a da nuvem;
//     · os dois jogaram -> o jogador escolhe qual save fica (nada é apagado sem perguntar).
// - O save vai compactado (gzip + base64) para a tabela public.saves (docs/supabase.sql).

const CLOUD_SYNC_SECONDS = 180;
const CLOUD_LIB_SRC = 'assets/vendor/supabase.js?v=2.120.1';
const CLOUD_KNOWN_PREFIX = 'bomber-idle-cloud-known-';

const cloud = {
  client: null,
  user: null,
  state: 'off',       // off (sem configuração) | loading | ready | error
  busy: false,
  lastSyncAt: 0,      // quando este aparelho sincronizou pela última vez (ms)
  lastError: '',
  conflictOpen: false,
  bootAt: Date.now(),
  bootSavedAt: (typeof game !== 'undefined' && game.lastSavedAt) || 0, // hora do save que abriu o jogo
};

// Este aparelho jogou desde a última versão que conhece da nuvem? (save
// aberto mais de 1 min depois dela, ou mais de 2 min jogando agora).
const cloudLocalChanged = (known) => cloud.bootSavedAt > known + 60000 || Date.now() - cloud.bootAt > 120000;

const cloudConfigured = () => !!(CLOUD_CONFIG.url && CLOUD_CONFIG.anonKey);

function cloudKnown() {
  try { return Number(localStorage.getItem(CLOUD_KNOWN_PREFIX + cloud.user.id)) || 0; } catch { return 0; }
}
function setCloudKnown(savedAt) {
  try { localStorage.setItem(CLOUD_KNOWN_PREFIX + cloud.user.id, String(savedAt)); } catch { /* só não lembra */ }
  cloud.lastSyncAt = Date.now();
}

// ---------- Compactação (gzip + base64) ----------
async function cloudPack(text) {
  if (typeof CompressionStream === 'undefined') return { format: 'json', data: text };
  const buf = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return { format: 'gzip-base64', data: btoa(bin) };
}
async function cloudUnpack(row) {
  if (row.format === 'json') return row.data;
  const bin = atob(row.data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}

// ---------- Banco ----------
const CLOUD_META_COLUMNS = 'saved_at, coins_earned, maps, game_version, device, updated_at';

async function cloudFetchMeta() {
  const { data, error } = await cloud.client.from('saves').select(CLOUD_META_COLUMNS).eq('user_id', cloud.user.id).maybeSingle();
  if (error) throw error;
  return data;
}

async function cloudUpload() {
  const save = serializeGame(game);
  const text = JSON.stringify(save);
  const packed = await cloudPack(text);
  const row = {
    user_id: cloud.user.id,
    saved_at: save.savedAt,
    format: packed.format,
    data: packed.data,
    coins_earned: Math.round(game.stats.coinsEarned),
    maps: game.mapsCompleted,
    game_version: GAME_VERSION,
    device: document.body.classList.contains('mobile') ? 'celular' : 'computador',
  };
  const { error } = await cloud.client.from('saves').upsert(row, { onConflict: 'user_id' });
  if (error) throw error;
  setCloudKnown(save.savedAt);
}

// silent: troca sem perguntar (outro aparelho jogou e este não). 1.0.13: se o
// save da nuvem tiver MENOS Renascer ou menos moedas ganhas na conta que o
// deste aparelho, não troca sozinho: pergunta (retorna false).
async function cloudDownloadAndApply({ silent = false, meta = null } = {}) {
  const { data, error } = await cloud.client.from('saves').select('saved_at, format, data').eq('user_id', cloud.user.id).single();
  if (error) throw error;
  const text = await cloudUnpack(data);
  const parsed = JSON.parse(text);
  if (silent) {
    const cloudRebirths = Number(parsed.rebirths) || 0;
    const cloudEarned = Number(parsed.stats && parsed.stats.coinsEarned) || 0;
    if (cloudRebirths < game.rebirths || cloudEarned + 1 < game.stats.coinsEarned) {
      cloudAskConflict(meta || { saved_at: data.saved_at }, { rebirths: cloudRebirths });
      return false;
    }
  }
  restoreGame(parsed); // valida: lança erro se o save estiver corrompido
  autosaveBlocked = true;
  if (!writeSaveText(text)) { autosaveBlocked = false; throw new Error('O navegador não deixou gravar o save.'); }
  setCloudKnown(data.saved_at);
  await flushSave();
  location.reload();
}

// ---------- Sincronização ----------
function cloudErrorText(err) {
  const msg = String((err && (err.message || err.error_description)) || err || '');
  if (/Invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.';
  if (/Email not confirmed/i.test(msg)) return 'Confirme o seu e-mail (veja a caixa de entrada) e entre de novo.';
  if (/already registered|already been registered/i.test(msg)) return 'Esse e-mail já tem conta. Use "Entrar".';
  if (/Password should be at least/i.test(msg)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/rate limit|too many/i.test(msg)) return 'Muitas tentativas. Espere um pouco e tente de novo.';
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return 'Sem conexão com o servidor. O jogo continua salvando no aparelho.';
  if (/relation .*saves.* does not exist|Could not find the table/i.test(msg)) return 'A tabela do save ainda não foi criada no Supabase (docs/supabase.sql).';
  return msg || 'Erro desconhecido.';
}

const fmtCloudDate = (ms) => new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

// Uma comparação com a nuvem por conta e por abertura do jogo (o evento do
// Supabase e o getSession podem avisar a mesma entrada duas vezes).
let cloudSyncedUser = null;
function cloudSyncFor(userId) {
  if (cloudSyncedUser === userId) return;
  cloudSyncedUser = userId;
  setTimeout(async () => { await cloudSyncOnLogin(); closeAuthScreen(); }, 0);
}

// Decide o que fazer ao entrar ou ao abrir o jogo já logado.
async function cloudSyncOnLogin() {
  if (!cloud.user || cloud.busy) return;
  cloud.busy = true;
  cloud.lastError = '';
  renderCloud();
  try {
    const meta = await cloudFetchMeta();
    const known = cloudKnown();
    if (!meta || meta.saved_at <= known) {
      await cloudUpload(); // a nuvem não tem nada mais novo: envia o deste aparelho
    } else if (known ? !cloudLocalChanged(known) : game.stats.playSeconds < 300) {
      // Outro aparelho jogou e este não (ou é um aparelho novo, sem progresso): baixa a da nuvem.
      if (await cloudDownloadAndApply({ silent: true, meta }) !== false) return;
    } else {
      cloudAskConflict(meta);
    }
  } catch (err) {
    cloud.lastError = cloudErrorText(err);
  } finally {
    cloud.busy = false;
    renderCloud();
  }
}

// Envio periódico: antes confere se outro aparelho não enviou um save mais novo.
async function cloudPeriodicSync() {
  if (!cloud.user || cloud.busy || cloud.conflictOpen || autosaveBlocked || offlineRunning) return;
  cloud.busy = true;
  try {
    const meta = await cloudFetchMeta();
    if (meta && meta.saved_at > cloudKnown()) cloudAskConflict(meta);
    else await cloudUpload();
    cloud.lastError = '';
  } catch (err) {
    cloud.lastError = cloudErrorText(err);
  } finally {
    cloud.busy = false;
    renderCloud();
  }
}

// extra.rebirths: Renascer do save da nuvem, quando já se sabe (1.0.13).
function cloudAskConflict(meta, extra = {}) {
  if (cloud.conflictOpen) return;
  cloud.conflictOpen = true;
  const reb = (n) => (n === undefined ? '' : ` · ${n} ponto(s) de Renascer`);
  const cloudText = `Nuvem: salvo em ${fmtCloudDate(meta.saved_at)}${meta.device ? ` (${meta.device})` : ''}${meta.coins_earned !== undefined ? ` · ${Math.round(meta.coins_earned || 0).toLocaleString('pt-BR')} moedas ganhas` : ''}${meta.maps !== undefined ? ` · ${(meta.maps || 0).toLocaleString('pt-BR')} mapas` : ''}${reb(extra.rebirths)}.`;
  const localText = `Este aparelho: agora · ${Math.round(game.stats.coinsEarned).toLocaleString('pt-BR')} moedas ganhas · ${game.mapsCompleted.toLocaleString('pt-BR')} mapas${reb(game.rebirths)}.`;
  showMessage('Qual save você quer usar?',
    `Há dois saves diferentes nesta conta.\n\n${cloudText}\n${localText}\n\nO save que você não escolher será substituído. Se tiver dúvida, exporte um backup antes (Configurações).`,
    {
      okLabel: 'Usar o da nuvem',
      cancelLabel: 'Usar o deste aparelho',
      onOk: async () => {
        cloud.conflictOpen = false;
        try { await cloudDownloadAndApply(); } catch (err) { cloud.lastError = cloudErrorText(err); renderCloud(); }
      },
      onCancel: async () => {
        cloud.conflictOpen = false;
        try { await cloudUpload(); cloud.lastError = ''; } catch (err) { cloud.lastError = cloudErrorText(err); }
        renderCloud();
      },
    });
}

// ---------- Conta ----------
const cloudRedirect = () => location.origin + location.pathname;

async function cloudSignIn(email, password) {
  const { error } = await cloud.client.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

// Retorna true se a conta precisa de confirmação por e-mail antes do login.
async function cloudSignUp(email, password, { quiet = false } = {}) {
  const { data, error } = await cloud.client.auth.signUp({ email, password, options: { emailRedirectTo: cloudRedirect() } });
  if (error) throw error;
  if (!data.session && !quiet) showMessage('Confirme o seu e-mail', `Enviamos um link de confirmação para ${email}. Abra o link e depois entre com o e-mail e a senha.`);
  return !data.session;
}

async function cloudResetPassword(email) {
  const { error } = await cloud.client.auth.resetPasswordForEmail(email, { redirectTo: cloudRedirect() });
  if (error) throw error;
  showMessage('Recuperar senha', `Se ${email} tiver conta, chegará um e-mail com o link para criar uma senha nova.`);
}

async function cloudSignOut() {
  // Envia o progresso antes de sair (sem internet, sai assim mesmo).
  try { await cloudUpload(); } catch { /* sem internet */ }
  await cloud.client.auth.signOut();
  cloudSyncedUser = null;
  openAuthScreen(); // 1.0.11: volta para a tela de conta (o jogo continua por trás)
}

// ---------- Tela (Configurações -> Conta) ----------
function renderCloud() {
  const box = $('cloud-box');
  if (!box) return;
  const err = cloud.lastError ? `<div class="error-text">${cloud.lastError}</div>` : '';
  if (!cloudConfigured()) {
    box.innerHTML = '<div class="muted">O login ainda não foi configurado neste site. O progresso fica salvo só neste aparelho.</div>';
    return;
  }
  if (cloud.state === 'loading') { box.innerHTML = '<div class="muted">Carregando...</div>'; return; }
  if (cloud.state === 'error') {
    box.innerHTML = `<div class="muted">Não foi possível carregar o login agora (sem internet?). O jogo continua salvando no aparelho.</div>${err}
      <button class="secondary" data-cloud="retry">Tentar de novo</button>`;
    return;
  }
  if (!cloud.user) {
    box.innerHTML = `
      <div class="muted">Entre para guardar o progresso na sua conta e continuar em qualquer aparelho.</div>
      <input class="cloud-input" id="cloud-email" type="email" autocomplete="email" placeholder="E-mail">
      <input class="cloud-input" id="cloud-pass" type="password" autocomplete="current-password" placeholder="Senha (mín. 6 caracteres)">
      <div class="backup-actions">
        <button class="primary" data-cloud="signin"${cloud.busy ? ' disabled' : ''}>Entrar</button>
        <button class="secondary" data-cloud="signup"${cloud.busy ? ' disabled' : ''}>Criar conta</button>
      </div>
      <button class="link-btn" data-cloud="reset">Esqueci a senha</button>
      ${err}
      <div class="muted cloud-privacy">Guardamos só o seu e-mail (para o login) e o save do jogo. Você pode sair quando quiser; o progresso continua no aparelho.</div>`;
    return;
  }
  const ago = cloud.lastSyncAt ? `${fmtCloudDate(cloud.lastSyncAt)}` : 'ainda não';
  box.innerHTML = `
    <div>Conectado como <b>${cloud.user.email}</b></div>
    <div class="muted">${cloud.busy ? 'Sincronizando...' : `Última sincronização: ${ago}. O save sobe sozinho a cada ${CLOUD_SYNC_SECONDS / 60} minutos e ao sair.`}</div>
    <div class="backup-actions">
      <button class="secondary" data-cloud="sync"${cloud.busy ? ' disabled' : ''}>Sincronizar agora</button>
      <button class="secondary" data-cloud="signout"${cloud.busy ? ' disabled' : ''}>Sair da conta</button>
    </div>
    ${err}`;
}

$('cloud-box').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-cloud]');
  if (!btn || btn.disabled) return;
  const act = btn.dataset.cloud;
  if (act === 'retry') { initCloud(); return; }
  const email = ($('cloud-email') || {}).value ? $('cloud-email').value.trim() : '';
  const pass = ($('cloud-pass') || {}).value || '';
  cloud.lastError = '';
  try {
    if (act === 'signin' || act === 'signup') {
      if (!email || !pass) { cloud.lastError = 'Preencha o e-mail e a senha.'; renderCloud(); return; }
      cloud.busy = true; renderCloud();
      if (act === 'signin') await cloudSignIn(email, pass); else await cloudSignUp(email, pass);
    } else if (act === 'reset') {
      if (!email) { cloud.lastError = 'Escreva o seu e-mail acima e clique em "Esqueci a senha" de novo.'; renderCloud(); return; }
      await cloudResetPassword(email);
    } else if (act === 'sync') {
      await cloudSyncOnLogin();
    } else if (act === 'signout') {
      cloud.busy = true; renderCloud();
      await cloudSignOut();
    }
  } catch (err) {
    cloud.lastError = cloudErrorText(err);
  } finally {
    if (act !== 'sync') cloud.busy = false;
    renderCloud();
  }
});

// ---------- Início ----------
function loadCloudLib() {
  if (window.supabase && window.supabase.createClient) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = CLOUD_LIB_SRC;
    s.onload = resolve;
    s.onerror = () => reject(new Error('Não foi possível carregar o login.'));
    document.head.appendChild(s);
  });
}

async function initCloud() {
  if (!cloudConfigured()) { renderCloud(); return; }
  cloud.state = 'loading';
  renderCloud();
  try {
    await loadCloudLib();
    if (!cloud.client) {
      cloud.client = window.supabase.createClient(CLOUD_CONFIG.url, CLOUD_CONFIG.anonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'bomber-idle-auth' },
      });
      cloud.client.auth.onAuthStateChange((event, session) => {
        const before = cloud.user && cloud.user.id;
        cloud.user = session ? session.user : null;
        if (event === 'PASSWORD_RECOVERY') cloudAskNewPassword();
        // Entrou (ou trocou de conta): compara os saves (pode baixar o da nuvem e
        // recarregar) e depois fecha a tela de conta. Fora do callback (regra do Supabase).
        if (cloud.user && cloud.user.id !== before) cloudSyncFor(cloud.user.id);
        renderCloud();
      });
    }
    const { data } = await cloud.client.auth.getSession();
    cloud.user = data.session ? data.session.user : null;
    cloud.state = 'ready';
    // 1.0.13: já logado ao abrir: compara com a nuvem agora. Antes isso
    // dependia da ordem dos eventos do Supabase e às vezes não rodava (a nuvem
    // ficava com o save antigo, por ex. de antes de um Renascer, por até 3 min).
    if (cloud.user) cloudSyncFor(cloud.user.id);
    // Sessão guardada que expirou: pede o login de novo.
    if (!cloud.user && !authGuestChosen()) openAuthScreen();
    renderCloud();
  } catch (err) {
    cloud.state = 'error';
    cloud.lastError = cloudErrorText(err);
    if (authOpen) setAuthNote('Sem conexão com o servidor de contas agora. Você pode jogar sem conta e entrar depois em Configurações → Conta.', 'error');
    renderCloud();
  }
}

// Link de "Esqueci a senha": pede a senha nova.
function cloudAskNewPassword() {
  setTimeout(async () => {
    const pass = window.prompt('Escolha uma senha nova (mínimo 6 caracteres):');
    if (!pass) return;
    const { error } = await cloud.client.auth.updateUser({ password: pass });
    showMessage(error ? 'Não foi possível trocar a senha' : 'Senha trocada', error ? cloudErrorText(error) : 'Pronto! Use a senha nova para entrar nos outros aparelhos.');
  }, 0);
}

setInterval(() => { if (document.visibilityState === 'visible') cloudPeriodicSync(); }, CLOUD_SYNC_SECONDS * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') cloudPeriodicSync(); });
$('open-settings').addEventListener('click', () => setTimeout(renderCloud, 0));

// ---------- Tela de conta (1.0.11) ----------
// Aparece ao abrir o jogo, antes da escolha de modo e do pop-up do primeiro
// herói, até o jogador entrar, criar conta ou escolher "Jogar sem conta"
// (escolha lembrada neste aparelho). Quem já está logado não vê a tela.
const AUTH_GUEST_KEY = 'bomber-idle-guest';
const authQueue = [];
let authOpen = false;
let authTab = 'signin';
let authBusy = false;

const authGuestChosen = () => { try { return localStorage.getItem(AUTH_GUEST_KEY) === '1'; } catch { return false; } };
const authHasStoredSession = () => { try { return !!localStorage.getItem('bomber-idle-auth'); } catch { return false; } };

// Roda `fn` quando a tela de conta fechar (ou já, se ela não estiver aberta).
function whenAuthDone(fn) {
  if (authOpen) authQueue.push(fn);
  else fn();
}

function openAuthScreen() {
  if (!cloudConfigured()) return;
  authOpen = true;
  $('auth-screen').classList.add('open');
  document.body.classList.add('mode-open');
  setAuthTab('signin');
}

function closeAuthScreen() {
  if (!authOpen) return;
  authOpen = false;
  $('auth-screen').classList.remove('open');
  while (authQueue.length) authQueue.shift()();
}

function setAuthNote(text, kind = '') {
  const el = $('auth-note');
  el.textContent = text;
  el.className = `auth-note${kind ? ` ${kind}` : ''}`;
}

function setAuthTab(tab) {
  authTab = tab;
  document.querySelectorAll('[data-auth-tab]').forEach((b) => b.classList.toggle('active', b.dataset.authTab === tab));
  $('auth-pass2').hidden = tab !== 'signup';
  $('auth-pass').autocomplete = tab === 'signup' ? 'new-password' : 'current-password';
  $('auth-submit').textContent = tab === 'signup' ? 'Criar conta' : 'Entrar';
  $('auth-forgot').hidden = tab === 'signup';
  setAuthNote('');
}

function setAuthBusy(busy) {
  authBusy = busy;
  for (const id of ['auth-submit', 'auth-guest', 'auth-forgot']) $(id).disabled = busy;
  if (busy) $('auth-submit').textContent = 'Aguarde...';
  else $('auth-submit').textContent = authTab === 'signup' ? 'Criar conta' : 'Entrar';
}

document.querySelectorAll('[data-auth-tab]').forEach((b) => b.addEventListener('click', () => { if (!authBusy) setAuthTab(b.dataset.authTab); }));

$('auth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (authBusy) return;
  const email = $('auth-email').value.trim();
  const pass = $('auth-pass').value;
  if (!email || !pass) { setAuthNote('Preencha o e-mail e a senha.', 'error'); return; }
  if (authTab === 'signup' && pass !== $('auth-pass2').value) { setAuthNote('As duas senhas não são iguais.', 'error'); return; }
  setAuthBusy(true);
  setAuthNote('');
  try {
    await cloudInitPromise;
    if (!cloud.client) throw new Error(cloud.lastError || 'Sem conexão com o servidor de contas.');
    if (authTab === 'signup') {
      const needsConfirm = await cloudSignUp(email, pass, { quiet: true });
      if (needsConfirm) {
        setAuthTab('signin');
        $('auth-email').value = email;
        setAuthNote(`Conta criada! Enviamos um link de confirmação para ${email}. Abra o link (veja também o spam) e depois clique em Entrar.`, 'ok');
      }
    } else {
      await cloudSignIn(email, pass);
      setAuthNote('Entrando...', 'ok'); // a tela fecha depois de sincronizar o save
    }
  } catch (err) {
    setAuthNote(cloudErrorText(err), 'error');
  } finally {
    setAuthBusy(false);
  }
});

$('auth-forgot').addEventListener('click', async () => {
  const email = $('auth-email').value.trim();
  if (!email) { setAuthNote('Escreva o seu e-mail acima e clique em "Esqueci a senha" de novo.', 'error'); return; }
  setAuthBusy(true);
  try {
    await cloudInitPromise;
    if (!cloud.client) throw new Error(cloud.lastError || 'Sem conexão com o servidor de contas.');
    await cloud.client.auth.resetPasswordForEmail(email, { redirectTo: cloudRedirect() });
    setAuthNote(`Se ${email} tiver conta, chegará um e-mail com o link para criar uma senha nova.`, 'ok');
  } catch (err) {
    setAuthNote(cloudErrorText(err), 'error');
  } finally {
    setAuthBusy(false);
  }
});

$('auth-guest').addEventListener('click', () => {
  try { localStorage.setItem(AUTH_GUEST_KEY, '1'); } catch { /* só não lembra */ }
  closeAuthScreen();
});

// Sem sessão guardada e sem ter escolhido jogar sem conta: começa na tela de conta.
if (cloudConfigured() && !authHasStoredSession() && !authGuestChosen()) openAuthScreen();
const cloudInitPromise = initCloud();
