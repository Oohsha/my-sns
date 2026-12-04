# My SNS

예전에 만든 React SNS를 다시 구현한 프로젝트입니다. 전체·팔로잉 피드, 회원가입과 로그인, 사진 게시글, 댓글, 사용자 탐색과 프로필을 제공합니다.

- 원본 [프런트엔드](https://github.com/Oohsha/sns-frontend/tree/643b64035da83a7c34d3929a621ce33d67d76eeb) · [백엔드](https://github.com/Oohsha/sns-backend/tree/b90da5f4f23b9c9a7574d66f15ecf91e8d1612fa)

Next.js 앱과 브라우저가 호출하는 `/api/*`는 `frontend`에 있습니다. Supabase Auth가 가입과 세션을, PostgreSQL이 게시글과 관계를, Storage가 사진을 맡습니다. Postgres의 행 수준 보안(RLS)이 작성자 권한을 확인합니다. `backend`는 이전 NestJS 구현을 볼 수 있는 참고용 소스입니다.

## 개발 실행

Node.js 22 이상이 필요합니다. 새 Supabase 프로젝트에 `supabase/migrations`의 초기 마이그레이션을 적용하고, 인증의 Site URL과 Redirect URLs를 맞춥니다. 로컬 환경의 Site URL은 `http://localhost:3000`, 콜백은 `http://localhost:3000/api/auth/callback`입니다.

```powershell
cd frontend
Copy-Item .env.example .env.local
npm ci
npm run dev
```

`.env.local`에는 Supabase의 프로젝트 URL과 publishable key를 넣습니다. 브라우저에서 [My SNS](http://localhost:3000)를 열고 [헬스체크](http://localhost:3000/api/health)로 DB 연결을 확인할 수 있습니다. 이메일 확인을 사용하면 회원가입 응답 후 메일의 링크를 열어야 합니다.

Vercel과 Supabase를 연결하는 정확한 순서, 이메일 템플릿, 검증 항목은 [배포 및 운영 안내](docs/operations.md)에 있습니다.
