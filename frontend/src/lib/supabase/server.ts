import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function supabaseForRequest() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Supabase URL and publishable key are required.');

  const store = await cookies();
  return createServerClient(url, key, {
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (updated) => {
        for (const { name, value, options } of updated) store.set(name, value, options);
      },
    },
  });
}

export type Supabase = Awaited<ReturnType<typeof supabaseForRequest>>;
