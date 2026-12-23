import { NextResponse } from 'next/server';
import { Chess } from 'chess.js';
import { getSessionUser } from '@/lib/auth';
import { createRoom, type RoomGameType } from '@/lib/rooms';
import { createInitialBoard } from '@/lib/xiangqi';

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
    }

    const body = (await request.json()) as { gameType?: string };
    if (body.gameType !== 'chess' && body.gameType !== 'xiangqi') {
      return NextResponse.json(
        { error: 'Loại game không hợp lệ.' },
        { status: 400 }
      );
    }

    const gameType = body.gameType as RoomGameType;
    const initialState =
      gameType === 'chess'
        ? JSON.stringify({ fen: new Chess().fen(), lastMove: null })
        : JSON.stringify({
            board: createInitialBoard(),
            turn: 'r',
            lastMove: null,
          });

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
