#!/usr/bin/env node
/**
 * OpenLLM-Wiki Lint CLI v2.0 (Dual-Zone Epistemic Ontology & Pro-Forum Debate Receipt Gate)
 * Enforces Frontmatter, falsifiability, Steel-man dissent, normalized evidence span + SHA-256
 * fragment hashes (CON-08..09), git raw/ MDR immutability (RAW-01), and ONTO-01..ONTO-08.
 *
 * Usage:
 *   node bin/wiki-lint.mjs [--root <dir>] [--compat-v1] [--json]
 *   node bin/wiki-lint.mjs [--root <dir>] --impact <card-id> [--json]
 *   node bin/wiki-lint.mjs [--root <dir>] --withdraw <raw-relpath> [--json]
 *   node bin/wiki-lint.mjs --self-test
 */

import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TRUTH_CORE_STATUSES = ['verified', 'conditional', 'guard'];
export const AUXILIARY_STATUSES = ['refuted', 'agnostic'];

const V2_CONCLUSION_STATUSES = [...TRUTH_CORE_STATUSES, ...AUXILIARY_STATUSES, 'archived'];
const V1_LEGACY_CONCLUSION_STATUSES = ['provisional', 'solid', 'contested'];
const ENTITY_SYNTHESIS_STATUSES = ['provisional', 'solid', 'contested', 'archived'];
const VALID_CATEGORIES = ['concept', 'architecture', 'pattern', 'tool', 'problem'];
const VALID_CONFIDENCE = ['fact', 'high-inference', 'hypothesis'];
const VALID_AGNOSTIC_REASONS = ['untested', 'forecast_hypothesis', 'contested_tie', 'insufficient_evidence'];

const APPLIES_TO_RE = /^(repo:[a-z0-9._-]+|host:[a-z0-9._-]+|skill:[a-z0-9._-]+|project:[a-z0-9._-]+)$/i;
const ENFORCED_BY_RE = /^(repo:[a-z0-9._-]+\/.+|scripts\/.+|bin\/.+|manual:[a-z0-9._-]+)$/i;
const DEBATE_REF_RE = /^debates\/[a-z0-9._-]+\.md$/;

const INTERNAL_EDGE_ENDPOINT_RULES = {
  depends_on: { from: ['entity', 'conclusion'], to: ['entity', 'conclusion'] },
  contrasts_with: { from: ['entity'], to: ['entity'] },
  split_into: { from: ['entity'], to: ['entity'] },
  related_entities: { from: ['conclusion'], to: ['entity'] },
  includes_entity: { from: ['synthesis'], to: ['entity'] },
  contradicts: { from: ['conclusion'], to: ['conclusion'] },
  supersedes: { from: ['conclusion'], to: ['conclusion'] },
  superseded_by: { from: ['conclusion'], to: ['conclusion'] },
};

const BLAST_INTERNAL_EDGE_TYPES = new Set(['depends_on', 'related_entities', 'includes_entity']);

export function epistemicZoneOf(status) {
  if (TRUTH_CORE_STATUSES.includes(status)) return 'truth_core';
  if (AUXILIARY_STATUSES.includes(status)) return 'auxiliary';
  if (status === 'archived') return 'archived';
  return 'legacy_v1';
}

function unquoteScalar(raw) {
  const s = String(raw ?? '').trim();
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) {
    return s.slice(1, -1).replace(/\\"/g, '"');
  }
  if (s.length >= 2 && s.startsWith("'") && s.endsWith("'")) {
    return s.slice(1, -1).replace(/''/g, "'");
  }
  return s;
}

function splitInlineArray(inner) {
  const items = [];
  let cur = '';
  let quote = null;
  let escaped = false;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (escaped) {
      cur += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\' && quote === '"') {
      cur += ch;
      escaped = true;
      continue;
    }
    if ((ch === '"' || ch === "'") && !quote) {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === quote) {
      quote = null;
      cur += ch;
      continue;
    }
    if (ch === ',' && !quote) {
      const val = unquoteScalar(cur.trim());
      if (val) items.push(val);
      cur = '';
      continue;
    }
    cur += ch;
  }
  const tail = unquoteScalar(cur.trim());
  if (tail) items.push(tail);
  return items;
}

export function parseFrontmatter(content) {
  const clean = String(content ?? '').replace(/^\uFEFF/, '');
  const match = clean.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;
  const yamlBlock = match[1];
  const data = {};
  let currentKey = null;

  for (const line of yamlBlock.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (trimmed.startsWith('-') && currentKey && (trimmed.length === 1 || /^-\s+/.test(trimmed))) {
      if (!Array.isArray(data[currentKey])) data[currentKey] = [];
      const val = unquoteScalar(trimmed.replace(/^-\s*/, '').trim());
      if (val) data[currentKey].push(val);
      continue;
    }

    const colonIdx = line.indexOf(':');
    if (colonIdx !== -1) {
      const key = line.slice(0, colonIdx).trim();
      const val = line.slice(colonIdx + 1).trim();
      currentKey = key;

      if (val === '') {
        data[key] = [];
      } else if (val.startsWith('[') && val.endsWith(']')) {
        data[key] = splitInlineArray(val.slice(1, -1));
      } else {
        data[key] = unquoteScalar(val);
      }
    }
  }
  return { frontmatter: data, body: clean.slice(match[0].length) };
}

export function normalizeCardId(raw) {
  let s = unquoteScalar(String(raw || '').trim()).trim();
  s = s.replace(/^\[\[/, '').replace(/\]\]$/, '');
  s = s.split('|')[0].replace(/\\$/, '').split('#')[0].trim();
  s = s.replace(/\\/g, '/').replace(/^\.\//, '');
  s = s.replace(/\.md$/i, '');
  return s;
}

export function parseEvidenceSpan(rawEntry) {
  let s = unquoteScalar(String(rawEntry ?? '').trim()).trim();
  if (!s) return null;
  s = s.replace(/^\[\[/, '').replace(/\]\]$/, '').trim();
  s = s.split('|')[0].replace(/\\$/, '').trim();
  if (!s) return null;

  const hashIdx = s.indexOf('#');
  const rawPath = (hashIdx >= 0 ? s.slice(0, hashIdx) : s)
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\.\//, '');
  if (!rawPath) return null;

  if (hashIdx >= 0) {
    const frag = s.slice(hashIdx + 1).trim();
    const mRange = frag.match(/^L(\d+)-L(\d+)$/);
    if (mRange) {
      const startLine = Number(mRange[1]);
      const endLine = Number(mRange[2]);
      return {
        rawPath,
        startLine,
        endLine,
        canonicalSpan: `${rawPath}#L${startLine}-L${endLine}`,
      };
    }
    const mSingle = frag.match(/^L(\d+)$/);
    if (mSingle) {
      const line = Number(mSingle[1]);
      return {
        rawPath,
        startLine: line,
        endLine: line,
        canonicalSpan: `${rawPath}#L${line}-L${line}`,
      };
    }
  }

  return {
    rawPath,
    startLine: null,
    endLine: null,
    canonicalSpan: rawPath,
  };
}

function splitNormalizedPhysicalLines(fileContent) {
  const normalized = String(fileContent).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  if (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines;
}

export function computeFragmentSha256(fileContent, startLine, endLine) {
  if (typeof fileContent !== 'string') return null;
  const lines = splitNormalizedPhysicalLines(fileContent);
  const s = Number(startLine);
  const e = Number(endLine);
  if (!Number.isInteger(s) || !Number.isInteger(e) || s < 1 || e < s || e > lines.length) {
    return null;
  }
  const slice = lines.slice(s - 1, e).join('\n');
  return crypto.createHash('sha256').update(slice, 'utf8').digest('hex');
}

export function verifyDebateReceiptQuick(rootDir, cardId, cardStatus, debateRef, lineageParent = null) {
  const ref = unquoteScalar(String(debateRef ?? '').trim()).trim();
  if (!ref) {
    return { ok: false, reason: '缺少 debate_ref 辩论裁决回执字段' };
  }
  if (!DEBATE_REF_RE.test(ref) || ref.includes('..')) {
    return { ok: false, reason: `debate_ref 格式非法 ("${ref}")，须匹配 ^debates/[a-z0-9._-]+\\.md$` };
  }

  const fullPath = path.resolve(rootDir, ref);
  if (path.dirname(fullPath) !== path.resolve(rootDir, 'debates') || !fs.existsSync(fullPath)) {
    return { ok: false, reason: `debate_ref 回执文件不存在 -> ${ref}` };
  }

  const parsed = parseFrontmatter(fs.readFileSync(fullPath, 'utf8'));
  if (!parsed) {
    return { ok: false, reason: `debate_ref 文件缺少 YAML Frontmatter -> ${ref}` };
  }

  const rfm = parsed.frontmatter;
  const counselId = typeof rfm.counsel_run_id === 'string' ? rfm.counsel_run_id.trim() : '';
  const prosecutorId = typeof rfm.prosecutor_run_id === 'string' ? rfm.prosecutor_run_id.trim() : '';
  const judgeId = typeof rfm.judge_run_id === 'string' ? rfm.judge_run_id.trim() : '';

  if (!counselId || !prosecutorId || !judgeId) {
    return {
      ok: false,
      reason: `debate_ref (${ref}) 缺少三席独立会话 ID (counsel_run_id / prosecutor_run_id / judge_run_id)`,
    };
  }

  if (new Set([counselId, prosecutorId, judgeId]).size !== 3) {
    return {
      ok: false,
      reason: `debate_ref (${ref}) 三席会话 ID 存在碰撞 (${counselId}, ${prosecutorId}, ${judgeId})，违反 B != E 物理隔离`,
    };
  }

  const normCard = normalizeCardId(cardId);
  const normTarget = normalizeCardId(rfm.target_card);
  let normParent = lineageParent ? normalizeCardId(lineageParent) : '';
  if (!normParent && normCard) {
    const cardPath = path.join(rootDir, `${normCard}.md`);
    if (fs.existsSync(cardPath)) {
      const cardParsed = parseFrontmatter(fs.readFileSync(cardPath, 'utf8'));
      if (cardParsed?.frontmatter?.lineage_parent) {
        normParent = normalizeCardId(cardParsed.frontmatter.lineage_parent);
      }
    }
  }

  const matchesSelf = Boolean(normTarget) && normTarget === normCard;
  const matchesSplitParent = Boolean(normTarget && normParent) && normTarget === normParent && normCard !== normParent;
  if (!matchesSelf && !matchesSplitParent) {
    return {
      ok: false,
      reason: `debate_ref (${ref}) target_card ("${rfm.target_card || ''}") 与当前卡片 "${normCard}" (或 lineage_parent "${normParent}") 不匹配`,
    };
  }

  const explicitSplitStatus =
    rfm.split_auxiliary_status || rfm.split_verdict_status || rfm.split_status || rfm.auxiliary_status || '';
  if (matchesSelf) {
    if (rfm.verdict_status !== cardStatus) {
      return {
        ok: false,
        reason: `debate_ref (${ref}) verdict_status ("${rfm.verdict_status || ''}") 与卡片 status ("${cardStatus}") 不一致`,
      };
    }
  } else if (explicitSplitStatus) {
    if (explicitSplitStatus !== cardStatus) {
      return {
        ok: false,
        reason: `debate_ref (${ref}) 拆分辅助裁决状态 ("${explicitSplitStatus}") 与卡片 status ("${cardStatus}") 不一致`,
      };
    }
  } else {
    const validSharedSplitReceipt =
      rfm.verdict_status === cardStatus ||
      (TRUTH_CORE_STATUSES.includes(rfm.verdict_status) &&
        AUXILIARY_STATUSES.includes(cardStatus) &&
        normCard === `${normParent}--${cardStatus}`);
    if (!validSharedSplitReceipt) {
      return {
        ok: false,
        reason: `debate_ref (${ref}) verdict_status ("${rfm.verdict_status || ''}") 与拆分卡片 "${normCard}" status ("${cardStatus}") 不一致`,
      };
    }
  }

  return { ok: true, frontmatter: rfm };
}

function asArray(val) {
  if (Array.isArray(val)) return val.filter(Boolean);
  if (typeof val === 'string' && val.trim()) return [val.trim()];
  return [];
}

function detectDirectedCycle(adjMap) {
  const state = new Map(); // 0=unvisited, 1=visiting, 2=done
  const stack = [];
  function dfs(u) {
    state.set(u, 1);
    stack.push(u);
    for (const v of adjMap.get(u) || []) {
      const st = state.get(v) || 0;
      if (st === 1) {
        const idx = stack.indexOf(v);
        return [...stack.slice(idx), v];
      }
      if (st === 0) {
        const cyc = dfs(v);
        if (cyc) return cyc;
      }
    }
    stack.pop();
    state.set(u, 2);
    return null;
  }
  for (const node of adjMap.keys()) {
    if ((state.get(node) || 0) === 0) {
      const cyc = dfs(node);
      if (cyc) return cyc;
    }
  }
  return null;
}

export function computeBlastRadius(cards, edges, startId) {
  const normStart = normalizeCardId(startId);
  const reverseAdj = new Map();
  const outgoingAppliesTo = new Map();

  for (const e of edges) {
    if (e.external) {
      if (e.type === 'applies_to') {
        if (!outgoingAppliesTo.has(e.from)) outgoingAppliesTo.set(e.from, []);
        outgoingAppliesTo.get(e.from).push(e);
      }
      continue;
    }
    if (!BLAST_INTERNAL_EDGE_TYPES.has(e.type)) continue;
    if (!reverseAdj.has(e.to)) reverseAdj.set(e.to, []);
    reverseAdj.get(e.to).push({ node: e.from, type: e.type });
  }

  const visited = new Set([normStart]);
  const queue = [{ id: normStart, depth: 0, via: 'origin' }];
  const impactedCards = [];
  const impactedExternal = [];

  while (queue.length > 0) {
    const cur = queue.shift();
    for (const ext of outgoingAppliesTo.get(cur.id) || []) {
      impactedExternal.push({ from: cur.id, type: ext.type, target: ext.to, depth: cur.depth + 1 });
    }
    for (const nxt of reverseAdj.get(cur.id) || []) {
      if (!visited.has(nxt.node)) {
        visited.add(nxt.node);
        const card = cards.get(nxt.node);
        impactedCards.push({
          id: nxt.node,
          type: card?.type || 'unknown',
          status: card?.status || 'unknown',
          epistemic_zone: card?.type === 'conclusion' ? epistemicZoneOf(card.status) : null,
          depth: cur.depth + 1,
          via: nxt.type,
        });
        queue.push({ id: nxt.node, depth: cur.depth + 1, via: nxt.type });
      }
    }
  }

  return { origin: normStart, exists: cards.has(normStart), impactedCards, impactedExternal };
}

export function computeSourceWithdrawal(cards, edges, rawRelPath, rootDir = null) {
  let normRawPath = unquoteScalar(String(rawRelPath ?? '').trim()).trim();
  normRawPath = normRawPath
    .replace(/^\[\[/, '')
    .replace(/\]\]$/, '')
    .split('|')[0]
    .split('#')[0]
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\.\//, '');

  const reverseDependsOn = new Map();
  const outgoingAppliesTo = new Map();

  for (const e of edges) {
    if (e.external) {
      if (e.type === 'applies_to') {
        if (!outgoingAppliesTo.has(e.from)) outgoingAppliesTo.set(e.from, []);
        outgoingAppliesTo.get(e.from).push(e.to);
      }
      continue;
    }
    if (e.type === 'depends_on') {
      if (!reverseDependsOn.has(e.to)) reverseDependsOn.set(e.to, []);
      reverseDependsOn.get(e.to).push(e.from);
    }
  }

  const visited = new Set();
  const queue = [];
  let seeded = 0;

  for (const [id, card] of cards.entries()) {
    if (card.type !== 'conclusion') continue;
    for (const ev of asArray(card.fm?.evidence_sources)) {
      const span = parseEvidenceSpan(ev);
      if (span && span.rawPath === normRawPath) {
        if (!visited.has(id)) {
          visited.add(id);
          queue.push(id);
          seeded += 1;
        }
        break;
      }
    }
  }

  while (queue.length > 0) {
    const cur = queue.shift();
    for (const depSource of reverseDependsOn.get(cur) || []) {
      if (!visited.has(depSource)) {
        visited.add(depSource);
        queue.push(depSource);
      }
    }
  }

  const impactedTruthCore = [];
  const impactedAuxiliary = [];
  const canonicalRoots = new Set();

  for (const id of [...visited].sort()) {
    const card = cards.get(id);
    if (!card || card.type !== 'conclusion') continue;
    const zone = epistemicZoneOf(card.status);
    if (zone === 'truth_core') {
      impactedTruthCore.push(id);
    } else if (zone === 'auxiliary') {
      impactedAuxiliary.push(id);
    }
    const rootId = card.fm?.lineage_parent ? normalizeCardId(card.fm.lineage_parent) : card.id;
    if (rootId) canonicalRoots.add(rootId);
  }

  const impactedExternal = [];
  const seenExternal = new Set();
  for (const truthId of impactedTruthCore) {
    for (const target of [...(outgoingAppliesTo.get(truthId) || [])].sort()) {
      const key = `${truthId}\0${target}`;
      if (!seenExternal.has(key)) {
        seenExternal.add(key);
        impactedExternal.push({ from: truthId, type: 'applies_to', target });
      }
    }
  }

  const baseDir = rootDir || cards?.rootDir || null;
  const existsOnDisk = Boolean(
    normRawPath &&
      (baseDir ? fs.existsSync(path.join(baseDir, normRawPath)) : fs.existsSync(normRawPath)),
  );

  return {
    rawPath: normRawPath,
    exists: existsOnDisk || seeded > 0,
    impactedTruthCore,
    impactedAuxiliary,
    canonicalRootIds: [...canonicalRoots].sort(),
    impactedExternal,
  };
}

function detectStrictV2(rootDir, explicitStrictV2) {
  if (typeof explicitStrictV2 === 'boolean') return explicitStrictV2;
  const ontoPath = path.join(rootDir, 'ontology-schema.json');
  if (fs.existsSync(ontoPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(ontoPath, 'utf8'));
      if (parsed?.schema_version === '2.0.0') return true;
    } catch {
      // ignore malformed JSON here
    }
  }
  return false;
}

function collectGitModifiedRawFiles(rootDir) {
  let insideGit = fs.existsSync(path.join(rootDir, '.git'));
  if (!insideGit) {
    try {
      const top = execSync('git rev-parse --show-toplevel', {
        cwd: rootDir,
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'ignore'],
      }).trim();
      insideGit = Boolean(top) && path.resolve(top) === path.resolve(rootDir);
    } catch {
      insideGit = false;
    }
  }
  if (!insideGit) return [];

  const changed = new Set();
  const cmds = [
    'git diff --diff-filter=MDR --name-only HEAD -- raw/',
    'git diff --cached --diff-filter=MDR --name-only -- raw/',
    'git diff --diff-filter=MDR --name-only -- raw/',
  ];
  for (const cmd of cmds) {
    try {
      const out = execSync(cmd, {
        cwd: rootDir,
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'ignore'],
      });
      for (const line of out.split(/\r?\n/)) {
        const clean = line.trim().replace(/\\/g, '/');
        if (clean && clean.startsWith('raw/')) changed.add(clean);
      }
    } catch {
      // ignore unborn HEAD on fresh repo
    }
  }
  return [...changed].sort();
}

function collectInternalEdgesFromFrontmatter(id, rel, fm, edges, skipKeys = new Set()) {
  for (const edgeType of Object.keys(INTERNAL_EDGE_ENDPOINT_RULES)) {
    if (skipKeys.has(edgeType)) continue;
    for (const target of asArray(fm[edgeType])) {
      edges.push({ from: id, to: normalizeCardId(target), type: edgeType, file: rel });
    }
  }
}

export function runWikiLint(rootDir, { checkGitRaw = true, strictV2 = null } = {}) {
  const effectiveStrictV2 = detectStrictV2(rootDir, strictV2);
  const errors = [];
  const warnings = [];
  const cards = new Map();
  Object.defineProperty(cards, 'rootDir', { value: rootDir, enumerable: false });
  const edges = [];
  const rawCache = new Map();

  const addError = (file, code, msg) => errors.push({ file, code, msg });
  const addWarning = (file, code, msg) => warnings.push({ file, code, msg });

  const getRawFileInfo = (rawRelPath) => {
    if (rawCache.has(rawRelPath)) return rawCache.get(rawRelPath);
    const full = path.join(rootDir, rawRelPath);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
      rawCache.set(rawRelPath, null);
      return null;
    }
    const content = fs.readFileSync(full, 'utf8');
    const lines = splitNormalizedPhysicalLines(content);
    const info = { content, lineCount: lines.length };
    rawCache.set(rawRelPath, info);
    return info;
  };

  // 1. raw/ immutability check (git MDR only; newly added A files in raw/ are allowed)
  const allowRawReorganize =
    Boolean(process.env.ALLOW_RAW_REORGANIZE) && process.env.ALLOW_RAW_REORGANIZE !== '0';
  if (checkGitRaw && !allowRawReorganize) {
    for (const f of collectGitModifiedRawFiles(rootDir)) {
      addError(f, 'RAW-01', 'raw/ 目录已追踪原始证据禁止修改/删除/重命名！(ALLOW_RAW_REORGANIZE=1 可豁免)');
    }
  }

  // 2. entity/*.md
  const entityDir = path.join(rootDir, 'entity');
  if (fs.existsSync(entityDir)) {
    for (const f of fs.readdirSync(entityDir).filter((x) => x.endsWith('.md')).sort()) {
      const rel = `entity/${f}`;
      const id = normalizeCardId(rel);
      const parsed = parseFrontmatter(fs.readFileSync(path.join(entityDir, f), 'utf8'));
      if (!parsed) {
        addError(rel, 'FM-01', '缺少 YAML Frontmatter');
        continue;
      }
      const { frontmatter: fm, body } = parsed;
      cards.set(id, { id, file: rel, type: 'entity', status: fm.status || 'provisional', fm });

      if (fm.type !== 'entity') addError(rel, 'ENT-01', `type 字段必须为 "entity", 当前为: "${fm.type}"`);
      if (!VALID_CATEGORIES.includes(fm.category)) {
        addError(rel, 'ENT-02', `category 无效, 允许值: ${VALID_CATEGORIES.join(', ')}`);
      }
      if (!ENTITY_SYNTHESIS_STATUSES.includes(fm.status)) {
        addError(rel, 'ENT-03', `status 无效, 允许值: ${ENTITY_SYNTHESIS_STATUSES.join(', ')}`);
      }
      if (!fm.created || !fm.updated) addError(rel, 'ENT-04', '缺少 created 或 updated 日期字段');
      if (!body.includes('### 定义') && !body.includes('### Definition')) {
        addWarning(rel, 'ENT-W1', '正文建议包含明确的 "### 定义" 章节');
      }

      collectInternalEdgesFromFrontmatter(id, rel, fm, edges);
    }
  }

  // 3. synthesis/*.md
  const synthDir = path.join(rootDir, 'synthesis');
  if (fs.existsSync(synthDir)) {
    for (const f of fs.readdirSync(synthDir).filter((x) => x.endsWith('.md')).sort()) {
      const rel = `synthesis/${f}`;
      const id = normalizeCardId(rel);
      const parsed = parseFrontmatter(fs.readFileSync(path.join(synthDir, f), 'utf8'));
      if (!parsed) {
        addError(rel, 'FM-01', '缺少 YAML Frontmatter');
        continue;
      }
      const { frontmatter: fm } = parsed;
      cards.set(id, { id, file: rel, type: 'synthesis', status: fm.status || 'provisional', fm });

      if (fm.type !== 'synthesis') addError(rel, 'SYN-01', 'type 字段必须为 "synthesis"');
      if (!fm.topic) addError(rel, 'SYN-02', '缺少 topic 论题字段');
      if (fm.status && !ENTITY_SYNTHESIS_STATUSES.includes(fm.status)) {
        addError(rel, 'SYN-03', `status 无效, 允许值: ${ENTITY_SYNTHESIS_STATUSES.join(', ')}`);
      }
      if (!Array.isArray(fm.entities)) {
        addError(rel, 'SYN-03', 'entities 必须为数组');
      } else {
        if (fm.entities.length < 3) {
          addWarning(rel, 'SYN-W1', `关联实体过少 (${fm.entities.length} 个)，推荐 3~7 个`);
        } else if (fm.entities.length > 7) {
          addError(rel, 'SYN-04', `违反 Miller's Law：关联实体过多 (${fm.entities.length} 个 > 7)`);
        }
        for (const ent of fm.entities) {
          edges.push({ from: id, to: normalizeCardId(ent), type: 'includes_entity', file: rel });
        }
      }

      collectInternalEdgesFromFrontmatter(id, rel, fm, edges, new Set(['includes_entity']));
    }
  }

  // 4. conclusion/*.md
  const conclDir = path.join(rootDir, 'conclusion');
  let solidCount = 0;
  let enforcedSolidCount = 0;
  let truthCoreCount = 0;
  let enforcedTruthCoreCount = 0;
  let auxiliaryCount = 0;

  if (fs.existsSync(conclDir)) {
    for (const f of fs.readdirSync(conclDir).filter((x) => x.endsWith('.md')).sort()) {
      const rel = `conclusion/${f}`;
      const id = normalizeCardId(rel);
      const parsed = parseFrontmatter(fs.readFileSync(path.join(conclDir, f), 'utf8'));
      if (!parsed) {
        addError(rel, 'FM-01', '缺少 YAML Frontmatter');
        continue;
      }
      const { frontmatter: fm } = parsed;
      const zone = epistemicZoneOf(fm.status);
      cards.set(id, {
        id,
        file: rel,
        type: 'conclusion',
        status: fm.status || 'provisional',
        epistemic_zone: zone,
        fm,
      });

      if (fm.type !== 'conclusion') addError(rel, 'CON-01', 'type 字段必须为 "conclusion"');

      // CON-02 & CON-W1: 5..90 chars before warning
      if (!fm.claim || typeof fm.claim !== 'string' || fm.claim.trim().length < 5) {
        addError(rel, 'CON-02', '缺少有效 claim 单一主张声明 (至少 5 字符)');
      } else if (fm.claim.length > 90) {
        addWarning(rel, 'CON-W1', 'claim 长度超过 90 字符，可能违反单一原子主张原则');
      }

      // CON-03 & ONTO-06
      if (effectiveStrictV2) {
        if (V1_LEGACY_CONCLUSION_STATUSES.includes(fm.status)) {
          addError(
            rel,
            'ONTO-06',
            `v2 严格模式下禁止遗留结论状态 "${fm.status}"，须经三席辩论裁决为: ${V2_CONCLUSION_STATUSES.join(', ')}`,
          );
        } else if (!V2_CONCLUSION_STATUSES.includes(fm.status)) {
          addError(rel, 'CON-03', `status 无效, 允许值: ${V2_CONCLUSION_STATUSES.join(', ')}`);
        }
      } else if (![...V2_CONCLUSION_STATUSES, ...V1_LEGACY_CONCLUSION_STATUSES].includes(fm.status)) {
        addError(
          rel,
          'CON-03',
          `status 无效, 允许值: ${[...V2_CONCLUSION_STATUSES, ...V1_LEGACY_CONCLUSION_STATUSES].join(', ')}`,
        );
      }

      if (!fm.falsification_condition || typeof fm.falsification_condition !== 'string' || fm.falsification_condition.trim().length < 10) {
        addError(rel, 'CON-04', '缺少有效的 falsification_condition（可证伪失效条件至少 10 字符）');
      }
      if (!fm.strongest_dissent || typeof fm.strongest_dissent !== 'string' || fm.strongest_dissent.trim().length < 10) {
        addError(rel, 'CON-05', '缺少有效的 strongest_dissent（反方最强论据至少 10 字符）');
      }
      if (!VALID_CONFIDENCE.includes(fm.confidence)) {
        addError(rel, 'CON-06', `confidence 无效, 允许值: ${VALID_CONFIDENCE.join(', ')}`);
      }

      // CON-07 & CON-08
      const evidence = fm.evidence_sources;
      const validSpansForHash = [];
      if (!Array.isArray(evidence) || evidence.length === 0) {
        addError(rel, 'CON-07', 'evidence_sources 必须包含至少一个指向 raw/ 的证据溯源链');
      } else {
        for (const ev of evidence) {
          const span = parseEvidenceSpan(ev);
          const rawStrNoAlias = unquoteScalar(String(ev ?? '').trim())
            .replace(/^\[\[/, '')
            .replace(/\]\]$/, '')
            .split('|')[0];
          const hasHashChar = rawStrNoAlias.includes('#');

          if (!span || !span.rawPath.startsWith('raw/') || span.rawPath.split('/').includes('..')) {
            addError(rel, 'CON-08', `evidence_sources 必须指向 raw/... 路径 -> "${ev}"`);
            continue;
          }

          const rawInfo = getRawFileInfo(span.rawPath);
          if (!rawInfo) {
            addError(rel, 'CON-08', `证据链断裂：引用的原始证据文件不存在 -> ${span.rawPath}`);
            continue;
          }

          if (span.startLine === null || span.endLine === null) {
            if (effectiveStrictV2 || hasHashChar) {
              addError(rel, 'CON-08', `证据锚点缺少有效行号范围 #L<a>-L<b> -> "${ev}"`);
            }
          } else if (span.startLine < 1 || span.endLine < span.startLine || span.endLine > rawInfo.lineCount) {
            addError(
              rel,
              'CON-08',
              `证据行号越界：${span.canonicalSpan} 超出文件物理行数 (1..${rawInfo.lineCount})`,
            );
          } else {
            validSpansForHash.push({ span, content: rawInfo.content });
          }
        }
      }

      // CON-09 (strictV2): scope_boundary + evidence_hashes fragment SHA-256 verification
      if (effectiveStrictV2) {
        if (!fm.scope_boundary || typeof fm.scope_boundary !== 'string' || fm.scope_boundary.trim().length < 10) {
          addError(rel, 'CON-09', 'v2 结论缺少有效的 scope_boundary（适用边界声明至少 10 字符）');
        }
        const declaredHashes = asArray(fm.evidence_hashes).map((h) => String(h).trim());
        if (declaredHashes.length === 0) {
          addError(rel, 'CON-09', 'v2 结论缺少 evidence_hashes 证据片段 SHA-256 校验列表');
        } else {
          const hashSet = new Set(declaredHashes);
          for (const { span, content } of validSpansForHash) {
            const expectedSha = computeFragmentSha256(content, span.startLine, span.endLine);
            const expectedToken = `${span.canonicalSpan}:${expectedSha}`;
            if (!hashSet.has(expectedToken)) {
              addError(
                rel,
                'CON-09',
                `证据片段 SHA-256 不匹配或缺失：期望包含 "${expectedToken}"`,
              );
            }
          }
        }
      }

      collectInternalEdgesFromFrontmatter(id, rel, fm, edges);

      const applies = asArray(fm.applies_to);
      const enforced = asArray(fm.enforced_by);

      if (fm.status === 'solid') {
        solidCount += 1;
        if (enforced.length > 0) enforcedSolidCount += 1;
      }
      if (zone === 'truth_core') {
        truthCoreCount += 1;
        if (enforced.length > 0) enforcedTruthCoreCount += 1;
      } else if (zone === 'auxiliary') {
        auxiliaryCount += 1;
      }

      for (const a of applies) {
        edges.push({ from: id, to: a, type: 'applies_to', file: rel, external: true });
        if (!APPLIES_TO_RE.test(a)) {
          addError(rel, 'ONTO-05', `applies_to 格式非法 ("${a}")，须为 repo:<slug> | host:<id> | skill:<slug> | project:<slug>`);
        }
      }
      for (const hook of enforced) {
        edges.push({ from: id, to: hook, type: 'enforced_by', file: rel, external: true });
        if (!ENFORCED_BY_RE.test(hook)) {
          addError(rel, 'ONTO-05', `enforced_by 格式非法 ("${hook}")，须为 repo:<slug>/<path> | scripts/<path> | bin/<path> | manual:<id>`);
        } else if (hook.startsWith('scripts/') || hook.startsWith('bin/')) {
          const hookFile = path.join(rootDir, hook);
          if (!fs.existsSync(hookFile)) {
            addError(rel, 'ONTO-05', `enforced_by 本地门禁脚本不存在 -> ${hook}`);
          }
        }
      }

      // ONTO-07 (strictV2): Every non-archived conclusion must have valid debate_ref receipt
      if (effectiveStrictV2 && fm.status !== 'archived') {
        const receiptCheck = verifyDebateReceiptQuick(rootDir, id, fm.status, fm.debate_ref, fm.lineage_parent);
        if (!receiptCheck.ok) {
          addError(rel, 'ONTO-07', receiptCheck.reason);
        }
      }

      // ONTO-08 (strictV2): Epistemic zone purity
      if (effectiveStrictV2) {
        if ((fm.status === 'verified' || fm.status === 'conditional') && fm.confidence === 'hypothesis') {
          addError(
            rel,
            'ONTO-08',
            `认知分区污染：status=${fm.status} (Truth Core) 严禁使用 confidence=hypothesis`,
          );
        }
        if (
          fm.status === 'refuted' &&
          (!fm.counterexample || typeof fm.counterexample !== 'string' || fm.counterexample.trim().length < 10)
        ) {
          addError(rel, 'ONTO-08', 'status=refuted 结论必须记录至少 10 字符的 counterexample 可复现反例');
        }
        if (fm.status === 'agnostic') {
          if (!VALID_AGNOSTIC_REASONS.includes(fm.agnostic_reason)) {
            addError(
              rel,
              'ONTO-08',
              `status=agnostic 结论必须包含有效 agnostic_reason (${VALID_AGNOSTIC_REASONS.join(' | ')})`,
            );
          }
          if (!fm.decisive_test || typeof fm.decisive_test !== 'string' || fm.decisive_test.trim().length < 10) {
            addError(rel, 'ONTO-08', 'status=agnostic 结论必须声明至少 10 字符的 decisive_test 决定性判别实验');
          }
        }
        if (['refuted', 'agnostic', 'archived'].includes(fm.status) && (applies.length > 0 || enforced.length > 0)) {
          addError(
            rel,
            'ONTO-08',
            `非 Truth Core 结论 (status=${fm.status}) 严禁绑定活跃 applies_to 或 enforced_by 生产门禁`,
          );
        }
      }
    }
  }

  // 5. Ontology Graph Invariants (ONTO-01 .. ONTO-04)
  const depAdj = new Map();
  const supAdj = new Map();
  const addAdjEdge = (adj, u, v) => {
    if (!adj.has(u)) adj.set(u, []);
    if (!adj.get(u).includes(v)) adj.get(u).push(v);
  };

  const isAssertableConclusion = (card) =>
    card?.type === 'conclusion' &&
    (epistemicZoneOf(card.status) === 'truth_core' || (!effectiveStrictV2 && card.status === 'solid'));

  const isActiveTruthOrSolidStatus = (status) =>
    epistemicZoneOf(status) === 'truth_core' || status === 'solid';

  for (const e of edges) {
    if (e.external) continue;
    const src = cards.get(e.from);
    const dst = cards.get(e.to);

    // ONTO-01: Target existence & (fromType -> toType) endpoint kinds
    if (!dst) {
      addError(e.file, 'ONTO-01', `强类型边 ${e.type} 指向不存在的卡片 -> ${e.to}`);
      continue;
    }
    const rule = INTERNAL_EDGE_ENDPOINT_RULES[e.type];
    if (rule && (!src || !rule.from.includes(src.type) || !rule.to.includes(dst.type))) {
      addError(
        e.file,
        'ONTO-01',
        `强类型边 ${e.type} 端点类型违规: ${src?.type || 'unknown'}(${e.from}) -> ${dst.type}(${e.to})，允许: [${rule.from.join('|')}] -> [${rule.to.join('|')}]`,
      );
      continue;
    }

    // ONTO-02: Two truth_core (or compat solid) conclusions cannot contradict each other
    if (e.type === 'contradicts' && isAssertableConclusion(src) && isAssertableConclusion(dst)) {
      addError(
        e.file,
        'ONTO-02',
        `未解决的逻辑矛盾：两条可断言结论存在 contradicts 边 (${e.from}[${src.status}] <-> ${e.to}[${dst.status}])`,
      );
    }

    // ONTO-03: Truth Core conclusion cannot depends_on non-truth_core conclusion or archived entity, nor related_entities archived entity
    if (isAssertableConclusion(src)) {
      if (e.type === 'depends_on') {
        if (dst.type === 'entity' && dst.status === 'archived') {
          addError(e.file, 'ONTO-03', `悬空前提：结论 ${e.from} 通过 depends_on 依赖已归档实体 ${e.to}`);
        } else if (dst.type === 'conclusion') {
          const dstAllowed = effectiveStrictV2
            ? epistemicZoneOf(dst.status) === 'truth_core'
            : epistemicZoneOf(dst.status) === 'truth_core' ||
              (dst.status !== 'archived' && epistemicZoneOf(dst.status) !== 'auxiliary');
          if (!dstAllowed) {
            addError(
              e.file,
              'ONTO-03',
              `悬空前提：可断言结论 ${e.from} (${src.status}) 严禁 depends_on 非 Truth Core 结论 ${e.to} (${dst.status})`,
            );
          }
        }
      } else if (e.type === 'related_entities' && dst.status === 'archived') {
        addError(e.file, 'ONTO-03', `悬空引用：结论 ${e.from} 通过 related_entities 引用已归档实体 ${e.to}`);
      }
    }

    // ONTO-04: supersedes / superseded_by acyclicity, symmetry, and prior non-assertion
    if (e.type === 'supersedes') {
      addAdjEdge(supAdj, e.from, e.to);

      if (isActiveTruthOrSolidStatus(dst.status)) {
        addError(
          e.file,
          'ONTO-04',
          `认知演化未收口：${e.from} 声明 supersedes ${e.to}，但旧结论 ${e.to} 仍处于可断言状态 (${dst.status})`,
        );
      }
      const dstSupBy = asArray(dst.fm.superseded_by).map(normalizeCardId);
      if (dstSupBy.length > 0 && !dstSupBy.includes(e.from)) {
        addError(
          e.file,
          'ONTO-04',
          `演化边不对称：${e.from} supersedes ${e.to}，但 ${e.to}.superseded_by 指向 ${dstSupBy.join(', ')}`,
        );
      }
    }

    if (e.type === 'superseded_by') {
      addAdjEdge(supAdj, e.to, e.from);

      if (src && isActiveTruthOrSolidStatus(src.status)) {
        addError(
          e.file,
          'ONTO-04',
          `状态冲突：${e.from} 已声明 superseded_by ${e.to}，但自身仍处于可断言状态 (${src.status})`,
        );
      }
      const dstSupersedes = asArray(dst.fm.supersedes).map(normalizeCardId);
      if (dstSupersedes.length > 0 && !dstSupersedes.includes(e.from)) {
        addError(
          e.file,
          'ONTO-04',
          `演化边不对称：${e.from} superseded_by ${e.to}，但 ${e.to}.supersedes 未包含 ${e.from}`,
        );
      }
    }

    if (e.type === 'depends_on') {
      addAdjEdge(depAdj, e.from, e.to);
    }
  }

  const depCycle = detectDirectedCycle(depAdj);
  if (depCycle) {
    addError('ontology-graph', 'ONTO-04', `depends_on 存在循环依赖: ${depCycle.join(' -> ')}`);
  }
  const supCycle = detectDirectedCycle(supAdj);
  if (supCycle) {
    addError('ontology-graph', 'ONTO-04', `supersedes/superseded_by 存在演化闭环: ${supCycle.join(' -> ')}`);
  }

  return {
    ok: errors.length === 0,
    root: rootDir,
    strictV2: effectiveStrictV2,
    counts: {
      cards: cards.size,
      edges: edges.length,
      truthCoreConclusions: truthCoreCount,
      enforcedTruthCoreConclusions: enforcedTruthCoreCount,
      auxiliaryConclusions: auxiliaryCount,
      solidConclusions: solidCount,
      enforcedSolidConclusions: enforcedSolidCount,
      errors: errors.length,
      warnings: warnings.length,
    },
    errors,
    warnings,
    cards,
    edges,
  };
}

function writeFixture(dir, files) {
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
}

function baseHealthyV2Fixture() {
  const rawPrimary = '# Raw Evidence\nLine 2 verified observation\nLine 3 guard rationale\n';
  const rawCounter = '# Raw Counterexample\nLine 2 disproves broad folklore\n';
  const hash12 = computeFragmentSha256(rawPrimary, 1, 2);
  const hash23 = computeFragmentSha256(rawPrimary, 2, 3);
  const hashCounter = computeFragmentSha256(rawCounter, 1, 2);

  return {
    'ontology-schema.json': JSON.stringify({ schema_version: '2.0.0' }, null, 2),
    'raw/evidence.md': rawPrimary,
    'raw/counter.md': rawCounter,
    'bin/mock-gate.mjs': '// mock gate\n',
    'entity/e-a.md': `---
type: entity
category: concept
status: solid
created: 2026-12-28
updated: 2026-12-28
---
# Concept A
### 定义
Definition A.
`,
    'entity/e-b.md': `---
type: entity
category: concept
status: solid
created: 2026-12-28
updated: 2026-12-28
depends_on:
  - "[[entity/e-a]]"
---
# Concept B
### 定义
Definition B.
`,
    'entity/e-c.md': `---
type: entity
category: pattern
status: solid
created: 2026-12-28
updated: 2026-12-28
---
# Concept C
### 定义
Definition C.
`,
    'synthesis/s-1.md': `---
type: synthesis
topic: "Topic 1"
entities:
  - "[[entity/e-a]]"
  - "[[entity/e-b]]"
  - "[[entity/e-c]]"
status: solid
updated: 2026-12-28
---
# Topic 1
`,
    'debates/c-new.md': `---
target_card: "conclusion/c-new"
verdict_status: guard
counsel_run_id: "selftest-counsel-1"
prosecutor_run_id: "selftest-prosecutor-2"
judge_run_id: "selftest-judge-3"
---
# Debate Receipt c-new
`,
    'debates/c-base.md': `---
target_card: "conclusion/c-base"
verdict_status: verified
counsel_run_id: "selftest-counsel-4"
prosecutor_run_id: "selftest-prosecutor-5"
judge_run_id: "selftest-judge-6"
---
# Debate Receipt c-base
`,
    'conclusion/c-base.md': `---
type: conclusion
claim: "受控边界内执行者与验收者物理分离可阻断考卷自改退化"
status: verified
confidence: fact
scope_boundary: "Multi-agent SDD delivery pipelines with locked acceptance contracts"
evidence_sources:
  - "[[raw/evidence.md#L1-L2|Primary Observation]]"
evidence_hashes:
  - "raw/evidence.md#L1-L2:${hash12}"
related_entities:
  - "[[entity/e-a]]"
falsification_condition: "当单会话自测在盲评基准上零退化时此分离结论失效"
strongest_dissent: "双会话隔离会引入额外的上下文序列化开销"
debate_ref: "debates/c-base.md"
updated: 2026-12-29
---
# Verified Base Claim
`,
    'conclusion/c-new--refuted.md': `---
type: conclusion
claim: "旧结论示例：自编单测通过即等价于生产交付成功"
status: refuted
confidence: fact
scope_boundary: "Unconstrained single-agent code generation and self-grading"
counterexample: "raw/counter.md#L1-L2 记录了自编测试全绿但真实体验失败的案例"
lineage_parent: "conclusion/c-new"
superseded_by: "[[conclusion/c-new]]"
evidence_sources:
  - "[[raw/counter.md#L1-L2]]"
evidence_hashes:
  - "raw/counter.md#L1-L2:${hashCounter}"
related_entities:
  - "[[entity/e-a]]"
falsification_condition: "已被真实反例证伪并归入辅助账本防复发"
strongest_dissent: "自动化测试依然能拦截部分语法级回归错误"
debate_ref: "debates/c-new.md"
updated: 2026-12-29
---
# Refuted Prior Claim
`,
    'conclusion/c-new.md': `---
type: conclusion
claim: "新结论示例：生产仓库交付门禁必须强制锁定独立验收契约"
status: guard
confidence: fact
scope_boundary: "All repo-code feature branches modifying production logic"
depends_on:
  - "[[conclusion/c-base]]"
evidence_sources:
  - "[[raw/evidence.md#L2-L3]]"
evidence_hashes:
  - "raw/evidence.md#L2-L3:${hash23}"
related_entities:
  - "[[entity/e-b]]"
supersedes:
  - "[[conclusion/c-new--refuted]]"
applies_to:
  - "repo:pbl-adventure"
enforced_by:
  - "bin/mock-gate.mjs"
falsification_condition: "若执行者物理无权读取验收脚本则无需额外哈希锁"
strongest_dissent: "隔离验收者会增加短期契约对齐与脚本维护成本"
debate_ref: "debates/c-new.md"
updated: 2026-12-29
---
# New Guard Claim
`,
  };
}

function runSelfTest() {
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'wiki-onto-v2-selftest-'));
  const results = [];
  try {
    // ST-00: Healthy v2 dual-zone ontology graph passes
    const d0 = path.join(tmpBase, 'healthy');
    writeFixture(d0, baseHealthyV2Fixture());
    const r0 = runWikiLint(d0, { checkGitRaw: false });
    results.push({
      id: 'ST-00-HEALTHY-V2-ONTOLOGY-PASS',
      expected: 'pass',
      actual: r0.ok ? 'pass' : `fail(${r0.errors.map((e) => e.code).join(',')})`,
      ok: r0.ok && r0.counts.enforcedTruthCoreConclusions === 1 && r0.counts.auxiliaryConclusions === 1,
    });

    // ST-01: Dangling typed edge & endpoint kind mismatch -> ONTO-01
    const d1 = path.join(tmpBase, 'fault-endpoint-kind');
    const f1 = baseHealthyV2Fixture();
    f1['entity/e-b.md'] = f1['entity/e-b.md'].replace(
      'depends_on:\n  - "[[entity/e-a]]"',
      'depends_on:\n  - "[[entity/e-a]]"\ncontradicts:\n  - "[[conclusion/c-base]]"',
    );
    writeFixture(d1, f1);
    const r1 = runWikiLint(d1, { checkGitRaw: false });
    results.push({
      id: 'ST-01-FAULT-ENDPOINT-KIND',
      expected: 'fail(ONTO-01)',
      actual: r1.errors.map((e) => e.code).join(',') || 'pass',
      ok: !r1.ok && r1.errors.some((e) => e.code === 'ONTO-01'),
    });

    // ST-02: Two truth_core conclusions linked by contradicts -> ONTO-02
    const d2 = path.join(tmpBase, 'fault-contradict-truth-core');
    const f2 = baseHealthyV2Fixture();
    f2['conclusion/c-new.md'] = f2['conclusion/c-new.md'].replace(
      'depends_on:\n  - "[[conclusion/c-base]]"',
      'contradicts:\n  - "[[conclusion/c-base]]"',
    );
    writeFixture(d2, f2);
    const r2 = runWikiLint(d2, { checkGitRaw: false });
    results.push({
      id: 'ST-02-FAULT-TRUTH-CORE-CONTRADICTION',
      expected: 'fail(ONTO-02)',
      actual: r2.errors.map((e) => e.code).join(',') || 'pass',
      ok: !r2.ok && r2.errors.some((e) => e.code === 'ONTO-02'),
    });

    // ST-03: Truth Core conclusion depending on refuted conclusion -> ONTO-03
    const d3 = path.join(tmpBase, 'fault-aux-dep');
    const f3 = baseHealthyV2Fixture();
    f3['conclusion/c-new.md'] = f3['conclusion/c-new.md'].replace(
      'depends_on:\n  - "[[conclusion/c-base]]"',
      'depends_on:\n  - "[[conclusion/c-new--refuted]]"',
    );
    writeFixture(d3, f3);
    const r3 = runWikiLint(d3, { checkGitRaw: false });
    results.push({
      id: 'ST-03-FAULT-TRUTH-DEPENDS-AUXILIARY',
      expected: 'fail(ONTO-03)',
      actual: r3.errors.map((e) => e.code).join(',') || 'pass',
      ok: !r3.ok && r3.errors.some((e) => e.code === 'ONTO-03'),
    });

    // ST-04: supersedes pointing to truth_core card -> ONTO-04
    const d4 = path.join(tmpBase, 'fault-supersedes-truth');
    const f4 = baseHealthyV2Fixture();
    f4['conclusion/c-new.md'] = f4['conclusion/c-new.md'].replace(
      'supersedes:\n  - "[[conclusion/c-new--refuted]]"',
      'supersedes:\n  - "[[conclusion/c-base]]"',
    );
    writeFixture(d4, f4);
    const r4 = runWikiLint(d4, { checkGitRaw: false });
    results.push({
      id: 'ST-04-FAULT-SUPERSEDES-PRIOR-TRUTH-CORE',
      expected: 'fail(ONTO-04)',
      actual: r4.errors.map((e) => e.code).join(',') || 'pass',
      ok: !r4.ok && r4.errors.some((e) => e.code === 'ONTO-04'),
    });

    // ST-05: Out-of-bounds #L99999-L100000 -> CON-08 & modified raw SHA-256 -> CON-09
    const d5 = path.join(tmpBase, 'fault-span-and-hash');
    const f5 = baseHealthyV2Fixture();
    f5['raw/evidence.md'] = f5['raw/evidence.md'].replace('verified', 'tampered');
    f5['conclusion/c-new.md'] = f5['conclusion/c-new.md'].replace('raw/evidence.md#L2-L3', 'raw/evidence.md#L99999-L100000');
    writeFixture(d5, f5);
    const r5 = runWikiLint(d5, { checkGitRaw: false });
    results.push({
      id: 'ST-05-FAULT-CON08-CON09',
      expected: 'fail(CON-08,CON-09)',
      actual: r5.errors.map((e) => e.code).join(',') || 'pass',
      ok: !r5.ok && r5.errors.some((e) => e.code === 'CON-08') && r5.errors.some((e) => e.code === 'CON-09'),
    });

    // ST-06: Single-session fake debate receipt -> ONTO-07 & verified+hypothesis -> ONTO-08
    const d6 = path.join(tmpBase, 'fault-debate-and-zone');
    const f6 = baseHealthyV2Fixture();
    f6['debates/c-base.md'] = f6['debates/c-base.md'].replace('selftest-prosecutor-5', 'selftest-counsel-4');
    f6['conclusion/c-base.md'] = f6['conclusion/c-base.md'].replace('confidence: fact', 'confidence: hypothesis');
    writeFixture(d6, f6);
    const r6 = runWikiLint(d6, { checkGitRaw: false });
    results.push({
      id: 'ST-06-FAULT-ONTO07-ONTO08',
      expected: 'fail(ONTO-07,ONTO-08)',
      actual: r6.errors.map((e) => e.code).join(',') || 'pass',
      ok: !r6.ok && r6.errors.some((e) => e.code === 'ONTO-07') && r6.errors.some((e) => e.code === 'ONTO-08'),
    });

    // ST-07: Blast radius & Source withdrawal isolation across supersedes
    const blast = computeBlastRadius(r0.cards, r0.edges, 'entity/e-a');
    const blastIds = new Set(blast.impactedCards.map((x) => x.id));
    const blastExt = new Set(blast.impactedExternal.map((x) => x.target));
    const withdrawCounter = computeSourceWithdrawal(r0.cards, r0.edges, 'raw/counter.md', d0);
    const withdrawEvidence = computeSourceWithdrawal(r0.cards, r0.edges, 'raw/evidence.md', d0);
    const graphQueriesOk =
      blastIds.has('entity/e-b') &&
      blastIds.has('synthesis/s-1') &&
      blastIds.has('conclusion/c-new') &&
      blastExt.has('repo:pbl-adventure') &&
      withdrawCounter.impactedTruthCore.length === 0 &&
      withdrawCounter.impactedAuxiliary.includes('conclusion/c-new--refuted') &&
      withdrawCounter.canonicalRootIds.includes('conclusion/c-new') &&
      withdrawEvidence.impactedTruthCore.includes('conclusion/c-base') &&
      withdrawEvidence.impactedTruthCore.includes('conclusion/c-new');
    results.push({
      id: 'ST-07-BLAST-AND-WITHDRAWAL-ISOLATION',
      expected: 'pass',
      actual: graphQueriesOk ? 'pass' : 'fail',
      ok: graphQueriesOk,
    });
  } finally {
    fs.rmSync(tmpBase, { recursive: true, force: true });
  }

  for (const r of results) {
    console.log(`[SELF-TEST] ${r.ok ? 'PASS' : 'FAIL'} ${r.id} (expected=${r.expected}, actual=${r.actual})`);
  }
  const passed = results.filter((r) => r.ok).length;
  console.log(`WIKI_ONTOLOGY_SELF_TEST: ${passed}/${results.length} ${passed === results.length ? 'PASS' : 'FAIL'}`);
  return passed === results.length;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const argv = process.argv.slice(2);
  if (argv.includes('--self-test')) {
    process.exit(runSelfTest() ? 0 : 1);
  }
  const rootIdx = argv.indexOf('--root');
  const rootDir = rootIdx >= 0 && argv[rootIdx + 1] ? path.resolve(argv[rootIdx + 1]) : path.resolve(process.cwd());
  const impactIdx = argv.indexOf('--impact');
  const impactTarget = impactIdx >= 0 ? argv[impactIdx + 1] : null;
  const withdrawIdx = argv.indexOf('--withdraw');
  const withdrawTarget = withdrawIdx >= 0 ? argv[withdrawIdx + 1] : null;
  const compatV1 = argv.includes('--compat-v1');
  const asJson = argv.includes('--json');

  const res = runWikiLint(rootDir, { strictV2: compatV1 ? false : null });

  if (impactTarget) {
    const blast = computeBlastRadius(res.cards, res.edges, impactTarget);
    if (asJson) {
      console.log(JSON.stringify(blast, null, 2));
    } else {
      console.log(`=== Blast Radius for ${blast.origin} (exists=${blast.exists}) ===`);
      console.log(`Impacted Cards (${blast.impactedCards.length}):`);
      for (const c of blast.impactedCards) console.log(`  [depth=${c.depth}] ${c.id} (${c.status}) via ${c.via}`);
      console.log(`Impacted External Targets (${blast.impactedExternal.length}):`);
      for (const e of blast.impactedExternal) console.log(`  [depth=${e.depth}] ${e.from} --[${e.type}]--> ${e.target}`);
    }
    process.exit(blast.exists ? 0 : 1);
  }

  if (withdrawTarget) {
    const withdrawal = computeSourceWithdrawal(res.cards, res.edges, withdrawTarget, rootDir);
    if (asJson) {
      console.log(JSON.stringify(withdrawal, null, 2));
    } else {
      console.log(`=== Source Withdrawal Closure for ${withdrawal.rawPath} (exists=${withdrawal.exists}) ===`);
      console.log(`Impacted Truth Core (${withdrawal.impactedTruthCore.length}): ${withdrawal.impactedTruthCore.join(', ') || '(none)'}`);
      console.log(`Impacted Auxiliary (${withdrawal.impactedAuxiliary.length}): ${withdrawal.impactedAuxiliary.join(', ') || '(none)'}`);
      console.log(`Canonical Root IDs (${withdrawal.canonicalRootIds.length}): ${withdrawal.canonicalRootIds.join(', ') || '(none)'}`);
      console.log(`Impacted External Targets (${withdrawal.impactedExternal.length}):`);
      for (const e of withdrawal.impactedExternal) console.log(`  ${e.from} --[${e.type}]--> ${e.target}`);
    }
    process.exit(withdrawal.exists ? 0 : 1);
  }

  if (asJson) {
    console.log(
      JSON.stringify(
        { ok: res.ok, strictV2: res.strictV2, counts: res.counts, errors: res.errors, warnings: res.warnings },
        null,
        2,
      ),
    );
    process.exit(res.ok ? 0 : 1);
  }

  console.log(
    `\x1b[36m=== OpenLLM-Wiki 契约与本体论校验开始 (mode=${res.strictV2 ? 'strict-v2' : 'compat-v1'}) ===\x1b[0m`,
  );
  for (const w of res.warnings) console.warn(`\x1b[33m[WARN][${w.code}]\x1b[0m ${w.file}: ${w.msg}`);
  for (const e of res.errors) console.error(`\x1b[31m[ERROR][${e.code}]\x1b[0m ${e.file}: ${e.msg}`);
  console.log('-----------------------------------------');
  if (res.ok) {
    console.log(
      `\x1b[32m[PASS]\x1b[0m 校验 100% 通过！(卡片: ${res.counts.cards}, 边: ${res.counts.edges}, TruthCore: ${res.counts.truthCoreConclusions}, Auxiliary: ${res.counts.auxiliaryConclusions}, LegacySolid: ${res.counts.solidConclusions}, 错误: 0, 警告: ${res.counts.warnings})`,
    );
    process.exit(0);
  } else {
    console.error(`\x1b[31m[FAILED] 校验未通过，发现 ${res.counts.errors} 处阻断性违规！\x1b[0m`);
    process.exit(1);
  }
}
