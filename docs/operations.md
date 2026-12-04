# My SNS 배포 및 운영

## Supabase 백엔드

1. Supabase에서 새 프로젝트를 만들고 루트의 `supabase/migrations`를 적용합니다. `supabase link --project-ref <project-ref>`와 `supabase db push`를 사용하거나 새 프로젝트의 SQL Editor에서 마이그레이션 SQL을 실행할 수 있습니다. 공개 피드와 사진은 읽을 수 있고, 게시글·댓글·팔로우 쓰기 권한과 사진 업로드 경로는 RLS로 제한됩니다.
2. Vercel의 프런트엔드 주소를 Supabase Auth의 **Site URL**로 설정합니다. **Redirect URLs**에 해당 주소의 `/api/auth/callback`을 추가합니다. 로컬 테스트용으로 `http://localhost:3000/api/auth/callback`도 등록할 수 있습니다.
3. 현재 공개 프로젝트와 로컬 설정은 **Confirm email**을 끈 상태입니다. 가입 폼에 이메일과 비밀번호를 입력하면 그 자리에서 로그인합니다. 나중에 이메일 확인을 켜고 팀 외부 주소로 인증 메일을 보내려면 맞춤 SMTP를 연결합니다. 연결한 뒤 **Confirm signup**을 `supabase/templates/confirmation.html`로 설정할 수 있습니다. [기본 SMTP 제한](https://supabase.com/docs/guides/auth/auth-smtp) · [Free 템플릿 정책](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier)
4. 사진은 `my-sns-images` 버킷에 WebP로 저장합니다. 이메일 확인을 사용하는 경우에는 Next.js 콜백이 확인 링크의 코드 또는 토큰을 세션으로 교환합니다.

Supabase Free는 프로젝트당 DB 500 MB와 파일 Storage 1 GB를 포함합니다. 일주일 동안 DB 활동이 부족하면 프로젝트가 일시 정지될 수 있습니다. [Supabase Free 요금제](https://supabase.com/pricing) · [프로젝트 일시 정지](https://supabase.com/docs/guides/platform/free-project-pausing)

## Vercel 프런트엔드

1. Vercel 프로젝트의 Root Directory를 `frontend`로 지정합니다.
2. 배포 환경에 `NEXT_PUBLIC_SUPABASE_URL`과 `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`를 등록합니다. 값은 Supabase 대시보드의 Connect 화면에서 확인할 수 있습니다. 서버 관리자 키는 앱에서 사용하지 않습니다.
3. 배포 주소의 `/api/health`가 200을 반환하는지 확인한 뒤, 가입 직후 로그인, 사진 게시, 댓글과 팔로우를 테스트합니다. 다른 사용자로 작성자 권한도 확인합니다.

## 서버 상태와 로그 보는 법

- [공개 헬스체크](https://my-sns-nine.vercel.app/api/health)에서 `{"status":"ok","database":"up"}`이 나오면 My SNS의 API와 Supabase 연결이 정상이다.
- [Vercel my-sns](https://vercel.com/wingens-projects/my-sns)에서 **Deployments**를 열면 배포 상태와 빌드 로그를 볼 수 있다. **Logs**에서는 `/api/`로 들어온 요청의 응답 코드와 오류를 확인한다. [Vercel 런타임 로그](https://vercel.com/docs/logs/runtime)
- [Supabase my-sns](https://supabase.com/dashboard/project/nmohjycggvdsfrwtgnpg)에서 **Table Editor**는 게시글과 댓글, **Authentication → Users**는 가입 계정, **Storage → my-sns-images**는 사진을 보여 준다. **Logs**에서는 Auth, Postgres, Storage를 골라 오류를 찾는다. [Supabase 로그](https://supabase.com/docs/guides/observability/logs)

## 장애 기록에 남길 정보

| 증상 | 확인할 곳 |
| --- | --- |
| `/api/health`가 503 | Supabase 프로젝트 상태, 초기 마이그레이션과 두 환경 변수 |
| 이메일 확인 링크가 실패 | Auth Site URL, 콜백 등록, 이메일 템플릿과 토큰 만료 |
| 사진 업로드가 실패 | 파일 크기와 형식, `my-sns-images` 버킷 및 Storage 정책 |
| 다른 사용자로 수정 또는 삭제 실패 | 작성자 ID와 RLS 정책, API 응답 코드 |
| 무료 프로젝트가 멈춤 | Supabase의 프로젝트 상태와 사용량 |

배포 날짜와 커밋, 서비스 주소, 실제 증상, 확인한 로그, 수정 내용과 복구 확인을 한 기록에 남깁니다. 사용량은 운영 데이터와 테스트 데이터를 구분합니다.

## 이전 구현 기록

기존 React SNS의 화면과 주요 흐름을 다시 구현한 후, 로컬 NestJS·Prisma·PostgreSQL에서 가입, 사진 게시, 댓글, 팔로우, 작성자 권한을 확인했습니다. 한글 프로필 이동에서 닉네임 주소를 두 번 인코딩해 발생한 404를 수정했습니다. 이전 검증 기록은 NestJS 경로에서 얻은 결과이며, Supabase 전환 후에는 새 권한과 연결을 별도로 확인합니다.

## Supabase 전환 검증

- Next.js 린트와 프로덕션 빌드를 통과했다. 배포용 npm 의존성 검사에서 보고된 항목은 0건이다.
- 로컬 PostgreSQL에 Supabase의 Auth·Storage 기반 스키마를 모의한 뒤 마이그레이션을 적용했다. 한글 프로필 생성, 공개 조회, 다른 사용자 수정·삭제 거부, 사진 소유자 경로, 팔로우 피드와 댓글 일괄 삭제를 확인했다.
- Next.js 프로덕션 서버에 모의 Supabase로 요청했다. 헬스체크, 한글 프로필, 비로그인 피드 접근 제한, 외부 출처 쓰기 거부, 가입 안내와 HttpOnly 세션 쿠키를 확인했다.
- 로컬 모의 응답으로는 이메일 수신을 검증할 수 없으므로, 실제 공개 프로젝트의 동작을 아래에 기록한다.

## Supabase 실제 프로젝트 확인

Oohsha’s Org의 Free 플랜에 서울 리전 `my-sns` 프로젝트를 생성했다. 초기 마이그레이션 `20261204021218_create_my_sns`를 적용했고, 앱 테이블 네 개의 RLS, 사진 버킷과 저장소 정책 세 개를 확인했다. 게스트는 게시글을 읽을 수 있고 쓰기는 거부된다. 로컬 Next.js 프로덕션 빌드에서 실제 프로젝트로 연결해 `/api/health`, 공개 피드와 탐색 응답 200, 게스트의 팔로잉 피드 응답 401을 확인했다.

## Vercel 공개 배포 확인

공개 주소는 [My SNS](https://my-sns-nine.vercel.app)다. 2026-12-04에 Next.js 소스를 Vercel에 배포했다. 공개 주소에서 홈, 회원가입 화면, `/api/health`, 공개 피드가 200을 반환했고, 게스트의 팔로잉 피드는 401을 반환했다. 헬스체크는 실제 Supabase로 연결됐다. 첫 배포가 Production에 직접 지정됐다.

Supabase Auth의 Site URL을 `https://my-sns-nine.vercel.app`로 저장했고, `https://my-sns-nine.vercel.app/api/auth/callback`을 정확한 Redirect URL로 등록했다. 공개 콜백에 확인 코드가 없을 때 로그인 화면으로 303 응답을 반환하고, 공개 헬스체크가 200으로 응답하는 것을 확인했다. 이 콜백은 이메일 확인을 다시 켤 때 사용할 수 있다.

## 가입 즉시 로그인 검증

공개 Supabase Auth의 **Confirm email**을 끄고 실제 Vercel 주소에서 임시 계정으로 가입했다. 가입 응답은 201과 `checkEmail: false`였고, HttpOnly·Secure 세션 쿠키로 내 프로필을 200 응답으로 조회했다. 테스트 PNG를 게시해 Supabase Storage에서 WebP 파일을 200 응답으로 받았다. 테스트 글 삭제가 204였고 이후 글 조회가 404로 바뀌었다.
