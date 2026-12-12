// Missões Semanais (pop-up).
// (Parte do antigo main.js, dividido na 0.9.29. Veja docs/ARQUITETURA.md.)

// ---------- Missões semanais (aba Mapa, 0.9.9a) ----------

function renderMissions() {
  game.missions.refresh();
  const s = secondsUntilWeekReset();
  const dd = Math.floor(s / 86400);
  const hh = Math.floor((s % 86400) / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  $('missions-reset').textContent = `As missões resetam em ${dd}d ${hh}h ${mm}min (toda segunda-feira, 00:00). `
    + 'A cada etapa alcançada a recompensa é entregue na hora; a última etapa dá também a recompensa de conclusão.';
  const num = (v) => Math.floor(v).toLocaleString('pt-BR');
  setHTML('missions-list', WEEKLY_MISSIONS.map((m) => {
    const done = game.missions.isCompleted(m);
    const stage = game.missions.stage(m);
    const count = game.missions.count(m);
    const goal = game.missions.nextGoal(m);
    const steps = m.goals.map((g, i) => `<span class="mission-step ${i < stage ? 'ok' : i === stage ? 'now' : ''}">${i < stage ? '✔ ' : ''}${num(g)}</span>`).join('');
    return `
      <div class="mission ${done ? 'done' : ''}">
        <div class="mission-head"><b>${m.label}</b><span>${done ? 'Concluída ✔' : `Etapa ${stage + 1}/${m.goals.length} · ${num(count)}/${num(goal)}`}</span></div>
        <div class="muted">${m.desc}</div>
        <div class="bar"><div style="width:${Math.min(100, (100 * count) / goal)}%"></div></div>
        <div class="mission-steps">${steps}</div>
        <div class="muted">${done ? 'Todas as etapas concluídas' : `Próxima etapa: <b>${missionRewardText(stageRewardAt(m, stage + 1))}</b>`} · Conclusão: <b>${missionRewardText(m.finalReward)}</b></div>
      </div>`;
  }).join(''));
}

$('open-missions').addEventListener('click', () => {
  renderMissions();
  $('missions-modal').classList.add('open');
});
$('missions-close').addEventListener('click', () => $('missions-modal').classList.remove('open'));
