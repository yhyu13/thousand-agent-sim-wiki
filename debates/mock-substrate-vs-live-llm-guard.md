---
type: debate_receipt
target_card: "conclusion/mock-substrate-vs-live-llm-guard"
verdict_status: guard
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

# Pro-Forum Debate Receipt — `conclusion/mock-substrate-vs-live-llm-guard`

- **Verdict Status**: `guard` (`epistemic_zone: truth_core`, `assertable: true`)
- **Seat 1 (Counsel)**: `023fef0f-38d1-4fd7-8833-e021cb1ac6c5` (`gemini-4-hydrogen-tiered-high (flash)`) — Trace: `debates/traces/session-traces.zip#counsel--023fef0f-38d1-4fd7-8833-e021cb1ac6c5.transcript.jsonl`
- **Seat 2 (Prosecutor)**: `a570546e-1a99-4980-acba-f1b22491f83c` (`gemini-helium-tiered-xhigh (pro)`) — Trace: `debates/traces/session-traces.zip#prosecutor--a570546e-1a99-4980-acba-f1b22491f83c.transcript.jsonl`
- **Seat 3 (Epistemic Judge)**: `6d8ee55b-45ca-4e44-a090-bd87f9f260ce` (`gemini-helium-tiered-xhigh (pro)`) — Trace: `debates/traces/session-traces.zip#judge--6d8ee55b-45ca-4e44-a090-bd87f9f260ce.transcript.jsonl`

## 1. Seat 1 — Counsel Brief & Entailment Map

- **Proposed Claim**: 禁止将零网络mock的$0.2050成本与约2秒耗时直接充当真实多LLM线上成本与延迟证明
- **Epistemic Kind**: `guard` (recommended: `guard`)
- **Proposed Scope Boundary**: 所有基于 demos/overnight_town.py MockLLM 的成本、耗时与吞吐基准结果向真实云 API 或本地 Ollama 生产运行外推前的验证门禁（Mock 仍可用于网关/状态机/哈希不变量回归）
- **Falsification Condition**: 若未经 count_tokens 与真实 usage 对表校准的 Mock 成本（$0.2050）与耗时（~2 秒）在真实多 LLM 通宵运行中仍保持零系统偏差，则此隔离门禁过宽

### Entailment Map
1. **Clause**: demo 1000x3 实测总成本为 $0.2050
   - **Span**: `raw/chapters/04-roi.md#L120-L120`
   - **Verbatim Quote**: "| 总成本 | **$0.2050**（封顶 $2.00 的 10.25%） |"
2. **Clause**: demo ~2 秒耗时为无网络等待的 mock 口径
   - **Span**: `raw/chapters/04-roi.md#L122-L122`
   - **Verbatim Quote**: "| 运行耗时 | ~2 秒（mock，无网络等待） |"
3. **Clause**: mock 口径存在三重乐观偏差：缓存 100% 命中无 TTL 过期
   - **Span**: `raw/chapters/04-roi.md#L125-L125`
   - **Verbatim Quote**: "1. **缓存**：demo 假设静态前缀首写后 100% 命中且无 TTL 过期；真实 5m TTL + 稀疏调用命中率会低得多（Batch 场景官方实测 30%–98% best-effort [S14]）。"
4. **Clause**: mock 中文 token 为启发式粗估而非真实 tokenizer
   - **Span**: `raw/chapters/04-roi.md#L126-L126`
   - **Verbatim Quote**: "2. **中文 token**：demo 用 CJK≈1 token/字 的估算（v2 已修复旧版 len//3 低估 2–3 倍的问题），但仍非真 tokenizer；真实中文 prompt 的 token 量须实测校准。"
5. **Clause**: mock 输出为确定性模板，真实模型对话轮数、反思长度与重试率更高
   - **Span**: `raw/chapters/04-roi.md#L127-L127`
   - **Verbatim Quote**: "3. **模型能力**：mock 输出是确定性模板，真实模型的对话轮数、反思长度、重试率都会更高。"
6. **Clause**: 07-integration.md 明确真实成本须以校准后重估为准
   - **Span**: `raw/chapters/07-integration.md#L113-L113`
   - **Verbatim Quote**: "- demo 的 $0.2050/三夜是 mock 口径（三重乐观偏差见 04 页 §3.1）；真实成本以校准后重估为准。"

## 2. Seat 2 — Prosecutor 5-Vector Audit & Indictments

### 5-Vector Audit
- **`V1_CITATION_ENTAILMENT`**: Clean: all original evidence_sources (raw/chapters/04-roi.md#L118-L127, raw/chapters/07-integration.md#L110-L113) and all 6 Counsel entailment_map entries accurately cite existing text matching exact values ($0.2050, ~2s mock no network wait, triple optimism bias, real cost requires calibration). Minor observation: original body mentions the Claude 4.7+ tokenizer example covered by original anchor #L110-L113 (#L111), which Counsel omitted only because its shortened proposed_claim dropped that example.
- **`V2_OMITTED_COUNTEREVIDENCE`**: Clean: nothing in raw/ contradicts this methodological isolation guard; STATUS.md#L13 confirms live-model testing remains unexecuted user-side ⏳ work. Counsel's scope_boundary properly preserves MockLLM's legitimate role (gateway, state-machine, and hash-invariant regressions). Note that content-moderation absence (07-integration.md#L124) is an additional mock-vs-live gap outside this card's cost/latency focus, so no indictment is warranted.
- **`V3_SCOPE_SUBJECT_INFLATION`**: Clean: narrowly scoped to extrapolating demos/overnight_town.py MockLLM cost, latency, and throughput metrics to live cloud API or local Ollama runs, without banning MockLLM for deterministic engineering regressions.
- **`V4_FORECAST_AS_FACT`**: Clean: pure methodological guard grounded in documented mock assumptions and 2026-11-11 platform docs; zero future hardware/model forecasts.
- **`V5_CIRCULAR_FALSIFIER`**: Clean: falsifier is empirically testable against calibrated count_tokens and live usage measurements (minor stylistic note: '零系统偏差' is slightly strict vs '无显著系统偏差', non-fatal). Because the card itself is a prohibitive guard, no separate --refuted split is required.

### Indictments
- *(Zero indictments filed — claim cleanly entailed within stated scope)*

## 3. Seat 1b — Bounded Counsel Rebuttal

- *(No rebuttal round executed)*

## 4. Seat 3 — Epistemic Judge Ruling

- **Final Adjudicated Claim**: 禁止将零网络mock的$0.2050成本与约2秒耗时直接充当真实多LLM线上成本与延迟证明
- **Verdict**: `guard` (confidence: `fact`)
- **Scope Boundary**: 适用于所有将 demos/overnight_town.py MockLLM 的成本、耗时与吞吐基准结果外推至真实云 API 或本地 Ollama 生产部署前的验证门禁；不限制 MockLLM 在网关状态机、预算截断、退避熔断与确定性检查点哈希不变量回归测试中的正当用途。
- **Surviving Fatal Indictments**: (none)
- **Verified Evidence Spans**: raw/chapters/04-roi.md#L118-L127, raw/chapters/07-integration.md#L110-L113, raw/STATUS.md#L13-L13

### Judicial Rationale

控辩双方均确认无缺陷（Prosecutor 零指控，五维度全部 Clean）：04-roi.md#L118-L127 与 07-integration.md#L110-L113 精确支持 $0.2050、约 2 秒无网络 mock 口径及三重乐观偏差（100% 缓存命中无 TTL、CJK 启发式 token、固定模板输出），STATUS.md#L13 亦确认真实模型实测尚属用户侧未执行项。依 Prosecutor 微小措辞建议将证伪条件从“零系统偏差”微调为“无显著系统偏差”。裁定 guard 入 Truth Core。
