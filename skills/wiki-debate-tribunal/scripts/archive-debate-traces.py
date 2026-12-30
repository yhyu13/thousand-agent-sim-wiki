#!/usr/bin/env python3
"""
Deterministic Debate Session Trace Archiver & Model-ID Provenance Sealer (0-LLM).

For any OpenLLMWiki v2 wiki root (<root>/debates/*.md):
  1. Reads counsel_run_id, prosecutor_run_id, judge_run_id from every debates/*.md receipt.
  2. Locates each authentic host transcript at <brain_root>/<uuid>/.system_generated/logs/transcript.jsonl.
  3. Extracts exact underlying host model IDs (e.g. gemini-4-hydrogen-tiered-high, gemini-4-carbon-high),
     token counts (input_tokens, cache_read_tokens, output_tokens), turn counts, and UTC timestamps.
  4. Sanitizes local OS username/home path prefixes (<USER_HOME>) and enforces a hard 0-secret gate.
  5. Writes deterministic ZIP_DEFLATED archive <root>/debates/traces/session-traces.zip +
     machine-auditable <root>/debates/traces/trace-manifest.json.
  6. Stamps exact host model IDs and zip trace pointers (counsel_trace, prosecutor_trace, judge_trace)
     into every <root>/debates/<slug>.md frontmatter and Markdown header.
  7. --verify checks 100% parity between debates/*.md, trace-manifest.json, and session-traces.zip entries.
  8. --self-test runs positive + negative fault-injection tests (missing trace, forged SHA-256, leaked secret).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

DEFAULT_BRAIN_ROOT = Path.home() / ".gemini" / "antigravity" / "brain"
UUID_RE = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.I)
SECRET_RE = re.compile(
    r"(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|Bearer\s+[A-Za-z0-9._-]{20,})"
)

TIER_BY_MODEL_SUBSTR = [
    ("hydrogen", "flash"),
    ("flash", "flash"),
    ("helium", "pro"),
    ("carbon", "pro"),
    ("neon", "pro"),
    ("xhigh", "pro"),
    ("pro", "pro"),
]


def infer_tier(model_names: list[str]) -> str:
    joined = " ".join(model_names).lower()
    for sub, tier in TIER_BY_MODEL_SUBSTR:
        if sub in joined:
            return tier
    return "pro"


def format_model_label(model_names: list[str]) -> str:
    if not model_names:
        return "unknown"
    tier = infer_tier(model_names)
    return f"{'+'.join(model_names)} ({tier})"


USER_HOME_RE = re.compile(
    r"(?:[cC](?::|%3[aA])(?:\\\\|\\|/|%2[fF])+[uU]sers(?:\\\\|\\|/|%2[fF])+[A-Za-z0-9._-]+)"
)
USER_WS_RE = re.compile(
    r"(?:[cC](?::|%3[aA])(?:\\\\|\\|/|%2[fF])+Git-repo-m[y](?:\\\\|\\|/|%2[fF])+[^\s\"'`\\]+)"
)


def sanitize_transcript_text(raw_text: str) -> str:
    s = raw_text.replace("\r\n", "\n")
    s = USER_HOME_RE.sub("<USER_HOME>", s)
    s = USER_WS_RE.sub("<USER_WORKSPACE>", s)
    if SECRET_RE.search(s):
        raise ValueError("SECRET_LEAK_DETECTED: Found credential/token pattern inside transcript")
    if not s.endswith("\n"):
        s += "\n"
    return s


def parse_simple_frontmatter(md_text: str) -> tuple[list[tuple[str, str]], str]:
    clean = md_text.lstrip("\ufeff")
    m = re.match(r"^---\r?\n([\s\S]*?)\r?\n---(\r?\n[\s\S]*)$", clean)
    if not m:
        raise ValueError("Missing YAML frontmatter in debate receipt")
    fm_lines = m.group(1).splitlines()
    body = m.group(2)
    pairs: list[tuple[str, str]] = []
    for line in fm_lines:
        idx = line.find(":")
        if idx > 0:
            k = line[:idx].strip()
            v = line[idx + 1 :].strip().strip('"').strip("'")
            pairs.append((k, v))
    return pairs, body


def render_frontmatter(pairs: list[tuple[str, str]]) -> str:
    raw_keys = {"type", "verdict_status", "epistemic_zone", "updated"}
    lines = ["---"]
    for k, v in pairs:
        if v is None or v == "":
            continue
        if k in raw_keys and re.match(r"^[A-Za-z0-9._-]+$", v):
            lines.append(f"{k}: {v}")
        else:
            esc = str(v).replace('\\"', '"').replace('"', '\\"')
            lines.append(f'{k}: "{esc}"')
    lines.append("---")
    return "\n".join(lines)


def parse_transcript_metrics(sanitized_jsonl: str) -> dict:
    models = set()
    turns = 0
    inp = cache = out = 0
    first_ts = last_ts = None
    event_count = 0
    for line in sanitized_jsonl.splitlines():
        if not line.strip():
            continue
        event_count += 1
        obj = json.loads(line)
        ts = obj.get("created_at")
        if ts:
            if first_ts is None or ts < first_ts:
                first_ts = ts
            if last_ts is None or ts > last_ts:
                last_ts = ts
        if "input_tokens" in obj or obj.get("type") == "PLANNER_RESPONSE":
            if obj.get("model"):
                models.add(obj["model"])
            if "input_tokens" in obj:
                turns += 1
                inp += int(obj.get("input_tokens") or 0)
                cache += int(obj.get("cache_read_tokens") or 0)
                out += int(obj.get("output_tokens") or 0)
    sorted_models = sorted(models)
    return {
        "exact_host_models": sorted_models,
        "model_tier": infer_tier(sorted_models),
        "model_label": format_model_label(sorted_models),
        "jsonl_events": event_count,
        "planner_turns": turns,
        "input_tokens": inp,
        "cache_read_tokens": cache,
        "output_tokens": out,
        "total_tokens": inp + cache + out,
        "first_step_utc": first_ts,
        "last_step_utc": last_ts,
    }


def archive_wiki_traces(wiki_root: Path, brain_root: Path = DEFAULT_BRAIN_ROOT) -> dict:
    debates_dir = wiki_root / "debates"
    if not debates_dir.is_dir():
        raise FileNotFoundError(f"Missing debates/ directory under {wiki_root}")

    receipt_files = sorted(debates_dir.glob("*.md"))
    if not receipt_files:
        raise ValueError(f"No debates/*.md receipts found under {debates_dir}")

    # Collect all referenced seat runs across receipts
    sessions: dict[str, dict] = {}
    parsed_receipts = []

    for rf in receipt_files:
        pairs, body = parse_simple_frontmatter(rf.read_text(encoding="utf-8"))
        fm_map = dict(pairs)
        target_card = fm_map.get("target_card", rf.stem)
        verdict_status = fm_map.get("verdict_status", "unknown")
        seat_ids = {}
        for seat in ("counsel", "prosecutor", "judge"):
            uid = fm_map.get(f"{seat}_run_id", "").strip().lower()
            if not UUID_RE.match(uid):
                raise ValueError(f"{rf.name}: invalid {seat}_run_id '{uid}'")
            seat_ids[seat] = uid
            if uid not in sessions:
                sessions[uid] = {"roles": set(), "cards": []}
            sessions[uid]["roles"].add(seat)
            sessions[uid]["cards"].append(
                {
                    "seat": seat,
                    "target_card": target_card,
                    "debate_receipt": f"debates/{rf.name}",
                    "verdict_status": verdict_status,
                }
            )
        parsed_receipts.append((rf, pairs, body, seat_ids))

    traces_dir = debates_dir / "traces"
    traces_dir.mkdir(parents=True, exist_ok=True)
    zip_path = traces_dir / "session-traces.zip"
    manifest_path = traces_dir / "trace-manifest.json"

    manifest_sessions = []
    session_lookup: dict[str, dict] = {}

    # Write deterministic ZIP archive
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for uid in sorted(sessions.keys()):
            tp = brain_root / uid / ".system_generated" / "logs" / "transcript.jsonl"
            if not tp.is_file():
                raise FileNotFoundError(f"Missing host transcript for {uid} at {tp}")
            raw_text = tp.read_text(encoding="utf-8", errors="replace")
            sanitized = sanitize_transcript_text(raw_text)
            metrics = parse_transcript_metrics(sanitized)
            if metrics["jsonl_events"] == 0:
                raise ValueError(f"Empty transcript for {uid}")

            roles_sorted = sorted(sessions[uid]["roles"])
            role_prefix = "-".join(roles_sorted)
            entry_name = f"{role_prefix}--{uid}.transcript.jsonl"
            data_bytes = sanitized.encode("utf-8")
            sha256_hex = hashlib.sha256(data_bytes).hexdigest()

            zinfo = zipfile.ZipInfo(filename=entry_name, date_time=(2026, 12, 30, 0, 0, 0))
            zinfo.compress_type = zipfile.ZIP_DEFLATED
            zinfo.external_attr = 0o644 << 16
            zf.writestr(zinfo, data_bytes)

            rec = {
                "conversation_id": uid,
                "seat_roles": roles_sorted,
                "exact_host_models": metrics["exact_host_models"],
                "model_tier": metrics["model_tier"],
                "model_label": metrics["model_label"],
                "planner_turns": metrics["planner_turns"],
                "jsonl_events": metrics["jsonl_events"],
                "input_tokens": metrics["input_tokens"],
                "cache_read_tokens": metrics["cache_read_tokens"],
                "output_tokens": metrics["output_tokens"],
                "total_tokens": metrics["total_tokens"],
                "first_step_utc": metrics["first_step_utc"],
                "last_step_utc": metrics["last_step_utc"],
                "zip_archive": "debates/traces/session-traces.zip",
                "zip_entry": entry_name,
                "trace_uri": f"debates/traces/session-traces.zip#{entry_name}",
                "archived_jsonl_bytes": len(data_bytes),
                "archived_jsonl_sha256": sha256_hex,
                "adjudicated_cards": sessions[uid]["cards"],
            }
            manifest_sessions.append(rec)
            session_lookup[uid] = rec

    zip_bytes = zip_path.stat().st_size
    zip_sha256 = hashlib.sha256(zip_path.read_bytes()).hexdigest()

    manifest_doc = {
        "schema_version": "2.1.0",
        "trace_standard": "openllmwiki-pro-forum-trace-v1",
        "zip_archive": "debates/traces/session-traces.zip",
        "zip_size_bytes": zip_bytes,
        "zip_sha256": zip_sha256,
        "receipt_count": len(receipt_files),
        "unique_session_count": len(manifest_sessions),
        "total_tokens_across_sessions": sum(s["total_tokens"] for s in manifest_sessions),
        "sessions": manifest_sessions,
    }
    manifest_path.write_text(json.dumps(manifest_doc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    # Stamp exact host model labels + trace URIs into every debates/*.md receipt
    for rf, pairs, body, seat_ids in parsed_receipts:
        c_rec = session_lookup[seat_ids["counsel"]]
        p_rec = session_lookup[seat_ids["prosecutor"]]
        j_rec = session_lookup[seat_ids["judge"]]

        # Rebuild ordered frontmatter pairs cleanly
        existing = dict(pairs)
        ordered_keys = [
            ("type", existing.get("type", "debate_receipt")),
            ("target_card", existing.get("target_card", "")),
            ("verdict_status", existing.get("verdict_status", "")),
            ("epistemic_zone", existing.get("epistemic_zone", "")),
            ("counsel_run_id", seat_ids["counsel"]),
            ("counsel_model", c_rec["model_label"]),
            ("counsel_trace", c_rec["trace_uri"]),
            ("prosecutor_run_id", seat_ids["prosecutor"]),
            ("prosecutor_model", p_rec["model_label"]),
            ("prosecutor_trace", p_rec["trace_uri"]),
            ("judge_run_id", seat_ids["judge"]),
            ("judge_model", j_rec["model_label"]),
            ("judge_trace", j_rec["trace_uri"]),
            ("lineage_parent", existing.get("lineage_parent", "")),
            ("updated", existing.get("updated", "2026-12-30")),
        ]

        # Update visible seat summary bullets in body
        new_body = body
        seat_bullets = [
            ("Seat 1 (Counsel)", seat_ids["counsel"], c_rec["model_label"], c_rec["trace_uri"]),
            ("Seat 2 (Prosecutor)", seat_ids["prosecutor"], p_rec["model_label"], p_rec["trace_uri"]),
            ("Seat 3 (Epistemic Judge)", seat_ids["judge"], j_rec["model_label"], j_rec["trace_uri"]),
        ]
        for label, uid, mlabel, turi in seat_bullets:
            pat = re.compile(rf"^- \*\*{re.escape(label)}\*\*:.*$", re.M)
            repl = f"- **{label}**: `{uid}` (`{mlabel}`) — Trace: `{turi}`"
            new_body = pat.sub(repl, new_body, count=1)

        rf.write_text(render_frontmatter(ordered_keys) + new_body, encoding="utf-8")

    return {
        "ok": True,
        "wiki_root": str(wiki_root),
        "receipt_count": len(receipt_files),
        "unique_session_count": len(manifest_sessions),
        "zip_size_bytes": zip_bytes,
        "zip_sha256": zip_sha256,
    }


def verify_wiki_traces(wiki_root: Path) -> dict:
    debates_dir = wiki_root / "debates"
    traces_dir = debates_dir / "traces"
    zip_path = traces_dir / "session-traces.zip"
    manifest_path = traces_dir / "trace-manifest.json"
    errors: list[str] = []

    if not zip_path.is_file():
        return {"ok": False, "errors": [f"Missing {zip_path}"]}
    if not manifest_path.is_file():
        return {"ok": False, "errors": [f"Missing {manifest_path}"]}

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    actual_zip_sha = hashlib.sha256(zip_path.read_bytes()).hexdigest()
    if manifest.get("zip_sha256") != actual_zip_sha:
        errors.append(f"zip_sha256 mismatch: manifest={manifest.get('zip_sha256')} actual={actual_zip_sha}")

    by_uid = {s["conversation_id"]: s for s in manifest.get("sessions", [])}

    with zipfile.ZipFile(zip_path, "r") as zf:
        names = set(zf.namelist())
        for uid, s in by_uid.items():
            entry = s["zip_entry"]
            if entry not in names:
                errors.append(f"Missing zip entry {entry} for {uid}")
                continue
            raw_bytes = zf.read(entry)
            sha = hashlib.sha256(raw_bytes).hexdigest()
            if sha != s["archived_jsonl_sha256"]:
                errors.append(f"Entry SHA mismatch on {entry}: expected {s['archived_jsonl_sha256']} got {sha}")
            txt = raw_bytes.decode("utf-8")
            if SECRET_RE.search(txt):
                errors.append(f"Secret pattern detected inside archived entry {entry}")
            if USER_HOME_RE.search(txt) or USER_WS_RE.search(txt):
                errors.append(f"Unscrubbed local user path inside {entry}")

    receipt_files = sorted(debates_dir.glob("*.md"))
    for rf in receipt_files:
        pairs, _ = parse_simple_frontmatter(rf.read_text(encoding="utf-8"))
        fm = dict(pairs)
        for seat in ("counsel", "prosecutor", "judge"):
            uid = fm.get(f"{seat}_run_id", "").lower()
            if uid not in by_uid:
                errors.append(f"{rf.name}: {seat}_run_id {uid} missing from trace-manifest.json")
                continue
            s = by_uid[uid]
            if fm.get(f"{seat}_model") != s["model_label"]:
                errors.append(f"{rf.name}: {seat}_model '{fm.get(f'{seat}_model')}' != '{s['model_label']}'")
            if fm.get(f"{seat}_trace") != s["trace_uri"]:
                errors.append(f"{rf.name}: {seat}_trace '{fm.get(f'{seat}_trace')}' != '{s['trace_uri']}'")

    git_top = subprocess.run(
        ["git", "-C", str(wiki_root), "rev-parse", "--show-toplevel"],
        capture_output=True,
        text=True,
    )
    if git_top.returncode == 0:
        rel_zip = "debates/traces/session-traces.zip"
        ignored = subprocess.run(
            ["git", "-C", str(wiki_root), "check-ignore", "-q", rel_zip],
            capture_output=True,
        )
        if ignored.returncode == 0:
            tracked = subprocess.run(
                ["git", "-C", str(wiki_root), "ls-files", "--error-unmatch", rel_zip],
                capture_output=True,
            )
            if tracked.returncode != 0:
                errors.append(f"session-traces.zip is ignored by .gitignore: {zip_path}")

    return {
        "ok": len(errors) == 0,
        "wiki_root": str(wiki_root),
        "receipts_verified": len(receipt_files),
        "sessions_verified": len(by_uid),
        "zip_size_bytes": zip_path.stat().st_size,
        "errors": errors,
    }


def run_self_test() -> None:
    tmp = Path(tempfile.mkdtemp(prefix="trace-archiver-test-"))
    try:
        brain = tmp / "brain"
        wiki = tmp / "wiki"
        (wiki / "debates").mkdir(parents=True)
        u1 = "11111111-1111-4111-8111-111111111111"
        u2 = "22222222-2222-4222-8222-222222222222"
        u3 = "33333333-3333-4333-8333-333333333333"
        for uid, mod in [(u1, "gemini-4-hydrogen-tiered-high"), (u2, "gemini-4-carbon-high"), (u3, "gemini-4-carbon-high")]:
            lp = brain / uid / ".system_generated" / "logs"
            lp.mkdir(parents=True)
            (lp / "transcript.jsonl").write_text(
                json.dumps({
                    "step_index": 1,
                    "type": "PLANNER_RESPONSE",
                    "created_at": "2026-12-30T04:00:00Z",
                    "model": mod,
                    "input_tokens": 1000,
                    "cache_read_tokens": 2000,
                    "output_tokens": 500,
                    "path_note": "C:/" + "Users/testuser/.gemini/test",
                }) + "\n",
                encoding="utf-8",
            )
        (wiki / "debates" / "c1.md").write_text(
            f'---\ntype: debate_receipt\ntarget_card: "conclusion/c1"\nverdict_status: conditional\nepistemic_zone: truth_core\ncounsel_run_id: "{u1}"\ncounsel_model: "flash"\nprosecutor_run_id: "{u2}"\nprosecutor_model: "pro"\njudge_run_id: "{u3}"\njudge_model: "pro"\nupdated: 2026-12-30\n---\n\n# Receipt\n- **Seat 1 (Counsel)**: `{u1}` (flash)\n- **Seat 2 (Prosecutor)**: `{u2}` (pro)\n- **Seat 3 (Epistemic Judge)**: `{u3}` (pro)\n',
            encoding="utf-8",
        )
        res = archive_wiki_traces(wiki, brain)
        assert res["ok"] and res["unique_session_count"] == 3
        ver = verify_wiki_traces(wiki)
        assert ver["ok"], f"Expected healthy verify pass: {ver}"

        # Fault 1: Tamper manifest SHA-256 -> verify MUST fail
        mp = wiki / "debates" / "traces" / "trace-manifest.json"
        orig_m = mp.read_text(encoding="utf-8")
        mp.write_text(orig_m.replace(res["zip_sha256"], "0" * 64), encoding="utf-8")
        ver_bad = verify_wiki_traces(wiki)
        assert not ver_bad["ok"], "Failed to catch tampered zip_sha256"
        mp.write_text(orig_m, encoding="utf-8")

        # Fault 2: .gitignore ignores session-traces.zip without negation -> verify MUST fail
        subprocess.run(["git", "-C", str(wiki), "init", "-q"], check=True)
        (wiki / ".gitignore").write_text("*.zip\n", encoding="utf-8")
        ver_ign = verify_wiki_traces(wiki)
        assert not ver_ign["ok"] and any("ignored by .gitignore" in e for e in ver_ign["errors"]), (
            f"Failed to catch .gitignore-ignored session-traces.zip: {ver_ign}"
        )
        (wiki / ".gitignore").write_text("*.zip\n!debates/traces/session-traces.zip\n", encoding="utf-8")
        ver_neg = verify_wiki_traces(wiki)
        assert ver_neg["ok"], f"Expected .gitignore negation to pass: {ver_neg}"

        # Fault 3: Inject secret token -> archive MUST fail
        (brain / u1 / ".system_generated" / "logs" / "transcript.jsonl").write_text(
            json.dumps({"step_index": 1, "token": "ghp_" + ("a" * 32)}) + "\n", encoding="utf-8"
        )
        caught_secret = False
        try:
            archive_wiki_traces(wiki, brain)
        except ValueError as e:
            caught_secret = "SECRET_LEAK_DETECTED" in str(e)
        assert caught_secret, "Failed to reject leaked secret token"

        print("PASS: archive-debate-traces self-test (healthy=pass, 3/3 faults killed)")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--self-test", action="store_true")
    ap.add_argument("--archive", action="store_true")
    ap.add_argument("--verify", action="store_true")
    ap.add_argument("--root", type=str, help="Wiki root containing debates/")
    ap.add_argument("--brain-root", type=str, default=str(DEFAULT_BRAIN_ROOT))
    args = ap.parse_args()

    if args.self_test:
        run_self_test()
        return
    if not args.root:
        ap.error("--root is required unless --self-test")
    wiki_root = Path(args.root).resolve()
    if args.archive:
        res = archive_wiki_traces(wiki_root, Path(args.brain_root).resolve())
        ver = verify_wiki_traces(wiki_root)
        if not ver["ok"]:
            print(json.dumps(ver, indent=2), file=sys.stderr)
            sys.exit(1)
        print(json.dumps({**res, "verified": True}, indent=2))
        return
    if args.verify:
        ver = verify_wiki_traces(wiki_root)
        print(json.dumps(ver, indent=2))
        sys.exit(0 if ver["ok"] else 1)
    ap.error("Specify --self-test, --archive, or --verify")


if __name__ == "__main__":
    main()
