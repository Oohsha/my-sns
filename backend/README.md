# My SNS API

NestJS와 PostgreSQL로 구현한 My SNS 백엔드입니다. Supabase로 전환하기 전의 참고 구현입니다. 현재 앱의 실행과 배포는 상위 README를 참고하세요.

- `GET /health`는 DB와 이미지 마이그레이션을 확인합니다.
- `POST /auth/signup`, `POST /auth/login`, `POST /auth/logout`은 계정과 세션을 관리합니다.
- `GET /posts`와 `GET /posts/feed`는 각각 공개 피드와 로그인한 사용자의 피드를 반환합니다.
- 게시글, 댓글, 프로필과 팔로우 경로는 각 NestJS 모듈에 있습니다.
- 웹 클라이언트는 Next.js의 `/api/*`를 통하므로 별도 브라우저 CORS 설정이 필요하지 않습니다.
