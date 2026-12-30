---
type: conclusion
claim: "按OASIS基线与Haiku5.5时价，0.1激活叠加理想化缓存与Batch估算8h模拟从$20.1降至$0.50"
status: conditional
confidence: high-inference
scope_boundary: "仅限按 OASIS QWEN_TURBO 基线（3,356 in / 167.5 out per active step）与 Claude 2026-11-11 Haiku 5.5 价目在 1000 代理 × 48 步（=8 小时模拟时间，非 1 个 144 步模拟日，更非千人小镇默认时钟下 8 小时真实墙钟对应的 32 模拟天）下的公式估算；假定静态前缀占比 f=0.7、稳态 100% 缓存命中（忽略 Batch 推荐 1h TTL 的 2× 写入溢价与过期重写）且未按目标 Claude 新 tokenizer（较旧模型约 +30%）重计数。"
supersedes:
  - "[[conclusion/focal-tiering-cost-leverage--agnostic]]"
evidence_sources:
  - "[[raw/chapters/04-roi.md#L18-L20]]"
  - "[[raw/chapters/04-roi.md#L33-L37]]"
  - "[[raw/chapters/04-roi.md#L97-L110]]"
  - "[[raw/chapters/04-roi.md#L137-L137]]"
  - "[[raw/chapters/07-integration.md#L111-L112]]"
  - "[[raw/sources.md#L25-L25]]"
  - "[[raw/sources.md#L33-L34]]"
evidence_hashes:
  - "raw/chapters/04-roi.md#L18-L20:bf2feef65465f1469e03149e5b13f369ca9f37f6a7f8425343e31c5baaab2082"
  - "raw/chapters/04-roi.md#L33-L37:d79fb74daf2f9941cfa636baee3ff809d099d519c591016a18c5caa72e660a5a"
  - "raw/chapters/04-roi.md#L97-L110:94f11b815fa85f310a146eef7c2379f4891beb55c2bdd3a39c0dea3bd503c5f5"
  - "raw/chapters/04-roi.md#L137-L137:e7f7a5fb401a17a461921c689f4071cc34d3eb91c56bc28187ca04a10dd1264c"
  - "raw/chapters/07-integration.md#L111-L112:22a632070fe03773c5cee8c55a6c61e2107ef5ff3ed7963057392e854523204a"
  - "raw/sources.md#L25-L25:ca8aa954dff113fe5076d854d8341b6728e3444c2c5f5caffe6e29b9e71b1059"
  - "raw/sources.md#L33-L34:de26664aee28187316a1a52e677f5c357fe1f9f302c5fe646e9a91372ebd3d88"
related_entities:
  - "[[entity/focal-activation]]"
  - "[[entity/full-llm-cognition]]"
falsification_condition: "若用目标 Haiku 5.5 model ID 执行 count_tokens 校准后的单步 token 基线、叠加真实 1h TTL 写入溢价与 Batch 实测 30%–98% best-effort 命中率，测得 1000 代理 × 48 步成本仍偏离 $0.50 估算达 2× 以上，则本理想化估算不再适用作预算锚点。"
strongest_dissent: "f=0.7 与稳态 100% 命中均为未验证理想化假设；Batch 文档建议 1h TTL（2× 写入溢价）且命中仅 30%–98% best-effort；叠加跨模型 tokenizer 差异（+30%）与 8h 模拟 vs 32 模拟天真实墙钟换算陷阱，直接套用“一夜 $0.50”可能导致数量级误预算。"
debate_ref: "debates/focal-tiering-cost-leverage.md"
updated: 2026-12-30
---

# 结论：焦点激活与缓存批处理的成本杠杆测算

按 OASIS 实测单活跃代理步消耗（`3,356` 输入 + `167.5` 输出 token）与 `Haiku 5.5` 单价计算，`1000` 人 × `48` 步全量激活（`activation=1`）估算成本为 `$20.1`/夜；将激活率降至 `0.1` 先降 `10×` 至 `$2.01`，在静态前缀占比 `f=0.7` 与 Batch `5` 折叠加假设下进一步压至约 `$0.50`/夜。

### 三席辩论裁决摘要 (Pro-Forum Tribunal Verdict)
- **裁决状态**: `conditional` (`epistemic_zone: truth_core`, `confidence: high-inference`)
- **适用边界 (scope_boundary`)**: 仅限按 OASIS QWEN_TURBO 基线（3,356 in / 167.5 out per active step）与 Claude 2026-11-11 Haiku 5.5 价目在 1000 代理 × 48 步（=8 小时模拟时间，非 1 个 144 步模拟日，更非千人小镇默认时钟下 8 小时真实墙钟对应的 32 模拟天）下的公式估算；假定静态前缀占比 f=0.7、稳态 100% 缓存命中（忽略 Batch 推荐 1h TTL 的 2× 写入溢价与过期重写）且未按目标 Claude 新 tokenizer（较旧模型约 +30%）重计数。
- **辩论回执**: [[debates/focal-tiering-cost-leverage.md]]
- **辅助分拆卡片**: [[conclusion/focal-tiering-cost-leverage--agnostic]] (`agnostic`)
- **裁决理由**: IND-01（fatal）成立：原卡 evidence_sources[2] 误引空分隔行 raw/sources.md#L30-L30，应剔除并改锚 S13/S14 实际行 #L33-L34（同时补 S06 #L25 与 04-roi #L18-L20）；依 Law 2 禁止 verified。IND-02 成立：须将“一夜”收紧为“8 小时模拟时间（48 步）”，并披露 #L137 时间换算陷阱；IND-03 成立：披露 QWEN_TURBO→Claude 新 tokenizer 约 +30% 风险（07-integration.md#L111）与 Batch 1h TTL 2× 写入溢价。公式算术本身无误，故主卡裁定 conditional，并将未经实跑的真实 Haiku 5.5 成本锚点依 Law 3/4 拆入 Auxiliary agnostic 账本。
