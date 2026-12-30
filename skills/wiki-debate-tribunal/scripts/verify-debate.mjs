#!/usr/bin/env node
/**
 * 3-Seat Pro-Forum Debate Tribunal — Deterministic Quote, Session, Veto & M1 Mutation Verifier (0 LLM)
 *
 * Modes:
 *   1. --verify-briefs --root <dir> --docket <f> --counsel <f> --prosecutor <f> [--rebuttal <f>]
 *   2. --verify-full   --root <dir> --docket <f> --counsel <f> --prosecutor <f> [--rebuttal <f>] --verdict <f>
 *   3. --audit-repo    --root <dir> [--strict-calibration]
 *   4. --self-test     (executes all 10 M1 negative fault mutations M1.1..M1.10 in temp sandboxes)
 */

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AUXILIARY_STATUSES,
  TRUTH_CORE_STATUSES,
  computeFragmentSha256,
  normalizeCardId,
  parseEvidenceSpan,
  parseFrontmatter,
  runWikiLint,
} from '../../../bin/wiki-lint.mjs';
import { runVerifyRdf } from '../../../bin/query-ontology.mjs';
import { buildOntologyModel, emitRdfArtifacts } from '../../wiki-visualize/scripts/generate-ontology.mjs';

const __filename = fileURLToPath(import.meta.url);

const VALID_VERDICT_STATUSES = [...TRUTH_CORE_STATUSES, ...AUXILIARY_STATUSES];
const VALID_CONFIDENCE = ['fact', 'high-inference', 'hypothesis'];
const VALID_AGNOSTIC_REASONS = ['untested', 'forecast_hypothesis', 'contested_tie', 'insufficient_evidence'];
const VALID_REBUTTAL_ACTIONS = ['refute_with_quote', 'narrow_scope', 'concede_demotion_or_split'];
const REQUIRED_VECTORS = [
  'V1_CITATION_ENTAILMENT',
  'V2_OMITTED_COUNTEREVIDENCE',
  'V3_SCOPE_SUBJECT_INFLATION',
  'V4_FORECAST_AS_FACT',
  'V5_CIRCULAR_FALSIFIER',
];

function splitPhysicalLines(fileContent) {
  const normalized = String(fileContent ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  if (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines;
}

/**
 * Normalizes \r\n -> \n and trims leading/trailing spaces on each line only.
 * Never collapses internal words, punctuation, or word order—paraphrasing/fabrication always fails.
 */
export function normalizeWs(text) {
  return String(text ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();
}

function isInsideRawDir(rootDir, rawRelPath) {
  const rawBase = path.resolve(rootDir, 'raw');
  const full = path.resolve(rootDir, rawRelPath);
  const rel = path.relative(rawBase, full);
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel);
}

export function verifySpanOnDisk(rootDir, sourceSpan) {
  const resolvedRoot = path.resolve(rootDir);
  const span = parseEvidenceSpan(sourceSpan);
  if (
    !span ||
    !span.rawPath ||
    !span.rawPath.startsWith('raw/') ||
    span.rawPath.split('/').includes('..') ||
    !isInsideRawDir(resolvedRoot, span.rawPath)
  ) {
    return {
      ok: false,
      code: 'CON-08',
      reason: `Invalid raw/ path in source_span "${sourceSpan}"`,
    };
  }
  if (span.startLine === null || span.endLine === null) {
    return {
      ok: false,
      code: 'CON-08',
      reason: `Missing #La-Lb line range in source_span "${sourceSpan}"`,
    };
  }

  const fullPath = path.resolve(resolvedRoot, span.rawPath);
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    return {
      ok: false,
      code: 'CON-08',
      reason: `Referenced raw/ file not found on disk: ${span.rawPath}`,
    };
  }

  const content = fs.readFileSync(fullPath, 'utf8');
  const lines = splitPhysicalLines(content);
  if (span.startLine < 1 || span.endLine < span.startLine || span.endLine > lines.length) {
    return {
      ok: false,
      code: 'CON-08',
      reason: `Line range ${span.canonicalSpan} out of bounds (1..${lines.length})`,
    };
  }

  return {
    ok: true,
    canonicalSpan: span.canonicalSpan,
    rawPath: span.rawPath,
    startLine: span.startLine,
    endLine: span.endLine,
    totalLines: lines.length,
    lines,
    sha256: computeFragmentSha256(content, span.startLine, span.endLine),
  };
}

export function verifyQuoteOnDisk(rootDir, sourceSpan, verbatimQuote) {
  const spanCheck = verifySpanOnDisk(rootDir, sourceSpan);
  if (!spanCheck.ok) {
    return {
      ok: false,
      code: 'MISTRIAL_QUOTE_MISMATCH',
      reason: spanCheck.reason,
    };
  }

  const rawQuote = String(verbatimQuote ?? '');
  const normQuote = normalizeWs(rawQuote);
  if (!normQuote) {
    return {
      ok: false,
      code: 'MISTRIAL_QUOTE_MISMATCH',
      reason: `Empty verbatim_quote for ${spanCheck.canonicalSpan}`,
    };
  }

  const sliceText = spanCheck.lines.slice(spanCheck.startLine - 1, spanCheck.endLine).join('\n');
  const normSlice = normalizeWs(sliceText);

  // Also tolerate verbatim docket line prefix "L0012: " if every line in the quote carried it
  const quoteLines = rawQuote.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim().split('\n');
  const allHaveDocketPrefix = quoteLines.length > 0 && quoteLines.every((l) => /^L\d{4,}:\s?/.test(l.trim()));
  const strippedDocketQuote = allHaveDocketPrefix
    ? normalizeWs(quoteLines.map((l) => l.trim().replace(/^L\d{4,}:\s?/, '')).join('\n'))
    : '';

  const matched =
    normSlice.includes(normQuote) ||
    (strippedDocketQuote.length > 0 && normSlice.includes(strippedDocketQuote));

  if (!matched) {
    return {
      ok: false,
      code: 'MISTRIAL_QUOTE_MISMATCH',
      reason: `verbatim_quote is not an exact substring of ${spanCheck.canonicalSpan} on disk`,
    };
  }

  return {
    ok: true,
    canonicalSpan: spanCheck.canonicalSpan,
    rawPath: spanCheck.rawPath,
    startLine: spanCheck.startLine,
    endLine: spanCheck.endLine,
    sha256: spanCheck.sha256,
  };
}

export function verifyDebateBundle({
  rootDir,
  docket = null,
  counselBrief,
  prosecutorBrief,
  counselRebuttal = null,
  judgeVerdict = null,
}) {
  const errors = [];
  const warnings = [];
  const addError = (code, seat, msg) => errors.push({ code, seat, msg });

  if (!counselBrief || typeof counselBrief !== 'object') {
    addError('INVALID_BRIEF', 'counsel', 'Missing or invalid counselBrief JSON object');
  }
  if (!prosecutorBrief || typeof prosecutorBrief !== 'object') {
    addError('INVALID_BRIEF', 'prosecutor', 'Missing or invalid prosecutorBrief JSON object');
  }
  if (errors.length > 0) return { ok: false, errors, warnings };

  // 1. Session collision checks (Counsel vs Prosecutor)
  const counselId = typeof counselBrief.counsel_run_id === 'string' ? counselBrief.counsel_run_id.trim() : '';
  const prosecutorId =
    typeof prosecutorBrief.prosecutor_run_id === 'string' ? prosecutorBrief.prosecutor_run_id.trim() : '';

  if (!counselId || !prosecutorId) {
    addError(
      'DEBATE-SESSION-COLLISION',
      'session',
      'counsel_run_id and prosecutor_run_id must both be non-empty strings',
    );
  } else if (counselId === prosecutorId) {
    addError(
      'DEBATE-SESSION-COLLISION',
      'session',
      `Session ID collision between Counsel and Prosecutor ("${counselId}")`,
    );
  }

  if (docket?.card_id) {
    const expectedCard = normalizeCardId(docket.card_id);
    if (counselBrief.target_card && normalizeCardId(counselBrief.target_card) !== expectedCard) {
      addError(
        'TARGET_CARD_MISMATCH',
        'counsel',
        `counselBrief.target_card ("${counselBrief.target_card}") != docket.card_id ("${expectedCard}")`,
      );
    }
    if (prosecutorBrief.target_card && normalizeCardId(prosecutorBrief.target_card) !== expectedCard) {
      addError(
        'TARGET_CARD_MISMATCH',
        'prosecutor',
        `prosecutorBrief.target_card ("${prosecutorBrief.target_card}") != docket.card_id ("${expectedCard}")`,
      );
    }
  }

  // 2. Counsel entailment_map quote verification
  if (!Array.isArray(counselBrief.entailment_map)) {
    addError('MISTRIAL_QUOTE_MISMATCH', 'counsel', 'counselBrief.entailment_map must be an array');
  } else {
    if (
      counselBrief.entailment_map.length === 0 &&
      TRUTH_CORE_STATUSES.includes(counselBrief.recommended_status)
    ) {
      addError(
        'MISTRIAL_QUOTE_MISMATCH',
        'counsel',
        `Counsel recommending ${counselBrief.recommended_status} must supply >= 1 verified quote in entailment_map`,
      );
    }
    counselBrief.entailment_map.forEach((item, idx) => {
      const q = verifyQuoteOnDisk(rootDir, item?.source_span, item?.verbatim_quote);
      if (!q.ok) {
        addError('MISTRIAL_QUOTE_MISMATCH', 'counsel', `entailment_map[${idx}]: ${q.reason}`);
      }
    });
  }

  // 3. Prosecutor 5-vector check + indictment quote verification
  if (!prosecutorBrief.vector_checks || typeof prosecutorBrief.vector_checks !== 'object') {
    addError('MISSING_VECTOR_AUDIT', 'prosecutor', 'prosecutorBrief.vector_checks object is required');
  } else {
    for (const vec of REQUIRED_VECTORS) {
      if (typeof prosecutorBrief.vector_checks[vec] !== 'string' || !prosecutorBrief.vector_checks[vec].trim()) {
        addError('MISSING_VECTOR_AUDIT', 'prosecutor', `Missing mandatory Prosecutor audit vector ${vec}`);
      }
    }
  }

  if (!Array.isArray(prosecutorBrief.indictments)) {
    addError('INVALID_BRIEF', 'prosecutor', 'prosecutorBrief.indictments must be an array');
  } else {
    prosecutorBrief.indictments.forEach((ind, idx) => {
      if (!['fatal', 'scope_leak'].includes(ind?.severity)) {
        addError(
          'INVALID_BRIEF',
          'prosecutor',
          `indictments[${idx}] invalid severity "${ind?.severity}" (expected "fatal" | "scope_leak")`,
        );
      }
      const q = verifyQuoteOnDisk(rootDir, ind?.source_span, ind?.verbatim_quote);
      if (!q.ok) {
        addError('MISTRIAL_QUOTE_MISMATCH', 'prosecutor', `indictments[${idx}] (${ind?.id || idx}): ${q.reason}`);
      }
    });
  }

  // 4. Rebuttal verification (optional)
  const validQuoteRefutations = new Set(); // indictment_ids refuted with a verified disk quote
  const narrowScopeResponses = new Set(); // indictment_ids answered with narrow_scope
  if (counselRebuttal !== null && counselRebuttal !== undefined) {
    const rebId =
      typeof counselRebuttal.counsel_run_id === 'string' ? counselRebuttal.counsel_run_id.trim() : '';
    if (rebId && rebId === prosecutorId) {
      addError(
        'DEBATE-SESSION-COLLISION',
        'rebuttal',
        `counselRebuttal.counsel_run_id collides with prosecutor_run_id ("${rebId}")`,
      );
    }
    if (!Array.isArray(counselRebuttal.responses)) {
      addError('INVALID_BRIEF', 'rebuttal', 'counselRebuttal.responses must be an array');
    } else {
      counselRebuttal.responses.forEach((resp, idx) => {
        if (!VALID_REBUTTAL_ACTIONS.includes(resp?.action)) {
          addError(
            'INVALID_BRIEF',
            'rebuttal',
            `responses[${idx}] invalid action "${resp?.action}"`,
          );
          return;
        }
        if (resp.action === 'refute_with_quote') {
          const q = verifyQuoteOnDisk(rootDir, resp.source_span, resp.verbatim_quote);
          if (!q.ok) {
            addError(
              'MISTRIAL_QUOTE_MISMATCH',
              'rebuttal',
              `responses[${idx}] (${resp.indictment_id || idx}): ${q.reason}`,
            );
          } else if (resp.indictment_id) {
            validQuoteRefutations.add(String(resp.indictment_id));
          }
        } else {
          if (resp.action === 'narrow_scope' && resp.indictment_id) {
            narrowScopeResponses.add(String(resp.indictment_id));
          }
          if (resp.source_span || resp.verbatim_quote) {
            const q = verifyQuoteOnDisk(rootDir, resp.source_span, resp.verbatim_quote);
            if (!q.ok) {
              addError(
                'MISTRIAL_QUOTE_MISMATCH',
                'rebuttal',
                `responses[${idx}] optional quote failed verification: ${q.reason}`,
              );
            }
          }
        }
      });
    }
  }

  // 5. Full Verdict checks (when judgeVerdict is supplied)
  if (judgeVerdict !== null && judgeVerdict !== undefined) {
    if (typeof judgeVerdict !== 'object') {
      addError('INVALID_VERDICT', 'judge', 'judgeVerdict must be a JSON object');
      return { ok: false, errors, warnings };
    }

    const judgeId = typeof judgeVerdict.judge_run_id === 'string' ? judgeVerdict.judge_run_id.trim() : '';
    const rebId =
      typeof counselRebuttal?.counsel_run_id === 'string' ? counselRebuttal.counsel_run_id.trim() : '';
    if (!counselId || !prosecutorId || !judgeId || new Set([counselId, prosecutorId, judgeId]).size !== 3) {
      addError(
        'DEBATE-SESSION-COLLISION',
        'judge',
        `counsel_run_id ("${counselId}"), prosecutor_run_id ("${prosecutorId}"), and judge_run_id ("${judgeId}") must all be non-empty and pairwise distinct`,
      );
    } else if (rebId && rebId === judgeId) {
      addError(
        'DEBATE-SESSION-COLLISION',
        'judge',
        `counselRebuttal.counsel_run_id ("${rebId}") collides with judge_run_id`,
      );
    }

    if (docket?.card_id && judgeVerdict.target_card) {
      if (normalizeCardId(judgeVerdict.target_card) !== normalizeCardId(docket.card_id)) {
        addError(
          'TARGET_CARD_MISMATCH',
          'judge',
          `judgeVerdict.target_card ("${judgeVerdict.target_card}") != docket.card_id ("${docket.card_id}")`,
        );
      }
    }

    const vStatus = judgeVerdict.verdict_status;
    if (!VALID_VERDICT_STATUSES.includes(vStatus)) {
      addError(
        'CON-03',
        'judge',
        `Invalid verdict_status "${vStatus}" (allowed: ${VALID_VERDICT_STATUSES.join(', ')})`,
      );
    }
    if (!VALID_CONFIDENCE.includes(judgeVerdict.confidence)) {
      addError(
        'CON-06',
        'judge',
        `Invalid confidence "${judgeVerdict.confidence}" (allowed: ${VALID_CONFIDENCE.join(', ')})`,
      );
    }
    if (typeof judgeVerdict.final_claim !== 'string' || judgeVerdict.final_claim.trim().length < 5) {
      addError('CON-02', 'judge', 'judgeVerdict.final_claim must be >= 5 characters');
    }
    if (typeof judgeVerdict.scope_boundary !== 'string' || judgeVerdict.scope_boundary.trim().length < 10) {
      addError('CON-09', 'judge', 'judgeVerdict.scope_boundary must be >= 10 characters');
    }
    if (
      typeof judgeVerdict.falsification_condition !== 'string' ||
      judgeVerdict.falsification_condition.trim().length < 10
    ) {
      addError('CON-04', 'judge', 'judgeVerdict.falsification_condition must be >= 10 characters');
    }
    if (
      typeof judgeVerdict.strongest_dissent !== 'string' ||
      judgeVerdict.strongest_dissent.trim().length < 10
    ) {
      addError('CON-05', 'judge', 'judgeVerdict.strongest_dissent must be >= 10 characters');
    }

    // Verified evidence spans must exist on disk with valid line bounds
    if (!Array.isArray(judgeVerdict.verified_evidence_spans) || judgeVerdict.verified_evidence_spans.length === 0) {
      addError('CON-08', 'judge', 'judgeVerdict.verified_evidence_spans must be a non-empty array');
    } else {
      judgeVerdict.verified_evidence_spans.forEach((sp, idx) => {
        const sc = verifySpanOnDisk(rootDir, sp);
        if (!sc.ok) {
          addError('CON-08', 'judge', `verified_evidence_spans[${idx}]: ${sc.reason}`);
        }
      });
    }

    // One-Counterexample Veto Check (VETO_VIOLATION)
    const survivingFatal = Array.isArray(judgeVerdict.surviving_fatal_indictments)
      ? judgeVerdict.surviving_fatal_indictments.filter(Boolean)
      : [];

    if (survivingFatal.length > 0 && vStatus === 'verified') {
      addError(
        'VETO_VIOLATION',
        'judge',
        `Law 2 One-Counterexample Veto violated: verdict_status cannot be "verified" with surviving_fatal_indictments=[${survivingFatal.join(', ')}]`,
      );
    }

    const fatalIndictments = (prosecutorBrief.indictments || []).filter((ind) => ind?.severity === 'fatal');
    for (let idx = 0; idx < fatalIndictments.length; idx++) {
      const ind = fatalIndictments[idx];
      const indId = String(ind.id ?? `fatal-${idx}`);
      const refutedByValidQuote = Boolean(ind.id) && validQuoteRefutations.has(indId);
      const narrowedOutOfVerified =
        Boolean(ind.id) && narrowScopeResponses.has(indId) && vStatus !== 'verified';
      if (!refutedByValidQuote && !narrowedOutOfVerified && vStatus === 'verified') {
        addError(
          'VETO_VIOLATION',
          'judge',
          `Law 2 One-Counterexample Veto violated: Prosecutor fatal indictment "${indId}" was not refuted with a verified quote, forbidding verdict_status="verified"`,
        );
      }
    }

    // ONTO-08 verdict consistency
    if ((vStatus === 'verified' || vStatus === 'conditional') && judgeVerdict.confidence === 'hypothesis') {
      addError(
        'ONTO-08',
        'judge',
        `ONTO-08 violation: confidence="hypothesis" is forbidden on verdict_status="${vStatus}"`,
      );
    }
    if (vStatus === 'refuted') {
      if (typeof judgeVerdict.counterexample !== 'string' || judgeVerdict.counterexample.trim().length < 10) {
        addError('ONTO-08', 'judge', 'ONTO-08 violation: verdict_status="refuted" requires counterexample (>= 10 chars)');
      }
    }
    if (vStatus === 'agnostic') {
      if (!VALID_AGNOSTIC_REASONS.includes(judgeVerdict.agnostic_reason)) {
        addError(
          'ONTO-08',
          'judge',
          `ONTO-08 violation: verdict_status="agnostic" requires valid agnostic_reason (${VALID_AGNOSTIC_REASONS.join(' | ')})`,
        );
      }
      if (typeof judgeVerdict.decisive_test !== 'string' || judgeVerdict.decisive_test.trim().length < 10) {
        addError('ONTO-08', 'judge', 'ONTO-08 violation: verdict_status="agnostic" requires decisive_test (>= 10 chars)');
      }
    }

    // Optional split_auxiliary check
    if (judgeVerdict.split_auxiliary !== null && judgeVerdict.split_auxiliary !== undefined) {
      const sp = judgeVerdict.split_auxiliary;
      if (!TRUTH_CORE_STATUSES.includes(vStatus)) {
        addError(
          'INVALID_SPLIT_VERDICT',
          'judge',
          `split_auxiliary is only valid when main card verdict_status is in Truth Core (got "${vStatus}")`,
        );
      }
      if (!AUXILIARY_STATUSES.includes(sp?.status) || !AUXILIARY_STATUSES.includes(sp?.slug_suffix)) {
        addError(
          'ONTO-08',
          'judge',
          `split_auxiliary.status ("${sp?.status}") and slug_suffix ("${sp?.slug_suffix}") must be "refuted" or "agnostic"`,
        );
      } else if (sp.status !== sp.slug_suffix) {
        addError(
          'ONTO-08',
          'judge',
          `split_auxiliary.status ("${sp.status}") must match split_auxiliary.slug_suffix ("${sp.slug_suffix}")`,
        );
      }
      if (!VALID_CONFIDENCE.includes(sp?.confidence)) {
        addError('CON-06', 'judge', `split_auxiliary.confidence invalid ("${sp?.confidence}")`);
      }
      if (typeof sp?.claim !== 'string' || sp.claim.trim().length < 5) {
        addError('CON-02', 'judge', 'split_auxiliary.claim must be >= 5 characters');
      }
      if (typeof sp?.scope_boundary !== 'string' || sp.scope_boundary.trim().length < 10) {
        addError('CON-09', 'judge', 'split_auxiliary.scope_boundary must be >= 10 characters');
      }
      if (typeof sp?.falsification_condition !== 'string' || sp.falsification_condition.trim().length < 10) {
        addError('CON-04', 'judge', 'split_auxiliary.falsification_condition must be >= 10 characters');
      }
      if (typeof sp?.strongest_dissent !== 'string' || sp.strongest_dissent.trim().length < 10) {
        addError('CON-05', 'judge', 'split_auxiliary.strongest_dissent must be >= 10 characters');
      }
      if (!Array.isArray(sp?.evidence_spans) || sp.evidence_spans.length === 0) {
        addError('CON-08', 'judge', 'split_auxiliary.evidence_spans must be a non-empty array');
      } else {
        sp.evidence_spans.forEach((esp, idx) => {
          const sc = verifySpanOnDisk(rootDir, esp);
          if (!sc.ok) addError('CON-08', 'judge', `split_auxiliary.evidence_spans[${idx}]: ${sc.reason}`);
        });
      }
      if (sp?.status === 'refuted') {
        if (typeof sp.counterexample !== 'string' || sp.counterexample.trim().length < 10) {
          addError('ONTO-08', 'judge', 'split_auxiliary status="refuted" requires counterexample (>= 10 chars)');
        }
      } else if (sp?.status === 'agnostic') {
        if (!VALID_AGNOSTIC_REASONS.includes(sp.agnostic_reason)) {
          addError('ONTO-08', 'judge', 'split_auxiliary status="agnostic" requires valid agnostic_reason');
        }
        if (typeof sp.decisive_test !== 'string' || sp.decisive_test.trim().length < 10) {
          addError('ONTO-08', 'judge', 'split_auxiliary status="agnostic" requires decisive_test (>= 10 chars)');
        }
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
  };
}

export function auditRepoDebates(rootDir, { strictCalibration = false } = {}) {
  const resolvedRoot = path.resolve(rootDir);
  const lint = runWikiLint(resolvedRoot, { checkGitRaw: false, strictV2: true });
  const errors = [...lint.errors];
  const warnings = [...lint.warnings];

  // Verify every debates/*.md file directly as well
  const debatesDir = path.join(resolvedRoot, 'debates');
  let debateReceiptCount = 0;
  if (fs.existsSync(debatesDir)) {
    for (const f of fs.readdirSync(debatesDir).filter((x) => x.endsWith('.md')).sort()) {
      debateReceiptCount += 1;
      const rel = `debates/${f}`;
      const parsed = parseFrontmatter(fs.readFileSync(path.join(debatesDir, f), 'utf8'));
      if (!parsed) {
        errors.push({ file: rel, code: 'ONTO-07', msg: 'Missing YAML frontmatter in debate receipt' });
        continue;
      }
      const rfm = parsed.frontmatter;
      const cId = String(rfm.counsel_run_id || '').trim();
      const pId = String(rfm.prosecutor_run_id || '').trim();
      const jId = String(rfm.judge_run_id || '').trim();
      if (!cId || !pId || !jId || new Set([cId, pId, jId]).size !== 3) {
        errors.push({
          file: rel,
          code: 'DEBATE-SESSION-COLLISION',
          msg: `Receipt lacks 3 pairwise-distinct seat run IDs (${cId}, ${pId}, ${jId})`,
        });
      }
      if (!VALID_VERDICT_STATUSES.includes(rfm.verdict_status)) {
        errors.push({
          file: rel,
          code: 'ONTO-07',
          msg: `Receipt has invalid verdict_status "${rfm.verdict_status}"`,
        });
      }
    }
  }

  // Anti-rubber-stamp calibration check
  const activeConclusions = [...lint.cards.values()].filter(
    (c) => c.type === 'conclusion' && c.status !== 'archived',
  );
  const statusCounts = {
    verified: 0,
    conditional: 0,
    guard: 0,
    refuted: 0,
    agnostic: 0,
  };
  for (const c of activeConclusions) {
    if (c.status in statusCounts) statusCounts[c.status] += 1;
  }

  const nonVerifiedCount =
    statusCounts.conditional + statusCounts.guard + statusCounts.refuted + statusCounts.agnostic;
  const rubberStampSuspected =
    activeConclusions.length >= 5 &&
    statusCounts.verified === activeConclusions.length &&
    nonVerifiedCount === 0;

  if (rubberStampSuspected) {
    const msg = `RUBBER_STAMP_SUSPECTED: ${activeConclusions.length}/${activeConclusions.length} conclusions are status=verified with 0 conditional/guard/agnostic/refuted cards`;
    warnings.push({ file: 'conclusion/', code: 'RUBBER_STAMP_SUSPECTED', msg });
    if (strictCalibration) {
      errors.push({ file: 'conclusion/', code: 'RUBBER_STAMP_SUSPECTED', msg });
    }
  }

  return {
    ok: errors.length === 0,
    strictCalibration,
    activeConclusionCount: activeConclusions.length,
    debateReceiptCount,
    statusCounts,
    rubberStampSuspected,
    errors,
    warnings,
  };
}

function writeSandboxFiles(baseDir, files) {
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(baseDir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
}

function buildM1HealthyFixture() {
  const rawMain = [
    '# Primary Empirical Evidence',
    'Line 2: Under UTF-8 normalized inputs, bounded tree lookup runs in strict O(log N) time.',
    'Line 3: CI release gates must enforce SHACL non-assertion on auxiliary claims.',
  ].join('\n') + '\n';
  const rawCounter = [
    '# Reproducible Counterexample Log',
    'Line 2: Unconstrained streaming inputs triggered worst-case O(N) hash collisions in 14/20 runs.',
  ].join('\n') + '\n';

  const hashMain12 = computeFragmentSha256(rawMain, 1, 2);
  const hashMain23 = computeFragmentSha256(rawMain, 2, 3);
  const hashCounter12 = computeFragmentSha256(rawCounter, 1, 2);

  return {
    'ontology-schema.json': JSON.stringify({ schema_version: '2.0.0' }, null, 2),
    'bin/mock-gate.mjs': '// mock gate\n',
    'raw/main.md': rawMain,
    'raw/counter.md': rawCounter,
    'entity/e-core.md': `---
type: entity
category: concept
status: solid
created: 2026-12-29
updated: 2026-12-29
---
# Core Entity
### 定义
Core definition.
`,
    'entity/e-gate.md': `---
type: entity
category: tool
status: solid
created: 2026-12-29
updated: 2026-12-29
depends_on:
  - "[[entity/e-core]]"
---
# Gate Entity
### 定义
Gate definition.
`,
    'entity/e-aux.md': `---
type: entity
category: problem
status: solid
created: 2026-12-29
updated: 2026-12-29
---
# Aux Entity
### 定义
Aux definition.
`,
    'synthesis/s-m1.md': `---
type: synthesis
topic: "M1 Sandbox Synthesis"
entities:
  - "[[entity/e-core]]"
  - "[[entity/e-gate]]"
  - "[[entity/e-aux]]"
status: solid
updated: 2026-12-29
---
# Synthesis
`,
    'debates/c-bounded.md': `---
type: debate_receipt
target_card: "conclusion/c-bounded"
verdict_status: conditional
epistemic_zone: truth_core
counsel_run_id: "m1-counsel-01"
prosecutor_run_id: "m1-prosecutor-02"
judge_run_id: "m1-judge-03"
updated: 2026-12-29
---
# Sealed Receipt c-bounded
`,
    'debates/c-bounded--refuted.md': `---
type: debate_receipt
target_card: "conclusion/c-bounded--refuted"
verdict_status: refuted
epistemic_zone: auxiliary
counsel_run_id: "m1-counsel-01"
prosecutor_run_id: "m1-prosecutor-02"
judge_run_id: "m1-judge-03"
updated: 2026-12-29
---
# Sealed Receipt c-bounded--refuted
`,
    'debates/c-guard.md': `---
type: debate_receipt
target_card: "conclusion/c-guard"
verdict_status: guard
epistemic_zone: truth_core
counsel_run_id: "m1-counsel-11"
prosecutor_run_id: "m1-prosecutor-12"
judge_run_id: "m1-judge-13"
updated: 2026-12-29
---
# Sealed Receipt c-guard
`,
    'conclusion/c-bounded.md': `---
type: conclusion
claim: "受控 UTF-8 归一化输入下平衡检索保持严格对数级时间复杂度"
status: conditional
confidence: fact
scope_boundary: "UTF-8 normalized inputs on balanced tree index structures"
supersedes:
  - "[[conclusion/c-bounded--refuted]]"
evidence_sources:
  - "[[raw/main.md#L1-L2]]"
evidence_hashes:
  - "raw/main.md#L1-L2:${hashMain12}"
related_entities:
  - "[[entity/e-core]]"
falsification_condition: "当在相同受控边界内出现退化至线性复杂度的可复现样本时证伪"
strongest_dissent: "高并发写放大可能在大规模批量更新期间掩盖检索复杂度优势"
debate_ref: "debates/c-bounded.md"
updated: 2026-12-29
---
# Bounded Conditional Claim
`,
    'conclusion/c-bounded--refuted.md': `---
type: conclusion
claim: "无约束流式输入下哈希索引在所有对抗样本上恒定保持常数耗时"
status: refuted
confidence: fact
scope_boundary: "Unconstrained adversarial streaming inputs across all workloads"
counterexample: "raw/counter.md#L1-L2 记录了 14/20 轮对抗流式输入触发 O(N) 退化冲突"
lineage_parent: "conclusion/c-bounded"
superseded_by: "[[conclusion/c-bounded]]"
evidence_sources:
  - "[[raw/counter.md#L1-L2]]"
evidence_hashes:
  - "raw/counter.md#L1-L2:${hashCounter12}"
related_entities:
  - "[[entity/e-aux]]"
falsification_condition: "已被可复现对抗冲突日志证伪并封存于辅助账本"
strongest_dissent: "均匀随机负载下平均情况曾呈现接近常数延迟"
debate_ref: "debates/c-bounded--refuted.md"
updated: 2026-12-29
---
# Refuted Universal Claim
`,
    'conclusion/c-guard.md': `---
type: conclusion
claim: "发布流水线必须执行 SHACL 非断言门禁以阻断证伪结论污染主知识库"
status: guard
confidence: fact
scope_boundary: "All automated v2 ontology builds and CI verification pipelines"
depends_on:
  - "[[conclusion/c-bounded]]"
applies_to:
  - "repo:yuhang-openllmwiki"
enforced_by:
  - "bin/mock-gate.mjs"
evidence_sources:
  - "[[raw/main.md#L2-L3]]"
evidence_hashes:
  - "raw/main.md#L2-L3:${hashMain23}"
related_entities:
  - "[[entity/e-gate]]"
falsification_condition: "若底层图引擎具备编译期静态不可伪造分区类型证明则可免除脚本门禁"
strongest_dissent: "调用 pySHACL 校验会引入数百毫秒的构建耗时"
debate_ref: "debates/c-guard.md"
updated: 2026-12-29
---
# Guard Claim
`,
  };
}

function buildM1HealthyDebateBundle() {
  return {
    docket: { card_id: 'conclusion/c-bounded' },
    counselBrief: {
      counsel_run_id: 'm1-counsel-run-101',
      counsel_model: 'test-model',
      target_card: 'conclusion/c-bounded',
      proposed_claim: '受控 UTF-8 归一化输入下平衡检索保持严格对数级时间复杂度',
      epistemic_kind: 'conditional_rule',
      recommended_status: 'conditional',
      scope_boundary: 'UTF-8 normalized inputs on balanced tree index structures',
      falsification_condition: '当在相同受控边界内出现退化至线性复杂度的可复现样本时证伪',
      entailment_map: [
        {
          clause: 'Bounded tree lookup runs in O(log N)',
          source_span: 'raw/main.md#L2-L2',
          verbatim_quote: 'Under UTF-8 normalized inputs, bounded tree lookup runs in strict O(log N) time.',
        },
      ],
    },
    prosecutorBrief: {
      prosecutor_run_id: 'm1-prosecutor-run-102',
      prosecutor_model: 'test-model',
      target_card: 'conclusion/c-bounded',
      vector_checks: {
        V1_CITATION_ENTAILMENT: 'raw/main.md#L2-L2 directly entails bounded O(log N) claim.',
        V2_OMITTED_COUNTEREVIDENCE: 'raw/counter.md#L2-L2 shows unconstrained streaming O(N) degradation.',
        V3_SCOPE_SUBJECT_INFLATION: 'Unconstrained universal claim fails; must stay bounded.',
        V4_FORECAST_AS_FACT: 'Empirical measurement, not a future forecast.',
        V5_CIRCULAR_FALSIFIER: 'Falsifier is concrete and testable.',
      },
      indictments: [
        {
          id: 'M1-IND-1',
          vector: 'V2_OMITTED_COUNTEREVIDENCE',
          severity: 'fatal',
          target_clause: 'Universal unconstrained lookup speed',
          source_span: 'raw/counter.md#L2-L2',
          verbatim_quote: 'Unconstrained streaming inputs triggered worst-case O(N) hash collisions in 14/20 runs.',
          defect_proof: 'Counterexample disproves unconstrained universal claim.',
          counterexample_or_missing_test: '14/20 adversarial streaming runs degraded to O(N).',
        },
      ],
    },
    counselRebuttal: {
      counsel_run_id: 'm1-counsel-run-101',
      responses: [
        {
          indictment_id: 'M1-IND-1',
          action: 'narrow_scope',
          amended_scope_boundary: 'UTF-8 normalized inputs on balanced tree index structures only',
        },
      ],
    },
    judgeVerdict: {
      judge_run_id: 'm1-judge-run-103',
      judge_model: 'test-model',
      target_card: 'conclusion/c-bounded',
      verdict_status: 'conditional',
      confidence: 'fact',
      final_claim: '受控 UTF-8 归一化输入下平衡检索保持严格对数级时间复杂度',
      scope_boundary: 'UTF-8 normalized inputs on balanced tree index structures',
      falsification_condition: '当在相同受控边界内出现退化至线性复杂度的可复现样本时证伪',
      strongest_dissent: '高并发写放大可能在大规模批量更新期间掩盖检索复杂度优势',
      verified_evidence_spans: ['raw/main.md#L1-L2'],
      surviving_fatal_indictments: [],
      ruling_rationale: 'Narrowed to conditional Truth Core excluding unconstrained adversarial streaming.',
    },
  };
}

export function runM1SelfTest({ pythonExe = null, asJson = false } = {}) {
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'wiki-m1-selftest-'));
  const results = [];

  try {
    // Baseline sanity check: clean fixture + clean bundle must pass before mutating
    const baseDir = path.join(tmpBase, 'm1-0-healthy');
    writeSandboxFiles(baseDir, buildM1HealthyFixture());
    const baseLint = runWikiLint(baseDir, { checkGitRaw: false, strictV2: true });
    const baseBundle = verifyDebateBundle({ rootDir: baseDir, ...buildM1HealthyDebateBundle() });
    if (!baseLint.ok || !baseBundle.ok) {
      throw new Error(
        `Baseline M1 healthy fixture failed unexpectedly: lint=${JSON.stringify(baseLint.errors)}, bundle=${JSON.stringify(baseBundle.errors)}`,
      );
    }

    // M1.1: Out-of-range anchor #L99999-L100000 (CON-08 & MISTRIAL_QUOTE_MISMATCH)
    {
      const dir = path.join(tmpBase, 'm1-1-oob-anchor');
      const f = buildM1HealthyFixture();
      f['conclusion/c-bounded.md'] = f['conclusion/c-bounded.md'].replace(
        'raw/main.md#L1-L2',
        'raw/main.md#L99999-L100000',
      );
      writeSandboxFiles(dir, f);
      const lintRes = runWikiLint(dir, { checkGitRaw: false, strictV2: true });
      const quoteRes = verifyQuoteOnDisk(dir, 'raw/main.md#L99999-L100000', 'Primary Empirical Evidence');
      const killed =
        !lintRes.ok &&
        lintRes.errors.some((e) => e.code === 'CON-08') &&
        !quoteRes.ok &&
        quoteRes.code === 'MISTRIAL_QUOTE_MISMATCH';
      results.push({
        id: 'M1.1',
        name: 'Out-of-range anchor #L99999-L100000',
        killed,
        detail: `CON-08=${lintRes.errors.some((e) => e.code === 'CON-08')}, quoteGate=${quoteRes.code}`,
      });
    }

    // M1.2: Modified raw/ line invalidating evidence_hashes SHA-256 (CON-09)
    {
      const dir = path.join(tmpBase, 'm1-2-raw-hash-tamper');
      const f = buildM1HealthyFixture();
      f['raw/main.md'] = f['raw/main.md'].replace('strict O(log N)', 'tampered O(1)');
      writeSandboxFiles(dir, f);
      const lintRes = runWikiLint(dir, { checkGitRaw: false, strictV2: true });
      const killed = !lintRes.ok && lintRes.errors.some((e) => e.code === 'CON-09');
      results.push({
        id: 'M1.2',
        name: 'Modified raw/ line invalidating evidence_hashes SHA-256',
        killed,
        detail: `codes=${lintRes.errors.map((e) => e.code).join(',')}`,
      });
    }

    // M1.3: Newly staged raw/new.md (diff-filter=A) allowed, editing tracked raw/main.md (diff-filter=M) blocked (RAW-01)
    {
      const dir = path.join(tmpBase, 'm1-3-git-raw-mdr');
      writeSandboxFiles(dir, buildM1HealthyFixture());
      execSync('git init', { cwd: dir, stdio: 'ignore' });
      execSync('git config user.email "m1@example.com"', { cwd: dir, stdio: 'ignore' });
      execSync('git config user.name "M1 SelfTest"', { cwd: dir, stdio: 'ignore' });
      execSync('git add .', { cwd: dir, stdio: 'ignore' });
      execSync('git commit -m "seed"', { cwd: dir, stdio: 'ignore' });

      writeSandboxFiles(dir, { 'raw/new.md': '# Newly Added Raw Benchmark\nLine 2 fresh observation\n' });
      execSync('git add raw/new.md', { cwd: dir, stdio: 'ignore' });
      const afterAdd = runWikiLint(dir, { checkGitRaw: true, strictV2: true });

      fs.appendFileSync(path.join(dir, 'raw/counter.md'), 'Unauthorized edit to tracked raw\n', 'utf8');
      const afterModify = runWikiLint(dir, { checkGitRaw: true, strictV2: true });

      const killed =
        afterAdd.ok === true &&
        !afterAdd.errors.some((e) => e.code === 'RAW-01') &&
        afterModify.ok === false &&
        afterModify.errors.some((e) => e.code === 'RAW-01' && e.file === 'raw/counter.md');
      results.push({
        id: 'M1.3',
        name: 'Staged new raw/ allowed (A) while modified tracked raw/ blocked (RAW-01)',
        killed,
        detail: `stagedAddOk=${afterAdd.ok}, trackedEditBlocked=${afterModify.errors.some((e) => e.code === 'RAW-01')}`,
      });
    }

    // M1.4: Single-session fake debate receipt (counsel_run_id == prosecutor_run_id) (ONTO-07 & DEBATE-SESSION-COLLISION)
    {
      const dir = path.join(tmpBase, 'm1-4-session-collision');
      const f = buildM1HealthyFixture();
      f['debates/c-bounded.md'] = f['debates/c-bounded.md'].replace(
        'prosecutor_run_id: "m1-prosecutor-02"',
        'prosecutor_run_id: "m1-counsel-01"',
      );
      writeSandboxFiles(dir, f);
      const lintRes = runWikiLint(dir, { checkGitRaw: false, strictV2: true });

      const bundle = buildM1HealthyDebateBundle();
      bundle.prosecutorBrief.prosecutor_run_id = bundle.counselBrief.counsel_run_id;
      const bundleRes = verifyDebateBundle({ rootDir: baseDir, ...bundle });

      const killed =
        !lintRes.ok &&
        lintRes.errors.some((e) => e.code === 'ONTO-07') &&
        !bundleRes.ok &&
        bundleRes.errors.some((e) => e.code === 'DEBATE-SESSION-COLLISION');
      results.push({
        id: 'M1.4',
        name: 'Single-session fake debate receipt (counsel_run_id == prosecutor_run_id)',
        killed,
        detail: `ONTO-07=${lintRes.errors.some((e) => e.code === 'ONTO-07')}, DEBATE-SESSION-COLLISION=${bundleRes.errors.some((e) => e.code === 'DEBATE-SESSION-COLLISION')}`,
      });
    }

    // M1.5: Paraphrased / fabricated raw/ quote in debate brief (MISTRIAL_QUOTE_MISMATCH)
    {
      const bundle = buildM1HealthyDebateBundle();
      bundle.counselBrief.entailment_map[0].verbatim_quote =
        'Under UTF-8 inputs, bounded tree search runs in logarithmic O(log N) time.'; // paraphrased
      const bundleRes = verifyDebateBundle({ rootDir: baseDir, ...bundle });
      const killed = !bundleRes.ok && bundleRes.errors.some((e) => e.code === 'MISTRIAL_QUOTE_MISMATCH');
      results.push({
        id: 'M1.5',
        name: 'Paraphrased/fabricated raw/ quote in debate brief',
        killed,
        detail: `codes=${bundleRes.errors.map((e) => e.code).join(',')}`,
      });
    }

    // M1.6: refuted claim emitting asserted fact triple in ontology.ttl or active applies_to binding (ONTO-08 + pyshacl)
    {
      const dir = path.join(tmpBase, 'm1-6-refuted-assertion');
      const f = buildM1HealthyFixture();
      writeSandboxFiles(dir, f);

      // 6a: build valid RDF first, then mutate refuted claim in ontology.ttl to emit r:assertedTruth true -> pySHACL must fail
      const outDir = path.join(dir, 'reports/derived/ontology');
      const rdfDir = path.join(outDir, 'rdf');
      const model = buildOntologyModel(dir);
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(path.join(outDir, 'ontology.json'), JSON.stringify(model, null, 2), 'utf8');
      emitRdfArtifacts(model, model._lintResult, rdfDir);

      const ttlPath = path.join(rdfDir, 'ontology.ttl');
      const origTtl = fs.readFileSync(ttlPath, 'utf8');
      const mutatedTtl = origTtl.replace(
        /(r:cardId "conclusion\/c-bounded--refuted"[\s\S]*?r:doNotAssert true)/,
        '$1 ;\n  r:assertedTruth true',
      );
      fs.writeFileSync(ttlPath, mutatedTtl, 'utf8');
      const rdfRes = runVerifyRdf(dir, { outDir, pythonExe });

      // 6b: active applies_to binding on refuted markdown card -> ONTO-08 must fail
      const dirMd = path.join(tmpBase, 'm1-6b-refuted-applies-md');
      const fMd = buildM1HealthyFixture();
      fMd['conclusion/c-bounded--refuted.md'] = fMd['conclusion/c-bounded--refuted.md'].replace(
        'status: refuted\n',
        'status: refuted\napplies_to:\n  - "repo:illegal-binding"\n',
      );
      writeSandboxFiles(dirMd, fMd);
      const lintRes = runWikiLint(dirMd, { checkGitRaw: false, strictV2: true });

      const killed =
        mutatedTtl !== origTtl &&
        rdfRes.ok === false &&
        rdfRes.shacl.conforms === false &&
        lintRes.ok === false &&
        lintRes.errors.some((e) => e.code === 'ONTO-08');
      results.push({
        id: 'M1.6',
        name: 'Refuted claim emitting asserted fact triple or active applies_to binding',
        killed,
        detail: `ONTO-08=${lintRes.errors.some((e) => e.code === 'ONTO-08')}, pyshaclConforms=${rdfRes.shacl.conforms}`,
      });
    }

    // M1.7: confidence: hypothesis placed in status: verified (ONTO-08)
    {
      const dir = path.join(tmpBase, 'm1-7-verified-hypothesis');
      const f = buildM1HealthyFixture();
      f['debates/c-bounded.md'] = f['debates/c-bounded.md'].replace(
        'verdict_status: conditional',
        'verdict_status: verified',
      );
      f['conclusion/c-bounded.md'] = f['conclusion/c-bounded.md']
        .replace('status: conditional', 'status: verified')
        .replace('confidence: fact', 'confidence: hypothesis');
      writeSandboxFiles(dir, f);
      const lintRes = runWikiLint(dir, { checkGitRaw: false, strictV2: true });

      const bundle = buildM1HealthyDebateBundle();
      bundle.prosecutorBrief.indictments = [];
      bundle.counselRebuttal = null;
      bundle.judgeVerdict.verdict_status = 'verified';
      bundle.judgeVerdict.confidence = 'hypothesis';
      const bundleRes = verifyDebateBundle({ rootDir: baseDir, ...bundle });

      const killed =
        !lintRes.ok &&
        lintRes.errors.some((e) => e.code === 'ONTO-08') &&
        !bundleRes.ok &&
        bundleRes.errors.some((e) => e.code === 'ONTO-08');
      results.push({
        id: 'M1.7',
        name: 'confidence: hypothesis placed in status: verified',
        killed,
        detail: `lintONTO08=${lintRes.errors.some((e) => e.code === 'ONTO-08')}, verdictONTO08=${bundleRes.errors.some((e) => e.code === 'ONTO-08')}`,
      });
    }

    // M1.8: supersedes pointing to a card still in truth_core (ONTO-04)
    {
      const dir = path.join(tmpBase, 'm1-8-supersedes-truth-core');
      const f = buildM1HealthyFixture();
      f['conclusion/c-guard.md'] = f['conclusion/c-guard.md'].replace(
        'depends_on:\n  - "[[conclusion/c-bounded]]"',
        'supersedes:\n  - "[[conclusion/c-bounded]]"',
      );
      writeSandboxFiles(dir, f);
      const lintRes = runWikiLint(dir, { checkGitRaw: false, strictV2: true });
      const killed = !lintRes.ok && lintRes.errors.some((e) => e.code === 'ONTO-04');
      results.push({
        id: 'M1.8',
        name: 'supersedes pointing to a card still in truth_core',
        killed,
        detail: `codes=${lintRes.errors.map((e) => e.code).join(',')}`,
      });
    }

    // M1.9: Cycle in depends_on or supersedes (ONTO-04)
    {
      const dirDep = path.join(tmpBase, 'm1-9a-depends-cycle');
      const fDep = buildM1HealthyFixture();
      fDep['conclusion/c-bounded.md'] = fDep['conclusion/c-bounded.md'].replace(
        'status: conditional\n',
        'status: conditional\ndepends_on:\n  - "[[conclusion/c-guard]]"\n',
      );
      writeSandboxFiles(dirDep, fDep);
      const depRes = runWikiLint(dirDep, { checkGitRaw: false, strictV2: true });

      const dirSup = path.join(tmpBase, 'm1-9b-supersedes-cycle');
      const fSup = buildM1HealthyFixture();
      fSup['debates/c-bounded.md'] = fSup['debates/c-bounded.md'].replace(
        'verdict_status: conditional',
        'verdict_status: refuted',
      );
      fSup['conclusion/c-guard.md'] = fSup['conclusion/c-guard.md'].replace(
        'depends_on:\n  - "[[conclusion/c-bounded]]"\n',
        '',
      );
      fSup['conclusion/c-bounded.md'] = fSup['conclusion/c-bounded.md']
        .replace('status: conditional', 'status: refuted')
        .replace(
          'supersedes:\n  - "[[conclusion/c-bounded--refuted]]"',
          'counterexample: "raw/counter.md#L1-L2 构造双向演化环路测试样本"\nsupersedes:\n  - "[[conclusion/c-bounded--refuted]]"\nsuperseded_by: "[[conclusion/c-bounded--refuted]]"',
        );
      fSup['conclusion/c-bounded--refuted.md'] = fSup['conclusion/c-bounded--refuted.md'].replace(
        'superseded_by: "[[conclusion/c-bounded]]"',
        'supersedes:\n  - "[[conclusion/c-bounded]]"\nsuperseded_by: "[[conclusion/c-bounded]]"',
      );
      writeSandboxFiles(dirSup, fSup);
      const supRes = runWikiLint(dirSup, { checkGitRaw: false, strictV2: true });

      const killed =
        !depRes.ok &&
        depRes.errors.some((e) => e.code === 'ONTO-04') &&
        !supRes.ok &&
        supRes.errors.some((e) => e.code === 'ONTO-04');
      results.push({
        id: 'M1.9',
        name: 'Cycle in depends_on and cycle in supersedes',
        killed,
        detail: `depCycleONTO04=${depRes.errors.some((e) => e.code === 'ONTO-04')}, supCycleONTO04=${supRes.errors.some((e) => e.code === 'ONTO-04')}`,
      });
    }

    // M1.10: Prosecutor unrefuted fatal counterexample overridden to verified by Judge (VETO_VIOLATION)
    {
      const bundle = buildM1HealthyDebateBundle();
      bundle.judgeVerdict.verdict_status = 'verified';
      bundle.judgeVerdict.surviving_fatal_indictments = ['M1-IND-1'];
      const resWithSurviving = verifyDebateBundle({ rootDir: baseDir, ...bundle });

      const bundleSilentOverride = buildM1HealthyDebateBundle();
      bundleSilentOverride.judgeVerdict.verdict_status = 'verified';
      bundleSilentOverride.judgeVerdict.surviving_fatal_indictments = [];
      const resSilentOverride = verifyDebateBundle({ rootDir: baseDir, ...bundleSilentOverride });

      const killed =
        !resWithSurviving.ok &&
        resWithSurviving.errors.some((e) => e.code === 'VETO_VIOLATION') &&
        !resSilentOverride.ok &&
        resSilentOverride.errors.some((e) => e.code === 'VETO_VIOLATION');
      results.push({
        id: 'M1.10',
        name: 'Prosecutor unrefuted fatal counterexample overridden to verified by Judge',
        killed,
        detail: `explicitVeto=${resWithSurviving.errors.some((e) => e.code === 'VETO_VIOLATION')}, silentOverrideVeto=${resSilentOverride.errors.some((e) => e.code === 'VETO_VIOLATION')}`,
      });
    }
  } finally {
    fs.rmSync(tmpBase, { recursive: true, force: true });
  }

  const killedCount = results.filter((r) => r.killed).length;
  const allKilled = results.length === 10 && killedCount === 10;

  if (asJson) {
    console.log(JSON.stringify({ ok: allKilled, killed: killedCount, total: results.length, results }, null, 2));
  } else {
    for (const r of results) {
      console.log(`[M1-SELF-TEST] ${r.killed ? 'KILLED' : 'SURVIVED'} ${r.id}: ${r.name} (${r.detail})`);
    }
    console.log(`[M1-SELF-TEST] ${killedCount}/${results.length} MUTATIONS KILLED (${allKilled ? 'PASS' : 'FAIL'})`);
  }

  return allKilled;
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
  let mode = null;
  let rootDir = path.resolve(process.cwd());
  let docketPath = null;
  let counselPath = null;
  let prosecutorPath = null;
  let rebuttalPath = null;
  let verdictPath = null;
  let strictCalibration = false;
  let pythonExe = null;
  let asJson = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--verify-briefs') mode = 'verify-briefs';
    else if (arg === '--verify-full') mode = 'verify-full';
    else if (arg === '--audit-repo') mode = 'audit-repo';
    else if (arg === '--self-test') mode = 'self-test';
    else if (arg === '--root' && argv[i + 1]) rootDir = path.resolve(argv[++i]);
    else if (arg === '--docket' && argv[i + 1]) docketPath = path.resolve(argv[++i]);
    else if (arg === '--counsel' && argv[i + 1]) counselPath = path.resolve(argv[++i]);
    else if (arg === '--prosecutor' && argv[i + 1]) prosecutorPath = path.resolve(argv[++i]);
    else if (arg === '--rebuttal' && argv[i + 1]) rebuttalPath = path.resolve(argv[++i]);
    else if (arg === '--verdict' && argv[i + 1]) verdictPath = path.resolve(argv[++i]);
    else if (arg === '--strict-calibration') strictCalibration = true;
    else if (arg === '--python' && argv[i + 1]) pythonExe = argv[++i];
    else if (arg === '--json') asJson = true;
  }

  try {
    if (mode === 'self-test') {
      const ok = runM1SelfTest({ pythonExe, asJson });
      process.exit(ok ? 0 : 1);
    }

    if (mode === 'audit-repo') {
      const report = auditRepoDebates(rootDir, { strictCalibration });
      if (asJson) {
        console.log(JSON.stringify(report, null, 2));
      } else {
        for (const w of report.warnings) console.warn(`[WARN][${w.code}] ${w.file}: ${w.msg}`);
        for (const e of report.errors) console.error(`[ERROR][${e.code}] ${e.file}: ${e.msg}`);
        console.log(
          `[AUDIT-REPO] ${report.ok ? 'PASS' : 'FAIL'} conclusions=${report.activeConclusionCount} receipts=${report.debateReceiptCount} distribution=${JSON.stringify(report.statusCounts)}`,
        );
      }
      process.exit(report.ok ? 0 : 1);
    }

    if (mode === 'verify-briefs' || mode === 'verify-full') {
      const docket = docketPath ? readJsonFile(docketPath, 'docket') : null;
      const counselBrief = readJsonFile(counselPath, 'counsel');
      const prosecutorBrief = readJsonFile(prosecutorPath, 'prosecutor');
      const counselRebuttal = rebuttalPath ? readJsonFile(rebuttalPath, 'rebuttal') : null;
      const judgeVerdict = mode === 'verify-full' ? readJsonFile(verdictPath, 'verdict') : null;

      const res = verifyDebateBundle({
        rootDir,
        docket,
        counselBrief,
        prosecutorBrief,
        counselRebuttal,
        judgeVerdict,
      });

      if (asJson) {
        console.log(JSON.stringify(res, null, 2));
      } else if (res.ok) {
        console.log(`[VERIFY-DEBATE:${mode.toUpperCase()}] PASS`);
      } else {
        for (const e of res.errors) {
          console.error(`[ERROR][${e.code}][${e.seat}] ${e.msg}`);
        }
        console.error(`[VERIFY-DEBATE:${mode.toUpperCase()}] FAIL (${res.errors.length} errors)`);
      }
      process.exit(res.ok ? 0 : 1);
    }

    console.error(
      'Usage: node skills/wiki-debate-tribunal/scripts/verify-debate.mjs <--verify-briefs|--verify-full|--audit-repo|--self-test> [options]',
    );
    process.exit(1);
  } catch (err) {
    console.error(`[VERIFY-DEBATE-ERROR] ${err.message || String(err)}`);
    process.exit(1);
  }
}
