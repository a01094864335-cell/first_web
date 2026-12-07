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

### Cloudflare Workers Builds에서 GitHub 배포

Cloudflare 대시보드의 Workers & Pages에서 기존 `first_web` 저장소를 연결하고 아래 값을 설정합니다.

| 설정 | 값 |
| --- | --- |
| Worker 이름 | `wish-room` |
| 배포 브랜치 | `codex/wish-room-live` (PR 병합 후 `main`으로 변경) |
| 루트 디렉터리 | `wish-room/cloudflare` |
| 빌드 명령 | 비워 둠 |
| 배포 명령 | `bash deploy.sh` |

배포 권한에 Workers Scripts Edit와 D1 Edit가 필요합니다. 계정의 기존 `wish-room` DB를 재사용하며, 없으면 생성합니다. 다른 이름의 기존 DB를 사용하려면 빌드 환경에 `WISH_D1_DATABASE_ID`를 지정하세요. 공개 주소는 Workers Builds의 실행 결과에 표시됩니다. 계정의 workers.dev 서브도메인이 활성화되어 있어야 합니다.

`bash deploy.sh --dry-run`은 파일 패키징만 확인하며 운영 리소스를 변경하지 않습니다.


### Special effects

The glass dock's **별 효과** panel includes the original ad-entry and special-effect flow. There is currently no rewarded video provider: the unavailable-ad prompt offers the existing one-minute complimentary preview. During that minute, ten enhanced effects are free, with the timer, use count, and charges decided by the server. The artwork is served from `/assets/`. The additive `0007_special_effects.sql` migration is required; the local session's unrelated chat-retention migration is not included.
