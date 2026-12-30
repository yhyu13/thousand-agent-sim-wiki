---
type: entity
category: architecture
status: solid
aliases:
  - "确定性世界层"
  - "路线 B 骨架"
  - "FNV-1a 派生链"
created: 2026-12-30
updated: 2026-12-30
contrasts_with:
  - "[[entity/full-llm-cognition]]"
---
# 确定性世界底座 (Deterministic World Substrate)

### 定义
以全局随机种子为唯一内容地址，通过纯函数与独立命名空间哈希链（如 `FNV-1a` / XOR 流与 `build_day(seed, id, day)`）生成城市布局、昼夜节律与基础作息的世界执行底座；运行时零网络请求、零 LLM 成本，保证同种子双跑逐位一致且可离线重放。

### 核心特征
- **纯函数可复现**：禁止在世界层使用非确定性随机源（如 `Math.random()`），确保世界本体哈希 (`world_hash`) 在同构运行间严格对齐。
- **认知解耦**：大语言模型不直接驱动物理或作息状态机，而是作为上层事件级认知叠加在确定性骨架之上。
