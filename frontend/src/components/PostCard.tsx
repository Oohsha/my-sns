import Image from 'next/image';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { profilePath } from '@/lib/api';
import type { Post } from '@/types';

const date = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' });

export function Author({ post }: { post: Post }) {
  return (
    <div className="row">
      <span className="avatar" aria-hidden="true">{Array.from(post.author.nickname)[0]}</span>
      <div>
        <Link className="font-bold" href={profilePath(post.author.nickname)}>{post.author.nickname}</Link>
        <time className="stamp" dateTime={post.createdAt} suppressHydrationWarning>{date.format(new Date(post.createdAt))}</time>
      </div>
    </div>
  );
}

export function PostImage({ src, nickname }: { src: string; nickname: string }) {
  return <Image className="post-image" src={src} alt={nickname + '님의 게시글 이미지'} width={560} height={400} unoptimized />;
}

export default function PostCard({ post }: { post: Post }) {
  const path = '/posts/' + post.id;
  return (
    <article className="panel stack">
      <Author post={post} />
      <Link className="stack" href={path}>
        {post.imageUrl && <PostImage src={post.imageUrl} nickname={post.author.nickname} />}
        {post.content && <p className="content">{post.content}</p>}
      </Link>
      <Link className="row subtle small w-fit" href={path}><MessageCircle size={18} aria-hidden="true" /> 댓글 보기</Link>
    </article>
  );
}
