'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import RoomPanel from '@/components/RoomPanel';
import type { GameRoom, RoomStatus, RoomWinner } from '@/lib/rooms';
import {
  applyShogiMove,
  createEmptyHands,
  createInitialShogiBoard,
  findBestShogiMove,
  getShogiLegalMoves,
  isShogiKingInCheck,
  SHOGI_KANJI,
  type ShogiBaseType,
  type ShogiBoard,
  type ShogiHands,
  type ShogiMove,
  type ShogiSide,
} from '@/lib/shogi';

export type ShogiMode = '1p' | '2p' | 'online';

interface ShogiGameProps {
  currentUserId: string;
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function ShogiGame({
  currentUserId,
  currentScore,
  onScoreChange,
  onGameFinished,
}: ShogiGameProps) {
  const [mode, setMode] = useState<ShogiMode>('1p');
  const [board, setBoard] = useState<ShogiBoard>(() =>
    createInitialShogiBoard()
  );
  const [hands, setHands] = useState<ShogiHands>(() => createEmptyHands());
  const [turn, setTurn] = useState<ShogiSide>('s');
  const [selectedSq, setSelectedSq] = useState<{ r: number; c: number } | null>(
    null
  );
  const [selectedDrop, setSelectedDrop] = useState<Exclude<
    ShogiBaseType,
    'k'
  > | null>(null);
  const [pendingPromoMoves, setPendingPromoMoves] = useState<
    ShogiMove[] | null
  >(null);
  const [isGameOver, setIsGameOver] = useState(false);
  const [statusMessage, setStatusMessage] = useState(
    'Lượt của bạn (Sente - Quân Dưới)'
  );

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

  const mySide: ShogiSide | null =
    myRole && room
      ? (myRole === 'host' && room.hostColor === 'primary') ||
        (myRole === 'guest' && room.hostColor === 'secondary')
        ? 's'
        : 'g'
      : null;

  const isFlipped = mode === 'online' && mySide === 'g';

  const applyRoomSnapshot = useCallback(
    (nextRoom: GameRoom) => {
      setRoom(nextRoom);
      try {
        const parsed = JSON.parse(nextRoom.state) as {
          board: ShogiBoard;
          hands: ShogiHands;
          turn: ShogiSide;
        };
        setBoard(parsed.board);
        setHands(parsed.hands);
        setTurn(parsed.turn);
        setSelectedSq(null);
        setSelectedDrop(null);
        setPendingPromoMoves(null);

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
              ? 'Chiếu bí! Bạn đã thắng (+40 điểm)'
              : 'Chiếu bí! Đối thủ đã thắng.'
          );
          return;
        }
        setIsGameOver(false);
        const inCheck = isShogiKingInCheck(parsed.board, parsed.turn);
        const turnText =
          nextRoom.turn === role ? 'Lượt của bạn' : 'Đang chờ đối thủ đi...';
        setStatusMessage(inCheck ? `Chiếu tướng! ${turnText}` : turnText);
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
    if (mode !== '1p' || isGameOver || turn !== 'g') return;

    botTimerRef.current = setTimeout(() => {
      const move = findBestShogiMove(board, hands, 'g');
      if (!move) {
        setIsGameOver(true);
        const nextScore = currentScore + 40;
        setStatusMessage('Chiếu bí! Bạn đã thắng (+40 điểm)');
        onScoreChange(nextScore);
        onGameFinished(nextScore);
        return;
      }

      const next = applyShogiMove(board, hands, 'g', move);
      setBoard(next.board);
      setHands(next.hands);

      const playerLegal = getShogiLegalMoves(next.board, next.hands, 's');
      if (playerLegal.length === 0) {
        setIsGameOver(true);
        setStatusMessage('Chiếu bí! Máy đã thắng.');
        onGameFinished(currentScore);
        return;
      }

      setTurn('s');
      const inCheck = isShogiKingInCheck(next.board, 's');
      setStatusMessage(
        inCheck
          ? 'Chiếu tướng! Lượt của bạn (Sente)'
          : 'Lượt của bạn (Sente)'
      );
    }, 600);

    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
    };
  }, [
    board,
    currentScore,
    hands,
    isGameOver,
    mode,
    onGameFinished,
    onScoreChange,
    turn,
  ]);

  const legalMoves = getShogiLegalMoves(board, hands, turn);
  const activeTargets = selectedSq
    ? legalMoves.filter(
        (m) =>
          m.kind === 'move' &&
          m.fromR === selectedSq.r &&
          m.fromC === selectedSq.c
      )
    : selectedDrop
      ? legalMoves.filter(
          (m) => m.kind === 'drop' && m.dropType === selectedDrop
        )
      : [];

  const executeMove = async (move: ShogiMove) => {
    const next = applyShogiMove(board, hands, turn, move);
    const nextTurn: ShogiSide = turn === 's' ? 'g' : 's';
    const oppLegal = getShogiLegalMoves(next.board, next.hands, nextTurn);
    const won = oppLegal.length === 0;

    setBoard(next.board);
    setHands(next.hands);
    setSelectedSq(null);
    setSelectedDrop(null);
    setPendingPromoMoves(null);
    setTurn(nextTurn);

    if (mode === 'online' && room && myRole) {
      const nextStatus: RoomStatus = won ? 'finished' : 'playing';
      const winner: RoomWinner = won ? myRole : null;
      if (won) {
        const nextScore = currentScore + 40;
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
              board: next.board,
              hands: next.hands,
              turn: nextTurn,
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
        const nextScore = currentScore + 40;
        setStatusMessage('Chiếu bí! Bạn đã thắng (+40 điểm)');
        onScoreChange(nextScore);
        onGameFinished(nextScore);
      } else {
        setStatusMessage(
          turn === 's'
            ? 'Chiếu bí! Sente (Dưới) thắng!'
            : 'Chiếu bí! Gote (Trên) thắng!'
        );
      }
      return;
    }

    const inCheck = isShogiKingInCheck(next.board, nextTurn);
    const turnText =
      mode === '1p'
        ? 'Máy đang suy nghĩ...'
        : nextTurn === 's'
          ? 'Lượt Sente (Dưới)'
          : 'Lượt Gote (Trên)';
    setStatusMessage(inCheck ? `Chiếu tướng! ${turnText}` : turnText);
  };

  const handleSquareClick = (r: number, c: number) => {
    if (isGameOver || isSyncing || pendingPromoMoves) return;
    if (mode === '1p' && turn !== 's') return;
    if (mode === 'online') {
      if (!room || room.status !== 'playing') return;
      if (room.turn !== myRole || turn !== mySide) return;
    }

    const matching = activeTargets.filter((m) => m.toR === r && m.toC === c);
    if (matching.length > 0) {
      if (matching.length === 2) {
        setPendingPromoMoves(matching);
        return;
      }
      void executeMove(matching[0]);
      return;
    }

    const piece = board[r][c];
    if (piece && piece.side === turn) {
      setSelectedDrop(null);
      setSelectedSq({ r, c });
    } else {
      setSelectedSq(null);
      setSelectedDrop(null);
    }
  };

  const resetGame = async (nextMode: ShogiMode = mode, forceLocal = false) => {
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

    setBoard(createInitialShogiBoard());
    setHands(createEmptyHands());
    setTurn('s');
    setSelectedSq(null);
    setSelectedDrop(null);
    setPendingPromoMoves(null);
    setIsGameOver(false);
    setStatusMessage(
      nextMode === '1p'
        ? 'Lượt của bạn (Sente - Quân Dưới)'
        : nextMode === '2p'
          ? 'Lượt Sente (Quân Dưới)'
          : 'Tạo phòng mới hoặc nhập mã 4 số'
    );
  };

  const bottomSide: ShogiSide = isFlipped ? 'g' : 's';
  const topSide: ShogiSide = isFlipped ? 's' : 'g';

  const renderHand = (side: ShogiSide, label: string) => {
    const h = hands[side];
    const items = (Object.keys(h) as Exclude<ShogiBaseType, 'k'>[]).filter(
      (k) => h[k] > 0
    );
    const canPickDrop =
      !isGameOver &&
      !isSyncing &&
      turn === side &&
      (mode === '2p' ||
        (mode === '1p' && side === 's') ||
        (mode === 'online' && side === mySide && room?.turn === myRole));

    return (
      <div className="flex w-full max-w-[520px] flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2">
        <span className="text-xs font-semibold text-slate-400">{label}:</span>
        {items.length === 0 ? (
          <span className="text-xs text-slate-500">Chưa có quân ăn được</span>
        ) : (
          items.map((dt) => (
            <button
              key={dt}
              type="button"
              disabled={!canPickDrop}
              onClick={() => {
                setSelectedSq(null);
                setSelectedDrop((prev) => (prev === dt ? null : dt));
              }}
              className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                selectedDrop === dt && turn === side
                  ? 'border-sky-400 bg-sky-500/25 text-sky-300'
                  : 'border-amber-700/50 bg-[#f6dfb7] text-slate-900 disabled:cursor-default disabled:opacity-70'
              }`}
            >
              {SHOGI_KANJI[dt]} ×{h[dt]}
            </button>
          ))
        )}
      </div>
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
                ? 'bg-amber-500 text-slate-950 shadow'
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
                ? 'bg-amber-500 text-slate-950 shadow'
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
                ? 'bg-amber-500 text-slate-950 shadow'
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
          gameType="shogi"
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

      {renderHand(topSide, 'Quân dự bị (Trên)')}

      {/* 9x9 Shogi Board */}
      <div className="relative w-full max-w-[520px] aspect-square overflow-hidden rounded-xl border-4 border-amber-900/80 bg-[#e6be7d] p-1 shadow-2xl select-none touch-none">
        <div className="grid h-full w-full grid-cols-9 grid-rows-9 gap-px bg-[#6b4423]">
          {Array.from({ length: 9 }, (_, dr) =>
            Array.from({ length: 9 }, (_, dc) => {
              const r = isFlipped ? 8 - dr : dr;
              const c = isFlipped ? 8 - dc : dc;
              const p = board[r][c];
              const isSel = selectedSq?.r === r && selectedSq?.c === c;
              const isTarget = activeTargets.some(
                (m) => m.toR === r && m.toC === c
              );
              const isPromoted = p && p.type.startsWith('p');
              const pieceFacingDown = isFlipped
                ? p?.side === 's'
                : p?.side === 'g';

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleSquareClick(r, c)}
                  className={`relative flex cursor-pointer items-center justify-center bg-[#f1cf96] transition hover:bg-[#f7dcad] ${
                    isSel ? 'ring-3 ring-inset ring-sky-500 bg-sky-200' : ''
                  }`}
                >
                  {p && (
                    <span
                      className={`flex h-[84%] w-[78%] items-center justify-center rounded-sm border border-amber-900/70 bg-[#fae6be] font-serif text-base sm:text-xl font-bold shadow-sm ${
                        isPromoted ? 'text-red-700' : 'text-slate-900'
                      } ${pieceFacingDown ? 'rotate-180' : ''}`}
                    >
                      {SHOGI_KANJI[p.type]}
                    </span>
                  )}

                  {isTarget && !p && (
                    <span className="h-3 w-3 rounded-full bg-emerald-600/85 pointer-events-none" />
                  )}

                  {isTarget && p && (
                    <span className="absolute inset-0.5 rounded border-3 border-rose-600 pointer-events-none" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Promotion Choice Modal */}
        {pendingPromoMoves && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs">
            <div className="rounded-2xl border border-slate-700 bg-slate-900 p-5 text-center shadow-2xl">
              <p className="mb-3 text-sm font-semibold text-white">
                Bạn có muốn phong cấp quân này không?
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const promoMove = pendingPromoMoves.find((m) => m.promote);
                    if (promoMove) void executeMove(promoMove);
                  }}
                  className="cursor-pointer rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400"
                >
                  Phong cấp
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const keepMove = pendingPromoMoves.find((m) => !m.promote);
                    if (keepMove) void executeMove(keepMove);
                  }}
                  className="cursor-pointer rounded-xl bg-slate-700 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-slate-600"
                >
                  Giữ nguyên
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {isGameOver && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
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

      {renderHand(bottomSide, 'Quân dự bị (Dưới)')}
    </div>
  );
}
