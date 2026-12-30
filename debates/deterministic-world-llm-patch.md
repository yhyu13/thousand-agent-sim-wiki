---
type: debate_receipt
target_card: "conclusion/deterministic-world-llm-patch"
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

# Pro-Forum Debate Receipt — `conclusion/deterministic-world-llm-patch`

- **Verdict Status**: `conditional` (`epistemic_zone: truth_core`, `assertable: true`)
- **Seat 1 (Counsel)**: `023fef0f-38d1-4fd7-8833-e021cb1ac6c5` (`gemini-4-hydrogen-tiered-high (flash)`) — Trace: `debates/traces/session-traces.zip#counsel--023fef0f-38d1-4fd7-8833-e021cb1ac6c5.transcript.jsonl`
- **Seat 2 (Prosecutor)**: `a570546e-1a99-4980-acba-f1b22491f83c` (`gemini-helium-tiered-xhigh (pro)`) — Trace: `debates/traces/session-traces.zip#prosecutor--a570546e-1a99-4980-acba-f1b22491f83c.transcript.jsonl`
- **Seat 3 (Epistemic Judge)**: `6d8ee55b-45ca-4e44-a090-bd87f9f260ce` (`gemini-helium-tiered-xhigh (pro)`) — Trace: `debates/traces/session-traces.zip#judge--6d8ee55b-45ca-4e44-a090-bd87f9f260ce.transcript.jsonl`

## 1. Seat 1 — Counsel Brief & Entailment Map

- **Proposed Claim**: 确定性纯函数世界层配合白名单补丁校验与竞态取消可阻断结构越界与过期写坏世界
- **Epistemic Kind**: `conditional_rule` (recommended: `conditional`)
- **Proposed Scope Boundary**: 世界节律由种子纯函数派生、LLM 仅经单线程/generation-number 调度与 schema/ID 白名单校验通道提交补丁的模拟架构；仅防结构越界、非法值与异步过期竞态，不防语义级幻觉注入（须另配看门狗与内容闸门）
- **Falsification Condition**: 若在严格执行纯函数世界底座、generation-number 取消过期调度与白名单补丁校验后，坏格式输出或过期异步 LLM 回调仍能直接篡改世界状态，则此架构约束失效

### Entailment Map
1. **Clause**: 世界运转必须是种子纯函数，LLM 不确定性只允许进入补丁
   - **Span**: `raw/chapters/03-stability.md#L13-L13`
   - **Verbatim Quote**: "- **结论**：世界运转（作息、布局、光照）必须是种子的纯函数；LLM 的不确定性只允许进入「补丁」，不允许进入「世界底座」。"
2. **Clause**: LLM 输出须过 JSON schema、目标 ID 白名单与值域校验才落库，失败走规则兜底
   - **Span**: `raw/chapters/03-stability.md#L43-L43`
   - **Verbatim Quote**: "- **结论**：LLM 输出必须过结构化校验（JSON schema、目标 ID 白名单、值域）才落库；校验失败拒绝写入并走规则兜底，世界照常运转。"
3. **Clause**: Concordia GM 将自然语言意图翻译为实现并校验物理合理性
   - **Span**: `raw/sources.md#L16-L16`
   - **Verbatim Quote**: "Game Master（GM）受桌游启发：代理用自然语言描述意图，GM 翻译成实现并**校验物理合理性**"
4. **Clause**: AI Town 以每世界单线程与 generation number 取消过期调度防竞态并独占状态表
   - **Span**: `raw/sources.md#L58-L58`
   - **Verbatim Quote**: "每世界单线程 + **generation number** 取消过期调度防竞态；引擎独占状态表，外部只能经 inputs（inputHandler + validator + 不变量检查）"
5. **Clause**: schema 校验只挡结构越界，不挡语义攻击
   - **Span**: `raw/chapters/03-stability.md#L79-L79`
   - **Verbatim Quote**: "schema 校验只挡结构越界，不挡语义攻击。"

## 2. Seat 2 — Prosecutor 5-Vector Audit & Indictments

### 5-Vector Audit
- **`V1_CITATION_ENTAILMENT`**: FATAL (IND-01): Original card's evidence_sources cites raw/sources.md#L17-L17, which is S12 (the 1,052-person US interview/GSS fidelity paper), NOT S10 (Concordia Game Master at raw/sources.md#L16-L16)! Also original anchors raw/chapters/03-stability.md#L15-L18 and #L44-L47 miss the actual Rule 2 (#L13) and Rule 7 (#L43) conclusion lines and spill into Rule 3 (#L17) and Rule 8 (#L47) headings. Counsel silently repaired L17->L16 and pointed to #L13/#L43 without flagging any of the defective docket anchors.
- **`V2_OMITTED_COUNTEREVIDENCE`**: Two substantive omissions (scope_leak, IND-02 & IND-03): (1) Citing AI Town's single-thread + generation-number engine omits AI Town's own explicit scale limit in 01-landscape.md#L43 / sources.md#L58 (game state must stay under tens of KB; unsuitable for tens of thousands of interacting objects; ~1.5s input latency). (2) Claiming schema/structured-output gating blocks malformed writes omits S24 (sources.md#L64), which documents three schema-violation paths even under constrained decoding: refusal (HTTP 200+billed), max_tokens truncation, and enum case drift.
- **`V3_SCOPE_SUBJECT_INFLATION`**: Original claim ('可避免LLM竞态与坏输出直接破坏世界状态') blurs structural vs semantic protection; Counsel rightly narrowed it to '阻断结构越界与过期写坏世界' under conditional status and cited 03-stability.md#L79 (schema validation does not stop semantic attacks). Remaining gaps are AI Town's engine-size limit (IND-02) and post-decode validation requirement (IND-03).
- **`V4_FORECAST_AS_FACT`**: Clean: grounded in shipped/published architectures (Concordia, AI Town, bw-town demo); no future projection.
- **`V5_CIRCULAR_FALSIFIER`**: Defect (scope_leak, IND-04): Counsel's falsifier ('坏格式输出或过期异步 LLM 回调仍能直接篡改世界状态') risks collapsing into a tautological implementation-bug check of the gate itself, leaving untested the load-bearing architectural risk highlighted in 03-stability.md#L44 & #L79: whether schema-valid patches still poison social state semantically (hallucination cascade) or choke emergent variety under narrow enum whitelists. No separate --refuted card needed unless splitting 'direct LLM world-writes'.

### Indictments
- **`IND-01` [`fatal` · `V1_CITATION_ENTAILMENT`]**: evidence_sources[2]: [[raw/sources.md#L17-L17]] (also #L15-L18 and #L44-L47 offset spillover)
  - **Span**: `raw/sources.md#L17-L17`
  - **Verbatim Quote**: "| S12 | LLM Agents Grounded in Self-Reports Enable General-Purpose Simulation of Individuals（Park 等 11 人；v1 2024-11-15 原题 *Generative Agent Simulations of 1,000 People*，v3 2026-06-28 改现题） |"
  - **Defect Proof**: Cross-wired citation in the original card: raw/sources.md#L17-L17 is S12 (the 1,052-person GSS interview grounding paper), which says nothing about Concordia Game Master or patch validation. Concordia (S10) sits one line earlier at raw/sources.md#L16-L16. In addition, original anchors 03-stability.md#L15-L18 and #L44-L47 skip Rule 2's conclusion (#L13) and Rule 7's conclusion (#L43) while spilling into Rule 3 (#L17) and Rule 8 (#L47) headings. Counsel silently substituted #L16, #L13, and #L43 without flagging the docket defects.
  - **Counterexample / Missing Test**: Correct evidence_sources to raw/sources.md#L16-L16, raw/chapters/03-stability.md#L13-L15, and #L43-L45 (plus #L79-L79).
- **`IND-02` [`scope_leak` · `V2_OMITTED_COUNTEREVIDENCE`]**: 确定性单线程或种子纯函数层（...如 AI Town 以 generation number 取消过期异步调度）
  - **Span**: `raw/chapters/01-landscape.md#L43-L43`
  - **Verbatim Quote**: "**官方限制：游戏状态应小于几十 KB，「数万对象交互不适合这个引擎」**——AI Town 不是千人引擎，这是 bw-town 选路线 B 的直接论据。"
  - **Defect Proof**: Both card and Counsel invoke AI Town's single-thread Convex engine (sources.md#L58) as support for isolating async LLM writes, while omitting AI Town's explicit official limit (< tens of KB state, unsuitable for tens of thousands of interacting objects, ~1.5s input latency per sources.md#L58). That omits a major architectural trade-off of single-thread engine serialization at thousand-agent scale.
  - **Counterexample / Missing Test**: State in scope_boundary that generation-number cancellation is borrowed as a scheduling pattern, not AI Town's <tens-of-KB Convex engine itself.
- **`IND-03` [`scope_leak` · `V2_OMITTED_COUNTEREVIDENCE`]**: 阻断格式漂移 / LLM 输出必须过结构化校验（JSON schema、目标 ID 白名单、值域）才落库
  - **Span**: `raw/sources.md#L64-L64`
  - **Verbatim Quote**: "**仍可能不合 schema 的三种情况：refusal（200+计费）/max_tokens 截断/enum 大小写漂移**"
  - **Defect Proof**: Omits S24's explicit caveat that even platform-level constrained decoding (output_config.format) can still fail schema compliance in three ways (refusal returned as HTTP 200+billed, max_tokens truncation, and enum case drift). Application-side post-decode validation (validate_patch) and fallback remain mandatory even when structured output APIs are enabled.
  - **Counterexample / Missing Test**: Specify in scope_boundary that structured-output APIs do not substitute for post-decode validate_patch + fallback checks covering refusal, truncation, and case drift.
- **`IND-04` [`scope_leak` · `V5_CIRCULAR_FALSIFIER`]**: Counsel falsification_condition: 坏格式输出或过期异步 LLM 回调仍能直接篡改世界状态
  - **Span**: `raw/chapters/03-stability.md#L79-L79`
  - **Verbatim Quote**: "schema 校验只挡结构越界，不挡语义攻击。"
  - **Defect Proof**: Testing whether malformed outputs still get through a whitelist gate whose definition is rejecting malformed outputs borders on checking for implementation bugs rather than falsifying the architecture's fitness. The real falsifiable risk noted in 03-stability.md#L44 and #L79 is whether schema-valid patches still cause semantic hallucination cascades or starve emergent diversity.
  - **Counterexample / Missing Test**: Re-anchor the falsifier to an empirical test comparing downstream invariant/semantic-poisoning rates and emergence metrics under schema-valid patches (with vs without content gate / Action Awareness grounding).

## 3. Seat 1b — Bounded Counsel Rebuttal

- *(No rebuttal round executed)*

## 4. Seat 3 — Epistemic Judge Ruling

- **Final Adjudicated Claim**: 纯函数世界层配合白名单补丁校验与generation-number取消可阻断结构越界与过期写
- **Verdict**: `conditional` (confidence: `high-inference`)
- **Scope Boundary**: 适用于世界节律由种子纯函数派生、LLM 仅经异步隔离调度（借用 AI Town generation-number 取消模式，而非其 < 几十 KB 状态的 Convex 引擎本体）与后置应用层白名单校验（含处理约束解码仍可能出现的 refusal/截断/enum 大小写漂移）提交补丁的模拟架构；仅防结构越界与过期异步竞态，不防语义级幻觉注入（须另配看门狗与内容闸门）。
- **Surviving Fatal Indictments**: IND-01
- **Verified Evidence Spans**: raw/chapters/03-stability.md#L13-L15, raw/chapters/03-stability.md#L43-L45, raw/chapters/03-stability.md#L79-L79, raw/chapters/01-landscape.md#L43-L43, raw/sources.md#L16-L16, raw/sources.md#L58-L58, raw/sources.md#L64-L64
- **Stricken False-Entailment Spans**: raw/sources.md#L17-L17, raw/chapters/03-stability.md#L15-L18, raw/chapters/03-stability.md#L44-L47

### Judicial Rationale

IND-01（fatal）成立：原卡误引 raw/sources.md#L17-L17（实为 S12 访谈论文而非 S10 Concordia GM #L16），且 03-stability.md#L15-L18 与 #L44-L47 偏移漏掉军规 2/7 结论行并溢出至军规 3/8 标题；三条错链全部剔除并替换为正确锚点，依 Law 2 禁止 verified。IND-02 成立（补 AI Town < 几十 KB 引擎限制）；IND-03 成立（补 S24 约束解码三种残余失效，须保留应用层 validate_patch）；IND-04 成立（重锚可证伪条件至“已过 schema 补丁的语义毒化/涌现折损”实证风险）。裁定 conditional。
