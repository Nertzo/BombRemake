// Inimigos do modo Aventura (0.9.71): por enquanto só a arte e as
// animações, prontos para quando o modo Aventura for construído (sem vida,
// dano, IA ou recompensa ainda).
// Sprites: pacotes de criaturas comprados pelo jogador (assets/enemies/).
// Cada folha tem 8 colunas x 5 linhas de células 80x80:
//   0 parado (6 quadros) · 1 andando (8) · 2 desintegrar (8)
//   3 evaporar (8) · 4 dano, piscando em vermelho (8)
// As criaturas têm uma só vista (3/4, virada para a direita): andar para a
// esquerda espelha o desenho; para frente e para trás usa a mesma vista.
// 0.9.84: essas folhas ficam para as cartas dos Inimigos e Chefões. No mapa,
// os inimigos usam os sprites 16x16 no estilo dos heróis, com frente, lado
// e costas (src/sprites/enemy-chibi.js, enemyChibiSprite).

const ENEMY_CELL = 80;
const ENEMY_ANIMS = Object.freeze({
  parado: { row: 0, frames: 6, fps: 6, loop: true },
  andando: { row: 1, frames: 8, fps: 10, loop: true },
  desintegrar: { row: 2, frames: 8, fps: 10, loop: false },
  evaporar: { row: 3, frames: 8, fps: 10, loop: false },
  dano: { row: 4, frames: 8, fps: 16, loop: false },
});
const ENEMY_DEATH_ANIM = 'evaporar'; // morte padrão (a outra é 'desintegrar')

const ENEMY_DEFS = Object.freeze([
  { id: 'bruto', name: 'Bruto Escarlate' },
  { id: 'diabrete', name: 'Diabrete de Fogo' },
  { id: 'galo', name: 'Galo de Briga' },
  { id: 'lagarto', name: 'Lagarto Azul' },
  { id: 'goblin', name: 'Goblin Ruivo' },
  { id: 'demonio', name: 'Demônio Rubi' },
  { id: 'zumbi', name: 'Zumbi Crista' },
  { id: 'ogro', name: 'Ogro do Pântano' },
  { id: 'besouro', name: 'Besouro Rochoso' },
  { id: 'fera', name: 'Fera Espinhosa' },
].map((e) => Object.freeze({ ...e, sheet: `assets/enemies/${e.id}.png` })));

function enemyDef(id) {
  return ENEMY_DEFS.find((e) => e.id === id) || null;
}
