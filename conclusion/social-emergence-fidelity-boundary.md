---
type: conclusion
claim: "美样本GSS留出题访谈83%/问卷82%/合并86%；但实时LLM记忆流仍会遗忘或幻觉级联"
status: conditional
confidence: high-inference
scope_boundary: "83%（仅访谈）/ 82%（仅问卷）/ 86%（合并）相对 74%（纯人口学）一致性，仅限 Park 等（2026-06 v3）1,052 名美国全国样本在非实时 GSS 留出题上的个体仿真结果；实时多代理沙盒中遗忘邀请、添油加醋、过度正式及幻觉级联属 LLM 记忆流采样错误（非确定性规则 bug）；且 Project Sid 1000+ 超出 Minecraft 服务器算力导致间歇无响应，其论文分析基于单次 500 代理运行（与分工/税法正面涌现并存）。"
supersedes:
  - "[[conclusion/social-emergence-fidelity-boundary--refuted]]"
evidence_sources:
  - "[[raw/chapters/01-landscape.md#L52-L54]]"
  - "[[raw/chapters/01-landscape.md#L73-L75]]"
  - "[[raw/chapters/08-substrate.md#L18-L22]]"
  - "[[raw/chapters/01-landscape.md#L27-L27]]"
  - "[[raw/sources.md#L17-L17]]"
evidence_hashes:
  - "raw/chapters/01-landscape.md#L52-L54:ebdf4cb2057d5a352f0a9d84ddb1a504aa9bd2145991dd2ffef53a4fa81ad142"
  - "raw/chapters/01-landscape.md#L73-L75:3e3d028c1b0ff8274182037db629b0a8cb06edc749ffa63b6439d876f8909704"
  - "raw/chapters/08-substrate.md#L18-L22:a6b03761152c76c99ef37adea4770e4460a62f1196a28e1edfa30332f74b0c32"
  - "raw/chapters/01-landscape.md#L27-L27:81227895d83389c011a9703d22a7897a45fb3aaea2546fb3c21f47d58b556cf0"
  - "raw/sources.md#L17-L17:80815b79c237946cbcca1d2085c15d98376cee79f784bb2c56c46b27bd620b38"
related_entities:
  - "[[entity/full-llm-cognition]]"
  - "[[entity/hallucination-cascade]]"
  - "[[entity/focal-activation]]"
falsification_condition: "若纯人口学基线在同类 GSS 留出题即可追平访谈 83%/问卷 82%/合并 86% 一致性，或在具备真实多夜开放互动、受控算力与长程记忆检索的 LLM 代理基准中不再出现高于确定性基线的遗忘邀约、检索失真与幻觉级联，则本保真度边界失效。"
strongest_dissent: "仅靠低成本问卷（82%）即可几乎追平 2 小时深度访谈（83%），削弱了“必须高成本访谈才提升逼真度”的直观推论；在 Generative Agents 派对实验中 12 名受邀者仍有 5 人到场，“决定不去”也属自主拒访而非必为失真；此外 Project Sid 的 1000+ 失稳混杂了服务器算力瓶颈。"
debate_ref: "debates/social-emergence-fidelity-boundary.md"
updated: 2026-12-30
---

# 结论：个体模拟保真度与简化社会规则的涌现边界

厚重的个体档案（`2` 小时访谈 grounding）能使静态 GSS 题目预测达到人类两周重测一致性的 `83%`（合并问卷 `86%`），明显优于纯人口学基线的 `74%`；但一旦进入实时多代理沙盒，未激活代理退化为统计噪声，而激活的 LLM 仍存在记忆检索失败、添油加醋、遗忘邀约与幻觉级联风险。

### 三席辩论裁决摘要 (Pro-Forum Tribunal Verdict)
- **裁决状态**: `conditional` (`epistemic_zone: truth_core`, `confidence: high-inference`)
- **适用边界 (scope_boundary`)**: 83%（仅访谈）/ 82%（仅问卷）/ 86%（合并）相对 74%（纯人口学）一致性，仅限 Park 等（2026-06 v3）1,052 名美国全国样本在非实时 GSS 留出题上的个体仿真结果；实时多代理沙盒中遗忘邀请、添油加醋、过度正式及幻觉级联属 LLM 记忆流采样错误（非确定性规则 bug）；且 Project Sid 1000+ 超出 Minecraft 服务器算力导致间歇无响应，其论文分析基于单次 500 代理运行（与分工/税法正面涌现并存）。
- **辩论回执**: [[debates/social-emergence-fidelity-boundary.md]]
- **辅助分拆卡片**: [[conclusion/social-emergence-fidelity-boundary--refuted]] (`refuted`)
- **裁决理由**: IND-01（fatal）成立：原卡将遗忘/失真归咎于“简化社交规则”，与所引 08-substrate.md#L22（规则 bug vs LLM 采样错误）及 #L18（GA LLM 代理派对失败点）直接相悖，且把“访谈 83%”与“合并 86%”混为一谈；依 Law 2 禁止 verified。IND-02 成立（补漏引的问卷单测 82% 与美国全国样本限定）；IND-03 成立（补 Project Sid 1000+ 算力瓶颈及单次 500 代理分析口径）。故主卡重写并收窄为 conditional，另依 Law 4 将原卡错误的“简化规则导致遗忘失真”归因拆入 Auxiliary refuted 账本。
