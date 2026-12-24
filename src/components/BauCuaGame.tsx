'use client';

import { useCallback, useEffect, useState } from 'react';
import RoomPanel from '@/components/RoomPanel';
import type { GameRoom, RoomStatus, RoomWinner } from '@/lib/rooms';

export type BauCuaMode = '1p' | '2p' | 'online';
export type MascotId = 'nai' | 'bau' | 'ga' | 'ca' | 'cua' | 'tom';

interface MascotInfo {
  id: MascotId;
  name: string;
  icon: string;
  color: string;
}

const MASCOTS: MascotInfo[] = [
  { id: 'nai', name: 'Nai', icon: '🦌', color: 'border-amber-500/40 bg-amber-500/15' },
  { id: 'bau', name: 'Bầu', icon: '🍐', color: 'border-emerald-500/40 bg-emerald-500/15' },
  { id: 'ga', name: 'Gà', icon: '🐓', color: 'border-orange-500/40 bg-orange-500/15' },
  { id: 'ca', name: 'Cá', icon: '🐟', color: 'border-sky-500/40 bg-sky-500/15' },
  { id: 'cua', name: 'Cua', icon: '🦀', color: 'border-rose-500/40 bg-rose-500/15' },
  { id: 'tom', name: 'Tôm', icon: '🦐', color: 'border-pink-500/40 bg-pink-500/15' },
];

interface OnlineBauCuaState {
  round: number;
  hostPicks: MascotId[];
  guestPicks: MascotId[];
  dice: MascotId[] | null;
  hostPoints: number;
  guestPoints: number;
  lastSummary: string;
}

function rollThreeDice(): MascotId[] {
  return Array.from({ length: 3 }, () => {
    const idx = Math.floor(Math.random() * MASCOTS.length);
    return MASCOTS[idx].id;
  });
}

function countHits(picks: MascotId[], dice: MascotId[]): number {
  let hits = 0;
  for (const d of dice) {
    if (picks.includes(d)) hits++;
  }
  return hits;
}

interface BauCuaGameProps {
  currentUserId: string;
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function BauCuaGame({
  currentUserId,
  currentScore,
  onScoreChange,
  onGameFinished,
}: BauCuaGameProps) {
  const [mode, setMode] = useState<BauCuaMode>('1p');
  const [p1Picks, setP1Picks] = useState<MascotId[]>([]);
  const [p2Picks, setP2Picks] = useState<MascotId[]>([]);
  const [turn2p, setTurn2p] = useState<'p1' | 'p2'>('p1');
  const [dice, setDice] = useState<MascotId[]>(['bau', 'cua', 'tom']);
  const [isShaking, setIsShaking] = useState(false);
  const [p1FunScore, setP1FunScore] = useState(0);
  const [p2FunScore, setP2FunScore] = useState(0);
  const [statusText, setStatusText] = useState(
    'Chọn tối đa 3 linh vật dự đoán rồi bấm Lắc (giải trí không cá cược)'
  );

  const [room, setRoom] = useState<GameRoom | null>(null);
  const [onlineState, setOnlineState] = useState<OnlineBauCuaState | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const myRole: 'host' | 'guest' | null =
    mode === 'online' && room
      ? room.hostId === currentUserId
        ? 'host'
        : 'guest'
      : null;

  const applyRoomSnapshot = useCallback(
    (nextRoom: GameRoom) => {
      setRoom(nextRoom);
      try {
        const parsed = JSON.parse(nextRoom.state) as OnlineBauCuaState;
        setOnlineState(parsed);
        setP1Picks(parsed.hostPicks);
        setP2Picks(parsed.guestPicks);
        if (parsed.dice) setDice(parsed.dice);
        setP1FunScore(parsed.hostPoints);
        setP2FunScore(parsed.guestPoints);

        if (nextRoom.status === 'waiting') {
          setStatusText(`Mã phòng ${nextRoom.code} — Đang chờ đối thủ vào...`);
          return;
        }

        const role = nextRoom.hostId === currentUserId ? 'host' : 'guest';
        if (parsed.lastSummary && nextRoom.turn === 'host') {
          setStatusText(
            `${parsed.lastSummary} • ${
              nextRoom.turn === role ? 'Lượt bạn chọn linh vật!' : 'Chờ đối thủ...'
            }`
          );
        } else {
          setStatusText(
            nextRoom.turn === role
              ? 'Lượt bạn: Chọn tối đa 3 linh vật rồi bấm Xác nhận / Lắc!'
              : 'Đang chờ đối thủ chọn linh vật...'
          );
        }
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

  const switchMode = (nextMode: BauCuaMode) => {
    setMode(nextMode);
    setP1Picks([]);
    setP2Picks([]);
    setTurn2p('p1');
    setP1FunScore(0);
    setP2FunScore(0);
    if (nextMode !== 'online') {
      setRoom(null);
      setOnlineState(null);
      setStatusText(
        nextMode === '1p'
          ? 'Chọn tối đa 3 linh vật dự đoán rồi bấm Lắc!'
          : 'Người chơi 1: Chọn tối đa 3 linh vật!'
      );
    } else {
      setStatusText('Tạo phòng mới hoặc nhập mã 4 số để chơi cùng bạn bè');
    }
  };

  const toggleMascot = (id: MascotId) => {
    if (isShaking || isSyncing) return;

    if (mode === 'online') {
      if (!room || room.status !== 'playing' || room.turn !== myRole) return;
      if (myRole === 'host') {
        setP1Picks((prev) =>
          prev.includes(id)
            ? prev.filter((x) => x !== id)
            : prev.length < 3
              ? [...prev, id]
              : prev
        );
      } else {
        setP2Picks((prev) =>
          prev.includes(id)
            ? prev.filter((x) => x !== id)
            : prev.length < 3
              ? [...prev, id]
              : prev
        );
      }
      return;
    }

    if (mode === '2p' && turn2p === 'p2') {
      setP2Picks((prev) =>
        prev.includes(id)
          ? prev.filter((x) => x !== id)
          : prev.length < 3
            ? [...prev, id]
            : prev
      );
      return;
    }

    setP1Picks((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 3
          ? [...prev, id]
          : prev
    );
  };

  const handleAction = async () => {
    if (isShaking || isSyncing) return;

    if (mode === 'online') {
      if (!room || room.status !== 'playing' || !onlineState || !myRole) return;
      if (room.turn !== myRole) return;

      const mySelection = myRole === 'host' ? p1Picks : p2Picks;
      if (mySelection.length === 0) return;

      const nextState: OnlineBauCuaState = { ...onlineState };
      if (myRole === 'host') {
        nextState.hostPicks = p1Picks;
        nextState.dice = null;
        nextState.lastSummary = '';
      } else {
        nextState.guestPicks = p2Picks;
        const rolled = rollThreeDice();
        nextState.dice = rolled;
        const hHits = countHits(nextState.hostPicks, rolled);
        const gHits = countHits(nextState.guestPicks, rolled);
        nextState.hostPoints += hHits;
        nextState.guestPoints += gHits;
        nextState.round += 1;
        nextState.lastSummary = `Kết quả: ${room.hostUsername} +${hHits}đ, ${room.guestUsername} +${gHits}đ`;
        if (gHits > 0) {
          const nextScore = currentScore + gHits * 10;
          onScoreChange(nextScore);
          onGameFinished(nextScore);
        }
      }

      const nextStatus: RoomStatus = 'playing';
      const winner: RoomWinner = null;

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

    if (mode === '2p' && turn2p === 'p1') {
      if (p1Picks.length === 0) return;
      setTurn2p('p2');
      setStatusText('Người chơi 2: Chọn tối đa 3 linh vật rồi bấm Lắc!');
      return;
    }

    const activeP1 = p1Picks;
    let activeP2 = p2Picks;
    if (mode === '1p') {
      if (activeP1.length === 0) return;
      const shuffled = [...MASCOTS].sort(() => Math.random() - 0.5);
      activeP2 = shuffled.slice(0, 2).map((m) => m.id);
      setP2Picks(activeP2);
    } else if (activeP2.length === 0) {
      return;
    }

    setIsShaking(true);
    setStatusText('Đang lắc Bầu Cua...');

    setTimeout(() => {
      const rolled = rollThreeDice();
      setDice(rolled);
      setIsShaking(false);

      const h1 = countHits(activeP1, rolled);
      const h2 = countHits(activeP2, rolled);
      setP1FunScore((s) => s + h1);
      setP2FunScore((s) => s + h2);

      if (mode === '1p') {
        if (h1 > 0) {
          const nextScore = currentScore + h1 * 10;
          onScoreChange(nextScore);
          onGameFinished(nextScore);
        }
        setStatusText(
          `Bạn trúng ${h1} mặt • Máy trúng ${h2} mặt! Chọn lại hoặc lắc tiếp.`
        );
      } else {
        setTurn2p('p1');
        setStatusText(
          `Người 1 trúng ${h1} mặt • Người 2 trúng ${h2} mặt! Lượt mới: Người 1 chọn.`
        );
      }
    }, 800);
  };

  const activeSelection =
    mode === 'online'
      ? myRole === 'guest'
        ? p2Picks
        : p1Picks
      : mode === '2p' && turn2p === 'p2'
        ? p2Picks
        : p1Picks;

  return (
    <div className="flex w-full max-w-[800px] flex-col items-center gap-3">
      {/* Mode Bar */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3">
        <div className="flex rounded-lg bg-slate-800 p-0.5">
          <button
            type="button"
            onClick={() => switchMode('1p')}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              mode === '1p'
                ? 'bg-red-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Chơi với máy
          </button>
          <button
            type="button"
            onClick={() => switchMode('2p')}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              mode === '2p'
                ? 'bg-red-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            2 người 1 máy
          </button>
          <button
            type="button"
            onClick={() => switchMode('online')}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'online'
                ? 'bg-red-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Tạo / Vào phòng
          </button>
        </div>

        <div className="text-xs font-semibold text-amber-300">
          {mode === '1p'
            ? `Bạn: ${p1FunScore}đ • Máy: ${p2FunScore}đ`
            : `Phe 1: ${p1FunScore}đ • Phe 2: ${p2FunScore}đ`}
        </div>
      </div>

      {mode === 'online' && (
        <RoomPanel
          gameType="baucua"
          currentUserId={currentUserId}
          room={room}
          onRoomChange={(nextRoom) => {
            if (!nextRoom) {
              setRoom(null);
              switchMode('online');
            } else {
              applyRoomSnapshot(nextRoom);
            }
          }}
        />
      )}

      {/* Status */}
      <div className="w-full rounded-xl border border-slate-800 bg-slate-900/75 px-4 py-2.5 text-center text-sm font-medium text-slate-100">
        {statusText}
      </div>

      {/* 3 Dice Bowl */}
      <div className="flex w-full items-center justify-center gap-4 rounded-2xl border border-amber-500/30 bg-gradient-to-b from-red-950/40 to-slate-900 p-6 shadow-xl">
        {dice.map((id, idx) => {
          const info = MASCOTS.find((m) => m.id === id)!;
          return (
            <div
              key={`${id}-${idx}`}
              className={`flex h-20 w-20 flex-col items-center justify-center rounded-2xl border-2 border-amber-400/50 bg-slate-950 shadow-lg ${
                isShaking ? 'animate-bounce' : ''
              }`}
            >
              <span className="text-3xl">{info.icon}</span>
              <span className="mt-1 text-[11px] font-bold text-amber-200">
                {info.name}
              </span>
            </div>
          );
        })}
      </div>

      {/* 6 Mascots Grid */}
      <div className="grid w-full grid-cols-3 gap-3 sm:grid-cols-6">
        {MASCOTS.map((m) => {
          const isPicked = activeSelection.includes(m.id);
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => toggleMascot(m.id)}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border p-4 transition ${
                isPicked
                  ? 'border-amber-400 bg-amber-500/25 ring-2 ring-amber-400 scale-[1.03]'
                  : `${m.color} hover:brightness-110`
              }`}
            >
              <span className="text-3xl">{m.icon}</span>
              <span className="mt-1.5 text-xs font-bold text-white">
                {m.name}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        disabled={
          isShaking ||
          isSyncing ||
          activeSelection.length === 0 ||
          (mode === 'online' &&
            (!room || room.status !== 'playing' || room.turn !== myRole))
        }
        onClick={() => void handleAction()}
        className="w-full max-w-xs cursor-pointer rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {mode === '2p' && turn2p === 'p1'
          ? 'Xong lượt Người 1 →'
          : mode === 'online' && myRole === 'host'
            ? 'Xác nhận lựa chọn'
            : '🎲 Lắc Bầu Cua'}
      </button>
    </div>
  );
}
