---
type: conclusion
claim: "同失败配置1000x30全注入跑完4320步且world_hash与浸泡跑一致（崩溃在存档边界）"
status: conditional
confidence: fact
scope_boundary: "仅限 demos/overnight_town.py v3.38+、seed=20260818、1000 居民 × 30 夜（4320 ticks）Mock 实测，且保留同一限流/坏 JSON 风暴窗口与基线 p_rate/p_bad/p_invalid 配置；该跑中 crash=1728 恰落 6-tick 存档边界（重放 0 tick），计费恒等由 tick 3024 回滚重放 1 tick 实证（多 tick 崩溃重放仅由单元测试相位回归覆盖）；final_hash 因 rollback 审计痕而不同，且不适用于与零失败 clean_* 对照。"
evidence_sources:
  - "[[raw/benchmarks/inject_1000x30_report.json#L2-L10]]"
  - "[[raw/benchmarks/inject_1000x30_report.json#L29-L29]]"
  - "[[raw/benchmarks/inject_1000x30_report.json#L41-L50]]"
  - "[[raw/benchmarks/inject_1000x30_report.json#L102-L104]]"
  - "[[raw/benchmarks/growth_1000x30_report.json#L29-L29]]"
  - "[[raw/benchmarks/growth_1000x30_report.json#L41-L41]]"
  - "[[raw/benchmarks/growth_1000x30_report.json#L101-L103]]"
  - "[[raw/chapters/04-roi.md#L129-L129]]"
  - "[[raw/STATUS.md#L67-L67]]"
  - "[[raw/STATUS.md#L75-L75]]"
  - "[[raw/benchmarks/inject_1000x30_report.json#L41-L48]]"
evidence_hashes:
  - "raw/benchmarks/inject_1000x30_report.json#L2-L10:76a2edecaff08cee8d170d83e257dcbbf5d112667a0b160145ce9f39d2ea5f5e"
  - "raw/benchmarks/inject_1000x30_report.json#L29-L29:179225283c8cc2bb9f6ae26666cc33b4b3786127aaa5b9cfcf4fddc5841f0761"
  - "raw/benchmarks/inject_1000x30_report.json#L41-L50:8b699efef2e6328e45493396441532adb80e4b5e441bf5cd35c21a121591b94e"
  - "raw/benchmarks/inject_1000x30_report.json#L102-L104:ff0bd989b1ef8232d03e2bd971398b797313ef1a460058ce49d077f4669be98e"
  - "raw/benchmarks/growth_1000x30_report.json#L29-L29:179225283c8cc2bb9f6ae26666cc33b4b3786127aaa5b9cfcf4fddc5841f0761"
  - "raw/benchmarks/growth_1000x30_report.json#L41-L41:40c236551895e7f83d3d3b42693bbd934076f6df4b84e785373255b15454d722"
  - "raw/benchmarks/growth_1000x30_report.json#L101-L103:25c333854c273748442279d08403c5cb284715310c92b6709df177991c5ba981"
  - "raw/chapters/04-roi.md#L129-L129:85bb89e764141a03ff2f64cb2bca3995ec13627d0655272a291e2865c25a5c69"
  - "raw/STATUS.md#L67-L67:b3a22431c43ce6f4ef694f29b88af855bb010f87e370c9dbcc229cb2ee5b120a"
  - "raw/STATUS.md#L75-L75:26e633cb957761d22d979933c3b4777c401ab4797d91c169c5471d7b7a6cc58f"
  - "raw/benchmarks/inject_1000x30_report.json#L41-L48:3c8395e881398d94b2a1048bdf5fbb79aa6b721c080178fba9fc80126855c4be"
related_entities:
  - "[[entity/deterministic-world-substrate]]"
  - "[[entity/checkpoint-deterministic-replay]]"
  - "[[entity/invariant-watchdog-rollback]]"
falsification_condition: "若在 seed=20260818 与同一失败配置（风暴窗口与基线 p_* 均同）下重跑，inject_1000x30_report.json 的 ticks_completed < 4320、violations_unresolved 非空，或其 world_hash、cost_usd、llm_calls 与 growth_1000x30_report.json 不相等，则本结论被证伪。"
strongest_dissent: "本单跑的崩溃点 1728%6==0 重放 0 tick，未能在此千人基准中检验跨检查点多 tick 崩溃重放与去重计费；且一旦对比零失败 clean_1000x30 跑，因失败历史变化导致 world_hash 不同（另 final_hash 始终因 rollback 审计条目不同而异）。"
debate_ref: "debates/sim-1000x30-inject-parity.md"
updated: 2026-12-30
---

# 结论：1000x30 全注入模拟稳定性与跨干预哈希一致

在 `seed=20260818`、`1000` 名居民、`30` 夜（`4320` ticks）且同时注入进程崩溃（`resumed_from_tick=1728`、`crashes_recovered=1`）与名册污染回滚（`interventions_rollbacks=1`、`violations_unresolved=[]`）的测试中，demo 跑满 `4320/4320` 步保持 `GREEN`，且 `world_hash` (`770fa4f6...`)、总成本 (`$2.898349`) 与 `llm_calls` (`3672`) 均与同失败配置的 30 夜浸泡对照跑 (`growth_1000x30_report.json`) 逐位一致。

### 三席辩论裁决摘要 (Pro-Forum Tribunal Verdict)
- **裁决状态**: `conditional` (`epistemic_zone: truth_core`, `confidence: fact`)
- **适用边界 (scope_boundary`)**: 仅限 demos/overnight_town.py v3.38+、seed=20260818、1000 居民 × 30 夜（4320 ticks）Mock 实测，且保留同一限流/坏 JSON 风暴窗口与基线 p_rate/p_bad/p_invalid 配置；该跑中 crash=1728 恰落 6-tick 存档边界（重放 0 tick），计费恒等由 tick 3024 回滚重放 1 tick 实证（多 tick 崩溃重放仅由单元测试相位回归覆盖）；final_hash 因 rollback 审计痕而不同，且不适用于与零失败 clean_* 对照。
- **辩论回执**: [[debates/sim-1000x30-inject-parity.md]]
- **裁决理由**: 无 fatal 指控，核心 world_hash（770fa4f6…）、4320/4320 GREEN、cost_usd（2.898349）与 llm_calls（3672）逐位相等均被 JSON 原文直接证实；但两项 scope_leak 指控成立：IND-01 揭示 raw/STATUS.md#L67 记录崩溃点 1728 与污染点 3024 均恰落 6-tick 存档边界（崩溃重放 0 tick），故不能把该基准单独解读为多 tick 崩溃重放实证；IND-02 指出原卡与 Counsel 漏锚定两份报告的 #L29（llm_calls）、#L41（cost_usd）及 inject 报告 #L49-L50（violations_unresolved: []），本判决予以补齐并收窄至 conditional。
