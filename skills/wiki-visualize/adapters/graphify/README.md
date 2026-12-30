# Graphify 适配器占位（Placeholder）

**状态：`placeholder` · 未启用 · 不引入依赖。**

本目录预留给未来的 Graphify 派生索引适配器。当前模板不安装、不调用 `graphify` CLI，也不读取任何外部模型或 API key。

---

## 未来的唯一允许角色

Graphify 只能作为**大型源码仓的只读证据定位器**，不是 OpenLLMWiki 的事实源：

- 输入：经过人类明确授权的特定源码目录，不使用整个 `raw/` 作为默认范围；
- 输出：`reports/derived/graphify/<timestamp>/`，与 canonical 卡片彻底隔离；
- 使用：仅用 `explain / path / query` 辅助定位代码定义和调用链，不直接写入 `entity/`、`synthesis/` 或 `conclusion/`；
- 转化：任何发现必须回到正常编译流程，补齐 `source_file:line` 证据、`falsification_condition` 与 `strongest_dissent` 后才能入库；
- 标注：图边中的 `INFERRED` / `AMBIGUOUS` 不得等同于事实结论，必须回读源码确认。

---

## 启用前检查清单

- [ ] 人类明确授权扫描的具体目录范围；
- [ ] 确认敏感数据边界与外部语义后端（如有）的授权；
- [ ] 在 `skills/wiki-visualize/config.json` 中把 `graphify.enabled` 设为 `true`；
- [ ] 为适配器补齐版本、输入哈希与输出目录的验收脚本；
- [ ] 确认输出目录位于 `reports/derived/graphify/` 且不回写 canonical 卡片。

在以上步骤完成前，`config.json` 保持 `enabled: false`，`wiki-lint` 不依赖此适配器。
