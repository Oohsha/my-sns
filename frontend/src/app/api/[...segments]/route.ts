import { callback, login, logout, signup } from '@/lib/supabase/auth';
import { supabaseForRequest, type Supabase } from '@/lib/supabase/server';
import {
  comments, createComment, createPost, deleteComment, deletePost, editPost,
  explore, getPost, json, posts, profile, requireUser, setFollow, SnsError, userProfile,
} from '@/lib/supabase/sns';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Handler = (db: Supabase, request: Request, match: RegExpMatchArray) => Promise<Response>;
const routes: [method: string, pattern: RegExp, handler: Handler][] = [
  ['GET', /^health$/, async (db) => {
    const { error } = await db.from('profiles').select('id').limit(1);
    return error ? json({ status: 'unavailable' }, 503) : json({ status: 'ok', database: 'up' });
  }],
  ['GET', /^auth\/callback$/, callback],
  ['POST', /^auth\/signup$/, signup],
  ['POST', /^auth\/login$/, login],
  ['POST', /^auth\/logout$/, logout],
  ['GET', /^user\/me$/, async (db) => json(await userProfile(db, await requireUser(db)))],
  ['GET', /^user$/, explore],
  ['GET', /^posts$/, (db, request) => posts(db, request, false)],
  ['GET', /^posts\/feed$/, (db, request) => posts(db, request, true)],
  ['POST', /^posts$/, createPost],
  ['GET', /^posts\/([^/]+)$/, (db, _request, match) => getPost(db, match[1])],
  ['PATCH', /^posts\/([^/]+)$/, (db, request, match) => editPost(db, request, match[1])],
  ['DELETE', /^posts\/([^/]+)$/, (db, _request, match) => deletePost(db, match[1])],
  ['GET', /^posts\/([^/]+)\/comments$/, (db, _request, match) => comments(db, match[1])],
  ['POST', /^posts\/([^/]+)\/comments$/, (db, request, match) => createComment(db, request, match[1])],
  ['DELETE', /^comments\/([^/]+)$/, (db, _request, match) => deleteComment(db, match[1])],
  ['GET', /^profiles\/([^/]+)$/, (db, _request, match) => profile(db, match[1])],
  ['POST', /^profiles\/([^/]+)\/follow$/, (db, _request, match) => setFollow(db, match[1], true)],
  ['DELETE', /^profiles\/([^/]+)\/follow$/, (db, _request, match) => setFollow(db, match[1], false)],
];

async function handle(request: Request) {
  const { pathname, origin } = new URL(request.url);
  const fetchSite = request.headers.get('sec-fetch-site');
  const requestOrigin = request.headers.get('origin');
  if (request.method !== 'GET' &&
      ((fetchSite && fetchSite !== 'same-origin') || (requestOrigin && requestOrigin !== origin))) {
    return json({ message: '같은 사이트에서 요청해주세요.' }, 403);
  }
  try {
    const path = decodeURIComponent(pathname.slice('/api/'.length));
    for (const [method, pattern, run] of routes) {
      if (method !== request.method) continue;
      const match = path.match(pattern);
      if (match) return await run(await supabaseForRequest(), request, match);
    }
    return json({ message: '요청한 경로를 찾을 수 없습니다.' }, 404);
  } catch (error) {
    if (error instanceof SnsError) return json({ message: error.message }, error.status);
    if (error instanceof URIError) return json({ message: '주소 형식을 확인해주세요.' }, 400);
    console.error('My SNS API request failed', { name: error instanceof Error ? error.name : 'Unknown' });
    return json({ message: '서버 요청을 처리하지 못했습니다.' }, 503);
  }
}

export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
