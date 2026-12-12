// Aba Renascer (0.9.11): progresso até a meta, bônus, debuff e o botão.
// Usa `game`, `$`, `showToast`, `saveGame`, `fmtEssence`, `essenceIcon` e
// `autosaveBlocked` do main.js.

const REBORN_FLAG_KEY = 'bomber-idle-reborn';
const fmtMoney = (v) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const fmtPct = (v, d = 2) => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: d })}%`;

let rebirthConfirmUntil = 0;
let rebirthStaticKey = '';

function rebirthBonusRows(count) {
  const now = rebirthBonuses(count);
  const next = rebirthBonuses(count + 1);
  const pp = (v) => `+${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} p.p.`;
  return [
    ['🪙 Ganho de moedas', `+${fmtPct(now.coins)}`, `+${fmtPct(next.coins)}`],
    [`${essenceIcon()} Ganho de Essência`, `+${fmtPct(now.essence)}`, `+${fmtPct(next.essence)}`],
    ['📦 Baús raros (Tier 3, 4 e 5, cada)', pp(now.rareChest), pp(next.rareChest)],
    ['💎 Heróis raros (Super Raro, Épico, Lendário e Super Lendário, cada)', pp(now.rareHero / 100), pp(next.rareHero / 100)],
    ['🎡 Giro da Roleta no baú de ouro', pp(now.spinTicket), pp(next.spinTicket)],
    ['🎟️ Cupom de desconto nos blocos', pp(now.coupon), pp(next.coupon)],
  ];
}

function renderRebirthStatic() {
  const n = game.rebirths;
  const goal = game.rebirthGoal;
  const debuff = game.incomeDebuff;
  const can = game.canRebirth;
  const confirming = can && performance.now() < rebirthConfirmUntil;
  const key = `${n}|${can}|${debuff}|${confirming}`;
  if (key === rebirthStaticKey) return;
  rebirthStaticKey = key;
  const rows = rebirthBonusRows(n);
  $('rebirth-body').innerHTML = `
    <div class="rebirth-box">
      <div class="rebirth-head">
        <div><b>Renasceres feitos:</b> ${n}</div>
        <div><b>Meta:</b> <span class="coin"></span> ${fmtMoney(goal)} moedas</div>
      </div>
      <div class="rebirth-progress"><div id="rebirth-fill"></div><span id="rebirth-pct"></span></div>
      <div class="muted" id="rebirth-balance"></div>
      <button class="${confirming ? 'danger' : 'primary'} rebirth-btn" id="rebirth-btn" ${can ? '' : 'disabled'}>
        ${confirming ? '⚠️ Confirmar Renascer: todo o progresso será apagado' : can ? '🌅 Renascer' : '🌅 Renascer (alcance a meta)'}
      </button>
      ${debuff > 0 ? `<div class="rebirth-debuff">⚠️ Debuff de rendimento ativo: <b>-${fmtPct(debuff, 0)}</b> em todos os ganhos de moedas e Essência.</div>` : ''}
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
      <b>Debuff de rendimento</b>
      <div class="muted">Guardar muitas moedas sem Renascer diminui todos os ganhos de moedas e Essência:</div>
      <div class="table-wrap"><table class="rebirth-table">
        <thead><tr><th>Saldo de moedas</th><th>Ganhos</th></tr></thead>
        <tbody>${[...REBIRTH_DEBUFFS].reverse().map((d) => `<tr class="${debuff === d.cut ? 'rebirth-active' : ''}"><td>${fmtPct(d.at, 0)} da meta (${fmtMoney(goal * d.at)})</td><td>-${fmtPct(d.cut, 0)}</td></tr>`).join('')}</tbody>
      </table></div>
      <div class="muted">Bônus de porcentagem (habilidade Mais Ganho e os bônus do Renascer) não são cortados: eles somam por fora e diminuem o efeito do debuff.</div>
    </div>

    <div class="rebirth-box">
      <b>O que acontece ao Renascer</b>
      <ul>
        <li><b>Apagado:</b> moedas, Essência, todos os heróis (Banco, Depósito e jaulas), Casa e upgrades dela, Perks, cupons, giros extras e mapas concluídos.</li>
        <li><b>Mantido:</b> os bônus do Renascer, o giro grátis do dia e o progresso das Missões Semanais.</li>
        <li>Você recomeça com 1 herói gratuito. A próxima meta sobe 25%: <span class="coin"></span> ${fmtMoney(rebirthGoal(n + 1))} moedas.</li>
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
  $('rebirth-balance').textContent = `Saldo: ${game.wallet.format()} / ${fmtMoney(goal)} moedas`;
}

function onRebirthClick() {
  if (!game.canRebirth) return;
  if (performance.now() >= rebirthConfirmUntil) {
    rebirthConfirmUntil = performance.now() + 5000; // 2º clique em até 5 s
    renderRebirthPage();
    return;
  }
  doRebirth();
}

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
  if (hero) showHeroPopup(hero, `🌅 Você renasceu! (${game.rebirths}º Renascer)`, 'Seus bônus do Renascer já estão valendo. Este é o seu novo herói inicial.');
}

game.applyRebirthGlobals();
showRebornWelcome();
