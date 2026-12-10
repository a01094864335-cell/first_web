# 소원방 운영 도메인 인수인계

기존 공개 주소는 [wish-room.cafe-admin.workers.dev](https://wish-room.cafe-admin.workers.dev/)다. 후보는 `wishroom.io`이며, 등록 가능 여부와 첫해·갱신 가격은 확인 전이다. 현재 Worker 이름은 `wish-room`이고 운영 데이터는 D1에 있다.

## 계정에서 할 일

- [ ] Cloudflare Registrar에서 `wishroom.io`를 검색한다. 등록 가능 여부, 첫해·갱신 가격, 자동 갱신 설정을 확인한 뒤 계정 소유자가 구매한다. 사용 중이라면 다른 이름을 정해 같은 절차로 확인한다. [Cloudflare 도메인 등록 화면](https://dash.cloudflare.com/?to=/:account/domains/register)
- [ ] 등록한 도메인이 `wish-room` Worker를 운영하는 Cloudflare 계정에 표시되고, DNS 존 상태가 **Active**인지 확인한다. 다른 등록기관에서 구매했다면 Cloudflare에 도메인을 추가하고 등록기관에서 네임서버를 설정한다. [Cloudflare 도메인 연결](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/)
- [ ] Workers & Pages → `wish-room` → Settings → Domains & Routes → Add → Custom Domain에서 등록한 도메인을 연결한다. HTTPS가 활성화될 때까지 기다린다. 기존 Worker와 운영 D1을 재사용한다. [Worker Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)

## 도메인을 연결한 뒤 검증

- [ ] 새 주소에서 홈이 열리고 `/healthz`에 `{"ok":true}`가 나오는지 확인한다. 최신 `main`이 필요하면 Workers Builds에서 운영 브랜치와 배포 커밋을 확인한다.
- [ ] 새 주소에서 방을 만든 뒤 초대 링크를 복사한다. 링크가 새 도메인에서 시작하고, 다른 기기에서 가입 없이 같은 방에 들어가는지 확인한다.
- [ ] 다른 기기에서 입장 전 `···`만 보이고, 입장 후 채팅·기록·이동·액션 누계가 공유되는지 확인한다. 방장이 배경을 바꾸거나 별 효과를 사용했을 때 다른 기기에도 보이는지 확인한다.
- [ ] 기존 `workers.dev` 초대 링크와 새 주소의 같은 방 링크가 모두 열리고, 이전 방과 누계를 볼 수 있는지 확인한다. 전환 초기에는 기존 주소를 열어 둔다.

## 익명 사용자 전환

`wish_guest` 쿠키는 호스트별로 저장된다. 새 도메인으로 처음 접속하면 새 익명 사용자로 인식된다. 기존 방·누계·채팅은 동일한 D1에 남으며, 기존 닉네임·보유 별·방장 권한은 기존 익명 ID에 연결돼 있다.

- [ ] 초기 테스트에서는 기존 방장에게 기존 주소를 계속 쓰도록 안내한다. 새 공개 안내와 새 방의 초대에는 커스텀 도메인을 사용한다.
- [ ] 기존 사용자까지 새 도메인으로 옮겨야 한다면, 리디렉션을 켜기 전에 익명 사용자 이전을 별도 작업으로 구현하고 검증한다. 기존 도메인에서 발급한 짧은 수명의 일회용 이전 코드를 새 도메인에서 교환하는 흐름을 검토한다.

## 다른 로컬에서 이어서 작업

```bash
git clone https://github.com/a01094864335-cell/first_web.git
cd first_web
git fetch origin codex/wish-room-domain-handoff
git switch --track origin/codex/wish-room-domain-handoff
```

서버·D1 로컬 실행은 [Cloudflare 배포 문서](README.md)를 따른다. 운영 계정 인증과 도메인 구매는 Cloudflare 화면에서 진행하고 인증 정보는 GitHub나 커밋에 올리지 않는다.

## 연결 직후 터미널에서 확인

등록과 연결을 끝낸 뒤 새 주소로 바꿔 아래 명령을 실행한다.

```bash
curl -fsS https://wishroom.io/healthz
curl -fsS https://wish-room.cafe-admin.workers.dev/healthz
```

양쪽에서 `{"ok":true}`가 보여야 한다. 실제 두 익명 세션의 검증은 `wish-room/cloudflare`에서 `WISH_TEST_ORIGIN=https://wishroom.io node smoke-test.mjs`로 실행할 수 있다. 이 검증은 운영 DB에 테스트용 방과 익명 참가자를 생성하므로 운영에서 사용할 때는 이를 감안한다.
