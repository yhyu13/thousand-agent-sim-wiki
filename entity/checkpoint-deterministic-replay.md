---
type: entity
category: pattern
status: solid
aliases:
  - "检查点重放"
  - "CheckpointStore"
  - "冷重启 --resume"
created: 2026-12-30
updated: 2026-12-30
depends_on:
  - "[[entity/deterministic-world-substrate]]"
---
# 检查点与确定性重放 (Checkpoint & Deterministic Replay)

### 定义
按固定模拟时间间隔（如每 6 tick 即 1 模拟小时）在看门狗体检通过后持久化全量快照（包含世界状态、多路 RNG 状态、记忆访问时钟、审计长度与干预元信息），并在加载时通过单点语义校验与深拷贝隔离实现进程崩溃重放与 `--resume` 冷重启的终态一致。

### 关键纪律
- **先体检后存档**：杜绝脏状态被写入检查点污染恢复链。
- **回滚后立即存档**：确保干预审计记录即时落盘，不因随后崩溃而丢失。
