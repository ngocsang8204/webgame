'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import RoomPanel from '@/components/RoomPanel';
import type { GameRoom, RoomStatus, RoomWinner } from '@/lib/rooms';

export type CaroMode = '1p' | '2p' | 'online';
type CaroCell = 'X' | 'O' | null;

const SIZE = 15;

function createEmptyCaro(): CaroCell[][] {
  return Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => null)
  );
}

function checkCaroWin(
  board: CaroCell[][],
  r: number,
  c: number,
  player: 'X' | 'O'
): boolean {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  for (const [dr, dc] of dirs) {
    let count = 1;
    for (const sign of [1, -1]) {
      let nr = r + dr * sign;
      let nc = c + dc * sign;
      while (
        nr >= 0 &&
        nr < SIZE &&
        nc >= 0 &&
        nc < SIZE &&
        board[nr][nc] === player
      ) {
        count++;
        nr += dr * sign;
        nc += dc * sign;
      }
    }
    if (count >= 5) return true;
  }
  return false;
}

function isBoardFull(board: CaroCell[][]): boolean {
  return board.every((row) => row.every((cell) => cell !== null));
}

function findBestCaroMove(board: CaroCell[][]): { r: number; c: number } | null {
  const candidates: { r: number; c: number; score: number }[] = [];

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (board[r][c] !== null) continue;

      // Only evaluate squares within 2 cells of existing pieces (or center)
      let near = r === 7 && c === 7;
      if (!near) {
        for (let dr = -2; dr <= 2 && !near; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (
              nr >= 0 &&
              nr < SIZE &&
              nc >= 0 &&
              nc < SIZE &&
              board[nr][nc] !== null
            ) {
              near = true;
              break;
            }
          }
        }
      }
      if (!near) continue;

      // Immediate win for O
      board[r][c] = 'O';
      if (checkCaroWin(board, r, c, 'O')) {
        board[r][c] = null;
        return { r, c };
      }
      board[r][c] = null;

      // Immediate block for X
      board[r][c] = 'X';
      if (checkCaroWin(board, r, c, 'X')) {
        board[r][c] = null;
        return { r, c };
      }
      board[r][c] = null;

      // Heuristic score
      let score = 0;
      const dirs = [
        [0, 1],
        [1, 0],
        [1, 1],
        [1, -1],
      ];
      for (const [dr, dc] of dirs) {
        let oCount = 0;
        let xCount = 0;
        for (const sign of [1, -1]) {
          for (let step = 1; step <= 4; step++) {
            const nr = r + dr * sign * step;
            const nc = c + dc * sign * step;
            if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE) break;
            if (board[nr][nc] === 'O') oCount++;
            else if (board[nr][nc] === 'X') xCount++;
            else break;
          }
        }
        score += oCount * oCount * 12 + xCount * xCount * 10;
      }
      score += 7 - (Math.abs(r - 7) + Math.abs(c - 7)) * 0.1;
      candidates.push({ r, c, score });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  return { r: candidates[0].r, c: candidates[0].c };
}

interface CaroGameProps {
  currentUserId: string;
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function CaroGame({
  currentUserId,
  currentScore,
  onScoreChange,
  onGameFinished,
}: CaroGameProps) {
  const [mode, setMode] = useState<CaroMode>('1p');
  const [board, setBoard] = useState<CaroCell[][]>(() => createEmptyCaro());
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [lastMove, setLastMove] = useState<{ r: number; c: number } | null>(
    null
  );
  const [isGameOver, setIsGameOver] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Lượt của bạn (X)');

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

  const mySymbol: 'X' | 'O' | null =
    myRole && room
      ? (myRole === 'host' && room.hostColor === 'primary') ||
        (myRole === 'guest' && room.hostColor === 'secondary')
        ? 'X'
        : 'O'
      : null;

  const applyRoomSnapshot = useCallback(
    (nextRoom: GameRoom) => {
      setRoom(nextRoom);
      try {
        const parsed = JSON.parse(nextRoom.state) as {
          board: CaroCell[][];
          turn: 'X' | 'O';
          lastMove: { r: number; c: number } | null;
        };
        setBoard(parsed.board);
        setTurn(parsed.turn);
        setLastMove(parsed.lastMove);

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
          if (nextRoom.winner === 'draw') setStatusMessage('Hòa cờ!');
          else if (nextRoom.winner === role)
            setStatusMessage('Bạn đã thắng (+30 điểm)');
          else setStatusMessage('Đối thủ đã thắng!');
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

  // Bot turn in 1p mode
  useEffect(() => {
    if (mode !== '1p' || isGameOver || turn !== 'O') return;

    botTimerRef.current = setTimeout(() => {
      const nextBoard = board.map((row) => [...row]);
      const move = findBestCaroMove(nextBoard);
      if (!move) {
        setIsGameOver(true);
        setStatusMessage('Hòa cờ!');
        return;
      }
      nextBoard[move.r][move.c] = 'O';
      setBoard(nextBoard);
      setLastMove(move);

      if (checkCaroWin(nextBoard, move.r, move.c, 'O')) {
        setIsGameOver(true);
        setStatusMessage('Máy đã thắng!');
        onGameFinished(currentScore);
        return;
      }
      if (isBoardFull(nextBoard)) {
        setIsGameOver(true);
        setStatusMessage('Hòa cờ!');
        return;
      }
      setTurn('X');
      setStatusMessage('Lượt của bạn (X)');
    }, 450);

    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
    };
  }, [board, currentScore, isGameOver, mode, onGameFinished, turn]);

  const handleCellClick = async (r: number, c: number) => {
    if (isGameOver || isSyncing) return;
    if (board[r][c] !== null) return;
    if (mode === '1p' && turn !== 'X') return;
    if (mode === 'online') {
      if (!room || room.status !== 'playing') return;
      if (room.turn !== myRole || turn !== mySymbol) return;
    }

    const nextBoard = board.map((row) => [...row]);
    nextBoard[r][c] = turn;
    const nextMove = { r, c };
    const won = checkCaroWin(nextBoard, r, c, turn);
    const full = !won && isBoardFull(nextBoard);
    const nextTurn: 'X' | 'O' = turn === 'X' ? 'O' : 'X';

    setBoard(nextBoard);
    setLastMove(nextMove);
    setTurn(nextTurn);

    if (mode === 'online' && room && myRole) {
      let nextStatus: RoomStatus = 'playing';
      let winner: RoomWinner = null;
      if (won) {
        nextStatus = 'finished';
        winner = myRole;
        const nextScore = currentScore + 30;
        onScoreChange(nextScore);
        onGameFinished(nextScore);
      } else if (full) {
        nextStatus = 'finished';
        winner = 'draw';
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
              lastMove: nextMove,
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
        setStatusMessage(`Quân ${turn} đã thắng!`);
      }
      return;
    }

    if (full) {
      setIsGameOver(true);
      setStatusMessage('Hòa cờ!');
      return;
    }

    setStatusMessage(
      mode === '1p' ? 'Máy đang suy nghĩ...' : `Lượt Quân ${nextTurn}`
    );
  };

  const resetGame = async (nextMode: CaroMode = mode, forceLocal = false) => {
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

    setBoard(createEmptyCaro());
    setTurn('X');
    setLastMove(null);
    setIsGameOver(false);
    setStatusMessage(
      nextMode === '1p'
        ? 'Lượt của bạn (X)'
        : nextMode === '2p'
          ? 'Lượt Quân X'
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
                ? 'bg-sky-500 text-slate-950 shadow'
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
                ? 'bg-sky-500 text-slate-950 shadow'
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
                ? 'bg-sky-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Tạo / Vào phòng
          </button>
        </div>

        <button
          type="button"
          onClick={() => void resetGame()}
          className="cursor-pointer rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          Ván mới
        </button>
      </div>

      {mode === 'online' && (
        <RoomPanel
          gameType="caro"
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

      {/* 15x15 Board */}
      <div className="relative w-full max-w-[540px] aspect-square overflow-hidden rounded-xl border-2 border-slate-700 bg-slate-900 p-1.5 shadow-2xl">
        <div className="grid h-full w-full grid-cols-15 grid-rows-15 gap-px bg-slate-700">
          {board.map((row, r) =>
            row.map((cell, c) => {
              const isLast = lastMove?.r === r && lastMove?.c === c;
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => void handleCellClick(r, c)}
                  className={`flex cursor-pointer items-center justify-center text-xs sm:text-base font-extrabold transition ${
                    isLast
                      ? 'bg-amber-500/25'
                      : 'bg-slate-900 hover:bg-slate-800'
                  } ${cell === 'X' ? 'text-sky-400' : 'text-rose-400'}`}
                >
                  {cell ?? ''}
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
