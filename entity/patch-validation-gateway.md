---
type: entity
category: pattern
status: solid
aliases:
  - "输出即补丁"
  - "对象级补丁校验"
  - "Game Master 中间层"
created: 2026-12-30
updated: 2026-12-30
depends_on:
  - "[[entity/deterministic-world-substrate]]"
---
# 补丁校验网关 (Patch Validation Gateway)

### 定义
将 LLM 视为不可信的意图生成器而非世界状态写入者：模型输出必须以结构化对象级补丁（如 `tomorrow_focus`）形式经过 JSON schema、目标 ID 白名单、值域枚举及物理合理性校验后才能落库；校验失败则拒绝写入、记入只追加审计流并降级为确定性规则兜底。

### 工程依据
- 对应 `bw-town` PRD §7.5 拒绝写入规范、Concordia 的 Game Master 动作校验中间层，以及即使启用约束解码（`output_config.format`）仍需防范 `refusal`、截断和枚举大小写漂移的实践经验。
