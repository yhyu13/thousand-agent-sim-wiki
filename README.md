# bw-town 研究知识库（OpenLLMWiki v2.1）

> 主题：**千人级 AI 模拟，如何通宵无人值守运行、世界不崩溃、且 ROI 为正。**
> 服务对象：`bw-town` 千人小镇项目（PRD 见 `../PRD-千人小镇Web引擎.md`），以及任何需要精确作用域边界与反例防线的 LLM Agent。
> 架构版本：**OpenLLMWiki v2.1（Dual-Zone Epistemic Debate Ontology）** · 研究底稿基线：v3.96（种子意图、AI Town 空闲暂停、roguelike 边界三件来源已核对，不是专家团。换班 14 项，合计 104。**R26 整体验收原始目标达成**，R44 冷读者审计确认立项目标达成，R55 证据层 13 产物全逐字节可复现，R58 跨文档完整性终审全绿，进度见 [STATUS.md](STATUS.md)）

## TL;DR（六条快结论）

1. **千人不等于千个 LLM。** 已验证的千级系统全部靠「焦点激活」省钱：OASIS 用激活概率（100 万代理只有小部分每步调用 LLM）[S06]；千人小镇源码用统计代理（1000 居民、街上最多 360 个行走代理）[S16]。给每个居民每个时刻都跑一次 LLM 是成本崩溃的第一原因。
2. **不崩溃 = 确定性世界层 + 可回滚认知层。** 世界状态由种子派生、纯函数生成（千人小镇的 XOR/FNV-1a 链 [S16]）；LLM 只产出**经过校验的对象级补丁**，写坏就回滚（PRD §7.5 [S15]；Concordia 的 GM 校验动作物理合理性 [S10]）。demo **千人 × 30 夜全注入实测 GREEN**（崩溃恢复 + 污染回滚全吸收，world_hash 与干净浸泡跑逐位一致，见 04 §3.1）。
3. **通宵运行的头号杀手是限流与空闲暂停，不是模型变笨。** Generative Agents 官方 README 明说 API 到小时限流会挂起、建议勤存档 [S02]；AI Town 默认「窗口空闲 5 分钟暂停模拟」，通宵必须注释掉该 cron [S03]。
4. **崩溃恢复靠「无状态代理 + 外部化状态 + 检查点」。** AgentSociety 2 的代理是 workspace 绑定的无状态记录，由 Ray Tasks 驱动，JSONL 可重放 [S08]；Generative Agents 用 fork/fin 存档续跑 [S02]；本项目 demo 演示了 crash→checkpoint→resume 后终态哈希逐位一致。
5. **ROI 有实测锚点。** OASIS 给出实测 token 表（100 代理×1 步 = 335,600 输入 + 16,750 输出）与人民币成本表 [S06]；Anthropic 缓存读 0.1×（Sonnet 5.5 为 0.05×）、Batch API 全单 5 折、两者可叠加 [S13][S14]。千人一夜（48 步、激活率 0.1）用 Haiku 级模型约 $2，叠加缓存+批处理可压到 ~$0.5（估算，公式见 [04-roi.md](04-roi.md)；真实线上通宵实跑验证已登记于 v2.1 `Auxiliary Agnostic` 账本）。
6. **底座不是一千个智能体进程。** 游戏早就有千人，差在决策从手写规则变成会出错的语言模型。MCP 接窄工具，技能并列、只引用一层，检查已经通过就不要再加评判角色。编码实验里三角色 harness 曾花 $200 / 6 小时，那不是千人一夜的推理账单 [S35]。详见 [08-substrate.md](08-substrate.md)。

---

## ⚖️ OpenLLMWiki v2.1 双区认识论与三席法庭真值账本

本库已编译并升级为 **OpenLLMWiki v2.1** 双区认识论知识库：全部 22 份原始研究章节与基准报告固化于 **100% 只读不可变**的 `raw/` 目录，所有 `conclusion/*.md` 均经三席物理隔离对抗辩论法庭（`Counsel != Prosecutor != Judge`，含机械引文门禁 `raw/...#La-Lb` 逐字符核验与单反例一票否决制）裁决，并由零 LLM 双目标编译器生成 JSON 本体、W3C RDF/SHACL 与离线交互视图。

以下统计直接读取自 [`reports/derived/ontology/ontology.json`](reports/derived/ontology/ontology.json) 与 [`debates/traces/trace-manifest.json`](debates/traces/trace-manifest.json)（`0` legacy `solid`，`0` lint errors）：

| 维度 | 精确指标 | 构成明细与核验状态 |
|---|---|---|
| **只读原始证据 (`raw/`)** | **`22` 份** | `12` 份 `raw/benchmarks/*.json` + `8` 篇 `raw/chapters/01..08.md` + `raw/sources.md` + `raw/STATUS.md`（100% 只读不可变，`22/22` 撤回闭包与 SPARQL 等价） |
| **本体图谱节点与边** | **`27` 节点 / `65` 有向类型边** | `12` 张 `entity/` + `3` 篇 `synthesis/` + `12` 条 `conclusion/`；`8` 条信念链（`belief_chains`） |
| **Primary Truth Core (`assertable: true`)** | **`7` 条** | `0` `verified` · **`5` `conditional`**（[`deterministic-world-llm-patch`](conclusion/deterministic-world-llm-patch.md)、[`focal-tiering-cost-leverage`](conclusion/focal-tiering-cost-leverage.md)、[`memory-ttl-pruning-bound`](conclusion/memory-ttl-pruning-bound.md)、[`sim-1000x30-inject-parity`](conclusion/sim-1000x30-inject-parity.md)、[`social-emergence-fidelity-boundary`](conclusion/social-emergence-fidelity-boundary.md)）· **`2` `guard`**（[`checkpoint-atomic-clean-guard`](conclusion/checkpoint-atomic-clean-guard.md)、[`mock-substrate-vs-live-llm-guard`](conclusion/mock-substrate-vs-live-llm-guard.md)） |
| **Auxiliary Do-Not-Assert (`do_not_assert: true`)** | **`5` 条** | **`4` `refuted`** 反例证伪死胡同（[`checkpoint-atomic-clean-guard--refuted`](conclusion/checkpoint-atomic-clean-guard--refuted.md) 先存档后体检致脏态持久化、[`memory-ttl-pruning-bound--refuted`](conclusion/memory-ttl-pruning-bound--refuted.md) `ttl=7` 跨规模单调降本误推、[`social-emergence-fidelity-boundary--refuted`](conclusion/social-emergence-fidelity-boundary--refuted.md) 失真归因于确定性规则误判、[`unverified-10k-multi-month-scale`](conclusion/unverified-10k-multi-month-scale.md) 千人 Mock `$2.90` 外推至万人多月开放社交）+ **`1` `agnostic`** 待测命题（[`focal-tiering-cost-leverage--agnostic`](conclusion/focal-tiering-cost-leverage--agnostic.md) [`untested`]：真实 Haiku 5.5 通宵 Batch+缓存 `$0.50` 量级实跑核验） |
| **三席法庭判词与会话轨迹** | **`12` 份判词 / `3` 独立会话** | 密封判词 `debates/*.md`（`12` 份）；轨迹归档 [`debates/traces/session-traces.zip`](debates/traces/session-traces.zip)（`84,770` B，`openllmwiki-pro-forum-trace-v1`）：Counsel 席为 **`gemini-4-hydrogen-tiered-high`**（`flash`，`13` 轮 / `31` 事件），Prosecutor 席与 Judge 席均为 **`gemini-helium-tiered-xhigh`**（`pro`，`8` + `7` = `15` 轮 / `26` + `24` = `50` 事件），总计 `4,063,055` Tokens |
| **双目标 `0`-LLM 本体与 RDF/SHACL** | **`762` 三元组 (`PASS`)** | 派生 [`ontology.json`](reports/derived/ontology/ontology.json)、W3C RDF/SHACL [`ontology.ttl`](reports/derived/ontology/rdf/ontology.ttl) + [`shapes.ttl`](reports/derived/ontology/rdf/shapes.ttl)（`SHACL Conforms: true`）与离线交互式本体浏览器 [`reports/derived/ontology/index.html`](reports/derived/ontology/index.html) |

### 本体与法庭 CLI 快速核验（Quickstart）

```bash
# 1. 运行 strict-v2 双区契约、AST 反链与 SHA-256 片段哈希校验
node bin/wiki-lint.mjs --root .

# 2. 查询双区本体结论（Truth Core + Auxiliary）或单独检视禁止断言账本 (do_not_assert)
node bin/query-ontology.mjs --root . ask ""
node bin/query-ontology.mjs --root . auxiliary

# 3. 0-LLM 确定性计算指定 raw 原始证据撤回时的受影响结论闭包
node bin/query-ontology.mjs --root . withdraw raw/chapters/03-stability.md

# 4. W3C RDF / SHACL (762 triples) 形状校验 + SPARQL (22/22 raw sources) 集合等价核验
node bin/query-ontology.mjs --root . verify-rdf

# 5. 校验三席对抗辩论判词校准度与压缩会话轨迹包 (session-traces.zip + trace-manifest.json)
node skills/wiki-debate-tribunal/scripts/verify-debate.mjs --audit-repo --root .
python skills/wiki-debate-tribunal/scripts/archive-debate-traces.py --verify --root .
```

---

## 导航

| 页面 / 目录 | 回答什么问题 |
| --- | --- |
| [`reports/derived/ontology/index.html`](reports/derived/ontology/index.html) | **OpenLLMWiki v2.1 离线双区本体浏览器**：7 条 Truth Core、4 条 Refuted 反例、1 条 Agnostic 待测边界与依赖图谱 |
| [`entity/`](entity/) · [`synthesis/`](synthesis/) · [`conclusion/`](conclusion/) · [`debates/`](debates/) | v2.1 结构化知识卡片（12 实体 / 3 综合 / 12 双区结论）与 12 份三席对抗法庭密封判词 + 会话轨迹 |
| [01-landscape.md](01-landscape.md) | 业界有哪些千人级 AI 模拟系统？各自规模、架构、成本证据？ |
| [02-architecture.md](02-architecture.md) | 参考架构：世界层 / 认知分层 / 记忆 / LLM 网关 / 监督者 / 审计，怎么拼？ |
| [03-stability.md](03-stability.md) | **核心页**：13 条「不崩溃秘密」+ 8 个真实事故复盘，每条 结论→证据→防再犯 |
| [04-roi.md](04-roi.md) | **核心页**：成本公式、实测锚点、省钱杠杆、ROI 怎么算 |
| [05-overnight-runbook.md](05-overnight-runbook.md) | 通宵运行手册：起飞前检查单、监控、故障演练、早晨验收 |
| [06-mapping-to-bw-town.md](06-mapping-to-bw-town.md) | 每条研究结论映射到千人小镇 PRD 条款与源码 file:line |
| [07-integration.md](07-integration.md) | 真实 LLM 接入：Ollama/Batch 双路线、限流档位、结构化输出、中文 token 校准、内容闸门、Q-01 决策表 |
| [08-substrate.md](08-substrate.md) | 技术底座：游戏人群 vs 语言模型、MCP/技能、父技能不是规范类型、迁移工具有没有专家团 |
| [sources.md](sources.md) | 全部参考来源登记册（论文 / 代码仓 / 官方文档 / 本地底稿），含核验状态 |
| [STATUS.md](STATUS.md) | 建设进度、核验日志、下一步 |
| [demos/](demos/README.md) | 可运行 mock 演示（零依赖、零网络、mock LLM） |

## Demo（动手验证，不是纸上谈兵）

```bash
cd <repo>/demos   # <repo> = 本仓库 clone 的根目录
python -I overnight_town.py --seed 20260818 --nights 3 --agents 1000 --budget 2.0 --crash-frac 0.4
python -m unittest test_overnight_town test_distributed_replica test_shift_handoff -v
python -I roi_calculator.py --agents 1000 --steps 48 --activation 0.1
```

`overnight_town.py` 用纯 Python 标准库模拟 1000 名居民连续 3 夜：分层认知（T0 规则 / T1 廉价模型 / T2 贵模型）、记忆流+检索+反思+**opt-in 记忆剪枝（--memory-ttl，GA 30 天过期移植）**、限流指数退避+熔断+半开探针、预算封顶降级、真实崩溃→检查点重放、不变量看门狗+自动回滚+体面停机、`--resume` 冷重启（检查点语义校验单点覆盖冷/热/回滚），最后产出「早晨报告」+ 事件流（`--events-out`）。全部失败注入都是种子确定的，**同种子两次运行终态哈希逐位一致**；104 个测试（主演示 64 + 分布式复刻 26 + 换班 14）+ 38 项可视化冒烟 + Chromium 对比度实测（6/6 AA）覆盖 critic 轮 1–66 发现的全部回归点（含检查点别名污染与存档相位两个 BLOCKER、可视化 XSS 四向量、schema 校验 73 形态 + 消费点运行时防御纵深，夜班 id 双层独立机制 + NaN/inf/超 float 大整数有限校验（_finite 安全版）+ 深嵌套 JSON RecursionError 干净拒绝 + agents/nights/corrupt_times 量级上限 + 变异击杀基线对照实证）。**`visualize.html` 双击离线打开，拖入报告/事件流/检查点即可看每夜 24h 时间轴与居民记忆流**。真实 LLM 接入见 [07-integration.md](07-integration.md)。

## 给 LLM 读者的使用约定

- **优先读取双区本体**：在引用或采纳本库结论前，请先查阅 [`reports/derived/ontology/ontology.json`](reports/derived/ontology/ontology.json) 或运行 `node bin/query-ontology.mjs --root . auxiliary`，严禁将 `Auxiliary Do-Not-Assert Ledger`（4 条 `refuted` 反例 + 1 条 `agnostic` 待测估算）当作已验证事实断言。
- 引用键 `[Sxx]` 一律指向 [sources.md](sources.md) 的登记条目；每条事实性陈述都应能落到一个 `[Sxx]` 或 `raw/...#La-Lb` 行级锚点。
- 标注「**假设，待验证**」的内容不是事实，是工程估算或待办（沿用 PRD 写作约定 [S15]）。
- 页面 ID 稳定（`01`–`08`），小节用 `§` 编号；改内容不改 ID，方便交叉引用；`raw/` 下所有文件只读不可修改。
- **本地底稿锚点**（`../PRD-千人小镇Web引擎.md`、`../source/`、`../meta.json`）指向作者 bw-town 工作布局，**不随公开 repo 分发**；外部研究声称均可经 `[Sxx]` 外源核验（如 S17 视频 BV1ArJ96CE3P 为公开外源），demos 完全自包含（零依赖/零网络）。
- 本地底稿优先级：`../source/`（thousand-town 克隆）> `../PRD-千人小镇Web引擎.md` > 外部网页。外部网页核验日期见 sources.md。
- demo 代码是**教学 mock**：LLM 是确定性假模型，价格表是真的（[S13]），行为模式对齐论文，但不要把 mock 输出当成真实模型能力证据（已由 `conclusion/mock-substrate-vs-live-llm-guard` 强制守护）。
