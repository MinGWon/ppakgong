import { NextResponse } from 'next/server';

export async function GET(request) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get('code');
    const error = searchParams.get('error');

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://checkclient.2check.io';

    console.log('=== Logout Verification Callback ===');
    console.log('Code:', code ? 'received' : 'missing');

    if (error) {
      console.error('OAuth error:', error);
      return new NextResponse(
        `<!DOCTYPE html>
        <html>
        <head><title>인증 실패</title></head>
        <body>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'logout-verify-error', error: '${error}' }, '${baseUrl}');
              window.close();
            }
          </script>
          <p>인증 실패...</p>
        </body>
        </html>`,
        { headers: { 'Content-Type': 'text/html' } }
      );
    }

    if (!code) {
      return new NextResponse(
        `<!DOCTYPE html>
        <html>
        <head><title>인증 실패</title></head>
        <body>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'logout-verify-error', error: 'no_code' }, '${baseUrl}');
              window.close();
            }
          </script>
          <p>인증 실패...</p>
        </body>
        </html>`,
        { headers: { 'Content-Type': 'text/html' } }
      );
    }

    // Exchange code for token
    const tokenParams = new URLSearchParams({
      grant_type: 'authorization_code',
      code: code,
      client_id: process.env.NEXT_PUBLIC_LOGOUT_OAUTH_CLIENT_ID,
      client_secret: process.env.LOGOUT_OAUTH_CLIENT_SECRET,
      redirect_uri: process.env.NEXT_PUBLIC_LOGOUT_OAUTH_REDIRECT_URI,
    });

    const tokenResponse = await fetch(process.env.NEXT_PUBLIC_OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: tokenParams,
    });

    const tokenText = await tokenResponse.text();
    console.log('Token response status:', tokenResponse.status);

    if (!tokenResponse.ok) {
      throw new Error(`Token exchange failed: ${tokenResponse.status}`);
    }

    const userInfo = JSON.parse(tokenText);
    console.log('User info received');
    
    // Send user info to parent window
    const response = new NextResponse(
      `<!DOCTYPE html>
      <html>
      <head><title>인증 완료</title></head>
      <body>
        <script>
          try {
            if (window.opener) {
              window.opener.postMessage({ 
                type: 'logout-verify-success',
                certificateId: '${userInfo.certificateId}',
                realName: '${userInfo.realName}',
                ri: '${userInfo.ri || userInfo.RI}'
              }, '${baseUrl}');
              setTimeout(() => window.close(), 100);
            }
          } catch (e) {
            console.error('Error:', e);
          }
        </script>
        <p>인증 확인 중...</p>
      </body>
      </html>`,
      { 
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' } 
      }
    );

    return response;

  } catch (error) {
    console.error('Logout verification error:', error);
    
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://checkclient.2check.io';
    
    return new NextResponse(
      `<!DOCTYPE html>
      <html>
      <head><title>인증 실패</title></head>
      <body>
        <script>
          if (window.opener) {
            window.opener.postMessage({ type: 'logout-verify-error', error: 'auth_failed' }, '${baseUrl}');
            setTimeout(() => window.close(), 100);
          }
        </script>
        <p>인증 처리 중 오류...</p>
      </body>
      </html>`,
      { 
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' } 
      }
    );
  }
}
