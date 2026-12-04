'use client';

import { useEffect, useRef, useState } from 'react';
import PostForm from '@/components/PostForm';
import PostCard from '@/components/PostCard';
import { useSession } from '@/components/Session';
import { api, errorMessage } from '@/lib/api';
import type { Post } from '@/types';

const limit = 10;

function Feed({ personal }: { personal: boolean }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [loaded, setLoaded] = useState('');
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState('');
  const sentinel = useRef<HTMLButtonElement>(null);
  const requestKey = revision + ':' + page;
  const loading = loaded !== requestKey;

  useEffect(() => {
    const controller = new AbortController();
    const path = personal ? '/posts/feed' : '/posts';
    api<Post[]>(path + '?page=' + page + '&limit=' + limit, { signal: controller.signal }).then(
      (data) => {
        if (controller.signal.aborted) return;
        setPosts((previous) => {
          if (page === 1) return data;
          const ids = new Set(previous.map((post) => post.id));
          return [...previous, ...data.filter((post) => !ids.has(post.id))];
        });
        setHasMore(data.length === limit);
        setError('');
        setLoaded(requestKey);
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setError(errorMessage(error));
        setLoaded(requestKey);
      },
    );
    return () => controller.abort();
  }, [page, personal, requestKey]);

  useEffect(() => {
    if (loading || !hasMore || error || !sentinel.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        setPage((value) => value + 1);
      }
    });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [loading, hasMore, error]);

  function refresh() {
    setPage(1);
    setRevision((value) => value + 1);
  }

  return (
    <div className="stack">
      {personal && <PostForm onCreated={refresh} />}
      {posts.map((post) => <PostCard key={post.id} post={post} />)}
      {loading && <p className="note" role="status">게시글을 불러오는 중…</p>}
      {!loading && !error && posts.length === 0 && <p className="note">아직 게시글이 없습니다.</p>}
      {!loading && error && <div className="panel">
        <p className="error" role="alert">{error}</p>
        <button className="secondary mt-2" type="button" onClick={() => setRevision((value) => value + 1)}>다시 시도</button>
      </div>}
      {posts.length > 0 && !loading && !error && hasMore && (
        <button ref={sentinel} className="secondary justify-self-center" type="button" onClick={() => setPage((value) => value + 1)}>게시글 더 보기</button>
      )}
    </div>
  );
}

export default function Home() {
  const { user } = useSession();
  const [selected, setSelected] = useState<'personal' | 'global'>('personal');
  const personal = Boolean(user) && selected === 'personal';

  return (
    <>
      <h1 className="sr-only">게시글 피드</h1>
      {user && <div className="tabs" aria-label="피드 선택">
        <button className="tab" aria-pressed={personal} onClick={() => setSelected('personal')}>내 피드</button>
        <button className="tab" aria-pressed={!personal} onClick={() => setSelected('global')}>전체 피드</button>
      </div>}
      {user === undefined
        ? <p className="note" role="status">피드를 준비하는 중…</p>
        : <Feed key={personal ? 'personal' : 'global'} personal={personal} />}
    </>
  );
}
