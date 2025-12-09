import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const isAuthenticated = cookieStore.get('device_authenticated')?.value === 'true';
    const deviceId = cookieStore.get('device_id')?.value;
    const deviceNumber = cookieStore.get('device_number')?.value;
    const deviceName = cookieStore.get('device_name')?.value;

    if (isAuthenticated && deviceId) {
      return NextResponse.json({
        authenticated: true,
        device: {
          id: deviceId,
          deviceNumber: deviceNumber,
          name: deviceName,
        },
        deviceName: deviceName, // 대시보드 표시용
      });
    }

    return NextResponse.json({ authenticated: false });
  } catch (error) {
    console.error('Auth check error:', error);
    return NextResponse.json({ authenticated: false });
  }
}
