import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { findRoomByCode, updateRoomState } from '@/lib/rooms';
import { buildInitialRoomState } from '@/lib/roomInitialState';

export async function POST(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
    }

    const { code } = await context.params;
    const room = await findRoomByCode(code);
    if (!room) {
      return NextResponse.json(
        { error: 'Không tìm thấy phòng.' },
        { status: 404 }
      );
    }

    if (room.hostId !== user.id && room.guestId !== user.id) {
      return NextResponse.json(
        { error: 'Bạn không thuộc phòng này.' },
        { status: 403 }
      );
    }

    // Swap player colors after each match!
    const nextHostColor =
      room.hostColor === 'primary' ? 'secondary' : 'primary';
    const nextFirstTurn: 'host' | 'guest' =
      nextHostColor === 'primary' ? 'host' : 'guest';

    const initialState = buildInitialRoomState(room.gameType);

    const updated = await updateRoomState({
      code: room.code,
      state: initialState,
      turn: nextFirstTurn,
      status: room.guestId ? 'playing' : 'waiting',
      winner: null,
      hostColor: nextHostColor,
    });

    return NextResponse.json({ room: updated });
  } catch (error) {
    console.error('Reset room error:', error);
    return NextResponse.json(
      { error: 'Không thể tạo ván mới.' },
      { status: 500 }
    );
  }
}
