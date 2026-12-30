---
type: conclusion
claim: "纯函数世界层配合白名单补丁校验与generation-number取消可阻断结构越界与过期写"
status: conditional
confidence: high-inference
scope_boundary: "适用于世界节律由种子纯函数派生、LLM 仅经异步隔离调度（借用 AI Town generation-number 取消模式，而非其 < 几十 KB 状态的 Convex 引擎本体）与后置应用层白名单校验（含处理约束解码仍可能出现的 refusal/截断/enum 大小写漂移）提交补丁的模拟架构；仅防结构越界与过期异步竞态，不防语义级幻觉注入（须另配看门狗与内容闸门）。"
evidence_sources:
  - "[[raw/chapters/03-stability.md#L13-L15]]"
  - "[[raw/chapters/03-stability.md#L43-L45]]"
  - "[[raw/chapters/03-stability.md#L79-L79]]"
  - "[[raw/chapters/01-landscape.md#L43-L43]]"
  - "[[raw/sources.md#L16-L16]]"
  - "[[raw/sources.md#L58-L58]]"
  - "[[raw/sources.md#L64-L64]]"
evidence_hashes:
  - "raw/chapters/03-stability.md#L13-L15:94445e8d21c26bb58bf2afd4ecd4cc5de52927b9dc9f5817d008c5bb1fda1d2d"
  - "raw/chapters/03-stability.md#L43-L45:b7a0fac6994569da9b9e2caadcc9e655480a57dc2b74e70eb7fc9ee71dbf26c2"
  - "raw/chapters/03-stability.md#L79-L79:5faf32e2dac962b9dc31c3d41cf544890b4b86a4313d6bc8d55aa34eec50b662"
  - "raw/chapters/01-landscape.md#L43-L43:f74b23c63e85d8368bf7539b9f738e23b7ca72fdfa901332861a71548471bcd0"
  - "raw/sources.md#L16-L16:e3f7c5a593352c56ba0fe827ab05e2fa3342bdf5ba28ad40d117e855540b1cdc"
  - "raw/sources.md#L58-L58:b164f54c309908887a87a3be7d0c5986a91e33c92514509e2d31dc58887bf256"
  - "raw/sources.md#L64-L64:8f03f22a617b6338c3593fa6f562e7870119229ca65e8e7bfb8449ff78ecd90b"
related_entities:
  - "[[entity/deterministic-world-substrate]]"
  - "[[entity/patch-validation-gateway]]"
  - "[[entity/rate-limit-circuit-breaker]]"
falsification_condition: "在对照实验中启用纯函数底座、generation-number 取消与后置白名单校验后，若仅考察已通过 schema 的合法补丁仍频繁引发下游不变量破坏或语义幻觉级联，或窄枚举白名单导致社会涌现事件显著枯竭，则本架构组合需补充语义接地或放宽补丁通道。"
strongest_dissent: "AI Town 官方单线程 Convex 引擎明确受限于几十 KB 状态与约 1.5s 输入延迟，不直接适用于千人规模；平台级结构化输出仍存在 refusal/max_tokens 截断/enum 大小写漂移三种失效路径；且过度收窄补丁枚举（如仅允许 tomorrow_focus）会压低开放涌现上限，亦无法替代内容审核。"
debate_ref: "debates/deterministic-world-llm-patch.md"
updated: 2026-12-30
---

# 结论：确定性调度与受校验补丁隔离异步 LLM 风险

将世界状态推进留在确定性单线程或种子纯函数层（禁用 `Math.random()`，如 AI Town 以 `generation number` 取消过期异步调度），同时强迫 LLM 输出作为待校验补丁经白名单与规则兜底网关（Concordia Game Master 同构模式），可在不阻塞主时钟的前提下阻断格式漂移与竞态破坏。

### 三席辩论裁决摘要 (Pro-Forum Tribunal Verdict)
- **裁决状态**: `conditional` (`epistemic_zone: truth_core`, `confidence: high-inference`)
- **适用边界 (scope_boundary`)**: 适用于世界节律由种子纯函数派生、LLM 仅经异步隔离调度（借用 AI Town generation-number 取消模式，而非其 < 几十 KB 状态的 Convex 引擎本体）与后置应用层白名单校验（含处理约束解码仍可能出现的 refusal/截断/enum 大小写漂移）提交补丁的模拟架构；仅防结构越界与过期异步竞态，不防语义级幻觉注入（须另配看门狗与内容闸门）。
- **辩论回执**: [[debates/deterministic-world-llm-patch.md]]
- **裁决理由**: IND-01（fatal）成立：原卡误引 raw/sources.md#L17-L17（实为 S12 访谈论文而非 S10 Concordia GM #L16），且 03-stability.md#L15-L18 与 #L44-L47 偏移漏掉军规 2/7 结论行并溢出至军规 3/8 标题；三条错链全部剔除并替换为正确锚点，依 Law 2 禁止 verified。IND-02 成立（补 AI Town < 几十 KB 引擎限制）；IND-03 成立（补 S24 约束解码三种残余失效，须保留应用层 validate_patch）；IND-04 成立（重锚可证伪条件至“已过 schema 补丁的语义毒化/涌现折损”实证风险）。裁定 conditional。
