import { Events } from 'phaser';
import type { GameId } from '@/types/game';

export const GAME_EVENTS = {
  SCORE_UPDATED: 'score-updated',
  GAME_OVER: 'game-over',
  RESET_GAME: 'reset-game',
  INPUT_ACTION: 'input-action',
} as const;

export type InputAction =
  | 'UP'
  | 'DOWN'
  | 'LEFT'
  | 'RIGHT'
  | 'FLAP'
  | 'JUMP'
  | 'DUCK_START'
  | 'DUCK_END';

export interface GameOverPayload {
  gameId: GameId;
  score: number;
}

export const EventBus = new Events.EventEmitter();
