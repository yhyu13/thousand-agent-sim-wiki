---
type: conclusion
claim: "固定配额+top-k下1000x30开ttl=7剪枝4548条使检查点降28.5%而成本近不变"
status: conditional
confidence: high-inference
scope_boundary: "仅限 demos/overnight_town.py seed=20260818、1000 居民 × 30 夜、固定事件配额且已开启 top-k 检索限额（反思 top-3 / 对话 top-1）的 Mock 估算口径；检查点字节降幅 -28.5%（2.18 MB）引自二级汇总 04-roi.md#L129（非入库 ckpt 原件）；GA 等价的 ttl=30 在 30 夜内剪枝 0 条；且剪枝改变 world_hash（770fa4f6…→28f6e2c8…），千人降幅低于 200 人（-42%）。"
supersedes:
  - "[[conclusion/memory-ttl-pruning-bound--refuted]]"
evidence_sources:
  - "[[raw/benchmarks/ttl_1000x30_report.json#L25-L25]]"
  - "[[raw/benchmarks/ttl_1000x30_report.json#L29-L29]]"
  - "[[raw/benchmarks/ttl_1000x30_report.json#L32-L43]]"
  - "[[raw/benchmarks/growth_1000x30_report.json#L29-L29]]"
  - "[[raw/benchmarks/growth_1000x30_report.json#L32-L43]]"
  - "[[raw/chapters/04-roi.md#L129-L131]]"
  - "[[raw/chapters/03-stability.md#L61-L63]]"
  - "[[raw/benchmarks/ttl_1000x30_report.json#L41-L43]]"
  - "[[raw/benchmarks/growth_1000x30_report.json#L41-L43]]"
evidence_hashes:
  - "raw/benchmarks/ttl_1000x30_report.json#L25-L25:239b5d3f0164bc2b018cf83dc79a01af7ea6502f48bcd2b5e42d26e7f7d02f0d"
  - "raw/benchmarks/ttl_1000x30_report.json#L29-L29:179225283c8cc2bb9f6ae26666cc33b4b3786127aaa5b9cfcf4fddc5841f0761"
  - "raw/benchmarks/ttl_1000x30_report.json#L32-L43:4f0f6cdebeb64f61deaa52478775bf2d272af87c3b30f7ad09656d756cea8163"
  - "raw/benchmarks/growth_1000x30_report.json#L29-L29:179225283c8cc2bb9f6ae26666cc33b4b3786127aaa5b9cfcf4fddc5841f0761"
  - "raw/benchmarks/growth_1000x30_report.json#L32-L43:6f745882634fb5741e35960ab5dce954366776ab966e9dde433f24e9f14ff29a"
  - "raw/chapters/04-roi.md#L129-L131:3e9165b3d9e666d6f076fc5af01230346bd3cbfc018ebe675396b29ee9828b85"
  - "raw/chapters/03-stability.md#L61-L63:61c803797dc4ffadf764b6cf03473898b5ec0f395b66d6b209532ad488448647"
  - "raw/benchmarks/ttl_1000x30_report.json#L41-L43:d7dc342fcbe0eaa2af52906ee10969adf42e21bed3dd8ba1b63ee73593bacf57"
  - "raw/benchmarks/growth_1000x30_report.json#L41-L43:7000d7b7a62c32fea81e0029d68a1878b2328a57afc44bf266bdb0eadbb8c735"
related_entities:
  - "[[entity/memory-ttl-pruning]]"
  - "[[entity/checkpoint-deterministic-replay]]"
falsification_condition: "若在相同 seed=20260818、固定配额与 top-k 限额下启用 --memory-ttl 7 未剪枝 4548 条、检查点体积未降至约 2.18 MB（降幅约 28.5%），或 llm_calls 偏离 3672 次、output tokens 出现变化，则本结论失效。"
strongest_dissent: "原始 JSON 仅含 token 与成本（仅输入 token 微降 T1 -126 / T2 -2202、输出完全不变），不包含检查点字节数；且若架构撤除 top-k 检索限额让 prompt 随全量记忆增长，TTL 剪枝将直接影响推理成本。另 200×30 下 ttl=7 成本反而微增（$2.9013 vs $2.8979）。"
debate_ref: "debates/memory-ttl-pruning-bound.md"
updated: 2026-12-30
---

# 结论：TTL 记忆剪枝主要压缩存储与检查点 I/O 而非推理成本

在 `1000x30` 固定事件配额模拟中，启用 `--memory-ttl 7` 后共剪枝 `4548` 条非人格记忆，剩余 `4656` 条，检查点由 `3.04 MB` 降至 `2.18 MB`（`-28.5%`），而总调用次数保持 `3672` 不变、成本仅从 `$2.898349` 微降至 `$2.893932`，证明推理成本由激活率与分层配额主导而非记忆存储总量。

### 三席辩论裁决摘要 (Pro-Forum Tribunal Verdict)
- **裁决状态**: `conditional` (`epistemic_zone: truth_core`, `confidence: high-inference`)
- **适用边界 (scope_boundary`)**: 仅限 demos/overnight_town.py seed=20260818、1000 居民 × 30 夜、固定事件配额且已开启 top-k 检索限额（反思 top-3 / 对话 top-1）的 Mock 估算口径；检查点字节降幅 -28.5%（2.18 MB）引自二级汇总 04-roi.md#L129（非入库 ckpt 原件）；GA 等价的 ttl=30 在 30 夜内剪枝 0 条；且剪枝改变 world_hash（770fa4f6…→28f6e2c8…），千人降幅低于 200 人（-42%）。
- **辩论回执**: [[debates/memory-ttl-pruning-bound.md]]
- **辅助分拆卡片**: [[conclusion/memory-ttl-pruning-bound--refuted]] (`refuted`)
- **裁决理由**: 无 fatal 指控，但三项 scope_leak 均成立：IND-01 揭示 04-roi.md#L131 中 200×30 ttl=7 成本反微升（$2.9013 vs $2.8979），证明 1000×30 的 -$0.004417 降幅属检索候选微扰而非单调省钱，且 ttl=30 在 30 夜剪枝 0 条；IND-02 指出 03-stability.md#L61/#L63 说明约束 prompt 成本的前提是已存在 top-k 检索限额，不能无条件外推为“剪枝永不省推理成本”；IND-03 补齐对照跑 growth_1000x30_report.json#L29。故主卡裁定 conditional（并因检查点体积来自二级汇总标 high-inference），另依 Law 4 将“TTL=7 必然单调降本”拆入 Auxiliary refuted 账本。
