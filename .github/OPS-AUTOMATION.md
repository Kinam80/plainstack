# 🔧 운영 자동화 (피클이 없어도 도는 0원 점검·백업)

권기남 님의 서비스가 **AI 비서(피클) 없이도** 계속 감시·백업되도록 GitHub Actions에 올린 무인 자동화입니다. 비용은 전부 **0원**(공개 저장소 표준 러너 무료 티어)입니다.

| 워크플로 | 파일 | 언제 | 무엇을 |
|---|---|---|---|
| `ops-healthcheck` | `.github/workflows/ops-healthcheck.yml` + `.github/scripts/ops_healthcheck.py` | 매시 7·22·37·52분(15분 간격, UTC 기준 cron `7-59/15 * * * *`) + 수동 실행 | 공개 URL 8곳 점검 → 실패 시 `ops-alert` 이슈 생성(열린 이슈가 있으면 코멘트) + 실행 빨강 → 성공 시 Healthchecks ping(secret 있을 때만) |
| `ops-backup` | `.github/workflows/ops-backup.yml` + `.github/scripts/ops_backup.py` | 매일 00:10 UTC = **09:10 KST** + 수동 실행 | 공개 API JSON 5종을 `ops-snapshots/latest/` 와 `ops-snapshots/YYYY-MM-DD/` 에 저장 → 바뀐 것만 `[skip ci]` 커밋 → 31일 지난 날짜 폴더 삭제 → 성공 시 Healthchecks ping(secret 있을 때만) |

## 점검하는 8곳 (`ops_healthcheck.py` 의 `CHECKS`)

1. `https://api.hancum.com/health` — 키워드 `"ok"`
2. `https://api.hancum.com/api/plainstack/placements.json` — 키워드 `placements`
3. `https://api.hancum.com/api/plainstack/stats` — 키워드 `remote_mcp`
4. `https://api.hancum.com/api/posts/feed/latest` — HTTP 200
5. `https://plainstack.pages.dev/` — 키워드 `Plainstack`
6. `https://ai-tool-alley.pages.dev/` — HTTP 200
7. `https://hancum.com/` — HTTP 200
8. `https://kids.hancum.com/` — HTTP 200

공통: 타임아웃 10초, 실패 시 2초 뒤 1회 재시도. 주소·키워드를 바꾸려면 `CHECKS` 목록만 고치면 됩니다.

## 알림 동작

- **실패하면**: `ops-alert` 라벨이 붙은 이슈를 새로 만들고 job이 빨강이 됩니다(GitHub이 저장소 소유자에게 실패 메일을 보냄).
  - 이미 열린 `ops-alert` 이슈가 있으면 새 이슈 대신 그 이슈에 코멘트를 답니다. 단, 30분 안에 단 코멘트가 있으면 조용히 넘어가 코멘트 폭주를 막습니다.
- **복구되면**: 점검이 다시 초록이 됩니다. 열린 이슈는 사람이 보고 닫으면 됩니다(닫으면 다음 장애는 새 이슈로 열림).
- **Healthchecks.io 연동(선택)**: 저장소 Settings → Secrets and variables → Actions 에
  - `HEALTHCHECKS_PING_HEALTH` — ops-healthcheck 성공 시 ping할 주소
  - `HEALTHCHECKS_PING_BACKUP` — ops-backup 성공 시 ping할 주소

  secret 이 없으면 ping 단계는 "secret 없음 — ping 생략"으로 조용히 끝납니다. ping 주소는 로그에 찍지 않습니다.

## 수동으로 한 번 돌리기

```bash
gh workflow run ops-healthcheck.yml -R Kinam80/plainstack
gh workflow run ops-backup.yml -R Kinam80/plainstack
gh run list -R Kinam80/plainstack --workflow ops-healthcheck.yml --limit 3
```

## 백업 내용

- `ops-snapshots/latest/*.json` — 마지막 정상본 / `ops-snapshots/YYYY-MM-DD/*.json` — 그날 사본(KST)
- `ops-snapshots/latest/_manifest.json` — 수집 시각, 소스별 바이트 수·sha256
- 31일이 지난 `YYYY-MM-DD` 폴더는 `ops_backup.py` 가 지웁니다(`KEEP_DAYS = 31`).
- 인증 없이 공개된 집계 JSON 5개만 다룹니다: `stats`, `placements.json`, `extra-tools.json`, `posts/feed/latest`, `alley/ads.json`. **토큰·비밀키·개인정보는 내려받지도 저장하지도 않습니다.**

## 첫 실행 기록 (2027-01-02)

- 워크플로 파일 2개는 Pickle GitHub 앱에 `workflows` 권한이 없어 권기남 님이 GitHub 웹에서 직접 커밋했습니다 (`dfa9747` ops-healthcheck, `8967aa5` ops-backup).
- 10:03 KST 수동 실행(`workflow_dispatch`): `ops-healthcheck` **success** 8/8 정상 (run `53226883963`), `ops-backup` **success** 5/5 성공 → 스냅숏 커밋 `2cadb22` 푸시 (run `53226886963`). 두 워크플로 모두 Healthchecks secret 이 없어 ping 단계는 "secret 없음 — ping 생략"으로 끝났습니다.

## 주의

- 백업 커밋 메시지에 `[skip ci]` 를 붙입니다. Cloudflare Pages 는 직접 업로드 방식이라 이 커밋으로 빌드되지 않지만, **GitHub Pages 레거시 자동 빌드는 `[skip ci]` 와 무관하게 push 때마다 돕니다** (2027-01-02 첫 스냅숏 커밋 `2cadb22` 에서 확인 — 하루 1회, 성공, 무해).
- 이 두 워크플로 파일은 Pickle GitHub 앱에 `workflows` 권한이 없어 앱 토큰으로는 커밋·수정할 수 없습니다. 수정이 필요하면 권기남 님이 GitHub 웹 편집기에서 직접 커밋하거나, GitHub 앱 설치 권한에 `workflows` 를 추가해야 합니다.
- 예약 실행은 GitHub 사정으로 수십 분 늦거나 드물게 건너뛸 수 있습니다(무료 티어 특성). 그래서 외부 업타임 모니터(UptimeRobot 등)를 함께 두는 것이 안전합니다.
