// Roleta da Sorte diária: 1 giro gratuito por dia (reseta à meia-noite,
// pelo relógio do computador do jogador). 32 fatias com a mesma chance (0.9.4v):
//   8x Vazio · 12x 5 moedas · 6x 10 moedas · 4x 50 moedas · 1x 150 moedas
//   · 1x herói Super Lendário

const WheelPrize = Object.freeze({
  VAZIO: 'vazio',
  MOEDAS: 'moedas',
  HEROI: 'heroi',
});

// Ordem das fatias na roda (sentido horário, começando no topo).
// Os prêmios ficam intercalados com as fatias vazias.
const WHEEL_SLICES = Object.freeze([
  { type: WheelPrize.HEROI, rarities: ['Super Lendário'], label: 'S. Lendário' },
  { type: WheelPrize.MOEDAS, amount: 5, label: '5' },
  { type: WheelPrize.VAZIO, label: 'Vazio' },
  { type: WheelPrize.MOEDAS, amount: 5, label: '5' },
  { type: WheelPrize.MOEDAS, amount: 50, label: '50' },
  { type: WheelPrize.MOEDAS, amount: 10, label: '10' },
  { type: WheelPrize.VAZIO, label: 'Vazio' },
  { type: WheelPrize.MOEDAS, amount: 5, label: '5' },
  { type: WheelPrize.MOEDAS, amount: 10, label: '10' },
  { type: WheelPrize.MOEDAS, amount: 5, label: '5' },
  { type: WheelPrize.VAZIO, label: 'Vazio' },
  { type: WheelPrize.MOEDAS, amount: 5, label: '5' },
  { type: WheelPrize.MOEDAS, amount: 50, label: '50' },
  { type: WheelPrize.MOEDAS, amount: 10, label: '10' },
  { type: WheelPrize.VAZIO, label: 'Vazio' },
  { type: WheelPrize.MOEDAS, amount: 5, label: '5' },
  { type: WheelPrize.MOEDAS, amount: 150, label: '150' },
  { type: WheelPrize.MOEDAS, amount: 5, label: '5' },
  { type: WheelPrize.VAZIO, label: 'Vazio' },
  { type: WheelPrize.MOEDAS, amount: 5, label: '5' },
  { type: WheelPrize.MOEDAS, amount: 50, label: '50' },
  { type: WheelPrize.MOEDAS, amount: 10, label: '10' },
  { type: WheelPrize.VAZIO, label: 'Vazio' },
  { type: WheelPrize.MOEDAS, amount: 5, label: '5' },
  { type: WheelPrize.MOEDAS, amount: 10, label: '10' },
  { type: WheelPrize.MOEDAS, amount: 5, label: '5' },
  { type: WheelPrize.VAZIO, label: 'Vazio' },
  { type: WheelPrize.MOEDAS, amount: 5, label: '5' },
  { type: WheelPrize.MOEDAS, amount: 50, label: '50' },
  { type: WheelPrize.MOEDAS, amount: 10, label: '10' },
  { type: WheelPrize.VAZIO, label: 'Vazio' },
  { type: WheelPrize.MOEDAS, amount: 5, label: '5' },
]);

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
  const options = RARITY_CHANCES.filter((r) => rarities.includes(r.rarity));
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
