'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';

interface FloatingEffect {
  id: number;
  x: number;
  y: number;
  text: string;
}

type ReactionState = 'idle' | 'poke' | 'eat' | 'lift' | 'land' | 'hungry';

const POKE_LINES = [
  'Hihi, nhột quá đi! 😆',
  'Leng keng~ Chuông của tớ kêu nè! 🔔',
  'Cậu có bánh rán không? 🤤',
  'Đừng chọc má tớ nữa mà~ 💙',
  'Hôm nay ở nhà Nobita thật bình yên!',
];

interface DoraemonPetGameProps {
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function DoraemonPetGame({
  currentScore,
  onScoreChange,
  onGameFinished,
}: DoraemonPetGameProps) {
  const stageRef = useRef<HTMLDivElement>(null);

  const [hunger, setHunger] = useState(75);
  const [happiness, setHappiness] = useState(80);
  const [speech, setSpeech] = useState(
    'Chào cậu! Chạm, nhấc tớ lên hoặc cho tớ ăn bánh rán nhé!'
  );

  const FLOOR_Y = 73;
  const [pos, setPos] = useState({ x: 50, y: FLOOR_Y });
  const [isLifted, setIsLifted] = useState(false);
  const [reaction, setReaction] = useState<ReactionState>('idle');
  const [effects, setEffects] = useState<FloatingEffect[]>([]);
  const [dorayakiFly, setDorayakiFly] = useState(false);
  const [bellRing, setBellRing] = useState(false);

  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    moved: boolean;
  } | null>(null);
  const speechTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reactionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Gentle hunger decay over time
  useEffect(() => {
    const interval = setInterval(() => {
      setHunger((h) => {
        const next = Math.max(10, h - 1);
        if (next < 30) {
          setReaction((curr) => (curr === 'idle' ? 'hungry' : curr));
        }
        return next;
      });
    }, 6000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    return () => {
      if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
      if (reactionTimerRef.current) clearTimeout(reactionTimerRef.current);
    };
  }, []);

  const showSpeech = (text: string) => {
    setSpeech(text);
    if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
    speechTimerRef.current = setTimeout(() => {
      setSpeech('...');
    }, 3500);
  };

  const triggerReaction = (next: ReactionState, durationMs: number) => {
    if (reactionTimerRef.current) clearTimeout(reactionTimerRef.current);
    setReaction(next);
    reactionTimerRef.current = setTimeout(() => {
      setReaction(hunger < 30 ? 'hungry' : 'idle');
    }, durationMs);
  };

  const spawnEffect = (x: number, y: number, text: string) => {
    const id = Date.now() + Math.random();
    setEffects((prev) => [...prev, { id, x, y, text }]);
    setTimeout(() => {
      setEffects((prev) => prev.filter((e) => e.id !== id));
    }, 1100);
  };

  const handleFeedDorayaki = () => {
    setDorayakiFly(true);
    setTimeout(() => {
      setDorayakiFly(false);
      triggerReaction('eat', 1200);
      setHunger((h) => Math.min(100, h + 25));
      setHappiness((hp) => Math.min(100, hp + 15));
      showSpeech('Nham nham~ Ngon tuyệt cú mèo! 😋');
      spawnEffect(pos.x, pos.y - 24, '🥯 +25 No • ♥');

      const nextScore = currentScore + 10;
      onScoreChange(nextScore);
      onGameFinished(nextScore);
    }, 350);
  };

  const handlePetPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      moved: false,
    };
  };

  const handlePetPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || !stageRef.current) return;

    const dx = e.clientX - dragStartRef.current.clientX;
    const dy = e.clientY - dragStartRef.current.clientY;
    if (!dragStartRef.current.moved && Math.hypot(dx, dy) > 8) {
      dragStartRef.current.moved = true;
      setIsLifted(true);
      if (reactionTimerRef.current) clearTimeout(reactionTimerRef.current);
      setReaction('lift');
      showSpeech('Ơ ơ! Nhấc tớ lên cao quá nè! 🎈');
    }

    if (dragStartRef.current.moved) {
      const rect = stageRef.current.getBoundingClientRect();
      const nextX = Math.min(
        86,
        Math.max(14, ((e.clientX - rect.left) / rect.width) * 100)
      );
      const nextY = Math.min(
        FLOOR_Y,
        Math.max(18, ((e.clientY - rect.top) / rect.height) * 100)
      );
      setPos({ x: nextX, y: nextY });
    }
  };

  const handlePetPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const wasDragged = dragStartRef.current.moved;
    dragStartRef.current = null;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (wasDragged) {
      setIsLifted(false);
      setPos((prev) => ({ x: prev.x, y: FLOOR_Y }));
      triggerReaction('land', 650);
      showSpeech('Bịch! Hạ cánh xuống chiếu tatami rồi~ 😊');
      return;
    }

    // Tap / Poke reaction
    triggerReaction('poke', 850);
    setBellRing(true);
    setTimeout(() => setBellRing(false), 700);

    setHappiness((hp) => Math.min(100, hp + 5));
    const line = POKE_LINES[Math.floor(Math.random() * POKE_LINES.length)];
    showSpeech(line);
    spawnEffect(pos.x, pos.y - 24, '✨ +Vui');

    const nextScore = currentScore + 2;
    onScoreChange(nextScore);
    onGameFinished(nextScore);
  };

  const animClass =
    reaction === 'lift'
      ? 'dora-lift'
      : reaction === 'poke'
        ? 'dora-poke'
        : reaction === 'eat'
          ? 'dora-eat'
          : reaction === 'land'
            ? 'dora-land'
            : reaction === 'hungry'
              ? 'dora-hungry'
              : 'dora-idle';

  return (
    <div className="flex w-full max-w-[800px] flex-col items-center gap-3">
      <style>{`
        @keyframes doraIdle {
          0%, 100% { transform: translateY(0) scaleX(1) scaleY(1); }
          50% { transform: translateY(-4px) scaleX(1.015) scaleY(0.985); }
        }
        @keyframes doraPoke {
          0% { transform: scale(1, 1) rotate(0deg); }
          20% { transform: scale(1.18, 0.84) rotate(-6deg); }
          45% { transform: scale(0.9, 1.14) translateY(-16px) rotate(6deg); }
          70% { transform: scale(1.08, 0.93) rotate(-3deg); }
          100% { transform: scale(1, 1) rotate(0deg); }
        }
        @keyframes doraEat {
          0%, 100% { transform: translateY(0) scale(1); }
          20% { transform: translateY(-14px) scale(1.08, 0.95); }
          40% { transform: translateY(0) scale(1.1, 0.92); }
          60% { transform: translateY(-10px) scale(1.05, 0.97); }
          80% { transform: translateY(0) scale(1.06, 0.94); }
        }
        @keyframes doraLift {
          0%, 100% { transform: rotate(-6deg) scale(1.06); }
          50% { transform: rotate(6deg) scale(1.08); }
        }
        @keyframes doraLand {
          0% { transform: scale(0.92, 1.1) translateY(-10px); }
          45% { transform: scale(1.18, 0.82) translateY(4px); }
          75% { transform: scale(0.96, 1.05) translateY(-3px); }
          100% { transform: scale(1, 1) translateY(0); }
        }
        @keyframes doraHungry {
          0%, 100% { transform: translateX(0) rotate(0deg); }
          25% { transform: translateX(-2px) rotate(-1.5deg); }
          75% { transform: translateX(2px) rotate(1.5deg); }
        }
        @keyframes floatUpFade {
          0% { opacity: 1; transform: translate(-50%, 0) scale(0.9); }
          100% { opacity: 0; transform: translate(-50%, -36px) scale(1.15); }
        }
        .dora-idle { animation: doraIdle 2.6s ease-in-out infinite; }
        .dora-poke { animation: doraPoke 0.75s cubic-bezier(.36,.07,.19,.97); }
        .dora-eat { animation: doraEat 0.9s ease-in-out; }
        .dora-lift { animation: doraLift 0.7s ease-in-out infinite; }
        .dora-land { animation: doraLand 0.55s ease-out; }
        .dora-hungry { animation: doraHungry 1.4s ease-in-out infinite; }
        .dora-float { animation: floatUpFade 1s ease-out forwards; }
      `}</style>

      {/* Status Bars */}
      <div className="grid w-full grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-900/90 p-3.5 sm:grid-cols-3">
        <div>
          <div className="mb-1 flex justify-between text-xs text-slate-300">
            <span>🥯 Độ no</span>
            <span className="font-mono font-bold text-amber-300">
              {hunger}%
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-amber-400 transition-all"
              style={{ width: `${hunger}%` }}
            />
          </div>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-xs text-slate-300">
            <span>💙 Độ vui</span>
            <span className="font-mono font-bold text-sky-300">
              {happiness}%
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-sky-400 transition-all"
              style={{ width: `${happiness}%` }}
            />
          </div>
        </div>

        <div className="col-span-2 flex items-center justify-end sm:col-span-1">
          <button
            type="button"
            onClick={handleFeedDorayaki}
            disabled={dorayakiFly}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 shadow transition hover:bg-amber-400 active:scale-95 disabled:opacity-60 sm:w-auto"
          >
            <img
              src="/doraemon/dorayaki.png"
              alt="Bánh rán"
              className="h-5 w-5 object-contain"
            />
            Cho ăn Bánh Rán
          </button>
        </div>
      </div>

      {/* Interactive Room Stage (Nobita's House) */}
      <div
        ref={stageRef}
        className="relative w-full aspect-[16/10] overflow-hidden rounded-2xl border-2 border-slate-700 shadow-2xl select-none touch-none"
      >
        <img
          src="/doraemon/nobita-house.jpg"
          alt="Phòng nhà Nobita"
          className="h-full w-full object-cover pointer-events-none"
        />

        {/* Floor Shadow */}
        <div
          className="pointer-events-none absolute -translate-x-1/2 rounded-full bg-black/35 blur-xs transition-all duration-300"
          style={{
            left: `${pos.x}%`,
            top: `${FLOOR_Y + 13}%`,
            width: isLifted ? '80px' : '120px',
            height: isLifted ? '14px' : '22px',
            opacity: isLifted ? 0.35 : 0.7,
          }}
        />

        {/* Speech Bubble */}
        {speech !== '...' && (
          <div
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full rounded-2xl border border-sky-300/60 bg-white/95 px-3.5 py-2 text-center text-xs sm:text-sm font-semibold text-slate-900 shadow-lg transition-all"
            style={{
              left: `${Math.min(78, Math.max(22, pos.x))}%`,
              top: `${Math.max(18, pos.y - 23)}%`,
              maxWidth: '240px',
            }}
          >
            {speech}
          </div>
        )}

        {/* Flying Dorayaki */}
        {dorayakiFly && (
          <img
            src="/doraemon/dorayaki.png"
            alt="Dorayaki"
            className="pointer-events-none absolute z-20 h-14 w-14 -translate-x-1/2 -translate-y-1/2 animate-spin object-contain transition-all duration-300"
            style={{
              left: `${pos.x}%`,
              top: `${pos.y}%`,
            }}
          />
        )}

        {/* Doraemon Character (Draggable & Clickable with Keyframe Animations) */}
        <div
          onPointerDown={handlePetPointerDown}
          onPointerMove={handlePetPointerMove}
          onPointerUp={handlePetPointerUp}
          onPointerCancel={handlePetPointerUp}
          style={{
            left: `${pos.x}%`,
            top: `${pos.y}%`,
          }}
          className={`absolute z-10 -translate-x-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing ${
            isLifted ? '' : 'transition-all duration-300 ease-out'
          }`}
        >
          <div className={`relative ${animClass}`}>
            <img
              src="/doraemon/pet.png"
              alt="Doraemon"
              className="h-32 w-32 object-contain drop-shadow-xl sm:h-44 sm:w-44 pointer-events-none"
            />

            {/* Animated Reaction Badges on Character */}
            {bellRing && (
              <span className="pointer-events-none absolute top-[45%] left-1/2 -translate-x-1/2 animate-ping text-lg">
                🔔
              </span>
            )}
            {reaction === 'eat' && (
              <span className="pointer-events-none absolute -top-2 right-2 animate-bounce text-xl">
                😋
              </span>
            )}
            {reaction === 'lift' && (
              <span className="pointer-events-none absolute -top-2 left-2 animate-pulse text-xl">
                💦
              </span>
            )}
            {reaction === 'hungry' && (
              <span className="pointer-events-none absolute -top-2 right-2 animate-pulse text-lg">
                💭🥯
              </span>
            )}
          </div>
        </div>

        {/* Floating Effects */}
        {effects.map((ef) => (
          <span
            key={ef.id}
            className="dora-float pointer-events-none absolute z-30 rounded-full bg-slate-950/80 px-2.5 py-1 text-xs font-bold text-amber-300 shadow"
            style={{ left: `${ef.x}%`, top: `${ef.y}%` }}
          >
            {ef.text}
          </span>
        ))}
      </div>

      <p className="text-center text-xs text-slate-400">
        Mẹo: Chạm vào Doraemon để xem phản ứng nhún nhảy &amp; rung chuông, kéo
        lên để nhấc bổng lắc lư, hoặc cho ăn bánh rán!
      </p>
    </div>
  );
}
