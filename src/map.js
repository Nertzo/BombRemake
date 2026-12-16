// Lógica do mapa do jogo.
// O mapa é um grid de COLS x ROWS. As células usam coordenadas (x, y),
// com x = coluna (0..COLS-1) e y = linha (0..ROWS-1), origem no canto superior esquerdo.
// Cada célula está vazia (null) ou ocupada por um objeto criado com createObject().

const MAP_COLS = 35;
const MAP_ROWS = 17;

// Tema visual do mapa (0.9.53). Só muda o desenho: as regras são as mesmas.
// 0.9.60: o tema Padrão (chão verde, blocos laranja) saiu do jogo.
const MapTheme = Object.freeze({
  DUNGEON: 'dungeon',
  ARMAZEM: 'armazem', // 0.9.57: armazém de castelo
  SANTUARIO: 'santuario', // 0.9.58
});
const MAP_THEME_NAMES = Object.freeze({ dungeon: 'Dungeon', armazem: 'Armazém', santuario: 'Santuário' });
// Cada mapa novo sorteia um dos temas, todos com a mesma chance (1/3).
const MAP_THEME_LIST = Object.freeze(Object.values(MapTheme));
function randomMapTheme() {
  return MAP_THEME_LIST[Math.floor(Math.random() * MAP_THEME_LIST.length)];
}

class GameMap {
  constructor(cols = MAP_COLS, rows = MAP_ROWS) {
    this.cols = cols;
    this.rows = rows;
    this.cells = new Array(cols * rows).fill(null);
    this.theme = MapTheme.DUNGEON;
    this.placeWalls();
  }

  // Regra das paredes: alternância "1 vazio, 1 cheio" nas duas direções,
  // começando pelo vazio. Ou seja, há Objeto_Parede quando x e y são ímpares.
  // 35 colunas -> paredes nas colunas 1,3,...,33 = 17
  // 17 linhas  -> paredes nas linhas  1,3,...,15 = 8
  placeWalls() {
    for (let y = 1; y < this.rows; y += 2) {
      for (let x = 1; x < this.cols; x += 2) {
        this.cells[this.index(x, y)] = createObject(ObjectType.PAREDE);
      }
    }
  }

  index(x, y) {
    return y * this.cols + x;
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
  }

  isWallPosition(x, y) {
    return x % 2 === 1 && y % 2 === 1;
  }

  // Objeto na célula, ou null se estiver vazia.
  getObject(x, y) {
    return this.inBounds(x, y) ? this.cells[this.index(x, y)] : null;
  }

  isEmpty(x, y) {
    return this.inBounds(x, y) && this.cells[this.index(x, y)] === null;
  }

  // Coloca um objeto numa célula vazia. Paredes são fixas e não podem ser
  // colocadas nem substituídas por aqui.
  placeObject(x, y, obj) {
    if (!this.inBounds(x, y) || this.isWallPosition(x, y)) return false;
    if (obj.type === ObjectType.PAREDE) return false;
    if (!this.isEmpty(x, y)) return false;
    this.cells[this.index(x, y)] = obj;
    this.prioDirty = true;
    return true;
  }

  // Troca direta de uma célula (gerador do mapa: Baú Vermelho, baú garantido).
  setCellIndex(i, obj) {
    this.cells[i] = obj;
    this.prioDirty = true;
  }

  removeObject(x, y) {
    const obj = this.getObject(x, y);
    if (!obj || !getObjectDef(obj.type).destructible) return null;
    this.cells[this.index(x, y)] = null;
    this.prioDirty = true;
    return obj;
  }

  // Ainda há baú ou jaula? (1.0.8) Era uma varredura do mapa inteiro a cada
  // herói em cada quadro; agora fica guardado e só é refeito quando uma
  // célula muda (ou quando o save troca a lista de células).
  hasPriorityLeft() {
    if (this.prioDirty !== false || this.prioCells !== this.cells) {
      this.prioCells = this.cells;
      this.prioDirty = false;
      this.prioLeft = this.cells.some((o) => o && isPriorityObject(o));
    }
    return this.prioLeft;
  }

  // Aplica dano ao objeto da célula.
  // Retorna { hit, destroyed, object }. Objetos indestrutíveis ignoram o dano.
  // Quando destroyed = true, o objeto sai do mapa (baús: o drop entra aqui depois).
  damage(x, y, amount) {
    const obj = this.getObject(x, y);
    if (!obj || !getObjectDef(obj.type).destructible) {
      return { hit: false, destroyed: false, object: obj };
    }
    obj.hp = Math.max(0, obj.hp - amount);
    if (obj.hp === 0) {
      this.cells[this.index(x, y)] = null;
      this.prioDirty = true;
      return { hit: true, destroyed: true, object: obj };
    }
    return { hit: true, destroyed: false, object: obj };
  }

  // Um personagem pode entrar nesta célula?
  // canPassObstacles: o personagem tem alguma habilidade de atravessar obstáculos.
  canPass(x, y, { canPassObstacles = false } = {}) {
    if (!this.inBounds(x, y)) return false;
    const obj = this.getObject(x, y);
    if (!obj) return true;
    const { passage } = getObjectDef(obj.type);
    if (passage === Passage.NUNCA) return false;
    return canPassObstacles;
  }

  // Conta objetos por tipo: { 'Objeto_Parede': 136, ... }
  countByType() {
    const counts = {};
    for (const obj of this.cells) {
      if (obj) counts[obj.type] = (counts[obj.type] || 0) + 1;
    }
    return counts;
  }
}
