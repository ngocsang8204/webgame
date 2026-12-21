'use client';

import { useEffect, useRef } from 'react';
import type * as Phaser from 'phaser';
import type { GameId } from '@/types/game';
import { createPhaserGame } from '@/game/main';

interface PhaserGameProps {
  gameId: GameId;
}

export default function PhaserGame({ gameId }: PhaserGameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const game = createPhaserGame(containerRef.current, gameId);
    gameRef.current = game;

    return () => {
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, [gameId]);

  return (
    <div
      ref={containerRef}
      className="w-full max-w-[800px] aspect-[4/3] overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-2xl touch-none select-none"
    />
  );
}
