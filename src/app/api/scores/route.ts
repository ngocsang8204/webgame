import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { updateUserHighScore } from '@/lib/db';
import type { GameId } from '@/types/game';

const VALID_GAMES: GameId[] = [
  'snake',
  'flappy',
  'dino',
  'chess',
  'xiangqi',
  'tienlen',
  'quickchess',
  'anmay',
  'shogi',
  'minesweeper',
  'sudoku',
  'nonogram',
  'baucua',
  'caro',
  'checkers',
  'oanquan',
  'doraemon',
  'tamagotchi',
  'dungeon',
  'chess_extinction',
  'chess_atomic',
  'chess_3check',
  'chess_setup',
  'coganh',
  'cangua',
  'snakes_ladders',
  'battleship',
];

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
    }

    const body = (await request.json()) as {
      gameId?: string;
      score?: number;
    };

    if (!body.gameId || !VALID_GAMES.includes(body.gameId as GameId)) {
      return NextResponse.json(
        { error: 'Game không hợp lệ.' },
        { status: 400 }
      );
    }

    if (typeof body.score !== 'number' || Number.isNaN(body.score)) {
      return NextResponse.json(
        { error: 'Điểm số không hợp lệ.' },
        { status: 400 }
      );
    }

    const scores = await updateUserHighScore(
      user.id,
      body.gameId as GameId,
      body.score
    );

    if (!scores) {
      return NextResponse.json(
        { error: 'Không tìm thấy người dùng.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ scores });
  } catch (error) {
    console.error('Save score error:', error);
    return NextResponse.json(
      { error: 'Không thể lưu điểm.' },
      { status: 500 }
    );
  }
}
