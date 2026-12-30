---
type: synthesis
topic: "认知分层、记忆剪枝与成本治理边界"
entities:
  - "[[entity/focal-activation]]"
  - "[[entity/full-llm-cognition]]"
  - "[[entity/memory-ttl-pruning]]"
  - "[[entity/patch-validation-gateway]]"
  - "[[entity/mock-optimism-bias]]"
status: solid
updated: 2026-12-30
---
# 认知分层、记忆剪枝与成本治理边界

## 核心综合
千人模拟的推理账单与存储增长受不同机制支配，不能混为一谈：

1. **架构分叉**（[[entity/full-llm-cognition]] vs [[entity/focal-activation]]）：全员每步调用 LLM 会使成本随 `代理数 × 步数` 线性爆炸；将 99.9%+ 代理-tick 留在 `T0` 规则层、仅在社交共址与夜间反思时激活 `T1/T2` 模型，再叠加前缀缓存与 Batch 折扣，才能将千人一夜估算推理费用压至可承受区间。
2. **存储与推理成本的解耦**（[[entity/memory-ttl-pruning]]）：top-k 检索限额约束单次 prompt 输入长度，而 TTL 剪枝清理陈旧情景记忆、削减检查点 I/O 体积，但本身几乎不改变固定配额下的推理账单。
3. **跨基准外推禁区**（[[entity/mock-optimism-bias]]、[[entity/patch-validation-gateway]]）：确定性 `MockLLM` 假设稳态 100% 缓存命中与固定事件配额，向真实多模型 API 或更大开放人口迁移时必须重跑 `count_tokens` 与真实 usage 校准。
