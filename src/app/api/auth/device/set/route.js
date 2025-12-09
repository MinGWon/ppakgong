import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function POST(request) {
  try {
    const { device, token } = await request.json();

    if (!device || !token) {
      return NextResponse.json(
        { error: '기기 정보와 토큰이 필요합니다.' },
        { status: 400 }
      );
    }

    const cookieStore = await cookies();
    
    // 쿠키에 인증 정보 저장
    cookieStore.set('device_authenticated', 'true', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30, // 30일
      path: '/',
    });

    cookieStore.set('device_id', device.id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30,
      path: '/',
    });

    cookieStore.set('device_number', device.deviceNumber, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30,
      path: '/',
    });

    cookieStore.set('device_name', device.name || 'Unknown Device', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30,
      path: '/',
    });

    cookieStore.set('device_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24, // 24시간
      path: '/',
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Set device cookie error:', error);
    return NextResponse.json(
      { error: '쿠키 설정에 실패했습니다.' },
      { status: 500 }
    );
  }
}
