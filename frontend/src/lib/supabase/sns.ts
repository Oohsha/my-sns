import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import type { User as AuthUser } from '@supabase/supabase-js';
import type { Supabase } from './server';
import type { Post } from '@/types';

const bucket = 'my-sns-images';
const postFields = 'id,content,createdAt:created_at,authorId:author_id,imagePath:image_path,author:profiles!posts_author_id_fkey(id,nickname)';
const commentFields = 'id,content,createdAt:created_at,author:profiles!comments_author_id_fkey(id,nickname)';
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const noCache = { 'Cache-Control': 'no-store' };
type PostRow = Omit<Post, 'imageUrl'> & { imagePath: string | null };

export class SnsError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export function json(value: unknown, status = 200) {
  return Response.json(value, { status, headers: noCache });
}

const empty = () => new Response(null, { status: 204, headers: noCache });

function unwrap<T>(result: { data: unknown; error: { code: string } | null }): T {
  if (!result.error) return result.data as T;
  const { code } = result.error;
  if (code === '23505') throw new SnsError(409, '이미 존재하는 정보입니다.');
  if (code === '23503') throw new SnsError(404, '요청한 대상을 찾을 수 없습니다.');
  if (code === '23514' || code === '22P02') throw new SnsError(400, '입력 내용을 확인해주세요.');
  if (code === '42501') throw new SnsError(403, '이 작업을 할 권한이 없습니다.');
  console.error('My SNS database request failed', { code });
  throw new SnsError(503, '데이터베이스 요청을 처리하지 못했습니다.');
}

export async function body(request: Request): Promise<Record<string, unknown>> {
  try {
    const data: unknown = await request.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid JSON');
    return data as Record<string, unknown>;
  } catch {
    throw new SnsError(400, '요청 형식을 확인해주세요.');
  }
}

export async function requireUser(db: Supabase): Promise<AuthUser> {
  const { data: { user } } = await db.auth.getUser();
  if (!user) throw new SnsError(401, '다시 로그인해주세요.');
  return user;
}

export async function userProfile(db: Supabase, user: AuthUser) {
  const profile = unwrap<{ id: string; nickname: string } | null>(
    await db.from('profiles').select('id,nickname').eq('id', user.id).maybeSingle(),
  );
  if (!profile) throw new SnsError(404, '프로필을 찾을 수 없습니다.');
  return { ...profile, email: user.email };
}

function imageUrl(db: Supabase, path: string | null) {
  return path ? db.storage.from(bucket).getPublicUrl(path).data.publicUrl : null;
}

function publicPost(db: Supabase, { imagePath, ...post }: PostRow): Post {
  return { ...post, imageUrl: imageUrl(db, imagePath) };
}

export async function posts(db: Supabase, request: Request, personal: boolean) {
  const params = new URL(request.url).searchParams;
  const page = Number(params.get('page') || 1);
  const limit = Number(params.get('limit') || 10);
  if (!Number.isInteger(page) || page < 1 || page > 10_000 ||
      !Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new SnsError(400, '페이지 범위를 확인해주세요.');
  }
  if (personal) await requireUser(db);
  const table = personal ? db.rpc('my_sns_feed') : db.from('posts');
  const from = (page - 1) * limit;
  const result = await table.select(postFields)
    .order('created_at', { ascending: false }).order('id', { ascending: false })
    .range(from, from + limit - 1);
  return json(unwrap<PostRow[]>(result).map((post) => publicPost(db, post)));
}

export async function postById(db: Supabase, id: string) {
  if (!uuid.test(id)) throw new SnsError(404, '게시글을 찾을 수 없습니다.');
  const post = unwrap<PostRow | null>(
    await db.from('posts').select(postFields).eq('id', id).maybeSingle(),
  );
  if (!post) throw new SnsError(404, '게시글을 찾을 수 없습니다.');
  return post;
}

function content(value: unknown, max: number) {
  if (typeof value !== 'string' || value.length > max) throw new SnsError(400, '내용 길이를 확인해주세요.');
  return value.trim();
}

async function postInput(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('multipart/form-data')) {
    return { text: content((await body(request)).content ?? '', 4000), file: null };
  }
  const input = await request.formData().catch(() => {
    throw new SnsError(400, '첨부 형식을 확인해주세요.');
  });
  const file = input.get('image');
  return { text: content(input.get('content') ?? '', 4000), file: file instanceof File && file.size ? file : null };
}

async function upload(db: Supabase, userId: string, file: File) {
  if (file.size > 4_000_000) throw new SnsError(413, '4MB 이하의 이미지를 선택해주세요.');
  let bytes: Buffer;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 20_000_000, failOn: 'warning' });
    const { format } = await image.metadata();
    if (!format || !['jpeg', 'png', 'webp'].includes(format)) throw new Error('Unexpected image format');
    bytes = await image.rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 }).toBuffer();
  } catch {
    throw new SnsError(400, 'JPG, PNG, WebP 이미지를 선택해주세요.');
  }
  const path = userId + '/' + randomUUID() + '.webp';
  const { error } = await db.storage.from(bucket).upload(path, bytes, { contentType: 'image/webp' });
  if (error) throw new SnsError(503, '사진을 저장하지 못했습니다. 잠시 후 다시 시도해주세요.');
  return path;
}

async function removeImage(db: Supabase, path: string) {
  try {
    const { error } = await db.storage.from(bucket).remove([path]);
    if (error) console.warn('My SNS photo cleanup failed', { path });
  } catch {
    console.warn('My SNS photo cleanup request failed', { path });
  }
}

export async function createPost(db: Supabase, request: Request) {
  const user = await requireUser(db);
  const { text, file } = await postInput(request);
  if (!text && !file) throw new SnsError(400, '내용이나 이미지를 추가해주세요.');
  const imagePath = file ? await upload(db, user.id, file) : null;
  try {
    const post = unwrap<PostRow>(await db.from('posts').insert({ content: text, image_path: imagePath })
      .select(postFields).single());
    return json(publicPost(db, post), 201);
  } catch (error) {
    if (imagePath) await removeImage(db, imagePath);
    throw error;
  }
}

export async function editPost(db: Supabase, request: Request, id: string) {
  const user = await requireUser(db);
  const post = await postById(db, id);
  if (post.authorId !== user.id) throw new SnsError(403, '작성자만 수정할 수 있습니다.');
  const text = content((await body(request)).content, 4000);
  if (!text && !post.imagePath) throw new SnsError(400, '게시글 내용을 입력해주세요.');
  const updated = unwrap<PostRow | null>(await db.from('posts').update({ content: text })
    .eq('id', id).eq('author_id', user.id).select(postFields).maybeSingle());
  if (!updated) throw new SnsError(404, '게시글을 찾을 수 없습니다.');
  return json(publicPost(db, updated));
}

export async function deletePost(db: Supabase, id: string) {
  const user = await requireUser(db);
  const post = await postById(db, id);
  if (post.authorId !== user.id) throw new SnsError(403, '작성자만 삭제할 수 있습니다.');
  const removed = unwrap<{ image_path: string | null } | null>(await db.from('posts').delete()
    .eq('id', id).eq('author_id', user.id).select('image_path').maybeSingle());
  if (removed?.image_path) await removeImage(db, removed.image_path);
  return empty();
}

export async function comments(db: Supabase, id: string) {
  await postById(db, id);
  return json(unwrap(await db.from('comments').select(commentFields).eq('post_id', id)
    .order('created_at').order('id')));
}

export async function createComment(db: Supabase, request: Request, id: string) {
  await requireUser(db);
  await postById(db, id);
  const text = content((await body(request)).content, 500);
  if (!text) throw new SnsError(400, '댓글 내용을 입력해주세요.');
  return json(unwrap(await db.from('comments').insert({ post_id: id, content: text })
    .select(commentFields).single()), 201);
}

export async function deleteComment(db: Supabase, id: string) {
  const user = await requireUser(db);
  if (!uuid.test(id)) throw new SnsError(404, '댓글을 찾을 수 없습니다.');
  const comment = unwrap<{ author_id: string } | null>(await db.from('comments').select('author_id').eq('id', id).maybeSingle());
  if (!comment) throw new SnsError(404, '댓글을 찾을 수 없습니다.');
  if (comment.author_id !== user.id) throw new SnsError(403, '작성자만 삭제할 수 있습니다.');
  unwrap(await db.from('comments').delete().eq('id', id).eq('author_id', user.id));
  return empty();
}

export async function explore(db: Supabase) {
  return json(unwrap(await db.from('profiles').select('id,nickname').order('created_at', { ascending: false })));
}

async function profileByNickname(db: Supabase, nickname: string) {
  const profile = unwrap<{ id: string; nickname: string; bio: string | null } | null>(
    await db.from('profiles').select('id,nickname,bio').eq('nickname', nickname).maybeSingle(),
  );
  if (!profile) throw new SnsError(404, '사용자를 찾을 수 없습니다.');
  return profile;
}

export async function profile(db: Supabase, nickname: string) {
  const [account, auth] = await Promise.all([profileByNickname(db, nickname), db.auth.getUser()]);
  const viewer = auth.data.user?.id;
  const [posts, followers, following, relation] = await Promise.all([
    db.from('posts').select('id,content,image_path').eq('author_id', account.id).order('created_at', { ascending: false }),
    db.from('follows').select('following_id', { head: true, count: 'exact' }).eq('following_id', account.id),
    db.from('follows').select('follower_id', { head: true, count: 'exact' }).eq('follower_id', account.id),
    viewer ? db.from('follows').select('follower_id').eq('follower_id', viewer).eq('following_id', account.id).maybeSingle() : null,
  ]);
  unwrap(followers);
  unwrap(following);
  return json({
    ...account,
    _count: { followers: followers.count ?? 0, following: following.count ?? 0 },
    isFollowing: relation ? Boolean(unwrap(relation)) : false,
    posts: unwrap<{ id: string; content: string; image_path: string | null }[]>(posts)
      .map(({ image_path, ...post }) => ({ ...post, imageUrl: imageUrl(db, image_path) })),
  });
}

export async function setFollow(db: Supabase, nickname: string, follows: boolean) {
  const user = await requireUser(db);
  const account = await profileByNickname(db, nickname);
  if (user.id === account.id) throw new SnsError(400, '자기 자신을 팔로우할 수 없습니다.');
  if (follows) {
    unwrap(await db.from('follows').upsert({ following_id: account.id }, {
      onConflict: 'follower_id,following_id', ignoreDuplicates: true,
    }));
  } else {
    unwrap(await db.from('follows').delete().eq('following_id', account.id).eq('follower_id', user.id));
  }
  return empty();
}

export async function getPost(db: Supabase, id: string) {
  return json(publicPost(db, await postById(db, id)));
}
