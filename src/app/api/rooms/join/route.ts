import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { joinRoom, type RoomGameType } from '@/lib/rooms';

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
    }

    const body = (await request.json()) as {
      code?: string;
      gameType?: string;
    };

    const code = body.code?.trim() ?? '';
    if (!/^\d{4}$/.test(code)) {
      return NextResponse.json(
        { error: 'Mã phòng phải gồm đúng 4 chữ số.' },
        { status: 400 }
      );
    }

    const validRoomGames = new Set([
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
    if (!body.gameType || !validRoomGames.has(body.gameType)) {
      return NextResponse.json(
        { error: 'Loại game không hợp lệ.' },
        { status: 400 }
      );
    }

    const result = await joinRoom({
      code,
      gameType: body.gameType as RoomGameType,
      userId: user.id,
      username: user.username,
    });

    if (result.error || !result.room) {
      return NextResponse.json(
        { error: result.error ?? 'Không thể vào phòng.' },
        { status: result.statusCode ?? 400 }
      );
    }

    return NextResponse.json({ room: result.room });
  } catch (error) {
    console.error('Join room error:', error);
    return NextResponse.json(
      { error: 'Không thể vào phòng.' },
      { status: 500 }
    );
  }
}
