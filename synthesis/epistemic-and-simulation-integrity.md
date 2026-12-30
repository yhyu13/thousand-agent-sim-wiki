---
type: synthesis
topic: "模拟实体隔离、幻觉防御与实证边界"
entities:
  - "[[entity/namespace-stable-id]]"
  - "[[entity/hallucination-cascade]]"
  - "[[entity/patch-validation-gateway]]"
  - "[[entity/invariant-watchdog-rollback]]"
  - "[[entity/mock-optimism-bias]]"
status: solid
updated: 2026-12-30
---
# 模拟实体隔离、幻觉防御与实证边界

## 核心综合
即使确定性世界运行稳定，千人模拟仍面临结构污染、语义毒化与基准误读三类深层风险：

1. **名册变更爆炸半径隔离**（[[entity/namespace-stable-id]]）：用 `role-<ASCII 数字>` 命名空间 ID 替代全局数组计数，防止新增或删除岗位时触发数百居民作息随机流雪崩。
2. **幻觉级联与提示注入阻断**（[[entity/hallucination-cascade]]、[[entity/patch-validation-gateway]]、[[entity/invariant-watchdog-rollback]]）：小比例幻觉或检索记忆中的指令文本若进入特权 `system prompt` 或污染世界状态，会经社交对话传染整群代理；因此记忆必须标记为不可信 `user` 数据，世界事实以确定性状态为准，且由看门狗兜底回滚。
3. **实证与假想的界线**（[[entity/mock-optimism-bias]]）：访谈 grounding 仅在离线静态题集验证了 83%–86% 一致性，而 mock 基准无法替代真实多 LLM 的长时涌现质量与毒性内容治理验证。
