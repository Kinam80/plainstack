#!/usr/bin/env python3
"""ops-healthcheck — 공개 URL 8곳을 무인 점검한다 (Python 표준 라이브러리만, 비밀값 0개).

동작
  1) CHECKS 의 URL 을 10초 타임아웃·실패 시 1회 재시도로 GET 한다.
  2) 모두 정상이면 종료 코드 0. (Healthchecks ping 은 워크플로 다음 단계가 secret 이 있을 때만 보낸다)
  3) 하나라도 실패하면
     - 열린 `ops-alert` 이슈가 없으면 새 이슈를 만든다 (라벨 ops-alert).
     - 열린 이슈가 있으면 같은 이슈에 코멘트를 단다 (30분 안에 단 코멘트가 있으면 건너뛴다).
     - 종료 코드 1 → GitHub Actions 빨강 + 계정 메일 알림.

환경 변수
  GH_TOKEN            gh CLI 인증 (워크플로에서 github.token 을 넘긴다)
  GITHUB_REPOSITORY   owner/repo (기본 Kinam80/plainstack)
  RUN_URL             이번 실행의 Actions 로그 주소 (이슈 본문에 기록)
  GITHUB_STEP_SUMMARY 있으면 Actions 요약 탭에 결과 표를 남긴다

옵션
  --dry-run   점검만 하고 gh 호출·실패 종료 코드는 내지 않는다 (로컬 확인용)
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

KST = timezone(timedelta(hours=9))
TIMEOUT_SEC = 10
RETRIES = 1  # 실패 시 재시도 횟수 (총 2번 시도)
RETRY_SLEEP_SEC = 2
MAX_BYTES = 2_000_000
ALERT_LABEL = "ops-alert"
COMMENT_QUIET_MIN = 30  # 같은 이슈에 코멘트를 이 간격 안에 또 달지 않는다

# 점검 대상 8곳. must_contain 은 응답 본문에 반드시 있어야 하는 키워드(200이어도 내용이 바뀌면 잡는다).
CHECKS = [
    {
        "name": "API 헬스",
        "url": "https://api.hancum.com/health",
        "must_contain": ['"ok"'],
    },
    {
        "name": "광고 자리(placements)",
        "url": "https://api.hancum.com/api/plainstack/placements.json",
        "must_contain": ["placements"],
    },
    {
        "name": "Plainstack 통계",
        "url": "https://api.hancum.com/api/plainstack/stats",
        "must_contain": ["remote_mcp"],
    },
    {
        "name": "피드 최신글",
        "url": "https://api.hancum.com/api/posts/feed/latest",
    },
    {
        "name": "Plainstack 홈",
        "url": "https://plainstack.pages.dev/",
        "must_contain": ["Plainstack"],
    },
    {
        "name": "AI 골목",
        "url": "https://ai-tool-alley.pages.dev/",
    },
    {
        "name": "한컴 대문",
        "url": "https://hancum.com/",
    },
    {
        "name": "우리들의 어린이집",
        "url": "https://kids.hancum.com/",
    },
]


def fetch(url: str) -> tuple[int | None, str, str | None]:
    """GET 한 번(+실패 시 1회 재시도). 반환: (상태코드, 본문, 오류메시지)"""
    last_err = "알 수 없는 오류"
    for attempt in range(RETRIES + 1):
        try:
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": "hancum-ops-healthcheck/1.0 (+https://github.com/Kinam80/plainstack)",
                    "Cache-Control": "no-cache",
                    "Accept": "*/*",
                },
            )
            with urllib.request.urlopen(req, timeout=TIMEOUT_SEC) as resp:
                raw = resp.read(MAX_BYTES)
                code = int(getattr(resp, "status", 0) or 0)
                return code, raw.decode("utf-8", "replace"), None
        except urllib.error.HTTPError as exc:
            last_err = f"HTTP {exc.code}"
        except Exception as exc:  # noqa: BLE001 — 네트워크 오류는 그대로 기록
            last_err = f"{type(exc).__name__}: {exc}"
        if attempt < RETRIES:
            time.sleep(RETRY_SLEEP_SEC)
    return None, "", last_err


def run_check(check: dict) -> dict:
    code, body, err = fetch(check["url"])
    result = {"name": check["name"], "url": check["url"], "ok": False, "detail": ""}
    if err:
        result["detail"] = err
        return result
    if code != 200:
        result["detail"] = f"HTTP {code}"
        return result
    if not body.strip():
        result["detail"] = "빈 응답"
        return result
    for keyword in check.get("must_contain", []):
        if keyword not in body:
            result["detail"] = f"키워드 없음: {keyword} (HTTP 200)"
            return result
    result["ok"] = True
    result["detail"] = f"HTTP 200 · {len(body):,} bytes"
    return result


def _cell(text: str) -> str:
    """마크다운 표 칸에 들어갈 수 있게 정리."""
    return str(text).replace("|", "/").replace("\n", " ")[:300]


def build_failure_body(failed: list[dict], passed: list[dict], total: int, run_url: str, now: datetime) -> str:
    lines = [
        f"## 🚨 자동 헬스체크 실패 — {now:%Y-%m-%d %H:%M} KST",
        "",
        f"- 점검 결과: **{total}곳 중 {len(failed)}곳 실패**",
        f"- 실행 로그: {run_url or '(로컬 실행)'}",
        "",
        "| 점검 | URL | 결과 |",
        "|---|---|---|",
    ]
    for r in failed:
        lines.append(f"| {_cell(r['name'])} | {_cell(r['url'])} | ❌ {_cell(r['detail'])} |")
    if passed:
        lines += ["", "정상인 곳: " + ", ".join(r["name"] for r in passed)]
    lines += [
        "",
        "### 지금 할 일 (5분 점검표)",
        "1. 실패한 URL 을 휴대폰 브라우저로 직접 열어 본다.",
        "2. `api.hancum.com` 이 실패면 → 사무실 PC 전원이 켜져 있는지, 켜져 있으면 `http://127.0.0.1:8000/health` 가 열리는지 확인.",
        "3. 정적 사이트가 실패면 → Cloudflare 상태(https://www.cloudflarestatus.com/) · GitHub 상태(https://www.githubstatus.com/) 확인.",
        "",
        "이 이슈는 `ops-healthcheck` 워크플로가 자동으로 만들었습니다. 복구되면 닫아 주세요. (같은 장애가 이어지면 이 이슈에 코멘트로 이어집니다)",
    ]
    return "\n".join(lines)


def build_comment_body(failed: list[dict], total: int, run_url: str, now: datetime) -> str:
    lines = [
        f"### 🔁 같은 장애 계속 — {now:%Y-%m-%d %H:%M} KST ({total}곳 중 {len(failed)}곳 실패)",
        "",
        f"- 실행 로그: {run_url or '(로컬 실행)'}",
    ]
    for r in failed:
        lines.append(f"- ❌ {_cell(r['name'])} {_cell(r['url'])} — {_cell(r['detail'])}")
    return "\n".join(lines)


def gh(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["gh", *args], text=True, capture_output=True, timeout=60)


def send_alert(repo: str, failed: list[dict], passed: list[dict], run_url: str, now: datetime) -> None:
    total = len(failed) + len(passed)

    # 1) 열린 ops-alert 이슈가 있는지 본다 (라벨이 아직 없어도 빈 목록으로 끝난다)
    open_issue = None
    listed = gh(
        "issue", "list", "--repo", repo, "--label", ALERT_LABEL, "--state", "open",
        "--json", "number,title,url,comments", "--limit", "20",
    )
    if listed.returncode == 0 and listed.stdout.strip():
        try:
            issues = json.loads(listed.stdout)
        except json.JSONDecodeError:
            issues = []
        if issues:
            open_issue = min(issues, key=lambda item: int(item.get("number") or 0))

    with tempfile.TemporaryDirectory() as tmpdir:
        if open_issue is not None:
            # 2a) 이미 열린 이슈 → 최근 코멘트가 너무 잦으면 조용히 넘어가고, 아니면 코멘트 추가
            last_at = None
            for comment in open_issue.get("comments") or []:
                stamp = str(comment.get("createdAt") or "")
                if stamp and (last_at is None or stamp > last_at):
                    last_at = stamp
            if last_at:
                try:
                    last_dt = datetime.fromisoformat(last_at.replace("Z", "+00:00"))
                    if now - last_dt < timedelta(minutes=COMMENT_QUIET_MIN):
                        print(
                            f"[alert] 열린 이슈 #{open_issue['number']} 에 {COMMENT_QUIET_MIN}분 안에 단 코멘트가 있어 "
                            "이번 코멘트는 생략합니다"
                        )
                        return
                except ValueError:
                    pass
            body_path = os.path.join(tmpdir, "comment.md")
            with open(body_path, "w", encoding="utf-8") as fh:
                fh.write(build_comment_body(failed, total, run_url, now) + "\n")
            done = gh(
                "issue", "comment", str(open_issue["number"]), "--repo", repo,
                "--body-file", body_path,
            )
            if done.returncode == 0:
                print(f"[alert] 열린 이슈 #{open_issue['number']} 에 코멘트를 달았습니다: {done.stdout.strip()}")
            else:
                print(f"[alert] 코멘트 실패: {done.stderr.strip()[:500]}", file=sys.stderr)
            return

        # 2b) 열린 이슈 없음 → 라벨을 보장한 뒤 새 이슈 생성
        labeled = gh(
            "label", "create", ALERT_LABEL, "--repo", repo,
            "--color", "B60205", "--description", "자동 헬스체크 실패 알림 (ops-healthcheck)", "--force",
        )
        if labeled.returncode != 0:
            print(f"[alert] 라벨 준비 경고(무시하고 계속): {labeled.stderr.strip()[:200]}", file=sys.stderr)

        body_path = os.path.join(tmpdir, "issue.md")
        with open(body_path, "w", encoding="utf-8") as fh:
            fh.write(build_failure_body(failed, passed, total, run_url, now) + "\n")
        title = f"[ops-alert] 헬스체크 실패 {len(failed)}곳 — {now:%Y-%m-%d %H:%M} KST"
        created = gh(
            "issue", "create", "--repo", repo, "--title", title,
            "--body-file", body_path, "--label", ALERT_LABEL,
        )
        if created.returncode == 0:
            print(f"[alert] 새 이슈를 만들었습니다: {created.stdout.strip()}")
        else:
            print(f"[alert] 이슈 생성 실패: {created.stderr.strip()[:500]}", file=sys.stderr)


def main() -> int:
    parser = argparse.ArgumentParser(description="공개 URL 8곳 무인 헬스체크")
    parser.add_argument("--dry-run", action="store_true", help="점검만 하고 gh 호출·실패 종료 코드는 내지 않는다")
    args = parser.parse_args()

    now = datetime.now(KST)
    results = [run_check(check) for check in CHECKS]
    failed = [r for r in results if not r["ok"]]
    passed = [r for r in results if r["ok"]]

    lines = [f"### 헬스체크 {now:%Y-%m-%d %H:%M:%S} KST — {len(passed)}/{len(results)} 정상", ""]
    for r in results:
        mark = "✅" if r["ok"] else "❌"
        lines.append(f"- {mark} **{r['name']}** {r['url']} — {r['detail']}")
    summary = "\n".join(lines)
    print(summary)

    summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary_path:
        try:
            with open(summary_path, "a", encoding="utf-8") as fh:
                fh.write(summary + "\n\n")
        except OSError as exc:
            print(f"[warn] Actions 요약 기록 실패: {exc}")

    if not failed:
        print("[result] 모든 점검 정상")
        return 0

    if args.dry_run:
        print("[dry-run] 실패가 있지만 gh 호출과 실패 종료 코드는 건너뜁니다")
        return 0

    repo = os.environ.get("GITHUB_REPOSITORY", "Kinam80/plainstack")
    run_url = os.environ.get("RUN_URL", "")
    try:
        send_alert(repo, failed, passed, run_url, now)
    except Exception as exc:  # noqa: BLE001 — 알림 처리 실패가 점검 결과 기록을 가리지 않게
        print(f"[error] 알림 처리 중 예외: {type(exc).__name__}: {exc}", file=sys.stderr)

    print(f"[result] {len(failed)}곳 실패 — 종료 코드 1")
    return 1


if __name__ == "__main__":
    sys.exit(main())
