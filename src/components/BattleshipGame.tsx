'use client';

import { useCallback, useState } from 'react';

const GRID_SIZE = 8;
const SHIP_LENGTHS = [4, 3, 3, 2]; // 12 ship cells total

type CellState = 0 | 1 | 2 | 3; // 0 = water, 1 = ship, 2 = miss, 3 = hit

function generateRandomFleet(): CellState[][] {
  const grid: CellState[][] = Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => 0)
  );

  for (const len of SHIP_LENGTHS) {
    let placed = false;
    for (let attempt = 0; attempt < 100 && !placed; attempt++) {
      const horiz = Math.random() < 0.5;
      const r = Math.floor(
        Math.random() * (horiz ? GRID_SIZE : GRID_SIZE - len + 1)
      );
      const c = Math.floor(
        Math.random() * (horiz ? GRID_SIZE - len + 1 : GRID_SIZE)
      );

      let clear = true;
      for (let i = 0; i < len; i++) {
        const rr = horiz ? r : r + i;
        const cc = horiz ? c + i : c;
        if (grid[rr][cc] !== 0) {
          clear = false;
          break;
        }
      }

      if (clear) {
        for (let i = 0; i < len; i++) {
          const rr = horiz ? r : r + i;
          const cc = horiz ? c + i : c;
          grid[rr][cc] = 1;
        }
        placed = true;
      }
    }
  }
  return grid;
}

function countRemainingShips(grid: CellState[][]): number {
  return grid.flat().filter((v) => v === 1).length;
}

interface BattleshipGameProps {
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function BattleshipGame({
  currentScore,
  onScoreChange,
  onGameFinished,
}: BattleshipGameProps) {
  const [playerGrid, setPlayerGrid] = useState<CellState[][]>(() =>
    generateRandomFleet()
  );
  const [enemyGrid, setEnemyGrid] = useState<CellState[][]>(() =>
    generateRandomFleet()
  );
  const [phase, setPhase] = useState<'setup' | 'playing' | 'won' | 'lost'>(
    'setup'
  );
  const [isEnemyTurn, setIsEnemyTurn] = useState(false);
  const [statusText, setStatusText] = useState(
    'Sắp xếp hạm đội của bạn (bấm Ngẫu nhiên để đổi vị trí) rồi bấm Bắt đầu!'
  );

  const resetGame = useCallback(() => {
    setPlayerGrid(generateRandomFleet());
    setEnemyGrid(generateRandomFleet());
    setPhase('setup');
    setIsEnemyTurn(false);
    setStatusText(
      'Sắp xếp hạm đội của bạn rồi bấm Bắt đầu chiến đấu!'
    );
  }, []);

  const enemyFire = (currentPlayerGrid: CellState[][]) => {
    const next = currentPlayerGrid.map((row) => [...row]);
    // Smart hunt: look for adjacent unshot cells next to existing hits
    const targets: [number, number][] = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (next[r][c] === 3) {
          for (const [dr, dc] of [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ]) {
            const nr = r + dr;
            const nc = c + dc;
            if (
              nr >= 0 &&
              nr < GRID_SIZE &&
              nc >= 0 &&
              nc < GRID_SIZE &&
              (next[nr][nc] === 0 || next[nr][nc] === 1)
            ) {
              targets.push([nr, nc]);
            }
          }
        }
      }
    }

    let pick: [number, number];
    if (targets.length > 0) {
      pick = targets[Math.floor(Math.random() * targets.length)];
    } else {
      const avail: [number, number][] = [];
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          if (next[r][c] === 0 || next[r][c] === 1) avail.push([r, c]);
        }
      }
      if (avail.length === 0) return;
      pick = avail[Math.floor(Math.random() * avail.length)];
    }

    const [tr, tc] = pick;
    const hit = next[tr][tc] === 1;
    next[tr][tc] = hit ? 3 : 2;
    setPlayerGrid(next);

    if (countRemainingShips(next) === 0) {
      setIsEnemyTurn(false);
      setPhase('lost');
      setStatusText('Toàn bộ hạm đội của bạn đã bị đánh chìm!');
      onGameFinished(currentScore);
      return;
    }

    if (hit) {
      setIsEnemyTurn(true);
      setStatusText('💥 Máy bắn trúng tàu bạn! Máy được bắn tiếp...');
      setTimeout(() => {
        enemyFire(next);
      }, 650);
      return;
    }

    setIsEnemyTurn(false);
    setStatusText('Máy bắn hụt! Tới lượt bạn khai hỏa.');
  };

  const handleFireAtEnemy = (r: number, c: number) => {
    if (phase !== 'playing' || isEnemyTurn) return;
    if (enemyGrid[r][c] === 2 || enemyGrid[r][c] === 3) return;

    const next = enemyGrid.map((row) => [...row]);
    const hit = next[r][c] === 1;
    next[r][c] = hit ? 3 : 2;
    setEnemyGrid(next);

    if (countRemainingShips(next) === 0) {
      setPhase('won');
      const nextScore = currentScore + 50;
      setStatusText('CHIẾN THẮNG! Đã đánh chìm toàn bộ hạm đội địch (+50đ)');
      onScoreChange(nextScore);
      onGameFinished(nextScore);
      return;
    }

    if (hit) {
      setStatusText('💥 Bắn trúng tàu địch! Bạn được bắn tiếp!');
      return;
    }

    setIsEnemyTurn(true);
    setStatusText('🌊 Bắn trượt! Đang chờ địch phản công...');

    setTimeout(() => {
      enemyFire(playerGrid);
    }, 550);
  };

  return (
    <div className="flex w-full max-w-[800px] flex-col items-center gap-3">
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3">
        <div className="text-xs font-bold text-slate-300">
          Tàu bạn: <span className="text-sky-400">{countRemainingShips(playerGrid)}</span> •
          Tàu địch: <span className="text-rose-400">{countRemainingShips(enemyGrid)}</span>
        </div>

        <div className="flex items-center gap-2">
          {phase === 'setup' && (
            <>
              <button
                type="button"
                onClick={() => setPlayerGrid(generateRandomFleet())}
                className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                🎲 Xếp ngẫu nhiên
              </button>
              <button
                type="button"
                onClick={() => {
                  setPhase('playing');
                  setStatusText('Chọn tọa độ trên bản đồ địch để khai hỏa!');
                }}
                className="cursor-pointer rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                ⚔️ Bắt đầu
              </button>
            </>
          )}
          <button
            type="button"
            onClick={resetGame}
            className="cursor-pointer rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
          >
            Ván mới
          </button>
        </div>
      </div>

      <div className="w-full rounded-xl border border-slate-800 bg-slate-900/75 px-4 py-2 text-center text-sm font-medium text-slate-200">
        {statusText}
      </div>

      {/* Two 8x8 Grids */}
      <div className="relative grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Enemy Grid */}
        <div className="rounded-2xl border border-rose-500/30 bg-slate-900 p-3 shadow-xl">
          <p className="mb-2 text-center text-xs font-bold uppercase tracking-wider text-rose-300">
            🎯 Vùng Biển Địch (Bấm để bắn)
          </p>
          <div className="grid aspect-square grid-cols-8 grid-rows-8 gap-1">
            {enemyGrid.map((row, r) =>
              row.map((val, c) => (
                <button
                  key={`e-${r}-${c}`}
                  type="button"
                  disabled={phase !== 'playing' || isEnemyTurn || val >= 2}
                  onClick={() => handleFireAtEnemy(r, c)}
                  className={`flex items-center justify-center rounded text-xs font-bold transition ${
                    val === 3
                      ? 'bg-rose-600 text-white'
                      : val === 2
                        ? 'bg-slate-700 text-slate-400'
                        : 'cursor-pointer bg-sky-950 hover:bg-sky-800 border border-sky-800/50'
                  }`}
                >
                  {val === 3 ? '💥' : val === 2 ? '•' : ''}
                </button>
              ))
            )}
          </div>
        </div>

        {/* Player Grid */}
        <div className="rounded-2xl border border-sky-500/30 bg-slate-900 p-3 shadow-xl">
          <p className="mb-2 text-center text-xs font-bold uppercase tracking-wider text-sky-300">
            🛡️ Hạm Đội Của Bạn
          </p>
          <div className="grid aspect-square grid-cols-8 grid-rows-8 gap-1">
            {playerGrid.map((row, r) =>
              row.map((val, c) => (
                <div
                  key={`p-${r}-${c}`}
                  className={`flex items-center justify-center rounded text-xs font-bold ${
                    val === 3
                      ? 'bg-rose-600 text-white'
                      : val === 2
                        ? 'bg-slate-700 text-slate-400'
                        : val === 1
                          ? 'bg-sky-500/80 border border-sky-300'
                          : 'bg-sky-950/70 border border-sky-900/40'
                  }`}
                >
                  {val === 3 ? '💥' : val === 2 ? '•' : val === 1 ? '🚢' : ''}
                </div>
              ))
            )}
          </div>
        </div>

        {(phase === 'won' || phase === 'lost') && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-slate-950/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-xs rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 text-center shadow-2xl">
              <p className="text-xl font-bold text-amber-300">{statusText}</p>
              <button
                type="button"
                onClick={resetGame}
                className="mt-4 cursor-pointer rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
              >
                Chơi ván mới
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
