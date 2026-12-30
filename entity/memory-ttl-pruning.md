---
type: entity
category: pattern
status: solid
aliases:
  - "记忆剪枝"
  - "--memory-ttl"
  - "Top-K 检索限额"
created: 2026-12-30
updated: 2026-12-30
---
# 记忆流 TTL 剪枝与检索限额 (Memory Stream TTL Pruning)

### 定义
区分「Prompt 成本控制」与「存储增长控制」的双重记忆治理机制：通过 top-k 检索限额与静态前缀缓存约束单次推理输入长度，同时通过可配置的生命周期过期剪枝（如 `--memory-ttl` 或 Generative Agents 反思记忆 30 天过期）清理陈旧情景记忆并永久保留身份/习惯记忆。

### 实测性质
- 在固定事件配额的 `1000x30` 模拟中，TTL 剪枝主要削减记忆条目数与检查点序列化 I/O 体积，而推理成本几乎完全由激活率与认知分层决定。
