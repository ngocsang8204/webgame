'use client';

import type { GameId } from '@/types/game';
import type { InputAction } from '@/game/EventBus';

interface MobileControlsProps {
  gameId: GameId;
  onAction: (action: InputAction) => void;
}

export default function MobileControls({
  gameId,
  onAction,
}: MobileControlsProps) {
  if (gameId === 'snake') {
    const btnClass =
      'flex h-14 w-16 items-center justify-center rounded-xl border border-slate-700 bg-slate-800/90 text-xl font-bold text-slate-100 shadow-md active:scale-95 active:bg-sky-500 active:text-slate-950 touch-none select-none';

    return (
      <div className="mt-1 flex flex-col items-center gap-2 select-none touch-none">
        <button
          type="button"
          aria-label="Lên"
          onPointerDown={(e) => {
            e.preventDefault();
            onAction('UP');
          }}
          className={btnClass}
        >
          ▲
        </button>
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Trái"
            onPointerDown={(e) => {
              e.preventDefault();
              onAction('LEFT');
            }}
            className={btnClass}
          >
            ◀
          </button>
          <button
            type="button"
            aria-label="Xuống"
            onPointerDown={(e) => {
              e.preventDefault();
              onAction('DOWN');
            }}
            className={btnClass}
          >
            ▼
          </button>
          <button
            type="button"
            aria-label="Phải"
            onPointerDown={(e) => {
              e.preventDefault();
              onAction('RIGHT');
            }}
            className={btnClass}
          >
            ▶
          </button>
        </div>
        <p className="text-[11px] text-slate-500">
          Hoặc vuốt trực tiếp trên màn hình game
        </p>
      </div>
    );
  }

  if (gameId === 'flappy') {
    return (
      <div className="mt-1 w-full max-w-[800px] select-none touch-none">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onAction('FLAP');
          }}
          className="w-full rounded-2xl border border-amber-400/40 bg-amber-500/20 py-4 text-base font-bold tracking-wide text-amber-300 shadow-lg active:scale-[0.98] active:bg-amber-500 active:text-slate-950 touch-none select-none"
        >
          🐦 CHẠM ĐỂ BAY
        </button>
      </div>
    );
  }

  // Dino Runner
  return (
    <div className="mt-1 grid w-full max-w-[800px] grid-cols-2 gap-3 select-none touch-none">
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          onAction('DUCK_START');
        }}
        onPointerUp={() => onAction('DUCK_END')}
        onPointerCancel={() => onAction('DUCK_END')}
        onPointerLeave={() => onAction('DUCK_END')}
        className="rounded-2xl border border-slate-700 bg-slate-800/90 py-4 text-base font-bold text-slate-200 shadow-lg active:scale-[0.98] active:bg-slate-600 touch-none select-none"
      >
        ⬇️ GIỮ ĐỂ CÚI
      </button>

      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          onAction('JUMP');
        }}
        className="rounded-2xl border border-sky-400/40 bg-sky-500/20 py-4 text-base font-bold text-sky-300 shadow-lg active:scale-[0.98] active:bg-sky-500 active:text-slate-950 touch-none select-none"
      >
        ⬆️ NHẢY
      </button>
    </div>
  );
}
