'use client';

import Link from 'next/link';
import { profilePath } from '@/lib/api';
import { useResource } from '@/lib/use-resource';
import type { User } from '@/types';

export default function ExplorePage() {
  const { data, loading, error, refresh } = useResource<User[]>('/user');
  return (
    <>
      <h1 className="heading">탐색</h1>
      {loading && <p role="status" className="note">사용자를 불러오는 중…</p>}
      {error && <div className="panel"><p role="alert" className="error">{error}</p><button className="secondary mt-2" onClick={refresh}>다시 시도</button></div>}
      {data && (data.length > 0 ? (
        <ul className="panel divided">
          {data.map((user) => <li key={user.id}>
            <Link className="row font-bold" href={profilePath(user.nickname)}>
              <span className="avatar" aria-hidden="true">{Array.from(user.nickname)[0]}</span>{user.nickname}
            </Link>
          </li>)}
        </ul>
      ) : <p className="note">아직 사용자가 없습니다.</p>)}
    </>
  );
}
