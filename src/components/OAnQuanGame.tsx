'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import RoomPanel from '@/components/RoomPanel';
import type { GameRoom, RoomStatus, RoomWinner } from '@/lib/rooms';
import {
  createInitialOAnQuan,
  findBestOAnQuanMove,
  isOAnQuanOver,
  playOAnQuanMove,
  type OAnQuanState,
} from '@/lib/oanquan';

export type OAnQuanMode = '1p' | '2p' | 'online';

interface OAnQuanGameProps {
  currentUserId: string;
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function OAnQuanGame({
  currentUserId,
  currentScore,
  onScoreChange,
  onGameFinished,
}: OAnQuanGameProps) {
  const [mode, setMode] = useState<OAnQuanMode>('1p');
  const [game, setGame] = useState<OAnQuanState>(() => createInitialOAnQuan());
  const [selectedCell, setSelectedCell] = useState<number | null>(null);
  const [isGameOver, setIsGameOver] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Lượt của bạn (Hàng dưới)');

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

  const mySide: 'p1' | 'p2' | null =
    myRole && room
      ? (myRole === 'host' && room.hostColor === 'primary') ||
        (myRole === 'guest' && room.hostColor === 'secondary')
        ? 'p1'
        : 'p2'
      : null;

  const isFlipped = mode === 'online' && mySide === 'p2';

  const applyRoomSnapshot = useCallback(
    (nextRoom: GameRoom) => {
      setRoom(nextRoom);
      try {
        const parsed = JSON.parse(nextRoom.state) as OAnQuanState;
        setGame(parsed);
        setSelectedCell(null);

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
          if (nextRoom.winner === 'draw') setStatusMessage('Hòa điểm!');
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

  // Bot turn in 1p
  useEffect(() => {
    if (mode !== '1p' || isGameOver || game.turn !== 'p2') return;

    botTimerRef.current = setTimeout(() => {
      const move = findBestOAnQuanMove(game);
      if (!move) return;
      const { nextState } = playOAnQuanMove(game, move.cellIdx, move.dir);
      setGame(nextState);

      if (isOAnQuanOver(nextState)) {
        setIsGameOver(true);
        if (nextState.p1Score > nextState.p2Score) {
          const nextScore = currentScore + 30;
          setStatusMessage(
            `Bạn thắng (${nextState.p1Score} vs ${nextState.p2Score}) (+30đ)`
          );
          onScoreChange(nextScore);
          onGameFinished(nextScore);
        } else if (nextState.p2Score > nextState.p1Score) {
          setStatusMessage(
            `Máy thắng (${nextState.p2Score} vs ${nextState.p1Score})`
          );
          onGameFinished(currentScore);
        } else {
          setStatusMessage(`Hòa (${nextState.p1Score} - ${nextState.p2Score})!`);
        }
        return;
      }

      setStatusMessage('Lượt của bạn (Hàng dưới)');
    }, 700);

    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
    };
  }, [currentScore, game, isGameOver, mode, onGameFinished, onScoreChange]);

  const executeMove = async (dir: 1 | -1) => {
    if (selectedCell === null || isGameOver || isSyncing) return;

    const { nextState } = playOAnQuanMove(game, selectedCell, dir);
    const over = isOAnQuanOver(nextState);

    setGame(nextState);
    setSelectedCell(null);

    if (mode === 'online' && room && myRole && mySide) {
      let nextStatus: RoomStatus = 'playing';
      let winner: RoomWinner = null;

      if (over) {
        nextStatus = 'finished';
        if (nextState.p1Score === nextState.p2Score) {
          winner = 'draw';
        } else {
          const winningSide =
            nextState.p1Score > nextState.p2Score ? 'p1' : 'p2';
          winner = winningSide === mySide ? myRole : myRole === 'host' ? 'guest' : 'host';
          if (winner === myRole) {
            const nextScore = currentScore + 30;
            onScoreChange(nextScore);
            onGameFinished(nextScore);
          }
        }
      }

      setIsSyncing(true);
      try {
        const res = await fetch(`/api/rooms/${room.code}/move`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            state: JSON.stringify(nextState),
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

    if (over) {
      setIsGameOver(true);
      if (nextState.p1Score > nextState.p2Score) {
        if (mode === '1p') {
          const nextScore = currentScore + 30;
          setStatusMessage(
            `Bạn thắng (${nextState.p1Score} vs ${nextState.p2Score}) (+30đ)`
          );
          onScoreChange(nextScore);
          onGameFinished(nextScore);
        } else {
          setStatusMessage(
            `Người 1 thắng (${nextState.p1Score} vs ${nextState.p2Score})`
          );
        }
      } else if (nextState.p2Score > nextState.p1Score) {
        setStatusMessage(
          `${mode === '1p' ? 'Máy' : 'Người 2'} thắng (${nextState.p2Score} vs ${nextState.p1Score})`
        );
      } else {
        setStatusMessage(`Hòa (${nextState.p1Score} - ${nextState.p2Score})!`);
      }
      return;
    }

    setStatusMessage(
      mode === '1p'
        ? 'Máy đang tính nước rải...'
        : nextState.turn === 'p1'
          ? 'Lượt Người chơi 1 (Hàng dưới)'
          : 'Lượt Người chơi 2 (Hàng trên)'
    );
  };

  const canSelectCell = (idx: number): boolean => {
    if (isGameOver || isSyncing) return false;
    if (game.cells[idx] <= 0) return false;
    if (mode === '1p') return game.turn === 'p1' && idx >= 0 && idx <= 4;
    if (mode === '2p') {
      return game.turn === 'p1' ? idx >= 0 && idx <= 4 : idx >= 6 && idx <= 10;
    }
    if (!room || room.status !== 'playing' || room.turn !== myRole) return false;
    return mySide === 'p1' ? idx >= 0 && idx <= 4 : idx >= 6 && idx <= 10;
  };

  const resetGame = async (
    nextMode: OAnQuanMode = mode,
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

    setGame(createInitialOAnQuan());
    setSelectedCell(null);
    setIsGameOver(false);
    setStatusMessage(
      nextMode === '1p'
        ? 'Lượt của bạn (Hàng dưới)'
        : nextMode === '2p'
          ? 'Lượt Người chơi 1 (Hàng dưới)'
          : 'Tạo phòng mới hoặc nhập mã 4 số'
    );
  };

  // Visual rows respecting board flip for Guest in online mode
  const topIndices = isFlipped ? [4, 3, 2, 1, 0] : [10, 9, 8, 7, 6];
  const bottomIndices = isFlipped ? [6, 7, 8, 9, 10] : [0, 1, 2, 3, 4];
  const leftQuanIdx = isFlipped ? 5 : 11;
  const rightQuanIdx = isFlipped ? 11 : 5;
  const leftHasQuan = leftQuanIdx === 5 ? game.quan5 : game.quan11;
  const rightHasQuan = rightQuanIdx === 5 ? game.quan5 : game.quan11;

  return (
    <div className="flex w-full max-w-[800px] flex-col items-center gap-3">
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3">
        <div className="flex rounded-lg bg-slate-800 p-0.5">
          <button
            type="button"
            onClick={() => void resetGame('1p', true)}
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
            onClick={() => void resetGame('2p', true)}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              mode === '2p'
                ? 'bg-lime-500 text-slate-950 shadow'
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
                ? 'bg-lime-500 text-slate-950 shadow'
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
          gameType="oanquan"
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

      <div className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900/75 px-4 py-2 text-sm">
        <span className="font-semibold text-sky-400">
          {isFlipped
            ? `Bạn (P2): ${game.p2Score}`
            : `Phe 1: ${game.p1Score}`}
        </span>
        <span className="font-medium text-slate-200">
          {isGameOver ? 'Trận đấu đã kết thúc' : statusMessage}
        </span>
        <span className="font-semibold text-rose-400">
          {isFlipped
            ? `Đối thủ (P1): ${game.p1Score}`
            : `${mode === '1p' ? 'Máy' : 'Phe 2'}: ${game.p2Score}`}
        </span>
      </div>

      {/* Ô Ăn Quan Board */}
      <div className="relative w-full rounded-2xl border-4 border-amber-900/80 bg-[#e6c18a] p-4 shadow-2xl select-none">
        <div className="grid grid-cols-7 gap-2">
          {/* Left Quan */}
          <div className="row-span-2 flex flex-col items-center justify-center rounded-l-full border-2 border-amber-900 bg-[#d5a86b] p-2 text-center shadow-inner">
            <span className="text-xs font-bold text-amber-950">Quan</span>
            <span className="mt-1 font-mono text-xl font-extrabold text-amber-950">
              {game.cells[leftQuanIdx] + (leftHasQuan ? 10 : 0)}
            </span>
            {leftHasQuan && (
              <span className="mt-1 rounded-full bg-amber-900 px-2 py-0.5 text-[10px] text-amber-100">
                +Quan
              </span>
            )}
          </div>

          {/* Top 5 Cells */}
          {topIndices.map((idx) => {
            const selectable = canSelectCell(idx);
            const isSel = selectedCell === idx;
            return (
              <button
                key={idx}
                type="button"
                disabled={!selectable}
                onClick={() => setSelectedCell(idx)}
                className={`flex h-20 flex-col items-center justify-center rounded-xl border-2 border-amber-900/70 bg-[#f3d7a8] font-mono text-xl font-bold text-amber-950 transition ${
                  isSel
                    ? 'ring-3 ring-sky-500 bg-sky-200'
                    : selectable
                      ? 'cursor-pointer hover:bg-amber-200'
                      : 'opacity-85 cursor-default'
                }`}
              >
                {game.cells[idx]}
              </button>
            );
          })}

          {/* Right Quan */}
          <div className="row-span-2 flex flex-col items-center justify-center rounded-r-full border-2 border-amber-900 bg-[#d5a86b] p-2 text-center shadow-inner">
            <span className="text-xs font-bold text-amber-950">Quan</span>
            <span className="mt-1 font-mono text-xl font-extrabold text-amber-950">
              {game.cells[rightQuanIdx] + (rightHasQuan ? 10 : 0)}
            </span>
            {rightHasQuan && (
              <span className="mt-1 rounded-full bg-amber-900 px-2 py-0.5 text-[10px] text-amber-100">
                +Quan
              </span>
            )}
          </div>

          {/* Bottom 5 Cells */}
          {bottomIndices.map((idx) => {
            const selectable = canSelectCell(idx);
            const isSel = selectedCell === idx;
            return (
              <button
                key={idx}
                type="button"
                disabled={!selectable}
                onClick={() => setSelectedCell(idx)}
                className={`flex h-20 flex-col items-center justify-center rounded-xl border-2 border-amber-900/70 bg-[#f3d7a8] font-mono text-xl font-bold text-amber-950 transition ${
                  isSel
                    ? 'ring-3 ring-sky-500 bg-sky-200'
                    : selectable
                      ? 'cursor-pointer hover:bg-amber-200'
                      : 'opacity-85 cursor-default'
                }`}
              >
                {game.cells[idx]}
              </button>
            );
          })}
        </div>

        {/* Direction picker when a cell is selected */}
        {selectedCell !== null && !isGameOver && (
          <div className="mt-3 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void executeMove(isFlipped ? 1 : -1)}
              className="cursor-pointer rounded-xl bg-slate-900 px-5 py-2 text-sm font-bold text-white shadow hover:bg-slate-800"
            >
              ⬅️ Rải sang Trái
            </button>
            <button
              type="button"
              onClick={() => void executeMove(isFlipped ? -1 : 1)}
              className="cursor-pointer rounded-xl bg-slate-900 px-5 py-2 text-sm font-bold text-white shadow hover:bg-slate-800"
            >
              Rải sang Phải ➡️
            </button>
          </div>
        )}

        {isGameOver && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-slate-950/75 p-4 backdrop-blur-xs">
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
