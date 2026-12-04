'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { useSession } from './Session';

export default function Header() {
  const { user, setUser } = useSession();
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    setError('');
    try {
      await api('/auth/logout', { method: 'POST' });
      setUser(null);
      router.push('/login');
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <header className="top">
      <nav className="nav" aria-label="주 메뉴">
        <Link className="brand" href="/">My SNS</Link>
        <div className="nav-items">
          {user ? <>
            <Link href="/explore">탐색</Link>
            <Link href="/my-page">마이페이지</Link>
            <button type="button" onClick={logout} disabled={busy}>로그아웃</button>
          </> : <>
            <Link href="/login">로그인</Link>
            <Link href="/signup">회원가입</Link>
          </>}
        </div>
      </nav>
      {error && <p className="error small text-center" role="alert">{error}</p>}
    </header>
  );
}
