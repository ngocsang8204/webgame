'use client';

import { useCallback, useState } from 'react';

type Difficulty = 'easy' | 'medium' | 'hard';

const LEVELS: Record<
  Difficulty,
  { label: string; blanks: number; points: number }
> = {
  easy: { label: 'Dễ', blanks: 36, points: 30 },
  medium: { label: 'Trung bình', blanks: 46, points: 50 },
  hard: { label: 'Khó', blanks: 54, points: 80 },
};

function generateSudoku(blanks: number): {
  puzzle: number[][];
  solution: number[][];
} {
  const base = [
    [1, 2, 3, 4, 5, 6, 7, 8, 9],
    [4, 5, 6, 7, 8, 9, 1, 2, 3],
    [7, 8, 9, 1, 2, 3, 4, 5, 6],
    [2, 3, 4, 5, 6, 7, 8, 9, 1],
    [5, 6, 7, 8, 9, 1, 2, 3, 4],
    [8, 9, 1, 2, 3, 4, 5, 6, 7],
    [3, 4, 5, 6, 7, 8, 9, 1, 2],
    [6, 7, 8, 9, 1, 2, 3, 4, 5],
    [9, 1, 2, 3, 4, 5, 6, 7, 8],
  ];

  // Shuffle digits 1..9
  const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = nums.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [nums[i], nums[j]] = [nums[j], nums[i]];
  }
  const solution = base.map((row) => row.map((v) => nums[v - 1]));

  // Shuffle rows within 3-row bands & cols within 3-col stacks
  for (let band = 0; band < 3; band++) {
    const r1 = band * 3 + Math.floor(Math.random() * 3);
    const r2 = band * 3 + Math.floor(Math.random() * 3);
    [solution[r1], solution[r2]] = [solution[r2], solution[r1]];
  }

  const puzzle = solution.map((row) => [...row]);
  const coords: [number, number][] = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) coords.push([r, c]);
  }
  for (let i = coords.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [coords[i], coords[j]] = [coords[j], coords[i]];
  }
  for (let i = 0; i < blanks; i++) {
    const [r, c] = coords[i];
    puzzle[r][c] = 0;
  }

  return { puzzle, solution };
}

interface SudokuGameProps {
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function SudokuGame({
  currentScore,
  onScoreChange,
  onGameFinished,
}: SudokuGameProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [initialPuzzle, setInitialPuzzle] = useState<number[][]>(() =>
    generateSudoku(LEVELS.easy.blanks).puzzle
  );
  const [solution, setSolution] = useState<number[][]>(() =>
    generateSudoku(LEVELS.easy.blanks).solution
  );
  const [board, setBoard] = useState<number[][]>(() =>
    initialPuzzle.map((r) => [...r])
  );
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(
    null
  );
  const [hintsLeft, setHintsLeft] = useState(3);
  const [isWon, setIsWon] = useState(false);

  // Sync first mount cleanly
  const startNewGame = useCallback((diff: Difficulty = difficulty) => {
    const { puzzle, solution: sol } = generateSudoku(LEVELS[diff].blanks);
    setDifficulty(diff);
    setInitialPuzzle(puzzle);
    setSolution(sol);
    setBoard(puzzle.map((r) => [...r]));
    setSelected(null);
    setHintsLeft(3);
    setIsWon(false);
  }, [difficulty]);

  const checkWin = (nextBoard: number[][]) => {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (nextBoard[r][c] === 0) return false;
        // Validate row, col, box uniqueness
        const val = nextBoard[r][c];
        for (let i = 0; i < 9; i++) {
          if (i !== c && nextBoard[r][i] === val) return false;
          if (i !== r && nextBoard[i][c] === val) return false;
        }
        const br = Math.floor(r / 3) * 3;
        const bc = Math.floor(c / 3) * 3;
        for (let dr = 0; dr < 3; dr++) {
          for (let dc = 0; dc < 3; dc++) {
            const rr = br + dr;
            const cc = bc + dc;
            if ((rr !== r || cc !== c) && nextBoard[rr][cc] === val) {
              return false;
            }
          }
        }
      }
    }
    return true;
  };

  const handleInputNumber = (num: number) => {
    if (!selected || isWon) return;
    if (initialPuzzle[selected.r][selected.c] !== 0) return;

    const nextBoard = board.map((row, r) =>
      row.map((val, c) => (r === selected.r && c === selected.c ? num : val))
    );
    setBoard(nextBoard);

    if (checkWin(nextBoard)) {
      setIsWon(true);
      const pts = LEVELS[difficulty].points;
      const nextScore = currentScore + pts;
      onScoreChange(nextScore);
      onGameFinished(nextScore);
    }
  };

  const handleHint = () => {
    if (hintsLeft <= 0 || isWon) return;
    const empties: [number, number][] = [];
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c] === 0) empties.push([r, c]);
      }
    }
    if (empties.length === 0) return;

    const target =
      selected && board[selected.r][selected.c] === 0
        ? [selected.r, selected.c]
        : empties[Math.floor(Math.random() * empties.length)];

    const [hr, hc] = target;
    const nextBoard = board.map((row, r) =>
      row.map((val, c) => (r === hr && c === hc ? solution[hr][hc] : val))
    );
    setBoard(nextBoard);
    setHintsLeft((h) => h - 1);

    if (checkWin(nextBoard)) {
      setIsWon(true);
      const pts = LEVELS[difficulty].points;
      const nextScore = currentScore + pts;
      onScoreChange(nextScore);
      onGameFinished(nextScore);
    }
  };

  const hasConflict = (r: number, c: number, val: number) => {
    if (val === 0) return false;
    for (let i = 0; i < 9; i++) {
      if (i !== c && board[r][i] === val) return true;
      if (i !== r && board[i][c] === val) return true;
    }
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let dr = 0; dr < 3; dr++) {
      for (let dc = 0; dc < 3; dc++) {
        const rr = br + dr;
        const cc = bc + dc;
        if ((rr !== r || cc !== c) && board[rr][cc] === val) return true;
      }
    }
    return false;
  };

  return (
    <div className="flex w-full max-w-[800px] flex-col items-center gap-3">
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3">
        <div className="flex gap-1.5">
          {(Object.keys(LEVELS) as Difficulty[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => startNewGame(key)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                difficulty === key
                  ? 'bg-indigo-500 text-white shadow'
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
            disabled={hintsLeft <= 0 || isWon}
            onClick={handleHint}
            className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-amber-300 transition hover:bg-slate-700 disabled:opacity-40"
          >
            💡 Gợi ý ({hintsLeft})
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

      {/* 9x9 Grid */}
      <div className="relative w-full max-w-[430px] aspect-square rounded-xl border-2 border-slate-600 bg-slate-950 p-1 shadow-2xl">
        <div className="grid h-full w-full grid-cols-9 grid-rows-9">
          {board.map((row, r) =>
            row.map((val, c) => {
              const isGiven = initialPuzzle[r][c] !== 0;
              const isSel = selected?.r === r && selected?.c === c;
              const conflict = hasConflict(r, c, val);

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => setSelected({ r, c })}
                  className={`flex items-center justify-center border border-slate-800 text-base sm:text-lg font-bold transition ${
                    c % 3 === 2 && c !== 8 ? 'border-r-2 border-r-slate-500' : ''
                  } ${
                    r % 3 === 2 && r !== 8 ? 'border-b-2 border-b-slate-500' : ''
                  } ${
                    isSel
                      ? 'bg-indigo-500/35 ring-2 ring-inset ring-indigo-400'
                      : 'bg-slate-900 hover:bg-slate-800'
                  } ${
                    conflict
                      ? 'text-rose-400'
                      : isGiven
                        ? 'text-slate-100'
                        : 'text-sky-400'
                  }`}
                >
                  {val !== 0 ? val : ''}
                </button>
              );
            })
          )}
        </div>

        {isWon && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-slate-950/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-xs rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 text-center shadow-2xl">
              <p className="text-xl font-bold text-amber-300">
                Hoàn thành Sudoku! (+{LEVELS[difficulty].points}đ)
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

      {/* Number Pad */}
      <div className="flex w-full max-w-[430px] flex-wrap justify-center gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => handleInputNumber(n)}
            className="h-10 w-10 cursor-pointer rounded-lg border border-slate-700 bg-slate-800 font-mono text-base font-bold text-white transition hover:bg-indigo-500"
          >
            {n}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleInputNumber(0)}
          className="h-10 cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-rose-300 transition hover:bg-slate-700"
        >
          Xóa
        </button>
      </div>
    </div>
  );
}
