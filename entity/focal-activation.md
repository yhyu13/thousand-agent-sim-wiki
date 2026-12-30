---
type: entity
category: pattern
status: solid
aliases:
  - "焦点激活"
  - "T0/T1/T2 认知分层"
  - "激活概率路由"
created: 2026-12-30
updated: 2026-12-30
depends_on:
  - "[[entity/deterministic-world-substrate]]"
contrasts_with:
  - "[[entity/full-llm-cognition]]"
---
# 焦点激活与认知分层 (Focal Activation / Tiered Routing)

### 定义
在千人级模拟中将绝大多数常规代理-tick 交由零成本规则层（`T0`）或有限统计代理执行，仅按激活概率、社交共址事件或记忆重要性阈值挑选少量焦点代理路由至廉价模型（`T1` 社交对话）或高阶模型（`T2` 夜间反思与补丁生成）的成本与稳定性控制模式。

### 关键杠杆
- **调用量缩放**：每步 LLM 调用量由 `代理数 × 激活率` 决定，在 `overnight_town.py` 中 `LLM` 覆盖率控制在 `<0.1%` 代理-tick。
- **预算与吞吐保护**：结合前缀缓存与异步 Batch 批处理，可在不改变世界骨架的前提下将估算推理成本压缩一个数量级以上。
