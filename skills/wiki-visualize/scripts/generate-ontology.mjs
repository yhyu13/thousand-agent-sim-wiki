#!/usr/bin/env node
/**
 * Dual-Target Epistemic Operational Ontology Compiler v2.0
 * (100% Deterministic, < 1000 ms, Zero LLM, Zero npm packages)
 *
 * Compiles canonical entity/synthesis/conclusion cards + debates/*.md + ontology-schema.json into:
 *   - reports/derived/ontology/ontology.json            (v2 Dual-Zone Truth Core + Auxiliary Ledger)
 *   - reports/derived/ontology/index.html               (offline single-file 4-section visual explorer)
 *   - reports/derived/ontology/rdf/ontology.ttl         (W3C RDF / SKOS / PROV-O Turtle with Reified Non-Assertion)
 *   - reports/derived/ontology/rdf/shapes.ttl           (W3C SHACL + SHACL-SPARQL shapes)
 *   - reports/derived/ontology/rdf/queries/do-not-assert.rq
 *   - reports/derived/ontology/rdf/queries/affected.rq
 *
 * Usage:
 *   node skills/wiki-visualize/scripts/generate-ontology.mjs [--root <dir>] [--out <dir>] [--compat-v1] [--check]
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AUXILIARY_STATUSES,
  TRUTH_CORE_STATUSES,
  computeBlastRadius,
  computeFragmentSha256,
  computeSourceWithdrawal,
  epistemicZoneOf,
  normalizeCardId,
  parseEvidenceSpan,
  runWikiLint,
} from '../../../bin/wiki-lint.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '../../..');
export const GENERATOR_VERSION = '2.0.0';

function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function asArray(val) {
  if (Array.isArray(val)) {
    return val
      .filter(Boolean)
      .map((x) => String(x).trim())
      .filter(Boolean);
  }
  if (typeof val === 'string' && val.trim()) return [val.trim()];
  return [];
}

function listFiles(dir, pred) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === '.worktrees') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full, pred));
    else if (!pred || pred(full)) out.push(full);
  }
  return out.sort();
}

export function computeSourceHash(rootDir) {
  const hash = crypto.createHash('sha256');
  const files = [];
  for (const f of ['ontology-schema.json', 'schema.json', 'schema.md', 'design.md']) {
    if (fs.existsSync(path.join(rootDir, f))) files.push(f);
  }
  for (const dir of ['entity', 'synthesis', 'conclusion', 'debates', 'deb']) {
    for (const full of listFiles(path.join(rootDir, dir), (p) => p.endsWith('.md'))) {
      files.push(path.relative(rootDir, full).replace(/\\/g, '/'));
    }
  }
  for (const rel of Array.from(new Set(files)).sort()) {
    hash.update(rel + '\0');
    hash.update(fs.readFileSync(path.join(rootDir, rel)));
    hash.update('\0');
  }
  return 'sha256:' + hash.digest('hex');
}

export function escapeTurtleString(val) {
  return String(val ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, (ch) =>
      '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0').toUpperCase(),
    );
}

export function toPrefixedLocal(raw) {
  const s = String(raw ?? '');
  if (!s) return '_empty';
  let out = '';
  const chars = Array.from(s);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const isSafeAscii = /^[A-Za-z0-9_-]$/.test(ch) && !(i === 0 && ch === '-');
    if (isSafeAscii) {
      out += ch;
    } else {
      for (const byte of Buffer.from(ch, 'utf8')) {
        out += '%' + byte.toString(16).padStart(2, '0').toUpperCase();
      }
    }
  }
  return out;
}

export function buildOntologyModel(rootDir, { strictV2 = null } = {}) {
  const resolvedRoot = path.resolve(rootDir);
  const lint = runWikiLint(resolvedRoot, { checkGitRaw: false, strictV2 });
  if (!lint.ok) {
    const lines = ['ONTOLOGY BUILD BLOCKED BY LINT ERRORS:'];
    for (const e of lint.errors) lines.push(`  [${e.code}] ${e.file}: ${e.msg}`);
    const err = new Error(lines.join('\n'));
    err.lintErrors = lint.errors;
    throw err;
  }

  const sortedCardEntries = [...lint.cards.entries()].sort(([a], [b]) => a.localeCompare(b));

  const nodes = [];
  for (const [id, c] of sortedCardEntries) {
    const zone =
      c.type === 'conclusion' ? epistemicZoneOf(c.status) : c.status === 'archived' ? 'archived' : null;
    const assertable = c.type === 'conclusion' && TRUTH_CORE_STATUSES.includes(c.status);
    const label = c.fm.claim || c.fm.topic || id.split('/').slice(1).join('/');
    nodes.push({
      id,
      file: c.file,
      type: c.type,
      status: c.status,
      epistemic_zone: zone,
      assertable,
      label: String(label),
      category: c.fm.category || null,
      confidence: c.fm.confidence || null,
      scope_boundary: c.fm.scope_boundary || null,
      lineage_parent: c.fm.lineage_parent ? normalizeCardId(c.fm.lineage_parent) : null,
      debate_ref: c.fm.debate_ref || null,
      updated: c.fm.updated || null,
    });
  }

  const typedEdges = lint.edges.map((e) => ({
    from: e.from,
    to: e.to,
    type: e.type,
    external: Boolean(e.external),
  }));

  const isNonAssertedOrigin = (cardId) => {
    const card = lint.cards.get(cardId);
    if (!card) return true;
    if (card.status === 'archived') return true;
    if (card.type === 'conclusion') {
      const z = epistemicZoneOf(card.status);
      if (z === 'auxiliary' || z === 'archived') return true;
    }
    return false;
  };

  const assertedEdges = typedEdges.filter((e) => !isNonAssertedOrigin(e.from));

  const truthCoreConclusions = [];
  const triadicBindings = [];
  const refutedLedger = [];
  const agnosticLedger = [];

  for (const [id, c] of sortedCardEntries) {
    if (c.type !== 'conclusion') continue;
    const zone = epistemicZoneOf(c.status);
    const applies = typedEdges.filter((e) => e.from === id && e.type === 'applies_to').map((e) => e.to);
    const enforced = typedEdges.filter((e) => e.from === id && e.type === 'enforced_by').map((e) => e.to);
    const lineageParent = c.fm.lineage_parent ? normalizeCardId(c.fm.lineage_parent) : null;

    if (zone === 'truth_core') {
      truthCoreConclusions.push({
        id,
        claim: String(c.fm.claim || id),
        status: c.status,
        confidence: c.fm.confidence || null,
        scope_boundary: c.fm.scope_boundary || null,
        falsification_condition: c.fm.falsification_condition || null,
        strongest_dissent: c.fm.strongest_dissent || null,
        evidence_sources: asArray(c.fm.evidence_sources),
        evidence_hashes: asArray(c.fm.evidence_hashes),
        debate_ref: c.fm.debate_ref || null,
        applies_to: applies,
        enforced_by: enforced,
      });
      triadicBindings.push({
        conclusionId: id,
        claim: String(c.fm.claim || id),
        status: c.status,
        applies_to: applies,
        enforced_by: enforced,
        triadComplete: applies.length > 0 && enforced.length > 0,
      });
    } else if (AUXILIARY_STATUSES.includes(c.status)) {
      if (c.status === 'refuted') {
        refutedLedger.push({
          id,
          claim: String(c.fm.claim || id),
          confidence: c.fm.confidence || null,
          scope_boundary: c.fm.scope_boundary || null,
          counterexample: c.fm.counterexample || null,
          evidence_sources: asArray(c.fm.evidence_sources),
          superseded_by: asArray(c.fm.superseded_by).map(normalizeCardId),
          lineage_parent: lineageParent,
          debate_ref: c.fm.debate_ref || null,
        });
      } else if (c.status === 'agnostic') {
        agnosticLedger.push({
          id,
          claim: String(c.fm.claim || id),
          confidence: c.fm.confidence || null,
          scope_boundary: c.fm.scope_boundary || null,
          agnostic_reason: c.fm.agnostic_reason || null,
          decisive_test: c.fm.decisive_test || null,
          falsification_condition: c.fm.falsification_condition || null,
          evidence_sources: asArray(c.fm.evidence_sources),
          lineage_parent: lineageParent,
          debate_ref: c.fm.debate_ref || null,
        });
      }
    }
  }

  const beliefChains = typedEdges
    .filter((e) => e.type === 'supersedes' || e.type === 'superseded_by' || e.type === 'contradicts')
    .map((e) => {
      const fromCard = lint.cards.get(e.from);
      const toCard = lint.cards.get(e.to);
      const fromStatus = fromCard?.status || 'unknown';
      const toStatus = toCard?.status || 'unknown';
      return {
        relation: e.type,
        from: e.from,
        fromStatus,
        fromZone:
          fromCard?.type === 'conclusion'
            ? epistemicZoneOf(fromStatus)
            : fromStatus === 'archived'
              ? 'archived'
              : null,
        to: e.to,
        toStatus,
        toZone:
          toCard?.type === 'conclusion'
            ? epistemicZoneOf(toStatus)
            : toStatus === 'archived'
              ? 'archived'
              : null,
      };
    });

  const blastIndex = {};
  for (const n of nodes) {
    blastIndex[n.id] = computeBlastRadius(lint.cards, lint.edges, n.id);
  }

  const rawPathSet = new Set();
  for (const full of listFiles(path.join(resolvedRoot, 'raw'))) {
    rawPathSet.add(path.relative(resolvedRoot, full).replace(/\\/g, '/'));
  }
  for (const [, c] of sortedCardEntries) {
    if (c.type !== 'conclusion') continue;
    for (const ev of asArray(c.fm.evidence_sources)) {
      const span = parseEvidenceSpan(ev);
      if (span?.rawPath) rawPathSet.add(span.rawPath);
    }
  }

  const sourceWithdrawalIndex = {};
  for (const rawPath of [...rawPathSet].sort()) {
    sourceWithdrawalIndex[rawPath] = computeSourceWithdrawal(lint.cards, lint.edges, rawPath, resolvedRoot);
  }

  const enforcedTruthCoreCount = truthCoreConclusions.filter((c) => c.enforced_by.length > 0).length;

  const model = {
    schema: 'wiki-visualize/ontology/v2',
    derived: true,
    do_not_edit: true,
    generator: 'skills/wiki-visualize/scripts/generate-ontology.mjs',
    generator_version: GENERATOR_VERSION,
    generated_at: new Date().toISOString(),
    source_hash: computeSourceHash(resolvedRoot),
    counts: {
      nodes: nodes.length,
      typed_edges: typedEdges.length,
      truth_core_conclusions: truthCoreConclusions.length,
      enforced_truth_core_conclusions: enforcedTruthCoreCount,
      auxiliary_refuted: refutedLedger.length,
      auxiliary_agnostic: agnosticLedger.length,
      belief_chains: beliefChains.length,
      lint_errors: lint.counts.errors,
    },
    nodes,
    typed_edges: typedEdges,
    truth_core: {
      assertable: true,
      conclusions: truthCoreConclusions,
      asserted_edges: assertedEdges,
      triadic_bindings: triadicBindings,
    },
    auxiliary_ledger: {
      do_not_assert: true,
      refuted: refutedLedger,
      agnostic: agnosticLedger,
    },
    belief_chains: beliefChains,
    blast_index: blastIndex,
    source_withdrawal_index: sourceWithdrawalIndex,
  };

  Object.defineProperty(model, '_lintResult', { value: lint, enumerable: false });
  Object.defineProperty(model, '_rootDir', { value: resolvedRoot, enumerable: false });

  return model;
}

function buildShapesTurtle() {
  return `@prefix r: <https://openllmwiki.yhyu13.org/vocab/> .
@prefix prov: <http://www.w3.org/ns/prov#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .

owl:Class rdfs:subClassOf rdfs:Class .
owl:DatatypeProperty rdfs:subClassOf rdf:Property .
owl:ObjectProperty rdfs:subClassOf rdf:Property .

r:ClaimShape
  a sh:NodeShape ;
  sh:targetClass r:Claim ;
  sh:property [
    sh:path r:cardId ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:minLength 3 ;
  ] ;
  sh:property [
    sh:path r:claimText ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:minLength 5 ;
  ] ;
  sh:property [
    sh:path r:status ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:in ( "verified" "conditional" "guard" "refuted" "agnostic" "archived" ) ;
  ] ;
  sh:property [
    sh:path r:scopeBoundary ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:minLength 10 ;
  ] ;
  sh:property [
    sh:path r:falsifier ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:minLength 10 ;
  ] ;
  sh:property [
    sh:path prov:wasDerivedFrom ;
    sh:minCount 1 ;
  ] ;
  sh:sparql [
    a sh:SPARQLConstraint ;
    sh:message "Reified Non-Assertion Law violation: non-truth_core r:Claim MUST NOT assert r:assertedTruth true or r:appliesTo." ;
    sh:select """
      PREFIX r: <https://openllmwiki.yhyu13.org/vocab/>
      SELECT $this
      WHERE {
        $this r:status ?status .
        FILTER (?status NOT IN ("verified", "conditional", "guard"))
        { $this r:assertedTruth true . }
        UNION
        { $this r:appliesTo ?target . }
      }
    """ ;
  ] .

r:FragmentShape
  a sh:NodeShape ;
  sh:targetClass r:Fragment ;
  sh:property [
    sh:path r:start ;
    sh:datatype xsd:integer ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:minInclusive 1 ;
    sh:lessThanOrEquals r:end ;
  ] ;
  sh:property [
    sh:path r:end ;
    sh:datatype xsd:integer ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:minInclusive 1 ;
  ] ;
  sh:property [
    sh:path r:sha256 ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:pattern "^[0-9a-f]{64}$" ;
  ] .
`;
}

function buildDoNotAssertQuery() {
  return `PREFIX r: <https://openllmwiki.yhyu13.org/vocab/>

SELECT ?cardId ?status
WHERE {
  ?c a r:Claim ;
     r:cardId ?cardId ;
     r:status ?status .
  FILTER (?status NOT IN ("verified", "conditional", "guard"))
}
ORDER BY ?cardId
`;
}

function buildAffectedQuery() {
  return `PREFIX r: <https://openllmwiki.yhyu13.org/vocab/>
PREFIX prov: <http://www.w3.org/ns/prov#>

SELECT DISTINCT ?cardId ?status ?rawPath
WHERE {
  ?src a r:Source ;
       r:rawPath ?rawPath .
  ?seed a r:Claim ;
        prov:wasDerivedFrom ?src .
  ?claim (r:requires)* ?seed ;
         a r:Claim ;
         r:cardId ?cardId ;
         r:status ?status .
  FILTER (?status != "archived")
}
ORDER BY ?rawPath ?cardId
`;
}

export function emitRdfArtifacts(model, lintResult, outRdfDir) {
  const lint = lintResult || model?._lintResult;
  if (!lint || !lint.cards) {
    throw new Error('emitRdfArtifacts requires a valid lintResult (or model built by buildOntologyModel).');
  }
  const rootDir = lint.root || model?._rootDir || null;
  const rawFileCache = new Map();
  const readRawCached = (rawRelPath) => {
    if (!rootDir) return null;
    if (rawFileCache.has(rawRelPath)) return rawFileCache.get(rawRelPath);
    const full = path.join(rootDir, rawRelPath);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
      rawFileCache.set(rawRelPath, null);
      return null;
    }
    const txt = fs.readFileSync(full, 'utf8');
    rawFileCache.set(rawRelPath, txt);
    return txt;
  };

  const lines = [
    '@prefix r: <https://openllmwiki.yhyu13.org/vocab/> .',
    '@prefix card: <https://openllmwiki.yhyu13.org/card/> .',
    '@prefix src: <https://openllmwiki.yhyu13.org/source/> .',
    '@prefix deb: <https://openllmwiki.yhyu13.org/debate/> .',
    '@prefix skos: <http://www.w3.org/2004/02/skos/core#> .',
    '@prefix prov: <http://www.w3.org/ns/prov#> .',
    '@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .',
    '@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .',
    '@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .',
    '@prefix owl: <http://www.w3.org/2002/07/owl#> .',
    '',
  ];

  // Collect all internal edges grouped by from-card
  const internalEdgesByFrom = new Map();
  for (const e of lint.edges || []) {
    if (e.external) continue;
    if (!internalEdgesByFrom.has(e.from)) internalEdgesByFrom.set(e.from, []);
    internalEdgesByFrom.get(e.from).push(e);
  }

  const sourceBlocks = new Map();
  const fragmentBlocks = new Map();
  const debateBlocks = new Map();

  // Pre-seed all raw paths in source_withdrawal_index as r:Source nodes
  for (const rawPath of Object.keys(model?.source_withdrawal_index || {}).sort()) {
    const srcIri = `src:${toPrefixedLocal('raw_' + rawPath)}`;
    if (!sourceBlocks.has(srcIri)) {
      sourceBlocks.set(
        srcIri,
        `${srcIri} a r:Source ;\n  r:rawPath "${escapeTurtleString(rawPath)}" .`,
      );
    }
  }

  const sortedCards = [...lint.cards.entries()].sort(([a], [b]) => a.localeCompare(b));

  for (const [id, c] of sortedCards) {
    const cardIri = `card:${toPrefixedLocal(id)}`;
    const outgoing = internalEdgesByFrom.get(id) || [];
    const reqTargets = [...new Set(outgoing.filter((e) => e.type === 'depends_on').map((e) => e.to))].sort();

    if (c.type === 'entity') {
      const label = c.fm.claim || c.fm.topic || id.split('/').slice(1).join('/');
      const stmts = [
        `a skos:Concept`,
        `r:cardId "${escapeTurtleString(id)}"`,
        `skos:prefLabel "${escapeTurtleString(label)}"`,
        `r:status "${escapeTurtleString(c.status)}"`,
      ];
      if (c.fm.category) {
        stmts.push(`r:category "${escapeTurtleString(c.fm.category)}"`);
      }
      for (const reqId of reqTargets) {
        stmts.push(`r:requires card:${toPrefixedLocal(reqId)}`);
      }
      lines.push(`${cardIri}\n  ${stmts.join(' ;\n  ')} .\n`);
      continue;
    }

    if (c.type === 'synthesis') {
      const label = c.fm.topic || id.split('/').slice(1).join('/');
      const incTargets = [...new Set(outgoing.filter((e) => e.type === 'includes_entity').map((e) => e.to))].sort();
      const stmts = [
        `a r:Synthesis`,
        `r:cardId "${escapeTurtleString(id)}"`,
        `rdfs:label "${escapeTurtleString(label)}"`,
        `r:status "${escapeTurtleString(c.status)}"`,
      ];
      for (const entId of incTargets) {
        stmts.push(`r:includesEntity card:${toPrefixedLocal(entId)}`);
      }
      for (const reqId of reqTargets) {
        stmts.push(`r:requires card:${toPrefixedLocal(reqId)}`);
      }
      lines.push(`${cardIri}\n  ${stmts.join(' ;\n  ')} .\n`);
      continue;
    }

    if (c.type === 'conclusion') {
      const zone = epistemicZoneOf(c.status);
      const isTruthCore = zone === 'truth_core';

      const declaredHashBySpan = new Map();
      for (const tok of asArray(c.fm.evidence_hashes)) {
        const lastColon = tok.lastIndexOf(':');
        if (lastColon > 0) {
          const spanKey = tok.slice(0, lastColon).trim();
          const sha = tok.slice(lastColon + 1).trim().toLowerCase();
          if (/^[0-9a-f]{64}$/.test(sha)) {
            declaredHashBySpan.set(spanKey, sha);
          }
        }
      }

      const derivedSrcIris = [];
      for (const ev of asArray(c.fm.evidence_sources)) {
        const span = parseEvidenceSpan(ev);
        if (!span || !span.rawPath) continue;

        let sha = declaredHashBySpan.get(span.canonicalSpan) || null;
        if (!sha && span.startLine !== null && span.endLine !== null) {
          const rawContent = readRawCached(span.rawPath);
          if (rawContent !== null) {
            sha = computeFragmentSha256(rawContent, span.startLine, span.endLine);
          }
        }

        if (span.startLine !== null && span.endLine !== null && sha) {
          const fragIri = `src:${toPrefixedLocal(`frag_${span.canonicalSpan}_${sha.slice(0, 12)}`)}`;
          if (!fragmentBlocks.has(fragIri)) {
            fragmentBlocks.set(
              fragIri,
              `${fragIri} a r:Fragment ;\n  r:start ${span.startLine} ;\n  r:end ${span.endLine} ;\n  r:sha256 "${escapeTurtleString(sha)}" .`,
            );
          }
          const srcIri = `src:${toPrefixedLocal(`span_${span.canonicalSpan}_${sha.slice(0, 12)}`)}`;
          if (!sourceBlocks.has(srcIri)) {
            sourceBlocks.set(
              srcIri,
              `${srcIri} a r:Source ;\n  r:rawPath "${escapeTurtleString(span.rawPath)}" ;\n  r:fragment ${fragIri} .`,
            );
          }
          if (!derivedSrcIris.includes(srcIri)) derivedSrcIris.push(srcIri);
        } else {
          const srcIri = `src:${toPrefixedLocal('raw_' + span.rawPath)}`;
          if (!sourceBlocks.has(srcIri)) {
            sourceBlocks.set(
              srcIri,
              `${srcIri} a r:Source ;\n  r:rawPath "${escapeTurtleString(span.rawPath)}" .`,
            );
          }
          if (!derivedSrcIris.includes(srcIri)) derivedSrcIris.push(srcIri);
        }
      }

      const stmts = [
        `a r:Claim`,
        `r:cardId "${escapeTurtleString(id)}"`,
        `r:claimText "${escapeTurtleString(c.fm.claim || id)}"`,
        `r:status "${escapeTurtleString(c.status)}"`,
        `r:epistemicZone "${escapeTurtleString(zone)}"`,
      ];

      if (c.fm.scope_boundary) {
        stmts.push(`r:scopeBoundary "${escapeTurtleString(c.fm.scope_boundary)}"`);
      }
      if (c.fm.falsification_condition) {
        stmts.push(`r:falsifier "${escapeTurtleString(c.fm.falsification_condition)}"`);
      }
      for (const srcIri of derivedSrcIris) {
        stmts.push(`prov:wasDerivedFrom ${srcIri}`);
      }

      if (c.fm.debate_ref) {
        const refStr = String(c.fm.debate_ref).trim();
        const slug = refStr.replace(/^debates\//, '').replace(/\.md$/i, '');
        const debIri = `deb:${toPrefixedLocal(slug)}`;
        if (!debateBlocks.has(debIri)) {
          debateBlocks.set(
            debIri,
            `${debIri} a prov:Activity ;\n  r:receiptPath "${escapeTurtleString(refStr)}" .`,
          );
        }
        stmts.push(`prov:wasGeneratedBy ${debIri}`);
      }

      for (const reqId of reqTargets) {
        stmts.push(`r:requires card:${toPrefixedLocal(reqId)}`);
      }

      if (c.fm.lineage_parent) {
        const normParent = normalizeCardId(c.fm.lineage_parent);
        if (normParent) {
          stmts.push(`r:lineageParent card:${toPrefixedLocal(normParent)}`);
        }
      }

      // Reified Non-Assertion Law: ONLY truth_core claims assert truth & appliesTo
      if (isTruthCore) {
        stmts.push(`r:assertedTruth true`);
        for (const app of asArray(c.fm.applies_to)) {
          stmts.push(`r:appliesTo "${escapeTurtleString(app)}"`);
        }
      } else {
        stmts.push(`r:doNotAssert true`);
      }

      lines.push(`${cardIri}\n  ${stmts.join(' ;\n  ')} .\n`);
    }
  }

  for (const block of [...debateBlocks.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v)) {
    lines.push(block + '\n');
  }
  for (const block of [...sourceBlocks.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v)) {
    lines.push(block + '\n');
  }
  for (const block of [...fragmentBlocks.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v)) {
    lines.push(block + '\n');
  }

  const queriesDir = path.join(outRdfDir, 'queries');
  fs.mkdirSync(queriesDir, { recursive: true });

  const ontologyTtlPath = path.join(outRdfDir, 'ontology.ttl');
  const shapesTtlPath = path.join(outRdfDir, 'shapes.ttl');
  const doNotAssertQueryPath = path.join(queriesDir, 'do-not-assert.rq');
  const affectedQueryPath = path.join(queriesDir, 'affected.rq');

  fs.writeFileSync(ontologyTtlPath, lines.join('\n'), 'utf8');
  fs.writeFileSync(shapesTtlPath, buildShapesTurtle(), 'utf8');
  fs.writeFileSync(doNotAssertQueryPath, buildDoNotAssertQuery(), 'utf8');
  fs.writeFileSync(affectedQueryPath, buildAffectedQuery(), 'utf8');

  return {
    ontologyTtlPath,
    shapesTtlPath,
    doNotAssertQueryPath,
    affectedQueryPath,
  };
}

export function renderHtml(model) {
  const safeData = JSON.stringify(model).replace(/</g, '\\u003c');
  const totalAux = model.counts.auxiliary_refuted + model.counts.auxiliary_agnostic;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>YuHang-OpenLLMWiki · Dual-Zone Epistemic Ontology View v2</title>
<style>
  :root{--bg:#f5f2eb;--paper:#fffdf9;--ink:#1b221e;--muted:#58655e;--line:#d9d2c5;--accent:#1f5e4b;--warn:#b86b11;--bad:#b92c28;--blue:#1d4ed8;--aux-bg:#fff8f6;--aux-line:#e8b4ae}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;line-height:1.55;padding:20px 14px}
  .wrap{max-width:1180px;margin:0 auto}
  header{border-bottom:2px solid var(--ink);padding-bottom:14px;margin-bottom:18px}
  h1{margin:0 0 6px;font-size:1.42rem;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  h3.subhead{margin:14px 0 8px;font-size:.94rem;display:flex;align-items:center;gap:8px}
  .pill{display:inline-block;white-space:nowrap;font-size:.72rem;font-weight:700;padding:2px 9px;border-radius:999px;border:1px solid var(--line);background:#fff}
  .pill-derived{color:var(--warn);border-color:#e5b97f;background:#fff7eb}
  .pill-ok{color:var(--accent);border-color:#93c5b2;background:#eef8f4}
  .pill-warn{color:var(--warn);border-color:#e5b97f;background:#fff7eb}
  .pill-bad{color:var(--bad);border-color:var(--aux-line);background:#fdeeed}
  .meta{font-size:.76rem;color:var(--muted);font-family:ui-monospace,Consolas,monospace;word-break:break-all}
  .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:16px 0}
  .kpi{background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:12px 14px}
  .kpi-k{font-size:.72rem;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
  .kpi-v{font-size:1.5rem;font-weight:800;margin-top:2px;color:var(--ink)}
  .panel{background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:16px;margin-bottom:16px}
  .panel-aux{background:var(--aux-bg);border-color:var(--aux-line)}
  .panel h2{margin:0 0 6px;font-size:1.05rem;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  .desc{margin:0 0 12px;font-size:.84rem;color:var(--muted)}
  table{width:100%;min-width:740px;border-collapse:collapse;font-size:.83rem}
  th,td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--line);vertical-align:top}
  th{font-size:.73rem;text-transform:uppercase;color:var(--muted);background:#f9f6ef;white-space:nowrap}
  td.nowrap{white-space:nowrap}
  .tbl-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch}
  .mono{font-family:ui-monospace,Consolas,monospace;font-size:.78rem}
  .controls{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:10px 0 12px}
  select{padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:#fff;font-size:.85rem;min-height:38px;max-width:100%}
  .blast-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-bottom:14px}
  .box{border:1px solid var(--line);border-radius:8px;padding:10px 12px;background:#fbf9f4}
  .box-aux{border-color:var(--aux-line);background:#fff5f4}
  .box h3{margin:0 0 6px;font-size:.86rem}
  .box ul{margin:0;padding-left:18px;font-size:.82rem}
  .tag{display:inline-block;font-size:.7rem;padding:1px 6px;border-radius:4px;background:#ebe6da;color:var(--ink);font-family:ui-monospace,Consolas,monospace;margin:1px 3px 1px 0}
  .tag-blue{background:#e7f0ff;color:var(--blue)}
  .tag-green{background:#e6f4ee;color:var(--accent)}
  .tag-red{background:#fdeeed;color:var(--bad)}
  .empty{color:var(--muted);font-size:.83rem;margin:4px 0}
  .divider{border:0;border-top:1px dashed var(--line);margin:16px 0}
  footer{text-align:center;font-size:.74rem;color:var(--muted);margin-top:20px}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>YuHang-OpenLLMWiki · Dual-Zone Epistemic Ontology View v2 <span class="pill pill-derived">DERIVED · 0 LLM · DO NOT EDIT</span></h1>
    <div class="meta">schema: ${esc(model.schema)} · source_hash: ${esc(model.source_hash)} · generated_at: ${esc(model.generated_at)}</div>
  </header>

  <section class="kpis">
    <div class="kpi"><div class="kpi-k">Canonical Nodes</div><div class="kpi-v">${model.counts.nodes}</div></div>
    <div class="kpi"><div class="kpi-k">Truth Core Claims</div><div class="kpi-v">${model.counts.truth_core_conclusions}</div></div>
    <div class="kpi"><div class="kpi-k">Triad-Enforced Core</div><div class="kpi-v">${model.counts.enforced_truth_core_conclusions} / ${model.counts.truth_core_conclusions}</div></div>
    <div class="kpi"><div class="kpi-k">Auxiliary (Do Not Assert)</div><div class="kpi-v">${totalAux} (${model.counts.auxiliary_refuted}R / ${model.counts.auxiliary_agnostic}A)</div></div>
    <div class="kpi"><div class="kpi-k">Belief Lineage Edges</div><div class="kpi-v">${model.counts.belief_chains}</div></div>
  </section>

  <section class="panel">
    <h2>1. Primary Truth Core &amp; Palantir Triadic Enforcement Matrix <span class="pill pill-ok">ASSERTABLE = TRUE</span></h2>
    <p class="desc">Adjudicated <code>verified | conditional | guard</code> conclusions eligible for direct assertion and operational enforcement, with explicit <code>scope_boundary</code>, <code>APPLIES_TO</code>, and <code>ENFORCED_BY</code>.</p>
    <div class="tbl-wrap">
      <table>
        <thead><tr><th>Conclusion &amp; Claim</th><th>Status</th><th>Scope Boundary</th><th>APPLIES_TO</th><th>ENFORCED_BY</th><th>Triad</th></tr></thead>
        <tbody id="truthCoreBody"></tbody>
      </table>
    </div>
  </section>

  <section class="panel panel-aux">
    <h2>2. Auxiliary Epistemic Ledger <span class="pill pill-bad">DO NOT ASSERT AS FACT</span></h2>
    <p class="desc">Reified non-assertable claims preserved strictly to prevent repeating falsified dead-ends (<code>refuted</code>) and to track pending falsifiable predictions (<code>agnostic</code>).</p>

    <h3 class="subhead">2A. Refuted Dead-Ends <span class="pill pill-bad">REFUTED · COUNTEREXAMPLE SEALED</span></h3>
    <div class="tbl-wrap">
      <table>
        <thead><tr><th>Refuted Card &amp; Claim</th><th>Scope Boundary</th><th>Counterexample</th><th>Superseded By</th></tr></thead>
        <tbody id="refutedBody"></tbody>
      </table>
    </div>

    <h3 class="subhead">2B. Agnostic / Unverified / Forecast Ledger <span class="pill pill-warn">AGNOSTIC · PENDING DECISIVE TEST</span></h3>
    <div class="tbl-wrap">
      <table>
        <thead><tr><th>Agnostic Card &amp; Claim</th><th>Reason</th><th>Scope Boundary</th><th>Decisive Test</th></tr></thead>
        <tbody id="agnosticBody"></tbody>
      </table>
    </div>
  </section>

  <section class="panel">
    <h2>3. Pro-Forum Debate Receipt Index &amp; Belief Revision Lineage</h2>
    <p class="desc">3-seat independent adjudication receipts (<code>debate_ref</code>: Counsel ≠ Prosecutor ≠ Judge) and append-only belief evolution edges (<code>supersedes</code>, <code>superseded_by</code>, <code>contradicts</code>).</p>
    <div class="tbl-wrap">
      <table>
        <thead><tr><th>Conclusion Card</th><th>Zone / Status</th><th>Debate Receipt (<code>debate_ref</code>)</th><th>Lineage Parent</th></tr></thead>
        <tbody id="receiptBody"></tbody>
      </table>
    </div>
    <hr class="divider"/>
    <div class="tbl-wrap">
      <table>
        <thead><tr><th>From Card</th><th>Relation</th><th>To Card</th></tr></thead>
        <tbody id="lineageBody"></tbody>
      </table>
    </div>
  </section>

  <section class="panel">
    <h2>4. Dual Blast-Radius Explorer (Card-Origin Impact &amp; Raw-Source Withdrawal)</h2>
    <p class="desc">Deterministic graph impact explorer: inspect downstream dependencies from any canonical card, or simulate raw evidence withdrawal (<code>withdraw</code>) cleanly separating Truth Core vs. Auxiliary impact.</p>

    <div class="controls">
      <label for="nodeSelect" class="mono">Dropdown 1 · Card-Origin Impact:</label>
      <select id="nodeSelect"></select>
    </div>
    <div class="blast-grid">
      <div class="box"><h3>Impacted Downstream Cards</h3><ul id="blastCards"></ul></div>
      <div class="box"><h3>Impacted External Repos / Hooks</h3><ul id="blastExt"></ul></div>
    </div>

    <hr class="divider"/>

    <div class="controls">
      <label for="rawSelect" class="mono">Dropdown 2 · Raw-Source Withdrawal (<code>withdraw</code>):</label>
      <select id="rawSelect"></select>
    </div>
    <div class="blast-grid">
      <div class="box"><h3>Impacted Truth Core (Assertable)</h3><ul id="withdrawTruth"></ul></div>
      <div class="box box-aux"><h3>Impacted Auxiliary (Do Not Assert)</h3><ul id="withdrawAux"></ul></div>
      <div class="box"><h3>Canonical Root IDs &amp; External Bindings</h3><ul id="withdrawRoots"></ul></div>
    </div>
  </section>

  <footer>Generated deterministically by <code>skills/wiki-visualize/scripts/generate-ontology.mjs</code> v${esc(model.generator_version)} · offline single-file HTML · 0 external requests</footer>
</div>
<script>
const ONTO = ${safeData};
function escHtml(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// 1. Primary Truth Core & Triadic Matrix
const truthCoreBody = document.getElementById('truthCoreBody');
const triadMap = new Map((ONTO.truth_core.triadic_bindings || []).map(b => [b.conclusionId, b]));
if (!ONTO.truth_core.conclusions.length) {
  truthCoreBody.innerHTML = '<tr><td colspan="6" class="empty">No Truth Core conclusions present.</td></tr>';
} else {
  for (const c of ONTO.truth_core.conclusions) {
    const t = triadMap.get(c.id) || { triadComplete: false };
    const appliesHtml = (c.applies_to || []).length
      ? c.applies_to.map(x => '<span class="tag tag-blue">' + escHtml(x) + '</span>').join('')
      : '<span class="empty">—</span>';
    const enfHtml = (c.enforced_by || []).length
      ? c.enforced_by.map(x => '<span class="tag tag-green">' + escHtml(x) + '</span>').join('')
      : '<span class="empty">unapplied</span>';
    const badge = t.triadComplete
      ? '<span class="pill pill-ok">ENFORCED</span>'
      : '<span class="pill pill-warn">UNAPPLIED</span>';
    const tr = document.createElement('tr');
    tr.innerHTML =
      '<td class="mono">' + escHtml(c.id) + '<br/><span>' + escHtml(c.claim) + '</span></td>' +
      '<td class="nowrap"><span class="pill pill-ok">' + escHtml(c.status) + '</span></td>' +
      '<td>' + escHtml(c.scope_boundary || '—') + '</td>' +
      '<td>' + appliesHtml + '</td>' +
      '<td>' + enfHtml + '</td>' +
      '<td class="nowrap">' + badge + '</td>';
    truthCoreBody.appendChild(tr);
  }
}

// 2A. Refuted Ledger
const refutedBody = document.getElementById('refutedBody');
const refutedList = (ONTO.auxiliary_ledger && ONTO.auxiliary_ledger.refuted) || [];
if (!refutedList.length) {
  refutedBody.innerHTML = '<tr><td colspan="4" class="empty">No refuted dead-ends recorded.</td></tr>';
} else {
  for (const r of refutedList) {
    const supHtml = (r.superseded_by || []).length
      ? r.superseded_by.map(x => '<span class="tag tag-green">' + escHtml(x) + '</span>').join('')
      : '<span class="empty">—</span>';
    const tr = document.createElement('tr');
    tr.innerHTML =
      '<td class="mono">' + escHtml(r.id) + '<br/><span>' + escHtml(r.claim) + '</span></td>' +
      '<td>' + escHtml(r.scope_boundary || '—') + '</td>' +
      '<td>' + escHtml(r.counterexample || '—') + '</td>' +
      '<td>' + supHtml + '</td>';
    refutedBody.appendChild(tr);
  }
}

// 2B. Agnostic Ledger
const agnosticBody = document.getElementById('agnosticBody');
const agnosticList = (ONTO.auxiliary_ledger && ONTO.auxiliary_ledger.agnostic) || [];
if (!agnosticList.length) {
  agnosticBody.innerHTML = '<tr><td colspan="4" class="empty">No agnostic / forecast claims recorded.</td></tr>';
} else {
  for (const a of agnosticList) {
    const tr = document.createElement('tr');
    tr.innerHTML =
      '<td class="mono">' + escHtml(a.id) + '<br/><span>' + escHtml(a.claim) + '</span></td>' +
      '<td class="nowrap"><span class="tag">' + escHtml(a.agnostic_reason || '—') + '</span></td>' +
      '<td>' + escHtml(a.scope_boundary || '—') + '</td>' +
      '<td>' + escHtml(a.decisive_test || '—') + '</td>';
    agnosticBody.appendChild(tr);
  }
}

// 3. Debate Receipt Index & Belief Revision Lineage
const receiptBody = document.getElementById('receiptBody');
const conclusionNodes = (ONTO.nodes || []).filter(n => n.type === 'conclusion');
if (!conclusionNodes.length) {
  receiptBody.innerHTML = '<tr><td colspan="4" class="empty">No conclusion cards found.</td></tr>';
} else {
  for (const n of conclusionNodes) {
    const pillCls = n.epistemic_zone === 'truth_core' ? 'pill-ok' : (n.epistemic_zone === 'auxiliary' ? 'pill-bad' : 'pill-warn');
    const tr = document.createElement('tr');
    tr.innerHTML =
      '<td class="mono">' + escHtml(n.id) + '</td>' +
      '<td class="nowrap"><span class="pill ' + pillCls + '">' + escHtml((n.epistemic_zone || 'none') + ' · ' + n.status) + '</span></td>' +
      '<td class="mono">' + escHtml(n.debate_ref || '—') + '</td>' +
      '<td class="mono">' + escHtml(n.lineage_parent || '—') + '</td>';
    receiptBody.appendChild(tr);
  }
}

const lineageBody = document.getElementById('lineageBody');
const chains = ONTO.belief_chains || [];
if (!chains.length) {
  lineageBody.innerHTML = '<tr><td colspan="3" class="empty">No belief revision edges (supersedes / superseded_by / contradicts) present.</td></tr>';
} else {
  for (const b of chains) {
    const tr = document.createElement('tr');
    tr.innerHTML =
      '<td class="mono">' + escHtml(b.from) + ' <span class="tag">' + escHtml(b.fromStatus) + '</span></td>' +
      '<td class="nowrap"><span class="tag tag-red">' + escHtml(b.relation) + '</span></td>' +
      '<td class="mono">' + escHtml(b.to) + ' <span class="tag">' + escHtml(b.toStatus) + '</span></td>';
    lineageBody.appendChild(tr);
  }
}

// 4A. Card-Origin Blast Radius
const sel = document.getElementById('nodeSelect');
for (const n of ONTO.nodes || []) {
  const opt = document.createElement('option');
  opt.value = n.id;
  opt.textContent = n.id + ' (' + n.status + ')';
  sel.appendChild(opt);
}
function renderBlast(id) {
  const b = (ONTO.blast_index && ONTO.blast_index[id]) || { impactedCards: [], impactedExternal: [] };
  const cUl = document.getElementById('blastCards');
  const eUl = document.getElementById('blastExt');
  cUl.innerHTML = b.impactedCards.length
    ? b.impactedCards.map(x => '<li><span class="mono">' + escHtml(x.id) + '</span> (' + escHtml(x.status) + ') via <span class="tag">' + escHtml(x.via) + '</span> depth=' + escHtml(x.depth) + '</li>').join('')
    : '<li class="empty">No downstream cards depend on this node.</li>';
  eUl.innerHTML = b.impactedExternal.length
    ? b.impactedExternal.map(x => '<li><span class="mono">' + escHtml(x.from) + '</span> → <span class="tag tag-green">' + escHtml(x.type) + '</span> → <span class="mono">' + escHtml(x.target) + '</span></li>').join('')
    : '<li class="empty">No external repos or enforcement hooks bound downstream.</li>';
}
sel.addEventListener('change', () => renderBlast(sel.value));
if ((ONTO.nodes || []).length) {
  const preferred = ONTO.nodes.find(n => n.id === 'entity/context-rot') || ONTO.nodes[0];
  sel.value = preferred.id;
  renderBlast(preferred.id);
}

// 4B. Raw-Source Withdrawal Explorer
const rawSel = document.getElementById('rawSelect');
const rawKeys = Object.keys(ONTO.source_withdrawal_index || {}).sort();
for (const rk of rawKeys) {
  const opt = document.createElement('option');
  opt.value = rk;
  opt.textContent = rk;
  rawSel.appendChild(opt);
}
function renderWithdrawal(rawPath) {
  const w = (ONTO.source_withdrawal_index && ONTO.source_withdrawal_index[rawPath]) || {
    impactedTruthCore: [],
    impactedAuxiliary: [],
    canonicalRootIds: [],
    impactedExternal: [],
  };
  const tUl = document.getElementById('withdrawTruth');
  const aUl = document.getElementById('withdrawAux');
  const rUl = document.getElementById('withdrawRoots');

  tUl.innerHTML = w.impactedTruthCore.length
    ? w.impactedTruthCore.map(id => '<li><span class="mono">' + escHtml(id) + '</span></li>').join('')
    : '<li class="empty">0 Truth Core claims impacted.</li>';
  aUl.innerHTML = w.impactedAuxiliary.length
    ? w.impactedAuxiliary.map(id => '<li><span class="mono">' + escHtml(id) + '</span> <span class="tag tag-red">DO NOT ASSERT</span></li>').join('')
    : '<li class="empty">0 Auxiliary claims impacted.</li>';

  const rootItems = (w.canonicalRootIds || []).map(id => '<li>Root: <span class="mono">' + escHtml(id) + '</span></li>');
  const extItems = (w.impactedExternal || []).map(e => '<li>Ext: <span class="mono">' + escHtml(e.from) + '</span> → <span class="tag tag-blue">' + escHtml(e.target) + '</span></li>');
  const combined = rootItems.concat(extItems);
  rUl.innerHTML = combined.length ? combined.join('') : '<li class="empty">No canonical roots or external bindings impacted.</li>';
}
rawSel.addEventListener('change', () => renderWithdrawal(rawSel.value));
if (rawKeys.length) {
  rawSel.value = rawKeys[0];
  renderWithdrawal(rawKeys[0]);
}
</script>
</body>
</html>
`;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const argv = process.argv.slice(2);
  let root = DEFAULT_ROOT;
  let outDirArg = null;
  let checkOnly = false;
  let compatV1 = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--root' && argv[i + 1]) root = path.resolve(argv[++i]);
    else if (argv[i] === '--out' && argv[i + 1]) outDirArg = path.resolve(argv[++i]);
    else if (argv[i] === '--check') checkOnly = true;
    else if (argv[i] === '--compat-v1') compatV1 = true;
  }

  const OUT_DIR = outDirArg || path.join(root, 'reports', 'derived', 'ontology');
  const OUT_JSON = path.join(OUT_DIR, 'ontology.json');
  const OUT_HTML = path.join(OUT_DIR, 'index.html');
  const OUT_RDF_DIR = path.join(OUT_DIR, 'rdf');
  const OUT_TTL = path.join(OUT_RDF_DIR, 'ontology.ttl');

  let model;
  try {
    model = buildOntologyModel(root, { strictV2: compatV1 ? false : null });
  } catch (err) {
    console.error(err.message || String(err));
    process.exit(1);
  }

  if (checkOnly) {
    if (!fs.existsSync(OUT_JSON) || !fs.existsSync(OUT_HTML) || !fs.existsSync(OUT_TTL)) {
      console.error('CHECK FAILED: derived ontology view (JSON, HTML, or rdf/ontology.ttl) is missing. Run npm run visualize:ontology first.');
      process.exit(1);
    }
    const saved = JSON.parse(fs.readFileSync(OUT_JSON, 'utf8'));
    if (saved.generator_version !== GENERATOR_VERSION) {
      console.error(`CHECK FAILED: generator_version mismatch (${saved.generator_version} != ${GENERATOR_VERSION}).`);
      process.exit(1);
    }
    if (saved.source_hash !== model.source_hash) {
      console.error('CHECK FAILED: ontology view is stale. Regenerate with npm run visualize:ontology');
      process.exit(1);
    }
    console.log(`PASS: ontology derived view and RDF artifacts are current (${saved.source_hash}).`);
    process.exit(0);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_JSON, JSON.stringify(model, null, 2) + '\n', 'utf8');
  fs.writeFileSync(OUT_HTML, renderHtml(model), 'utf8');
  const rdfFiles = emitRdfArtifacts(model, model._lintResult, OUT_RDF_DIR);

  console.log('Generated Dual-Target Epistemic Ontology v2:');
  console.log(`  HTML:   ${OUT_HTML}`);
  console.log(`  JSON:   ${OUT_JSON}`);
  console.log(`  TTL:    ${rdfFiles.ontologyTtlPath}`);
  console.log(`  SHACL:  ${rdfFiles.shapesTtlPath}`);
  console.log(
    `  NODES=${model.counts.nodes} EDGES=${model.counts.typed_edges} TRUTH_CORE=${model.counts.truth_core_conclusions} (ENFORCED=${model.counts.enforced_truth_core_conclusions}) AUX=${model.counts.auxiliary_refuted + model.counts.auxiliary_agnostic}`,
  );
  console.log(`  source_hash=${model.source_hash}`);
}
