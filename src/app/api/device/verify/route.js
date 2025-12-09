import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function POST(request) {
  try {
    const { deviceNumber, authCode } = await request.json();

    if (!deviceNumber || !authCode) {
      return NextResponse.json(
        { error: '기기번호와 인가코드가 필요합니다.' },
        { status: 400 }
      );
    }

    // 외부 API 서버로 인증 요청 전달
    const apiUrl = process.env.DEVICE_VERIFY_API_URL || 'https://samsquare.2check.io/api/device/verify';
    
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        deviceNumber,
        authCode,
      }),
    });

    const data = await response.json();

    if (response.ok && data.success) {
      // 인증 성공 시 쿠키에 세션 정보 저장
      const cookieStore = await cookies();
      
      cookieStore.set('device_authenticated', 'true', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 30, // 30일
        path: '/',
      });

      cookieStore.set('device_id', data.device.id, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 30,
        path: '/',
      });

      cookieStore.set('device_number', data.device.deviceNumber, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 30,
        path: '/',
      });

      if (data.token) {
        cookieStore.set('device_token', data.token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          maxAge: 60 * 60 * 24, // 24시간
          path: '/',
        });
      }

      return NextResponse.json({
        success: true,
        device: data.device,
        token: data.token,
      });
    } else {
      return NextResponse.json(
        { error: data.error || '인증에 실패했습니다.' },
        { status: response.status }
      );
    }
  } catch (error) {
    console.error('Device verify error:', error);
    return NextResponse.json(
      { error: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
