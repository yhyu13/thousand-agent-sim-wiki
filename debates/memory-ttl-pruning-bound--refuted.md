---
type: debate_receipt
target_card: "conclusion/memory-ttl-pruning-bound--refuted"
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
lineage_parent: "conclusion/memory-ttl-pruning-bound"
updated: 2026-12-30
---

# Pro-Forum Debate Receipt — `conclusion/memory-ttl-pruning-bound--refuted`

- **Verdict Status**: `refuted` (`epistemic_zone: auxiliary`, `assertable: false`)
- **Seat 1 (Counsel)**: `023fef0f-38d1-4fd7-8833-e021cb1ac6c5` (`gemini-4-hydrogen-tiered-high (flash)`) — Trace: `debates/traces/session-traces.zip#counsel--023fef0f-38d1-4fd7-8833-e021cb1ac6c5.transcript.jsonl`
- **Seat 2 (Prosecutor)**: `a570546e-1a99-4980-acba-f1b22491f83c` (`gemini-helium-tiered-xhigh (pro)`) — Trace: `debates/traces/session-traces.zip#prosecutor--a570546e-1a99-4980-acba-f1b22491f83c.transcript.jsonl`
- **Seat 3 (Epistemic Judge)**: `6d8ee55b-45ca-4e44-a090-bd87f9f260ce` (`gemini-helium-tiered-xhigh (pro)`) — Trace: `debates/traces/session-traces.zip#judge--6d8ee55b-45ca-4e44-a090-bd87f9f260ce.transcript.jsonl`
- **Split Lineage Note**: Split auxiliary (refuted) extracted during Pro-Forum adjudication of conclusion/memory-ttl-pruning-bound.

## 1. Seat 1 — Counsel Brief & Entailment Map

- **Proposed Claim**: 固定配额1000x30模拟开ttl=7剪枝4548条使检查点降28.5%而成本微降
- **Epistemic Kind**: `empirical` (recommended: `verified`)
- **Proposed Scope Boundary**: demos/overnight_town.py seed=20260818、1000 居民 × 30 夜固定事件配额下 --memory-ttl 7 与无 TTL（growth_1000x30）对比；检查点降幅因人格记忆随人口增加而从 200 人的 -42% 收窄至 -28.5%，且剪枝改变 world_hash
- **Falsification Condition**: 若相同配置下启用 --memory-ttl 7 未剪枝 4548 条、检查点体积未降至约 2.18 MB（-28.5%），或 llm_calls 随剪枝同步大幅下降而非保持 3672 次，则本结论失效

### Entailment Map
1. **Clause**: TTL 跑启用 memory_ttl=7
   - **Span**: `raw/benchmarks/ttl_1000x30_report.json#L42-L42`
   - **Verbatim Quote**: "  "memory_ttl": 7,"
2. **Clause**: TTL 跑剪枝 4548 条记忆
   - **Span**: `raw/benchmarks/ttl_1000x30_report.json#L43-L43`
   - **Verbatim Quote**: "  "memories_pruned": 4548,"
3. **Clause**: TTL 跑总调用数保持 3672 次不变
   - **Span**: `raw/benchmarks/ttl_1000x30_report.json#L29-L29`
   - **Verbatim Quote**: "  "llm_calls": 3672,"
4. **Clause**: TTL 跑成本为 2.893932 美元
   - **Span**: `raw/benchmarks/ttl_1000x30_report.json#L41-L41`
   - **Verbatim Quote**: "  "cost_usd": 2.893932,"
5. **Clause**: 无 TTL 对照跑成本为 2.898349 美元
   - **Span**: `raw/benchmarks/growth_1000x30_report.json#L41-L41`
   - **Verbatim Quote**: "  "cost_usd": 2.898349,"
6. **Clause**: 千人 TTL 跑检查点降至 2.18 MB（-28.5%）且改变 world_hash
   - **Span**: `raw/chapters/04-roi.md#L129-L129`
   - **Verbatim Quote**: "检查点 **2.18 MB（-28.5%）**；降幅小于 200 人跑的 -42%——人格记忆基座随人口增长而剪枝量不变；成本 $2.8939 略降（prompt 更短）；world_hash 改变（28f6e2c8…"
7. **Clause**: 剪枝省的是存储与检查点 I/O，不省推理成本
   - **Span**: `raw/chapters/04-roi.md#L131-L131`
   - **Verbatim Quote**: "**剪枝省的是存储与检查点 I/O，不省推理成本**——推理成本由激活率与分层决定（军规 1）。"

## 2. Seat 2 — Prosecutor 5-Vector Audit & Indictments

### 5-Vector Audit
- **`V1_CITATION_ENTAILMENT`**: Core ttl=7, pruned=4548, cost=$2.893932 vs $2.898349, and -28.5% (2.18 MB) figures match ttl_1000x30_report.json#L41-L43, growth_1000x30_report.json#L41-L43, and 04-roi.md#L129. Defect (scope_leak, IND-03): Counsel asserts 'TTL 跑总调用数保持 3672 次不变' while citing only ttl_1000x30_report.json#L29 without citing the baseline growth_1000x30_report.json#L29 (3672), and original evidence_sources omits #L29 from both reports. Raw report JSONs also lack checkpoint byte sizes (2.18 MB / 3.04 MB) and surviving memory counts (4656), relying on secondary markdown 04-roi.md#L129.
- **`V2_OMITTED_COUNTEREVIDENCE`**: Defect (scope_leak, IND-01): raw/chapters/04-roi.md#L131 contains two critical counter-observations omitted by both the original card and Counsel: (a) in the 200x30 ttl=7 run, cost slightly INCREASED ($2.9013 vs $2.8979 no-TTL due to retrieval candidate shifts), showing '成本微降' is not monotonic; and (b) GA-equivalent ttl=30 over 30 nights pruned 0 entries. Also ttl_1000x30_report.json#L32-L39 shows output tokens were identical (194264 / 254119) and only input tokens dipped (-126 T1, -2202 T2), meaning the -$0.004417 difference (~0.15%) is tiny retrieval-prompt variance under MockLLM.
- **`V3_SCOPE_SUBJECT_INFLATION`**: Defect (scope_leak, IND-02): original body generalizes '证明推理成本由激活率与分层配额主导而非记忆存储总量', and Counsel quotes '不省推理成本' without surfacing the crucial confounder in 03-stability.md#L61 (and 01-landscape.md#L36): prompt cost is already bounded by top-k retrieval (top-3 reflection / top-1 conversation). In an architecture without top-k retrieval caps, memory growth would inflate inference cost; moreover, the measured tokens are mock estimate_tokens rather than a real tokenizer.
- **`V4_FORECAST_AS_FACT`**: Clean: reports executed 30-night Mock runs only; no future hardware/model forecast.
- **`V5_CIRCULAR_FALSIFIER`**: Partial weakness noted (non-fatal): original falsifier's '显著线性下降' lacks a numeric threshold, and testing exact 4548 only checks seed=20260818 fixed-quota behavior rather than general TTL bounds across seeds/quotas (since rejected reflections alter total memory counts, cf. STATUS.md#L238). No disproven anti-pattern requires splitting.

### Indictments
- **`IND-01` [`scope_leak` · `V2_OMITTED_COUNTEREVIDENCE`]**: 开启ttl=7在1000x30模拟中剪枝4548条记忆使检查点体积降28.5%而成本微降
  - **Span**: `raw/chapters/04-roi.md#L131-L131`
  - **Verbatim Quote**: "成本 $2.9013 ≈ 不过期 $2.8979（检索候选变化引起的微小差异），GREEN。ttl=30 × 30 夜剪枝 0（正确：GA 式 30 天过期只在超长运行生效）。"
  - **Defect Proof**: Both original card and Counsel omit two caveats directly on line 131 of their own cited range (04-roi.md#L129-L131): (1) under 200x30 ttl=7, cost slightly increased ($2.9013 vs $2.8979), proving the -$0.004417 '微降' at 1000x30 is non-monotonic retrieval-candidate noise rather than a guaranteed cost reduction; and (2) GA's actual 30-day setting (ttl=30) prunes 0 entries within 30 nights, so pruning savings depend strongly on TTL < simulation horizon.
  - **Counterexample / Missing Test**: Qualify cost impact as '≈不变（检索候选微扰，200x30 跑略增 $2.9013 vs $2.8979）' and note ttl=30 yields 0 pruned over 30 nights in scope_boundary.
- **`IND-02` [`scope_leak` · `V3_SCOPE_SUBJECT_INFLATION`]**: 证明推理成本由激活率与分层配额主导而非记忆存储总量 / 剪枝省的是存储与检查点 I/O，不省推理成本
  - **Span**: `raw/chapters/03-stability.md#L61-L61`
  - **Verbatim Quote**: "**约束 prompt 成本的是检索限额（top-k），不是反思**——反思只增不删，它的作用是用高层记忆替代流水账参与检索、提升检索质量；存储侧记忆流仍单调增长，必须另配剪枝/过期/固化策略。"
  - **Defect Proof**: The causal claim in the original body omits the decisive architectural confound: prompt length in overnight_town.py is already capped by top-k retrieval (top-3 reflection / top-1 conversation per 03-stability.md#L63). Without top-k retrieval limits (or if prompts scaled with stored memory), TTL pruning would directly reduce inference cost. Claiming pruning universally does not save inference cost overstates what this fixed-quota top-k Mock experiment isolates.
  - **Counterexample / Missing Test**: Narrow the causal statement to '在固定事件配额 + top-k 检索限额（反思 top-3、对话 top-1）且使用 Mock 估算下' and specify a control experiment disabling top-k truncation to test storage-vs-prompt coupling.
- **`IND-03` [`scope_leak` · `V1_CITATION_ENTAILMENT`]**: TTL 跑总调用数保持 3672 次不变
  - **Span**: `raw/benchmarks/growth_1000x30_report.json#L29-L29`
  - **Verbatim Quote**: "  "llm_calls": 3672,"
  - **Defect Proof**: Counsel cites only ttl_1000x30_report.json#L29 to support the comparative claim '保持 3672 次不变' without citing the no-TTL baseline growth_1000x30_report.json#L29 (also 3672). Original evidence_sources omits #L29 from both JSON reports entirely.
  - **Counterexample / Missing Test**: Add raw/benchmarks/growth_1000x30_report.json#L29-L29 alongside ttl_1000x30_report.json#L29-L29 (and note input-only delta from #L32-L39).

## 3. Seat 1b — Bounded Counsel Rebuttal

- *(No rebuttal round executed)*

## 4. Seat 3 — Epistemic Judge Ruling

- **Final Adjudicated Claim**: 固定配额+top-k下1000x30开ttl=7剪枝4548条使检查点降28.5%而成本近不变
- **Verdict**: `conditional` (confidence: `high-inference`)
- **Scope Boundary**: 仅限 demos/overnight_town.py seed=20260818、1000 居民 × 30 夜、固定事件配额且已开启 top-k 检索限额（反思 top-3 / 对话 top-1）的 Mock 估算口径；检查点字节降幅 -28.5%（2.18 MB）引自二级汇总 04-roi.md#L129（非入库 ckpt 原件）；GA 等价的 ttl=30 在 30 夜内剪枝 0 条；且剪枝改变 world_hash（770fa4f6…→28f6e2c8…），千人降幅低于 200 人（-42%）。
- **Surviving Fatal Indictments**: (none)
- **Verified Evidence Spans**: raw/benchmarks/ttl_1000x30_report.json#L25-L25, raw/benchmarks/ttl_1000x30_report.json#L29-L29, raw/benchmarks/ttl_1000x30_report.json#L32-L43, raw/benchmarks/growth_1000x30_report.json#L29-L29, raw/benchmarks/growth_1000x30_report.json#L32-L43, raw/chapters/04-roi.md#L129-L131, raw/chapters/03-stability.md#L61-L63

### Judicial Rationale

无 fatal 指控，但三项 scope_leak 均成立：IND-01 揭示 04-roi.md#L131 中 200×30 ttl=7 成本反微升（$2.9013 vs $2.8979），证明 1000×30 的 -$0.004417 降幅属检索候选微扰而非单调省钱，且 ttl=30 在 30 夜剪枝 0 条；IND-02 指出 03-stability.md#L61/#L63 说明约束 prompt 成本的前提是已存在 top-k 检索限额，不能无条件外推为“剪枝永不省推理成本”；IND-03 补齐对照跑 growth_1000x30_report.json#L29。故主卡裁定 conditional（并因检查点体积来自二级汇总标 high-inference），另依 Law 4 将“TTL=7 必然单调降本”拆入 Auxiliary refuted 账本。
