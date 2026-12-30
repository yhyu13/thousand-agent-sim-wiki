---
type: entity
category: concept
status: solid
aliases:
  - "命名空间 ID"
  - "role-001"
  - "爆炸半径隔离"
created: 2026-12-30
updated: 2026-12-30
depends_on:
  - "[[entity/deterministic-world-substrate]]"
---
# 命名空间稳定 ID (Namespace-Stable Agent ID)

### 定义
将居民实体标识与全局名册数组下标或顺序计数器解耦（采用 `role-<ASCII 数字>` 命名空间格式），使任何 `build_day(seed, id, day)` 派生计算仅依赖稳定三元组，从而在新增或删除名册条目时把随机流变化的爆炸半径严格锁定在被修改的那一行。

### 演进背景
- 在 `thousand-town` 源码 `resident.js:291-297` 的反事实设计注释中，旧全局计数器方案在增加 40 个岗位时本会重掷约 760 人的作息；命名空间 ID 亦是 `LLM-authored Plan` 按居民寻址的前置契约。
