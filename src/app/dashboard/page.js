'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import Image from "next/image";
import styles from "../page.module.css";
import { useRouter } from 'next/navigation';

export default function Dashboard() {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [users, setUsers] = useState([]);
  const [dCounter, setDCounter] = useState(0);
  const [dCounter2, setDCounter2] = useState(0); // 두 번째 D-day 상태 추가
  const [isScanning, setIsScanning] = useState(false);
  const [attendanceStatus, setAttendanceStatus] = useState(null);
  const [waitingForUserId, setWaitingForUserId] = useState(false);
  const waitingForUserIdRef = useRef(false);
  const [deviceInfo, setDeviceInfo] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const router = useRouter();
  const [clickCount, setClickCount] = useState(0);
  const clickTimerRef = useRef(null);
  const attendanceTimerRef = useRef(null);
  const notFoundTimerRef = useRef(null);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const inputRef = useRef(null);
  const inputBufferRef = useRef('');
  const [notFoundStatus, setNotFoundStatus] = useState(false);
  const [deviceToken, setDeviceToken] = useState(null);
  const API_BASE_URL = 'https://samsquare.2check.io';

  // Check device authentication
  useEffect(() => {
    const checkAuth = async () => {
      try {
        // 먼저 localStorage에서 토큰과 기기 정보 확인
        const token = localStorage.getItem('deviceToken');
        const deviceInfoStr = localStorage.getItem('deviceInfo');
        
        console.log('=== 인증 확인 시작 ===');
        console.log('localStorage 토큰:', token ? '존재' : '없음');
        console.log('localStorage 기기정보:', deviceInfoStr ? '존재' : '없음');

        if (token && deviceInfoStr) {
          // localStorage에 인증 정보가 있으면 바로 사용
          const deviceInfoData = JSON.parse(deviceInfoStr);
          setDeviceToken(token);
          setDeviceInfo({
            authenticated: true,
            device: deviceInfoData,
            deviceName: deviceInfoData.name,
          });
          console.log('✅ localStorage에서 인증 정보 로드 완료');
          
          // 서버에서 현재 출석 상태 로드
          await loadAttendanceStatus(token);
          setIsAuthLoading(false);
          return;
        }

        // localStorage에 없으면 서버 쿠키 확인
        console.log('localStorage 정보 없음, 서버 쿠키 확인 중...');
        const response = await fetch('/api/auth/device');
        const data = await response.json();
        
        console.log('서버 쿠키 응답:', data);
        
        if (data.authenticated) {
          setDeviceInfo(data);
          // 쿠키에서 토큰 가져오기 (없으면 재로그인 필요)
          const cookieToken = localStorage.getItem('deviceToken');
          if (cookieToken) {
            setDeviceToken(cookieToken);
            await loadAttendanceStatus(cookieToken);
            console.log('✅ 서버 쿠키로 인증 완료');
          } else {
            console.warn('⚠️ 토큰이 없습니다. 재로그인 필요');
            router.push('/');
          }
        } else {
          console.log('❌ 인증되지 않음, 로그인 페이지로 이동');
          router.push('/');
        }
      } catch (error) {
        console.error('Auth check failed:', error);
        router.push('/');
      } finally {
        setIsAuthLoading(false);
      }
    };

    checkAuth();
  }, [router]);

  // Load current attendance status from server
  const loadAttendanceStatus = async (token) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/attendance/status`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        // Transform server data to local state format
        const transformedUsers = data.data.currentlyCheckedIn.map(user => ({
          id: user.fingerprintId,
          name: user.userName,
          isCheckedIn: true,
          checkInTime: new Date(user.checkInTime),
          checkOutTime: null,
          totalStudyTime: user.todayTotalStudyTime || 0
        }));
        setUsers(transformedUsers);
      } else if (response.status === 401) {
        // Token expired
        handleTokenExpired();
      }
    } catch (error) {
      console.error('Failed to load attendance status:', error);
    }
  };

  const handleTokenExpired = () => {
    alert('인증이 만료되었습니다. 다시 로그인해주세요.');
    localStorage.removeItem('deviceToken');
    localStorage.removeItem('deviceInfo');
    router.push('/');
  };

  // Update current time every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Calculate D-Counter
  useEffect(() => {
    const targetDate = new Date('2025-11-13');
    const today = new Date();
    const diffTime = targetDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    setDCounter(diffDays);

    // 두 번째 D-day 계산 (예: 2025년 말일)
    const targetDate2 = new Date('2025-12-10');
    const diffTime2 = targetDate2 - today;
    const diffDays2 = Math.ceil(diffTime2 / (1000 * 60 * 60 * 24));
    setDCounter2(diffDays2);
  }, []);

  // Handle fingerprint input - 키보드 이벤트를 document에서 직접 처리
  useEffect(() => {
    const handleKeyDown = (event) => {
      // 로그아웃 모달이 열려있으면 무시
      if (showLogoutModal) return;
      
      // 오버레이가 표시 중이면 입력 무시 (스캔 중일 때는 받아야 함)
      // attendanceStatus(입/퇴실 완료) 및 notFoundStatus(미등록) 상태에서도 입력 허용
      
      if (event.key === 'Enter') {
        const input = inputBufferRef.current.trim();
        inputBufferRef.current = '';
        
        console.log('Received input:', input);
        
        if (input === 'p') {
          // 새로운 입력(p)이 들어오면 기존 완료 모달 즉시 닫기
          if (attendanceTimerRef.current) {
            clearTimeout(attendanceTimerRef.current);
            attendanceTimerRef.current = null;
            setAttendanceStatus(null);
          }

          // 새로운 입력(p)이 들어오면 미등록 모달 즉시 닫기
          if (notFoundTimerRef.current) {
            clearTimeout(notFoundTimerRef.current);
            notFoundTimerRef.current = null;
            setNotFoundStatus(false);
          }

          console.log('Starting fingerprint scan');
          setIsScanning(true);
          setWaitingForUserId(true);
          waitingForUserIdRef.current = true;
        } else if (input === 'm' && waitingForUserIdRef.current) {
          console.log('Fingerprint not found');
          setIsScanning(false);
          setWaitingForUserId(false);
          waitingForUserIdRef.current = false;
          showNotFoundStatusFunc();
        } else if (input && !isNaN(parseInt(input)) && waitingForUserIdRef.current) {
          console.log('Processing user ID:', input);
          const fingerprintId = parseInt(input);
          setIsScanning(false);
          setWaitingForUserId(false);
          waitingForUserIdRef.current = false;
          handleAttendance(fingerprintId);
        } else {
          console.log('Ignoring input:', input);
        }
      } else if (event.key.length === 1) {
        // 단일 문자만 버퍼에 추가
        inputBufferRef.current += event.key;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showLogoutModal, notFoundStatus, users]);

  const showNotFoundStatusFunc = () => {
    if (notFoundTimerRef.current) {
      clearTimeout(notFoundTimerRef.current);
    }
    setNotFoundStatus(true);
    notFoundTimerRef.current = setTimeout(() => {
      setNotFoundStatus(false);
      notFoundTimerRef.current = null;
    }, 3000);
  };

  const handleAttendance = async (fingerprintId) => {
    console.log('=== 출석 처리 시작 ===');
    console.log('지문 ID:', fingerprintId);
    
    // 상태 대신 localStorage에서 직접 토큰 가져오기
    const token = localStorage.getItem('deviceToken');
    
    console.log('토큰 존재 여부:', token ? '있음' : '없음');
    console.log('토큰 값:', token ? token.substring(0, 20) + '...' : 'null');

    if (!token) {
      console.error('❌ 토큰이 없습니다!');
      alert('인증 토큰이 없습니다. 다시 로그인해주세요.');
      router.push('/');
      return;
    }

    const now = new Date();
    const existingUser = users.find(user => user.id === fingerprintId);
    const isCheckout = existingUser?.isCheckedIn;

    console.log('기존 사용자:', existingUser ? '있음' : '없음');
    console.log('처리 타입:', isCheckout ? '퇴실' : '입실');

    try {
      const endpoint = isCheckout ? '/api/attendance/checkout' : '/api/attendance/checkin';
      const fullUrl = `${API_BASE_URL}${endpoint}`;
      
      console.log('요청 URL:', fullUrl);
      console.log('요청 헤더 Authorization:', `Bearer ${token.substring(0, 20)}...`);

      const response = await fetch(fullUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          fingerprintId: fingerprintId,
          timestamp: now.toISOString()
        })
      });

      console.log('응답 상태:', response.status);

      if (response.status === 401) {
        console.error('❌ 토큰 만료');
        handleTokenExpired();
        return;
      }

      const data = await response.json();
      console.log('응답 데이터:', data);

      if (response.ok && data.success) {
        console.log('✅ 출석 처리 성공');
        const result = data.data;
        
        if (isCheckout) {
          // 퇴실 처리
          setUsers(prevUsers => 
            prevUsers.map(user => 
              user.id === fingerprintId 
                ? { 
                    ...user, 
                    isCheckedIn: false, 
                    checkOutTime: new Date(result.checkOutTime),
                    totalStudyTime: result.todayTotalStudyTime
                  }
                : user
            )
          );
          
          showAttendanceStatus({
            user: { name: result.userName },
            action: 'checkout',
            time: new Date(result.checkOutTime),
            studyDuration: result.studyDuration,
            totalStudyTime: result.todayTotalStudyTime
          });
        } else {
          // 입실 처리
          if (existingUser) {
            setUsers(prevUsers => 
              prevUsers.map(user => 
                user.id === fingerprintId 
                  ? { ...user, isCheckedIn: true, checkInTime: new Date(result.checkInTime) }
                  : user
              )
            );
          } else {
            const newUser = {
              id: fingerprintId,
              name: result.userName,
              isCheckedIn: true,
              checkInTime: new Date(result.checkInTime),
              checkOutTime: null,
              totalStudyTime: 0
            };
            setUsers(prevUsers => [...prevUsers, newUser]);
          }
          
          showAttendanceStatus({
            user: { name: result.userName },
            action: 'checkin',
            time: new Date(result.checkInTime)
          });
        }
      } else {
        // 에러 처리
        const errorMsg = data.error || '출석 처리에 실패했습니다.';
        console.error('Attendance error:', errorMsg);
        
        if (errorMsg.includes('등록되지 않은')) {
          showNotFoundStatusFunc();
        } else {
          alert(errorMsg);
        }
      }
    } catch (error) {
      console.error('❌ 출석 요청 실패:', error);
      alert('서버 연결에 실패했습니다.');
    }
  };

  const showAttendanceStatus = (result) => {
    if (attendanceTimerRef.current) {
      clearTimeout(attendanceTimerRef.current);
    }
    setAttendanceStatus(result);
    attendanceTimerRef.current = setTimeout(() => {
      setAttendanceStatus(null);
      attendanceTimerRef.current = null;
    }, 4000);
  };

  const calculateStudyTime = (checkIn, checkOut) => {
    return Math.floor((checkOut - checkIn) / (1000 * 60));
  };

  const formatTime = (date) => {
    return date.toLocaleTimeString('ko-KR', { 
      hour: '2-digit', 
      minute: '2-digit', 
      second: '2-digit' 
    });
  };

  const formatDuration = (minutes) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}시간 ${mins}분`;
  };

  const handleDDayClick = (e) => {
    e.stopPropagation();
    e.preventDefault();
    
    const newCount = clickCount + 1;
    console.log(`D-Day clicked ${newCount} times`);
    setClickCount(newCount);

    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current);
    }

    clickTimerRef.current = setTimeout(() => {
      console.log('Reset click count');
      setClickCount(0);
    }, 5000);

    if (newCount >= 3) {
      console.log('Opening logout modal...');
      setShowLogoutModal(true);
      setClickCount(0);
      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current);
      }
    }
  };

  const handleLogoutVerify = () => {
    // 로그아웃 전용 클라이언트 ID와 리다이렉트 URI 하드코딩
    const logoutClientId = process.env.NEXT_PUBLIC_LOGOUT_OAUTH_CLIENT_ID;
    const logoutRedirectUri = process.env.NEXT_PUBLIC_LOGOUT_OAUTH_REDIRECT_URI;

    console.log('Logout OAuth Client ID:', logoutClientId);
    console.log('Logout OAuth Redirect URI:', logoutRedirectUri);
    
    const authUrl = new URL('https://pki.2check.io/oauth/authorize');
    authUrl.searchParams.append('client_id', logoutClientId);
    authUrl.searchParams.append('redirect_uri', logoutRedirectUri);
    
    console.log('Logout auth URL:', authUrl.toString());
    
    const width = 500;
    const height = 600;
    const left = (window.screen.width - width) / 2;
    const top = (window.screen.height - height) / 2;
    
    const popup = window.open(
      authUrl.toString(),
      'logout-verify-popup',
      `width=${width},height=${height},left=${left},top=${top},popup=1,scrollbars=yes`
    );

    if (!popup) {
      alert('팝업이 차단되었습니다. 팝업을 허용해주세요.');
      return;
    }

    // Listen for verification result
    const handleMessage = (event) => {
      const allowedOrigin = ("TURBOPACK compile-time value", "https://checkclient.2check.io") || window.location.origin;
      if (event.origin !== allowedOrigin && event.origin !== window.location.origin) {
        return;
      }
      
      if (event.data.type === 'logout-verify-success') {
        console.log('Received data:', event.data);
        console.log('Device info:', deviceInfo);
        
        // Verify certificate matches
        if (
          event.data.certificateId === deviceInfo.certificateId &&
          event.data.realName === deviceInfo.deviceName &&
          event.data.ri === deviceInfo.ri
        ) {
          console.log('Certificate verified, logging out...');
          handleLogout();
        } else {
          alert('인증 정보가 일치하지 않습니다.');
          setShowLogoutModal(false);
        }
        window.removeEventListener('message', handleMessage);
      } else if (event.data.type === 'logout-verify-error') {
        alert('인증에 실패했습니다.');
        setShowLogoutModal(false);
        window.removeEventListener('message', handleMessage);
      }
    };

    window.addEventListener('message', handleMessage);
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/');
    } catch (error) {
      console.error('Logout failed:', error);
      document.cookie = 'device_auth=; path=/; max-age=0';
      router.push('/');
    }
  };

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current);
      }
      if (attendanceTimerRef.current) {
        clearTimeout(attendanceTimerRef.current);
      }
      if (notFoundTimerRef.current) {
        clearTimeout(notFoundTimerRef.current);
      }
    };
  }, []);

  if (isAuthLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.overlay}>
          <div className={styles.overlayContent}>
            <div className={styles.overlayText}>인증 확인 중...</div>
          </div>
        </div>
      </div>
    );
  }

  if (!deviceInfo) {
    return null;
  }

  return (
    <div className={styles.page}>
      {/* Scanning Overlay */}
      {isScanning && (
        <div className={styles.overlay}>
          <div className={styles.overlayBox}>
            <div className={styles.scanningIcon}>⋯</div>
            <div className={styles.overlayTitle}>지문 인식중</div>
          </div>
        </div>
      )}

      {/* Not Found Overlay */}
      {notFoundStatus && (
        <div className={styles.overlay}>
          <div className={styles.overlayBox}>
            <div className={styles.errorIcon}>✗</div>
            <div className={styles.overlayTitle}>등록되지 않은 지문</div>
            <div className={styles.overlayText}>관리자에게 문의하세요</div>
          </div>
        </div>
      )}

      {/* Attendance Status Overlay */}
      {attendanceStatus && (
        <div className={styles.overlay}>
          <div className={styles.overlayBox}>
            <div className={styles.successIcon}>✓</div>
            <div className={styles.overlayTitle}>
              {attendanceStatus.action === 'checkin' ? '입실' : '퇴실'} 완료
            </div>
            <div className={styles.overlayText}>
              {attendanceStatus.user.name}
            </div>
            <div className={styles.overlayText}>
              {formatTime(attendanceStatus.time)}
            </div>
            {attendanceStatus.action === 'checkout' && (
              <>
                <div className={styles.overlayText}>
                  공부시간: {formatDuration(attendanceStatus.studyDuration)}
                </div>
                <div className={styles.overlayText}>
                  오늘 총 공부시간: {formatDuration(attendanceStatus.totalStudyTime)}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Logout Modal */}
      {showLogoutModal && (
        <div className={styles.overlay}>
          <div className={styles.modal}>
            <h2 className={styles.modalTitle}>로그아웃</h2>
            <p className={styles.modalDescription}>
              로그아웃하려면 인증서로 본인 확인이 필요합니다.
            </p>
            <div className={styles.modalActions}>
              <button 
                onClick={handleLogoutVerify}
                className={styles.modalButton}
              >
                인증서 로그인
              </button>
              <button 
                onClick={() => setShowLogoutModal(false)}
                className={styles.modalButtonSecondary}
              >
                취소
              </button>
            </div>
          </div>
        </div>
      )}

      <div className={styles.container}>
        {/* Header Section */}
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={styles.headerTop}>
              <span className={styles.date}>
                {currentTime.toLocaleDateString('ko-KR', {
                  month: 'long',
                  day: 'numeric',
                  weekday: 'short'
                })}
              </span>
              {deviceInfo && (
                <span className={styles.deviceBadge}>
                  {deviceInfo.deviceName}
                </span>
              )}
            </div>
            
            <h1 className={styles.timeDisplay}>
              {formatTime(currentTime)}
            </h1>
          </div>

          <div className={styles.headerRight}>
            <button 
              className={styles.dDayWidget} 
              onClick={handleDDayClick}
              type="button"
            >
              <div className={styles.dDayContent}>
                <span className={styles.dDayLabel}>2026학년도 대학수학능력시험</span>
                <span className={styles.dDayValue}>
                  D{dCounter > 0 ? `-${dCounter}` : dCounter === 0 ? '-Day' : `+${Math.abs(dCounter)}`}
                </span>
              </div>
            </button>
            
            {/* 두 번째 D-day 위젯 추가 */}
            <button 
              className={styles.dDayWidget} 
              type="button"
            >
              <div className={styles.dDayContent}>
                <span className={styles.dDayLabel}>2025학년도 2학기 2차고사</span>
                <span className={styles.dDayValue}>
                  D{dCounter2 > 0 ? `-${dCounter2}` : dCounter2 === 0 ? '-Day' : `+${Math.abs(dCounter2)}`}
                </span>
              </div>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className={styles.mainContent}>
          <div className={styles.contentContainer}>
            {/* Active Users Section */}
            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>지금 공부 중</h2>
                <span className={styles.countBadge}>
                  {users.filter(user => user.isCheckedIn).length}명
                </span>
              </div>
              
              {users.filter(user => user.isCheckedIn).length > 0 ? (
                <div className={styles.cardGrid}>
                  {users.filter(user => user.isCheckedIn).map(user => (
                    <div key={user.id} className={styles.userCard}>
                      <div className={styles.cardHeader}>
                        <div className={styles.avatar}>
                          {user.name.charAt(user.name.length - 1)}
                        </div>
                        <div className={styles.statusDot} />
                      </div>
                      <div className={styles.cardBody}>
                        <div className={styles.userName}>{user.name}</div>
                        <div className={styles.studyTime}>
                          {formatDuration(
                            user.totalStudyTime + 
                            calculateStudyTime(user.checkInTime, currentTime)
                          )}째
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={styles.emptyState} style={{ flex: 1, height: 'auto' }}>
                  <span className={styles.emptyEmoji}>💤</span>
                  <p>아직 입실한 사람이 없어요</p>
                </div>
              )}
            </section>

            {/* Recent History Section */}
            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>최근 다녀감</h2>
              </div>
              
              <div className={styles.cardGrid}>
                {users.filter(user => !user.isCheckedIn && user.checkOutTime).length > 0 ? (
                  users
                    .filter(user => !user.isCheckedIn && user.checkOutTime)
                    .slice(-5)
                    .map(user => (
                      <div key={`${user.id}-out`} className={styles.userCard}>
                        <div className={styles.cardHeader}>
                          <div className={styles.avatar} style={{ color: '#8b95a1' }}>
                            {user.name.charAt(user.name.length - 1)}
                          </div>
                        </div>
                        <div className={styles.cardBody}>
                          <div className={styles.userName}>{user.name}</div>
                          <div className={styles.studyTime}>
                            {formatTime(user.checkOutTime)} 퇴실
                          </div>
                          <div className={styles.studyTime} style={{ color: '#3182f6', fontSize: '13px' }}>
                            오늘 총 {formatDuration(user.totalStudyTime)}
                          </div>
                        </div>
                      </div>
                    ))
                ) : (
                  <div className={styles.emptyStateSmall}>
                    <span className={styles.emptyEmoji}>🍃</span>
                    <p>최근 기록이 없습니다</p>
                  </div>
                )}
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
