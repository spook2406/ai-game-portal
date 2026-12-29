// 水果爆爆乐核心玩法（6x8 棋盘、5 种水果 DFS 连通消除、连击倍率、洗牌与段位称号）
export const GRID_W = 6;
export const GRID_H = 8;
export const FRUIT_COUNT = 5;
export const DURATION_SEC = 60;
export const SHUFFLE_COST = 100;
export const COMBO_WINDOW_MS = 2200;

export const FRUIT_COLORS = [
  '#F02E52', // 0 草莓
  '#F5BE14', // 1 柠檬
  '#7B35D6', // 2 葡萄
  '#F27416', // 3 橙子
  '#4CA829', // 4 猕猴桃
];

export const FRUIT_SPARK_PALETTES = [
  ['#F02E52', '#FF7A94', '#FFF0B8', '#45B863'], // 草莓
  ['#F5BE14', '#FFE252', '#FFFBE0', '#45B863'], // 柠檬
  ['#7B35D6', '#9E5AF0', '#E8D4FF', '#5CD67D'], // 葡萄
  ['#F27416', '#FF9B38', '#FFE1B0', '#45B863'], // 橙子
  ['#4CA829', '#8AE04C', '#F7FFD6', '#8E5B32'], // 猕猴桃
];

export function getRankTitle(score) {
  if (score >= 7000) return '满级果王';
  if (score >= 4500) return '果茶铺主理人';
  if (score >= 2500) return '爆汁连击手';
  if (score >= 1000) return '果汁小能手';
  return '果园新手';
}

export function idx(x, y) {
  return y * GRID_W + x;
}

export function randFruit() {
  return Math.floor(Math.random() * FRUIT_COUNT);
}

export function findGroup(cells, start) {
  const type = cells[start];
  if (type === undefined || type < 0) return [];
  const seen = new Set([start]);
  const stack = [start];
  while (stack.length > 0) {
    const a = stack.pop();
    const x = a % GRID_W;
    const y = Math.floor(a / GRID_W);
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let k = 0; k < dirs.length; k++) {
      const nx = x + dirs[k][0];
      const ny = y + dirs[k][1];
      if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
      const b = idx(nx, ny);
      if (!seen.has(b) && cells[b] === type) {
        seen.add(b);
        stack.push(b);
      }
    }
  }
  return Array.from(seen);
}

export function hasMove(cells) {
  for (let i = 0; i < cells.length; i++) {
    if (findGroup(cells, i).length >= 2) return true;
  }
  return false;
}

export function refill(cells) {
  for (let x = 0; x < GRID_W; x++) {
    const col = [];
    for (let y = GRID_H - 1; y >= 0; y--) {
      const v = cells[idx(x, y)];
      if (v !== -1) col.push(v);
    }
    while (col.length < GRID_H) col.push(randFruit());
    for (let y = GRID_H - 1; y >= 0; y--) {
      cells[idx(x, y)] = col[GRID_H - 1 - y];
    }
  }
}

export function reshuffle(cells) {
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = cells[i];
    cells[i] = cells[j];
    cells[j] = tmp;
  }
}

export function ensureMove(cells) {
  let tries = 0;
  while (!hasMove(cells) && tries++ < 25) {
    reshuffle(cells);
  }
  if (!hasMove(cells)) {
    cells[0] = cells[1];
  }
}

export function createBoard() {
  const cells = new Array(GRID_W * GRID_H);
  for (let i = 0; i < cells.length; i++) cells[i] = randFruit();
  ensureMove(cells);
  return cells;
}

export function calcGain(groupLen, combo) {
  return groupLen * groupLen * 10 * Math.min(combo, 5);
}
