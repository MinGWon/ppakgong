'use client';
import { useState, useEffect } from 'react';
import styles from './login.module.css';

export default function Login() {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [deviceNumber, setDeviceNumber] = useState('');
  const [authCode, setAuthCode] = useState('');

  useEffect(() => {
    // Listen for OAuth callback message from popup
    const handleMessage = (event) => {
      // Verify origin for security
      const allowedOrigin = process.env.NEXT_PUBLIC_BASE_URL || window.location.origin;
      if (event.origin !== allowedOrigin) return;
      
      if (event.data.type === 'oauth-success') {
        // Redirect to home after successful auth
        window.location.href = '/';
      } else if (event.data.type === 'oauth-error') {
        alert('인증에 실패했습니다: ' + (event.data.error || '알 수 없는 오류'));
        setIsLoading(false);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage('');

    if (!deviceNumber.trim() || !authCode.trim()) {
      setErrorMessage('기기번호와 인가코드를 모두 입력해주세요.');
      setIsLoading(false);
      return;
    }

    try {
      const apiUrl = 'https://samsquare.2check.io/api/device/verify';
      
      console.log('=== 인증 요청 시작 ===');
      console.log('요청 URL:', apiUrl);
      console.log('기기번호:', deviceNumber.trim());
      console.log('인가코드:', authCode.trim().toUpperCase());

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          deviceNumber: deviceNumber.trim(),
          authCode: authCode.trim().toUpperCase(),
        }),
      });

      console.log('응답 상태:', response.status);
      console.log('응답 헤더 Content-Type:', response.headers.get('content-type'));

      const responseText = await response.text();
      console.log('응답 원본:', responseText.substring(0, 200));

      let data;
      try {
        data = JSON.parse(responseText);
      } catch (parseError) {
        console.error('JSON 파싱 실패:', parseError);
        console.error('응답 전체 내용:', responseText);
        setErrorMessage(`서버 응답 오류: JSON 파싱 실패 (상태: ${response.status})`);
        setIsLoading(false);
        return;
      }

      console.log('파싱된 데이터:', data);

      if (response.ok && data.success) {
        console.log('✅ 인증 성공');
        
        localStorage.setItem('deviceInfo', JSON.stringify(data.device));
        if (data.token) {
          localStorage.setItem('deviceToken', data.token);
          console.log('토큰 저장 완료');
        }
        
        // 서버 쿠키에도 저장
        try {
          await fetch('/api/auth/device/set', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              device: data.device,
              token: data.token,
            }),
          });
          console.log('✅ 서버 쿠키 설정 완료');
        } catch (cookieError) {
          console.error('쿠키 설정 실패:', cookieError);
        }
        
        window.location.href = '/';
      } else {
        console.error('❌ 인증 실패:', data.error);
        setErrorMessage(data.error || '인증에 실패했습니다.');
        setIsLoading(false);
      }
    } catch (error) {
      console.error('=== 요청 중 오류 발생 ===');
      console.error('오류 타입:', error.name);
      console.error('오류 메시지:', error.message);
      console.error('오류 스택:', error.stack);
      setErrorMessage(`서버 연결 실패: ${error.message}`);
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.loginContainer}>
      <div className={styles.loginBox}>
        <div className={styles.logo}>🔐</div>
        <h1 className={styles.title}>출석 체크 시스템</h1>
        <p className={styles.subtitle}>기기 인증이 필요합니다</p>
        
        {errorMessage && (
          <div className={styles.errorMessage}>
            {errorMessage}
          </div>
        )}
        
        <form onSubmit={handleLogin} className={styles.loginForm}>
          <div className={styles.inputGroup}>
            <label htmlFor="deviceNumber" className={styles.inputLabel}>
              기기번호
            </label>
            <input
              type="text"
              id="deviceNumber"
              value={deviceNumber}
              onChange={(e) => setDeviceNumber(e.target.value)}
              placeholder="예: DEV-001"
              className={styles.input}
              disabled={isLoading}
              autoComplete="off"
            />
          </div>
          
          <div className={styles.inputGroup}>
            <label htmlFor="authCode" className={styles.inputLabel}>
              인가코드
            </label>
            <input
              type="text"
              id="authCode"
              value={authCode}
              onChange={(e) => setAuthCode(e.target.value.toUpperCase())}
              placeholder="예: A1B2C3D4"
              className={styles.input}
              disabled={isLoading}
              autoComplete="off"
              maxLength={8}
            />
          </div>
          
          <button 
            type="submit"
            className={styles.loginButton}
            disabled={isLoading}
          >
            {isLoading ? '인증 중...' : '기기 인증'}
          </button>
        </form>
        
        <p className={styles.info}>
          관리자에게 기기번호와 인가코드를 발급받으세요
        </p>
      </div>
    </div>
  );
}
