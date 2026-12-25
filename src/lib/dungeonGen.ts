export type TileType = 0 | 1; // 0 = wall, 1 = floor

export interface DungeonRoom {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

export interface EnemySpawn {
  x: number;
  y: number;
  kind: 'chort' | 'wogol' | 'big_zombie' | 'big_demon';
  hp: number;
}

export interface GeneratedDungeon {
  width: number;
  height: number;
  grid: TileType[][];
  spawn: { x: number; y: number };
  exit: { x: number; y: number };
  enemies: EnemySpawn[];
  coins: { x: number; y: number }[];
  chests: { x: number; y: number }[];
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function generateDungeonMap(floor: number): GeneratedDungeon {
  const width = 25;
  const height = 17;
  const grid: TileType[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => 0)
  );

  const targetRooms = Math.min(7, 4 + Math.floor(floor / 2));
  const rooms: DungeonRoom[] = [];

  for (let attempt = 0; attempt < 80 && rooms.length < targetRooms; attempt++) {
    const w = randInt(4, 6);
    const h = randInt(4, 5);
    const x = randInt(1, width - w - 2);
    const y = randInt(1, height - h - 2);

    const overlaps = rooms.some(
      (r) =>
        x <= r.x + r.w + 1 &&
        x + w + 1 >= r.x &&
        y <= r.y + r.h + 1 &&
        y + h + 1 >= r.y
    );
    if (overlaps) continue;

    for (let ry = y; ry < y + h; ry++) {
      for (let rx = x; rx < x + w; rx++) {
        grid[ry][rx] = 1;
      }
    }

    rooms.push({
      x,
      y,
      w,
      h,
      cx: Math.floor(x + w / 2),
      cy: Math.floor(y + h / 2),
    });
  }

  // Fallback room if random placement was unlucky
  if (rooms.length < 2) {
    for (let ry = 2; ry < 7; ry++) {
      for (let rx = 2; rx < 8; rx++) grid[ry][rx] = 1;
    }
    for (let ry = 9; ry < 14; ry++) {
      for (let rx = 16; rx < 22; rx++) grid[ry][rx] = 1;
    }
    rooms.push(
      { x: 2, y: 2, w: 6, h: 5, cx: 5, cy: 4 },
      { x: 16, y: 9, w: 6, h: 5, cx: 19, cy: 11 }
    );
  }

  // Connect rooms sequentially with L-shaped corridors
  for (let i = 1; i < rooms.length; i++) {
    const prev = rooms[i - 1];
    const curr = rooms[i];
    let cx = prev.cx;
    let cy = prev.cy;

    while (cx !== curr.cx) {
      grid[cy][cx] = 1;
      cx += cx < curr.cx ? 1 : -1;
    }
    while (cy !== curr.cy) {
      grid[cy][cx] = 1;
      cy += cy < curr.cy ? 1 : -1;
    }
    grid[cy][cx] = 1;
  }

  const spawn = { x: rooms[0].cx, y: rooms[0].cy };
  const lastRoom = rooms[rooms.length - 1];
  const exit = { x: lastRoom.cx, y: lastRoom.cy };

  const enemies: EnemySpawn[] = [];
  const coins: { x: number; y: number }[] = [];
  const chests: { x: number; y: number }[] = [];

  for (let i = 1; i < rooms.length; i++) {
    const rm = rooms[i];
    const enemyCount = Math.min(3, 1 + Math.floor((floor + i) / 3));

    for (let e = 0; e < enemyCount; e++) {
      const ex = randInt(rm.x, rm.x + rm.w - 1);
      const ey = randInt(rm.y, rm.y + rm.h - 1);
      if (ex === exit.x && ey === exit.y) continue;

      let kind: EnemySpawn['kind'] = 'chort';
      let hp = 2;
      if (floor >= 8 && e === 0 && i === rooms.length - 1) {
        kind = 'big_demon';
        hp = 5;
      } else if (floor >= 5 && e === 0) {
        kind = 'big_zombie';
        hp = 3;
      } else if (floor >= 3 && Math.random() < 0.45) {
        kind = 'wogol';
        hp = 2;
      }

      enemies.push({ x: ex, y: ey, kind, hp });
    }

    // Coin in each room
    const coinX = randInt(rm.x, rm.x + rm.w - 1);
    const coinY = randInt(rm.y, rm.y + rm.h - 1);
    if (coinX !== exit.x || coinY !== exit.y) {
      coins.push({ x: coinX, y: coinY });
    }

    // Occasional healing chest
    if (i === Math.floor(rooms.length / 2)) {
      chests.push({ x: rm.cx, y: rm.cy });
    }
  }

  return { width, height, grid, spawn, exit, enemies, coins, chests };
}
