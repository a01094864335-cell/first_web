# Cloudflare 배포

소원방 화면은 Workers Assets로 제공하고, 방마다 Durable Object 한 개가 접속 상태와 SSE를 담당합니다. D1에는 방, 누계, 익명 사용자, 공용 별, 재입장 제한을 저장합니다. 탭 이벤트의 고유 키와 D1 트리거가 중복 점수 지급을 막습니다. 활성 캐릭터·채팅은 임시 상태입니다.

## 로컬 실행

이 디렉터리에서 실행합니다.

```sh
mkdir -p public
cp ../app/index.html public/index.html
npx wrangler@4.170.0 d1 migrations apply wish-room --local
npx wrangler@4.170.0 dev
```

`/healthz`는 Worker와 D1 연결을 함께 확인합니다. 두 브라우저 프로필에서 같은 방 링크를 열면 입장, 채팅, 이동, 효과를 함께 볼 수 있습니다. 로컬 자동 검증은 다른 터미널에서 `node smoke-test.mjs`로 실행합니다. 이 검증은 테스트용 방과 익명 참가자를 생성합니다.

## 운영 배포

1. 배포 권한이 있는 Cloudflare 계정으로 Wrangler를 인증합니다.
2. 계정에 `wish-room` D1이 있으면 기존 DB를 선택합니다. 새 DB가 필요하면 `npx wrangler@4.170.0 d1 create wish-room`으로 한 번만 생성합니다.
3. `wrangler.toml`의 `database_id`를 생성 또는 조회 결과의 ID로 설정합니다. 코드와 D1 바인딩에는 API 토큰이 필요하지 않습니다.
4. 위 명령으로 `public/index.html`을 준비하고 `npx wrangler@4.170.0 d1 migrations apply wish-room --remote`를 실행합니다.
5. `npx wrangler@4.170.0 deploy`로 배포한 뒤 반환된 HTTPS URL의 `/healthz`와 두 세션 입장을 확인합니다.

기존 Node SQLite DB에 실제 운영 데이터가 있다면 배포 전에 별도의 데이터 이관이 필요합니다. 이 구성은 빈 로컬 D1에서 검증하는 초기 스키마입니다.
