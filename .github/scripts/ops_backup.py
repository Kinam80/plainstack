#!/usr/bin/env python3
"""ops-backup — 공개 API JSON 5종을 ops-snapshots/ 에 날짜별로 보관한다 (Python 표준 라이브러리만, 비밀값 0개).

저장 구조 (저장소 루트 기준)
  ops-snapshots/latest/<name>.json          마지막 정상본으로 매번 갱신
  ops-snapshots/YYYY-MM-DD/<name>.json      그날 사본 (KST 날짜)
  ops-snapshots/latest/_manifest.json       수집 시각·바이트 수·sha256
정리
  오늘(KST) 기준 31일이 지난 YYYY-MM-DD 폴더는 지운다. (latest/ 와 날짜가 아닌 폴더는 건드리지 않는다)
보안
  인증 없이 공개된 집계 JSON 5개만 내려받는다. 토큰·비밀키·개인정보는 내려받지도 저장하지도 않는다.
  (수집 URL 은 이 파일의 SOURCES 목록으로 고정되어 있다)

종료 코드
  0  모두 성공
  1  하나 이상 실패 (성공한 소스는 그래도 저장한다 — 워크플로가 커밋 후 빨간불로 표시)
"""

from __future__ import annotations

import hashlib
import json
import os
import shutil
import sys
import time
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

KST = timezone(timedelta(hours=9))
TIMEOUT_SEC = 10
RETRIES = 1  # 실패 시 재시도 횟수 (총 2번 시도)
RETRY_SLEEP_SEC = 2
MAX_BYTES = 5_000_000
KEEP_DAYS = 31
SNAPSHOT_ROOT = Path(os.environ.get("OPS_SNAPSHOT_DIR", "ops-snapshots"))

# 공개 API(인증 없음) 응답만 백업한다. 주소를 추가·변경할 때는 공개 집계 JSON 인지 반드시 확인할 것.
SOURCES = [
    ("stats", "https://api.hancum.com/api/plainstack/stats"),
    ("placements", "https://api.hancum.com/api/plainstack/placements.json"),
    ("extra-tools", "https://api.hancum.com/api/plainstack/extra-tools.json"),
    ("posts-feed-latest", "https://api.hancum.com/api/posts/feed/latest"),
    ("alley-ads", "https://api.hancum.com/api/alley/ads.json"),
]


def fetch(url: str) -> tuple[int | None, bytes, str | None]:
    """GET 한 번(+실패 시 1회 재시도). 반환: (상태코드, 원문 바이트, 오류메시지)"""
    last_err = "알 수 없는 오류"
    for attempt in range(RETRIES + 1):
        try:
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": "hancum-ops-backup/1.0 (+https://github.com/Kinam80/plainstack)",
                    "Cache-Control": "no-cache",
                    "Accept": "application/json, */*",
                },
            )
            with urllib.request.urlopen(req, timeout=TIMEOUT_SEC) as resp:
                raw = resp.read(MAX_BYTES)
                code = int(getattr(resp, "status", 0) or 0)
                return code, raw, None
        except urllib.error.HTTPError as exc:
            last_err = f"HTTP {exc.code}"
        except Exception as exc:  # noqa: BLE001 — 네트워크 오류는 그대로 기록
            last_err = f"{type(exc).__name__}: {exc}"
        if attempt < RETRIES:
            time.sleep(RETRY_SLEEP_SEC)
    return None, b"", last_err


def write_atomic(target: Path, data: bytes) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_name(target.name + ".tmp")
    tmp.write_bytes(data)
    tmp.replace(target)


def cleanup_old_days(root: Path, today: date) -> list[str]:
    """KEEP_DAYS(31일)보다 오래된 YYYY-MM-DD 폴더를 지운다."""
    removed: list[str] = []
    if not root.is_dir():
        return removed
    for child in sorted(root.iterdir()):
        if not child.is_dir():
            continue
        try:
            folder_day = date.fromisoformat(child.name)
        except ValueError:
            continue  # latest 등 날짜 폴더가 아니면 건드리지 않는다
        if (today - folder_day).days > KEEP_DAYS:
            shutil.rmtree(child)
            removed.append(child.name)
    return removed


def main() -> int:
    now = datetime.now(KST)
    today = now.date()
    day = today.isoformat()
    root = SNAPSHOT_ROOT
    (root / "latest").mkdir(parents=True, exist_ok=True)
    (root / day).mkdir(parents=True, exist_ok=True)

    entries = []
    failed = []
    for name, url in SOURCES:
        code, raw, err = fetch(url)
        entry = {"name": name, "url": url, "ok": False, "bytes": 0, "sha256": ""}
        if err:
            entry["error"] = err
            failed.append(f"{name}: {err}")
        elif code != 200:
            entry["error"] = f"HTTP {code}"
            failed.append(f"{name}: HTTP {code}")
        else:
            try:
                json.loads(raw.decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError) as exc:
                entry["error"] = f"JSON 아님: {type(exc).__name__}"
                failed.append(f"{name}: JSON 아님 ({exc})")
            else:
                if not raw.endswith(b"\n"):
                    raw = raw + b"\n"
                write_atomic(root / "latest" / f"{name}.json", raw)
                write_atomic(root / day / f"{name}.json", raw)
                entry.update(ok=True, bytes=len(raw), sha256=hashlib.sha256(raw).hexdigest())
        entries.append(entry)
        mark = "OK " if entry["ok"] else "FAIL"
        print(f"[{mark}] {name:<18} {entry.get('error') or str(entry['bytes']) + ' bytes'}  {url}")

    removed = cleanup_old_days(root, today)

    manifest = {
        "generated_at": now.isoformat(timespec="seconds"),
        "date_kst": day,
        "note": "공개 API 응답 원문 스냅숏 (토큰·비밀키·개인정보 없음)",
        "keep_days": KEEP_DAYS,
        "removed_old_folders": removed,
        "sources": entries,
    }
    write_atomic(
        root / "latest" / "_manifest.json",
        (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode("utf-8"),
    )
    if removed:
        print(f"[cleanup] 31일 지난 폴더 삭제: {', '.join(removed)}")

    ok_count = len(SOURCES) - len(failed)
    summary = [f"### 스냅숏 백업 {now:%Y-%m-%d %H:%M:%S} KST — {ok_count}/{len(SOURCES)} 성공", ""]
    for entry in entries:
        summary.append(
            f"- {'✅' if entry['ok'] else '❌'} **{entry['name']}** — "
            f"{entry.get('error') or str(entry['bytes']) + ' bytes · sha256 ' + entry['sha256'][:12]}"
        )
    if removed:
        summary.append(f"- 🧹 31일 지난 폴더 삭제: {', '.join(removed)}")
    summary_text = "\n".join(summary)
    print(summary_text)
    summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary_path:
        try:
            with open(summary_path, "a", encoding="utf-8") as fh:
                fh.write(summary_text + "\n\n")
        except OSError as exc:
            print(f"[warn] Actions 요약 기록 실패: {exc}")

    if failed:
        print(f"[result] {len(failed)}종 실패 — 성공한 소스는 저장됨, 종료 코드 1")
        return 1
    print("[result] 5종 모두 성공")
    return 0


if __name__ == "__main__":
    sys.exit(main())
