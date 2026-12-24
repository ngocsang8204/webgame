'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import RoomPanel from '@/components/RoomPanel';
import type { GameRoom, RoomStatus, RoomWinner } from '@/lib/rooms';
import {
  applyCheckerMove,
  createInitialCheckersBoard,
  findBestCheckerMove,
  getCheckerLegalMoves,
  type CheckerBoard,
  type CheckerColor,
  type CheckerMove,
} from '@/lib/checkers';

export type CheckersMode = '1p' | '2p' | 'online';

interface CheckersGameProps {
  currentUserId: string;
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function CheckersGame({
  currentUserId,
  currentScore,
  onScoreChange,
  onGameFinished,
}: CheckersGameProps) {
  const [mode, setMode] = useState<CheckersMode>('1p');
  const [board, setBoard] = useState<CheckerBoard>(() =>
    createInitialCheckersBoard()
  );
  const [turn, setTurn] = useState<CheckerColor>('r');
  const [mustContinue, setMustContinue] = useState<{
    r: number;
    c: number;
  } | null>(null);
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(
    null
  );
  const [isGameOver, setIsGameOver] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Lượt của bạn (Quân Đỏ)');

  const [room, setRoom] = useState<GameRoom | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const botTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
    };
  }, []);

  const myRole: 'host' | 'guest' | null =
    mode === 'online' && room
      ? room.hostId === currentUserId
        ? 'host'
        : 'guest'
      : null;

  const myColor: CheckerColor | null =
    myRole && room
      ? (myRole === 'host' && room.hostColor === 'primary') ||
        (myRole === 'guest' && room.hostColor === 'secondary')
        ? 'r'
        : 'b'
      : null;

  const isFlipped = mode === 'online' && myColor === 'b';

  const applyRoomSnapshot = useCallback(
    (nextRoom: GameRoom) => {
      setRoom(nextRoom);
      try {
        const parsed = JSON.parse(nextRoom.state) as {
          board: CheckerBoard;
          turn: CheckerColor;
          mustContinue: { r: number; c: number } | null;
        };
        setBoard(parsed.board);
        setTurn(parsed.turn);
        setMustContinue(parsed.mustContinue ?? null);
        setSelected(parsed.mustContinue ?? null);

        const role = nextRoom.hostId === currentUserId ? 'host' : 'guest';
        if (nextRoom.status === 'waiting') {
          setIsGameOver(false);
          setStatusMessage(
            `Mã phòng ${nextRoom.code} — Đang chờ đối thủ vào...`
          );
          return;
        }
        if (nextRoom.status === 'finished') {
          setIsGameOver(true);
          setStatusMessage(
            nextRoom.winner === role
              ? 'Bạn đã thắng (+30 điểm)'
              : 'Đối thủ đã thắng!'
          );
          return;
        }
        setIsGameOver(false);
        setStatusMessage(
          nextRoom.turn === role ? 'Lượt của bạn' : 'Đang chờ đối thủ đi...'
        );
      } catch {
        // Ignore
      }
    },
    [currentUserId]
  );

  useEffect(() => {
    if (mode !== 'online' || !room) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/rooms/${room.code}`);
        if (!res.ok) return;
        const data = (await res.json()) as { room?: GameRoom };
        if (data.room && data.room.updatedAt !== room.updatedAt) {
          applyRoomSnapshot(data.room);
        }
      } catch {
        // Ignore
      }
    }, 1500);
    return () => clearInterval(interval);
  }, [applyRoomSnapshot, mode, room]);

  // Bot turn in 1p
  useEffect(() => {
    if (mode !== '1p' || isGameOver || turn !== 'b') return;

    botTimerRef.current = setTimeout(() => {
      const move = findBestCheckerMove(board, 'b', mustContinue);
      if (!move) {
        setIsGameOver(true);
        const nextScore = currentScore + 30;
        setStatusMessage('Bạn đã thắng (+30 điểm)');
        onScoreChange(nextScore);
        onGameFinished(nextScore);
        return;
      }

      const { nextBoard, canContinueJump } = applyCheckerMove(board, move);
      setBoard(nextBoard);

      if (canContinueJump) {
        setMustContinue({ r: move.toR, c: move.toC });
        return;
      }

      setMustContinue(null);
      const nextLegal = getCheckerLegalMoves(nextBoard, 'r', null);
      if (nextLegal.length === 0) {
        setIsGameOver(true);
        setStatusMessage('Máy đã thắng!');
        onGameFinished(currentScore);
        return;
      }

      setTurn('r');
      setStatusMessage('Lượt của bạn (Quân Đỏ)');
    }, 550);

    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
    };
  }, [
    board,
    currentScore,
    isGameOver,
    mode,
    mustContinue,
    onGameFinished,
    onScoreChange,
    turn,
  ]);

  const legalMoves = getCheckerLegalMoves(board, turn, mustContinue);
  const selectedMoves = selected
    ? legalMoves.filter(
        (m) => m.fromR === selected.r && m.fromC === selected.c
      )
    : [];

  const handleSquareClick = async (r: number, c: number) => {
    if (isGameOver || isSyncing) return;
    if (mode === '1p' && turn !== 'r') return;
    if (mode === 'online') {
      if (!room || room.status !== 'playing') return;
      if (room.turn !== myRole || turn !== myColor) return;
    }

    const chosenMove = selectedMoves.find((m) => m.toR === r && m.toC === c);
    if (chosenMove) {
      const { nextBoard, canContinueJump } = applyCheckerMove(
        board,
        chosenMove
      );

      if (canContinueJump) {
        const cont = { r: chosenMove.toR, c: chosenMove.toC };
        setBoard(nextBoard);
        setMustContinue(cont);
        setSelected(cont);
        setStatusMessage('Ăn liên tiếp! Hãy chọn ô nhảy tiếp theo.');
        return;
      }

      const nextTurn: CheckerColor = turn === 'r' ? 'b' : 'r';
      const oppLegal = getCheckerLegalMoves(nextBoard, nextTurn, null);
      const won = oppLegal.length === 0;

      setBoard(nextBoard);
      setMustContinue(null);
      setSelected(null);
      setTurn(nextTurn);

      if (mode === 'online' && room && myRole) {
        const nextStatus: RoomStatus = won ? 'finished' : 'playing';
        const winner: RoomWinner = won ? myRole : null;
        if (won) {
          const nextScore = currentScore + 30;
          onScoreChange(nextScore);
          onGameFinished(nextScore);
        }

        setIsSyncing(true);
        try {
          const res = await fetch(`/api/rooms/${room.code}/move`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              state: JSON.stringify({
                board: nextBoard,
                turn: nextTurn,
                mustContinue: null,
              }),
              status: nextStatus,
              winner,
            }),
          });
          const data = (await res.json()) as { room?: GameRoom };
          if (res.ok && data.room) applyRoomSnapshot(data.room);
        } finally {
          setIsSyncing(false);
        }
        return;
      }

      if (won) {
        setIsGameOver(true);
        if (mode === '1p') {
          const nextScore = currentScore + 30;
          setStatusMessage('Bạn đã thắng (+30 điểm)');
          onScoreChange(nextScore);
          onGameFinished(nextScore);
        } else {
          setStatusMessage(
            turn === 'r' ? 'Quân Đỏ đã thắng!' : 'Quân Đen đã thắng!'
          );
        }
        return;
      }

      setStatusMessage(
        mode === '1p'
          ? 'Máy đang suy nghĩ...'
          : nextTurn === 'r'
            ? 'Lượt Quân Đỏ'
            : 'Lượt Quân Đen'
      );
      return;
    }

    if (mustContinue) return;

    const p = board[r][c];
    if (p && p.color === turn) {
      if (legalMoves.some((m) => m.fromR === r && m.fromC === c)) {
        setSelected({ r, c });
      }
    } else {
      setSelected(null);
    }
  };

  const resetGame = async (
    nextMode: CheckersMode = mode,
    forceLocal = false
  ) => {
    if (botTimerRef.current) clearTimeout(botTimerRef.current);
    setMode(nextMode);

    if (nextMode !== 'online') {
      setRoom(null);
    } else if (!forceLocal && room && nextMode === mode) {
      const res = await fetch(`/api/rooms/${room.code}/reset`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = (await res.json()) as { room?: GameRoom };
        if (data.room) applyRoomSnapshot(data.room);
      }
      return;
    }

    setBoard(createInitialCheckersBoard());
    setTurn('r');
    setMustContinue(null);
    setSelected(null);
    setIsGameOver(false);
    setStatusMessage(
      nextMode === '1p'
        ? 'Lượt của bạn (Quân Đỏ)'
        : nextMode === '2p'
          ? 'Lượt Quân Đỏ'
          : 'Tạo phòng mới hoặc nhập mã 4 số'
    );
  };

  return (
    <div className="flex w-full max-w-[800px] flex-col items-center gap-3">
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3">
        <div className="flex rounded-lg bg-slate-800 p-0.5">
          <button
            type="button"
            onClick={() => void resetGame('1p', true)}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              mode === '1p'
                ? 'bg-rose-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Chơi với máy
          </button>
          <button
            type="button"
            onClick={() => void resetGame('2p', true)}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              mode === '2p'
                ? 'bg-rose-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            2 người 1 máy
          </button>
          <button
            type="button"
            onClick={() => void resetGame('online', true)}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'online'
                ? 'bg-rose-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Tạo / Vào phòng
          </button>
        </div>

        <button
          type="button"
          onClick={() => void resetGame()}
          className="cursor-pointer rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
        >
          Ván mới
        </button>
      </div>

      {mode === 'online' && (
        <RoomPanel
          gameType="checkers"
          currentUserId={currentUserId}
          room={room}
          onRoomChange={(nextRoom) => {
            if (!nextRoom) {
              setRoom(null);
              void resetGame('online', true);
            } else {
              applyRoomSnapshot(nextRoom);
            }
          }}
        />
      )}

      <div className="w-full rounded-xl border border-slate-800 bg-slate-900/75 px-4 py-2 text-center text-sm font-medium text-slate-200">
        {isGameOver ? 'Trận đấu đã kết thúc' : statusMessage}
      </div>

      {/* 8x8 Board */}
      <div className="relative w-full max-w-[500px] aspect-square overflow-hidden rounded-xl border-2 border-slate-700 shadow-2xl select-none touch-none">
        <div className="grid h-full w-full grid-cols-8 grid-rows-8">
          {Array.from({ length: 8 }, (_, dr) =>
            Array.from({ length: 8 }, (_, dc) => {
              const r = isFlipped ? 7 - dr : dr;
              const c = isFlipped ? 7 - dc : dc;
              const isDark = (r + c) % 2 === 1;
              const p = board[r][c];
              const isSel = selected?.r === r && selected?.c === c;
              const isTarget = selectedMoves.some(
                (m) => m.toR === r && m.toC === c
              );

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => void handleSquareClick(r, c)}
                  className={`relative flex items-center justify-center transition ${
                    isDark ? 'bg-[#7b5334]' : 'bg-[#f0dec0]'
                  } ${
                    isSel ? 'ring-3 ring-inset ring-sky-400' : ''
                  } cursor-pointer`}
                >
                  {p && (
                    <span
                      className={`flex h-[76%] w-[76%] items-center justify-center rounded-full border-2 text-sm sm:text-base font-bold shadow-md ${
                        p.color === 'r'
                          ? 'border-red-900 bg-red-600 text-amber-200'
                          : 'border-slate-950 bg-slate-800 text-amber-300'
                      }`}
                    >
                      {p.king ? '♛' : ''}
                    </span>
                  )}

                  {isTarget && (
                    <span className="absolute h-4 w-4 rounded-full bg-emerald-400/90 ring-2 ring-white pointer-events-none" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {isGameOver && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-xs rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 text-center shadow-2xl">
              <p className="text-xl font-bold text-amber-300">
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
