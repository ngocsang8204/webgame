import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { findRoomByCode } from '@/lib/rooms';

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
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

  return NextResponse.json({ room });
}
