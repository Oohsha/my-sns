import type { Supabase } from './server';
import { body, json, SnsError, userProfile } from './sns';

const nicknamePattern = /^[\p{L}\p{N}_-]{2,24}$/u;

export async function signup(db: Supabase, request: Request) {
  const data = await body(request);
  const email = typeof data.email === 'string' ? data.email.trim() : '';
  const nickname = typeof data.nickname === 'string' ? data.nickname.trim() : '';
  const password = typeof data.password === 'string' ? data.password : '';
  if (!nicknamePattern.test(nickname) || password.length < 8 || Buffer.byteLength(password) > 72 ||
      !email || email.length > 254) {
    throw new SnsError(400, '이메일, 닉네임 또는 비밀번호 형식을 확인해주세요.');
  }
  const existing = await db.from('profiles').select('id').eq('nickname', nickname).maybeSingle();
  if (existing.error) throw new SnsError(503, '가입 요청을 처리하지 못했습니다.');
  if (existing.data) throw new SnsError(409, '이미 사용 중인 닉네임입니다.');
  const callback = new URL('/api/auth/callback', request.url).toString();
  const result = await db.auth.signUp({
    email, password, options: { data: { nickname }, emailRedirectTo: callback },
  });
  if (result.error) {
    if (result.error.status === 429) throw new SnsError(429, '잠시 후에 다시 요청해주세요.');
    if (result.error.status === 400 || result.error.status === 422) {
      throw new SnsError(400, '가입 정보를 확인해주세요.');
    }
    throw new SnsError(503, '가입 요청을 처리하지 못했습니다.');
  }
  return json({ checkEmail: !result.data.session }, 201);
}

export async function login(db: Supabase, request: Request) {
  const data = await body(request);
  if (typeof data.email !== 'string' || typeof data.password !== 'string') throw new SnsError(400, '로그인 정보를 입력해주세요.');
  const { data: { user }, error } = await db.auth.signInWithPassword({ email: data.email.trim(), password: data.password });
  if (error?.code === 'email_not_confirmed') throw new SnsError(403, '가입 이메일의 확인 링크를 먼저 열어주세요.');
  if (error?.status === 429) throw new SnsError(429, '잠시 후에 다시 요청해주세요.');
  if (error?.status && error.status >= 500) throw new SnsError(503, '인증 서비스에 연결하지 못했습니다.');
  if (!user) throw new SnsError(401, '이메일 또는 비밀번호를 확인해주세요.');
  return json(await userProfile(db, user));
}

export async function logout(db: Supabase) {
  const { error } = await db.auth.signOut({ scope: 'local' });
  if (error && error.name !== 'AuthSessionMissingError') throw new SnsError(503, '로그아웃 요청을 처리하지 못했습니다.');
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}

export async function callback(db: Supabase, request: Request) {
  const query = new URL(request.url).searchParams;
  const tokenHash = query.get('token_hash');
  const code = query.get('code');
  const result = tokenHash && query.get('type') === 'email'
    ? await db.auth.verifyOtp({ token_hash: tokenHash, type: 'email' })
    : code ? await db.auth.exchangeCodeForSession(code) : null;
  const path = result && !result.error ? '/' : '/login?confirmation=failed';
  return new Response(null, {
    status: 303,
    headers: { Location: new URL(path, request.url).toString(), 'Cache-Control': 'no-store' },
  });
}
