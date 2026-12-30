#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '../../..');
const GENERATOR_VERSION = '1.0.0';

const argv = process.argv.slice(2);
let root = DEFAULT_ROOT;
let outDirArg = null;
let checkOnly = false;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--root') root = path.resolve(argv[++i]);
  else if (argv[i] === '--out') outDirArg = path.resolve(argv[++i]);
  else if (argv[i] === '--check') checkOnly = true;
  else if (argv[i] === '--help') {
    console.log('Usage: node generate-architecture.mjs [--root <wiki-root>] [--out <dir>] [--check]');
    process.exit(0);
  }
}

const OUT_DIR = outDirArg || path.join(root, 'reports', 'derived', 'architecture');
const OUT_HTML = path.join(OUT_DIR, 'index.html');
const OUT_JSON = path.join(OUT_DIR, 'architecture.json');

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function shortText(value, max) {
  const s = String(value || '').replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return { frontmatter: {}, body: content };
  const yamlBlock = match[1];
  const data = {};
  let currentKey = null;
  for (const line of yamlBlock.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    if (trimmed.startsWith('-') && currentKey) {
      if (!Array.isArray(data[currentKey])) data[currentKey] = [];
      const val = trimmed.replace(/^-\s*/, '').replace(/^["'](.*)["']$/, '$1').trim();
      data[currentKey].push(val);
      continue;
    }
    const colonIdx = line.indexOf(':');
    if (colonIdx !== -1) {
      const key = line.slice(0, colonIdx).trim();
      let val = line.slice(colonIdx + 1).trim();
      currentKey = key;
      if (val === '') data[key] = [];
      else if (val.startsWith('[') && val.endsWith(']')) {
        data[key] = val.slice(1, -1).split(',').map(s => s.trim().replace(/^["'](.*)["']$/, '$1'));
      } else {
        data[key] = val.replace(/^["'](.*)["']$/, '$1');
      }
    }
  }
  return { frontmatter: data, body: content.slice(match[0].length) };
}

function normalizeId(raw) {
  let s = String(raw || '').trim();
  s = s.replace(/^\[\[/, '').replace(/\]\]$/, '');
  s = s.split('|')[0].split('#')[0].trim();
  s = s.replace(/\\/g, '/').replace(/^\.\//, '');
  s = s.replace(/\.md$/i, '');
  return s;
}

function normalizeRef(raw) {
  let s = String(raw || '').trim();
  s = s.replace(/^\[\[/, '').replace(/\]\]$/, '');
  s = s.split('|')[0].split('#')[0].trim();
  s = s.replace(/\\/g, '/').replace(/^\.\//, '');
  if (s && !/\.md$/i.test(s)) s += '.md';
  return s;
}

function listFiles(dir, predicate) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full, predicate));
    else if (!predicate || predicate(full)) out.push(full);
  }
  return out.sort();
}

function listMarkdown(dir) {
  return listFiles(dir, f => f.toLowerCase().endsWith('.md'));
}

function readCard(file, dirName) {
  const content = fs.readFileSync(file, 'utf8');
  const parsed = parseFrontmatter(content);
  const fm = parsed.frontmatter || {};
  const heading = (parsed.body.match(/^#\s+(.+)$/m) || [])[1] || path.basename(file, '.md');
  return {
    id: dirName + '/' + path.basename(file, '.md'),
    name: path.basename(file, '.md'),
    file: dirName + '/' + path.basename(file, '.md') + '.md',
    title: String(heading).trim(),
    frontmatter: fm,
    body: parsed.body
  };
}

function statusClass(status) {
  const valid = ['solid', 'provisional', 'contested', 'archived'];
  return valid.includes(status) ? 'status-' + status : 'status-provisional';
}

function collectCanonicalFiles() {
  const files = [];
  for (const f of ['design.md', 'schema.md']) {
    if (fs.existsSync(path.join(root, f))) files.push(f);
  }
  for (const dir of ['entity', 'synthesis', 'conclusion']) {
    for (const full of listMarkdown(path.join(root, dir))) {
      files.push(path.relative(root, full).replace(/\\/g, '/'));
    }
  }
  for (const full of listFiles(path.join(root, 'raw'))) {
    files.push('raw/' + path.relative(path.join(root, 'raw'), full).replace(/\\/g, '/'));
  }
  return Array.from(new Set(files)).sort();
}

function computeSourceHash() {
  const hash = crypto.createHash('sha256');
  for (const rel of collectCanonicalFiles()) {
    hash.update(rel + '\0');
    if (rel.startsWith('raw/')) {
      hash.update('path-only');
    } else {
      hash.update(fs.readFileSync(path.join(root, rel)));
    }
    hash.update('\0');
  }
  return 'sha256:' + hash.digest('hex');
}

function buildModel() {
  const errors = [];
  const entities = listMarkdown(path.join(root, 'entity')).map(f => readCard(f, 'entity')).map(c => ({
    id: c.id,
    name: c.name,
    title: c.title,
    category: String(c.frontmatter.category || ''),
    status: String(c.frontmatter.status || 'provisional')
  }));
  const syntheses = listMarkdown(path.join(root, 'synthesis')).map(f => readCard(f, 'synthesis')).map(c => {
    const entityIds = (Array.isArray(c.frontmatter.entities) ? c.frontmatter.entities : [])
      .map(normalizeId).filter(Boolean);
    return {
      id: c.id,
      name: c.name,
      topic: String(c.frontmatter.topic || c.title),
      status: String(c.frontmatter.status || 'provisional'),
      entities: entityIds
    };
  });
  const conclusions = listMarkdown(path.join(root, 'conclusion')).map(f => readCard(f, 'conclusion')).map(c => {
    const related = (Array.isArray(c.frontmatter.related_entities) ? c.frontmatter.related_entities : [])
      .map(normalizeId).filter(Boolean);
    const evidence = (Array.isArray(c.frontmatter.evidence_sources) ? c.frontmatter.evidence_sources : [])
      .map(normalizeRef).filter(Boolean);
    return {
      id: c.id,
      name: c.name,
      title: c.title,
      claim: String(c.frontmatter.claim || c.title),
      status: String(c.frontmatter.status || 'provisional'),
      confidence: String(c.frontmatter.confidence || 'hypothesis'),
      related_entities: related,
      evidence_sources: evidence
    };
  });

  const entityIds = new Set(entities.map(e => e.id));
  const rawFiles = listFiles(path.join(root, 'raw'));
  const rawDocs = rawFiles.filter(f => f.toLowerCase().endsWith('.md')).length;

  for (const s of syntheses) {
    for (const id of s.entities) {
      if (!entityIds.has(id)) errors.push(s.file + ' references missing entity: ' + id);
    }
    if (s.entities.length < 3 || s.entities.length > 7) {
      errors.push(s.file + ' has ' + s.entities.length + ' entities; expected 3-7');
    }
  }
  for (const c of conclusions) {
    for (const id of c.related_entities) {
      if (!entityIds.has(id)) errors.push(c.id + ' references missing entity: ' + id);
    }
    for (const ref of c.evidence_sources) {
      if (!fs.existsSync(path.join(root, ref))) errors.push(c.id + ' references missing evidence: ' + ref);
    }
  }

  if (errors.length > 0) {
    for (const e of errors) console.error('ERROR: ' + e);
    process.exit(1);
  }

  return {
    schema: 'wiki-visualize/architecture/v1',
    derived: true,
    do_not_edit: true,
    generator: 'skills/wiki-visualize/scripts/generate-architecture.mjs',
    generator_version: GENERATOR_VERSION,
    generated_at: new Date().toISOString(),
    source_hash: computeSourceHash(),
    counts: {
      entities: entities.length,
      syntheses: syntheses.length,
      conclusions: conclusions.length,
      raw_files: rawFiles.length,
      raw_documents: rawDocs
    },
    entities,
    syntheses,
    conclusions
  };
}

function renderPipelineSvg(model) {
  const boxes = [
    {
      x: 20, w: 230, cls: 'stage-raw', kicker: 'HUMAN · READ ONLY', title: 'raw/',
      line: 'documents + sessions', count: model.counts.raw_files + ' files', foot: 'Agent 不可写'
    },
    {
      x: 294, w: 230, cls: 'stage-entity', kicker: 'ATOMIC CONCEPT', title: 'entity/',
      line: '定义 · 机制 · 边界', count: model.counts.entities + ' 张实体卡', foot: '状态机 · 别名归一'
    },
    {
      x: 568, w: 230, cls: 'stage-synthesis', kicker: 'MOC / TENSION', title: 'synthesis/',
      line: '3–7 实体系统张力', count: model.counts.syntheses + ' 个专题', foot: "Miller's Law 约束"
    },
    {
      x: 842, w: 238, cls: 'stage-conclusion', kicker: 'FALSIFIABLE CLAIM', title: 'conclusion/',
      line: '证据 · 证伪 · 铁人辩护', count: model.counts.conclusions + ' 条推论', foot: '单一原子主张'
    }
  ];
  let svg = '<svg class="diagram" viewBox="0 0 1100 310" role="img" aria-label="OpenLLMWiki 知识编译架构图">';
  svg += '<defs>';
  svg += '<marker id="flowArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#58a6ff"/></marker>';
  svg += '<marker id="feedbackArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#d29922"/></marker>';
  svg += '</defs>';
  for (const b of boxes) {
    svg += '<rect class="stage ' + b.cls + '" x="' + b.x + '" y="52" width="' + b.w + '" height="120" rx="10"/>';
    svg += '<text class="stage-kicker" x="' + (b.x + 16) + '" y="78">' + esc(b.kicker) + '</text>';
    svg += '<text class="stage-title" x="' + (b.x + 16) + '" y="106">' + esc(b.title) + '</text>';
    svg += '<text class="stage-line" x="' + (b.x + 16) + '" y="128">' + esc(b.line) + '</text>';
    svg += '<text class="stage-count" x="' + (b.x + 16) + '" y="148">' + esc(b.count) + '</text>';
    svg += '<text class="stage-foot" x="' + (b.x + 16) + '" y="164">' + esc(b.foot) + '</text>';
  }
  const arrows = [[254, 290], [528, 564], [802, 838]];
  for (const pair of arrows) {
    svg += '<line class="flow-line" x1="' + pair[0] + '" y1="112" x2="' + pair[1] + '" y2="112" marker-end="url(#flowArrow)"/>';
  }
  svg += '<path class="feedback-line" d="M 961 172 C 961 248, 409 248, 409 176" marker-end="url(#feedbackArrow)"/>';
  svg += '<text class="feedback-label" x="550" y="292" text-anchor="middle">Walk-Forward Backtest：偏差写回 entity 历史误区，并将失效 conclusion 降级为 contested / archived</text>';
  svg += '</svg>';
  return svg;
}

function renderGraphSvg(model) {
  const width = 1100;
  const nodeH = 58;
  const gap = 14;
  const top = 52;
  const entityNodes = model.entities.map((e, i) => ({
    ...e, x: 20, y: top + i * (nodeH + gap), w: 250, h: nodeH,
    label: e.title, sub: e.status + ' · ' + e.category,
    tooltip: e.id + ' | ' + e.title + ' | ' + e.status + ' | ' + e.category
  }));
  const synthesisNodes = model.syntheses.map((s, i) => ({
    ...s, x: 390, y: top + i * (nodeH + gap), w: 270, h: nodeH,
    label: s.topic, sub: s.status + ' · ' + s.entities.length + ' entities',
    tooltip: s.id + ' | ' + s.topic + ' | ' + s.status
  }));
  const conclusionNodes = model.conclusions.map((c, i) => ({
    ...c, x: 750, y: top + i * (nodeH + gap), w: 320, h: nodeH,
    label: c.claim, sub: c.status + ' · ' + c.confidence,
    tooltip: c.id + ' | ' + c.claim + ' | ' + c.status + ' | ' + c.confidence
  }));
  const maxNodes = Math.max(entityNodes.length, synthesisNodes.length, conclusionNodes.length, 1);
  const height = top + maxNodes * (nodeH + gap) + 30;

  const entityMap = new Map(entityNodes.map(n => [n.id, n]));
  let svg = '<svg class="diagram graph" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="当前知识拓扑派生图">';
  svg += '<defs>';
  svg += '<marker id="edgeBlue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#58a6ff"/></marker>';
  svg += '<marker id="edgePurple" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#bc8cff"/></marker>';
  svg += '</defs>';
  svg += '<text class="column-title" x="20" y="28">ENTITY (' + entityNodes.length + ')</text>';
  svg += '<text class="column-title" x="390" y="28">SYNTHESIS / MOC (' + synthesisNodes.length + ')</text>';
  svg += '<text class="column-title" x="750" y="28">CONCLUSION (' + conclusionNodes.length + ')</text>';

  for (const sNode of synthesisNodes) {
    for (const ref of sNode.entities) {
      const eNode = entityMap.get(ref);
      if (!eNode) continue;
      const sy = sNode.y + nodeH / 2;
      const ey = eNode.y + nodeH / 2;
      svg += '<path class="edge edge-blue" d="M 390 ' + sy + ' C 345 ' + sy + ', 315 ' + ey + ', 270 ' + ey + '" marker-end="url(#edgeBlue)"/>';
    }
  }
  for (const cNode of conclusionNodes) {
    for (const ref of cNode.related_entities) {
      const eNode = entityMap.get(ref);
      if (!eNode) continue;
      const cy = cNode.y + nodeH / 2;
      const ey = eNode.y + nodeH / 2;
      svg += '<path class="edge edge-purple" d="M 750 ' + cy + ' C 600 ' + cy + ', 440 ' + ey + ', 270 ' + ey + '" marker-end="url(#edgePurple)"/>';
    }
  }

  function drawNode(n) {
    return '<g class="node ' + statusClass(n.status) + '">' +
      '<title>' + esc(n.tooltip) + '</title>' +
      '<rect x="' + n.x + '" y="' + n.y + '" width="' + n.w + '" height="' + n.h + '" rx="8"/>' +
      '<text class="node-title" x="' + (n.x + 12) + '" y="' + (n.y + 24) + '">' + esc(shortText(n.label, 24)) + '</text>' +
      '<text class="node-sub" x="' + (n.x + 12) + '" y="' + (n.y + 45) + '">' + esc(shortText(n.sub, 34)) + '</text>' +
      '</g>';
  }
  for (const n of entityNodes) svg += drawNode(n);
  for (const n of synthesisNodes) svg += drawNode(n);
  for (const n of conclusionNodes) svg += drawNode(n);
  if (entityNodes.length === 0 && synthesisNodes.length === 0 && conclusionNodes.length === 0) {
    svg += '<text x="40" y="80" fill="#8b949e" font-size="14">No canonical cards found yet.</text>';
  }
  svg += '</svg>';
  return svg;
}

function renderDetailCards(model) {
  const synthesisCards = model.syntheses.map(s => {
    const chips = s.entities.map(id => '<span class="chip">' + esc(id.replace(/^entity\//, '')) + '</span>').join('');
    return '<article class="detail-card">' +
      '<div class="detail-head"><span class="badge ' + statusClass(s.status) + '">' + esc(s.status) + '</span><span class="mono">' + esc(s.id) + '</span></div>' +
      '<h3>' + esc(s.topic) + '</h3>' +
      '<div class="chip-row">' + chips + '</div>' +
      '</article>';
  }).join('');
  const conclusionCards = model.conclusions.map(c => {
    const chips = c.related_entities.map(id => '<span class="chip chip-purple">' + esc(id.replace(/^entity\//, '')) + '</span>').join('');
    return '<article class="detail-card">' +
      '<div class="detail-head"><span class="badge ' + statusClass(c.status) + '">' + esc(c.status) + '</span><span class="confidence">' + esc(c.confidence) + '</span></div>' +
      '<h3>' + esc(c.claim) + '</h3>' +
      '<div class="chip-row">' + chips + '</div>' +
      '<div class="detail-meta">' + esc(c.evidence_sources.length) + ' 条证据反链</div>' +
      '</article>';
  }).join('');
  return '<div class="detail-grid"><div><h3 class="subhead">Synthesis 论题</h3><div class="cards-col">' + (synthesisCards || '<p class="muted">暂无 synthesis 卡片</p>') + '</div></div>' +
    '<div><h3 class="subhead">Conclusion 推论</h3><div class="cards-col">' + (conclusionCards || '<p class="muted">暂无 conclusion 卡片</p>') + '</div></div></div>';
}

function renderHtml(model) {
  const html = [];
  html.push('<!DOCTYPE html>');
  html.push('<html lang="zh-CN">');
  html.push('<head>');
  html.push('<meta charset="UTF-8">');
  html.push('<meta name="viewport" content="width=device-width, initial-scale=1.0">');
  html.push('<title>YuHang-OpenLLMWiki · Architecture Derived View</title>');
  html.push('<style>');
  html.push('*{box-sizing:border-box}body{margin:0;background:#0d1117;color:#c9d1d9;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,"Microsoft YaHei",sans-serif;line-height:1.55;padding:20px 14px}');
  html.push('.wrap{max-width:1180px;margin:0 auto}header{border-bottom:1px solid #30363d;padding-bottom:16px;margin-bottom:20px}h1{font-size:1.55rem;color:#f0f6fc;margin:0 0 8px;display:flex;flex-wrap:wrap;gap:10px;align-items:center}.badge{display:inline-block;font-size:.72rem;padding:2px 8px;border-radius:999px;border:1px solid #30363d;font-weight:600}.derived{color:#d29922;background:rgba(210,153,34,.12);border-color:rgba(210,153,34,.4)}.status-solid{color:#3fb950;background:rgba(63,185,80,.12);border-color:rgba(63,185,80,.35)}.status-provisional{color:#d29922;background:rgba(210,153,34,.12);border-color:rgba(210,153,34,.35)}.status-contested{color:#f85149;background:rgba(248,81,73,.12);border-color:rgba(248,81,73,.35)}.status-archived{color:#8b949e;background:rgba(139,148,158,.12);border-color:rgba(139,148,158,.35)}.subtitle{color:#8b949e;font-size:.9rem;margin:0}.meta{color:#8b949e;font-size:.75rem;margin-top:8px;word-break:break-all}');
  html.push('.kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:18px 0}.kpi{background:#161b22;border:1px solid #30363d;border-radius:8px;padding:14px}.kpi-label{font-size:.75rem;color:#8b949e;text-transform:uppercase;letter-spacing:.04em}.kpi-value{font-size:1.6rem;font-weight:700;color:#f0f6fc;margin-top:2px}.kpi-value.green{color:#3fb950}.kpi-value.blue{color:#58a6ff}.kpi-value.orange{color:#d29922}');
  html.push('.panel{background:#161b22;border:1px solid #30363d;border-radius:10px;padding:16px;margin-bottom:18px}.panel h2{font-size:1.1rem;color:#f0f6fc;margin:0 0 4px}.panel-desc{font-size:.82rem;color:#8b949e;margin:0 0 10px}.svg-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}.diagram{display:block;width:100%;min-width:980px;height:auto}.diagram.graph{min-width:1020px}.stage{stroke-width:1.5}.stage-raw{fill:rgba(188,140,255,.10);stroke:rgba(188,140,255,.55)}.stage-entity{fill:rgba(63,185,80,.10);stroke:rgba(63,185,80,.55)}.stage-synthesis{fill:rgba(88,166,255,.10);stroke:rgba(88,166,255,.55)}.stage-conclusion{fill:rgba(210,153,34,.10);stroke:rgba(210,153,34,.55)}.stage-kicker{fill:#8b949e;font-size:10px;font-weight:700;letter-spacing:.08em}.stage-title{fill:#f0f6fc;font-size:22px;font-weight:700;font-family:ui-monospace,SFMono-Regular,Consolas,monospace}.stage-line{fill:#c9d1d9;font-size:12px}.stage-count{fill:#f0f6fc;font-size:13px;font-weight:600}.stage-foot{fill:#8b949e;font-size:11px}.flow-line{stroke:#58a6ff;stroke-width:2;fill:none}.feedback-line{stroke:#d29922;stroke-width:2;fill:none;stroke-dasharray:6 4}.feedback-label{fill:#d29922;font-size:12px}');
  html.push('.column-title{fill:#8b949e;font-size:11px;font-weight:700;letter-spacing:.06em}.node rect{fill:#161b22;stroke-width:1.4}.node.status-solid rect{stroke:#3fb950}.node.status-provisional rect{stroke:#d29922}.node.status-contested rect{stroke:#f85149}.node.status-archived rect{stroke:#8b949e}.node-title{fill:#f0f6fc;font-size:12px;font-weight:600}.node-sub{fill:#8b949e;font-size:10px;font-family:ui-monospace,SFMono-Regular,Consolas,monospace}.edge{fill:none;stroke-width:1.5;opacity:.38}.edge-blue{stroke:#58a6ff}.edge-purple{stroke:#bc8cff}.detail-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px}.subhead{font-size:.95rem;color:#f0f6fc;margin:4px 0 10px}.cards-col{display:flex;flex-direction:column;gap:10px}.detail-card{background:#1c2128;border:1px solid #30363d;border-radius:8px;padding:12px}.detail-head{display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:.75rem}.mono{color:#8b949e;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;word-break:break-all}.confidence{color:#8b949e}.detail-card h3{font-size:.9rem;color:#f0f6fc;margin:0 0 8px;line-height:1.4}.chip-row{display:flex;flex-wrap:wrap;gap:5px}.chip{font-size:.7rem;color:#58a6ff;background:rgba(88,166,255,.1);border:1px solid rgba(88,166,255,.25);border-radius:999px;padding:2px 7px;font-family:ui-monospace,SFMono-Regular,Consolas,monospace}.chip-purple{color:#bc8cff;background:rgba(188,140,255,.1);border-color:rgba(188,140,255,.25)}.detail-meta{font-size:.72rem;color:#8b949e;margin-top:8px}.muted{color:#8b949e;font-size:.85rem}');
  html.push('.contract{font-size:.84rem;color:#8b949e}.contract li{margin:4px 0}.contract code,.inline-code{color:#c9d1d9;background:#21262d;padding:1px 5px;border-radius:4px;font-family:ui-monospace,SFMono-Regular,Consolas,monospace}.footer{text-align:center;color:#8b949e;font-size:.75rem;border-top:1px solid #30363d;margin-top:26px;padding-top:14px;word-break:break-all}@media(max-width:600px){body{padding:14px 10px}h1{font-size:1.3rem}.panel{padding:12px}.kpi-grid{grid-template-columns:repeat(2,1fr)}.kpi-value{font-size:1.35rem}}');
  html.push('</style>');
  html.push('</head>');
  html.push('<body>');
  html.push('<div class="wrap">');
  html.push('<header>');
  html.push('<h1>YuHang-OpenLLMWiki · Architecture Derived View <span class="badge derived">DERIVED · DO NOT EDIT</span></h1>');
  html.push('<p class="subtitle">知识编译管线与当前知识拓扑的只读派生视图。所有事实源仍是 <span class="inline-code">raw/</span>、<span class="inline-code">entity/</span>、<span class="inline-code">synthesis/</span>、<span class="inline-code">conclusion/</span>。</p>');
  html.push('<div class="meta">generated_at: ' + esc(model.generated_at) + ' · source_hash: ' + esc(model.source_hash) + ' · generator: ' + esc(model.generator_version) + '</div>');
  html.push('</header>');
  html.push('<div class="kpi-grid">');
  html.push('<div class="kpi"><div class="kpi-label">Entities</div><div class="kpi-value green">' + model.counts.entities + '</div></div>');
  html.push('<div class="kpi"><div class="kpi-label">Syntheses</div><div class="kpi-value blue">' + model.counts.syntheses + '</div></div>');
  html.push('<div class="kpi"><div class="kpi-label">Conclusions</div><div class="kpi-value orange">' + model.counts.conclusions + '</div></div>');
  html.push('<div class="kpi"><div class="kpi-label">Raw files</div><div class="kpi-value">' + model.counts.raw_files + '</div></div>');
  html.push('</div>');
  html.push('<section class="panel"><h2>1. 知识编译架构（派生）</h2><p class="panel-desc">从只读的 raw 凭证出发，经由 entity、synthesis、conclusion 三层编译；回测偏差反向写回实体与结论状态。</p>');
  html.push('<div class="svg-scroll">' + renderPipelineSvg(model) + '</div></section>');
  html.push('<section class="panel"><h2>2. 当前知识拓扑（从 canonical 卡片实时派生）</h2><p class="panel-desc">连线来自 synthesis 的 entities 与 conclusion 的 related_entities；不是独立事实源。</p>');
  html.push('<div class="svg-scroll">' + renderGraphSvg(model) + '</div>');
  html.push(renderDetailCards(model));
  html.push('</section>');
  html.push('<section class="panel"><h2>3. 派生契约</h2><ul class="contract">');
  html.push('<li>架构图与 manifest 只读派生自 canonical 卡片；修改 <code>entity/</code>、<code>synthesis/</code>、<code>conclusion/</code> 后必须重新运行生成器。</li>');
  html.push('<li>禁止把本页或 <code>architecture.json</code> 直接当作知识事实源；任何结论仍需经过 <code>wiki-lint</code> 与正常编译流水线。</li>');
  html.push('<li>Graphify 适配器当前为 <code>placeholder</code>（未启用）；架构图视图为独立可选外挂。</li>');
  html.push('</ul></section>');
  html.push('<footer class="footer">Generated by <span class="inline-code">skills/wiki-visualize/scripts/generate-architecture.mjs</span> · self-contained HTML · no external assets</footer>');
  html.push('</div>');
  html.push('</body>');
  html.push('</html>');
  return html.join('\n');
}

const model = buildModel();

if (checkOnly) {
  if (!fs.existsSync(OUT_JSON) || !fs.existsSync(OUT_HTML)) {
    console.error('CHECK FAILED: derived architecture view is missing. Run the generator first.');
    process.exit(1);
  }
  const saved = JSON.parse(fs.readFileSync(OUT_JSON, 'utf8'));
  if (saved.generator_version !== GENERATOR_VERSION) {
    console.error('CHECK FAILED: generator_version mismatch (' + saved.generator_version + ' != ' + GENERATOR_VERSION + ').');
    process.exit(1);
  }
  if (saved.source_hash !== model.source_hash) {
    console.error('CHECK FAILED: architecture view is stale. Regenerate with node skills/wiki-visualize/scripts/generate-architecture.mjs');
    process.exit(1);
  }
  console.log('PASS: architecture derived view is current (' + saved.source_hash + ').');
  process.exit(0);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT_JSON, JSON.stringify(model, null, 2) + '\n', 'utf8');
fs.writeFileSync(OUT_HTML, renderHtml(model), 'utf8');
console.log('Generated architecture derived view:');
console.log('  HTML: ' + OUT_HTML);
console.log('  JSON: ' + OUT_JSON);
console.log('  ENTITIES=' + model.counts.entities + ' SYNTHESES=' + model.counts.syntheses + ' CONCLUSIONS=' + model.counts.conclusions);
console.log('  source_hash=' + model.source_hash);
