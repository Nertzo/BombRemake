// Aba Renascer (0.9.11): progresso até a meta, bônus e o botão (o debuff fica só no Glossário).
// Usa `game`, `$`, `showToast`, `saveGame`, `fmtEssence`, `essenceIcon` e
// `autosaveBlocked` da interface (src/ui).

const REBORN_FLAG_KEY = 'bomber-idle-reborn';
const fmtMoney = (v) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const fmtPct = (v, d = 2) => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: d })}%`;

let rebirthStaticKey = '';

function rebirthBonusRows(count, gain = 1) {
  const now = rebirthBonuses(count);
  const next = rebirthBonuses(count + gain);
  const pp = (v) => `+${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} p.p.`;
  return [
    ['Ganho de moedas', `+${fmtPct(now.coins)}`, `+${fmtPct(next.coins)}`],
    ['Ganho de Essência', `+${fmtPct(now.essence)}`, `+${fmtPct(next.essence)}`],
    ['Heróis raros (Raro, Lendário, Imortal e Arcano, cada)', pp(now.rareHero / 100), pp(next.rareHero / 100)],
    ['Giro da Roleta no baú de ouro', pp(now.spinTicket), pp(next.spinTicket)],
    ['Cupom de desconto nos blocos', pp(now.coupon), pp(next.coupon)],
    ['Limite do progresso offline', `${24 + now.offlineHours} h`, `${24 + next.offlineHours} h`],
  ];
}

function renderRebirthStatic() {
  const n = game.rebirths;
  const can = game.canRebirth;
  const pts = game.rebirthPointsNow.points;
  const key = `${n}|${can}|${pts}`;
  if (key === rebirthStaticKey) return;
  rebirthStaticKey = key;
  const rows = rebirthBonusRows(n, Math.max(1, pts));
  $('rebirth-body').innerHTML = `
    <div class="rebirth-box">
      <div class="rebirth-head">
        <div><b>Pontos de Renascer:</b> ${n}</div>
      </div>
      <div class="rebirth-progress"><div id="rebirth-fill"></div><span id="rebirth-pct"></span></div>
      <div class="rebirth-points" id="rebirth-points"></div>
      <button class="primary rebirth-btn${can ? ' on' : ''}" id="rebirth-btn" ${can ? '' : 'disabled'}>
        ${can ? `Você Pode Renascer (+${pts} ponto${pts > 1 ? 's' : ''})` : 'Você ainda não pode renascer'}
      </button>
      <div class="muted">O progresso conta todas as moedas ganhas nesta run, mesmo as que você já gastou. Renascer não custa nada. Se passar da meta seguinte na mesma run, você ganha +1 ponto de Renascer por meta extra.</div>
    </div>

    <div class="rebirth-box">
      <b>Bônus do Renascer</b>
      <div class="muted">Cada Renascer soma estes bônus de novo. Eles nunca são apagados.</div>
      <div class="table-wrap"><table class="rebirth-table">
        <thead><tr><th>Bônus</th><th>Agora</th><th>Depois do próximo</th></tr></thead>
        <tbody>${rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td class="rebirth-next">${r[2]}</td></tr>`).join('')}</tbody>
      </table></div>
      <div class="muted">"p.p." = pontos percentuais na chance. As chances extras dos baús saem do Baú Tier 1, e as dos heróis saem do Comum.</div>
    </div>

    <div class="rebirth-box">
      <b>O que acontece ao Renascer</b>
      <ul>
        <li><b>Apagado:</b> moedas, Essência, todos os heróis (Banco, Depósito e jaulas), Casa e upgrades dela, Perks, cupons, giros extras e mapas concluídos.</li>
        <li><b>Mantido:</b> os bônus do Renascer, o giro grátis do dia e o progresso das Missões Semanais.</li>
        <li>Você recomeça com 1 herói gratuito. Cada ponto de Renascer deixa a próxima meta 25% maior.</li>
      </ul>
    </div>`;
  $('rebirth-btn').addEventListener('click', onRebirthClick);
}

// Barra (0.9.63): antes da meta, o progresso até ela; depois, o progresso
// até o próximo ponto extra. Sem mostrar valores de moedas.
function renderRebirthPage() {
  renderRebirthStatic();
  const { points, nextRatio } = game.rebirthPointsNow;
  const ratio = Math.min(1, nextRatio);
  const pctText = (ratio * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  $('rebirth-fill').style.width = `${ratio * 100}%`;
  $('rebirth-pct').textContent = points ? `Próximo ponto extra: ${pctText}%` : `${pctText}%`;
  $('rebirth-points').textContent = points
    ? `Pontos de Renascer ao renascer agora: ${points}`
    : 'Junte moedas nesta run para chegar na meta.';
}

// 0.9.26: o clique abre o pop-up "Tem certeza?" (Sim / Ainda Não).
function onRebirthClick() {
  if (!game.canRebirth) return;
  $('rebirth-confirm-modal').classList.add('open');
}
$('rebirth-confirm-no').addEventListener('click', () => $('rebirth-confirm-modal').classList.remove('open'));
$('rebirth-confirm-yes').addEventListener('click', () => {
  $('rebirth-confirm-modal').classList.remove('open');
  doRebirth();
});

// Reset completo: um jogo novo que guarda só os Renasceres, o giro do dia e
// as Missões Semanais.
function doRebirth() {
  if (!game.canRebirth) return;
  const gained = Math.max(1, game.rebirthPointsNow.points);
  const next = new Game();
  next.rebirths = game.rebirths + gained;
  next.wheel.lastSpinDay = game.wheel.lastSpinDay;
  next.missions = game.missions;
  next.stats = game.stats; // Estatísticas são da conta: não zeram no Renascer
  next.upgradeQuantity = game.upgradeQuantity;
  next.redKeys = game.redKeys;       // Modo Aventura (0.9.92): chaves e fases ficam com o jogador
  next.adventure = game.adventure;
  next.adventure.journey = null;     // 1.0.3: os heróis recomeçam, a jornada e o descanso também
  next.adventure.cooldowns = {};
  next.adventure.inRun = null;
  next.shop.pity = game.shop.pity; // 1.0.8: a Garantia da Loja continua depois do Renascer
  next.applyRebirthGlobals();
  next.mapNumber = 0;
  next.newMap(); // o 1º mapa já com o bônus de baús raros
  const hero = next.addHero(randomHero());
  autosaveBlocked = true;
  saveGame(next);
  try { localStorage.setItem(REBORN_FLAG_KEY, String(hero.id)); } catch { /* só não mostra o aviso */ }
  flushSave().then(() => location.reload()); // 1.0.9: espera o IndexedDB gravar
}

// Depois de recarregar: aviso do Renascer com o herói inicial.
function showRebornWelcome() {
  let id = null;
  try { id = localStorage.getItem(REBORN_FLAG_KEY); localStorage.removeItem(REBORN_FLAG_KEY); } catch { /* nada */ }
  if (!id) return;
  const hero = game.heroes.find((h) => String(h.id) === id);
  if (hero) showHeroPopup(hero, `Você renasceu! (${game.rebirths} pontos de Renascer)`, 'Seus bônus do Renascer já estão valendo. Este é o seu novo herói inicial.');
}

game.applyRebirthGlobals();
showRebornWelcome();
