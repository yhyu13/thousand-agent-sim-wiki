---
name: wiki-debate-tribunal
description: 3-Seat Pro-Forum Adversarial Debate Tribunal for OpenLLMWiki v2.0 Dual-Zone Epistemic Ontology. Prepares status-blinded dockets from raw/ evidence, specifies physically isolated Counsel, Prosecutor, Bounded Rebuttal, and Epistemic Judge seat contracts, enforces mechanical quote/session/veto verification, and applies sealed verdicts into Truth Core vs. Auxiliary Do-Not-Assert Ledger.
---

# wiki-debate-tribunal — 3-Seat Pro-Forum Adversarial Debate Tribunal (`B != E`)

`wiki-debate-tribunal` adjudicates every `conclusion/*.md` entering or upgrading in an OpenLLMWiki v2.0 repository. Instead of letting a single LLM author and self-certify `status: solid` claims, every claim undergoes an adversarial cross-examination across **three physically isolated subagent contexts** (`Counsel`, `Prosecutor`, `Epistemic Judge`) governed by deterministic mechanical verification and a **One-Counterexample Veto** (never majority voting).

---

## Dual-Zone Epistemic Destinations

| Verdict `status` | `epistemic_zone` | `assertable` | Meaning & Mandatory Fields |
| --- | --- | --- | --- |
| `verified` | `truth_core` | `true` | Empirically observed/reproduced across `scope_boundary`; zero surviving `fatal` indictments; `confidence` in `["fact", "high-inference"]`. |
| `conditional` | `truth_core` | `true` | Holds **only** when explicit `scope_boundary` predicates hold; counterexamples/exceptions outside boundary documented; `confidence` in `["fact", "high-inference"]`. |
| `guard` | `truth_core` | `true` | Normative operational safety rule / architectural policy; eligible for active `applies_to` and `enforced_by` bindings. |
| `refuted` | `auxiliary` | `false` (`do_not_assert`) | Disproven in its stated scope by reproducible evidence. Requires `counterexample` (`>= 10` chars) and strips active operational hooks. |
| `agnostic` | `auxiliary` | `false` (`do_not_assert`) | Unproven, single-incident without branch coverage, tied contest, or future forecast. Requires `agnostic_reason` (`untested \| forecast_hypothesis \| contested_tie \| insufficient_evidence`) + `decisive_test` (`>= 10` chars). |

---

## End-to-End Orchestration Protocol

Each seat **must** be executed in its own physically isolated subagent session (`counsel_run_id != prosecutor_run_id != judge_run_id`, using each subagent's unique `conversationId` as its cryptographic `*_run_id` receipt). Never simulate multiple seats in one conversation.

### Step 1 — Prepare Blinded Docket (`0` LLM)
```bash
node skills/wiki-debate-tribunal/scripts/prepare-docket.mjs \
  --root <wiki-root> \
  --card conclusion/<slug>.md \
  --out <scratch-dir>/docket.json
```
- Scrubs legacy `status` to `"UNDER_TRIAL"` (status-quo blindfold).
- Extracts numbered physical lines (`L0012: ...`), SHA-256 fragment hashes, and `±30` surrounding context lines for valid `evidence_sources`.
- Handles malformed/legacy anchors resiliently without throwing (`docket_anomalies[]`: `MISSING_LINE_ANCHOR`, `OUT_OF_RANGE_LINE_ANCHOR`, `MISSING_RAW_FILE`) and attaches up to 250 available lines of existing `raw/` files for re-anchoring or indictment.
- Attaches up to 15 numbered `uncited_raw_candidates[]` across `raw/**` matching `related_entities` and `canonical-terms.json` so Prosecutor can detect cherry-picked omissions.

### Step 2 — Seat 1: Counsel (`prompts/seat1-counsel.md`)
Dispatch a fresh subagent with `docket.json` and `prompts/seat1-counsel.md` to produce `counsel-brief.json`.

### Step 3 — Seat 2: Prosecutor (`prompts/seat2-prosecutor.md`)
Dispatch a **separate** fresh subagent with `docket.json`, `counsel-brief.json`, and `prompts/seat2-prosecutor.md` to audit all 5 vectors (`V1_CITATION_ENTAILMENT` .. `V5_CIRCULAR_FALSIFIER`) and produce `prosecutor-brief.json`.

### Step 4 — Seat 1b: Bounded Rebuttal (`prompts/seat1b-rebuttal.md`)
If `prosecutorBrief.indictments.length > 0`, resume or invoke Counsel (`<= 150` words) with `prosecutor-brief.json` and `prompts/seat1b-rebuttal.md` to produce `counsel-rebuttal.json` (`refute_with_quote`, `narrow_scope`, or `concede_demotion_or_split`).

### Step 5 — Pre-Judge Mechanical Quote & Session Gate (`0` LLM)
```bash
node skills/wiki-debate-tribunal/scripts/verify-debate.mjs \
  --verify-briefs \
  --root <wiki-root> \
  --docket <scratch-dir>/docket.json \
  --counsel <scratch-dir>/counsel-brief.json \
  --prosecutor <scratch-dir>/prosecutor-brief.json \
  [--rebuttal <scratch-dir>/counsel-rebuttal.json]
```
- Aborts with `DEBATE-SESSION-COLLISION` if `counsel_run_id` and `prosecutor_run_id` collide.
- Aborts with `MISTRIAL_QUOTE_MISMATCH` if any `source_span` (`raw/...#La-Lb`) is out of range or any `verbatim_quote` is paraphrased/fabricated instead of an exact substring of lines `a..b` on disk.

### Step 6 — Seat 3: Epistemic Judge (`prompts/seat3-judge.md`)
Dispatch a **third** isolated subagent with `docket.json`, the mechanically verified briefs, and `prompts/seat3-judge.md` to apply Law 1 (Uncited = 0 Weight), Law 2 (One-Counterexample Veto), Law 3 (Future/Untested -> Agnostic), and the Counter-Thesis / Over-Broad Split Rule, producing `judge-verdict.json`.

### Step 7 — Full Verification & Verdict Application (`0` LLM)
```bash
node skills/wiki-debate-tribunal/scripts/verify-debate.mjs \
  --verify-full \
  --root <wiki-root> \
  --docket <scratch-dir>/docket.json \
  --counsel <scratch-dir>/counsel-brief.json \
  --prosecutor <scratch-dir>/prosecutor-brief.json \
  [--rebuttal <scratch-dir>/counsel-rebuttal.json] \
  --verdict <scratch-dir>/judge-verdict.json

node skills/wiki-debate-tribunal/scripts/apply-verdict.mjs \
  --root <wiki-root> \
  --card conclusion/<slug>.md \
  --docket <scratch-dir>/docket.json \
  --counsel <scratch-dir>/counsel-brief.json \
  --prosecutor <scratch-dir>/prosecutor-brief.json \
  [--rebuttal <scratch-dir>/counsel-rebuttal.json] \
  --verdict <scratch-dir>/judge-verdict.json
```
- Writes sealed `debates/<slug>.md` receipt + Pro-Forum transcript, updates `conclusion/<slug>.md` with exact `CON-09` SHA-256 `evidence_hashes`, retains unstricken foundational `evidence_sources`, strips operational hooks if demoted to `auxiliary`, and emits 1-to-1 `conclusion/<slug>--<suffix>.md` + `debates/<slug>--<suffix>.md` when `split_auxiliary` is ordered.

### Step 8 — Repository Calibration Audit & 10-Mutation Self-Test (`0` LLM)
```bash
# Audit an upgraded wiki repository (flags RUBBER_STAMP_SUSPECTED if >=5 conclusions are 100% verified)
node skills/wiki-debate-tribunal/scripts/verify-debate.mjs --audit-repo --root <wiki-root> [--strict-calibration]

# Execute all 10 M1 negative fault mutations (M1.1..M1.10) in temporary sandboxes
node skills/wiki-debate-tribunal/scripts/verify-debate.mjs --self-test
```

### Step 9 — Session Trace Archival & Exact Host Model Provenance (`0` LLM)
```bash
python skills/wiki-debate-tribunal/scripts/archive-debate-traces.py --archive --root <wiki-root>
python skills/wiki-debate-tribunal/scripts/archive-debate-traces.py --verify --root <wiki-root>
```
- Extracts exact host model IDs (e.g. `gemini-4-hydrogen-tiered-high (flash)`, `gemini-4-carbon-high (pro)`), token telemetry, and sanitized session transcripts into `debates/traces/session-traces.zip` + `debates/traces/trace-manifest.json`, and stamps `counsel_model`, `prosecutor_model`, `judge_model`, and `*_trace` archive pointers into every `debates/*.md` receipt.
