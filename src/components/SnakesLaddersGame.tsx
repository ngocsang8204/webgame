'use client';

import { useEffect, useState } from 'react';

const LADDERS: Record<number, number> = {
  4: 25,
  13: 46,
  33: 49,
  42: 63,
  50: 69,
  62: 81,
  74: 92,
};

const SNAKES: Record<number, number> = {
  27: 5,
  40: 3,
  43: 18,
  54: 31,
  66: 45,
  76: 58,
  89: 53,
  99: 41,
};

interface SnakesLaddersGameProps {
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function SnakesLaddersGame({
  currentScore,
  onScoreChange,
  onGameFinished,
}: SnakesLaddersGameProps) {
  const [mode, setMode] = useState<'1p' | '2p'>('1p');
  const [p1Pos, setP1Pos] = useState(1);
  const [p2Pos, setP2Pos] = useState(1);
  const [turn, setTurn] = useState<'p1' | 'p2'>('p1');
  const [dice, setDice] = useState<number | null>(null);
  const [winner, setWinner] = useState<'p1' | 'p2' | null>(null);
  const [statusText, setStatusText] = useState('Lượt của bạn — Hãy tung xúc xắc!');

  const resetGame = (nextMode: '1p' | '2p' = mode) => {
    setMode(nextMode);
    setP1Pos(1);
    setP2Pos(1);
    setTurn('p1');
    setDice(null);
    setWinner(null);
    setStatusText(
      nextMode === '1p'
        ? 'Lượt của bạn — Hãy tung xúc xắc!'
        : 'Lượt Người 1 — Hãy tung xúc xắc!'
    );
  };

  const applyRoll = (player: 'p1' | 'p2') => {
    if (winner) return;
    const roll = Math.floor(Math.random() * 6) + 1;
    setDice(roll);

    const curr = player === 'p1' ? p1Pos : p2Pos;
    let next = curr + roll;
    let eventNote = '';

    if (next >= 100) {
      next = 100;
    } else if (LADDERS[next]) {
      eventNote = ` — 🪜 Gặp thang leo lên ${LADDERS[next]}!`;
      next = LADDERS[next];
    } else if (SNAKES[next]) {
      eventNote = ` — 🐍 Bị rắn cắn tụt xuống ${SNAKES[next]}!`;
      next = SNAKES[next];
    }

    if (player === 'p1') setP1Pos(next);
    else setP2Pos(next);

    if (next === 100) {
      setWinner(player);
      if (mode === '1p') {
        if (player === 'p1') {
          const nextScore = currentScore + 35;
          setStatusText('Bạn đã chạm ô 100 và thắng! (+35đ)');
          onScoreChange(nextScore);
          onGameFinished(nextScore);
        } else {
          setStatusText('Máy đã chạm ô 100 trước!');
          onGameFinished(currentScore);
        }
      } else {
        setStatusText(
          player === 'p1'
            ? 'Người chơi 1 đã thắng!'
            : 'Người chơi 2 đã thắng!'
        );
      }
      return;
    }

    const nextTurn = player === 'p1' ? 'p2' : 'p1';
    setTurn(nextTurn);
    const who =
      mode === '1p'
        ? player === 'p1'
          ? 'Bạn'
          : 'Máy'
        : player === 'p1'
          ? 'Người 1'
          : 'Người 2';
    setStatusText(`${who} tung được ${roll} → ô ${next}${eventNote}`);
  };

  // Bot turn in 1p mode
  useEffect(() => {
    if (mode !== '1p' || winner || turn !== 'p2') return;
    const t = setTimeout(() => {
      applyRoll('p2');
    }, 800);
    return () => clearTimeout(t);
  });

  // Build 10x10 zig-zag board (100 at top-left, 1 at bottom-left)
  const cells: number[] = [];
  for (let row = 9; row >= 0; row--) {
    const rowCells = Array.from({ length: 10 }, (_, c) => row * 10 + c + 1);
    if (row % 2 === 1) rowCells.reverse();
    cells.push(...rowCells);
  }

  return (
    <div className="flex w-full max-w-[800px] flex-col items-center gap-3">
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3">
        <div className="flex rounded-lg bg-slate-800 p-0.5">
          <button
            type="button"
            onClick={() => resetGame('1p')}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              mode === '1p'
                ? 'bg-lime-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Chơi với máy
          </button>
          <button
            type="button"
            onClick={() => resetGame('2p')}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              mode === '2p'
                ? 'bg-lime-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            2 người 1 máy
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs font-bold">
          <span className="text-sky-400">🔵 P1: {p1Pos}/100</span>
          <span className="text-rose-400">
            🔴 {mode === '1p' ? 'Máy' : 'P2'}: {p2Pos}/100
          </span>
          <button
            type="button"
            onClick={() => resetGame()}
            className="cursor-pointer rounded-lg bg-sky-500 px-3.5 py-1.5 text-slate-950 transition hover:bg-sky-400"
          >
            Ván mới
          </button>
        </div>
      </div>

      <div className="w-full rounded-xl border border-slate-800 bg-slate-900/75 px-4 py-2 text-center text-sm font-medium text-slate-200">
        {statusText}
      </div>

      {/* 10x10 Board */}
      <div className="relative w-full max-w-[520px] aspect-square overflow-hidden rounded-xl border-2 border-slate-700 bg-slate-900 p-1 shadow-2xl">
        <div className="grid h-full w-full grid-cols-10 grid-rows-10 gap-px bg-slate-800">
          {cells.map((num) => {
            const hasLadder = Boolean(LADDERS[num]);
            const hasSnake = Boolean(SNAKES[num]);
            const hasP1 = p1Pos === num;
            const hasP2 = p2Pos === num;

            return (
              <div
                key={num}
                className={`relative flex flex-col items-center justify-between p-0.5 text-[10px] font-bold ${
                  hasLadder
                    ? 'bg-emerald-950/80 text-emerald-300'
                    : hasSnake
                      ? 'bg-rose-950/80 text-rose-300'
                      : num % 2 === 0
                        ? 'bg-slate-900 text-slate-400'
                        : 'bg-slate-800/70 text-slate-400'
                }`}
              >
                <span className="self-start leading-none">{num}</span>
                {hasLadder && <span className="text-[11px]">🪜</span>}
                {hasSnake && <span className="text-[11px]">🐍</span>}
                <div className="flex gap-0.5">
                  {hasP1 && (
                    <span className="h-3 w-3 rounded-full bg-sky-400 ring-1 ring-white" />
                  )}
                  {hasP2 && (
                    <span className="h-3 w-3 rounded-full bg-rose-500 ring-1 ring-white" />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {winner && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-xs rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 text-center shadow-2xl">
              <p className="text-xl font-bold text-amber-300">{statusText}</p>
              <button
                type="button"
                onClick={() => resetGame()}
                className="mt-4 cursor-pointer rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
              >
                Chơi ván mới
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Dice Button */}
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-amber-400/50 bg-slate-900 font-mono text-xl font-extrabold text-amber-300">
          {dice ?? '🎲'}
        </div>
        <button
          type="button"
          disabled={winner !== null || (mode === '1p' && turn === 'p2')}
          onClick={() => applyRoll(turn)}
          className="cursor-pointer rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 shadow transition hover:bg-amber-400 disabled:opacity-40"
        >
          Tung xúc xắc
        </button>
      </div>
    </div>
  );
}
