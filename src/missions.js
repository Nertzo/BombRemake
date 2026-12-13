// Missões semanais evolutivas (0.9.9a). Substituem as Missões Diárias.
// Cada missão tem várias etapas (metas cada vez maiores). A cada etapa
// alcançada o jogador recebe a recompensa da etapa; ao alcançar a última
// etapa recebe também a recompensa de conclusão. Tudo é entregue na hora.
// Os contadores e as etapas resetam toda segunda-feira à 00:00 (relógio do
// jogador). As metas são o total acumulado na semana.

const MissionCounter = Object.freeze({
  BLOCOS: 'blocos', // Objeto_Destrutivo destruídos
  BAUS: 'baus',     // baús destruídos
  JAULAS: 'jaulas', // jaulas destruídas
  MOEDAS: 'moedas', // moedas ganhas no mapa (baús) nesta semana
  MAPAS: 'mapas',   // mapas concluídos nesta semana
});

// 0.9.9b: metas ajustadas para um time médio (15 Lendários/Imortais com o
// Apartamento) concluir tudo em 7 dias com folga (a conclusão fica em ~60% do
// que esse time faz numa semana fraca). As moedas por etapa dobram a cada
// etapa (stageRewards: uma recompensa por etapa).
// reward: { coins } | { hero: 'aleatorio' | raridade } | { spins }
const doubling = (first, n) => Array.from({ length: n }, (_, i) => ({ coins: first * 2 ** i }));
const WEEKLY_MISSIONS = Object.freeze([
  {
    id: 'blocos', label: 'Destruição de Bloco', desc: 'Destrua blocos (Objeto_Destrutivo)',
    counter: MissionCounter.BLOCOS,
    goals: [50, 250, 1000, 5000, 15000, 40000, 100000],
    stageRewards: doubling(15, 7), finalReward: { coins: 2000 },
  },
  {
    id: 'baus', label: 'Destruição de Baú', desc: 'Destrua baús',
    counter: MissionCounter.BAUS,
    goals: [25, 100, 400, 1000, 2500, 6000, 12000, 25000],
    stageRewards: doubling(10, 8), finalReward: { coins: 2500 },
  },
  {
    id: 'jaulas', label: 'Destruição de Jaula', desc: 'Destrua jaulas',
    counter: MissionCounter.JAULAS,
    goals: [5, 15, 30, 60, 125, 250, 500],
    stageReward: { hero: 'aleatorio' }, finalReward: { hero: 'Imortal' },
  },
  {
    id: 'moedas', label: 'Money! Money! Money!', desc: 'Ganhe moedas quebrando baús no mapa (conta só o que foi ganho nesta semana)',
    counter: MissionCounter.MOEDAS,
    goals: [500, 1000, 2500, 5000, 10000, 20000, 50000, 100000, 200000, 300000],
    stageReward: { hero: 'aleatorio' }, finalReward: { hero: 'Além' },
  },
  {
    id: 'mapas', label: 'SpeedRun de Mapa', desc: 'Conclua mapas',
    counter: MissionCounter.MAPAS,
    goals: [5, 10, 25, 50, 100, 200, 400],
    stageReward: { spins: 5 }, finalReward: { spins: 20 },
  },
]);

// Recompensa da etapa (1..N) da missão.
function stageRewardAt(m, stage) {
  return m.stageRewards ? m.stageRewards[stage - 1] : m.stageReward;
}

function missionRewardText(reward) {
  if (reward.coins) return `${reward.coins.toLocaleString('pt-BR')} moedas`;
  if (reward.spins) return `${reward.spins} giros na Roleta`;
  if (reward.hero === 'aleatorio') return '1 Herói aleatório';
  if (reward.hero) return `1 Herói ${reward.hero}`;
  return '';
}

// Semana = a segunda-feira (AAAA-MM-DD) em que ela começa.
function weekStart(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // volta até a segunda
  return d;
}
function weekKey(date = new Date()) {
  return dayKey(weekStart(date));
}
function secondsUntilWeekReset(date = new Date()) {
  const next = weekStart(date);
  next.setDate(next.getDate() + 7);
  return Math.max(0, Math.ceil((next - date) / 1000));
}

class WeeklyMissions {
  constructor() {
    this.week = null;
    this.counters = {};
    this.stages = {}; // etapas já alcançadas em cada missão
  }

  // Começa uma semana nova se a segunda-feira mudou.
  refresh(now = new Date()) {
    const key = weekKey(now);
    if (this.week === key) return;
    this.week = key;
    this.counters = {};
    for (const c of Object.values(MissionCounter)) this.counters[c] = 0;
    this.stages = {};
    for (const m of WEEKLY_MISSIONS) this.stages[m.id] = 0;
  }

  stage(m) {
    return Math.min(m.goals.length, this.stages[m.id] || 0);
  }

  isCompleted(m) {
    return this.stage(m) >= m.goals.length;
  }

  // Meta atual (a próxima etapa) e progresso até ela.
  nextGoal(m) {
    return m.goals[Math.min(this.stage(m), m.goals.length - 1)];
  }

  count(m) {
    return this.counters[m.counter] || 0;
  }

  // Soma no contador e retorna as etapas alcançadas agora:
  // [{ mission, stage (1..N), final }]. Pode pular várias de uma vez.
  add(counter, amount = 1, now = new Date()) {
    this.refresh(now);
    this.counters[counter] = (this.counters[counter] || 0) + amount;
    const reached = [];
    for (const m of WEEKLY_MISSIONS) {
      if (m.counter !== counter) continue;
      while (!this.isCompleted(m) && this.counters[counter] >= m.goals[this.stage(m)]) {
        this.stages[m.id] = this.stage(m) + 1;
        reached.push({ mission: m, stage: this.stages[m.id], final: this.isCompleted(m) });
      }
    }
    return reached;
  }
}
