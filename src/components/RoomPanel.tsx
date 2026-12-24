'use client';

import { useState, type FormEvent } from 'react';
import type { GameRoom, RoomGameType } from '@/lib/rooms';

interface RoomPanelProps {
  gameType: RoomGameType;
  currentUserId: string;
  room: GameRoom | null;
  onRoomChange: (room: GameRoom | null) => void;
}

export default function RoomPanel({
  gameType,
  currentUserId,
  room,
  onRoomChange,
}: RoomPanelProps) {
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCreateRoom = async () => {
    setError('');
    setIsBusy(true);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameType }),
      });
      const data = (await res.json()) as { room?: GameRoom; error?: string };
      if (!res.ok || !data.room) {
        setError(data.error || 'Không thể tạo phòng.');
        return;
      }
      onRoomChange(data.room);
    } catch {
      setError('Không thể kết nối tới máy chủ.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleJoinRoom = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setIsBusy(true);
    try {
      const res = await fetch('/api/rooms/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: joinCode.trim(), gameType }),
      });
      const data = (await res.json()) as { room?: GameRoom; error?: string };
      if (!res.ok || !data.room) {
        setError(data.error || 'Không thể vào phòng.');
        return;
      }
      setJoinCode('');
      onRoomChange(data.room);
    } catch {
      setError('Không thể kết nối tới máy chủ.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  if (!room) {
    return (
      <div className="w-full rounded-xl border border-slate-800 bg-slate-900/90 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={isBusy}
            onClick={handleCreateRoom}
            className="cursor-pointer rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {isBusy ? 'Đang xử lý...' : '+ Tạo phòng (4 số)'}
          </button>

          <form onSubmit={handleJoinRoom} className="flex items-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={joinCode}
              onChange={(e) =>
                setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 4))
              }
              placeholder="Nhập mã 4 số"
              className="w-32 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-center font-mono text-sm tracking-widest text-white placeholder-slate-500 outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              disabled={isBusy || joinCode.length !== 4}
              className="cursor-pointer rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Vào phòng
            </button>
          </form>
        </div>

        {error && (
          <p className="mt-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-300">
            {error}
          </p>
        )}
      </div>
    );
  }

  const isHost = room.hostId === currentUserId;
  const primaryLabel =
    gameType === 'xiangqi'
      ? 'Đỏ'
      : gameType === 'anmay'
        ? 'Phe K♥'
        : gameType === 'caro'
          ? 'X'
          : gameType === 'checkers'
            ? 'Đỏ'
            : gameType === 'shogi'
              ? 'Sente (Dưới)'
              : gameType === 'oanquan'
                ? 'Người 1'
                : gameType === 'baucua'
                  ? 'Chủ phòng'
                  : 'Trắng';
  const secondaryLabel =
    gameType === 'anmay'
      ? 'Phe A♠'
      : gameType === 'caro'
        ? 'O'
        : gameType === 'shogi'
          ? 'Gote (Trên)'
          : gameType === 'oanquan'
            ? 'Người 2'
            : gameType === 'baucua'
              ? 'Khách'
              : 'Đen';
  const hostSideLabel =
    room.hostColor === 'primary' ? primaryLabel : secondaryLabel;
  const guestSideLabel =
    room.hostColor === 'primary' ? secondaryLabel : primaryLabel;

  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-slate-900/90 px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-1.5">
          <span className="text-xs text-slate-400">Mã phòng:</span>
          <span className="font-mono text-base font-bold tracking-widest text-amber-400">
            {room.code}
          </span>
          <button
            type="button"
            onClick={handleCopyCode}
            className="cursor-pointer rounded bg-slate-700 px-2 py-0.5 text-[11px] text-slate-200 hover:bg-slate-600"
          >
            {copied ? 'Đã chép' : 'Chép'}
          </button>
        </div>

        <div className="text-xs text-slate-300">
          <span className={isHost ? 'font-bold text-sky-400' : ''}>
            {room.hostUsername} ({hostSideLabel})
          </span>
          <span className="mx-2 text-slate-500">vs</span>
          <span className={!isHost ? 'font-bold text-sky-400' : ''}>
            {room.guestUsername
              ? `${room.guestUsername} (${guestSideLabel})`
              : 'Đang chờ đối thủ...'}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onRoomChange(null)}
        className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-700"
      >
        Rời phòng
      </button>
    </div>
  );
}
