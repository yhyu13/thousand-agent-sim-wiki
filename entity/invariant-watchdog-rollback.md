---
type: entity
category: pattern
status: solid
aliases:
  - "不变量看门狗"
  - "Supervisor.check"
  - "自动回滚与体面停机"
created: 2026-12-30
updated: 2026-12-30
depends_on:
  - "[[entity/checkpoint-deterministic-replay]]"
---
# 不变量看门狗与回滚 (Invariant Watchdog & Rollback)

### 定义
在每个模拟 tick 上校验一组核心硬不变量（人口守恒、ID 唯一稳定、计划段合法、成本不超过封顶、时钟单调且数值有限），一旦检出违例即自动回滚至最近已验证的干净检查点并持久化审计记录；当连续回滚次数超过阈值（如 3 次）时触发体面停机（`RED`）保留现场，禁止带病运行。

### 抽样与全量边界
- `overnight_town.py` 中人口/ID/预算/时钟每 tick 全员校验，而计划与记忆重要性采用与人口互质步长每 tick 抽样 40 人并在日界全量校验，生产环境需按风险调整抽样率。
