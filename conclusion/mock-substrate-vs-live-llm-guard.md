---
type: conclusion
claim: "禁止将零网络mock的$0.2050成本与约2秒耗时直接充当真实多LLM线上成本与延迟证明"
status: guard
confidence: fact
scope_boundary: "适用于所有将 demos/overnight_town.py MockLLM 的成本、耗时与吞吐基准结果外推至真实云 API 或本地 Ollama 生产部署前的验证门禁；不限制 MockLLM 在网关状态机、预算截断、退避熔断与确定性检查点哈希不变量回归测试中的正当用途。"
evidence_sources:
  - "[[raw/chapters/04-roi.md#L118-L127]]"
  - "[[raw/chapters/07-integration.md#L110-L113]]"
  - "[[raw/STATUS.md#L13-L13]]"
evidence_hashes:
  - "raw/chapters/04-roi.md#L118-L127:49e62e6267d74bab487faf081e32347482ae22d4a1e043e5825faad0566b76b3"
  - "raw/chapters/07-integration.md#L110-L113:f3b48976b9af789d0cc426aa82ce214fa63a1fc5ac152cd5fcac17e6208b5b2f"
  - "raw/STATUS.md#L13-L13:79eb05692a0d4014df558a629d6165a4c3cf3942bfa2b7d37fab67b878f484ba"
related_entities:
  - "[[entity/mock-optimism-bias]]"
  - "[[entity/focal-activation]]"
  - "[[entity/rate-limit-circuit-breaker]]"
falsification_condition: "若未经 count_tokens 与真实 usage 对表校准的 Mock 成本（$0.2050）与耗时（~2 秒）在真实多 LLM 通宵线上运行中仍保持无显著系统偏差（成本与耗时均在同一量级），则此隔离门禁过宽。"
strongest_dissent: "Mock 运行虽无法证明真实模型成本、延迟与内容质量，但对验证网关预算闸门、退避熔断状态机与确定性检查点哈希不变量仍具不可替代的高速低成本回归价值，不应因此弃用 Mock 回归。"
debate_ref: "debates/mock-substrate-vs-live-llm-guard.md"
updated: 2026-12-30
---

# 结论：Mock 基准与真实多 LLM 成本延迟的隔离门禁

`overnight_town.py` 在 `1000` 人 × `3` 夜实测中录得的 `$0.2050` 成本与约 `2` 秒耗时存在三重结构性乐观偏差（静态前缀首写后 `100%` 命中且无 TTL 过期、CJK 约 `1` token/字启发式粗估而非目标模型如 Claude 4.7+ 新 tokenizer 计数、以及无真实模型对话轮数/重试长尾），因此严禁直接充当真实多 LLM 生产成本与延迟证明。

### 三席辩论裁决摘要 (Pro-Forum Tribunal Verdict)
- **裁决状态**: `guard` (`epistemic_zone: truth_core`, `confidence: fact`)
- **适用边界 (scope_boundary`)**: 适用于所有将 demos/overnight_town.py MockLLM 的成本、耗时与吞吐基准结果外推至真实云 API 或本地 Ollama 生产部署前的验证门禁；不限制 MockLLM 在网关状态机、预算截断、退避熔断与确定性检查点哈希不变量回归测试中的正当用途。
- **辩论回执**: [[debates/mock-substrate-vs-live-llm-guard.md]]
- **裁决理由**: 控辩双方均确认无缺陷（Prosecutor 零指控，五维度全部 Clean）：04-roi.md#L118-L127 与 07-integration.md#L110-L113 精确支持 $0.2050、约 2 秒无网络 mock 口径及三重乐观偏差（100% 缓存命中无 TTL、CJK 启发式 token、固定模板输出），STATUS.md#L13 亦确认真实模型实测尚属用户侧未执行项。依 Prosecutor 微小措辞建议将证伪条件从“零系统偏差”微调为“无显著系统偏差”。裁定 guard 入 Truth Core。
