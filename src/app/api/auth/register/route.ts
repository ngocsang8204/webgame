import { NextResponse } from 'next/server';
import { createUser, findUserByUsername, toPublicUser } from '@/lib/db';
import { hashPassword, setSessionCookie } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      username?: string;
      password?: string;
    };

    const username = body.username?.trim() ?? '';
    const password = body.password ?? '';

    if (username.length < 3 || username.length > 24) {
      return NextResponse.json(
        { error: 'Tên đăng nhập phải từ 3 đến 24 ký tự.' },
        { status: 400 }
      );
    }

    if (!/^[a-zA-Z0-9_.-]+$/.test(username)) {
      return NextResponse.json(
        { error: 'Tên đăng nhập chỉ được chứa chữ, số và _ . -' },
        { status: 400 }
      );
    }

    if (password.length < 4) {
      return NextResponse.json(
        { error: 'Mật khẩu phải có ít nhất 4 ký tự.' },
        { status: 400 }
      );
    }

    const existing = await findUserByUsername(username);
    if (existing) {
      return NextResponse.json(
        { error: 'Tên đăng nhập đã tồn tại.' },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const user = await createUser(username, passwordHash);
    await setSessionCookie(user.id);

    return NextResponse.json({ user: toPublicUser(user) }, { status: 201 });
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json(
      { error: 'Không thể đăng ký tài khoản.' },
      { status: 500 }
    );
  }
}
