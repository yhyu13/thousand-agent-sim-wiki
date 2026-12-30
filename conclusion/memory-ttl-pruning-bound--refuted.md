---
type: conclusion
claim: "开启ttl=7记忆剪枝跨人口规模必然单调降低LLM推理成本"
status: refuted
confidence: fact
scope_boundary: "固定事件配额、top-k 检索限额下 demos/overnight_town.py 的 30 夜 Mock 实测（对比 200 人与 1000 人跑）。"
lineage_parent: "conclusion/memory-ttl-pruning-bound"
superseded_by: "[[conclusion/memory-ttl-pruning-bound]]"
evidence_sources:
  - "[[raw/chapters/04-roi.md#L131-L131]]"
  - "[[raw/benchmarks/ttl_1000x30_report.json#L32-L41]]"
  - "[[raw/benchmarks/growth_1000x30_report.json#L32-L41]]"
evidence_hashes:
  - "raw/chapters/04-roi.md#L131-L131:888525c8d319019d3eb792e9d5d8ce58370d105a30173c14dee931c8e482a22f"
  - "raw/benchmarks/ttl_1000x30_report.json#L32-L41:59df66703a3a70fc01c9438727fd2a88809fa14081bd4a782f15c25fb7384337"
  - "raw/benchmarks/growth_1000x30_report.json#L32-L41:771669238fdc0ffb9d9ef07a3ed59bd2be14dfd230b6fc910a12cbd5c113f7bb"
related_entities:
  - "[[entity/memory-ttl-pruning]]"
  - "[[entity/checkpoint-deterministic-replay]]"
falsification_condition: "若跨 200 人与 1000 人乃至其他种子配置下，开启 --memory-ttl 7 相比无 TTL 对照在所有运行中均呈现单调且超过检索噪声的成本下降，则本证伪被推翻。"
strongest_dissent: "在 1000×30 单跑中，输入 token 确实微降（T1 -126、T2 -2202），使成本略降 $0.004417（约 0.15%），易被误读为稳定单调降本效应。"
counterexample: "200人×30夜开启 --memory-ttl 7 实测成本为 $2.9013，略高于不过期对照跑的 $2.8979（raw/chapters/04-roi.md#L131 明确标注为「检索候选变化引起的微小差异」）；且 1000×30 输出 token 完全不变（194264/254119），证实 ttl=7 并不单调降低推理成本。"
debate_ref: "debates/memory-ttl-pruning-bound--refuted.md"
updated: 2026-12-30
---

# [AUXILIARY · DO NOT ASSERT AS FACT] 开启ttl=7记忆剪枝跨人口规模必然单调降低LLM推理成本

> **Epistemic Zone**: `auxiliary` (`status: refuted`, `do_not_assert: true`)
> **Lineage Parent**: [[conclusion/memory-ttl-pruning-bound]]
> **Debate Receipt**: [[debates/memory-ttl-pruning-bound--refuted.md]]

### 适用边界 (Scope Boundary)
固定事件配额、top-k 检索限额下 demos/overnight_town.py 的 30 夜 Mock 实测（对比 200 人与 1000 人跑）。

### 可复现反例 (Reproducible Counterexample)
200人×30夜开启 --memory-ttl 7 实测成本为 $2.9013，略高于不过期对照跑的 $2.8979（raw/chapters/04-roi.md#L131 明确标注为「检索候选变化引起的微小差异」）；且 1000×30 输出 token 完全不变（194264/254119），证实 ttl=7 并不单调降低推理成本。

### 裁决溯源 (Tribunal Split Rationale)
无 fatal 指控，但三项 scope_leak 均成立：IND-01 揭示 04-roi.md#L131 中 200×30 ttl=7 成本反微升（$2.9013 vs $2.8979），证明 1000×30 的 -$0.004417 降幅属检索候选微扰而非单调省钱，且 ttl=30 在 30 夜剪枝 0 条；IND-02 指出 03-stability.md#L61/#L63 说明约束 prompt 成本的前提是已存在 top-k 检索限额，不能无条件外推为“剪枝永不省推理成本”；IND-03 补齐对照跑 growth_1000x30_report.json#L29。故主卡裁定 conditional（并因检查点体积来自二级汇总标 high-inference），另依 Law 4 将“TTL=7 必然单调降本”拆入 Auxiliary refuted 账本。
