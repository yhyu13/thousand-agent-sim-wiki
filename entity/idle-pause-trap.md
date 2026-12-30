---
type: entity
category: problem
status: solid
aliases:
  - "空闲暂停陷阱"
  - "stop inactive worlds"
  - "IDLE_WORLD_TIMEOUT"
created: 2026-12-30
updated: 2026-12-30
---
# 空闲暂停静默杀手 (Idle-Pause Silent Killer)

### 定义
模拟框架内置的「无人观看浏览器窗口即自动暂停世界」节能机制（如 AI Town 默认 `IDLE_WORLD_TIMEOUT = 5 * 60 * 1000` ms 配合 `stop inactive worlds` 定时任务检查 `lastViewed`），导致通宵无人值守运行在开跑数分钟后即静默停止而进程看似未报错。

### 防御口径
- 通宵运行前必须清理或注释此类空闲暂停 cron，且早晨验收必须核对模拟时钟前进量（`ticks_completed == ticks_planned`）与事件产出（`conversations + reflections > 0`），不能仅凭进程存活判断未崩溃。
