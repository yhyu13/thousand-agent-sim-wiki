---
type: entity
category: architecture
status: solid
aliases:
  - "全 LLM 认知"
  - "路线 A"
created: 2026-12-30
updated: 2026-12-30
contrasts_with:
  - "[[entity/deterministic-world-substrate]]"
  - "[[entity/focal-activation]]"
---
# 全量 LLM 认知架构 (Full-LLM Cognition)

### 定义
让模拟世界中的每个代理在每个时间步都通过语言模型执行感知、规划与行为决策的架构范式（如 Project Sid 实时交互与早期 AgentSociety 实验）。

### 权衡边界
- **收益**：能够支撑开放世界中的复杂分工、规则修改与文化/宗教等高阶社会涌现基准。
- **代价**：Token 消耗随 `代理数 × 步数` 线性膨胀（OASIS 实测 100 代理全激活 1 步需 335,600 输入 token），且在 1000+ 实时交互规模下易撞击服务器算力或 API 小时级限流挂起。
