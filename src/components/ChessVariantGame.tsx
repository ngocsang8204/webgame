'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import ChessPieceSvg from '@/components/ChessPieceSvg';
import {
  applyVariantMove,
  cloneVBoard,
  countColorPieces,
  createStandardChessBoard,
  findBestVariantMove,
  getVariantLegalMoves,
  hasKing,
  isVKingInCheck,
  type VariantId,
  type VBoard,
  type VColor,
  type VMove,
} from '@/lib/chessVariants';

interface ChessVariantGameProps {
  variant: VariantId;
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function ChessVariantGame({
  variant,
  currentScore,
  onScoreChange,
  onGameFinished,
}: ChessVariantGameProps) {
  const [mode, setMode] = useState<'1p' | '2p'>('1p');
  const [board, setBoard] = useState<VBoard>(() => createStandardChessBoard());
  const [turn, setTurn] = useState<VColor>('w');
  const [setupPhase, setSetupPhase] = useState<'none' | 'w_setup' | 'b_setup'>(
    variant === 'chess_setup' ? 'w_setup' : 'none'
  );
  const [wChecks, setWChecks] = useState(0);
  const [bChecks, setBChecks] = useState(0);
  const [exploded, setExploded] = useState<{ r: number; c: number }[]>([]);

  const [selected, setSelected] = useState<{ r: number; c: number } | null>(
    null
  );
  const [isGameOver, setIsGameOver] = useState(false);
  const [statusMessage, setStatusMessage] = useState(
    variant === 'chess_setup'
      ? 'Xếp hàng cuối Quân Trắng: Chọn 2 quân hàng cuối để đổi chỗ, xong bấm Sẵn sàng'
      : 'Lượt của bạn (Quân Trắng)'
  );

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
      setBoard(createStandardChessBoard());
      setTurn('w');
      setWChecks(0);
      setBChecks(0);
      setExploded([]);
      setSelected(null);
      setIsGameOver(false);
      if (variant === 'chess_setup') {
        setSetupPhase('w_setup');
        setStatusMessage(
          'Xếp hàng cuối Quân Trắng: Chọn 2 quân để đổi chỗ, xong bấm Sẵn sàng'
        );
      } else {
        setSetupPhase('none');
        setStatusMessage(
          nextMode === '1p' ? 'Lượt của bạn (Quân Trắng)' : 'Lượt Quân Trắng'
        );
      }
    },
    [mode, variant]
  );

  const finishWithWinner = useCallback(
    (winner: VColor | 'draw', msg: string) => {
      setIsGameOver(true);
      setStatusMessage(msg);
      if (mode === '1p') {
        if (winner === 'w') {
          const nextScore = currentScore + 35;
          onScoreChange(nextScore);
          onGameFinished(nextScore);
        } else {
          onGameFinished(currentScore);
        }
      }
    },
    [currentScore, mode, onGameFinished, onScoreChange]
  );

  const evaluateMoveResult = useCallback(
    (
      nextBoard: VBoard,
      movedBy: VColor,
      nextWChecks: number,
      nextBChecks: number
    ) => {
      const opp: VColor = movedBy === 'w' ? 'b' : 'w';

      if (variant === 'chess_extinction') {
        if (countColorPieces(nextBoard, opp) === 0) {
          finishWithWinner(
            movedBy,
            mode === '1p'
              ? movedBy === 'w'
                ? 'Bạn đã ăn hết quân địch! Thắng (+35đ)'
                : 'Máy đã ăn hết quân bạn!'
              : `Quân ${movedBy === 'w' ? 'Trắng' : 'Đen'} ăn hết quân và thắng!`
          );
          return true;
        }
      }

      if (variant === 'chess_atomic') {
        const wAlive = hasKing(nextBoard, 'w');
        const bAlive = hasKing(nextBoard, 'b');
        if (!wAlive && !bAlive) {
          finishWithWinner('draw', 'Cả 2 Vua đều nổ — Hòa cờ!');
          return true;
        }
        if (!bAlive) {
          finishWithWinner(
            'w',
            mode === '1p'
              ? 'Vua Đen nổ tung! Bạn thắng (+35đ)'
              : 'Vua Đen nổ tung! Quân Trắng thắng!'
          );
          return true;
        }
        if (!wAlive) {
          finishWithWinner(
            'b',
            mode === '1p'
              ? 'Vua Trắng nổ tung! Máy thắng!'
              : 'Vua Trắng nổ tung! Quân Đen thắng!'
          );
          return true;
        }
      }

      if (variant === 'chess_3check') {
        if (nextBChecks >= 3) {
          finishWithWinner(
            'w',
            mode === '1p'
              ? 'Bạn đã chiếu 3 lần và thắng! (+35đ)'
              : 'Quân Trắng chiếu đủ 3 lần và thắng!'
          );
          return true;
        }
        if (nextWChecks >= 3) {
          finishWithWinner(
            'b',
            mode === '1p'
              ? 'Bạn bị chiếu 3 lần — Máy thắng!'
              : 'Quân Đen chiếu đủ 3 lần và thắng!'
          );
          return true;
        }
      }

      const oppLegal = getVariantLegalMoves(nextBoard, opp, variant);
      if (oppLegal.length === 0) {
        if (
          variant !== 'chess_extinction' &&
          isVKingInCheck(nextBoard, opp)
        ) {
          finishWithWinner(
            movedBy,
            mode === '1p'
              ? movedBy === 'w'
                ? 'Chiếu hết! Bạn thắng (+35đ)'
                : 'Chiếu hết! Máy thắng!'
              : `Chiếu hết! Quân ${movedBy === 'w' ? 'Trắng' : 'Đen'} thắng!`
          );
        } else {
          finishWithWinner('draw', 'Hòa cờ (hết nước đi)!');
        }
        return true;
      }

      const inCheck =
        variant !== 'chess_extinction' && isVKingInCheck(nextBoard, opp);
      const turnText =
        mode === '1p'
          ? opp === 'w'
            ? 'Lượt của bạn (Quân Trắng)'
            : 'Máy đang suy nghĩ...'
          : opp === 'w'
            ? 'Lượt Quân Trắng'
            : 'Lượt Quân Đen';
      setStatusMessage(inCheck ? `Chiếu tướng! ${turnText}` : turnText);
      return false;
    },
    [finishWithWinner, mode, variant]
  );

  // Bot turn
  useEffect(() => {
    if (
      mode !== '1p' ||
      setupPhase !== 'none' ||
      isGameOver ||
      turn !== 'b'
    ) {
      return;
    }

    botTimerRef.current = setTimeout(() => {
      const move = findBestVariantMove(board, 'b', variant);
      if (!move) {
        evaluateMoveResult(board, 'w', wChecks, bChecks);
        return;
      }

      const { nextBoard, explodedCells } = applyVariantMove(
        board,
        move,
        variant
      );
      setBoard(nextBoard);
      if (explodedCells.length > 0) {
        setExploded(explodedCells);
        setTimeout(() => setExploded([]), 600);
      }

      let nextWChecks = wChecks;
      if (variant === 'chess_3check' && isVKingInCheck(nextBoard, 'w')) {
        nextWChecks += 1;
        setWChecks(nextWChecks);
      }

      const ended = evaluateMoveResult(
        nextBoard,
        'b',
        nextWChecks,
        bChecks
      );
      if (!ended) setTurn('w');
    }, 550);

    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
    };
  }, [
    bChecks,
    board,
    evaluateMoveResult,
    isGameOver,
    mode,
    setupPhase,
    turn,
    variant,
    wChecks,
  ]);

  const legalMoves =
    setupPhase === 'none' && !isGameOver
      ? getVariantLegalMoves(board, turn, variant)
      : [];

  const activeTargets = selected
    ? legalMoves.filter(
        (m) => m.fromR === selected.r && m.fromC === selected.c
      )
    : [];

  const handleSquareClick = (r: number, c: number) => {
    if (isGameOver) return;

    // Setup back rank phase for chess_setup
    if (setupPhase !== 'none') {
      const targetRow = setupPhase === 'w_setup' ? 7 : 0;
      if (r !== targetRow) return;

      if (!selected) {
        setSelected({ r, c });
        return;
      }

      if (selected.r === r && selected.c === c) {
        setSelected(null);
        return;
      }

      const nextBoard = cloneVBoard(board);
      const tmp = nextBoard[r][c];
      nextBoard[r][c] = nextBoard[selected.r][selected.c];
      nextBoard[selected.r][selected.c] = tmp;
      setBoard(nextBoard);
      setSelected(null);
      return;
    }

    if (mode === '1p' && turn !== 'w') return;

    const chosen = activeTargets.find((m) => m.toR === r && m.toC === c);
    if (chosen) {
      const { nextBoard, explodedCells } = applyVariantMove(
        board,
        chosen,
        variant
      );
      setBoard(nextBoard);
      setSelected(null);
      if (explodedCells.length > 0) {
        setExploded(explodedCells);
        setTimeout(() => setExploded([]), 600);
      }

      let nextWChecks = wChecks;
      let nextBChecks = bChecks;
      if (variant === 'chess_3check') {
        if (turn === 'w' && isVKingInCheck(nextBoard, 'b')) {
          nextBChecks += 1;
          setBChecks(nextBChecks);
        } else if (turn === 'b' && isVKingInCheck(nextBoard, 'w')) {
          nextWChecks += 1;
          setWChecks(nextWChecks);
        }
      }

      const ended = evaluateMoveResult(
        nextBoard,
        turn,
        nextWChecks,
        nextBChecks
      );
      if (!ended) setTurn(turn === 'w' ? 'b' : 'w');
      return;
    }

    const p = board[r][c];
    if (p && p.color === turn) {
      setSelected({ r, c });
    } else {
      setSelected(null);
    }
  };

  const confirmSetup = () => {
    setSelected(null);
    if (setupPhase === 'w_setup') {
      if (mode === '1p') {
        // Computer shuffles black back rank
        const nextBoard = cloneVBoard(board);
        const row0 = [...nextBoard[0]].sort(() => Math.random() - 0.5);
        nextBoard[0] = row0;
        setBoard(nextBoard);
        setSetupPhase('none');
        setStatusMessage('Trận đấu bắt đầu! Lượt của bạn (Quân Trắng)');
        return;
      }
      setSetupPhase('b_setup');
      setStatusMessage(
        'Xếp hàng cuối Quân Đen: Chọn 2 quân hàng trên để đổi chỗ, xong bấm Sẵn sàng'
      );
      return;
    }

    setSetupPhase('none');
    setStatusMessage('Trận đấu bắt đầu! Lượt Quân Trắng');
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
                ? 'bg-violet-500 text-white shadow'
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
                ? 'bg-violet-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            2 người 1 máy
          </button>
        </div>

        <div className="flex items-center gap-2">
          {variant === 'chess_3check' && (
            <span className="rounded-lg bg-slate-800 px-3 py-1.5 font-mono text-xs text-amber-300">
              Chiếu: Trắng {bChecks}/3 • Đen {wChecks}/3
            </span>
          )}
          {setupPhase !== 'none' && (
            <button
              type="button"
              onClick={confirmSetup}
              className="cursor-pointer rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
            >
              ✓ Sẵn sàng
            </button>
          )}
          <button
            type="button"
            onClick={() => resetGame()}
            className="cursor-pointer rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            Ván mới
          </button>
        </div>
      </div>

      <div className="w-full rounded-xl border border-slate-800 bg-slate-900/75 px-4 py-2 text-center text-sm font-medium text-slate-200">
        {isGameOver ? 'Trận đấu đã kết thúc' : statusMessage}
      </div>

      {/* 8x8 Board */}
      <div className="relative w-full max-w-[540px] aspect-square overflow-hidden rounded-xl border-2 border-slate-700 shadow-2xl select-none touch-none">
        <div className="grid h-full w-full grid-cols-8 grid-rows-8">
          {board.map((row, r) =>
            row.map((cell, c) => {
              const isLight = (r + c) % 2 === 0;
              const isSel = selected?.r === r && selected?.c === c;
              const isTarget = activeTargets.some(
                (m) => m.toR === r && m.toC === c
              );
              const isExploded = exploded.some((e) => e.r === r && e.c === c);
              const isSetupHighlight =
                (setupPhase === 'w_setup' && r === 7) ||
                (setupPhase === 'b_setup' && r === 0);

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleSquareClick(r, c)}
                  className={`relative flex cursor-pointer items-center justify-center transition ${
                    isExploded
                      ? 'bg-orange-500 animate-pulse'
                      : isLight
                        ? 'bg-[#f0dec0]'
                        : 'bg-[#9c7350]'
                  } ${isSel ? 'ring-3 ring-inset ring-sky-400 bg-sky-300/50' : ''} ${
                    isSetupHighlight ? 'ring-1 ring-inset ring-emerald-400/60' : ''
                  }`}
                >
                  {cell && (
                    <ChessPieceSvg
                      type={cell.type}
                      color={cell.color}
                      className="h-[88%] w-[88%]"
                    />
                  )}

                  {isTarget && !cell && (
                    <span className="h-3.5 w-3.5 rounded-full bg-emerald-500/85 shadow pointer-events-none" />
                  )}

                  {isTarget && cell && (
                    <span className="absolute inset-1 rounded-full border-4 border-rose-500/85 pointer-events-none" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {isGameOver && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-xs rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 text-center shadow-2xl">
              <p className="text-lg font-bold text-amber-300">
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
