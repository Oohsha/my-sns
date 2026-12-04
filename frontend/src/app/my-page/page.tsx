'use client';

import Link from 'next/link';
import { useSession } from '@/components/Session';
import { profilePath } from '@/lib/api';
import { useResource } from '@/lib/use-resource';
import type { User } from '@/types';

export default function MyPage() {
  const { user } = useSession();
  const { data, error, loading } = useResource<User & { email: string }> (user ? '/user/me' : null);
  return (
    <>
      <h1 className="heading">마이페이지</h1>
      {user === null && <p className="panel"><Link className="link" href="/login">로그인</Link> 후 내 정보를 확인할 수 있습니다.</p>}
      {(user === undefined || loading) && <p className="note" role="status">내 정보를 불러오는 중…</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {data && <section className="panel stack">
        <div className="row"><span className="avatar" aria-hidden="true">{Array.from(data.nickname)[0]}</span><h2 className="font-bold">{data.nickname}</h2></div>
        <p className="subtle">{data.email}</p>
        <Link className="link w-fit" href={profilePath(data.nickname)}>내 공개 프로필 보기</Link>
      </section>}
    </>
  );
}
