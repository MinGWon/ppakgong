import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function POST(request) {
  const cookieStore = await cookies();
  cookieStore.delete('device_auth');
  
  const response = NextResponse.json({ success: true });
  response.cookies.delete('device_auth');
  
  return response;
}
