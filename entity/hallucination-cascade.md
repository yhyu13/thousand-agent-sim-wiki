---
type: entity
category: problem
status: solid
aliases:
  - "幻觉级联"
  - "提示注入污染"
  - "多输出流不一致"
created: 2026-12-30
updated: 2026-12-30
contrasts_with:
  - "[[entity/patch-validation-gateway]]"
---
# 幻觉级联与提示注入污染 (Hallucination Cascade & Memory Injection)

### 定义
在多代理社会模拟中，单个代理的微小幻觉（如误以为已进食或持有工具）、说话与动作多输出流不一致，或检索记忆中夹带的指令型文本被混入特权 `system prompt`，经社交对话与记忆流写入向整群下游代理扩散放大的系统性风险。

### 已知防线
- 必须坚持世界物理事实以确定性状态为准，检索记忆与用户备注只作为显式标记不可信的 `user` 数据块注入（AI Town PR `#305`），并叠加内容审核与污染记忆隔离。
