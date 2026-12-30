---
type: entity
category: problem
status: solid
aliases:
  - "三重乐观偏差"
  - "Mock 基准偏差"
created: 2026-12-30
updated: 2026-12-30
---
# Mock 基准乐观偏差 (Mock Substrate Optimism Bias)

### 定义
使用零网络、固定模板输出的确定性 `MockLLM` 运行所测得的成本、延迟与缓存收益（如 1000×3 夜 `$0.2050`、2 秒耗时）与真实多模型 API 线上环境之间的结构性偏差，主要来自静态前缀 100% 缓存命中理想化（忽略 `5m` TTL 过期重写）、CJK 启发式 token 粗估以及未反映真实模型多轮对话/重试长尾。

### 基准纪律
- 任何线上预算与吞吐决策禁止直接套用 mock 耗时与账单，须先经真实模型 `count_tokens` 校准与小规模试跑 `usage` 对表。
