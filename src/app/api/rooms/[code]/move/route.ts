import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  findRoomByCode,
  updateRoomState,
  type RoomStatus,
  type RoomWinner,
} from '@/lib/rooms';

export async function POST(
  request: Request,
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

    const role =
      room.hostId === user.id
        ? 'host'
        : room.guestId === user.id
          ? 'guest'
          : null;

    if (!role) {
      return NextResponse.json(
        { error: 'Bạn không thuộc phòng này.' },
        { status: 403 }
      );
    }

    if (room.status !== 'playing') {
      return NextResponse.json(
        { error: 'Trận đấu chưa bắt đầu hoặc đã kết thúc.' },
        { status: 409 }
      );
    }

    if (room.turn !== role) {
      return NextResponse.json(
        { error: 'Chưa tới lượt của bạn.' },
        { status: 409 }
      );
    }

    const body = (await request.json()) as {
      state?: string;
      status?: RoomStatus;
      winner?: RoomWinner;
    };

    if (!body.state || typeof body.state !== 'string') {
      return NextResponse.json(
        { error: 'Trạng thái bàn cờ không hợp lệ.' },
        { status: 400 }
      );
    }

    const nextStatus: RoomStatus =
      body.status === 'finished' ? 'finished' : 'playing';
    const nextTurn: 'host' | 'guest' = role === 'host' ? 'guest' : 'host';
    const nextWinner: RoomWinner =
      nextStatus === 'finished' ? (body.winner ?? null) : null;

    const updated = await updateRoomState({
      code: room.code,
      state: body.state,
      turn: nextTurn,
      status: nextStatus,
      winner: nextWinner,
    });

    return NextResponse.json({ room: updated });
  } catch (error) {
    console.error('Move error:', error);
    return NextResponse.json(
      { error: 'Không thể gửi nước đi.' },
      { status: 500 }
    );
  }
}
