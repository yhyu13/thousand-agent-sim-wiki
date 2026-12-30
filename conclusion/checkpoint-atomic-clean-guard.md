---
type: conclusion
claim: "检查点应先过看门狗体检并含RNG与所需访问时钟，回滚后立即落盘防已知脏态"
status: guard
confidence: high-inference
scope_boundary: "适用于采用周期性检查点与自动回滚的多夜模拟引擎（含 demos/overnight_town.py 及 GA fork/resume 流程）。其中“干净”仅指通过已配置的不变量检查（demo 对计划/记忆重要性每 tick 仅抽样 40 人，非抽样违例最长可潜伏一夜）；记忆访问时钟（last_accessed）仅对采用访问时间衰减检索的引擎必存（GA PR #211 仍为 open 未合并；overnight_town.py 本身不更新 last_accessed）。"
supersedes:
  - "[[conclusion/checkpoint-atomic-clean-guard--refuted]]"
evidence_sources:
  - "[[raw/chapters/03-stability.md#L29-L33]]"
  - "[[raw/chapters/03-stability.md#L51-L51]]"
  - "[[raw/chapters/02-architecture.md#L100-L115]]"
  - "[[raw/chapters/02-architecture.md#L144-L144]]"
  - "[[raw/sources.md#L62-L62]]"
  - "[[raw/STATUS.md#L22-L22]]"
  - "[[raw/STATUS.md#L230-L230]]"
evidence_hashes:
  - "raw/chapters/03-stability.md#L29-L33:3103e8d515668a97c1b1e5565746bde1ad34a211d686f359e94596ec846364f9"
  - "raw/chapters/03-stability.md#L51-L51:c27d20590ec312afe4094a6ebdcaec37cb22b836d6fb972cb5a6977877e330de"
  - "raw/chapters/02-architecture.md#L100-L115:87feca11203962dfbf4b81834fc7e3017abe4cfbb3615cef595d2ce828760c91"
  - "raw/chapters/02-architecture.md#L144-L144:f68be45b5ac38c697ab753fe1fbafd78bd7a2049b926697df3ef2f7287e01c24"
  - "raw/sources.md#L62-L62:ce7b07efbd9e8e9b7be90d9f48962c4109af944ffacf6ad5d6c459834a79cabe"
  - "raw/STATUS.md#L22-L22:292919bc169049098f0cd18dd1e9a709ef0278c7f50c4fe867aa91489a6663c1"
  - "raw/STATUS.md#L230-L230:ab87a914eac7daed2b94866c58967e43dc23db4c96d2f6468446e09e2dfebb4c"
related_entities:
  - "[[entity/checkpoint-deterministic-replay]]"
  - "[[entity/invariant-watchdog-rollback]]"
falsification_condition: "若在具备周期检查点与自动回滚的引擎中取消先体检后存档或回滚后立即存档，在注入 X≡5 mod 6 相位污染与回滚后崩溃窗口下仍不发生脏状态持久化或干预审计丢失，则本守卫过宽。"
strongest_dissent: "每 tick 先体检与回滚后立即落盘会增加序列化 I/O 频次（且在 Windows 上曾触发 WinError 5 瞬时锁需退避重试）；此外 demo 的 load() 仅校验已知消费字段而不声称穷尽任意磁盘篡改，抽样检查也无法拦截未抽样居民的潜伏违例。"
debate_ref: "debates/checkpoint-atomic-clean-guard.md"
updated: 2026-12-30
---

# 结论：检查点存档相位与状态完整性规范

工程史上反复出现的两类恢复事故（先存档后检查导致脏状态写入快照、以及如 Generative Agents PR #211 未持久化 `last_accessed` 导致续跑检索时钟重置）证明：检查点必须包含多路 RNG 状态、记忆访问时钟、审计流长度与干预计数，且严格执行「先体检后存档」与「回滚后立即落盘」。

### 三席辩论裁决摘要 (Pro-Forum Tribunal Verdict)
- **裁决状态**: `guard` (`epistemic_zone: truth_core`, `confidence: high-inference`)
- **适用边界 (scope_boundary`)**: 适用于采用周期性检查点与自动回滚的多夜模拟引擎（含 demos/overnight_town.py 及 GA fork/resume 流程）。其中“干净”仅指通过已配置的不变量检查（demo 对计划/记忆重要性每 tick 仅抽样 40 人，非抽样违例最长可潜伏一夜）；记忆访问时钟（last_accessed）仅对采用访问时间衰减检索的引擎必存（GA PR #211 仍为 open 未合并；overnight_town.py 本身不更新 last_accessed）。
- **辩论回执**: [[debates/checkpoint-atomic-clean-guard.md]]
- **辅助分拆卡片**: [[conclusion/checkpoint-atomic-clean-guard--refuted]] (`refuted`)
- **裁决理由**: 依 Law 1 与 Law 2，IND-01（fatal）成立：原卡 evidence_sources[0] 误引 raw/chapters/03-stability.md#L35-L37（实为军规 6 限流三件套，而非军规 5 检查点 #L29-L33），Counsel 未显式举证反驳该错链，故予以剔除并换锚至 #L29-L33，且绝不允许 verified。IND-02 成立（补入 #L51 抽样 40 人盲区）；IND-03 成立（补入 02-architecture.md#L144 证明 demo 自身不更新 last_accessed，且注明 PR #211 尚为 open）；IND-04 成立，依 Law 4 将被实测证伪的“先存档后体检”反模式拆入 Auxiliary refuted 账本，主卡以工程守卫 guard 留在 Truth Core。
