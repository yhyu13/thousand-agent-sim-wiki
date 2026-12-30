---
name: wiki-visualize
description: Optional derived-view addon for YuHang-OpenLLMWiki. Generate a self-contained architecture diagram and manifest from canonical entity/synthesis/conclusion cards without becoming a second source of truth. Graphify adapter is a placeholder until explicitly enabled.
---

# wiki-visualize（可选派生视图外挂）

本技能不是 OpenLLMWiki 核心编译流程的一部分，而是可选的**派生视图层**。它只读取 canonical 卡片并生成只读可视化产物；绝不回写 `raw/`、`entity/`、`synthesis/` 或 `conclusion/`。

---

## 何时使用

- 想看当前知识库的编译架构图（raw → entity → synthesis → conclusion）以及回测写回闭环；
- 想从现有卡片实时派生一张知识拓扑图（synthesis → entity，conclusion → entity）；
- 给人类或手机端生成自包含、可离线打开的 HTML 视图；
- 需要检查派生视图是否已过期（与 canonical 卡片哈希不一致）。

不适用：
- 把图当作知识事实源；
- 用图替代 `wiki-lint`、证据反链、证伪条件或前向回测；
- 默认全量扫描大型代码仓库（那是 Graphify 占位适配器的未来职责，需单独授权）。

---

## 快速命令

在 Wiki 根目录执行：

```bash
# 生成架构派生视图
npm run visualize:architecture

# 等价命令
node skills/wiki-visualize/scripts/generate-architecture.mjs

# 校验派生视图是否与 canonical 卡片一致（不会改写文件）
npm run visualize:architecture:check
```

生成产物：

- `reports/derived/architecture/index.html`：自包含单文件 HTML，内联 CSS 与 SVG，无外网依赖；桌面与手机可打开。
- `reports/derived/architecture/architecture.json`：机器可读派生 manifest（节点、状态、引用、计数、source_hash）。

---

## 输入与输出契约

### 输入（只读）
- `design.md`、`schema.md`
- `entity/*.md`
- `synthesis/*.md`
- `conclusion/*.md`
- `raw/` 只用于统计文件数量与生成 source_hash 的路径清单，不读取正文到图中。

### 输出（只读派生物）
- 必须放在 `reports/derived/<view>/`；
- 必须带 `derived: true`、`do_not_edit: true`、`source_hash` 与 `generator_version`；
- 任何视图中的节点都必须指向存在的 canonical ID；生成器在发现缺失 entity、证据文件或 synthesis 超出 3–7 实体时直接失败（exit 1）。

---

## 强制边界

1. **派生不是事实源**：修改知识必须改 canonical 卡片，然后重新生成视图。
2. **禁止反向污染**：Agent 不得从视图自动写回 entity/synthesis/conclusion，不得修改 `raw/`。
3. **Graphify 当前为占位**：见 `adapters/graphify/README.md`，不安装 CLI、不发起语义外发、不产生真实图谱，直到显式启用。
4. **视图过期检查**：canonical 文件变更后，`visualize:architecture:check` 会退出码 1，要求重新生成。

---

## 扩展点：新增派生视图

未来新增视图时，遵循同一结构：

```
skills/wiki-visualize/
├── SKILL.md
├── config.json
├── scripts/
│   └── generate-architecture.mjs
└── adapters/
    └── graphify/README.md   # 占位适配器契约
```

新视图应输出到 `reports/derived/<name>/`，并在 `config.json` 的 `views` 中登记；核心 `wiki-lint` 不依赖任何可选外挂。
