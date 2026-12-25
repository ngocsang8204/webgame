export type CoGanhColor = 'b' | 'r'; // b = Blue (bottom), r = Red (top)
export type CoGanhBoard = (CoGanhColor | null)[][]; // 5x5

export interface CoGanhMove {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
}

export function createInitialCoGanhBoard(): CoGanhBoard {
  return [
    ['r', 'r', 'r', 'r', 'r'],
    ['r', null, null, null, 'r'],
    ['r', null, null, null, 'b'],
    ['b', null, null, null, 'b'],
    ['b', 'b', 'b', 'b', 'b'],
  ];
}

export function cloneCoGanhBoard(b: CoGanhBoard): CoGanhBoard {
  return b.map((row) => [...row]);
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 5 && c >= 0 && c < 5;
}

export function getCoGanhNeighbors(r: number, c: number): [number, number][] {
  const dirs: [number, number][] = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  if ((r + c) % 2 === 0) {
    dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
  }
  return dirs
    .map(([dr, dc]): [number, number] => [r + dr, c + dc])
    .filter(([nr, nc]) => inBounds(nr, nc));
}

export function getCoGanhLegalMoves(
  board: CoGanhBoard,
  color: CoGanhColor
): CoGanhMove[] {
  const moves: CoGanhMove[] = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (board[r][c] !== color) continue;
      for (const [nr, nc] of getCoGanhNeighbors(r, c)) {
        if (board[nr][nc] === null) {
          moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
        }
      }
    }
  }
  return moves;
}

export function applyCoGanhMove(
  board: CoGanhBoard,
  move: CoGanhMove
): CoGanhBoard {
  const next = cloneCoGanhBoard(board);
  const color = next[move.fromR][move.fromC];
  if (!color) return next;
  const enemy: CoGanhColor = color === 'b' ? 'r' : 'b';

  next[move.toR][move.toC] = color;
  next[move.fromR][move.fromC] = null;

  // 1. Gánh (Sandwich capture)
  const axes: [number, number][] = [
    [0, 1],
    [1, 0],
  ];
  if ((move.toR + move.toC) % 2 === 0) {
    axes.push([1, 1], [1, -1]);
  }

  for (const [dr, dc] of axes) {
    const r1 = move.toR - dr;
    const c1 = move.toC - dc;
    const r2 = move.toR + dr;
    const c2 = move.toC + dc;
    if (
      inBounds(r1, c1) &&
      inBounds(r2, c2) &&
      next[r1][c1] === enemy &&
      next[r2][c2] === enemy
    ) {
      next[r1][c1] = color;
      next[r2][c2] = color;
    }
  }

  // 2. Vây (Surround capture: enemy group with 0 empty adjacent squares)
  const visited = Array.from({ length: 5 }, () =>
    Array.from({ length: 5 }, () => false)
  );
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (next[r][c] !== enemy || visited[r][c]) continue;
      const group: [number, number][] = [];
      const queue: [number, number][] = [[r, c]];
      visited[r][c] = true;
      let hasLiberty = false;

      while (queue.length > 0) {
        const [cr, cc] = queue.shift()!;
        group.push([cr, cc]);
        for (const [nr, nc] of getCoGanhNeighbors(cr, cc)) {
          if (next[nr][nc] === null) hasLiberty = true;
          else if (next[nr][nc] === enemy && !visited[nr][nc]) {
            visited[nr][nc] = true;
            queue.push([nr, nc]);
          }
        }
      }

      if (!hasLiberty) {
        for (const [gr, gc] of group) {
          next[gr][gc] = color;
        }
      }
    }
  }

  return next;
}

export function countCoGanh(
  board: CoGanhBoard,
  color: CoGanhColor
): number {
  let count = 0;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (board[r][c] === color) count++;
    }
  }
  return count;
}

export function findBestCoGanhMove(
  board: CoGanhBoard,
  aiColor: CoGanhColor
): CoGanhMove | null {
  const moves = getCoGanhLegalMoves(board, aiColor);
  if (moves.length === 0) return null;

  let best = moves[0];
  let bestScore = -Infinity;

  for (const m of moves) {
    const next = applyCoGanhMove(board, m);
    const score =
      countCoGanh(next, aiColor) * 10 +
      (2 - Math.abs(m.toR - 2)) +
      (2 - Math.abs(m.toC - 2)) +
      Math.random() * 2;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }

  return best;
}
