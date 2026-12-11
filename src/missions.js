// Missões diárias. Resetam à meia-noite (relógio do jogador, como a Roleta).
// Cada missão é concluída uma única vez por dia; a recompensa é entregue
// automaticamente ao completar.

const MissionCounter = Object.freeze({
  BLOCOS: 'blocos', // Objeto_Destrutivo destruídos
  BAUS: 'baus',
  JAULAS: 'jaulas',
});

const DAILY_MISSIONS = Object.freeze([
  { id: 'blocos50', label: 'Destrua 50 Blocos', counter: MissionCounter.BLOCOS, goal: 50, reward: { coins: 5 } },
  { id: 'blocos100', label: 'Destrua 100 Blocos', counter: MissionCounter.BLOCOS, goal: 100, reward: { coins: 10 } },
  { id: 'baus15', label: 'Destrua 15 Baús', counter: MissionCounter.BAUS, goal: 15, reward: { coins: 2.5 } },
  { id: 'baus30', label: 'Destrua 30 Baús', counter: MissionCounter.BAUS, goal: 30, reward: { coins: 5 } },
  { id: 'jaulas25', label: 'Destrua 25 Jaulas', counter: MissionCounter.JAULAS, goal: 25, reward: { hero: true } },
]);

function missionRewardText(m) {
  if (m.reward.hero) return '1 Herói aleatório';
  return `${m.reward.coins.toLocaleString('pt-BR')} moedas`;
}

class DailyMissions {
  constructor() {
    this.day = null;
    this.counters = {};
    this.completed = [];
  }

  // Começa um dia novo se a data mudou.
  refresh(now = new Date()) {
    const today = dayKey(now);
    if (this.day === today) return;
    this.day = today;
    this.counters = { [MissionCounter.BLOCOS]: 0, [MissionCounter.BAUS]: 0, [MissionCounter.JAULAS]: 0 };
    this.completed = [];
  }

  progress(m) {
    return Math.min(m.goal, this.counters[m.counter] || 0);
  }

  isCompleted(m) {
    return this.completed.includes(m.id);
  }

  // Soma no contador e retorna as missões que acabaram de ser concluídas.
  add(counter, amount = 1, now = new Date()) {
    this.refresh(now);
    this.counters[counter] = (this.counters[counter] || 0) + amount;
    const done = [];
    for (const m of DAILY_MISSIONS) {
      if (m.counter !== counter || this.isCompleted(m)) continue;
      if (this.counters[counter] >= m.goal) {
        this.completed.push(m.id);
        done.push(m);
      }
    }
    return done;
  }
}
