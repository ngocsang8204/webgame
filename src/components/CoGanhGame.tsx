'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyCoGanhMove,
  countCoGanh,
  createInitialCoGanhBoard,
  findBestCoGanhMove,
  getCoGanhLegalMoves,
  type CoGanhBoard,
  type CoGanhColor,
} from '@/lib/coganh';

interface CoGanhGameProps {
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function CoGanhGame({
  currentScore,
  onScoreChange,
  onGameFinished,
}: CoGanhGameProps) {
  const [mode, setMode] = useState<'1p' | '2p'>('1p');
  const [board, setBoard] = useState<CoGanhBoard>(() =>
    createInitialCoGanhBoard()
  );
  const [turn, setTurn] = useState<CoGanhColor>('b');
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(
    null
  );
  const [isGameOver, setIsGameOver] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Lượt của bạn (Quân Xanh)');
  const botTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
    };
  }, []);

  const resetGame = useCallback(
    (nextMode: '1p' | '2p' = mode) => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
      setMode(nextMode);
      setBoard(createInitialCoGanhBoard());
      setTurn('b');
      setSelected(null);
      setIsGameOver(false);
      setStatusMessage(
        nextMode === '1p' ? 'Lượt của bạn (Quân Xanh)' : 'Lượt Quân Xanh'
      );
    },
    [mode]
  );

  // Computer move
  useEffect(() => {
    if (mode !== '1p' || isGameOver || turn !== 'r') return;
    botTimerRef.current = setTimeout(() => {
      const move = findBestCoGanhMove(board, 'r');
      if (!move) {
        setIsGameOver(true);
        const nextScore = currentScore + 30;
        setStatusMessage('Bạn đã thắng (+30 điểm)');
        onScoreChange(nextScore);
        onGameFinished(nextScore);
        return;
      }

      const nextBoard = applyCoGanhMove(board, move);
      setBoard(nextBoard);
      if (
        countCoGanh(nextBoard, 'b') === 0 ||
        getCoGanhLegalMoves(nextBoard, 'b').length === 0
      ) {
        setIsGameOver(true);
        setStatusMessage('Máy đã thắng!');
        onGameFinished(currentScore);
        return;
      }
      setTurn('b');
      setStatusMessage('Lượt của bạn (Quân Xanh)');
    }, 550);

    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
    };
  }, [
    board,
    currentScore,
    isGameOver,
    mode,
    onGameFinished,
    onScoreChange,
    turn,
  ]);

  const legalMoves = !isGameOver ? getCoGanhLegalMoves(board, turn) : [];
  const targets = selected
    ? legalMoves.filter(
        (m) => m.fromR === selected.r && m.fromC === selected.c
      )
    : [];

  const handleClick = (r: number, c: number) => {
    if (isGameOver) return;
    if (mode === '1p' && turn !== 'b') return;

    const chosen = targets.find((m) => m.toR === r && m.toC === c);
    if (chosen) {
      const nextBoard = applyCoGanhMove(board, chosen);
      const nextTurn: CoGanhColor = turn === 'b' ? 'r' : 'b';
      setBoard(nextBoard);
      setSelected(null);

      if (
        countCoGanh(nextBoard, nextTurn) === 0 ||
        getCoGanhLegalMoves(nextBoard, nextTurn).length === 0
      ) {
        setIsGameOver(true);
        if (mode === '1p') {
          const nextScore = currentScore + 30;
          setStatusMessage('Bạn đã thắng (+30 điểm)');
          onScoreChange(nextScore);
          onGameFinished(nextScore);
        } else {
          setStatusMessage(
            turn === 'b' ? 'Quân Xanh đã thắng!' : 'Quân Đỏ đã thắng!'
          );
        }
        return;
      }

      setTurn(nextTurn);
      setStatusMessage(
        mode === '1p'
          ? 'Máy đang suy nghĩ...'
          : nextTurn === 'b'
            ? 'Lượt Quân Xanh'
            : 'Lượt Quân Đỏ'
      );
      return;
    }

    if (board[r][c] === turn) {
      setSelected({ r, c });
    } else {
      setSelected(null);
    }
  };

  return (
    <div className="flex w-full max-w-[800px] flex-col items-center gap-3">
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3">
        <div className="flex rounded-lg bg-slate-800 p-0.5">
          <button
            type="button"
            onClick={() => resetGame('1p')}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              mode === '1p'
                ? 'bg-emerald-500 text-slate-950 shadow'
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
                ? 'bg-emerald-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            2 người 1 máy
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs font-bold">
          <span className="text-sky-400">
            Xanh: {countCoGanh(board, 'b')}
          </span>
          <span className="text-rose-400">Đỏ: {countCoGanh(board, 'r')}</span>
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
        {isGameOver ? 'Trận đấu đã kết thúc' : statusMessage}
      </div>

      {/* 5x5 Cờ Gánh Board */}
      <div className="relative w-full max-w-[460px] aspect-square rounded-2xl border-4 border-amber-900/80 bg-[#e6c18a] p-[8%] shadow-2xl select-none">
        <div className="relative h-full w-full">
          <svg
            viewBox="0 0 400 400"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {[0, 100, 200, 300, 400].map((v) => (
              <g key={v}>
                <line
                  x1="0"
                  y1={v}
                  x2="400"
                  y2={v}
                  stroke="#5c3a21"
                  strokeWidth="3"
                />
                <line
                  x1={v}
                  y1="0"
                  x2={v}
                  y2="400"
                  stroke="#5c3a21"
                  strokeWidth="3"
                />
              </g>
            ))}
            <line x1="0" y1="0" x2="400" y2="400" stroke="#5c3a21" strokeWidth="2.5" />
            <line x1="400" y1="0" x2="0" y2="400" stroke="#5c3a21" strokeWidth="2.5" />
            <line x1="200" y1="0" x2="400" y2="200" stroke="#5c3a21" strokeWidth="2.5" />
            <line x1="200" y1="0" x2="0" y2="200" stroke="#5c3a21" strokeWidth="2.5" />
            <line x1="0" y1="200" x2="200" y2="400" stroke="#5c3a21" strokeWidth="2.5" />
            <line x1="400" y1="200" x2="200" y2="400" stroke="#5c3a21" strokeWidth="2.5" />
          </svg>

          <div className="absolute -inset-[10%] grid grid-cols-5 grid-rows-5">
            {board.map((row, r) =>
              row.map((cell, c) => {
                const isSel = selected?.r === r && selected?.c === c;
                const isTarget = targets.some((m) => m.toR === r && m.toC === c);

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleClick(r, c)}
                    className="relative flex cursor-pointer items-center justify-center"
                  >
                    {cell && (
                      <span
                        className={`h-[64%] w-[64%] rounded-full border-2 shadow-md transition ${
                          cell === 'b'
                            ? 'border-sky-900 bg-sky-500'
                            : 'border-rose-950 bg-rose-600'
                        } ${isSel ? 'scale-115 ring-3 ring-amber-300' : ''}`}
                      />
                    )}
                    {isTarget && !cell && (
                      <span className="h-4 w-4 rounded-full bg-emerald-500 ring-2 ring-white" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {isGameOver && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-slate-950/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-xs rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 text-center shadow-2xl">
              <p className="text-xl font-bold text-amber-300">
                {statusMessage}
              </p>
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
    </div>
  );
}
