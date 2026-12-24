import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { createRoom, type RoomGameType } from '@/lib/rooms';
import { buildInitialRoomState } from '@/lib/roomInitialState';

const VALID_ROOM_GAMES = new Set([
  'chess',
  'xiangqi',
  'quickchess',
  'anmay',
  'shogi',
  'baucua',
  'caro',
  'checkers',
  'oanquan',
]);

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
    }

    const body = (await request.json()) as { gameType?: string };
    if (!body.gameType || !VALID_ROOM_GAMES.has(body.gameType)) {
      return NextResponse.json(
        { error: 'Loại game không hợp lệ.' },
        { status: 400 }
      );
    }

    const gameType = body.gameType as RoomGameType;
    const initialState = buildInitialRoomState(gameType);

    const room = await createRoom({
      gameType,
      hostId: user.id,
      hostUsername: user.username,
      initialState,
    });

    return NextResponse.json({ room }, { status: 201 });
  } catch (error) {
    console.error('Create room error:', error);
    return NextResponse.json(
      { error: 'Không thể tạo phòng.' },
      { status: 500 }
    );
  }
}
