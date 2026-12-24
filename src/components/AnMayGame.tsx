'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import RoomPanel from '@/components/RoomPanel';
import type { GameRoom, RoomStatus, RoomWinner } from '@/lib/rooms';

export type AnMayMode = '1p' | '2p' | 'online';
type AnMayCardType = '10' | 'K' | 'A';
type Phase =
  | 'mode_select'
  | 'dealing'
  | 'p1_pick'
  | 'p2_pick'
  | 'facedown_wait'
  | 'reveal'
  | 'ended';

interface AnMayCard {
  id: string;
  type: AnMayCardType;
}

interface RevealResult {
  p1Card: AnMayCardType;
  p2Card: AnMayCardType;
  winnerSide: 'p1' | 'p2' | null; // null = 10 vs 10 draw round
  message: string;
}

interface OnlineAnMayState {
  round: number;
  hostTens: number;
  hostHasSpecial: boolean;
  guestTens: number;
  guestHasSpecial: boolean;
  hostPick: AnMayCardType | null;
  guestPick: AnMayCardType | null;
  lastReveal: {
    round: number;
    hostCard: AnMayCardType;
    guestCard: AnMayCardType;
    winnerRole: 'host' | 'guest' | null;
    message: string;
  } | null;
}

const CARD_IMAGE: Record<AnMayCardType, string> = {
  '10': '/cards/d_10.png',
  K: '/cards/h_13.png',
  A: '/cards/s_14.png',
};

const DEAL_SECONDS = 3;
const PICK_SECONDS = 10;
const FACEDOWN_SECONDS = 5;
const REVEAL_SECONDS = 5;

function buildHand(special: 'K' | 'A', tensCount = 2, prefix = 'h'): AnMayCard[] {
  const cards: AnMayCard[] = [{ id: `${prefix}-${special}`, type: special }];
  for (let i = 0; i < tensCount; i++) {
    cards.push({ id: `${prefix}-10-${i}`, type: '10' });
  }
  return cards;
}

function resolveCards(
  p1Card: AnMayCardType,
  p2Card: AnMayCardType
): { winnerSide: 'p1' | 'p2' | null; message: string } {
  if (p1Card === '10' && p2Card === '10') {
    return {
      winnerSide: null,
      message: 'Cả hai cùng ra 10♦ — Hòa lượt, tiếp tục!',
    };
  }
  if (p1Card === 'K' && p2Card === '10') {
    return { winnerSide: 'p1', message: 'K♥ ăn 10♦ — Phe K thắng!' };
  }
  if (p1Card === '10' && p2Card === 'K') {
    return { winnerSide: 'p2', message: 'K♥ ăn 10♦ — Phe K thắng!' };
  }
  if (p1Card === '10' && p2Card === 'A') {
    return { winnerSide: 'p1', message: '10♦ ăn A♠ — Phe K thắng!' };
  }
  if (p1Card === 'A' && p2Card === '10') {
    return { winnerSide: 'p2', message: '10♦ ăn A♠ — Phe K thắng!' };
  }
  if (p1Card === 'A' && p2Card === 'K') {
    return { winnerSide: 'p1', message: 'A♠ ăn K♥ — Phe A thắng!' };
  }
  return { winnerSide: 'p2', message: 'A♠ ăn K♥ — Phe A thắng!' };
}

interface AnMayGameProps {
  currentUserId: string;
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function AnMayGame({
  currentUserId,
  currentScore,
  onScoreChange,
  onGameFinished,
}: AnMayGameProps) {
  const [gameMode, setGameMode] = useState<AnMayMode>('1p');
  const [phase, setPhase] = useState<Phase>('mode_select');
  const [p1IsKing, setP1IsKing] = useState<boolean>(true);
  const [round, setRound] = useState<number>(1);

  const [p1Hand, setP1Hand] = useState<AnMayCard[]>([]);
  const [p2Hand, setP2Hand] = useState<AnMayCard[]>([]);
  const [p1Picked, setP1Picked] = useState<AnMayCard | null>(null);
  const [p2Picked, setP2Picked] = useState<AnMayCard | null>(null);
  const [reveal, setReveal] = useState<RevealResult | null>(null);

  const [secondsLeft, setSecondsLeft] = useState<number>(DEAL_SECONDS);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Chọn chế độ chơi để bắt đầu'
  );

  const [room, setRoom] = useState<GameRoom | null>(null);
  const [onlineState, setOnlineState] = useState<OnlineAnMayState | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const lastProcessedOnlineRoundRef = useRef<number>(0);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const myRole: 'host' | 'guest' | null =
    gameMode === 'online' && room
      ? room.hostId === currentUserId
        ? 'host'
        : 'guest'
      : null;

  const amIHost = myRole === 'host';
  const mySpecialOnline: 'K' | 'A' =
    room &&
    ((amIHost && room.hostColor === 'primary') ||
      (!amIHost && room.hostColor === 'secondary'))
      ? 'K'
      : 'A';

  const applyRoomSnapshot = useCallback(
    (nextRoom: GameRoom) => {
      setRoom(nextRoom);
      try {
        const parsed = JSON.parse(nextRoom.state) as OnlineAnMayState;
        setOnlineState(parsed);
        setRound(parsed.round);

        const role = nextRoom.hostId === currentUserId ? 'host' : 'guest';
        const isHost = role === 'host';
        const hostSpec: 'K' | 'A' =
          nextRoom.hostColor === 'primary' ? 'K' : 'A';
        const guestSpec: 'K' | 'A' = hostSpec === 'K' ? 'A' : 'K';

        const myTens = isHost ? parsed.hostTens : parsed.guestTens;
        const myHasSpec = isHost
          ? parsed.hostHasSpecial
          : parsed.guestHasSpecial;
        const mySpec = isHost ? hostSpec : guestSpec;

        const hand: AnMayCard[] = [];
        if (myHasSpec) hand.push({ id: `me-${mySpec}`, type: mySpec });
        for (let i = 0; i < myTens; i++) {
          hand.push({ id: `me-10-${i}`, type: '10' });
        }
        setP1Hand(hand);

        const oppCount =
          (isHost ? parsed.guestTens : parsed.hostTens) +
          ((isHost ? parsed.guestHasSpecial : parsed.hostHasSpecial) ? 1 : 0);
        setP2Hand(
          Array.from({ length: oppCount }, (_, i) => ({
            id: `opp-${i}`,
            type: '10',
          }))
        );

        if (nextRoom.status === 'waiting') {
          setPhase('p1_pick');
          setStatusMessage(
            `Mã phòng ${nextRoom.code} — Đang chờ đối thủ vào phòng...`
          );
          return;
        }

        if (nextRoom.status === 'finished') {
          const outcomeMsg =
            nextRoom.winner === role ? 'Bạn đã thắng' : 'Bạn đã thua';

          if (
            parsed.lastReveal &&
            lastProcessedOnlineRoundRef.current !== parsed.lastReveal.round
          ) {
            lastProcessedOnlineRoundRef.current = parsed.lastReveal.round;
            setReveal({
              p1Card: isHost
                ? parsed.lastReveal.hostCard
                : parsed.lastReveal.guestCard,
              p2Card: isHost
                ? parsed.lastReveal.guestCard
                : parsed.lastReveal.hostCard,
              winnerSide: nextRoom.winner === role ? 'p1' : 'p2',
              message: outcomeMsg,
            });
            setPhase('facedown_wait');
            setSecondsLeft(FACEDOWN_SECONDS);
            setStatusMessage('Hai lá bài đã được đặt úp... Chờ mở bài!');
          } else if (phase !== 'facedown_wait') {
            setPhase('ended');
            setStatusMessage(outcomeMsg);
          }
          return;
        }

        if (
          parsed.lastReveal &&
          parsed.lastReveal.round === parsed.round - 1 &&
          !parsed.hostPick &&
          !parsed.guestPick &&
          lastProcessedOnlineRoundRef.current !== parsed.lastReveal.round
        ) {
          lastProcessedOnlineRoundRef.current = parsed.lastReveal.round;
          setReveal({
            p1Card: isHost
              ? parsed.lastReveal.hostCard
              : parsed.lastReveal.guestCard,
            p2Card: isHost
              ? parsed.lastReveal.guestCard
              : parsed.lastReveal.hostCard,
            winnerSide: null,
            message: parsed.lastReveal.message,
          });
          setPhase('facedown_wait');
          setSecondsLeft(FACEDOWN_SECONDS);
          setStatusMessage('Hai lá bài đã được đặt úp... Chờ mở bài!');
          return;
        }

        if (phase === 'facedown_wait' || phase === 'reveal') {
          return;
        }

        setReveal(null);
        setPhase('p1_pick');
        setSecondsLeft(PICK_SECONDS);
        setStatusMessage(
          nextRoom.turn === role
            ? `Lượt ${parsed.round}: Chọn 1 lá úp xuống (10s)`
            : `Lượt ${parsed.round}: Đang chờ đối thủ chọn bài...`
        );
      } catch {
        // Ignore malformed snapshot
      }
    },
    [currentUserId, phase]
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

  const startLocalGame = useCallback(
    (mode: '1p' | '2p', nextP1IsKing: boolean) => {
      clearTimers();
      setGameMode(mode);
      setP1IsKing(nextP1IsKing);
      setRound(1);
      setP1Hand(buildHand(nextP1IsKing ? 'K' : 'A', 2, 'p1'));
      setP2Hand(buildHand(nextP1IsKing ? 'A' : 'K', 2, 'p2'));
      setP1Picked(null);
      setP2Picked(null);
      setReveal(null);
      setPhase('dealing');
      setSecondsLeft(DEAL_SECONDS);
      setStatusMessage('Đang chia bài (3 lá mỗi bên)...');
    },
    [clearTimers]
  );

  const handleModeSelect = async (mode: AnMayMode) => {
    clearTimers();
    setGameMode(mode);
    setReveal(null);

    if (mode === 'online') {
      setRoom(null);
      setOnlineState(null);
      setPhase('p1_pick');
      setStatusMessage('Tạo phòng mới hoặc nhập mã 4 số để bắt đầu');
      return;
    }

    startLocalGame(mode, true);
  };

  const handleRematch = async () => {
    lastProcessedOnlineRoundRef.current = 0;
    if (gameMode === 'online') {
      if (!room) return;
      const res = await fetch(`/api/rooms/${room.code}/reset`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = (await res.json()) as { room?: GameRoom };
        if (data.room) applyRoomSnapshot(data.room);
      }
      return;
    }

    // Alternate K and A between the two players after each game
    startLocalGame(gameMode, !p1IsKing);
  };

  const resolveLocalRound = useCallback(
    (card1: AnMayCard, card2: AnMayCard) => {
      const outcome = resolveCards(card1.type, card2.type);
      const nextH1 = p1Hand.filter((c) => c.id !== card1.id);
      const nextH2 = p2Hand.filter((c) => c.id !== card2.id);
      setP1Hand(nextH1);
      setP2Hand(nextH2);

      let finalMsg = outcome.message;
      if (outcome.winnerSide !== null) {
        if (gameMode === '1p') {
          finalMsg =
            outcome.winnerSide === 'p1' ? 'Bạn đã thắng' : 'Bạn đã thua';
        } else {
          finalMsg =
            outcome.winnerSide === 'p1'
              ? 'Người chơi 1 đã thắng'
              : 'Người chơi 2 đã thắng';
        }
      }

      setReveal({
        p1Card: card1.type,
        p2Card: card2.type,
        winnerSide: outcome.winnerSide,
        message: finalMsg,
      });

      // Wait 5 seconds face-down before revealing
      setPhase('facedown_wait');
      setSecondsLeft(FACEDOWN_SECONDS);
      setStatusMessage('Hai lá bài đã được đặt úp... Chờ mở bài!');
    },
    [gameMode, p1Hand, p2Hand]
  );

  const pickCard = useCallback(
    async (card: AnMayCard) => {
      if (isSyncing) return;

      if (gameMode === 'online') {
        if (!room || room.status !== 'playing' || !onlineState || !myRole) {
          return;
        }
        if (room.turn !== myRole) return;

        const nextState: OnlineAnMayState = { ...onlineState };
        if (myRole === 'host') {
          nextState.hostPick = card.type;
        } else {
          nextState.guestPick = card.type;
        }

        let nextStatus: RoomStatus = 'playing';
        let winner: RoomWinner = null;

        // If both host and guest have picked, resolve the round!
        if (nextState.hostPick && nextState.guestPick) {
          const hostIsKing = room.hostColor === 'primary';
          const hCard = nextState.hostPick;
          const gCard = nextState.guestPick;
          const res = resolveCards(hCard, gCard);

          if (hCard === '10') nextState.hostTens = Math.max(0, nextState.hostTens - 1);
          else nextState.hostHasSpecial = false;

          if (gCard === '10') nextState.guestTens = Math.max(0, nextState.guestTens - 1);
          else nextState.guestHasSpecial = false;

          const winnerRole: 'host' | 'guest' | null =
            res.winnerSide === 'p1'
              ? 'host'
              : res.winnerSide === 'p2'
                ? 'guest'
                : null;

          nextState.lastReveal = {
            round: nextState.round,
            hostCard: hCard,
            guestCard: gCard,
            winnerRole,
            message: res.message,
          };

          if (winnerRole) {
            nextStatus = 'finished';
            winner = winnerRole;
            if (winnerRole === myRole) {
              const nextScore = currentScore + 30;
              onScoreChange(nextScore);
              onGameFinished(nextScore);
            }
          } else {
            nextState.round += 1;
            nextState.hostPick = null;
            nextState.guestPick = null;
            // Keep hostIsKing info valid
            void hostIsKing;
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
          if (res.ok && data.room) {
            applyRoomSnapshot(data.room);
          }
        } finally {
          setIsSyncing(false);
        }
        return;
      }

      // Local 1p / 2p
      if (phase === 'p1_pick') {
        if (gameMode === '1p') {
          // Computer picks a card from p2Hand
          const shouldPlaySpecial =
            p2Hand.length === 1 || Math.random() < 0.28;
          const specialCard = p2Hand.find((c) => c.type !== '10');
          const tenCard = p2Hand.find((c) => c.type === '10');
          const botCard =
            (shouldPlaySpecial && specialCard) || tenCard || p2Hand[0];
          setP1Picked(card);
          setP2Picked(botCard);
          resolveLocalRound(card, botCard);
          return;
        }

        // 2p: now p2's turn to pick
        setP1Picked(card);
        setPhase('p2_pick');
        setSecondsLeft(PICK_SECONDS);
        setStatusMessage('Người chơi 2: Chọn 1 lá úp xuống (10s)');
        return;
      }

      if (phase === 'p2_pick' && p1Picked) {
        setP2Picked(card);
        resolveLocalRound(p1Picked, card);
      }
    },
    [
      applyRoomSnapshot,
      currentScore,
      gameMode,
      isSyncing,
      myRole,
      onGameFinished,
      onScoreChange,
      onlineState,
      p1Picked,
      p2Hand,
      phase,
      resolveLocalRound,
      room,
    ]
  );

  // Countdown timer for 3s Dealing, 10s Picking, 5s Facedown Wait, and 5s Reveal
  const isTimedPhase =
    phase === 'dealing' ||
    phase === 'facedown_wait' ||
    phase === 'reveal' ||
    (phase === 'p1_pick' &&
      (gameMode !== 'online' ||
        (room?.status === 'playing' && room.turn === myRole))) ||
    phase === 'p2_pick';

  useEffect(() => {
    if (!isTimedPhase) return;

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isTimedPhase, phase, round]);

  useEffect(() => {
    if (secondsLeft !== 0 || !isTimedPhase) return;

    if (phase === 'dealing') {
      setPhase('p1_pick');
      setSecondsLeft(PICK_SECONDS);
      setStatusMessage(
        gameMode === '1p'
          ? 'Lượt 1: Chọn 1 lá úp xuống (10s)'
          : 'Người chơi 1: Chọn 1 lá úp xuống (10s)'
      );
      return;
    }

    if (phase === 'facedown_wait' && reveal) {
      // Always reveal both cards for 5 seconds before announcing win/loss or next turn
      setPhase('reveal');
      setSecondsLeft(REVEAL_SECONDS);
      setStatusMessage(
        reveal.winnerSide !== null
          ? 'Đang mở bài...'
          : 'Cả hai cùng ra 10♦ — Chờ lượt mới...'
      );
      return;
    }

    if (phase === 'reveal') {
      if (reveal && reveal.winnerSide !== null) {
        setPhase('ended');
        setStatusMessage(reveal.message);
        if (gameMode === '1p') {
          if (reveal.winnerSide === 'p1') {
            const nextScore = currentScore + 30;
            onScoreChange(nextScore);
            onGameFinished(nextScore);
          } else {
            onGameFinished(currentScore);
          }
        }
        return;
      }

      if (gameMode === 'online' && room && myRole) {
        setReveal(null);
        setPhase('p1_pick');
        setSecondsLeft(PICK_SECONDS);
        setStatusMessage(
          room.turn === myRole
            ? `Lượt ${round}: Chọn 1 lá úp xuống (10s)`
            : `Lượt ${round}: Đang chờ đối thủ chọn bài...`
        );
        return;
      }

      setRound((r) => r + 1);
      setP1Picked(null);
      setP2Picked(null);
      setReveal(null);
      setPhase('p1_pick');
      setSecondsLeft(PICK_SECONDS);
      setStatusMessage(
        gameMode === '1p'
          ? 'Chọn 1 lá úp xuống (10s)'
          : 'Người chơi 1: Chọn 1 lá úp xuống (10s)'
      );
      return;
    }

    if (phase === 'p1_pick' && p1Hand.length > 0) {
      const randomCard = p1Hand[Math.floor(Math.random() * p1Hand.length)];
      void pickCard(randomCard);
    } else if (phase === 'p2_pick' && p2Hand.length > 0) {
      const randomCard = p2Hand[Math.floor(Math.random() * p2Hand.length)];
      void pickCard(randomCard);
    }
  }, [
    currentScore,
    gameMode,
    isTimedPhase,
    myRole,
    onGameFinished,
    onScoreChange,
    p1Hand,
    p2Hand,
    phase,
    pickCard,
    reveal,
    room,
    round,
    secondsLeft,
  ]);

  if (phase === 'mode_select') {
    return (
      <div className="flex w-full max-w-[800px] flex-col items-center gap-4">
        <div className="w-full rounded-2xl border border-slate-800 bg-slate-900/95 p-6 shadow-2xl">
          <div className="text-center">
            <p className="text-3xl">🎭</p>
            <h2 className="mt-2 text-2xl font-bold text-white">Bài Ăn Mày</h2>
            <p className="mt-1 text-xs text-slate-400">
              Bộ bài 6 lá: 4×10♦, 1×K♥, 1×A♠
            </p>
          </div>

          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/80 p-4 text-xs leading-relaxed text-slate-300">
            <p className="mb-1.5 font-semibold text-amber-300">
              Tóm tắt luật chơi:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Mỗi người được chia <strong>3 lá</strong>: 2 lá <strong>10♦</strong>{' '}
                và 1 lá đặc biệt (<strong>K♥</strong> hoặc <strong>A♠</strong>).
              </li>
              <li>
                Mỗi lượt có <strong>10 giây</strong> chọn 1 lá úp xuống bàn để
                so bài.
              </li>
              <li>
                Vòng khắc chế:{' '}
                <strong className="text-amber-300">K♥ ăn 10♦</strong> •{' '}
                <strong className="text-sky-300">10♦ ăn A♠</strong> •{' '}
                <strong className="text-rose-300">A♠ ăn K♥</strong>.
              </li>
              <li>
                Nếu cả 2 cùng ra <strong>10♦</strong> → hòa lượt và đánh tiếp;
                sau mỗi ván <strong>K♥</strong> và <strong>A♠</strong> đổi bên
                luân phiên.
              </li>
            </ul>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => void handleModeSelect('1p')}
              className="cursor-pointer rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/15 p-4 text-left transition hover:bg-fuchsia-500/25"
            >
              <div className="text-base font-bold text-fuchsia-300">
                🤖 Chơi với máy
              </div>
              <p className="mt-1 text-xs text-slate-300">
                3s chia bài, 10s chọn quân úp đấu với máy.
              </p>
            </button>

            <button
              type="button"
              onClick={() => void handleModeSelect('2p')}
              className="cursor-pointer rounded-xl border border-amber-500/40 bg-amber-500/15 p-4 text-left transition hover:bg-amber-500/25"
            >
              <div className="text-base font-bold text-amber-300">
                👥 2 người 1 máy
              </div>
              <p className="mt-1 text-xs text-slate-300">
                Hai người lần lượt chọn quân úp trên cùng 1 máy.
              </p>
            </button>

            <button
              type="button"
              onClick={() => void handleModeSelect('online')}
              className="cursor-pointer rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-4 text-left transition hover:bg-emerald-500/25"
            >
              <div className="text-base font-bold text-emerald-300">
                🔑 Tạo / Vào phòng
              </div>
              <p className="mt-1 text-xs text-slate-300">
                Đấu 2 tài khoản bằng mã phòng 4 số.
              </p>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeHand =
    gameMode === '2p' && phase === 'p2_pick' ? p2Hand : p1Hand;
  const activeRoleLabel =
    gameMode === 'online'
      ? `Phe ${mySpecialOnline === 'K' ? 'Vua (K♥)' : 'Ăn Mày (A♠)'}`
      : gameMode === '2p' && phase === 'p2_pick'
        ? `Người 2 (${p1IsKing ? 'Phe A♠' : 'Phe K♥'})`
        : `${gameMode === '2p' ? 'Người 1' : 'Bạn'} (${p1IsKing ? 'Phe K♥' : 'Phe A♠'})`;

  return (
    <div className="flex w-full max-w-[800px] flex-col items-center gap-3">
      {/* Mode Bar */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3">
        <div className="flex rounded-lg bg-slate-800 p-0.5">
          <button
            type="button"
            onClick={() => void handleModeSelect('1p')}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              gameMode === '1p'
                ? 'bg-fuchsia-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Chơi với máy
          </button>
          <button
            type="button"
            onClick={() => void handleModeSelect('2p')}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              gameMode === '2p'
                ? 'bg-fuchsia-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            2 người 1 máy
          </button>
          <button
            type="button"
            onClick={() => void handleModeSelect('online')}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              gameMode === 'online'
                ? 'bg-fuchsia-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Tạo / Vào phòng
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleRematch()}
          className="cursor-pointer rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
        >
          Ván mới
        </button>
      </div>

      {gameMode === 'online' && (
        <RoomPanel
          gameType="anmay"
          currentUserId={currentUserId}
          room={room}
          onRoomChange={(nextRoom) => {
            if (!nextRoom) {
              setRoom(null);
              void handleModeSelect('online');
            } else {
              applyRoomSnapshot(nextRoom);
            }
          }}
        />
      )}

      {/* Status + Countdown */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/75 px-4 py-2.5">
        <span className="text-sm font-medium text-slate-100">
          {phase === 'ended' ? 'Ván bài đã kết thúc' : statusMessage}
        </span>
        {isTimedPhase && (
          <span className="rounded-lg bg-amber-500/20 px-3 py-1 font-mono text-sm font-bold text-amber-300">
            ⏱ {secondsLeft}s
          </span>
        )}
      </div>

      {/* Table */}
      <div className="relative flex min-h-[380px] w-full flex-col justify-between rounded-2xl border-4 border-fuchsia-950/80 bg-gradient-to-b from-slate-900 via-fuchsia-950/30 to-slate-900 p-5 shadow-2xl">
        {/* Top Opponent Hand */}
        <div className="flex flex-col items-center gap-2">
          <span className="rounded-full bg-slate-800 px-3 py-0.5 text-xs font-semibold text-slate-300">
            Đối thủ ({p2Hand.length} lá)
          </span>
          <div className="flex items-center justify-center gap-2">
            {p2Hand.map((c) => (
              <img
                key={c.id}
                src="/cards/back.png"
                alt="Bài đối thủ"
                className="h-16 w-12 rounded-md border border-slate-600 object-cover shadow"
              />
            ))}
          </div>
        </div>

        {/* Center Duel Area */}
        <div className="my-4 flex min-h-[130px] flex-col items-center justify-center rounded-xl border border-white/10 bg-slate-950/60 p-4">
          {phase === 'dealing' ? (
            <div className="flex flex-col items-center gap-2">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-amber-400 border-t-transparent" />
              <p className="text-sm font-bold text-amber-300">
                Đang chia bài... ({secondsLeft}s)
              </p>
            </div>
          ) : phase === 'facedown_wait' ? (
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-6">
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[11px] text-slate-400">Phe bạn</span>
                  <img
                    src="/cards/back.png"
                    alt="Bài úp"
                    className="h-24 w-16 rounded-md border border-slate-500 object-cover shadow-lg"
                  />
                </div>
                <span className="text-lg font-bold text-amber-400">VS</span>
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[11px] text-slate-400">Đối thủ</span>
                  <img
                    src="/cards/back.png"
                    alt="Bài úp"
                    className="h-24 w-16 rounded-md border border-slate-500 object-cover shadow-lg"
                  />
                </div>
              </div>
              <p className="text-xs font-semibold text-amber-300">
                Mở bài sau {secondsLeft}s...
              </p>
            </div>
          ) : reveal ? (
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-6">
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[11px] text-slate-400">Phe bạn</span>
                  <img
                    src={CARD_IMAGE[reveal.p1Card]}
                    alt={reveal.p1Card}
                    className="h-24 w-16 rounded-md border border-slate-300 bg-white object-contain shadow-lg"
                  />
                </div>
                <span className="text-lg font-bold text-amber-400">VS</span>
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[11px] text-slate-400">Đối thủ</span>
                  <img
                    src={CARD_IMAGE[reveal.p2Card]}
                    alt={reveal.p2Card}
                    className="h-24 w-16 rounded-md border border-slate-300 bg-white object-contain shadow-lg"
                  />
                </div>
              </div>
              {phase === 'reveal' && (
                <p className="text-xs font-semibold text-amber-300">
                  {reveal.winnerSide !== null
                    ? `Xem kết quả sau ${secondsLeft}s...`
                    : `Lượt mới sau ${secondsLeft}s...`}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              Lượt {round} • Chọn 1 lá bài bên dưới để đặt úp xuống bàn
            </p>
          )}
        </div>

        {/* Bottom Active Player Hand */}
        <div className="flex flex-col items-center gap-2">
          <span className="rounded-full bg-fuchsia-500/20 px-3 py-0.5 text-xs font-semibold text-fuchsia-300">
            {activeRoleLabel}
          </span>
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {activeHand.map((card) => {
              const canClick =
                ((phase === 'p1_pick' &&
                  (gameMode !== 'online' ||
                    (room?.status === 'playing' && room.turn === myRole))) ||
                  phase === 'p2_pick') &&
                !isSyncing;
              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={!canClick}
                  onClick={() => void pickCard(card)}
                  className="cursor-pointer transition-transform hover:-translate-y-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <img
                    src={CARD_IMAGE[card.type]}
                    alt={card.type}
                    className="h-24 w-16 rounded-md border border-slate-300 bg-white object-contain shadow-md sm:h-28 sm:w-20"
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Game Over Overlay on Board */}
        {phase === 'ended' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center rounded-xl bg-slate-950/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-xs rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 text-center shadow-2xl">
              <p className="text-xl font-bold text-amber-300">
                {statusMessage}
              </p>
              <button
                type="button"
                onClick={() => void handleRematch()}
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
