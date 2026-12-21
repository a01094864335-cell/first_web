# 소원방 개발자 · 5번 E 확정

[정면 원본](E.png) · [인사, 설명, 타이핑 미리보기](motion/demo.gif) · [개발자 릴스 기획 6편](../2026-12/dev/README.md)

크림색 방울 비니, 둥근 적갈색 안경, 빨간 후드를 고정한다. 노트북 뒷면에는 노란 별을 붙인다. 아래 모션은 E를 바탕으로 캔버스에서 다시 그린 세 번째 버전이다. 후드와 소매의 바깥선을 먼저 그린 뒤 같은 색으로 안쪽을 채워 어깨가 이어지게 했다. 어깨는 몸통에 고정하고 위팔과 아래팔은 각각 49, 53 그리기 단위로 유지한다.

[전체 10종 재생](motion/motion-v3.mp4) · [관절 길이와 이동 검사](motion/verify.mjs)

모션 폴더에서 `node verify.mjs`로 양쪽 어깨 위치와 팔 길이, 손목의 급격한 이동을 검사할 수 있다.

![개발자 모션 순서](motion/poses.png)

| 왼쪽부터 | 첫째 줄 | 둘째 줄 |
| --- | --- | --- |
| 1 | [인사](motion/wave.webp) | [머리 긁기](motion/scratch.webp) |
| 2 | [오른쪽 가리키기](motion/point.webp) | [고개 떨구기](motion/sigh.webp) |
| 3 | [타이핑](motion/type.webp) | [양팔 벌리기](motion/show.webp) |
| 4 | [커피](motion/coffee.webp) | [빈 팻말](motion/sign.webp) |
| 5 | [고민](motion/think.webp) | [기도](motion/wish.webp) |

투명 WebP 각 512×512, 24fps, 2초 반복. [그리기 코드](motion/developer.js)는 developer(canvas, mode, time)으로 호출한다. mode는 확장자를 뺀 파일명, time은 초 단위다.

## 초기 시안 6종

![윗줄 A B C, 아랫줄 D E F](concepts.png)

| 개별 투명 PNG | 디자인 | 잘 어울리는 장면 |
| --- | --- | --- |
| [A](A.png) | 검정 후드와 피곤한 눈 밑 | 혼자 두 명을 연기하는 테스트 브이로그 |
| [B](B.png) | 보라 헤드폰과 볼터치 | 첫 방문 안내 |
| [C](C.png) | 남색 후드와 별 핀, 일자 입 | 무표정으로 설명하는 업데이트 |
| [D](D.png) | 민트색 볼캡과 각진 안경 | 손으로 직접 보여 주는 기능 실험 |
| [E](E.png) | 빨강 후드와 방울 비니 | 개발자 고정 진행 |
| [F](F.png) | 뒤집어쓴 검정 후드와 별 배지 | 야간 작업 일지 |

## 작은 화면 비교

왼쪽부터 A–F 순서입니다. 각 PNG는 512×512이며 두 배경에서 86×86으로 줄여 비교했습니다.

![밝은 배경과 어두운 배경](small.png)
