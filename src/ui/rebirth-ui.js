// Aba Renascer (0.9.11): progresso até a meta, bônus e o botão (o debuff fica só no Glossário).
// Usa `game`, `$`, `showToast`, `saveGame`, `fmtEssence`, `essenceIcon` e
// `autosaveBlocked` da interface (src/ui).

const REBORN_FLAG_KEY = 'bomber-idle-reborn';
const fmtMoney = (v) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const fmtPct = (v, d = 2) => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: d })}%`;

let rebirthStaticKey = '';

function rebirthBonusRows(count) {
  const now = rebirthBonuses(count);
  const next = rebirthBonuses(count + 1);
  const pp = (v) => `+${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} p.p.`;
  return [
    ['Ganho de moedas', `+${fmtPct(now.coins)}`, `+${fmtPct(next.coins)}`],
    ['Ganho de Essência', `+${fmtPct(now.essence)}`, `+${fmtPct(next.essence)}`],
    ['Baús raros (Tier 3, 4 e 5, cada)', pp(now.rareChest), pp(next.rareChest)],
    ['Heróis raros (Super Raro, Épico, Lendário e Super Lendário, cada)', pp(now.rareHero / 100), pp(next.rareHero / 100)],
    ['Giro da Roleta no baú de ouro', pp(now.spinTicket), pp(next.spinTicket)],
    ['Cupom de desconto nos blocos', pp(now.coupon), pp(next.coupon)],
  ];
}

function renderRebirthStatic() {
  const n = game.rebirths;
  const can = game.canRebirth;
  const key = `${n}|${can}`;
  if (key === rebirthStaticKey) return;
  rebirthStaticKey = key;
  const rows = rebirthBonusRows(n);
  $('rebirth-body').innerHTML = `
    <div class="rebirth-box">
      <div class="rebirth-head">
        <div><b>Renasceres feitos:</b> ${n}</div>
      </div>
      <div class="rebirth-progress"><div id="rebirth-fill"></div><span id="rebirth-pct"></span></div>
      <button class="primary rebirth-btn${can ? ' on' : ''}" id="rebirth-btn" ${can ? '' : 'disabled'}>
        ${can ? 'Você Pode Renascer' : 'Você ainda não pode renascer'}
      </button>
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
        <li>Você recomeça com 1 herói gratuito. A próxima meta fica 25% maior.</li>
      </ul>
    </div>`;
  $('rebirth-btn').addEventListener('click', onRebirthClick);
}

function renderRebirthPage() {
  renderRebirthStatic();
  const goal = game.rebirthGoal;
  const ratio = Math.min(1, game.wallet.coins / goal);
  $('rebirth-fill').style.width = `${ratio * 100}%`;
  $('rebirth-pct').textContent = `${(ratio * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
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
  const next = new Game();
  next.rebirths = game.rebirths + 1;
  next.wheel.lastSpinDay = game.wheel.lastSpinDay;
  next.missions = game.missions;
  next.upgradeQuantity = game.upgradeQuantity;
  next.applyRebirthGlobals();
  next.mapNumber = 0;
  next.newMap(); // o 1º mapa já com o bônus de baús raros
  const hero = next.addHero(randomHero());
  autosaveBlocked = true;
  saveGame(next);
  try { localStorage.setItem(REBORN_FLAG_KEY, String(hero.id)); } catch { /* só não mostra o aviso */ }
  location.reload();
}

// Depois de recarregar: aviso do Renascer com o herói inicial.
function showRebornWelcome() {
  let id = null;
  try { id = localStorage.getItem(REBORN_FLAG_KEY); localStorage.removeItem(REBORN_FLAG_KEY); } catch { /* nada */ }
  if (!id) return;
  const hero = game.heroes.find((h) => String(h.id) === id);
  if (hero) showHeroPopup(hero, `Você renasceu! (${game.rebirths}º Renascer)`, 'Seus bônus do Renascer já estão valendo. Este é o seu novo herói inicial.');
}

game.applyRebirthGlobals();
showRebornWelcome();
