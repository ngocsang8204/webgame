'use client';

import { useCallback, useState, type MouseEvent } from 'react';

type NonogramSize = 5 | 8 | 10;

const SIZE_POINTS: Record<NonogramSize, number> = {
  5: 20,
  8: 40,
  10: 70,
};

function generateNonogram(size: NonogramSize): boolean[][] {
  const grid = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => Math.random() < 0.56)
  );
  // Ensure at least one filled cell per row & col so clues are interesting
  for (let i = 0; i < size; i++) {
    if (!grid[i].some(Boolean)) {
      grid[i][Math.floor(Math.random() * size)] = true;
    }
  }
  return grid;
}

function getRuns(line: boolean[]): number[] {
  const runs: number[] = [];
  let count = 0;
  for (const cell of line) {
    if (cell) {
      count++;
    } else if (count > 0) {
      runs.push(count);
      count = 0;
    }
  }
  if (count > 0) runs.push(count);
  return runs.length > 0 ? runs : [0];
}

type CellMark = 0 | 1 | 2; // 0 = empty, 1 = filled, 2 = X mark

interface NonogramGameProps {
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function NonogramGame({
  currentScore,
  onScoreChange,
  onGameFinished,
}: NonogramGameProps) {
  const [size, setSize] = useState<NonogramSize>(5);
  const [target, setTarget] = useState<boolean[][]>(() => generateNonogram(5));
  const [marks, setMarks] = useState<CellMark[][]>(() =>
    Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => 0))
  );
  const [tool, setTool] = useState<'fill' | 'cross'>('fill');
  const [isWon, setIsWon] = useState(false);

  const startNewGame = useCallback(
    (nextSize: NonogramSize = size) => {
      setSize(nextSize);
      setTarget(generateNonogram(nextSize));
      setMarks(
        Array.from({ length: nextSize }, () =>
          Array.from({ length: nextSize }, () => 0)
        )
      );
      setIsWon(false);
    },
    [size]
  );

  const rowClues = target.map((row) => getRuns(row));
  const colClues = Array.from({ length: size }, (_, c) =>
    getRuns(target.map((row) => row[c]))
  );

  const checkSolved = (nextMarks: CellMark[][]) => {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const shouldFill = target[r][c];
        const isFilled = nextMarks[r][c] === 1;
        if (shouldFill !== isFilled) return false;
      }
    }
    return true;
  };

  const handleCellClick = (r: number, c: number, forceCross = false) => {
    if (isWon) return;
    const mode = forceCross ? 'cross' : tool;
    const nextMarks = marks.map((row, ri) =>
      row.map((val, ci) => {
        if (ri !== r || ci !== c) return val;
        if (mode === 'fill') return val === 1 ? 0 : 1;
        return val === 2 ? 0 : 2;
      })
    );
    setMarks(nextMarks);

    if (checkSolved(nextMarks)) {
      setIsWon(true);
      const pts = SIZE_POINTS[size];
      const nextScore = currentScore + pts;
      onScoreChange(nextScore);
      onGameFinished(nextScore);
    }
  };

  const handleContextMenu = (e: MouseEvent, r: number, c: number) => {
    e.preventDefault();
    handleCellClick(r, c, true);
  };

  return (
    <div className="flex w-full max-w-[800px] flex-col items-center gap-3">
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3">
        <div className="flex gap-1.5">
          {([5, 8, 10] as NonogramSize[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => startNewGame(s)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                size === s
                  ? 'bg-teal-500 text-slate-950 shadow'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {s}×{s}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTool((t) => (t === 'fill' ? 'cross' : 'fill'))}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tool === 'fill'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-rose-500 text-white'
            }`}
          >
            {tool === 'fill' ? '⬛ Đang tô ô' : '❌ Đang đánh X'}
          </button>
          <button
            type="button"
            onClick={() => startNewGame()}
            className="cursor-pointer rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            Ván mới
          </button>
        </div>
      </div>

      {/* Nonogram Board with Clues */}
      <div className="relative w-full overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-2xl">
        <div
          className="mx-auto grid gap-1"
          style={{
            gridTemplateColumns: `auto repeat(${size}, minmax(26px, 36px))`,
            width: 'fit-content',
          }}
        >
          {/* Top-left empty corner */}
          <div />

          {/* Column Clues */}
          {colClues.map((clue, c) => (
            <div
              key={`col-${c}`}
              className="flex flex-col items-center justify-end pb-1 font-mono text-[11px] leading-tight text-amber-300"
            >
              {clue.map((n, idx) => (
                <span key={idx}>{n}</span>
              ))}
            </div>
          ))}

          {/* Rows */}
          {marks.map((row, r) => (
            <div key={`row-wrap-${r}`} className="contents">
              <div className="flex items-center justify-end gap-1.5 pr-2 font-mono text-[11px] text-amber-300">
                {rowClues[r].map((n, idx) => (
                  <span key={idx}>{n}</span>
                ))}
              </div>
              {row.map((mark, c) => (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  onContextMenu={(e) => handleContextMenu(e, r, c)}
                  className={`flex aspect-square cursor-pointer items-center justify-center rounded border border-slate-700 text-xs font-bold transition ${
                    mark === 1
                      ? 'bg-teal-400 text-slate-950'
                      : mark === 2
                        ? 'bg-slate-800 text-rose-400'
                        : 'bg-slate-800/60 hover:bg-slate-700'
                  }`}
                >
                  {mark === 2 ? '✕' : ''}
                </button>
              ))}
            </div>
          ))}
        </div>

        {isWon && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-slate-950/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-xs rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 text-center shadow-2xl">
              <p className="text-xl font-bold text-amber-300">
                Hoàn thành Nonogram! (+{SIZE_POINTS[size]}đ)
              </p>
              <button
                type="button"
                onClick={() => startNewGame()}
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
