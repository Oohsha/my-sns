'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { User } from '@/types';
import { useSession } from './Session';

export default function AuthForm({ signup, confirmation }: { signup: boolean; confirmation?: string }) {
  const { setUser } = useSession();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const body = JSON.stringify(Object.fromEntries(new FormData(event.currentTarget)));
    try {
      if (signup) {
        const result = await api<{ checkEmail: boolean }>('/auth/signup', { method: 'POST', body });
        if (result.checkEmail) {
          router.push('/login?confirmation=sent');
        } else {
          setUser(await api<User>('/user/me'));
          router.push('/');
        }
      } else {
        const user = await api<User>('/auth/login', { method: 'POST', body });
        setUser(user);
        router.push('/');
      }
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const title = signup ? '회원가입' : '로그인';
  return (
    <section className="panel auth">
      <h1 className="heading">{title}</h1>
      {confirmation === 'sent' && <p className="subtle small mb-4" role="status">가입 이메일의 확인 링크를 열어주세요.</p>}
      {confirmation === 'failed' && <p className="error small mb-4" role="alert">이메일 확인 링크가 만료됐거나 이미 사용되었습니다.</p>}
      <form onSubmit={submit} className="stack">
        {signup && <label><span className="label">닉네임</span><input className="field" name="nickname" autoComplete="nickname" minLength={2} maxLength={24} required /></label>}
        <label><span className="label">이메일</span><input className="field" name="email" type="email" autoComplete="username" maxLength={254} required /></label>
        <label><span className="label">비밀번호</span><input className="field" name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 8 : undefined} maxLength={128} required /></label>
        {error && <p className="error small" role="alert">{error}</p>}
        <button className="primary" type="submit" disabled={busy}>{busy ? '처리 중…' : title}</button>
      </form>
      <p className="mt-4 small">
        <Link className="link" href={signup ? '/login' : '/signup'}>{signup ? '이미 계정이 있어요' : '새 계정 만들기'}</Link>
      </p>
    </section>
  );
}
