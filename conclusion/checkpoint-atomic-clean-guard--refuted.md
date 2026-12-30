---
type: conclusion
claim: "周期性检查点引擎可先存档再执行看门狗体检而不致脏状态持久化"
status: refuted
confidence: fact
scope_boundary: "具备周期性检查点与违例自动回滚机制的多夜模拟引擎（demos/overnight_town.py v2 相位回归实测）。"
lineage_parent: "conclusion/checkpoint-atomic-clean-guard"
superseded_by: "[[conclusion/checkpoint-atomic-clean-guard]]"
evidence_sources:
  - "[[raw/STATUS.md#L22-L22]]"
  - "[[raw/STATUS.md#L230-L230]]"
  - "[[raw/chapters/03-stability.md#L33-L33]]"
evidence_hashes:
  - "raw/STATUS.md#L22-L22:292919bc169049098f0cd18dd1e9a709ef0278c7f50c4fe867aa91489a6663c1"
  - "raw/STATUS.md#L230-L230:ab87a914eac7daed2b94866c58967e43dc23db4c96d2f6468446e09e2dfebb4c"
  - "raw/chapters/03-stability.md#L33-L33:429923247f7cb58c59204c208aa3baed7f034ac166b7493999e712411fa68cb4"
related_entities:
  - "[[entity/checkpoint-deterministic-replay]]"
  - "[[entity/invariant-watchdog-rollback]]"
falsification_condition: "若在 --corrupt-frac 0.2066（污染相位 X≡5 mod 6）下保持先存档后检查，周期检查点仍绝不含污染状态且后续回滚恢复无需人工干预即可维持 GREEN，则本证伪失效。"
strongest_dissent: "在非存档边界相位（5/6 概率）上，先存档后检查不会在当拍污染周期快照，容易在未做相位覆盖测试时造成“似乎安全”的假象。"
counterexample: "raw/STATUS.md#L22 与 #L230 记录：demo v2 因存档先于检查，在 --corrupt-frac 0.2066（相位 X≡5 mod 6，1/6 污染相位）复现案例下将脏状态存进检查点并触发 RED 失败；改为先体检后存档后 v3 转 GREEN（288/288、人口 200/200、回滚 1）。"
debate_ref: "debates/checkpoint-atomic-clean-guard--refuted.md"
updated: 2026-12-30
---

# [AUXILIARY · DO NOT ASSERT AS FACT] 周期性检查点引擎可先存档再执行看门狗体检而不致脏状态持久化

> **Epistemic Zone**: `auxiliary` (`status: refuted`, `do_not_assert: true`)
> **Lineage Parent**: [[conclusion/checkpoint-atomic-clean-guard]]
> **Debate Receipt**: [[debates/checkpoint-atomic-clean-guard--refuted.md]]

### 适用边界 (Scope Boundary)
具备周期性检查点与违例自动回滚机制的多夜模拟引擎（demos/overnight_town.py v2 相位回归实测）。

### 可复现反例 (Reproducible Counterexample)
raw/STATUS.md#L22 与 #L230 记录：demo v2 因存档先于检查，在 --corrupt-frac 0.2066（相位 X≡5 mod 6，1/6 污染相位）复现案例下将脏状态存进检查点并触发 RED 失败；改为先体检后存档后 v3 转 GREEN（288/288、人口 200/200、回滚 1）。

### 裁决溯源 (Tribunal Split Rationale)
依 Law 1 与 Law 2，IND-01（fatal）成立：原卡 evidence_sources[0] 误引 raw/chapters/03-stability.md#L35-L37（实为军规 6 限流三件套，而非军规 5 检查点 #L29-L33），Counsel 未显式举证反驳该错链，故予以剔除并换锚至 #L29-L33，且绝不允许 verified。IND-02 成立（补入 #L51 抽样 40 人盲区）；IND-03 成立（补入 02-architecture.md#L144 证明 demo 自身不更新 last_accessed，且注明 PR #211 尚为 open）；IND-04 成立，依 Law 4 将被实测证伪的“先存档后体检”反模式拆入 Auxiliary refuted 账本，主卡以工程守卫 guard 留在 Truth Core。
