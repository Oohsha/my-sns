'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { PostImage } from '@/components/PostCard';
import { useSession } from '@/components/Session';
import { api, errorMessage } from '@/lib/api';
import { useResource } from '@/lib/use-resource';
import type { Profile } from '@/types';

export default function ProfilePage() {
  const nicknameSegment = usePathname().slice('/profile/'.length);
  const path = '/profiles/' + nicknameSegment;
  const { user } = useSession();
  const profile = useResource<Profile>(user === undefined ? null : path);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function toggle(following: boolean) {
    setBusy(true);
    setError('');
    try {
      await api(path + '/follow', { method: following ? 'DELETE' : 'POST' });
      profile.refresh();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const data = profile.data;
  if (!data) {
    return <p className={profile.error ? 'error' : 'note'} role={profile.error ? 'alert' : 'status'}>
      {profile.error ?? '프로필을 불러오는 중…'}
    </p>;
  }
  return (
    <div className="stack">
      <section className="panel stack">
        <div className="row split">
          <div className="row">
            <span className="avatar" aria-hidden="true">{Array.from(data.nickname)[0]}</span>
            <h1 className="heading !mb-0">{data.nickname}</h1>
          </div>
          {user && user.id !== data.id && (
            <button type="button" className={data.isFollowing ? 'secondary' : 'primary'} disabled={busy || profile.loading}
              onClick={() => toggle(data.isFollowing)}>{data.isFollowing ? '팔로우 취소' : '팔로우'}</button>
          )}
        </div>
        <div className="row subtle small">
          <span>팔로워 {data._count.followers}</span>
          <span>팔로잉 {data._count.following}</span>
        </div>
        {data.bio && <p className="content">{data.bio}</p>}
        {(error || profile.error) && <p className="error" role="alert">{error || profile.error}</p>}
      </section>
      <h2 className="font-bold">게시글</h2>
      {data.posts.length > 0 ? (
        <div className="stack">
          {data.posts.map((post) => (
            <Link className="panel stack" href={'/posts/' + post.id} key={post.id}>
              {post.imageUrl && <PostImage src={post.imageUrl} nickname={data.nickname} />}
              {post.content && <p className="content">{post.content}</p>}
            </Link>
          ))}
        </div>
      ) : <p className="note">아직 게시글이 없습니다.</p>}
    </div>
  );
}
