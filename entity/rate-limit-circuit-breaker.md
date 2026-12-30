---
type: entity
category: pattern
status: solid
aliases:
  - "限流三件套"
  - "指数退避与熔断"
  - "半开探针"
created: 2026-12-30
updated: 2026-12-30
depends_on:
  - "[[entity/patch-validation-gateway]]"
---
# 限流退避与熔断器 (Rate-Limit Backoff & Circuit Breaker)

### 定义
面向长时间无人值守 API 调用的容错网关机制：将调用内瞬时重试、调用间指数退避、连续失败触发熔断（自动降级至 `T0` 规则层保持模拟推进）与到期半开探针恢复组合起来，并显式区分可退避重试的普通 `429` 与不可重试的预算封顶 `429`（`enforced_spend_limit_reached`）。

### 工程价值
- 防止单次或窗口级 API 限流风暴导致整个千人模拟进程挂起或代理集体停摆。
