#!/usr/bin/env node
/**
 * 3-Seat Pro-Forum Debate Tribunal — Deterministic Docket Builder (0 LLM)
 *
 * Scrubs legacy card status to "UNDER_TRIAL" (status-quo blindfold), extracts
 * numbered physical lines + fragment SHA-256 + ±30 context lines for cited raw/
 * spans, handles legacy malformed/missing line anchors resiliently without throwing
 * (Review Focus #5), and scans raw/** for up to 15 uncited candidate passages
 * matching related_entities + canonical-terms.json.
 *
 * Usage:
 *   node skills/wiki-debate-tribunal/scripts/prepare-docket.mjs --root <dir> --card <conclusion/slug.md> [--out <docket.json>]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  computeFragmentSha256,
  normalizeCardId,
  parseEvidenceSpan,
  parseFrontmatter,
} from '../../../bin/wiki-lint.mjs';

const __filename = fileURLToPath(import.meta.url);
const RAW_TEXT_EXTS = new Set(['.md', '.txt', '.json', '.jsonl', '.csv', '.log', '.yaml', '.yml']);
const COUNTER_SIGNAL_RE =
  /(反例|失败|并非|例外|局限|开销|未实测|预测|假设|however|exception|counterexample|fail|overhead|untested|forecast|not always|unless|vs\b)/i;

function asArray(val) {
  if (Array.isArray(val)) return val.filter(Boolean).map((x) => String(x).trim()).filter(Boolean);
  if (typeof val === 'string' && val.trim()) return [val.trim()];
  return [];
}

export function splitPhysicalLines(fileContent) {
  const normalized = String(fileContent ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  if (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines;
}

export function formatNumberedLines(lines, startLine, endLine) {
  if (!Array.isArray(lines) || lines.length === 0) return [];
  const s = Math.max(1, startLine);
  const e = Math.min(lines.length, endLine);
  if (e < s) return [];
  const out = [];
  for (let ln = s; ln <= e; ln++) {
    const tag = `L${String(ln).padStart(4, '0')}`;
    out.push(`${tag}: ${lines[ln - 1]}`);
  }
  return out;
}

function listRawTextFiles(rawRoot) {
  if (!fs.existsSync(rawRoot)) return [];
  const out = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (RAW_TEXT_EXTS.has(path.extname(entry.name).toLowerCase())) out.push(full);
    }
  };
  walk(rawRoot);
  return out.sort();
}

function isInsideRootSubdir(rootDir, subDirName, targetRelPath) {
  const base = path.resolve(rootDir, subDirName);
  const resolved = path.resolve(rootDir, targetRelPath);
  const rel = path.relative(base, resolved);
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function collectSearchTerms(rootDir, frontmatter, body) {
  const termWeights = new Map(); // lowercase term -> { display, weight }
  const addTerm = (rawTerm, weight) => {
    const t = String(rawTerm ?? '').trim();
    if (t.length < 2) return;
    const key = t.toLowerCase();
    if (['entity', 'conclusion', 'synthesis', 'raw', 'solid', 'true', 'false'].includes(key)) return;
    const prev = termWeights.get(key);
    if (!prev || weight > prev.weight) {
      termWeights.set(key, { display: t, weight });
    }
  };

  const relatedEntitySlugs = new Set();
  for (const rawEnt of asArray(frontmatter.related_entities)) {
    const normEnt = normalizeCardId(rawEnt); // e.g. entity/cook-pipeline
    const slug = normEnt.replace(/^entity\//, '');
    if (!slug) continue;
    relatedEntitySlugs.add(slug.toLowerCase());
    addTerm(slug, 4);
    for (const tok of slug.split(/[-_./]+/)) {
      if (tok.length >= 3) addTerm(tok, 2);
    }

    const entFile = path.join(rootDir, `${normEnt}.md`);
    if (fs.existsSync(entFile)) {
      const entContent = fs.readFileSync(entFile, 'utf8');
      const entParsed = parseFrontmatter(entContent);
      if (entParsed) {
        for (const alias of asArray(entParsed.frontmatter.aliases)) addTerm(alias, 4);
        const headingMatch = entParsed.body.match(/^#\s+(.+)$/m);
        if (headingMatch) {
          const heading = headingMatch[1].trim();
          addTerm(heading, 4);
          for (const part of heading.split(/[()（）/｜|]+/)) {
            const clean = part.trim();
            if (clean.length >= 2) addTerm(clean, 3);
          }
        }
      }
    }
  }

  // Load canonical-terms.json if present
  const canonicalPath = path.join(rootDir, 'canonical-terms.json');
  const cardTextLower = `${frontmatter.claim || ''}\n${body || ''}`.toLowerCase();
  if (fs.existsSync(canonicalPath)) {
    try {
      const ct = JSON.parse(fs.readFileSync(canonicalPath, 'utf8'));
      for (const entry of ct.terms || []) {
        const canon = String(entry.canonical || '').trim();
        const isRelated = relatedEntitySlugs.has(canon.toLowerCase());
        const candidates = [canon, entry.display, ...(entry.aliases || [])]
          .filter(Boolean)
          .map((s) => String(s).trim());
        const mentionedInCard = candidates.some(
          (c) => c.length >= 2 && cardTextLower.includes(c.toLowerCase()),
        );
        if (isRelated || mentionedInCard) {
          const w = isRelated ? 4 : 3;
          for (const c of candidates) {
            addTerm(c, w);
            for (const sub of c.split(/[()（）/]+/)) {
              if (sub.trim().length >= 2) addTerm(sub.trim(), w - 1);
            }
          }
        }
      }
    } catch {
      // ignore malformed canonical-terms.json
    }
  }

  // Extract technical identifiers / flags / years from claim
  const claimStr = String(frontmatter.claim || '');
  const asciiMatches = claimStr.match(/[A-Za-z0-9_./-]{3,}/g) || [];
  for (const m of asciiMatches) addTerm(m, 3);

  return [...termWeights.entries()].map(([lower, info]) => ({
    lower,
    display: info.display,
    weight: info.weight,
  }));
}

function buildUncitedCandidates(rootDir, citedLineRangesByPath, citedRawPaths, searchTerms) {
  const rawRoot = path.join(rootDir, 'raw');
  const allRawFiles = listRawTextFiles(rawRoot);
  const candidates = [];
  const representedUncitedFiles = new Set();

  const isLineCited = (rawPath, ln) => {
    const ranges = citedLineRangesByPath.get(rawPath);
    if (!ranges) return false;
    return ranges.some(([s, e]) => ln >= s && ln <= e);
  };

  for (const full of allRawFiles) {
    const rawPath = path.relative(rootDir, full).replace(/\\/g, '/');
    const content = fs.readFileSync(full, 'utf8');
    const lines = splitPhysicalLines(content);
    if (lines.length === 0) continue;

    const isUncitedFile = !citedRawPaths.has(rawPath);
    const hitLines = [];

    for (let idx = 0; idx < lines.length; idx++) {
      const ln = idx + 1;
      if (isLineCited(rawPath, ln)) continue;
      const lineLower = lines[idx].toLowerCase();
      const matched = [];
      let lineWeight = 0;
      for (const term of searchTerms) {
        if (lineLower.includes(term.lower)) {
          matched.push(term.display);
          lineWeight += term.weight;
        }
      }
      if (lineWeight > 0) {
        if (COUNTER_SIGNAL_RE.test(lines[idx])) lineWeight += 3;
        hitLines.push({ ln, lineWeight, matched });
      }
    }

    if (hitLines.length === 0) continue;

    // Group nearby hit lines into non-overlapping uncited windows (±5 lines, max 25 lines)
    const rawWindows = [];
    for (const h of hitLines) {
      let winStart = Math.max(1, h.ln - 4);
      let winEnd = Math.min(lines.length, h.ln + 4);
      // Trim window edges if they collide with already-cited spans in the same file
      while (winStart < h.ln && isLineCited(rawPath, winStart)) winStart += 1;
      while (winEnd > h.ln && isLineCited(rawPath, winEnd)) winEnd -= 1;

      const prev = rawWindows[rawWindows.length - 1];
      if (prev && winStart <= prev.endLine + 2 && prev.endLine - prev.startLine < 24) {
        prev.endLine = Math.min(lines.length, Math.max(prev.endLine, winEnd));
        prev.score += h.lineWeight;
        for (const m of h.matched) prev.matchedSet.add(m);
      } else {
        rawWindows.push({
          startLine: winStart,
          endLine: winEnd,
          score: h.lineWeight,
          matchedSet: new Set(h.matched),
        });
      }
    }

    for (const w of rawWindows) {
      if (isUncitedFile) representedUncitedFiles.add(rawPath);
      const sliceText = lines.slice(w.startLine - 1, w.endLine).join('\n');
      const counterBonus = COUNTER_SIGNAL_RE.test(sliceText) ? 5 : 0;
      candidates.push({
        raw_path: rawPath,
        start_line: w.startLine,
        end_line: w.endLine,
        source_span: `${rawPath}#L${w.startLine}-L${w.endLine}`,
        is_uncited_file: isUncitedFile,
        matched_terms: [...w.matchedSet].slice(0, 8),
        numbered_lines: formatNumberedLines(lines, w.startLine, w.endLine),
        verbatim_text: sliceText,
        _rank: (isUncitedFile ? 100 : 0) + w.score + counterBonus,
      });
    }
  }

  candidates.sort((a, b) => {
    if (b._rank !== a._rank) return b._rank - a._rank;
    if (a.raw_path !== b.raw_path) return a.raw_path.localeCompare(b.raw_path);
    return a.start_line - b.start_line;
  });

  const selected = candidates.slice(0, 15);

  // Fallback for compact/synthetic repos: ensure completely uncited raw/** files are visible if slots < 15
  if (selected.length < 15) {
    for (const full of allRawFiles) {
      if (selected.length >= 15) break;
      const rawPath = path.relative(rootDir, full).replace(/\\/g, '/');
      if (citedRawPaths.has(rawPath) || representedUncitedFiles.has(rawPath)) continue;
      const lines = splitPhysicalLines(fs.readFileSync(full, 'utf8'));
      if (lines.length === 0) continue;
      const endLine = Math.min(lines.length, 30);
      selected.push({
        raw_path: rawPath,
        start_line: 1,
        end_line: endLine,
        source_span: `${rawPath}#L1-L${endLine}`,
        is_uncited_file: true,
        matched_terms: [],
        numbered_lines: formatNumberedLines(lines, 1, endLine),
        verbatim_text: lines.slice(0, endLine).join('\n'),
        _rank: 1,
      });
    }
  }

  return selected.map(({ _rank, ...rest }) => rest);
}

export function prepareDocket(rootDir, cardRelPath) {
  const resolvedRoot = path.resolve(rootDir);
  let normId = normalizeCardId(cardRelPath);
  if (!normId.includes('/') && fs.existsSync(path.join(resolvedRoot, 'conclusion', `${normId}.md`))) {
    normId = `conclusion/${normId}`;
  }
  const normRelPath = `${normId}.md`;
  const fullCardPath = path.resolve(resolvedRoot, normRelPath);

  if (!fs.existsSync(fullCardPath) || !fs.statSync(fullCardPath).isFile()) {
    throw new Error(`Card file not found: ${normRelPath} (under ${resolvedRoot})`);
  }

  const rawCardContent = fs.readFileSync(fullCardPath, 'utf8');
  const parsed = parseFrontmatter(rawCardContent);
  if (!parsed) {
    throw new Error(`Card file lacks valid YAML frontmatter: ${normRelPath}`);
  }

  // Status-quo blindfold: scrub status to "UNDER_TRIAL"
  const scrubbedFrontmatter = {
    ...parsed.frontmatter,
    status: 'UNDER_TRIAL',
  };

  const citedEvidence = [];
  const docketAnomalies = [];
  const citedLineRangesByPath = new Map();
  const citedRawPaths = new Set();

  const evidenceList = asArray(parsed.frontmatter.evidence_sources);
  for (const rawEntry of evidenceList) {
    const span = parseEvidenceSpan(rawEntry);
    if (
      !span ||
      !span.rawPath ||
      !span.rawPath.startsWith('raw/') ||
      span.rawPath.split('/').includes('..') ||
      !isInsideRootSubdir(resolvedRoot, 'raw', span.rawPath)
    ) {
      docketAnomalies.push({
        code: 'MISSING_RAW_FILE',
        raw_entry: rawEntry,
        raw_path: span?.rawPath || '',
        total_lines: 0,
        message: `Invalid or non-raw evidence path: "${rawEntry}"`,
      });
      citedEvidence.push({
        raw_entry: rawEntry,
        raw_path: span?.rawPath || '',
        canonical_span: null,
        start_line: span?.startLine ?? null,
        end_line: span?.endLine ?? null,
        total_lines: 0,
        valid_span: false,
        anomaly: 'MISSING_RAW_FILE',
        fragment_sha256: null,
        verbatim_text: null,
        numbered_lines: [],
        context_range: null,
        context_numbered_lines: [],
      });
      continue;
    }

    const fullRawPath = path.resolve(resolvedRoot, span.rawPath);
    if (!fs.existsSync(fullRawPath) || !fs.statSync(fullRawPath).isFile()) {
      docketAnomalies.push({
        code: 'MISSING_RAW_FILE',
        raw_entry: rawEntry,
        raw_path: span.rawPath,
        total_lines: 0,
        message: `Referenced raw/ file does not exist on disk: ${span.rawPath}`,
      });
      citedEvidence.push({
        raw_entry: rawEntry,
        raw_path: span.rawPath,
        canonical_span: null,
        start_line: span.startLine,
        end_line: span.endLine,
        total_lines: 0,
        valid_span: false,
        anomaly: 'MISSING_RAW_FILE',
        fragment_sha256: null,
        verbatim_text: null,
        numbered_lines: [],
        context_range: null,
        context_numbered_lines: [],
      });
      continue;
    }

    const rawContent = fs.readFileSync(fullRawPath, 'utf8');
    const lines = splitPhysicalLines(rawContent);
    const totalLines = lines.length;
    citedRawPaths.add(span.rawPath);

    if (span.startLine === null || span.endLine === null) {
      const capEnd = Math.min(totalLines, 250);
      const availNumbered = formatNumberedLines(lines, 1, capEnd);
      docketAnomalies.push({
        code: 'MISSING_LINE_ANCHOR',
        raw_entry: rawEntry,
        raw_path: span.rawPath,
        total_lines: totalLines,
        message: `Missing #La-Lb line anchor on ${span.rawPath} (attached lines 1..${capEnd} of ${totalLines} for re-anchoring or indictment).`,
      });
      citedEvidence.push({
        raw_entry: rawEntry,
        raw_path: span.rawPath,
        canonical_span: null,
        start_line: null,
        end_line: null,
        total_lines: totalLines,
        valid_span: false,
        anomaly: 'MISSING_LINE_ANCHOR',
        fragment_sha256: null,
        verbatim_text: lines.slice(0, capEnd).join('\n'),
        numbered_lines: availNumbered,
        context_range: { start_line: 1, end_line: capEnd },
        context_numbered_lines: availNumbered,
      });
      continue;
    }

    if (span.startLine < 1 || span.endLine < span.startLine || span.endLine > totalLines) {
      const capEnd = Math.min(totalLines, 250);
      const availNumbered = formatNumberedLines(lines, 1, capEnd);
      docketAnomalies.push({
        code: 'OUT_OF_RANGE_LINE_ANCHOR',
        raw_entry: rawEntry,
        raw_path: span.rawPath,
        start_line: span.startLine,
        end_line: span.endLine,
        total_lines: totalLines,
        message: `Cited span #L${span.startLine}-L${span.endLine} is out of range for ${span.rawPath} (1..${totalLines}); attached lines 1..${capEnd} for re-anchoring or indictment.`,
      });
      citedEvidence.push({
        raw_entry: rawEntry,
        raw_path: span.rawPath,
        canonical_span: null,
        start_line: span.startLine,
        end_line: span.endLine,
        total_lines: totalLines,
        valid_span: false,
        anomaly: 'OUT_OF_RANGE_LINE_ANCHOR',
        fragment_sha256: null,
        verbatim_text: lines.slice(0, capEnd).join('\n'),
        numbered_lines: availNumbered,
        context_range: { start_line: 1, end_line: capEnd },
        context_numbered_lines: availNumbered,
      });
      continue;
    }

    // Valid span a..b
    if (!citedLineRangesByPath.has(span.rawPath)) citedLineRangesByPath.set(span.rawPath, []);
    citedLineRangesByPath.get(span.rawPath).push([span.startLine, span.endLine]);

    const sha256 = computeFragmentSha256(rawContent, span.startLine, span.endLine);
    const ctxStart = Math.max(1, span.startLine - 30);
    const ctxEnd = Math.min(totalLines, span.endLine + 30);

    citedEvidence.push({
      raw_entry: rawEntry,
      raw_path: span.rawPath,
      canonical_span: span.canonicalSpan,
      start_line: span.startLine,
      end_line: span.endLine,
      total_lines: totalLines,
      valid_span: true,
      anomaly: null,
      fragment_sha256: sha256,
      verbatim_text: lines.slice(span.startLine - 1, span.endLine).join('\n'),
      numbered_lines: formatNumberedLines(lines, span.startLine, span.endLine),
      context_range: { start_line: ctxStart, end_line: ctxEnd },
      context_numbered_lines: formatNumberedLines(lines, ctxStart, ctxEnd),
    });
  }

  const searchTerms = collectSearchTerms(resolvedRoot, parsed.frontmatter, parsed.body);
  const uncitedRawCandidates = buildUncitedCandidates(
    resolvedRoot,
    citedLineRangesByPath,
    citedRawPaths,
    searchTerms,
  );

  return {
    docket_version: '2.0.0',
    card_id: normId,
    card_rel_path: normRelPath,
    scrubbed_frontmatter: scrubbedFrontmatter,
    body: parsed.body,
    cited_evidence: citedEvidence,
    uncited_raw_candidates: uncitedRawCandidates,
    docket_anomalies: docketAnomalies,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const argv = process.argv.slice(2);
  let rootDir = path.resolve(process.cwd());
  let cardRelPath = null;
  let outPath = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--root' && argv[i + 1]) rootDir = path.resolve(argv[++i]);
    else if (arg === '--card' && argv[i + 1]) cardRelPath = argv[++i];
    else if (arg === '--out' && argv[i + 1]) outPath = path.resolve(argv[++i]);
  }

  if (!cardRelPath) {
    console.error(
      'Usage: node skills/wiki-debate-tribunal/scripts/prepare-docket.mjs --root <dir> --card <conclusion/slug.md> [--out <docket.json>]',
    );
    process.exit(1);
  }

  try {
    const docket = prepareDocket(rootDir, cardRelPath);
    const jsonText = JSON.stringify(docket, null, 2) + '\n';
    if (outPath) {
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, jsonText, 'utf8');
      console.log(
        `[DOCKET-READY] card=${docket.card_id} status=${docket.scrubbed_frontmatter.status} cited=${docket.cited_evidence.length} uncited=${docket.uncited_raw_candidates.length} anomalies=${docket.docket_anomalies.length} -> ${outPath}`,
      );
    } else {
      process.stdout.write(jsonText);
    }
    process.exit(0);
  } catch (err) {
    console.error(`[DOCKET-ERROR] ${err.message || String(err)}`);
    process.exit(1);
  }
}
