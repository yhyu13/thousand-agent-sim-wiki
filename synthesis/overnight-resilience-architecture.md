---
type: synthesis
topic: "千人级 AI 模拟通宵无人值守韧性架构"
entities:
  - "[[entity/deterministic-world-substrate]]"
  - "[[entity/checkpoint-deterministic-replay]]"
  - "[[entity/invariant-watchdog-rollback]]"
  - "[[entity/patch-validation-gateway]]"
  - "[[entity/rate-limit-circuit-breaker]]"
  - "[[entity/idle-pause-trap]]"
status: solid
updated: 2026-12-30
---
# 千人级 AI 模拟通宵无人值守韧性架构

## 核心综合
千人模拟通宵运行的主要失效源并非模型智力不足，而是限流挂起、空闲暂停静默停摆、检查点缺状态分叉、以及坏输出污染世界状态。工程韧性依赖五层正交防护的耦合：

1. **确定性世界底座**（[[entity/deterministic-world-substrate]]）：把空间布局、昼夜时钟与常规作息锁死在种子纯函数链上，使世界本体在无 LLM 时仍可逐位复现并安全推进。
2. **输出补丁化与限流容错**（[[entity/patch-validation-gateway]]、[[entity/rate-limit-circuit-breaker]]）：LLM 输出仅作为待校验的对象级补丁进入系统；遇到 429 风暴或格式漂移时经退避、熔断与规则兜底降级，避免整个模拟阻塞。
3. **体检-存档相位与回滚闭环**（[[entity/checkpoint-deterministic-replay]]、[[entity/invariant-watchdog-rollback]]）：每 tick 先过看门狗不变量校验再落盘干净检查点，违例即回滚并即时持久化审计记录，连续违例超限则体面停机。
4. **清除节能陷阱**（[[entity/idle-pause-trap]]）：起飞前关闭空闲自动暂停 cron，并以模拟时钟推进量与社交事件产出来验证“世界活着”。
