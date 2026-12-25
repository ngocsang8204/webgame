'use client';

import { useEffect, useRef, useState } from 'react';
import * as Phaser from 'phaser';
import { EventBus } from '@/game/EventBus';
import {
  DUNGEON_EVENTS,
  DungeonScene,
  HEROES,
  type DungeonHudState,
  type HeroId,
} from '@/game/scenes/DungeonScene';

type DungeonPhase = 'hero_select' | 'preparing' | 'playing' | 'victory' | 'gameover';

const ASSET_BASE = '/assets/dungen/0x72_DungeonTilesetII_v1.7/frames';

interface DungeonGameProps {
  currentScore: number;
  onScoreChange: (newScore: number) => void;
  onGameFinished: (finalScore: number) => void;
}

export default function DungeonGame({
  onScoreChange,
  onGameFinished,
}: DungeonGameProps) {
  const [phase, setPhase] = useState<DungeonPhase>('hero_select');
  const [selectedHero, setSelectedHero] = useState<HeroId>('knight_m');
  const [prepSeconds, setPrepSeconds] = useState(4);
  const [generatingFloor, setGeneratingFloor] = useState<number | null>(null);
  const [isMobilePortrait, setIsMobilePortrait] = useState(false);

  const [hud, setHud] = useState<DungeonHudState>({
    floor: 1,
    hp: 6,
    maxHp: 6,
    score: 0,
    enemiesLeft: 0,
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);

  // Detect mobile portrait orientation
  useEffect(() => {
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth;
      const smallScreen = window.innerWidth < 768;
      setIsMobilePortrait(portrait && smallScreen);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  // 4-second preparation countdown after hero selection
  useEffect(() => {
    if (phase !== 'preparing') return;
    if (prepSeconds <= 0) {
      setPhase('playing');
      return;
    }
    const t = setTimeout(() => setPrepSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, prepSeconds]);

  // Mount Phaser when playing
  useEffect(() => {
    if (phase !== 'playing' || !containerRef.current) return;

    const scene = new DungeonScene(selectedHero);
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      width: 800,
      height: 544,
      parent: containerRef.current,
      backgroundColor: '#0f172a',
      pixelArt: true,
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      physics: {
        default: 'arcade',
        arcade: {
          gravity: { x: 0, y: 0 },
          debug: false,
        },
      },
      scene: [scene],
    });
    gameRef.current = game;

    const onState = (next: DungeonHudState) => {
      setGeneratingFloor(null);
      setHud(next);
      onScoreChange(next.score);
    };
    const onGen = (nextFloor: number) => {
      setGeneratingFloor(nextFloor);
    };
    const onVictory = (finalScore: number) => {
      onScoreChange(finalScore);
      onGameFinished(finalScore);
      setPhase('victory');
    };
    const onGameOver = (finalScore: number) => {
      onScoreChange(finalScore);
      onGameFinished(finalScore);
      setPhase('gameover');
    };

    EventBus.on(DUNGEON_EVENTS.STATE_UPDATED, onState);
    EventBus.on(DUNGEON_EVENTS.GENERATING_FLOOR, onGen);
    EventBus.on(DUNGEON_EVENTS.VICTORY, onVictory);
    EventBus.on(DUNGEON_EVENTS.GAME_OVER, onGameOver);

    return () => {
      EventBus.off(DUNGEON_EVENTS.STATE_UPDATED, onState);
      EventBus.off(DUNGEON_EVENTS.GENERATING_FLOOR, onGen);
      EventBus.off(DUNGEON_EVENTS.VICTORY, onVictory);
      EventBus.off(DUNGEON_EVENTS.GAME_OVER, onGameOver);
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, [onGameFinished, onScoreChange, phase, selectedHero]);

  const handleStart = () => {
    const hero = HEROES.find((h) => h.id === selectedHero) ?? HEROES[0];
    setHud({
      floor: 1,
      hp: hero.maxHp,
      maxHp: hero.maxHp,
      score: 0,
      enemiesLeft: 0,
    });
    setPrepSeconds(4);
    setGeneratingFloor(null);
    setPhase('preparing');
  };

  const setVirtualDir = (x: number, y: number) => {
    EventBus.emit(DUNGEON_EVENTS.VIRTUAL_DIR, { x, y });
  };

  if (isMobilePortrait) {
    return (
      <div className="flex w-full max-w-[800px] flex-col items-center justify-center gap-4 rounded-2xl border border-amber-500/40 bg-slate-900 p-8 text-center shadow-2xl">
        <span className="animate-bounce text-5xl">📱🔄</span>
        <h2 className="text-xl font-bold text-amber-300">
          Vui lòng xoay ngang điện thoại
        </h2>
        <p className="text-sm text-slate-300">
          Game Hầm Ngục được thiết kế tối ưu cho màn hình ngang trên điện thoại
          để hiển thị rõ bản đồ và bộ nút điều khiển.
        </p>
      </div>
    );
  }

  if (phase === 'hero_select') {
    return (
      <div className="flex w-full max-w-[800px] flex-col items-center gap-4">
        <div className="w-full rounded-2xl border border-slate-800 bg-slate-900/95 p-6 shadow-2xl">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-amber-300">
              Chọn Anh Hùng Thám Hiểm Hầm Ngục
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Vượt qua 10 tầng bản đồ tự động sinh để giành chiến thắng!
            </p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {HEROES.map((h) => {
              const active = selectedHero === h.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setSelectedHero(h.id)}
                  className={`flex cursor-pointer flex-col items-center rounded-xl border p-4 transition ${
                    active
                      ? 'border-amber-400 bg-amber-500/20 ring-2 ring-amber-400'
                      : 'border-slate-700 bg-slate-800/80 hover:border-slate-500'
                  }`}
                >
                  <img
                    src={`${ASSET_BASE}/${h.idleFrame}`}
                    alt={h.name}
                    style={{ imageRendering: 'pixelated' }}
                    className="h-16 w-16 object-contain"
                  />
                  <span className="mt-2 text-sm font-bold text-white">
                    {h.name}
                  </span>
                  <span className="text-[11px] text-amber-300">{h.title}</span>
                  <span className="mt-1 font-mono text-[10px] text-slate-400">
                    HP: {h.maxHp} • Tốc độ: {h.speed}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={handleStart}
              className="cursor-pointer rounded-xl bg-amber-500 px-8 py-3 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-amber-400 active:scale-95"
            >
              ⚔️ Bắt đầu (Đếm ngược 4s)
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'preparing') {
    return (
      <div className="flex w-full max-w-[800px] flex-col items-center justify-center gap-4 rounded-2xl border border-amber-500/40 bg-slate-900/95 p-12 text-center shadow-2xl">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-amber-400 border-t-transparent" />
        <p className="text-lg font-bold text-amber-300">
          Đang khởi tạo bản đồ tầng 1/10 &amp; triệu hồi anh hùng...
        </p>
        <p className="font-mono text-2xl font-extrabold text-white">
          {prepSeconds}s
        </p>
      </div>
    );
  }

  const dpadBtn =
    'flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-slate-900/75 text-base font-bold text-white active:bg-amber-500 active:text-slate-950 touch-none select-none';

  return (
    <div className="flex w-full max-w-[800px] flex-col items-center gap-2">
      {/* Dungeon HUD */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2 text-xs sm:text-sm">
        <span className="font-bold text-amber-300">
          🗺️ Tầng {hud.floor} / 10
        </span>
        <span className="font-bold text-rose-400">
          ❤️ Máu: {hud.hp}/{hud.maxHp}
        </span>
        <span className="text-slate-300">👾 Quái: {hud.enemiesLeft}</span>
        <button
          type="button"
          onClick={() => setPhase('hero_select')}
          className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
        >
          Đổi Hero
        </button>
      </div>

      {/* Canvas Container + Touch Controls */}
      <div className="relative w-full max-w-[800px] aspect-[800/544] overflow-hidden rounded-xl border-2 border-slate-700 bg-slate-950 shadow-2xl select-none touch-none">
        <div ref={containerRef} className="h-full w-full" />

        {/* Generating Next Floor Overlay */}
        {generatingFloor !== null && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-slate-950/80 backdrop-blur-xs">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-amber-400 border-t-transparent" />
            <p className="text-base font-bold text-amber-300">
              Đang tự động tạo bản đồ tầng {generatingFloor}/10...
            </p>
          </div>
        )}

        {/* Touch Controls (visible on touch/landscape mobile & usable anytime) */}
        {phase === 'playing' && generatingFloor === null && (
          <>
            <div className="absolute bottom-3 left-3 z-10 flex flex-col items-center gap-1 opacity-85 lg:opacity-45 lg:hover:opacity-95">
              <button
                type="button"
                aria-label="Lên"
                onPointerDown={() => setVirtualDir(0, -1)}
                onPointerUp={() => setVirtualDir(0, 0)}
                onPointerLeave={() => setVirtualDir(0, 0)}
                onPointerCancel={() => setVirtualDir(0, 0)}
                className={dpadBtn}
              >
                ▲
              </button>
              <div className="flex gap-1">
                <button
                  type="button"
                  aria-label="Trái"
                  onPointerDown={() => setVirtualDir(-1, 0)}
                  onPointerUp={() => setVirtualDir(0, 0)}
                  onPointerLeave={() => setVirtualDir(0, 0)}
                  onPointerCancel={() => setVirtualDir(0, 0)}
                  className={dpadBtn}
                >
                  ◀
                </button>
                <button
                  type="button"
                  aria-label="Xuống"
                  onPointerDown={() => setVirtualDir(0, 1)}
                  onPointerUp={() => setVirtualDir(0, 0)}
                  onPointerLeave={() => setVirtualDir(0, 0)}
                  onPointerCancel={() => setVirtualDir(0, 0)}
                  className={dpadBtn}
                >
                  ▼
                </button>
                <button
                  type="button"
                  aria-label="Phải"
                  onPointerDown={() => setVirtualDir(1, 0)}
                  onPointerUp={() => setVirtualDir(0, 0)}
                  onPointerLeave={() => setVirtualDir(0, 0)}
                  onPointerCancel={() => setVirtualDir(0, 0)}
                  className={dpadBtn}
                >
                  ▶
                </button>
              </div>
            </div>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                EventBus.emit(DUNGEON_EVENTS.VIRTUAL_ATTACK);
              }}
              className="absolute right-4 bottom-5 z-10 flex h-16 w-16 cursor-pointer items-center justify-center rounded-full border-2 border-amber-400/80 bg-rose-600/85 text-2xl shadow-xl active:scale-90 touch-none select-none opacity-90 lg:opacity-60 lg:hover:opacity-100"
            >
              ⚔️
            </button>
          </>
        )}

        {/* Victory / Game Over Overlay */}
        {(phase === 'victory' || phase === 'gameover') && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 text-center shadow-2xl">
              <p className="text-2xl font-extrabold text-amber-300">
                {phase === 'victory'
                  ? '🏆 CHIẾN THẮNG!'
                  : '💀 BẠN ĐÃ NGÃ XUỐNG'}
              </p>
              <p className="mt-2 text-sm text-slate-300">
                {phase === 'victory'
                  ? `Chúc mừng! Bạn đã vượt qua cả 10/10 tầng hầm ngục!`
                  : `Bạn đã dừng chân ở tầng ${hud.floor}/10.`}
              </p>
              <p className="mt-1 font-mono text-base font-bold text-emerald-400">
                Tổng điểm: {hud.score}
              </p>
              <button
                type="button"
                onClick={() => setPhase('hero_select')}
                className="mt-4 cursor-pointer rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
              >
                Chọn Hero &amp; Chơi lại
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="text-center text-xs text-slate-400">
        Máy tính: WASD / Phím mũi tên để di chuyển, Space để tấn công • Điện
        thoại: Xoay ngang &amp; dùng phím ảo trên màn hình
      </p>
    </div>
  );
}
