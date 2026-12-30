#!/usr/bin/env node
/**
 * 3-Seat Pro-Forum Debate Tribunal — Deterministic Verdict Applier & Receipt Sealer (0 LLM)
 *
 * Verifies the full debate bundle first (refusing to write if invalid), computes
 * CON-09 SHA-256 fragment hashes with foundational evidence retention, writes
 * sealed debates/<slug>.md receipts + Pro-Forum transcripts, updates conclusion/<slug>.md
 * (stripping active operational hooks into a body note if demoted to auxiliary),
 * and emits 1-to-1 split auxiliary cards + receipts when judgeVerdict.split_auxiliary is ordered.
 *
 * Usage:
 *   node skills/wiki-debate-tribunal/scripts/apply-verdict.mjs \
 *     --root <dir> --card <conclusion/slug.md> --docket <f> --counsel <f> --prosecutor <f> [--rebuttal <f>] --verdict <f>
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  computeFragmentSha256,
  epistemicZoneOf,
  normalizeCardId,
  parseEvidenceSpan,
  parseFrontmatter,
} from '../../../bin/wiki-lint.mjs';
import { verifyDebateBundle } from './verify-debate.mjs';

const __filename = fileURLToPath(import.meta.url);

function asArray(val) {
  if (Array.isArray(val)) return val.filter(Boolean).map((x) => String(x).trim()).filter(Boolean);
  if (typeof val === 'string' && val.trim()) return [val.trim()];
  return [];
}

/**
 * Formats a YAML double-quoted scalar compatible with bin/wiki-lint.mjs's single-line
 * parseFrontmatter / unquoteScalar (escapes `"` as `\"` without doubling LaTeX `\log` backslashes).
 */
function yamlQuote(val) {
  const oneLine = String(val ?? '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\\+$/, '');
  return `"${oneLine.replace(/\\"/g, '"').replace(/"/g, '\\"')}"`;
}

function toSafeDebateSlug(slug) {
  const s = String(slug ?? '').trim();
  if (/^[a-z0-9._-]+$/.test(s)) return s;
  let out = '';
  for (const ch of Array.from(s.toLowerCase())) {
    if (/^[a-z0-9._-]$/.test(ch)) {
      out += ch;
    } else {
      out += Buffer.from(ch, 'utf8').toString('hex');
    }
  }
  return out.replace(/^[^a-z0-9]+/, '') || 'receipt';
}

function renderYamlBlock(entries) {
  const lines = ['---'];
  for (const [key, value] of entries) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      lines.push(`${key}:`);
      for (const item of value) {
        lines.push(`  - ${yamlQuote(item)}`);
      }
    } else if (typeof value === 'object' && value.rawScalar) {
      lines.push(`${key}: ${value.rawScalar}`);
    } else {
      lines.push(`${key}: ${yamlQuote(value)}`);
    }
  }
  lines.push('---');
  return lines.join('\n');
}

function computeMergedEvidence(rootDir, verifiedSpans, origEvidenceSources, strickenSpans) {
  const resolvedRoot = path.resolve(rootDir);
  const strickenSet = new Set();
  for (const s of asArray(strickenSpans)) {
    const parsed = parseEvidenceSpan(s);
    if (parsed?.canonicalSpan) strickenSet.add(parsed.canonicalSpan);
    strickenSet.add(String(s).trim());
  }

  const retained = new Map(); // canonicalSpan -> sha256

  const addValidSpan = (rawSpanStr) => {
    const parsed = parseEvidenceSpan(rawSpanStr);
    if (!parsed || !parsed.rawPath.startsWith('raw/') || parsed.startLine === null || parsed.endLine === null) {
      return;
    }
    const fullPath = path.resolve(resolvedRoot, parsed.rawPath);
    if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) return;
    const content = fs.readFileSync(fullPath, 'utf8');
    const sha256 = computeFragmentSha256(content, parsed.startLine, parsed.endLine);
    if (!sha256) return;
    if (!retained.has(parsed.canonicalSpan)) {
      retained.set(parsed.canonicalSpan, sha256);
    }
  };

  // 1. Add all Judge-verified spans first
  for (const sp of asArray(verifiedSpans)) {
    addValidSpan(sp);
  }

  // 2. Retain any existing valid in-range evidence_sources from original card NOT in stricken_evidence_spans
  for (const origEv of asArray(origEvidenceSources)) {
    const parsed = parseEvidenceSpan(origEv);
    if (!parsed || !parsed.canonicalSpan) continue;
    if (strickenSet.has(parsed.canonicalSpan) || strickenSet.has(origEv)) continue;
    addValidSpan(origEv);
  }

  const evidenceSources = [...retained.keys()].map((cs) => `[[${cs}]]`);
  const evidenceHashes = [...retained.entries()].map(([cs, sha]) => `${cs}:${sha}`);
  return { evidenceSources, evidenceHashes };
}

function renderDebateReceiptMarkdown({
  targetCardId,
  verdictStatus,
  counselBrief,
  prosecutorBrief,
  counselRebuttal,
  judgeVerdict,
  updatedDate,
  lineageParent = null,
  splitNote = null,
}) {
  const zone = epistemicZoneOf(verdictStatus);
  const fmEntries = [
    ['type', { rawScalar: 'debate_receipt' }],
    ['target_card', targetCardId],
    ['verdict_status', { rawScalar: verdictStatus }],
    ['epistemic_zone', { rawScalar: zone }],
    ['counsel_run_id', counselBrief.counsel_run_id],
    ['counsel_model', counselBrief.counsel_model || 'unknown'],
    ['prosecutor_run_id', prosecutorBrief.prosecutor_run_id],
    ['prosecutor_model', prosecutorBrief.prosecutor_model || 'unknown'],
    ['judge_run_id', judgeVerdict.judge_run_id],
    ['judge_model', judgeVerdict.judge_model || 'unknown'],
    ['lineage_parent', lineageParent],
    ['updated', { rawScalar: updatedDate }],
  ];

  const md = [
    renderYamlBlock(fmEntries),
    '',
    `# Pro-Forum Debate Receipt — \`${targetCardId}\``,
    '',
    `- **Verdict Status**: \`${verdictStatus}\` (\`epistemic_zone: ${zone}\`, \`assertable: ${zone === 'truth_core'}\`)`,
    `- **Seat 1 (Counsel)**: \`${counselBrief.counsel_run_id}\` (${counselBrief.counsel_model || 'unknown'})`,
    `- **Seat 2 (Prosecutor)**: \`${prosecutorBrief.prosecutor_run_id}\` (${prosecutorBrief.prosecutor_model || 'unknown'})`,
    `- **Seat 3 (Epistemic Judge)**: \`${judgeVerdict.judge_run_id}\` (${judgeVerdict.judge_model || 'unknown'})`,
  ];
  if (splitNote) {
    md.push(`- **Split Lineage Note**: ${splitNote}`);
  }

  md.push(
    '',
    '## 1. Seat 1 — Counsel Brief & Entailment Map',
    '',
    `- **Proposed Claim**: ${counselBrief.proposed_claim}`,
    `- **Epistemic Kind**: \`${counselBrief.epistemic_kind || 'unspecified'}\` (recommended: \`${counselBrief.recommended_status || 'unspecified'}\`)`,
    `- **Proposed Scope Boundary**: ${counselBrief.scope_boundary}`,
    `- **Falsification Condition**: ${counselBrief.falsification_condition}`,
    '',
    '### Entailment Map',
  );
  for (const [idx, item] of (counselBrief.entailment_map || []).entries()) {
    md.push(
      `${idx + 1}. **Clause**: ${item.clause}`,
      `   - **Span**: \`${item.source_span}\``,
      `   - **Verbatim Quote**: "${String(item.verbatim_quote || '').replace(/\r?\n/g, ' ')}"`,
    );
  }

  md.push('', '## 2. Seat 2 — Prosecutor 5-Vector Audit & Indictments', '', '### 5-Vector Audit');
  for (const [vec, note] of Object.entries(prosecutorBrief.vector_checks || {})) {
    md.push(`- **\`${vec}\`**: ${note}`);
  }
  md.push('', '### Indictments');
  if (!prosecutorBrief.indictments || prosecutorBrief.indictments.length === 0) {
    md.push('- *(Zero indictments filed — claim cleanly entailed within stated scope)*');
  } else {
    for (const ind of prosecutorBrief.indictments) {
      md.push(
        `- **\`${ind.id}\` [\`${ind.severity}\` · \`${ind.vector}\`]**: ${ind.target_clause}`,
        `  - **Span**: \`${ind.source_span}\``,
        `  - **Verbatim Quote**: "${String(ind.verbatim_quote || '').replace(/\r?\n/g, ' ')}"`,
        `  - **Defect Proof**: ${ind.defect_proof}`,
        `  - **Counterexample / Missing Test**: ${ind.counterexample_or_missing_test || '—'}`,
      );
    }
  }

  md.push('', '## 3. Seat 1b — Bounded Counsel Rebuttal', '');
  if (!counselRebuttal || !Array.isArray(counselRebuttal.responses) || counselRebuttal.responses.length === 0) {
    md.push('- *(No rebuttal round executed)*');
  } else {
    for (const resp of counselRebuttal.responses) {
      md.push(`- **Re \`${resp.indictment_id}\` -> \`${resp.action}\`**:`);
      if (resp.source_span) md.push(`  - **Span**: \`${resp.source_span}\``);
      if (resp.verbatim_quote) {
        md.push(`  - **Verbatim Quote**: "${String(resp.verbatim_quote).replace(/\r?\n/g, ' ')}"`);
      }
      if (resp.amended_scope_boundary) {
        md.push(`  - **Amended Scope / Concession**: ${resp.amended_scope_boundary}`);
      }
    }
  }

  md.push(
    '',
    '## 4. Seat 3 — Epistemic Judge Ruling',
    '',
    `- **Final Adjudicated Claim**: ${judgeVerdict.final_claim}`,
    `- **Verdict**: \`${judgeVerdict.verdict_status}\` (confidence: \`${judgeVerdict.confidence}\`)`,
    `- **Scope Boundary**: ${judgeVerdict.scope_boundary}`,
    `- **Surviving Fatal Indictments**: ${(judgeVerdict.surviving_fatal_indictments || []).join(', ') || '(none)'}`,
    `- **Verified Evidence Spans**: ${(judgeVerdict.verified_evidence_spans || []).join(', ')}`,
  );
  if (judgeVerdict.stricken_evidence_spans?.length) {
    md.push(`- **Stricken False-Entailment Spans**: ${judgeVerdict.stricken_evidence_spans.join(', ')}`);
  }
  if (judgeVerdict.counterexample) {
    md.push(`- **Counterexample**: ${judgeVerdict.counterexample}`);
  }
  if (judgeVerdict.agnostic_reason) {
    md.push(`- **Agnostic Reason**: \`${judgeVerdict.agnostic_reason}\``);
    md.push(`- **Decisive Test**: ${judgeVerdict.decisive_test}`);
  }
  md.push('', '### Judicial Rationale', '', String(judgeVerdict.ruling_rationale || '').trim(), '');

  return md.join('\n');
}

export function applyVerdict({
  rootDir,
  cardRelPath,
  docket = null,
  counselBrief,
  prosecutorBrief,
  counselRebuttal = null,
  judgeVerdict,
}) {
  const resolvedRoot = path.resolve(rootDir);

  // 1. Mandatory mechanical verification gate (refuses to write if !ok)
  const verification = verifyDebateBundle({
    rootDir: resolvedRoot,
    docket,
    counselBrief,
    prosecutorBrief,
    counselRebuttal,
    judgeVerdict,
  });
  if (!verification.ok) {
    const summary = verification.errors.map((e) => `[${e.code}:${e.seat}] ${e.msg}`).join('; ');
    const err = new Error(`Refusing to apply invalid debate bundle: ${summary}`);
    err.errors = verification.errors;
    throw err;
  }

  let cardId = normalizeCardId(cardRelPath);
  if (!cardId.includes('/')) cardId = `conclusion/${cardId}`;
  const slug = cardId.replace(/^conclusion\//, '');
  const normCardRel = `conclusion/${slug}.md`;
  const fullCardPath = path.resolve(resolvedRoot, normCardRel);

  if (!fs.existsSync(fullCardPath)) {
    throw new Error(`Target conclusion card does not exist: ${normCardRel}`);
  }

  const origContent = fs.readFileSync(fullCardPath, 'utf8');
  const origParsed = parseFrontmatter(origContent);
  if (!origParsed) {
    throw new Error(`Target conclusion card lacks valid YAML frontmatter: ${normCardRel}`);
  }
  const origFm = origParsed.frontmatter;

  const updatedDate = new Date().toISOString().slice(0, 10);
  const vStatus = judgeVerdict.verdict_status;
  const mainZone = epistemicZoneOf(vStatus);

  // 2. Evidence retention + CON-09 SHA-256 fragment hashes
  const { evidenceSources, evidenceHashes } = computeMergedEvidence(
    resolvedRoot,
    judgeVerdict.verified_evidence_spans,
    origFm.evidence_sources,
    judgeVerdict.stricken_evidence_spans,
  );
  if (evidenceSources.length === 0) {
    throw new Error(`Zero valid evidence_sources remained after merging verified_evidence_spans for ${normCardRel}`);
  }

  // 3. Handle optional split_auxiliary companion card & receipt
  const split = judgeVerdict.split_auxiliary || null;
  let splitCardRel = null;
  let splitReceiptRel = null;
  const supersedesList = [...asArray(origFm.supersedes)];

  if (split && mainZone === 'truth_core') {
    const splitSlug = `${slug}--${split.slug_suffix}`;
    const splitCardId = `conclusion/${splitSlug}`;
    splitCardRel = `${splitCardId}.md`;
    const splitLink = `[[${splitCardId}]]`;
    if (!supersedesList.some((x) => normalizeCardId(x) === splitCardId)) {
      supersedesList.push(splitLink);
    }

    const safeSplitReceiptSlug = toSafeDebateSlug(splitSlug);
    splitReceiptRel = `debates/${safeSplitReceiptSlug}.md`;

    const splitEvidence = computeMergedEvidence(resolvedRoot, split.evidence_spans, [], []);
    const splitFmEntries = [
      ['type', { rawScalar: 'conclusion' }],
      ['claim', split.claim],
      ['status', { rawScalar: split.status }],
      ['confidence', { rawScalar: split.confidence }],
      ['scope_boundary', split.scope_boundary],
      ['lineage_parent', cardId],
      ['superseded_by', `[[${cardId}]]`],
      ['evidence_sources', splitEvidence.evidenceSources],
      ['evidence_hashes', splitEvidence.evidenceHashes],
      ['related_entities', asArray(origFm.related_entities)],
      ['falsification_condition', split.falsification_condition],
      ['strongest_dissent', split.strongest_dissent],
      ['counterexample', split.status === 'refuted' ? split.counterexample : null],
      ['agnostic_reason', split.status === 'agnostic' ? { rawScalar: split.agnostic_reason } : null],
      ['decisive_test', split.status === 'agnostic' ? split.decisive_test : null],
      ['debate_ref', splitReceiptRel],
      ['updated', { rawScalar: updatedDate }],
    ];

    const splitBodyLines = [
      renderYamlBlock(splitFmEntries),
      '',
      `# [AUXILIARY · DO NOT ASSERT AS FACT] ${split.claim}`,
      '',
      `> **Epistemic Zone**: \`auxiliary\` (\`status: ${split.status}\`, \`do_not_assert: true\`)`,
      `> **Lineage Parent**: [[${cardId}]]`,
      `> **Debate Receipt**: [[${splitReceiptRel}]]`,
      '',
      `### 适用边界 (Scope Boundary)`,
      split.scope_boundary,
      '',
    ];
    if (split.status === 'refuted') {
      splitBodyLines.push('### 可复现反例 (Reproducible Counterexample)', split.counterexample, '');
    } else if (split.status === 'agnostic') {
      splitBodyLines.push(
        '### 待决原因与判别实验 (Agnostic Reason & Decisive Test)',
        `- **Reason**: \`${split.agnostic_reason}\``,
        `- **Decisive Test**: ${split.decisive_test}`,
        '',
      );
    }
    splitBodyLines.push('### 裁决溯源 (Tribunal Split Rationale)', String(judgeVerdict.ruling_rationale || '').trim(), '');

    const splitReceiptMd = renderDebateReceiptMarkdown({
      targetCardId: splitCardId,
      verdictStatus: split.status,
      counselBrief,
      prosecutorBrief,
      counselRebuttal,
      judgeVerdict,
      updatedDate,
      lineageParent: cardId,
      splitNote: `Split auxiliary (${split.status}) extracted during Pro-Forum adjudication of ${cardId}.`,
    });

    const fullSplitReceiptPath = path.resolve(resolvedRoot, splitReceiptRel);
    fs.mkdirSync(path.dirname(fullSplitReceiptPath), { recursive: true });
    fs.writeFileSync(fullSplitReceiptPath, splitReceiptMd, 'utf8');
    fs.writeFileSync(path.resolve(resolvedRoot, splitCardRel), splitBodyLines.join('\n'), 'utf8');
  }

  // 4. Write primary sealed receipt debates/<slug>.md
  const safeMainReceiptSlug = toSafeDebateSlug(slug);
  const mainReceiptRel = `debates/${safeMainReceiptSlug}.md`;
  const mainReceiptMd = renderDebateReceiptMarkdown({
    targetCardId: cardId,
    verdictStatus: vStatus,
    counselBrief,
    prosecutorBrief,
    counselRebuttal,
    judgeVerdict,
    updatedDate,
    lineageParent: origFm.lineage_parent || null,
    splitNote: splitCardRel ? `Ordered split companion card: ${splitCardRel} (${split.status})` : null,
  });

  const fullMainReceiptPath = path.resolve(resolvedRoot, mainReceiptRel);
  fs.mkdirSync(path.dirname(fullMainReceiptPath), { recursive: true });
  fs.writeFileSync(fullMainReceiptPath, mainReceiptMd, 'utf8');

  // 5. Update primary conclusion/<slug>.md cleanly (enforcing ONTO-08 operational hook stripping if auxiliary)
  const origAppliesTo = asArray(origFm.applies_to);
  const origEnforcedBy = asArray(origFm.enforced_by);
  const keepOperationalHooks = mainZone === 'truth_core';

  const mainFmEntries = [
    ['type', { rawScalar: 'conclusion' }],
    ['claim', judgeVerdict.final_claim],
    ['status', { rawScalar: vStatus }],
    ['confidence', { rawScalar: judgeVerdict.confidence }],
    ['scope_boundary', judgeVerdict.scope_boundary],
    ['lineage_parent', origFm.lineage_parent || null],
    ['depends_on', asArray(origFm.depends_on)],
    ['contradicts', asArray(origFm.contradicts)],
    ['supersedes', supersedesList],
    ['superseded_by', asArray(origFm.superseded_by)],
    ['evidence_sources', evidenceSources],
    ['evidence_hashes', evidenceHashes],
    ['related_entities', asArray(origFm.related_entities)],
    ['applies_to', keepOperationalHooks ? origAppliesTo : []],
    ['enforced_by', keepOperationalHooks ? origEnforcedBy : []],
    ['falsification_condition', judgeVerdict.falsification_condition],
    ['strongest_dissent', judgeVerdict.strongest_dissent],
    ['counterexample', vStatus === 'refuted' ? judgeVerdict.counterexample : null],
    ['agnostic_reason', vStatus === 'agnostic' ? { rawScalar: judgeVerdict.agnostic_reason } : null],
    ['decisive_test', vStatus === 'agnostic' ? judgeVerdict.decisive_test : null],
    ['debate_ref', mainReceiptRel],
    ['updated', { rawScalar: updatedDate }],
  ];

  // Cleanly append Tribunal summary (and historical hook note if stripped upon auxiliary demotion)
  const strippedPrevSummaryBody = origParsed.body
    .replace(/\n*### 三席辩论裁决摘要 \(Pro-Forum Tribunal Verdict\)[\s\S]*$/m, '')
    .trimEnd();

  const trailerLines = [
    '',
    '',
    '### 三席辩论裁决摘要 (Pro-Forum Tribunal Verdict)',
    `- **裁决状态**: \`${vStatus}\` (\`epistemic_zone: ${mainZone}\`, \`confidence: ${judgeVerdict.confidence}\`)`,
    `- **适用边界 (` + 'scope_boundary`' + `)**: ${judgeVerdict.scope_boundary}`,
    `- **辩论回执**: [[${mainReceiptRel}]]`,
  ];
  if (vStatus === 'refuted') {
    trailerLines.push(`- **证伪反例**: ${judgeVerdict.counterexample}`);
  } else if (vStatus === 'agnostic') {
    trailerLines.push(`- **待决原因**: \`${judgeVerdict.agnostic_reason}\` — **决定性实验**: ${judgeVerdict.decisive_test}`);
  }
  if (splitCardRel) {
    trailerLines.push(`- **辅助分拆卡片**: [[${normalizeCardId(splitCardRel)}]] (\`${split.status}\`)`);
  }
  if (!keepOperationalHooks && (origAppliesTo.length > 0 || origEnforcedBy.length > 0)) {
    trailerLines.push(
      '- **历史生产门禁归档 (Suspended Operational Hooks upon Auxiliary Demotion)**:',
      `  - 原 \`applies_to\`: ${origAppliesTo.join(', ') || '(none)'}`,
      `  - 原 \`enforced_by\`: ${origEnforcedBy.join(', ') || '(none)'}`,
    );
  }
  trailerLines.push(`- **裁决理由**: ${String(judgeVerdict.ruling_rationale || '').trim()}`, '');

  const updatedCardContent = `${renderYamlBlock(mainFmEntries)}\n${strippedPrevSummaryBody}${trailerLines.join('\n')}`;
  fs.writeFileSync(fullCardPath, updatedCardContent, 'utf8');

  return {
    ok: true,
    card_id: cardId,
    card_rel_path: normCardRel,
    verdict_status: vStatus,
    epistemic_zone: mainZone,
    debate_ref: mainReceiptRel,
    evidence_sources: evidenceSources,
    evidence_hashes: evidenceHashes,
    split_card_rel_path: splitCardRel,
    split_debate_ref: splitReceiptRel,
  };
}

function readJsonFile(filePath, label) {
  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error(`Missing ${label} JSON file: ${filePath || '(unset)'}`);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const argv = process.argv.slice(2);
  let rootDir = path.resolve(process.cwd());
  let cardRelPath = null;
  let docketPath = null;
  let counselPath = null;
  let prosecutorPath = null;
  let rebuttalPath = null;
  let verdictPath = null;
  let asJson = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--root' && argv[i + 1]) rootDir = path.resolve(argv[++i]);
    else if (arg === '--card' && argv[i + 1]) cardRelPath = argv[++i];
    else if (arg === '--docket' && argv[i + 1]) docketPath = path.resolve(argv[++i]);
    else if (arg === '--counsel' && argv[i + 1]) counselPath = path.resolve(argv[++i]);
    else if (arg === '--prosecutor' && argv[i + 1]) prosecutorPath = path.resolve(argv[++i]);
    else if (arg === '--rebuttal' && argv[i + 1]) rebuttalPath = path.resolve(argv[++i]);
    else if (arg === '--verdict' && argv[i + 1]) verdictPath = path.resolve(argv[++i]);
    else if (arg === '--json') asJson = true;
  }

  if (!cardRelPath || !counselPath || !prosecutorPath || !verdictPath) {
    console.error(
      'Usage: node skills/wiki-debate-tribunal/scripts/apply-verdict.mjs --root <dir> --card <conclusion/slug.md> --docket <f> --counsel <f> --prosecutor <f> [--rebuttal <f>] --verdict <f> [--json]',
    );
    process.exit(1);
  }

  try {
    const docket = docketPath ? readJsonFile(docketPath, 'docket') : null;
    const counselBrief = readJsonFile(counselPath, 'counsel');
    const prosecutorBrief = readJsonFile(prosecutorPath, 'prosecutor');
    const counselRebuttal = rebuttalPath ? readJsonFile(rebuttalPath, 'rebuttal') : null;
    const judgeVerdict = readJsonFile(verdictPath, 'verdict');

    const res = applyVerdict({
      rootDir,
      cardRelPath,
      docket,
      counselBrief,
      prosecutorBrief,
      counselRebuttal,
      judgeVerdict,
    });

    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(
        `[VERDICT-APPLIED] card=${res.card_id} status=${res.verdict_status} (${res.epistemic_zone}) receipt=${res.debate_ref}${res.split_card_rel_path ? ` split=${res.split_card_rel_path}` : ''}`,
      );
    }
    process.exit(0);
  } catch (err) {
    console.error(`[APPLY-VERDICT-ERROR] ${err.message || String(err)}`);
    process.exit(1);
  }
}
