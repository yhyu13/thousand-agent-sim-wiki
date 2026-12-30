---
type: debate_receipt
target_card: "conclusion/unverified-10k-multi-month-scale"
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
updated: 2026-12-30
---

# Pro-Forum Debate Receipt — `conclusion/unverified-10k-multi-month-scale`

- **Verdict Status**: `refuted` (`epistemic_zone: auxiliary`, `assertable: false`)
- **Seat 1 (Counsel)**: `023fef0f-38d1-4fd7-8833-e021cb1ac6c5` (`gemini-4-hydrogen-tiered-high (flash)`) — Trace: `debates/traces/session-traces.zip#counsel--023fef0f-38d1-4fd7-8833-e021cb1ac6c5.transcript.jsonl`
- **Seat 2 (Prosecutor)**: `a570546e-1a99-4980-acba-f1b22491f83c` (`gemini-helium-tiered-xhigh (pro)`) — Trace: `debates/traces/session-traces.zip#prosecutor--a570546e-1a99-4980-acba-f1b22491f83c.transcript.jsonl`
- **Seat 3 (Epistemic Judge)**: `6d8ee55b-45ca-4e44-a090-bd87f9f260ce` (`gemini-helium-tiered-xhigh (pro)`) — Trace: `debates/traces/session-traces.zip#judge--6d8ee55b-45ca-4e44-a090-bd87f9f260ce.transcript.jsonl`

## 1. Seat 1 — Counsel Brief & Entailment Map

- **Proposed Claim**: 千人固定配额成本不变性可直接外推至万人多月开放模拟维持约3美元月开销
- **Epistemic Kind**: `forecast` (recommended: `refuted`)
- **Proposed Scope Boundary**: 试图将 demos/overnight_town.py 200 人与 1000 人 30 夜固定事件配额 Mock 实测外推至 10,000+ 代理或多月真实开放社交模拟的跨规模推论；原文明确禁止脱离固定硬配额与真实 token 校准做此类外推
- **Falsification Condition**: 若真实 10,000+ 代理多月开放式交互模拟在不设全局固定社交配额硬上限的情况下实测月度 LLM 成本仍维持约 3 美元，则本反驳被推翻

### Entailment Map
1. **Clause**: demo 固定配额下 1000 人与 200 人 30 夜成本接近（$2.8983 vs $2.8979）仅由固定事件配额驱动
   - **Span**: `raw/chapters/04-roi.md#L129-L129`
   - **Verbatim Quote**: "**LLM 成本同样几乎与人口无关**（$2.8983 vs 200 人 $2.8979）——固定配额下成本与存储由**夜数（事件配额）**驱动，人口增长只加线性基座。"
2. **Clause**: 原文告诫真实系统若随人口扩大事件配额不可直接套用成本与人口无关
   - **Span**: `raw/chapters/04-roi.md#L129-L129`
   - **Verbatim Quote**: "**口径告诫**：这是 demo 固定事件配额（社交窗口对数/反思配额硬上限，军规 1）的实测；真实系统若随人口扩大事件配额，须按 §3 激活率公式重算，不能直接套用「成本与人口无关」。"
3. **Clause**: OASIS 实测证明 token 随 代理数 × 激活概率 × 步数 缩放
   - **Span**: `raw/chapters/04-roi.md#L20-L20`
   - **Verbatim Quote**: "OASIS 官方注明：token 随 代理数 × 激活概率 × 步数 缩放 [S06]。"
4. **Clause**: OASIS 实证羊群效应在 10k 规模才显现，规模本身改变群体动力学
   - **Span**: `raw/chapters/01-landscape.md#L62-L62`
   - **Verbatim Quote**: "羊群效应在 10k 规模才显现——**规模本身是实验变量**。"
5. **Clause**: 存储侧记忆流单调增长，无剪枝时多月运行无法维持恒定上限
   - **Span**: `raw/chapters/03-stability.md#L61-L61`
   - **Verbatim Quote**: "存储侧记忆流仍单调增长，必须另配剪枝/过期/固化策略。"

## 2. Seat 2 — Prosecutor 5-Vector Audit & Indictments

### 5-Vector Audit
- **`V1_CITATION_ENTAILMENT`**: Original citations (04-roi.md#L129, 01-landscape.md#L62, 03-stability.md#L61-L62) actually UNDERMINE rather than support the original claim's extrapolation wording (and 03-stability.md#L61 addresses monotone STORAGE growth, not LLM prompt cost, since #L61 states top-k bounds prompt cost). Counsel rightly reversed stance to 'refuted' and added 04-roi.md#L20 (OASIS scaling formula).
- **`V2_OMITTED_COUNTEREVIDENCE`**: Defect (scope_leak, IND-02): neither the original card nor Counsel cites the concrete 10,000-agent/step cost table in raw/chapters/04-roi.md#L26-L27 (qwen-plus ¥2.6848/step, qwen-max ¥77.17/step at 0.1 activation, 2024-12 prices), which directly refutes a '$3/month' open-interaction extrapolation with quantitative scale data. Also omitted: at 10,000 agents, even the ~1.19 KB/agent base checkpoint overhead (04-roi.md#L129) reaches ~11.9 MB before event memories.
- **`V3_SCOPE_SUBJECT_INFLATION`**: Defect (scope_leak, IND-03): even Counsel's refutation focuses on why $2.8983 fails to extrapolate from 1,000 to 10,000 agents, without noting that the 1,000x30 ~$2.8983 premise itself is a MockLLM figure subject to the triple optimism bias (04-roi.md#L125-L127: 100% static-prefix cache hit, no TTL expiry, heuristic CJK tokens, template outputs) — not a verified live-LLM '$3/month' baseline even at N=1,000.
- **`V4_FORECAST_AS_FACT`**: FATAL (IND-01): The original card carries a cross-scale / multi-month future projection ('据此可外推至万人多月开放社交模拟仍维持约3美元月级开销') labeled confidence: 'high-inference', directly violating V4 and contradicting 04-roi.md#L129's explicit prohibition. Counsel properly reclassified epistemic_kind='forecast' and recommended status='refuted'; Judge must keep it OUT of verified/conditional/guard Truth Core.
- **`V5_CIRCULAR_FALSIFIER`**: Clean on Counsel's side: Counsel correctly inverted the falsifier to test the refutation ('若真实 10,000+ 代理多月开放式交互模拟在不设全局固定社交配额硬上限的情况下实测月度 LLM 成本仍维持约 3 美元，则本反驳被推翻'). Clarify whether the target is 'refuted' (for open proportional-activation extrapolation) vs explicitly noting that under an artificial hard cap of 124 events/night LLM call count could stay flat in mock while base storage still scales linearly.

### Indictments
- **`IND-01` [`fatal` · `V4_FORECAST_AS_FACT`]**: 千人demo固定配额下成本几乎与人口无关，据此可外推至万人多月开放社交模拟仍维持约3美元月级开销 (confidence: high-inference)
  - **Span**: `raw/chapters/04-roi.md#L129-L129`
  - **Verbatim Quote**: "**口径告诫**：这是 demo 固定事件配额（社交窗口对数/反思配额硬上限，军规 1）的实测；真实系统若随人口扩大事件配额，须按 §3 激活率公式重算，不能直接套用「成本与人口无关」。"
  - **Defect Proof**: The original card states an unexecuted 10,000+ agent, multi-month cost forecast ('约3美元月级开销') with confidence='high-inference', even though its own primary source (04-roi.md#L129) explicitly forbids extrapolating '成本与人口无关' outside the demo's fixed global event quota. Under V4, this projection cannot enter verified, conditional, or guard Truth Core; endorse Counsel's demotion to epistemic_kind='forecast' / status='refuted' (for open proportional-activation scaling).
  - **Counterexample / Missing Test**: Preserve strictly as a refuted anti-pattern / forecast (never Truth Core) unless an actual 10k-agent multi-month live-LLM run with proportional activation measures ~$3/month.
- **`IND-02` [`scope_leak` · `V2_OMITTED_COUNTEREVIDENCE`]**: 万人多月开放社交模拟仍维持约3美元月级开销（漏引 04-roi.md 万人实测表）
  - **Span**: `raw/chapters/04-roi.md#L26-L26`
  - **Verbatim Quote**: "| qwen-plus | ¥0.026848 | ¥0.26848 | ¥2.6848 |"
  - **Defect Proof**: Neither original card nor Counsel cites the concrete 10,000-agent/step cost row in 04-roi.md#L26 (nor qwen-max ¥77.17/step at #L27, 0.1 activation, 2024-12 prices), which gives direct quantitative evidence that proportional-activation cost at 10k agents reaches ¥2.6848–¥77.17 per single step rather than ~$3/month. Also note 10,000 agents add ~11.9 MB base checkpoint overhead (~1.19 KB/agent per 04-roi.md#L129) even before event memories.
  - **Counterexample / Missing Test**: Attach raw/chapters/04-roi.md#L26-L27 (noting 2024-12 historical pricing caveat) and base-overhead math to strengthen the refutation evidence.
- **`IND-03` [`scope_leak` · `V3_SCOPE_SUBJECT_INFLATION`]**: 千人固定配额成本不变性（1000 人 30 夜成本 $2.8983 作为月级锚点）
  - **Span**: `raw/chapters/04-roi.md#L125-L125`
  - **Verbatim Quote**: "1. **缓存**：demo 假设静态前缀首写后 100% 命中且无 TTL 过期；真实 5m TTL + 稀疏调用命中率会低得多（Batch 场景官方实测 30%–98% best-effort [S14]）。"
  - **Defect Proof**: Even Counsel's refutation treats the failure strictly as a 1k->10k scaling jump, omitting that the base 1000x30 figure ($2.8983) is itself a MockLLM artifact suffering the triple optimism bias (04-roi.md#L125-L127: 100% cache hit without TTL expiry, heuristic CJK tokens, template outputs) and therefore is not a valid real-LLM '$3/month' anchor even at 1,000 agents.
  - **Counterexample / Missing Test**: Explicitly note in scope_boundary that $2.8983 is uncalibrated MockLLM spend and cannot anchor real-LLM monthly budgets at either 1k or 10k scale.

## 3. Seat 1b — Bounded Counsel Rebuttal

- *(No rebuttal round executed)*

## 4. Seat 3 — Epistemic Judge Ruling

- **Final Adjudicated Claim**: 将千人固定配额mock的$2.90外推至万人多月开放社交仍维持约$3月开销
- **Verdict**: `refuted` (confidence: `fact`)
- **Scope Boundary**: 针对将 demos/overnight_town.py（200 人/1000 人 × 30 夜固定全局事件配额 MockLLM 跑）直接外推至 10,000+ 代理、多月、按人口成比例激活的开放式真实 LLM 社交模拟成本推论；且需同时声明 $2.8983 本身受三重乐观偏差制约，并非千人真实 LLM 月级锚点（即便人为死锁 124 事件/夜上限，1 万人基础检查点仍线性扩至 ~11.9 MB 且 10k 羊群动力学已改变）。
- **Surviving Fatal Indictments**: IND-01
- **Verified Evidence Spans**: raw/chapters/04-roi.md#L20-L20, raw/chapters/04-roi.md#L26-L27, raw/chapters/04-roi.md#L125-L127, raw/chapters/04-roi.md#L129-L129, raw/chapters/01-landscape.md#L62-L62, raw/chapters/03-stability.md#L61-L62
- **Counterexample**: raw/chapters/04-roi.md#L129 明令禁止脱离固定事件配额套用「成本与人口无关」（须按激活率公式重算）；OASIS 官方公式与成本表（#L20、#L26-L27，2024-12 价、0.1 激活）显示万人规模单步即达 qwen-plus ¥2.6848 / qwen-max ¥77.17，远非约 $3/月；且 10,000 代理仅 ~1.19 KB/人基础检查点即约 11.9 MB（#L129），另 $2.8983 本身系三重乐观偏差下的未校准 Mock 成本（#L125-L127），不能作千人或万人真实 LLM 月开销锚点。

### Judicial Rationale

采纳 Counsel 与 Prosecutor 一致立场：IND-01（fatal，V4_FORECAST_AS_FACT）成立，原卡以 high-inference 断言未执行的万人多月约 $3 月开销外推，直接违背 primary source 04-roi.md#L129 明文禁令；IND-02 补齐 04-roi.md#L26-L27 万人单步定量反例（注明 2024-12 历史价口径）及 ~11.9 MB 基础检查点开销；IND-03 补齐 $2.8983 本身为 Mock 三重乐观偏差产物（#L125-L127）。原引 03-stability.md#L61-L62 仅论证存储侧单调增长而非 prompt 成本，已于 rationale 厘清。裁定 refuted，严禁进入 Truth Core。
