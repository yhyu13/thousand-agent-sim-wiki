---
type: conclusion
claim: "真实Haiku5.5通宵Batch与缓存实跑的千人8h模拟成本可落于$0.50估算量级"
status: agnostic
confidence: hypothesis
scope_boundary: "未经真实 API 调用验证的 1000 代理 × 48 步（8h 模拟时间）Haiku 5.5 Batch + 1h TTL 缓存生产预算假设。"
lineage_parent: "conclusion/focal-tiering-cost-leverage"
superseded_by: "[[conclusion/focal-tiering-cost-leverage]]"
evidence_sources:
  - "[[raw/chapters/04-roi.md#L110-L110]]"
  - "[[raw/chapters/07-integration.md#L111-L112]]"
  - "[[raw/sources.md#L33-L34]]"
  - "[[raw/STATUS.md#L13-L13]]"
evidence_hashes:
  - "raw/chapters/04-roi.md#L110-L110:97779837c3be91b565aa31756daaf663785b2c878dc0251b1509afda6154ec78"
  - "raw/chapters/07-integration.md#L111-L112:22a632070fe03773c5cee8c55a6c61e2107ef5ff3ed7963057392e854523204a"
  - "raw/sources.md#L33-L34:de26664aee28187316a1a52e677f5c357fe1f9f302c5fe646e9a91372ebd3d88"
  - "raw/STATUS.md#L13-L13:79eb05692a0d4014df558a629d6165a4c3cf3942bfa2b7d37fab67b878f484ba"
related_entities:
  - "[[entity/focal-activation]]"
  - "[[entity/full-llm-cognition]]"
falsification_condition: "若实跑总账单与 $0.50 相差 2× 以上（例如因低缓存命中率、1h TTL 重写溢价或 tokenizer 膨胀），则该量级假设被证伪。"
strongest_dissent: "若模拟调用密度足够高使静态前缀持续保活、缓存命中逼近 98% 上界且实际 prompt 比 OASIS 基线更短，实测成本确有可能接近甚至低于 $0.50 估算值。"
agnostic_reason: untested
decisive_test: "针对目标 Haiku 5.5 model ID 取 20 条真实中文 prompt 执行 POST /v1/messages/count_tokens 校准，并按 07-integration.md 流程执行试跑采集真实 usage（含 1h TTL 写入溢价与 Batch 缓存命中率）核对实际总成本。"
debate_ref: "debates/focal-tiering-cost-leverage--agnostic.md"
updated: 2026-12-30
---

# [AUXILIARY · DO NOT ASSERT AS FACT] 真实Haiku5.5通宵Batch与缓存实跑的千人8h模拟成本可落于$0.50估算量级

> **Epistemic Zone**: `auxiliary` (`status: agnostic`, `do_not_assert: true`)
> **Lineage Parent**: [[conclusion/focal-tiering-cost-leverage]]
> **Debate Receipt**: [[debates/focal-tiering-cost-leverage--agnostic.md]]

### 适用边界 (Scope Boundary)
未经真实 API 调用验证的 1000 代理 × 48 步（8h 模拟时间）Haiku 5.5 Batch + 1h TTL 缓存生产预算假设。

### 待决原因与判别实验 (Agnostic Reason & Decisive Test)
- **Reason**: `untested`
- **Decisive Test**: 针对目标 Haiku 5.5 model ID 取 20 条真实中文 prompt 执行 POST /v1/messages/count_tokens 校准，并按 07-integration.md 流程执行试跑采集真实 usage（含 1h TTL 写入溢价与 Batch 缓存命中率）核对实际总成本。

### 裁决溯源 (Tribunal Split Rationale)
IND-01（fatal）成立：原卡 evidence_sources[2] 误引空分隔行 raw/sources.md#L30-L30，应剔除并改锚 S13/S14 实际行 #L33-L34（同时补 S06 #L25 与 04-roi #L18-L20）；依 Law 2 禁止 verified。IND-02 成立：须将“一夜”收紧为“8 小时模拟时间（48 步）”，并披露 #L137 时间换算陷阱；IND-03 成立：披露 QWEN_TURBO→Claude 新 tokenizer 约 +30% 风险（07-integration.md#L111）与 Batch 1h TTL 2× 写入溢价。公式算术本身无误，故主卡裁定 conditional，并将未经实跑的真实 Haiku 5.5 成本锚点依 Law 3/4 拆入 Auxiliary agnostic 账本。
