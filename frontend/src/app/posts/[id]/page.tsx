'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Author, PostImage } from '@/components/PostCard';
import { useSession } from '@/components/Session';
import { api, errorMessage, profilePath } from '@/lib/api';
import { useResource } from '@/lib/use-resource';
import type { Comment, Post } from '@/types';

export default function PostPage() {
  const { id } = useParams<{ id: string }>();
  const path = '/posts/' + encodeURIComponent(id);
  const post = useResource<Post>(path);
  const comments = useResource<Comment[]>(path + '/comments');
  const router = useRouter();
  const { user } = useSession();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function mutate(
    url: string,
    method: 'POST' | 'PATCH' | 'DELETE',
    onSuccess: () => void,
    content?: string,
  ) {
    setBusy(true);
    setError('');
    try {
      await api(url, { method, body: content === undefined ? undefined : JSON.stringify({ content }) });
      onSuccess();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  function submitContent(event: FormEvent<HTMLFormElement>, isEdit: boolean) {
    event.preventDefault();
    const form = event.currentTarget;
    const content = String(new FormData(form).get('content') ?? '').trim();
    if (isEdit) {
      void mutate(path, 'PATCH', () => { post.refresh(); setEditing(false); }, content);
    } else {
      void mutate(path + '/comments', 'POST', () => { form.reset(); comments.refresh(); }, content);
    }
  }

  const current = post.data;
  return (
    <div className="stack">
      <Link href="/" className="link small w-fit">← 피드</Link>
      <h1 className="sr-only">게시글</h1>
      {post.loading && !current && <p className="note" role="status">게시글을 불러오는 중…</p>}
      {post.error && <p className="error" role="alert">{post.error}</p>}
      {current && <>
        <article className="panel stack">
          <Author post={current} />
          {current.imageUrl && <PostImage src={current.imageUrl} nickname={current.author.nickname} />}
          {editing ? <form className="stack" onSubmit={(event) => submitContent(event, true)}>
            <label><span className="label">게시글 내용</span><textarea className="field" name="content" defaultValue={current.content} maxLength={4000} rows={4} required={!current.imageUrl} /></label>
            <div className="row">
              <button type="submit" className="primary" disabled={busy}>저장</button>
              <button type="button" className="secondary" disabled={busy} onClick={() => setEditing(false)}>취소</button>
            </div>
          </form> : <>
            {current.content && <p className="content">{current.content}</p>}
            {user?.id === current.authorId && <div className="row">
              <button type="button" className="secondary" disabled={busy} onClick={() => setEditing(true)}>수정</button>
              <button type="button" className="secondary" disabled={busy} onClick={() => {
                if (window.confirm('이 게시글을 삭제할까요?')) void mutate(path, 'DELETE', () => router.push('/'));
              }}>게시글 삭제</button>
            </div>}
          </>}
        </article>
        {error && <p className="error" role="alert">{error}</p>}
        <section className="panel stack" aria-labelledby="comments">
          <h2 className="font-bold" id="comments">댓글</h2>
          {comments.loading && !comments.data && <p className="subtle small" role="status">댓글을 불러오는 중…</p>}
          {comments.error && <p className="error" role="alert">{comments.error}</p>}
          {comments.data && (comments.data.length ? (
            <ul className="divided">
              {comments.data.map((comment) => <li key={comment.id} className="stack">
                <div className="row split">
                  <Link className="link small font-bold" href={profilePath(comment.author.nickname)}>{comment.author.nickname}</Link>
                  {user?.id === comment.author.id && <button type="button" className="link small" disabled={busy}
                    onClick={() => {
                      if (window.confirm('이 댓글을 삭제할까요?')) void mutate('/comments/' + comment.id, 'DELETE', comments.refresh);
                    }}>댓글 삭제</button>}
                </div>
                <p className="content small">{comment.content}</p>
              </li>)}
            </ul>
          ) : <p className="subtle small">아직 댓글이 없습니다.</p>)}
          {user ? <form className="stack" onSubmit={(event) => submitContent(event, false)}>
            <label className="sr-only" htmlFor="comment">댓글 내용</label>
            <textarea id="comment" name="content" className="field" rows={2} maxLength={500} required placeholder="댓글을 남겨보세요…" />
            <button type="submit" className="primary justify-self-start" disabled={busy}>댓글 등록</button>
          </form> : <p className="small"><Link href="/login" className="link">로그인</Link> 후 댓글을 남길 수 있습니다.</p>}
        </section>
      </>}
    </div>
  );
}
