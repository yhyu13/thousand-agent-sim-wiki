---
type: conclusion
claim: "将千人固定配额mock的$2.90外推至万人多月开放社交仍维持约$3月开销"
status: refuted
confidence: fact
scope_boundary: "针对将 demos/overnight_town.py（200 人/1000 人 × 30 夜固定全局事件配额 MockLLM 跑）直接外推至 10,000+ 代理、多月、按人口成比例激活的开放式真实 LLM 社交模拟成本推论；且需同时声明 $2.8983 本身受三重乐观偏差制约，并非千人真实 LLM 月级锚点（即便人为死锁 124 事件/夜上限，1 万人基础检查点仍线性扩至 ~11.9 MB 且 10k 羊群动力学已改变）。"
evidence_sources:
  - "[[raw/chapters/04-roi.md#L20-L20]]"
  - "[[raw/chapters/04-roi.md#L26-L27]]"
  - "[[raw/chapters/04-roi.md#L125-L127]]"
  - "[[raw/chapters/04-roi.md#L129-L129]]"
  - "[[raw/chapters/01-landscape.md#L62-L62]]"
  - "[[raw/chapters/03-stability.md#L61-L62]]"
evidence_hashes:
  - "raw/chapters/04-roi.md#L20-L20:9792b4a19da30f3d3c6300164ed776653cac93aa13bd5eeee8c989c131521099"
  - "raw/chapters/04-roi.md#L26-L27:c264088b837daacdeb2f9d04c2906c2a010a7bb15b0c7f94e9e7b1d5c38e9028"
  - "raw/chapters/04-roi.md#L125-L127:cf426ae919280ea4310a3c64856fc656d47b3310f6dfcae5fefbee8342ae5171"
  - "raw/chapters/04-roi.md#L129-L129:85bb89e764141a03ff2f64cb2bca3995ec13627d0655272a291e2865c25a5c69"
  - "raw/chapters/01-landscape.md#L62-L62:9b8751b29803a45dfd7f326e9d81fb654896dd1227dbb2c009bb23376e9d8e55"
  - "raw/chapters/03-stability.md#L61-L62:b4e2f26234604a527a91e810257795b4a883dc9a778fdd43a0a95236a6d5354d"
related_entities:
  - "[[entity/focal-activation]]"
  - "[[entity/memory-ttl-pruning]]"
  - "[[entity/mock-optimism-bias]]"
falsification_condition: "若真实 LLM 驱动、10,000+ 代理、按固定激活比例而非全局硬上限运行多月的开放社交模拟，实测月度 LLM 成本仍稳定在约 $3 量级，则本反驳结论被推翻。"
strongest_dissent: "若模拟引擎人为保留全局极窄硬配额（如无论人口多少都死锁每夜 124 个事件槽）并在 Mock 计价下运行，其 LLM 调用次数确可保持与人口无关；但该人工硬上限已脱离“开放社交模拟”口径且无法消除线性基础存储增长与真实 API 偏差。"
counterexample: "raw/chapters/04-roi.md#L129 明令禁止脱离固定事件配额套用「成本与人口无关」（须按激活率公式重算）；OASIS 官方公式与成本表（#L20、#L26-L27，2024-12 价、0.1 激活）显示万人规模单步即达 qwen-plus ¥2.6848 / qwen-max ¥77.17，远非约 $3/月；且 10,000 代理仅 ~1.19 KB/人基础检查点即约 11.9 MB（#L129），另 $2.8983 本身系三重乐观偏差下的未校准 Mock 成本（#L125-L127），不能作千人或万人真实 LLM 月开销锚点。"
debate_ref: "debates/unverified-10k-multi-month-scale.md"
updated: 2026-12-30
---

# 结论（待审外推）：固定配额成本不变性向万人多月规模的直接外推

在 `overnight_town.py` 的固定配额实测中，`1000` 人 `30` 夜成本 (`$2.8983`) 与 `200` 人跑 (`$2.8979`) 几乎相同；若按此直接预测 `10,000` 人以上或多月开放模拟仍可维持 `$3` 量级月成本，则忽略了事件配额随人口比例放大、存储单调积累以及大规模下才显现的群体动力学开销。

### 三席辩论裁决摘要 (Pro-Forum Tribunal Verdict)
- **裁决状态**: `refuted` (`epistemic_zone: auxiliary`, `confidence: fact`)
- **适用边界 (scope_boundary`)**: 针对将 demos/overnight_town.py（200 人/1000 人 × 30 夜固定全局事件配额 MockLLM 跑）直接外推至 10,000+ 代理、多月、按人口成比例激活的开放式真实 LLM 社交模拟成本推论；且需同时声明 $2.8983 本身受三重乐观偏差制约，并非千人真实 LLM 月级锚点（即便人为死锁 124 事件/夜上限，1 万人基础检查点仍线性扩至 ~11.9 MB 且 10k 羊群动力学已改变）。
- **辩论回执**: [[debates/unverified-10k-multi-month-scale.md]]
- **证伪反例**: raw/chapters/04-roi.md#L129 明令禁止脱离固定事件配额套用「成本与人口无关」（须按激活率公式重算）；OASIS 官方公式与成本表（#L20、#L26-L27，2024-12 价、0.1 激活）显示万人规模单步即达 qwen-plus ¥2.6848 / qwen-max ¥77.17，远非约 $3/月；且 10,000 代理仅 ~1.19 KB/人基础检查点即约 11.9 MB（#L129），另 $2.8983 本身系三重乐观偏差下的未校准 Mock 成本（#L125-L127），不能作千人或万人真实 LLM 月开销锚点。
- **裁决理由**: 采纳 Counsel 与 Prosecutor 一致立场：IND-01（fatal，V4_FORECAST_AS_FACT）成立，原卡以 high-inference 断言未执行的万人多月约 $3 月开销外推，直接违背 primary source 04-roi.md#L129 明文禁令；IND-02 补齐 04-roi.md#L26-L27 万人单步定量反例（注明 2024-12 历史价口径）及 ~11.9 MB 基础检查点开销；IND-03 补齐 $2.8983 本身为 Mock 三重乐观偏差产物（#L125-L127）。原引 03-stability.md#L61-L62 仅论证存储侧单调增长而非 prompt 成本，已于 rationale 厘清。裁定 refuted，严禁进入 Truth Core。
