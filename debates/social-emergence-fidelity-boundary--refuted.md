---
type: debate_receipt
target_card: "conclusion/social-emergence-fidelity-boundary--refuted"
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
lineage_parent: "conclusion/social-emergence-fidelity-boundary"
updated: 2026-12-30
---

# Pro-Forum Debate Receipt — `conclusion/social-emergence-fidelity-boundary--refuted`

- **Verdict Status**: `refuted` (`epistemic_zone: auxiliary`, `assertable: false`)
- **Seat 1 (Counsel)**: `023fef0f-38d1-4fd7-8833-e021cb1ac6c5` (`gemini-4-hydrogen-tiered-high (flash)`) — Trace: `debates/traces/session-traces.zip#counsel--023fef0f-38d1-4fd7-8833-e021cb1ac6c5.transcript.jsonl`
- **Seat 2 (Prosecutor)**: `a570546e-1a99-4980-acba-f1b22491f83c` (`gemini-helium-tiered-xhigh (pro)`) — Trace: `debates/traces/session-traces.zip#prosecutor--a570546e-1a99-4980-acba-f1b22491f83c.transcript.jsonl`
- **Seat 3 (Epistemic Judge)**: `6d8ee55b-45ca-4e44-a090-bd87f9f260ce` (`gemini-helium-tiered-xhigh (pro)`) — Trace: `debates/traces/session-traces.zip#judge--6d8ee55b-45ca-4e44-a090-bd87f9f260ce.transcript.jsonl`
- **Split Lineage Note**: Split auxiliary (refuted) extracted during Pro-Forum adjudication of conclusion/social-emergence-fidelity-boundary.

## 1. Seat 1 — Counsel Brief & Entailment Map

- **Proposed Claim**: 访谈grounding代理在GSS留出题达重测一致性83%–86%，但实时沙盒仍会遗忘或失真
- **Epistemic Kind**: `empirical` (recommended: `conditional`)
- **Proposed Scope Boundary**: 83%–86% 一致性仅指 Park 等（2026-06 v3）1,052 名被试 2 小时访谈/合并问卷在非实时 GSS 留出题的个体仿真结果；实时多代理沙盒（Generative Agents / Project Sid / 路线 B 未激活代理）受检索失败、遗忘邀约、幻觉级联与统计退化限制
- **Falsification Condition**: 若无深度档案 grounding 的纯人口学基线在 GSS 留出题即可达到 83%–86% 一致性，或实时多代理沙盒长期运行不再出现遗忘邀约、检索失真与幻觉级联，则该保真度边界失效

### Entailment Map
1. **Clause**: 2 小时访谈 grounding 代理在 GSS 留出题达到两周重测一致性的 83%（合并版 86%），高于纯人口学 74%
   - **Span**: `raw/chapters/01-landscape.md#L74-L74`
   - **Verbatim Quote**: "2 小时访谈 grounding 的代理，在留出 GSS 题目上达到被试自身两周重测一致性的 83%（合并版 86%），纯人口学只有 74%。"
2. **Clause**: S12 样本量为 1,052 名美国全国样本（2026-06 v3 口径）
   - **Span**: `raw/sources.md#L17-L17`
   - **Verbatim Quote**: "1,052 名美国全国样本；2 小时半结构化访谈（American Voices Project）+ GSS/大五问卷；留出 GSS 题目上，访谈版 / 问卷版 / 合并版准确率 = 被试自身两周重测一致性的 83% / 82% / 86%，纯人口学版只有 74%"
3. **Clause**: Project Sid 证明小幻觉率经社交传播毒化整个群体
   - **Span**: `raw/chapters/01-landscape.md#L54-L54`
   - **Verbatim Quote**: "- 幻觉级联论证：小幻觉率经社交传播毒化整个群体（Figure 2）——军规 7/13 的顶级证据。"
4. **Clause**: Generative Agents 论文列出忘记邀请、忘记到场、决定不去等实时互动失败点
   - **Span**: `raw/chapters/08-substrate.md#L18-L18`
   - **Verbatim Quote**: "论文自己列出失败点：忘记邀请、忘记到场、决定不去。"
5. **Clause**: 语言模型按记忆流生成行为会出现检索失败、给记忆添油加醋、说话过度正式三种主要错误
   - **Span**: `raw/chapters/08-substrate.md#L22-L22`
   - **Verbatim Quote**: "语言模型按自然语言记忆流生成行为，因此会检索失败、给记忆添油加醋、说话过度正式——这是论文自己列出的三种主要错误，不是本页的推测 [S01]。"

## 2. Seat 2 — Prosecutor 5-Vector Audit & Indictments

### 5-Vector Audit
- **`V1_CITATION_ENTAILMENT`**: FATAL (IND-01): Original claim attributes forgetting/distortion to '简化社交规则' ('但简化社交规则仍会遗忘或失真'), which is directly contradicted by raw/chapters/08-substrate.md#L22 distinguishing deterministic rule bugs from LLM sampling/memory-stream errors, and #L18 showing GA's party failures happened in LLM memory-stream agents (not simplified rules). Also '访谈grounding代理...83%至86%' conflates interview-only (83%) with combined interview+questionnaire (86%). Counsel silently replaced '简化社交规则' with '实时沙盒' without flagging the original card's category error.
- **`V2_OMITTED_COUNTEREVIDENCE`**: Two substantive omissions (scope_leak, IND-02 & IND-03): (1) sources.md#L17 shows the questionnaire-only baseline reached 82%, virtually tying the 2-hour interview (83%), and specifies a US national sample (1,052 respondents), yet both card and Counsel omit 82% and imply heavy interviews drive the jump from 74% to 83%-86%. (2) Original card cites 01-landscape.md#L52-L54 yet omits #L53's compute bottleneck (Project Sid 1000+ exceeded Minecraft server compute causing intermittent unresponsiveness; paper analysis used a single 500-agent run), plus #L52's positive emergence results. Also in #L18, '决定不去' is autonomous refusal rather than necessarily a distortion bug, and 5 of 12 invited agents did attend.
- **`V3_SCOPE_SUBJECT_INFLATION`**: Partially controlled by Counsel's scope_boundary (1,052 respondents, non-real-time GSS holdout), though '83%–86%' still needs to disaggregate interview-only (83%) vs questionnaire-only (82%) vs combined (86%), and clarify US-sample scope.
- **`V4_FORECAST_AS_FACT`**: Clean: cites published 2023-2026 empirical studies (S01/S63, S04, S12 v3); no future projections.
- **`V5_CIRCULAR_FALSIFIER`**: Partial weakness noted (non-fatal): the original card's falsifier tests '通用统计规则代理' (mismatched to the claim about 2h-interview LLM agents vs live LLM sandboxes!), while Counsel's second disjunct ('实时多代理沙盒长期运行不再出现遗忘邀约、检索失真与幻觉级联') lacks a model, horizon, sample size, or error-rate threshold. No split required.

### Indictments
- **`IND-01` [`fatal` · `V1_CITATION_ENTAILMENT`]**: 但简化社交规则仍会遗忘或失真
  - **Span**: `raw/chapters/08-substrate.md#L22-L22`
  - **Verbatim Quote**: "游戏规则写错是作者的 bug；语言模型写错是每一步都可能发生的采样。"
  - **Defect Proof**: Category error / non-entailment in the original claim: Park et al.'s forgetting-invitation / forgetting-attendance / embellishment / overly-formal-speech failures (08-substrate.md#L18, #L22) occurred in LLM memory-stream agents, NOT in '简化社交规则' (simplified deterministic rules). Route-B unactivated agents are statistical noise (01-landscape.md#L27), not LLM retrieval failures. Counsel quietly altered '简化社交规则' to '实时沙盒' without flagging the false attribution in the docket.
  - **Counterexample / Missing Test**: Attribute forgetting/embellishment/hallucination cascade explicitly to LLM memory-stream agents in live multi-agent sandboxes, distinct from deterministic rule bugs and unactivated statistical agents.
- **`IND-02` [`scope_leak` · `V2_OMITTED_COUNTEREVIDENCE`]**: 访谈grounding代理在GSS留出题达人类重测一致性83%至86%
  - **Span**: `raw/sources.md#L17-L17`
  - **Verbatim Quote**: "留出 GSS 题目上，访谈版 / 问卷版 / 合并版准确率 = 被试自身两周重测一致性的 83% / 82% / 86%，纯人口学版只有 74%"
  - **Defect Proof**: Omits the questionnaire-only condition (82%), which nearly ties the 2-hour interview (83%) and sharply tempers the impression that 2-hour interviews uniquely drive the jump over the 74% demographic baseline. Also mislabels '83%–86%' as interview-grounding alone when 86% is the combined interview+questionnaire condition, and drops the US-national-sample cultural scope.
  - **Counterexample / Missing Test**: Report all three arms cleanly (interview 83%, questionnaire 82%, combined 86% vs demographics 74%) and state US national sample (1,052 respondents, non-real-time GSS holdout).
- **`IND-03` [`scope_leak` · `V2_OMITTED_COUNTEREVIDENCE`]**: Project Sid 500 代理及 Generative Agents 派对实验的保真度边界
  - **Span**: `raw/chapters/01-landscape.md#L53-L53`
  - **Verbatim Quote**: "**规模诚实锚点：1000+ 代理运行超出 Minecraft 服务器算力，代理间歇性无响应；论文分析实际基于单次 500 代理运行**。"
  - **Defect Proof**: The original card cites raw/chapters/01-landscape.md#L52-L54 yet omits #L53 (and positive emergence findings in #L52). At 1000+ agents, Project Sid hit Minecraft server compute saturation causing intermittent unresponsiveness, and its analysis relied on a single 500-agent run — a critical infrastructure confound when citing Project Sid alongside cognitive/fidelity limits.
  - **Counterexample / Missing Test**: Disclose in scope_boundary that Project Sid's analyzed run is a single 500-agent session (1000+ exceeded server compute) alongside its positive division-of-labor and tax-law emergence results.

## 3. Seat 1b — Bounded Counsel Rebuttal

- *(No rebuttal round executed)*

## 4. Seat 3 — Epistemic Judge Ruling

- **Final Adjudicated Claim**: 美样本GSS留出题访谈83%/问卷82%/合并86%；但实时LLM记忆流仍会遗忘或幻觉级联
- **Verdict**: `conditional` (confidence: `high-inference`)
- **Scope Boundary**: 83%（仅访谈）/ 82%（仅问卷）/ 86%（合并）相对 74%（纯人口学）一致性，仅限 Park 等（2026-06 v3）1,052 名美国全国样本在非实时 GSS 留出题上的个体仿真结果；实时多代理沙盒中遗忘邀请、添油加醋、过度正式及幻觉级联属 LLM 记忆流采样错误（非确定性规则 bug）；且 Project Sid 1000+ 超出 Minecraft 服务器算力导致间歇无响应，其论文分析基于单次 500 代理运行（与分工/税法正面涌现并存）。
- **Surviving Fatal Indictments**: IND-01
- **Verified Evidence Spans**: raw/chapters/01-landscape.md#L52-L54, raw/chapters/01-landscape.md#L73-L75, raw/chapters/08-substrate.md#L18-L22, raw/chapters/01-landscape.md#L27-L27, raw/sources.md#L17-L17

### Judicial Rationale

IND-01（fatal）成立：原卡将遗忘/失真归咎于“简化社交规则”，与所引 08-substrate.md#L22（规则 bug vs LLM 采样错误）及 #L18（GA LLM 代理派对失败点）直接相悖，且把“访谈 83%”与“合并 86%”混为一谈；依 Law 2 禁止 verified。IND-02 成立（补漏引的问卷单测 82% 与美国全国样本限定）；IND-03 成立（补 Project Sid 1000+ 算力瓶颈及单次 500 代理分析口径）。故主卡重写并收窄为 conditional，另依 Law 4 将原卡错误的“简化规则导致遗忘失真”归因拆入 Auxiliary refuted 账本。
