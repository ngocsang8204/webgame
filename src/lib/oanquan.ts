export interface OAnQuanState {
  cells: number[]; // 12 cells: 0..4 (P1), 5 (Right Quan), 6..10 (P2), 11 (Left Quan)
  quan5: boolean; // True if big Quan stone still in cell 5 (worth 10)
  quan11: boolean; // True if big Quan stone still in cell 11 (worth 10)
  p1Score: number;
  p2Score: number;
  turn: 'p1' | 'p2';
}

export function createInitialOAnQuan(): OAnQuanState {
  return {
    cells: [5, 5, 5, 5, 5, 0, 5, 5, 5, 5, 5, 0],
    quan5: true,
    quan11: true,
    p1Score: 0,
    p2Score: 0,
    turn: 'p1',
  };
}

function isQuanEmpty(state: OAnQuanState, idx: number): boolean {
  if (idx === 5) return state.cells[5] === 0 && !state.quan5;
  if (idx === 11) return state.cells[11] === 0 && !state.quan11;
  return state.cells[idx] === 0;
}

function getPlayerRange(player: 'p1' | 'p2'): number[] {
  return player === 'p1' ? [0, 1, 2, 3, 4] : [6, 7, 8, 9, 10];
}

export function ensurePlayerHasPebbles(
  raw: OAnQuanState,
  player: 'p1' | 'p2'
): OAnQuanState {
  const state: OAnQuanState = { ...raw, cells: [...raw.cells] };
  const range = getPlayerRange(player);
  const sum = range.reduce((acc, idx) => acc + state.cells[idx], 0);
  if (sum > 0) return state;

  // Borrow 5 pebbles from score to keep playing
  for (const idx of range) state.cells[idx] = 1;
  if (player === 'p1') state.p1Score -= 5;
  else state.p2Score -= 5;
  return state;
}

export function isOAnQuanOver(state: OAnQuanState): boolean {
  return isQuanEmpty(state, 5) && isQuanEmpty(state, 11);
}

export function finalizeOAnQuan(raw: OAnQuanState): OAnQuanState {
  const state: OAnQuanState = { ...raw, cells: [...raw.cells] };
  for (let i = 0; i <= 4; i++) {
    state.p1Score += state.cells[i];
    state.cells[i] = 0;
  }
  for (let i = 6; i <= 10; i++) {
    state.p2Score += state.cells[i];
    state.cells[i] = 0;
  }
  return state;
}

export function playOAnQuanMove(
  raw: OAnQuanState,
  cellIdx: number,
  dir: 1 | -1
): { nextState: OAnQuanState; gained: number } {
  const prepared = ensurePlayerHasPebbles(raw, raw.turn);
  const state: OAnQuanState = { ...prepared, cells: [...prepared.cells] };

  let hand = state.cells[cellIdx];
  state.cells[cellIdx] = 0;
  let pos = cellIdx;
  let gained = 0;

  for (let guard = 0; guard < 200; guard++) {
    while (hand > 0) {
      pos = (pos + dir + 12) % 12;
      state.cells[pos] += 1;
      hand -= 1;
    }

    const next = (pos + dir + 12) % 12;
    if (next !== 5 && next !== 11 && state.cells[next] > 0) {
      hand = state.cells[next];
      state.cells[next] = 0;
      pos = next;
      continue;
    }

    // Check capture chains: empty cell followed by non-empty cell
    let checkPos = next;
    while (isQuanEmpty(state, checkPos)) {
      const target = (checkPos + dir + 12) % 12;
      if (isQuanEmpty(state, target)) break;

      let pts = state.cells[target];
      state.cells[target] = 0;
      if (target === 5 && state.quan5) {
        pts += 10;
        state.quan5 = false;
      }
      if (target === 11 && state.quan11) {
        pts += 10;
        state.quan11 = false;
      }

      gained += pts;
      checkPos = (target + dir + 12) % 12;
    }
    break;
  }

  if (state.turn === 'p1') state.p1Score += gained;
  else state.p2Score += gained;

  state.turn = state.turn === 'p1' ? 'p2' : 'p1';

  if (isOAnQuanOver(state)) {
    return { nextState: finalizeOAnQuan(state), gained };
  }

  return {
    nextState: ensurePlayerHasPebbles(state, state.turn),
    gained,
  };
}

export function findBestOAnQuanMove(
  state: OAnQuanState
): { cellIdx: number; dir: 1 | -1 } | null {
  const prepared = ensurePlayerHasPebbles(state, state.turn);
  const range = getPlayerRange(prepared.turn);
  let bestMove: { cellIdx: number; dir: 1 | -1 } | null = null;
  let bestGain = -1;

  for (const idx of range) {
    if (prepared.cells[idx] <= 0) continue;
    for (const dir of [1, -1] as const) {
      const { gained } = playOAnQuanMove(prepared, idx, dir);
      if (gained > bestGain) {
        bestGain = gained;
        bestMove = { cellIdx: idx, dir };
      }
    }
  }

  return bestMove;
}
