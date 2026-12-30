---
type: debate_receipt
target_card: "conclusion/sim-1000x30-inject-parity"
verdict_status: conditional
epistemic_zone: truth_core
counsel_run_id: "023fef0f-38d1-4fd7-8833-e021cb1ac6c5"
counsel_model: "gemini-4-hydrogen-tiered-high (flash)"
counsel_trace: "debates/traces/session-traces.zip#counsel--023fef0f-38d1-4fd7-8833-e021cb1ac6c5.transcript.jsonl"
prosecutor_run_id: "a570546e-1a99-4980-acba-f1b22491f83c"
prosecutor_model: "gemini-helium-tiered-xhigh (pro)"
prosecutor_trace: "debates/traces/session-traces.zip#prosecutor--a570546e-1a99-4980-acba-f1b22491f83c.transcript.jsonl"
judge_run_id: "6d8ee55b-45ca-4e44-a090-bd87f9f260ce"
judge_model: "gemini-helium-tiered-xhigh (pro)"
judge_trace: "debates/traces/session-traces.zip#judge--6d8ee55b-45ca-4e44-a090-bd87f9f260ce.transcript.jsonl"
updated: 2026-12-30
---

# Pro-Forum Debate Receipt — `conclusion/sim-1000x30-inject-parity`

- **Verdict Status**: `conditional` (`epistemic_zone: truth_core`, `assertable: true`)
- **Seat 1 (Counsel)**: `023fef0f-38d1-4fd7-8833-e021cb1ac6c5` (`gemini-4-hydrogen-tiered-high (flash)`) — Trace: `debates/traces/session-traces.zip#counsel--023fef0f-38d1-4fd7-8833-e021cb1ac6c5.transcript.jsonl`
- **Seat 2 (Prosecutor)**: `a570546e-1a99-4980-acba-f1b22491f83c` (`gemini-helium-tiered-xhigh (pro)`) — Trace: `debates/traces/session-traces.zip#prosecutor--a570546e-1a99-4980-acba-f1b22491f83c.transcript.jsonl`
- **Seat 3 (Epistemic Judge)**: `6d8ee55b-45ca-4e44-a090-bd87f9f260ce` (`gemini-helium-tiered-xhigh (pro)`) — Trace: `debates/traces/session-traces.zip#judge--6d8ee55b-45ca-4e44-a090-bd87f9f260ce.transcript.jsonl`

## 1. Seat 1 — Counsel Brief & Entailment Map

- **Proposed Claim**: 同失败配置下1000x30全注入demo完成4320步且world_hash与浸泡跑逐位一致
- **Epistemic Kind**: `empirical` (recommended: `verified`)
- **Proposed Scope Boundary**: demos/overnight_town.py v3.38+、seed=20260818、1000 居民 × 30 夜（4320 ticks）Mock 实测；仅在保留同一限流/坏 JSON 风暴窗口与基线 p_rate/p_bad/p_invalid 配置下对 world_hash 成立，final_hash 因 rollback 审计痕而不同，且不适用于与零失败 clean_* 对照
- **Falsification Condition**: 若相同 seed=20260818 与同失败配置下 inject_1000x30_report.json 的 ticks_completed < 4320、violations_unresolved 非空，或其 world_hash、cost_usd、llm_calls 与 growth_1000x30_report.json 不相等，则本结论被证伪

### Entailment Map
1. **Clause**: 全注入跑状态为 GREEN
   - **Span**: `raw/benchmarks/inject_1000x30_report.json#L2-L2`
   - **Verbatim Quote**: "  "status": "GREEN","
2. **Clause**: 全注入跑完成 4320 步且自 tick 1728 恢复
   - **Span**: `raw/benchmarks/inject_1000x30_report.json#L6-L6`
   - **Verbatim Quote**: "  "ticks_completed": 4320,"
3. **Clause**: 全注入跑从 tick 1728 恢复执行
   - **Span**: `raw/benchmarks/inject_1000x30_report.json#L8-L8`
   - **Verbatim Quote**: "  "resumed_from_tick": 1728,"
4. **Clause**: 全注入跑吸收 1 次污染回滚与 1 次崩溃恢复
   - **Span**: `raw/benchmarks/inject_1000x30_report.json#L48-L48`
   - **Verbatim Quote**: "  "interventions_rollbacks": 1,"
5. **Clause**: 全注入跑记录崩溃恢复次数为 1
   - **Span**: `raw/benchmarks/inject_1000x30_report.json#L104-L104`
   - **Verbatim Quote**: "  "crashes_recovered": 1"
6. **Clause**: 全注入跑 world_hash 为 770fa4f63e637fdefb468f8f882ec3ca2ac3fa4bca6d342e1a7a86248af84adf
   - **Span**: `raw/benchmarks/inject_1000x30_report.json#L102-L102`
   - **Verbatim Quote**: "  "world_hash": "770fa4f63e637fdefb468f8f882ec3ca2ac3fa4bca6d342e1a7a86248af84adf","
7. **Clause**: 30 夜浸泡对照跑 world_hash 与全注入跑逐位一致
   - **Span**: `raw/benchmarks/growth_1000x30_report.json#L101-L101`
   - **Verbatim Quote**: "  "world_hash": "770fa4f63e637fdefb468f8f882ec3ca2ac3fa4bca6d342e1a7a86248af84adf","
8. **Clause**: 04-roi.md 明确该一致性仅在同失败配置（风暴窗口与基线 p_* 均同）下成立
   - **Span**: `raw/chapters/04-roi.md#L129-L129`
   - **Verbatim Quote**: "**world_hash 与干净浸泡跑逐位一致**（770fa4f6…，即 `growth_1000x30_report.json`，--no-crash 但**保留风暴**；跨干预不变量军规 8 在千人规模、**同失败配置（风暴窗口 + 基线 p_rate/p_bad/p_invalid 均同）**下成立"

## 2. Seat 2 — Prosecutor 5-Vector Audit & Indictments

### 5-Vector Audit
- **`V1_CITATION_ENTAILMENT`**: Core world_hash equality (770fa4f6...) and 4320/4320 GREEN status are genuinely entailed by inject_1000x30_report.json#L2-L10, #L102-L104 and growth_1000x30_report.json#L101-L103, and 04-roi.md#L129 summarizes cost/calls parity. Defect (scope_leak, IND-02): original card body asserts violations_unresolved=[] and llm_calls (3672) / cost_usd ($2.898349) parity with growth, and Counsel's falsification_condition tests violations_unresolved, cost_usd, and llm_calls, yet neither evidence_sources nor entailment_map cites inject_1000x30_report.json#L49-L50 (violations_detected: 1, violations_unresolved: []) or growth_1000x30_report.json#L29 / #L41.
- **`V2_OMITTED_COUNTEREVIDENCE`**: Defect (scope_leak, IND-01): raw/STATUS.md#L67 explicitly reveals that in this exact 1000x30 config both interventions fell on the 6-tick checkpoint boundary (crash 1728%6=0 replayed 0 ticks; corrupt 3024%6=0 rolled back and replayed 1 tick). Neither the original card nor Counsel discloses that resumed_from_tick=1728 performed zero-tick crash replay, leaving multi-tick crash replay supported only by unit tests rather than this benchmark. Counsel did properly disclose final_hash divergence (31ba608d... vs 62f736e0...) and same-failure-config requirement (probeB/C).
- **`V3_SCOPE_SUBJECT_INFLATION`**: Pass with narrowing noted: Counsel's proposed_claim and scope_boundary appropriately pin the result to demos/overnight_town.py v3.38+, seed=20260818, 1000x30 Mock, and identical failure config (storm windows + baseline p_rate/p_bad/p_invalid). Remaining caveat from IND-01 applies if readers treat this single run as proving multi-tick crash replay billing parity.
- **`V4_FORECAST_AS_FACT`**: Clean: purely retrospective report of an executed 2026-11 Mock benchmark; no future hardware/model/year projections asserted.
- **`V5_CIRCULAR_FALSIFIER`**: Clean: Counsel's falsifier is concrete and empirically checkable against JSON fields (ticks_completed, violations_unresolved, world_hash, cost_usd, llm_calls). Note that raw/STATUS.md#L75 records a disproven naive expectation ('clean_* and inject share world_hash'); Judge may optionally record that as a scope warning rather than a split, since the card itself does not assert it.

### Indictments
- **`IND-01` [`scope_leak` · `V2_OMITTED_COUNTEREVIDENCE`]**: 同时注入进程崩溃（resumed_from_tick=1728、crashes_recovered=1）与名册污染回滚...且 world_hash、总成本与 llm_calls 均与同失败配置的 30 夜浸泡对照跑逐位一致
  - **Span**: `raw/STATUS.md#L67-L67`
  - **Verbatim Quote**: "**本配置干预点恰落检查点边界**（crash 1728%6=0 重放 0 tick、corrupt 3024%6=0 回滚重放 1 tick——计费恒等由回滚重放实证 tick 3024 执行两次，多 tick 崩溃重放由 55 测试相位 BLOCKER 回归覆盖，声称准确）"
  - **Defect Proof**: Both the original card and Counsel cite resumed_from_tick=1728 as evidence of crash-recovery parity without disclosing that 1728 is an exact multiple of the 6-tick checkpoint interval (0 ticks replayed). Thus this single benchmark did not exercise multi-tick crash replay or crash-replay billing de-duplication; billing idempotence in this run came solely from the 1-tick rollback replay at tick 3024.
  - **Counterexample / Missing Test**: Add a scope_boundary clause noting crash=1728%6==0 replayed 0 ticks, and reference off-boundary crash-replay testing (e.g., X not congruent to 0 mod 6, as in the unit-test suite's phase BLOCKER regression) for multi-tick replay claims.
- **`IND-02` [`scope_leak` · `V1_CITATION_ENTAILMENT`]**: violations_unresolved=[] / 原文及 Counsel falsification_condition 校验 violations_unresolved、cost_usd、llm_calls 相等
  - **Span**: `raw/benchmarks/inject_1000x30_report.json#L50-L50`
  - **Verbatim Quote**: "  "violations_unresolved": [],"
  - **Defect Proof**: Original evidence_sources cites inject_1000x30_report.json#L2-L10, #L41-L48, #L102-L104 and growth_1000x30_report.json#L101-L103, missing inject_1000x30_report.json#L49-L50 (violations_detected: 1, violations_unresolved: []) and #L29 (llm_calls: 3672) as well as growth_1000x30_report.json#L29 and #L41. Counsel's entailment_map likewise omits #L50 (and #L29/#L41 of both JSON files) even though its falsification_condition directly checks those fields.
  - **Counterexample / Missing Test**: Attach direct JSON line anchors inject_1000x30_report.json#L29, #L49-L50 and growth_1000x30_report.json#L29, #L41 to entailment_map (or restrict falsification_condition to mapped clauses).

## 3. Seat 1b — Bounded Counsel Rebuttal

- *(No rebuttal round executed)*

## 4. Seat 3 — Epistemic Judge Ruling

- **Final Adjudicated Claim**: 同失败配置1000x30全注入跑完4320步且world_hash与浸泡跑一致（崩溃在存档边界）
- **Verdict**: `conditional` (confidence: `fact`)
- **Scope Boundary**: 仅限 demos/overnight_town.py v3.38+、seed=20260818、1000 居民 × 30 夜（4320 ticks）Mock 实测，且保留同一限流/坏 JSON 风暴窗口与基线 p_rate/p_bad/p_invalid 配置；该跑中 crash=1728 恰落 6-tick 存档边界（重放 0 tick），计费恒等由 tick 3024 回滚重放 1 tick 实证（多 tick 崩溃重放仅由单元测试相位回归覆盖）；final_hash 因 rollback 审计痕而不同，且不适用于与零失败 clean_* 对照。
- **Surviving Fatal Indictments**: (none)
- **Verified Evidence Spans**: raw/benchmarks/inject_1000x30_report.json#L2-L10, raw/benchmarks/inject_1000x30_report.json#L29-L29, raw/benchmarks/inject_1000x30_report.json#L41-L50, raw/benchmarks/inject_1000x30_report.json#L102-L104, raw/benchmarks/growth_1000x30_report.json#L29-L29, raw/benchmarks/growth_1000x30_report.json#L41-L41, raw/benchmarks/growth_1000x30_report.json#L101-L103, raw/chapters/04-roi.md#L129-L129, raw/STATUS.md#L67-L67, raw/STATUS.md#L75-L75

### Judicial Rationale

无 fatal 指控，核心 world_hash（770fa4f6…）、4320/4320 GREEN、cost_usd（2.898349）与 llm_calls（3672）逐位相等均被 JSON 原文直接证实；但两项 scope_leak 指控成立：IND-01 揭示 raw/STATUS.md#L67 记录崩溃点 1728 与污染点 3024 均恰落 6-tick 存档边界（崩溃重放 0 tick），故不能把该基准单独解读为多 tick 崩溃重放实证；IND-02 指出原卡与 Counsel 漏锚定两份报告的 #L29（llm_calls）、#L41（cost_usd）及 inject 报告 #L49-L50（violations_unresolved: []），本判决予以补齐并收窄至 conditional。
