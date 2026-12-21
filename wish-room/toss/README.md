# 소원방 앱인토스 버전

콘솔 appName: `wish-room` / 비게임 / 소셜 → 대화·소통 → 채팅·메시지.

## 빌드

```sh
cd wish-room/toss
npm ci
npm run build
```

웹과 같은 버전으로 배포할 때는 배포한 `main` 커밋에서 이 빌드를 실행한다. 해당 커밋의 공통 웹 화면과 리소스가 번들에 포함된다.

공식 SDK 3.13.0으로 `wish-room.ait`를 생성한다. 웹 원본은 `../app/index.html`이며 빌드 어댑터가 토스 전용 통신·공유·뒤로가기·신고 UI를 추가한다. 문구나 삽입 지점이 원본과 맞지 않으면 빌드가 실패하도록 했다. `dist`와 `.ait`는 버전 관리에서 제외한다. 로고는 `logo.svg`를 600×600 `logo.png`로 렌더링한다.

이 버전은 광고·결제 없이 특별 동작 3분 무료 체험을 제공한다. AdSense 메타데이터를 번들에서 제거한다. 기본 모션과 기존 웹 배포 화면은 유지한다.

## 통신과 개인정보

- API: `https://wish-room.com`, HTTPS Bearer 세션. 토큰은 URL이나 로그에 넣지 않는다.
- 서버는 토큰의 SHA-256 해시만 저장한다. 만료는 1년이며 크론에서 정리한다.
- 토스 사용자 식별키는 토스 저장소의 로컬 구분 키로만 쓰고 서버에 전달하지 않는다. 식별키를 인증 수단으로 신뢰하지 않는다.
- 토스 네이티브 저장소에 토큰·설정을 보관한다. 동일 기기에서 재접속 시 복원하며 기기 변경 시 계정을 복원하는 기능은 없다.
- API의 CORS 허용 출처는 이 앱의 `apps.tossmini.com`과 `private-apps.tossmini.com` 두 곳뿐이다.
- SSE는 fetch 스트림으로 처리한다. 닫으면 연결을 취소하고 일시 장애에는 지수 백오프한다.
- 실제 토스앱 공유·네이티브 뒤로가기·안전영역·기기 저장소는 QR 테스트에서 최종 확인해야 한다.

## 검증

```sh
npm test
# 다른 터미널에서 ../cloudflare의 wrangler dev --port 8787 실행 및 로컬 마이그레이션 후
WISH_TEST_ORIGIN=http://127.0.0.1:8787 node --test integration.test.mjs
npm run build
node preview.mjs --mock
```

`--mock`은 로컬 UI 검증 전용이며 토스 SDK를 대체한 파일은 `.preview`에만 만들어진다. `build.mjs`의 배포 산출물에는 포함하지 않는다. 미리보기 API도 로컬 Worker로만 연결한다.

## 출시 전 운영 확인

1. `../cloudflare/migrations/0009_toss_safety.sql`을 적용하고 Worker를 배포한다.
2. 콘솔에 로고·앱 번들을 업로드하고 출시 노트를 작성한다.
3. 휴대폰 토스 QR 테스트: 처음 시작, 방 생성·입장, 채팅, 재접속, 공유 링크 입장, 신고·차단·해제, 효과, 뒤로가기·닫기, 키보드 표시를 확인한다.
4. 채팅 서비스 운영 정책에 맞는 신고 처리와 제재 업무를 운영자가 맡고, 토스에 필요한 사전 확인을 진행한다.
5. 콘솔의 운영 요건 확인 및 손해배상 약정은 운영자 확인 후 동의한다. 이후 검토 요청, 승인 후 출시한다.

## 신고 처리

앱 내 참가자 목록과 펼친 채팅 기록에서 신고를 접수한다. 대화 차단은 서버에 보관하고 실시간 채팅·기록 모두에서 적용한다. 신고 자료는 최대 30일, 일반 채팅은 30분이다. 자동 신고 수만으로 이용자를 제재하지 않는다.

운영자는 Cloudflare D1 콘솔의 `safety_reports`에서 `status='open'` 항목을 확인한다. 신고자·대상·방·사유·신고된 메시지를 대조하고, 중대한 위반에는 즉시 대화 삭제·방 종료·이용제한을 적용한다. 일반 신고도 정기적으로 확인해야 하며 이 구현은 이메일 알림이나 자동 심사를 제공하지 않는다.

확인용 SQL:

```sql
SELECT id, room, target, reason, message, created FROM safety_reports
WHERE status='open' ORDER BY created;
```

`user_suspensions`에 검증된 대상 player, 제한 종료시각(밀리초), 이유를 등록하면 해당 사용자의 새 API 요청을 거절한다. 방 종료는 `rooms.closed=1`, 대화 삭제는 확인된 `room_chat.seq`를 대상으로 수행한다. 처리 후 신고를 `resolved` 또는 `dismissed`로 변경한다. 운영 SQL은 검증한 ID에 한해 실행하며 신고만으로 자동 적용하지 않는다. 이의신청은 `jiohn123@naver.com`에서 받는다.

관련 공식 문서: [비게임 가이드](https://developers-apps-in-toss.toss.im/checklist/app-nongame), [QR 테스트](https://developers-apps-in-toss.toss.im/guide/operation/toss), [사용자 식별키](https://developers-apps-in-toss.toss.im/guide/authentication/anon-key).

## 2026-12-11 진행 상태

- 운영 서버 마이그레이션 및 배포 완료. Worker 버전 `1a7082f1-04ca-42cd-9e5e-81ff7f3db2a8`.
- 운영 healthz, CORS preflight, 토스 세션 발급, 인증 API, 미허용 출처 거부 검사 통과.
- 콘솔 버전 `20261211-1` 번들 빌드 완료, 로고·등록 문구 임시저장 완료.
- 로컬 통합 테스트 및 모의 SDK 화면 검증 완료. 실제 토스 기기 테스트는 미완료.
- 채팅 서비스 정책 제출, 운영자 약정 동의, 검토 요청 및 최종 출시는 미완료.
- 채널톡 제출 초안은 `channel-submission-draft.txt`. 운영자 확인 및 명시적인 발송 지시 전에는 전송하지 않는다.

## 콘솔 검색 소개 문구

- 앱 이름: 소원방
- 한 줄 소개: 친구와 소원 빌고 폭죽 터뜨리는 방
- 상세 소개: 친구를 같은 소원방으로 초대하고 캐릭터 동작으로 서로의 소원을 응원해요. 함께 점수를 모아 폭죽을 터뜨리고, 최근 방문한 방에서 이어서 즐길 수 있어요.
