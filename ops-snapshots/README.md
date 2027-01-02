# ops-snapshots — 공개 API JSON 자동 백업

피클이 없어도 매일 돌아가는 `ops-backup` 워크플로(`.github/workflows/ops-backup.yml`)가 저장하는 공개 API 응답 사본입니다.

## 무엇이 들어 있나

- `latest/<name>.json` — 마지막 정상본 (매 실행마다 갱신)
- `YYYY-MM-DD/<name>.json` — 그날(KST) 사본. **31일이 지난 날짜 폴더는 다음 실행 때 자동 삭제**됩니다.
- `latest/_manifest.json` — 수집 시각, 소스별 바이트 수·sha256, 실패 여부

수집 대상 5종 (모두 인증 없이 공개된 응답):

| name | URL |
|---|---|
| `stats` | https://api.hancum.com/api/plainstack/stats |
| `placements` | https://api.hancum.com/api/plainstack/placements.json |
| `extra-tools` | https://api.hancum.com/api/plainstack/extra-tools.json |
| `posts-feed-latest` | https://api.hancum.com/api/posts/feed/latest |
| `alley-ads` | https://api.hancum.com/api/alley/ads.json |

## 안전 규칙

- 공개 집계 JSON 원문만 저장합니다. 토큰·비밀키·개인정보는 내려받지도 저장하지도 않습니다.
- 수집 URL 은 `.github/scripts/ops_backup.py` 의 `SOURCES` 목록으로 고정되어 있습니다. 새 URL 을 추가할 때는 공개 응답인지 반드시 확인하세요.
- 커밋 메시지에 `[skip ci]` 를 붙입니다. (Cloudflare Pages 는 직접 업로드 방식이라 이 커밋으로 빌드되지 않음. GitHub Pages 레거시 자동 빌드는 `[skip ci]` 와 무관하게 push 때마다 하루 1회 돕니다 — 2027-01-02 확인, 무해)

## 복구할 때

1. 이 폴더에서 복원할 날짜의 `<name>.json` 을 연다 (GitHub 웹에서 Raw 로 내려받아도 됩니다).
2. 이전 상태를 보고 싶으면 `git log -- ops-snapshots/<날짜>` 로 커밋을 찾아 `git show <커밋>:ops-snapshots/<날짜>/<name>.json` 으로 꺼낸다.
3. 서버(사무실 PC)의 내장 저장이 사라졌을 때는 이 JSON 을 참고해 최소한 "무엇이 있었는지"를 되살린다.
