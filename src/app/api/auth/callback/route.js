import { NextResponse } from 'next/server';

export async function GET(request) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get('code');
    const error = searchParams.get('error');

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://checkclient.2check.io';

    console.log('=== OAuth Callback Start ===');
    console.log('Code:', code ? 'received' : 'missing');
    console.log('Error:', error);

    const isPopup = request.headers.get('sec-fetch-dest') === 'document' || 
                    request.headers.get('sec-fetch-mode') === 'navigate';

    if (error) {
      console.error('OAuth error received:', error);
      if (isPopup) {
        return new NextResponse(
          `<script>
            if (window.opener) {
              window.opener.postMessage({ type: 'oauth-error', error: '${error}' }, '${baseUrl}');
              window.close();
            } else {
              window.location.href = '/?error=${error}';
            }
          </script>`,
          { headers: { 'Content-Type': 'text/html' } }
        );
      }
      return NextResponse.redirect(new URL(`/?error=${error}`, baseUrl));
    }

    if (!code) {
      console.error('No code received');
      if (isPopup) {
        return new NextResponse(
          `<script>
            if (window.opener) {
              window.opener.postMessage({ type: 'oauth-error', error: 'no_code' }, '${baseUrl}');
              window.close();
            } else {
              window.location.href = '/?error=no_code';
            }
          </script>`,
          { headers: { 'Content-Type': 'text/html' } }
        );
      }
      return NextResponse.redirect(new URL('/?error=no_code', baseUrl));
    }

    // Exchange code for token (이미 사용자 정보 포함)
    const tokenParams = new URLSearchParams({
      grant_type: 'authorization_code',
      code: code,
      client_id: process.env.NEXT_PUBLIC_OAUTH_CLIENT_ID,
      client_secret: process.env.OAUTH_CLIENT_SECRET,
      redirect_uri: process.env.NEXT_PUBLIC_OAUTH_REDIRECT_URI,
    });

    console.log('Token URL:', process.env.NEXT_PUBLIC_OAUTH_TOKEN_URL);

    const tokenResponse = await fetch(process.env.NEXT_PUBLIC_OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: tokenParams,
    });

    const tokenText = await tokenResponse.text();
    console.log('Token response status:', tokenResponse.status);
    console.log('Token response:', tokenText);

    if (!tokenResponse.ok) {
      throw new Error(`Token exchange failed: ${tokenResponse.status} - ${tokenText}`);
    }

    // Token 응답에 이미 사용자 정보가 포함되어 있음
    const tokenData = JSON.parse(tokenText);
    console.log('Full token response:', tokenData);
    
    // Store device info
    const deviceInfo = {
      certificateId: tokenData.certificateId || tokenData.id,
      deviceName: tokenData.realName || tokenData.name || tokenData.username || 'Unknown Device',
      ri: tokenData.ri || tokenData.RI,
      authenticatedAt: new Date().toISOString(),
    };

    console.log('Device info created:', deviceInfo);

    // Check if this is logout verification
    const isLogoutVerify = searchParams.get('verify') === 'logout';

    if (isLogoutVerify) {
      // For logout verification, send data to parent without setting cookie
      const response = new NextResponse(
        `<!DOCTYPE html>
        <html>
        <head><title>인증 확인</title></head>
        <body>
          <script>
            try {
              if (window.opener) {
                window.opener.postMessage({ 
                  type: 'logout-verify-success',
                  certificatedId: '${deviceInfo.certificatedId}',
                  realname: '${deviceInfo.deviceName}',
                  ri: '${deviceInfo.ri}'
                }, '${baseUrl}');
                setTimeout(() => window.close(), 100);
              } else {
                window.location.href = '/dashboard';
              }
            } catch (e) {
              console.error('Verification error:', e);
              window.location.href = '/dashboard';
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
    }

    // Normal login flow
    const response = new NextResponse(
      `<!DOCTYPE html>
      <html>
      <head><title>인증 완료</title></head>
      <body>
        <script>
          try {
            document.cookie = 'device_auth=${encodeURIComponent(JSON.stringify(deviceInfo))}; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax${process.env.NODE_ENV === 'production' ? '; Secure' : ''}';
            
            if (window.opener) {
              window.opener.postMessage({ type: 'oauth-success' }, '${baseUrl}');
              setTimeout(() => window.close(), 100);
            } else {
              window.location.href = '/dashboard';
            }
          } catch (e) {
            console.error('Callback error:', e);
            window.location.href = '/?error=callback_failed';
          }
        </script>
        <p>인증 완료 중...</p>
      </body>
      </html>`,
      { 
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' } 
      }
    );

    console.log('=== OAuth Callback Success ===');
    return response;

  } catch (error) {
    console.error('=== OAuth Callback Error ===');
    console.error('Error:', error);
    console.error('Stack:', error.stack);
    
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://checkclient.2check.io';
    
    return new NextResponse(
      `<!DOCTYPE html>
      <html>
      <head><title>인증 실패</title></head>
      <body>
        <script>
          if (window.opener) {
            window.opener.postMessage({ type: 'oauth-error', error: 'auth_failed' }, '${baseUrl}');
            setTimeout(() => window.close(), 100);
          } else {
            window.location.href = '/?error=auth_failed';
          }
        </script>
        <p>인증 처리 중 오류가 발생했습니다...</p>
      </body>
      </html>`,
      { 
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' } 
      }
    );
  }
}
