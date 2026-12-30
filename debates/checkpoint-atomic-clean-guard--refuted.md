---
type: debate_receipt
target_card: "conclusion/checkpoint-atomic-clean-guard--refuted"
verdict_status: refuted
epistemic_zone: auxiliary
counsel_run_id: "023fef0f-38d1-4fd7-8833-e021cb1ac6c5"
counsel_model: "gemini-4-hydrogen-tiered-high (flash)"
counsel_trace: "debates/traces/session-traces.zip#counsel--023fef0f-38d1-4fd7-8833-e021cb1ac6c5.transcript.jsonl"
prosecutor_run_id: "a570546e-1a99-4980-acba-f1b22491f83c"
prosecutor_model: "gemini-helium-tiered-xhigh (pro)"
prosecutor_trace: "debates/traces/session-traces.zip#prosecutor--a570546e-1a99-4980-acba-f1b22491f83c.transcript.jsonl"
judge_run_id: "6d8ee55b-45ca-4e44-a090-bd87f9f260ce"
judge_model: "gemini-helium-tiered-xhigh (pro)"
judge_trace: "debates/traces/session-traces.zip#judge--6d8ee55b-45ca-4e44-a090-bd87f9f260ce.transcript.jsonl"
lineage_parent: "conclusion/checkpoint-atomic-clean-guard"
updated: 2026-12-30
---

# Pro-Forum Debate Receipt — `conclusion/checkpoint-atomic-clean-guard--refuted`

- **Verdict Status**: `refuted` (`epistemic_zone: auxiliary`, `assertable: false`)
- **Seat 1 (Counsel)**: `023fef0f-38d1-4fd7-8833-e021cb1ac6c5` (`gemini-4-hydrogen-tiered-high (flash)`) — Trace: `debates/traces/session-traces.zip#counsel--023fef0f-38d1-4fd7-8833-e021cb1ac6c5.transcript.jsonl`
- **Seat 2 (Prosecutor)**: `a570546e-1a99-4980-acba-f1b22491f83c` (`gemini-helium-tiered-xhigh (pro)`) — Trace: `debates/traces/session-traces.zip#prosecutor--a570546e-1a99-4980-acba-f1b22491f83c.transcript.jsonl`
- **Seat 3 (Epistemic Judge)**: `6d8ee55b-45ca-4e44-a090-bd87f9f260ce` (`gemini-helium-tiered-xhigh (pro)`) — Trace: `debates/traces/session-traces.zip#judge--6d8ee55b-45ca-4e44-a090-bd87f9f260ce.transcript.jsonl`
- **Split Lineage Note**: Split auxiliary (refuted) extracted during Pro-Forum adjudication of conclusion/checkpoint-atomic-clean-guard.

## 1. Seat 1 — Counsel Brief & Entailment Map

- **Proposed Claim**: 检查点应先过看门狗体检并含RNG与所需访问时钟，回滚后立即落盘防脏态
- **Epistemic Kind**: `guard` (recommended: `guard`)
- **Proposed Scope Boundary**: 采用周期性检查点与自动回滚的多夜模拟引擎（如 demos/overnight_town.py 及其 v1/v2 事故回归）；记忆访问时钟（last_accessed）字段仅适用于依赖访问时间衰减检索的引擎（如 Generative Agents，overnight_town.py 本身简化不更新 last_accessed）
- **Falsification Condition**: 若在周期性检查点与自动回滚引擎中省略先体检后存档或回滚后立即存档，在注入 X≡5 mod 6 相位污染或回滚后崩溃窗口下仍不发生脏态持久化或审计丢失，则此工程守卫过宽

### Entailment Map
1. **Clause**: 检查点必须包含 RNG 状态、审计流长度、记忆访问时钟与干预计数
   - **Span**: `raw/chapters/03-stability.md#L33-L33`
   - **Verbatim Quote**: "- **防再犯**：检查点必须包含 RNG 状态、审计流长度、**记忆访问时钟**与干预计数，否则续跑会分叉。"
2. **Clause**: 必须先体检后存档并在回滚后立即存档，覆盖污染相位与回滚后崩溃窗口
   - **Span**: `raw/chapters/03-stability.md#L33-L33`
   - **Verbatim Quote**: "**先体检后存档，检查点只存看门狗验证过的干净状态；回滚后立即存档，干预审计即时持久化**（v2 存档相位 BLOCKER 与干预丢失 MAJOR，回归测试覆盖 (X+1)%6==0 污染相位与回滚后崩溃窗口）"
3. **Clause**: GA PR #211 证明未持久化 last_accessed 会导致 fork/续跑 recency 时钟全体重置
   - **Span**: `raw/sources.md#L62-L62`
   - **Verbatim Quote**: "**#211**（open）：last_accessed 不持久化→fork/续跑 recency 时钟全体重置"
4. **Clause**: 主循环每 tick 先执行 Supervisor.check() 体检
   - **Span**: `raw/chapters/02-architecture.md#L112-L112`
   - **Verbatim Quote**: "    每 tick: 先 Supervisor.check() 体检"
5. **Clause**: 违例时回滚到最近干净检查点并立即存档
   - **Span**: `raw/chapters/02-architecture.md#L113-L113`
   - **Verbatim Quote**: "        → 违例: 回滚到最近干净检查点（≤3 次，超限体面停机）+ 回滚后立即存档（干预审计即时持久化）"
6. **Clause**: 仅无违例且到周期或终点时才存检查点
   - **Span**: `raw/chapters/02-architecture.md#L114-L114`
   - **Verbatim Quote**: "        → 无违例 且 (每 6 tick 或终点): 存检查点（含 RNG/meta；注入 tick 跳过存档）"

## 2. Seat 2 — Prosecutor 5-Vector Audit & Indictments

### 5-Vector Audit
- **`V1_CITATION_ENTAILMENT`**: FATAL (IND-01): Original card's evidence_sources cites raw/chapters/03-stability.md#L35-L37, which is Rule 6 (限流三件套: 退避重试、熔断器、余量规划), NOT Rule 5 (checkpointing, #L29-L33). Counsel silently substituted #L33-L33 without flagging the broken docket anchor. raw/chapters/02-architecture.md#L100-L115 and raw/sources.md#L62-L62 do match their respective topics, though #L62 explicitly notes PR #211 is still open/unmerged.
- **`V2_OMITTED_COUNTEREVIDENCE`**: Defect (scope_leak, IND-02): raw/chapters/03-stability.md#L51 discloses that in overnight_town.py Supervisor.check() only samples 40 residents per tick for plan and memory-importance invariants ('非抽样居民的计划违例最长潜伏一夜'). Therefore '检查点只存看门狗验证过的干净状态' does NOT guarantee globally clean checkpoints. Also 02-architecture.md#L100 notes load() does not exhaustively validate arbitrary tampering (and deepcopy/main RecursionError catches are redundant under CPython 3.13), and STATUS.md#L78-L82 records transient WinError 5 lock hardening on Windows save().
- **`V3_SCOPE_SUBJECT_INFLATION`**: Defect (scope_leak, IND-03): Original card claims ALL multi-night simulation engines ('所有采用周期性检查点与自动回滚机制的多夜模拟引擎') must include memory access clock (last_accessed), citing open unmerged GA PR #211 (sources.md#L62). Yet 02-architecture.md#L144 confirms overnight_town.py itself simplifies last_accessed to '不更新'. Counsel narrowed last_accessed in scope_boundary, but its first entailment_map clause still retains the unconditional '必须包含...记忆访问时钟' wording without citing 02-architecture.md#L144.
- **`V4_FORECAST_AS_FACT`**: Clean: grounded in historical v1/v2 demo regressions and an existing open GA PR (#211); no future projection.
- **`V5_CIRCULAR_FALSIFIER`**: Defect (scope_leak, IND-04): Counsel's falsifier is testable (injecting X≡5 mod 6 phase corruption and post-rollback crash window). However, the card explicitly refutes the named anti-pattern '先存档后检查' backed by concrete failure evidence (raw/STATUS.md#L230: v2 RED → v3 GREEN under --corrupt-frac 0.2066, phase X≡5 mod 6), yet Counsel did not propose preserving that disproven anti-pattern as an explicit Auxiliary: refuted card (<slug>--refuted) via split.

### Indictments
- **`IND-01` [`fatal` · `V1_CITATION_ENTAILMENT`]**: evidence_sources[0]: [[raw/chapters/03-stability.md#L35-L37]]
  - **Span**: `raw/chapters/03-stability.md#L35-L37`
  - **Verbatim Quote**: "## 军规 6 · 限流三件套：退避重试、熔断器、余量规划"
  - **Defect Proof**: Cross-wired line anchor in the original card: raw/chapters/03-stability.md#L35-L37 covers Rule 6 (rate-limit retries, exponential backoff, circuit breaker), NOT Rule 5 (checkpointing, check-before-save, rollback-then-save, which resides at #L29-L33). Counsel silently switched to #L33-L33 in its entailment_map without reporting the broken docket citation.
  - **Counterexample / Missing Test**: Repair the card's evidence_sources anchor from #L35-L37 to #L33-L33 (or #L29-L33) and verify every clause maps to Rule 5.
- **`IND-02` [`scope_leak` · `V2_OMITTED_COUNTEREVIDENCE`]**: 检查点只存看门狗验证过的干净状态 / 防止脏态持久化
  - **Span**: `raw/chapters/03-stability.md#L51-L51`
  - **Verbatim Quote**: "计划与记忆重要性每 tick 抽样 40 人（步长与人口互质，避免 101|n 退化）+ 日界全量——非抽样居民的计划违例最长潜伏一夜"
  - **Defect Proof**: Omits the watchdog's sampling blind spot: Supervisor.check() checks population/ID/budget/clock for all agents every tick, but only samples 40 residents per tick for plan and memory-importance invariants. Running check-before-save therefore prevents detected violations (or injected sampled violations) from being saved, NOT unsampled latent violations, which can persist in periodic checkpoints for up to one full simulated night.
  - **Counterexample / Missing Test**: Add a scope_boundary caveat that 'clean' means 'passed configured watchdog invariants' (which are sampled for plan/memory in overnight_town.py), and distinguish full-population checks from sampled checks.
- **`IND-03` [`scope_leak` · `V3_SCOPE_SUBJECT_INFLATION`]**: 所有采用周期性检查点与自动回滚机制的多夜模拟引擎...检查点必须含RNG与记忆时钟
  - **Span**: `raw/chapters/02-architecture.md#L144-L144`
  - **Verbatim Quote**: "| last_accessed | 检索后更新 | 不更新 | 简化 |"
  - **Defect Proof**: The original card asserts a universal requirement to persist a memory access clock (last_accessed) across all checkpointed multi-night engines, backed only by open/unmerged GA PR #211 (sources.md#L62). Yet overnight_town.py itself does not update last_accessed at all. Although Counsel narrowed this in scope_boundary, its entailment_map still quotes '必须包含...记忆访问时钟' without citing 02-architecture.md#L144 or noting PR #211 is open/unmerged.
  - **Counterexample / Missing Test**: Cite 02-architecture.md#L144 and note in guard wording that last_accessed persistence applies strictly to engines whose retrieval uses last-accessed recency decay (e.g., Generative Agents), and mark PR #211 as open/unmerged.
- **`IND-04` [`scope_leak` · `V5_CIRCULAR_FALSIFIER`]**: 先存档后检查导致脏状态写入快照（未拆分 refuted 反模式卡）
  - **Span**: `raw/STATUS.md#L230-L230`
  - **Verbatim Quote**: "| critic BLOCKER 复现案例（--corrupt-frac 0.2066，相位 X≡5 mod 6） | v2 RED → **v3 GREEN**（288/288，人口 200/200，回滚 1） |"
  - **Defect Proof**: The card explicitly contrasts against and refutes the named 'save-before-check' anti-pattern, which has concrete executed failure evidence (v2 RED under --corrupt-frac 0.2066, phase X≡5 mod 6; plus v2 intervention-loss MAJOR). Counsel did not propose preserving that disproven anti-pattern as an explicit Auxiliary: refuted card (e.g., checkpoint-atomic-clean-guard--refuted).
  - **Counterexample / Missing Test**: Consider splitting out checkpoint-atomic-clean-guard--refuted documenting that save-before-check fails on phase X≡5 mod 6 corruption.

## 3. Seat 1b — Bounded Counsel Rebuttal

- *(No rebuttal round executed)*

## 4. Seat 3 — Epistemic Judge Ruling

- **Final Adjudicated Claim**: 检查点应先过看门狗体检并含RNG与所需访问时钟，回滚后立即落盘防已知脏态
- **Verdict**: `guard` (confidence: `high-inference`)
- **Scope Boundary**: 适用于采用周期性检查点与自动回滚的多夜模拟引擎（含 demos/overnight_town.py 及 GA fork/resume 流程）。其中“干净”仅指通过已配置的不变量检查（demo 对计划/记忆重要性每 tick 仅抽样 40 人，非抽样违例最长可潜伏一夜）；记忆访问时钟（last_accessed）仅对采用访问时间衰减检索的引擎必存（GA PR #211 仍为 open 未合并；overnight_town.py 本身不更新 last_accessed）。
- **Surviving Fatal Indictments**: IND-01
- **Verified Evidence Spans**: raw/chapters/03-stability.md#L29-L33, raw/chapters/03-stability.md#L51-L51, raw/chapters/02-architecture.md#L100-L115, raw/chapters/02-architecture.md#L144-L144, raw/sources.md#L62-L62, raw/STATUS.md#L22-L22, raw/STATUS.md#L230-L230
- **Stricken False-Entailment Spans**: raw/chapters/03-stability.md#L35-L37

### Judicial Rationale

依 Law 1 与 Law 2，IND-01（fatal）成立：原卡 evidence_sources[0] 误引 raw/chapters/03-stability.md#L35-L37（实为军规 6 限流三件套，而非军规 5 检查点 #L29-L33），Counsel 未显式举证反驳该错链，故予以剔除并换锚至 #L29-L33，且绝不允许 verified。IND-02 成立（补入 #L51 抽样 40 人盲区）；IND-03 成立（补入 02-architecture.md#L144 证明 demo 自身不更新 last_accessed，且注明 PR #211 尚为 open）；IND-04 成立，依 Law 4 将被实测证伪的“先存档后体检”反模式拆入 Auxiliary refuted 账本，主卡以工程守卫 guard 留在 Truth Core。
