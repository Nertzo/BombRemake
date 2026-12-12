// Roleta da Sorte: 1 giro gratuito por dia (reseta à meia-noite, pelo
// relógio do computador do jogador) + giros extras. Todas as fatias têm a
// mesma chance. Desde a 0.9.10 são 192 fatias, 40% delas vazias (77):
//   Moedas: 20x 10 · 15x 25 · 10x 50 · 5x 150 · 2x 500 · 1x 10.000
//   Heróis: 10x aleatório (chances da Loja) · 1x Super Lendário · 1x Mega (0.9.11)
//   Cupons: 10x 5% · 7x 10% · 5x 15% · 1x 50%
//   Perks de Upgrade: 10x 1 · 5x 5 · 2x 10 · 1x 15
//   Giros: 4x +5 giros
//   Essência: 5x 5 Essências

const WheelPrize = Object.freeze({
  VAZIO: 'vazio',
  MOEDAS: 'moedas',
  HEROI: 'heroi',
  CUPOM: 'cupom',
  PERK: 'perk',
  GIROS: 'giros',
  ESSENCIA: 'essencia',
});

// Prêmios (sem as vazias) e quantas fatias cada um tem.
// HEROI sem `rarities`: herói aleatório com as chances da Loja.
const WHEEL_PRIZES = Object.freeze([
  { count: 20, slice: { type: WheelPrize.MOEDAS, amount: 10 } },
  { count: 15, slice: { type: WheelPrize.MOEDAS, amount: 25 } },
  { count: 10, slice: { type: WheelPrize.MOEDAS, amount: 50 } },
  { count: 5, slice: { type: WheelPrize.MOEDAS, amount: 150 } },
  { count: 2, slice: { type: WheelPrize.MOEDAS, amount: 500 } },
  { count: 1, slice: { type: WheelPrize.MOEDAS, amount: 10000 } },
  { count: 10, slice: { type: WheelPrize.HEROI, rarities: null } },
  { count: 1, slice: { type: WheelPrize.HEROI, rarities: ['Super Lendário'] } },
  { count: 1, slice: { type: WheelPrize.HEROI, rarities: ['Mega'] } },
  { count: 10, slice: { type: WheelPrize.CUPOM, discount: 5 } },
  { count: 7, slice: { type: WheelPrize.CUPOM, discount: 10 } },
  { count: 5, slice: { type: WheelPrize.CUPOM, discount: 15 } },
  { count: 1, slice: { type: WheelPrize.CUPOM, discount: 50 } },
  { count: 10, slice: { type: WheelPrize.PERK, amount: 1 } },
  { count: 5, slice: { type: WheelPrize.PERK, amount: 5 } },
  { count: 2, slice: { type: WheelPrize.PERK, amount: 10 } },
  { count: 1, slice: { type: WheelPrize.PERK, amount: 15 } },
  { count: 4, slice: { type: WheelPrize.GIROS, amount: 5 } },
  { count: 5, slice: { type: WheelPrize.ESSENCIA, amount: 5 } },
]);
const WHEEL_EMPTY_SHARE = 0.4; // 40% da roda é vazia

function wheelPrizeLabel(slice) {
  switch (slice.type) {
    case WheelPrize.MOEDAS: return `${slice.amount.toLocaleString('pt-BR')} moedas`;
    case WheelPrize.HEROI: return slice.rarities ? `Herói ${slice.rarities[0]}` : 'Herói aleatório';
    case WheelPrize.CUPOM: return `Cupom ${slice.discount}%`;
    case WheelPrize.PERK: return slice.amount === 1 ? '1 Perk de Upgrade' : `${slice.amount} Perks de Upgrade`;
    case WheelPrize.ESSENCIA: return `${slice.amount} Essências`;
    case WheelPrize.GIROS: return `+${slice.amount} giros`;
    default: return 'Vazio';
  }
}

// Monta a roda: os prêmios ficam espalhados (ordem embaralhada com semente
// fixa, sempre igual) e as fatias vazias preenchem os espaços entre eles.
function buildWheelSlices() {
  const prizes = [];
  for (const p of WHEEL_PRIZES) for (let i = 0; i < p.count; i++) prizes.push(Object.freeze({ ...p.slice, label: wheelPrizeLabel(p.slice) }));
  let seed = 9172;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let i = prizes.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [prizes[i], prizes[j]] = [prizes[j], prizes[i]];
  }
  const total = Math.ceil(prizes.length / (1 - WHEEL_EMPTY_SHARE));
  const empty = Object.freeze({ type: WheelPrize.VAZIO, label: 'Vazio' });
  const slices = new Array(total).fill(empty);
  prizes.forEach((p, k) => { slices[Math.floor((k * total) / prizes.length)] = p; });
  return Object.freeze(slices);
}

const WHEEL_SLICES = buildWheelSlices();

// Data local no formato AAAA-MM-DD (o "dia" da roleta).
function dayKey(date = new Date()) {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

function secondsUntilMidnight(date = new Date()) {
  const midnight = new Date(date);
  midnight.setHours(24, 0, 0, 0);
  return Math.max(0, Math.ceil((midnight - date) / 1000));
}

// Sorteia a raridade entre as da fatia, na proporção da tabela da Loja
// (com uma raridade só, como a fatia Super Lendário, é sempre ela).
function rollRarityAmong(rarities, rng = Math.random) {
  const options = currentRarityChances().filter((r) => rarities.includes(r.rarity));
  const total = options.reduce((sum, r) => sum + r.chance, 0);
  let roll = rng() * total;
  for (const r of options) {
    roll -= r.chance;
    if (roll < 0) return r.rarity;
  }
  return options[options.length - 1].rarity;
}

class LuckyWheel {
  constructor() {
    this.lastSpinDay = null; // dia (AAAA-MM-DD) do último giro gratuito
    this.extraSpins = 0;     // giros extras ganhos em baús (0.9.8v); não expiram
  }

  hasDailySpin(now = new Date()) {
    return this.lastSpinDay !== dayKey(now);
  }

  canSpin(now = new Date()) {
    return this.hasDailySpin(now) || this.extraSpins > 0;
  }

  // Giros disponíveis agora (o do dia + os extras).
  spinsAvailable(now = new Date()) {
    return (this.hasDailySpin(now) ? 1 : 0) + this.extraSpins;
  }

  // Sorteia uma fatia gastando primeiro o giro do dia, depois um extra.
  // Retorna o índice, ou null se não houver giro.
  spin(rng = Math.random, now = new Date()) {
    if (this.hasDailySpin(now)) this.lastSpinDay = dayKey(now);
    else if (this.extraSpins > 0) this.extraSpins--;
    else return null;
    return Math.floor(rng() * WHEEL_SLICES.length);
  }
}
