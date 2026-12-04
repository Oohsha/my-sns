# My SNS 웹

Next.js와 React로 만든 My SNS 프런트엔드입니다. 브라우저는 같은 사이트의 `/api/*`를 호출합니다. Next.js 서버 라우트는 Supabase Auth, PostgreSQL Data API 및 Storage를 사용하며 인증 토큰은 HttpOnly 쿠키로 관리합니다.

개발 환경에서는 `.env.local`에 `NEXT_PUBLIC_SUPABASE_URL`과 `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`를 설정합니다. DB 초기 설정과 Vercel 배포는 상위 README의 배포 및 운영 안내를 참고하세요.
