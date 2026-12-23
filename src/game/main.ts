import * as Phaser from 'phaser';
import type { GameId } from '@/types/game';
import { SnakeScene } from './scenes/SnakeScene';
import { FlappyScene } from './scenes/FlappyScene';
import { DinoScene } from './scenes/DinoScene';

const SCENE_BY_GAME: Partial<Record<GameId, typeof Phaser.Scene>> = {
  snake: SnakeScene,
  flappy: FlappyScene,
  dino: DinoScene,
};

export function createPhaserGame(
  parent: HTMLElement,
  gameId: GameId
): Phaser.Game {
  const SceneClass = SCENE_BY_GAME[gameId] ?? SnakeScene;

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    width: 800,
    height: 600,
    parent,
    backgroundColor: '#0f172a',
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
    scene: [SceneClass],
  };

  return new Phaser.Game(config);
}
