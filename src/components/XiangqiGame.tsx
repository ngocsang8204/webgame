'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import RoomPanel from '@/components/RoomPanel';
import type { GameRoom, RoomStatus, RoomWinner } from '@/lib/rooms';
import {
  applyMove,
  cloneBoard,
  createInitialBoard,
  findBestXiangqiMove,
  getLegalMoves,
  getLegalMovesForSquare,
  hasXiangqiAttackingPieces,
  isKingInCheck,
  PIECE_LABELS,
  type XiangqiBoard,
  type XiangqiColor,
  type XiangqiMove,
} from '@/lib/xiangqi';

export type XiangqiDifficulty = 'easy' | 'medium' | 'hard';
export type GameMode = '1p' | '2p' | 'online';

interface DifficultyConfig {
  label: string;
  depth: number;
  randomTop: boolean;
  winPoints: number;
}

const DIFFICULTIES: Record<XiangqiDifficulty, DifficultyConfig> = {
  easy: { label: 'Dễ (+10đ)', depth: 1, randomTop: true, winPoints: 10 },
  medium: {
    label: 'Trung bình (+25đ)',
    depth: 2,
    randomTop: false,
    winPoints: 25,
  },
  hard: { label: 'Khó (+50đ)', depth: 3, randomTop: false, winPoints: 50 },
};

const COMPUTER_DELAY_MS = 2000;

interface XiangqiGameProps {
  currentUserId: string;
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function XiangqiGame({
  currentUserId,
  currentScore,
  onScoreChange,
  onGameFinished,
}: XiangqiGameProps) {
  const [gameMode, setGameMode] = useState<GameMode>('1p');
  const [difficulty, setDifficulty] = useState<XiangqiDifficulty>('medium');
  const [board, setBoard] = useState<XiangqiBoard>(() => createInitialBoard());
  const [history, setHistory] = useState<XiangqiBoard[]>([]);
  const [turn, setTurn] = useState<XiangqiColor>('r');
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(
    null
  );
  const [legalMoves, setLegalMoves] = useState<XiangqiMove[]>([]);
  const [lastMove, setLastMove] = useState<XiangqiMove | null>(null);
  const [isComputerThinking, setIsComputerThinking] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [room, setRoom] = useState<GameRoom | null>(null);
  const [isSyncingMove, setIsSyncingMove] = useState(false);
  const [statusMessage, setStatusMessage] = useState(
    'Lượt của bạn (Quân Đỏ)'
  );

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyRoomSnapshot = useCallback(
    (nextRoom: GameRoom) => {
      setRoom(nextRoom);
      try {
        const parsed = JSON.parse(nextRoom.state) as {
          board: XiangqiBoard;
          turn: XiangqiColor;
          lastMove: XiangqiMove | null;
        };
        setBoard(parsed.board);
        setTurn(parsed.turn);
        setLastMove(parsed.lastMove);
        setSelected(null);
        setLegalMoves([]);
        setHistory([]);

        const myRole = nextRoom.hostId === currentUserId ? 'host' : 'guest';
        if (nextRoom.status === 'waiting') {
          setIsGameOver(false);
          setStatusMessage(
            `Mã phòng ${nextRoom.code} — Đang chờ đối thủ vào phòng...`
          );
          return;
        }

        if (nextRoom.status === 'finished') {
          setIsGameOver(true);
          if (nextRoom.winner === 'draw') {
            setStatusMessage('Hòa cờ!');
          } else if (nextRoom.winner === myRole) {
            setStatusMessage('Chiếu bí! Bạn đã thắng (+30 điểm)');
          } else {
            setStatusMessage('Chiếu bí! Đối thủ đã thắng.');
          }
          return;
        }

        setIsGameOver(false);
        const inCheck = isKingInCheck(parsed.board, parsed.turn);
        const turnLabel =
          nextRoom.turn === myRole ? 'Lượt của bạn' : 'Đang chờ đối thủ đi...';
        setStatusMessage(inCheck ? `Chiếu tướng! ${turnLabel}` : turnLabel);
      } catch {
        // Ignore malformed snapshot
      }
    },
    [currentUserId]
  );

  useEffect(() => {
    if (gameMode !== 'online' || !room) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/rooms/${room.code}`);
        if (!res.ok) return;
        const data = (await res.json()) as { room?: GameRoom };
        if (data.room && data.room.updatedAt !== room.updatedAt) {
          applyRoomSnapshot(data.room);
        }
      } catch {
        // Ignore transient polling error
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [applyRoomSnapshot, gameMode, room]);

  const clearComputerTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearComputerTimer();
  }, [clearComputerTimer]);

  const updateStatusAfterMove = useCallback(
    (
      nextBoard: XiangqiBoard,
      nextTurn: XiangqiColor,
      mode: GameMode,
      diff: XiangqiDifficulty,
      scoreBefore: number
    ): boolean => {
      const nextLegal = getLegalMoves(nextBoard, nextTurn);
      if (nextLegal.length === 0) {
        setIsGameOver(true);
        const winner: XiangqiColor = nextTurn === 'r' ? 'b' : 'r';
        const reason = isKingInCheck(nextBoard, nextTurn)
          ? 'Chiếu bí'
          : 'Hết nước đi (Khốn tử)';

        if (mode === '1p') {
          if (winner === 'r') {
            const reward = DIFFICULTIES[diff].winPoints;
            const nextScore = scoreBefore + reward;
            setStatusMessage(`${reason}! Bạn đã thắng (+${reward} điểm)`);
            onScoreChange(nextScore);
            onGameFinished(nextScore);
          } else {
            setStatusMessage(`${reason}! Máy đã thắng.`);
            onGameFinished(scoreBefore);
          }
        } else {
          setStatusMessage(
            winner === 'r'
              ? `${reason}! Quân Đỏ thắng!`
              : `${reason}! Quân Đen thắng!`
          );
        }
        return true;
      }

      if (!hasXiangqiAttackingPieces(nextBoard)) {
        setIsGameOver(true);
        setStatusMessage('Hòa cờ (không đủ quân chiếu bí)!');
        return true;
      }

      const inCheck = isKingInCheck(nextBoard, nextTurn);
      const turnLabel =
        mode === '1p'
          ? nextTurn === 'r'
            ? 'Lượt của bạn (Quân Đỏ)'
            : 'Máy đang suy nghĩ...'
          : nextTurn === 'r'
            ? 'Lượt Quân Đỏ'
            : 'Lượt Quân Đen';

      setStatusMessage(inCheck ? `Chiếu tướng! ${turnLabel}` : turnLabel);
      return false;
    },
    [onGameFinished, onScoreChange]
  );

  const triggerComputerMove = useCallback(
    (
      currentBoard: XiangqiBoard,
      diff: XiangqiDifficulty,
      scoreBefore: number
    ) => {
      clearComputerTimer();
      setIsComputerThinking(true);
      setStatusMessage('Máy đang suy nghĩ...');

      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        const cfg = DIFFICULTIES[diff];
        const move = findBestXiangqiMove(
          currentBoard,
          'b',
          cfg.depth,
          cfg.randomTop
        );

        if (!move) {
          setIsComputerThinking(false);
          setIsGameOver(true);
          const nextScore = scoreBefore + cfg.winPoints;
          setStatusMessage(`Chiếu bí! Bạn đã thắng (+${cfg.winPoints} điểm)`);
          onScoreChange(nextScore);
          onGameFinished(nextScore);
          return;
        }

        const nextBoard = applyMove(currentBoard, move);
        setHistory((prev) => [...prev, cloneBoard(currentBoard)]);
        setBoard(nextBoard);
        setLastMove(move);
        setTurn('r');
        setIsComputerThinking(false);
        updateStatusAfterMove(nextBoard, 'r', '1p', diff, scoreBefore);
      }, COMPUTER_DELAY_MS);
    },
    [clearComputerTimer, onGameFinished, onScoreChange, updateStatusAfterMove]
  );

  const handleCellClick = async (r: number, c: number) => {
    if (isGameOver || isComputerThinking || isSyncingMove) return;
    if (gameMode === '1p' && turn !== 'r') return;

    if (gameMode === 'online') {
      if (!room || room.status !== 'playing') return;
      const myRole = room.hostId === currentUserId ? 'host' : 'guest';
      const myColor: XiangqiColor =
        (myRole === 'host' && room.hostColor === 'primary') ||
        (myRole === 'guest' && room.hostColor === 'secondary')
          ? 'r'
          : 'b';
      if (room.turn !== myRole || turn !== myColor) return;
    }

    if (selected) {
      const targetMove = legalMoves.find((m) => m.toR === r && m.toC === c);
      if (targetMove) {
        const nextBoard = applyMove(board, targetMove);
        const nextTurn: XiangqiColor = turn === 'r' ? 'b' : 'r';

        setHistory((prev) => [...prev, cloneBoard(board)]);
        setBoard(nextBoard);
        setLastMove(targetMove);
        setSelected(null);
        setLegalMoves([]);
        setTurn(nextTurn);

        if (gameMode === 'online' && room) {
          const myRole: 'host' | 'guest' =
            room.hostId === currentUserId ? 'host' : 'guest';
          const opponentLegal = getLegalMoves(nextBoard, nextTurn);
          let nextStatus: RoomStatus = 'playing';
          let winner: RoomWinner = null;

          if (opponentLegal.length === 0) {
            nextStatus = 'finished';
            winner = myRole;
            const nextScore = currentScore + 30;
            onScoreChange(nextScore);
            onGameFinished(nextScore);
          } else if (!hasXiangqiAttackingPieces(nextBoard)) {
            nextStatus = 'finished';
            winner = 'draw';
          }

          setIsSyncingMove(true);
          try {
            const res = await fetch(`/api/rooms/${room.code}/move`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                state: JSON.stringify({
                  board: nextBoard,
                  turn: nextTurn,
                  lastMove: targetMove,
                }),
                status: nextStatus,
                winner,
              }),
            });
            const data = (await res.json()) as { room?: GameRoom };
            if (res.ok && data.room) {
              applyRoomSnapshot(data.room);
            }
          } finally {
            setIsSyncingMove(false);
          }
          return;
        }

        const ended = updateStatusAfterMove(
          nextBoard,
          nextTurn,
          gameMode,
          difficulty,
          currentScore
        );
        if (!ended && gameMode === '1p' && nextTurn === 'b') {
          triggerComputerMove(nextBoard, difficulty, currentScore);
        }
        return;
      }
    }

    const clickedPiece = board[r][c];
    if (clickedPiece && clickedPiece.color === turn) {
      if (selected && selected.r === r && selected.c === c) {
        setSelected(null);
        setLegalMoves([]);
        return;
      }
      setSelected({ r, c });
      setLegalMoves(getLegalMovesForSquare(board, r, c));
    } else {
      setSelected(null);
      setLegalMoves([]);
    }
  };

  const resetGame = async (
    nextMode: GameMode = gameMode,
    nextDiff: XiangqiDifficulty = difficulty,
    forceLocalReset = false
  ) => {
    clearComputerTimer();
    setGameMode(nextMode);
    setDifficulty(nextDiff);

    if (nextMode !== 'online') {
      setRoom(null);
    } else if (!forceLocalReset && room && nextMode === gameMode) {
      const res = await fetch(`/api/rooms/${room.code}/reset`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = (await res.json()) as { room?: GameRoom };
        if (data.room) applyRoomSnapshot(data.room);
      }
      return;
    }

    setBoard(createInitialBoard());
    setHistory([]);
    setTurn('r');
    setSelected(null);
    setLegalMoves([]);
    setLastMove(null);
    setIsComputerThinking(false);
    setIsGameOver(false);
    setStatusMessage(
      nextMode === '1p'
        ? 'Lượt của bạn (Quân Đỏ)'
        : nextMode === '2p'
          ? 'Lượt Quân Đỏ'
          : 'Tạo phòng mới hoặc nhập mã 4 số để bắt đầu'
    );
  };

  const handleUndo = () => {
    if (isComputerThinking || isGameOver) return;
    const stepsBack = gameMode === '1p' ? 2 : 1;
    if (history.length < stepsBack) return;

    const targetIndex = history.length - stepsBack;
    const restored = cloneBoard(history[targetIndex]);
    const nextTurn: XiangqiColor =
      gameMode === '1p' ? 'r' : turn === 'r' ? 'b' : 'r';

    setHistory(history.slice(0, targetIndex));
    setBoard(restored);
    setTurn(nextTurn);
    setSelected(null);
    setLegalMoves([]);
    setLastMove(null);
    setStatusMessage(
      gameMode === '1p'
        ? 'Lượt của bạn (Quân Đỏ)'
        : nextTurn === 'r'
          ? 'Lượt Quân Đỏ'
          : 'Lượt Quân Đen'
    );
  };

  const isFlipped =
    gameMode === 'online' &&
    room !== null &&
    ((room.hostId === currentUserId && room.hostColor === 'secondary') ||
      (room.guestId === currentUserId && room.hostColor === 'primary'));

  return (
    <div className="flex w-full max-w-[800px] flex-col items-center gap-3">
      {/* Mode & Difficulty bar */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-slate-800 p-0.5">
            <button
              type="button"
              onClick={() => resetGame('1p', difficulty)}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${gameMode === '1p'
                ? 'bg-rose-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
                }`}
            >
              Chơi với máy
            </button>
            <button
              type="button"
              onClick={() => void resetGame('2p', difficulty, true)}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${gameMode === '2p'
                ? 'bg-rose-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
                }`}
            >
              2 người (1 máy)
            </button>
            <button
              type="button"
              onClick={() => void resetGame('online', difficulty, true)}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${gameMode === 'online'
                ? 'bg-rose-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
                }`}
            >
              Tạo / Vào phòng
            </button>
          </div>

          {gameMode === '1p' && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(DIFFICULTIES) as XiangqiDifficulty[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => void resetGame('1p', key, true)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${difficulty === key
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                >
                  {DIFFICULTIES[key].label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {gameMode !== 'online' && (
            <button
              type="button"
              onClick={handleUndo}
              disabled={
                isComputerThinking ||
                isGameOver ||
                history.length < (gameMode === '1p' ? 2 : 1)
              }
              className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Hoàn tác
            </button>
          )}
          <button
            type="button"
            onClick={() => void resetGame()}
            className="cursor-pointer rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            Ván mới
          </button>
        </div>
      </div>

      {gameMode === 'online' && (
        <RoomPanel
          gameType="xiangqi"
          currentUserId={currentUserId}
          room={room}
          onRoomChange={(nextRoom) => {
            if (!nextRoom) {
              setRoom(null);
              void resetGame('online', difficulty, true);
            } else {
              applyRoomSnapshot(nextRoom);
            }
          }}
        />
      )}

      {/* Status Banner */}
      <div className="w-full rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-2 text-center text-sm font-medium text-slate-200">
        {isGameOver ? 'Trận đấu đã kết thúc' : statusMessage}
      </div>

      {/* Xiangqi Board */}
      <div className="relative w-full max-w-[520px] aspect-[9/10] rounded-xl border-4 border-amber-900/80 bg-[#e6c18a] p-[3%] shadow-2xl select-none touch-none">
        <div className="relative h-full w-full">
          {/* SVG Board Lines */}
          <svg
            viewBox="0 0 800 900"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {/* Outer border */}
            <rect
              x="0"
              y="0"
              width="800"
              height="900"
              fill="none"
              stroke="#5c3a21"
              strokeWidth="4"
            />

            {/* Horizontal lines (10 rows: y = 0..900 step 100) */}
            {Array.from({ length: 10 }, (_, i) => (
              <line
                key={`h-${i}`}
                x1="0"
                y1={i * 100}
                x2="800"
                y2={i * 100}
                stroke="#5c3a21"
                strokeWidth="2"
              />
            ))}

            {/* Vertical lines (9 cols: x = 0..800 step 100), broken at river for inner cols */}
            {Array.from({ length: 9 }, (_, i) =>
              i === 0 || i === 8 ? (
                <line
                  key={`v-${i}`}
                  x1={i * 100}
                  y1="0"
                  x2={i * 100}
                  y2="900"
                  stroke="#5c3a21"
                  strokeWidth="2"
                />
              ) : (
                <g key={`v-${i}`}>
                  <line
                    x1={i * 100}
                    y1="0"
                    x2={i * 100}
                    y2="400"
                    stroke="#5c3a21"
                    strokeWidth="2"
                  />
                  <line
                    x1={i * 100}
                    y1="500"
                    x2={i * 100}
                    y2="900"
                    stroke="#5c3a21"
                    strokeWidth="2"
                  />
                </g>
              )
            )}

            {/* Palace diagonals */}
            <line
              x1="300"
              y1="0"
              x2="500"
              y2="200"
              stroke="#5c3a21"
              strokeWidth="2"
            />
            <line
              x1="500"
              y1="0"
              x2="300"
              y2="200"
              stroke="#5c3a21"
              strokeWidth="2"
            />
            <line
              x1="300"
              y1="700"
              x2="500"
              y2="900"
              stroke="#5c3a21"
              strokeWidth="2"
            />
            <line
              x1="500"
              y1="700"
              x2="300"
              y2="900"
              stroke="#5c3a21"
              strokeWidth="2"
            />

            {/* River text */}
            <text
              x="200"
              y="462"
              textAnchor="middle"
              fill="#5c3a21"
              fontSize="30"
              fontWeight="bold"
              opacity="0.65"
            >
              SỞ HÀ
            </text>
            <text
              x="600"
              y="462"
              textAnchor="middle"
              fill="#5c3a21"
              fontSize="30"
              fontWeight="bold"
              opacity="0.65"
            >
              HÁN GIỚI
            </text>
          </svg>

          {/* Interactive 9x10 Grid centered on intersections */}
          <div className="absolute -inset-[5.55%] grid grid-cols-9 grid-rows-10">
            {Array.from({ length: 10 }, (_, displayR) =>
              Array.from({ length: 9 }, (_, displayC) => {
                const r = isFlipped ? 9 - displayR : displayR;
                const c = isFlipped ? 8 - displayC : displayC;
                const piece = board[r][c];
                const isSelected = selected?.r === r && selected?.c === c;
                const isTarget = legalMoves.some(
                  (m) => m.toR === r && m.toC === c
                );
                const isLast =
                  (lastMove?.fromR === r && lastMove?.fromC === c) ||
                  (lastMove?.toR === r && lastMove?.toC === c);

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => void handleCellClick(r, c)}
                    aria-label={`Hàng ${r + 1} Cột ${c + 1}`}
                    className="relative flex cursor-pointer items-center justify-center"
                  >
                    {isLast && !isSelected && (
                      <span className="absolute h-[82%] w-[82%] rounded-full bg-amber-400/35 pointer-events-none" />
                    )}

                    {piece && (
                      <span
                        className={`relative z-10 flex h-[84%] w-[84%] items-center justify-center rounded-full border-2 font-serif text-lg sm:text-xl font-bold shadow-md transition ${piece.color === 'r'
                          ? 'border-red-700 bg-[#fdf3df] text-red-700'
                          : 'border-slate-800 bg-[#fdf3df] text-slate-900'
                          } ${isSelected
                            ? 'scale-110 ring-3 ring-sky-400 shadow-lg'
                            : ''
                          }`}
                      >
                        {PIECE_LABELS[piece.color][piece.type]}
                      </span>
                    )}

                    {isTarget && !piece && (
                      <span className="z-20 h-3.5 w-3.5 rounded-full bg-emerald-600/85 ring-2 ring-white/70 pointer-events-none" />
                    )}

                    {isTarget && piece && (
                      <span className="absolute z-20 h-[92%] w-[92%] rounded-full border-4 border-rose-600 pointer-events-none" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Game Over Overlay on Board */}
        {isGameOver && (
          <div className="absolute inset-0 z-30 flex items-center justify-center rounded-xl bg-slate-950/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-xs rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 text-center shadow-2xl">
              <p className="text-lg font-bold text-amber-300">
                {statusMessage}
              </p>
              <button
                type="button"
                onClick={() => void resetGame()}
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
