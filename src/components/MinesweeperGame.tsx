'use client';

import { useCallback, useState, type MouseEvent } from 'react';

type Difficulty = 'easy' | 'medium' | 'hard';

interface LevelConfig {
  label: string;
  rows: number;
  cols: number;
  mines: number;
  points: number;
}

const LEVELS: Record<Difficulty, LevelConfig> = {
  easy: { label: 'Dễ (9×9)', rows: 9, cols: 9, mines: 10, points: 20 },
  medium: { label: 'Vừa (12×12)', rows: 12, cols: 12, mines: 24, points: 40 },
  hard: { label: 'Khó (12×16)', rows: 12, cols: 16, mines: 36, points: 70 },
};

interface Cell {
  isMine: boolean;
  isRevealed: boolean;
  isFlagged: boolean;
  adjacent: number;
}

function createEmptyGrid(rows: number, cols: number): Cell[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({
      isMine: false,
      isRevealed: false,
      isFlagged: false,
      adjacent: 0,
    }))
  );
}

function plantMines(
  grid: Cell[][],
  rows: number,
  cols: number,
  mines: number,
  safeR: number,
  safeC: number
): Cell[][] {
  const next = grid.map((row) => row.map((c) => ({ ...c })));
  const candidates: [number, number][] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
      candidates.push([r, c]);
    }
  }

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  for (let i = 0; i < Math.min(mines, candidates.length); i++) {
    const [mr, mc] = candidates[i];
    next[mr][mc].isMine = true;
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (next[r][c].isMine) continue;
      let count = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (
            nr >= 0 &&
            nr < rows &&
            nc >= 0 &&
            nc < cols &&
            next[nr][nc].isMine
          ) {
            count++;
          }
        }
      }
      next[r][c].adjacent = count;
    }
  }

  return next;
}

const NUMBER_COLORS: Record<number, string> = {
  1: 'text-sky-400',
  2: 'text-emerald-400',
  3: 'text-rose-400',
  4: 'text-indigo-400',
  5: 'text-amber-400',
  6: 'text-teal-400',
  7: 'text-purple-400',
  8: 'text-slate-300',
};

interface MinesweeperGameProps {
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function MinesweeperGame({
  currentScore,
  onScoreChange,
  onGameFinished,
}: MinesweeperGameProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [grid, setGrid] = useState<Cell[][]>(() =>
    createEmptyGrid(LEVELS.easy.rows, LEVELS.easy.cols)
  );
  const [minesPlanted, setMinesPlanted] = useState(false);
  const [flagMode, setFlagMode] = useState(false);
  const [gameState, setGameState] = useState<'playing' | 'won' | 'lost'>(
    'playing'
  );

  const cfg = LEVELS[difficulty];

  const resetGame = useCallback((nextDiff: Difficulty = difficulty) => {
    const level = LEVELS[nextDiff];
    setDifficulty(nextDiff);
    setGrid(createEmptyGrid(level.rows, level.cols));
    setMinesPlanted(false);
    setGameState('playing');
  }, [difficulty]);

  const toggleFlag = (r: number, c: number) => {
    if (gameState !== 'playing') return;
    if (grid[r][c].isRevealed) return;
    setGrid((prev) =>
      prev.map((row, ri) =>
        row.map((cell, ci) =>
          ri === r && ci === c
            ? { ...cell, isFlagged: !cell.isFlagged }
            : cell
        )
      )
    );
  };

  const revealCell = (r: number, c: number) => {
    if (gameState !== 'playing') return;
    if (flagMode) {
      toggleFlag(r, c);
      return;
    }

    let working = grid.map((row) => row.map((cell) => ({ ...cell })));
    if (working[r][c].isFlagged || working[r][c].isRevealed) return;

    if (!minesPlanted) {
      working = plantMines(working, cfg.rows, cfg.cols, cfg.mines, r, c);
      setMinesPlanted(true);
    }

    if (working[r][c].isMine) {
      // Reveal all mines
      for (let ri = 0; ri < cfg.rows; ri++) {
        for (let ci = 0; ci < cfg.cols; ci++) {
          if (working[ri][ci].isMine) working[ri][ci].isRevealed = true;
        }
      }
      setGrid(working);
      setGameState('lost');
      onGameFinished(currentScore);
      return;
    }

    // Flood fill BFS
    const queue: [number, number][] = [[r, c]];
    while (queue.length > 0) {
      const [cr, cc] = queue.shift()!;
      if (working[cr][cc].isRevealed || working[cr][cc].isFlagged) continue;
      working[cr][cc].isRevealed = true;

      if (working[cr][cc].adjacent === 0) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = cr + dr;
            const nc = cc + dc;
            if (
              nr >= 0 &&
              nr < cfg.rows &&
              nc >= 0 &&
              nc < cfg.cols &&
              !working[nr][nc].isRevealed &&
              !working[nr][nc].isMine
            ) {
              queue.push([nr, nc]);
            }
          }
        }
      }
    }

    // Check win
    let unrevealedSafe = 0;
    for (let ri = 0; ri < cfg.rows; ri++) {
      for (let ci = 0; ci < cfg.cols; ci++) {
        if (!working[ri][ci].isMine && !working[ri][ci].isRevealed) {
          unrevealedSafe++;
        }
      }
    }

    setGrid(working);
    if (unrevealedSafe === 0) {
      setGameState('won');
      const nextScore = currentScore + cfg.points;
      onScoreChange(nextScore);
      onGameFinished(nextScore);
    }
  };

  const handleContextMenu = (
    e: MouseEvent,
    r: number,
    c: number
  ) => {
    e.preventDefault();
    toggleFlag(r, c);
  };

  const flaggedCount = grid.flat().filter((c) => c.isFlagged).length;

  return (
    <div className="flex w-full max-w-[800px] flex-col items-center gap-3">
      {/* Controls */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(LEVELS) as Difficulty[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => resetGame(key)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                difficulty === key
                  ? 'bg-sky-500 text-slate-950 shadow'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {LEVELS[key].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFlagMode((f) => !f)}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              flagMode
                ? 'bg-amber-500 text-slate-950'
                : 'border border-slate-700 bg-slate-800 text-slate-200'
            }`}
          >
            {flagMode ? '🚩 Đang cắm cờ' : '⛏️ Đang mở ô'}
          </button>
          <span className="rounded-lg bg-slate-800 px-2.5 py-1.5 font-mono text-xs text-amber-300">
            💣 {Math.max(0, cfg.mines - flaggedCount)}
          </span>
          <button
            type="button"
            onClick={() => resetGame()}
            className="cursor-pointer rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            Ván mới
          </button>
        </div>
      </div>

      {/* Board */}
      <div className="relative w-full overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-2xl">
        <div
          className="mx-auto grid gap-1"
          style={{
            gridTemplateColumns: `repeat(${cfg.cols}, minmax(24px, 34px))`,
            width: 'fit-content',
          }}
        >
          {grid.map((row, r) =>
            row.map((cell, c) => (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => revealCell(r, c)}
                onContextMenu={(e) => handleContextMenu(e, r, c)}
                className={`flex aspect-square items-center justify-center rounded text-xs sm:text-sm font-bold transition select-none ${
                  cell.isRevealed
                    ? cell.isMine
                      ? 'bg-rose-600/80 text-white'
                      : 'bg-slate-800/90 border border-slate-700/60'
                    : 'cursor-pointer bg-slate-700 hover:bg-slate-600 border-b-2 border-slate-950 active:translate-y-px'
                }`}
              >
                {cell.isRevealed ? (
                  cell.isMine ? (
                    '💣'
                  ) : cell.adjacent > 0 ? (
                    <span className={NUMBER_COLORS[cell.adjacent]}>
                      {cell.adjacent}
                    </span>
                  ) : null
                ) : cell.isFlagged ? (
                  '🚩'
                ) : null}
              </button>
            ))
          )}
        </div>

        {gameState !== 'playing' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-slate-950/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-xs rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 text-center shadow-2xl">
              <p className="text-xl font-bold text-amber-300">
                {gameState === 'won'
                  ? `Bạn đã thắng (+${cfg.points}đ)`
                  : 'Bạn đã dẫm trúng mìn!'}
              </p>
              <button
                type="button"
                onClick={() => resetGame()}
                className="mt-4 cursor-pointer rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
              >
                Chơi lại
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
