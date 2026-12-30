#!/usr/bin/env node
/**
 * OpenLLM-Wiki Dual-Zone Ontology Query & W3C RDF/SHACL Verification CLI v2.0
 *
 * Usage:
 *   node bin/query-ontology.mjs [--root <dir>] [--python <python-exe>] ask <keyword-or-id> [--json]
 *   node bin/query-ontology.mjs [--root <dir>] withdraw <raw-relpath> [--canonical-roots] [--json]
 *   node bin/query-ontology.mjs [--root <dir>] auxiliary [--status refuted|agnostic] [--json]
 *   node bin/query-ontology.mjs [--root <dir>] [--python <python-exe>] verify-rdf [--self-test] [--json]
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  computeFragmentSha256,
  computeSourceWithdrawal,
  normalizeCardId,
  runWikiLint,
} from './wiki-lint.mjs';
import {
  GENERATOR_VERSION,
  buildOntologyModel,
  computeSourceHash,
  emitRdfArtifacts,
  renderHtml,
} from '../skills/wiki-visualize/scripts/generate-ontology.mjs';

const __filename = fileURLToPath(import.meta.url);
const DEFAULT_VENV_PYTHON = 'C:/Git-repo-AI/.scratch/wiki-ontology-debate/.venv/Scripts/python.exe';

export function detectDefaultPython(explicitPython = null) {
  if (explicitPython) return explicitPython;
  if (process.env.WIKI_ONTOLOGY_PYTHON) return process.env.WIKI_ONTOLOGY_PYTHON;
  if (fs.existsSync(DEFAULT_VENV_PYTHON)) return DEFAULT_VENV_PYTHON;
  return 'python';
}

export function loadOrBuildOntologyModel(rootDir, { outDir = null, strictV2 = null } = {}) {
  const resolvedRoot = path.resolve(rootDir);
  const effectiveOutDir = outDir ? path.resolve(outDir) : path.join(resolvedRoot, 'reports', 'derived', 'ontology');
  const outJson = path.join(effectiveOutDir, 'ontology.json');

  if (fs.existsSync(outJson)) {
    try {
      const saved = JSON.parse(fs.readFileSync(outJson, 'utf8'));
      const currentHash = computeSourceHash(resolvedRoot);
      if (
        saved &&
        saved.schema === 'wiki-visualize/ontology/v2' &&
        saved.generator_version === GENERATOR_VERSION &&
        saved.source_hash === currentHash
      ) {
        return saved;
      }
    } catch {
      // Fall back to fresh in-memory build if JSON is malformed
    }
  }
  return buildOntologyModel(resolvedRoot, { strictV2 });
}

export function queryAsk(model, queryStr) {
  const rawQ = String(queryStr ?? '').trim();
  const q = rawQ.toLowerCase();
  const qNorm = normalizeCardId(rawQ).toLowerCase();

  const relatedMap = new Map();
  for (const e of model.typed_edges || []) {
    if (!relatedMap.has(e.from)) relatedMap.set(e.from, []);
    relatedMap.get(e.from).push(e.to);
  }

  const matchesFields = (cardId, fields) => {
    if (!q) return true;
    const pool = [...fields, ...(relatedMap.get(cardId) || [])];
    return pool.some((val) => {
      if (val == null) return false;
      if (Array.isArray(val)) {
        return val.some((item) => {
          const s = String(item).toLowerCase();
          return s.includes(q) || (qNorm && s.includes(qNorm));
        });
      }
      const s = String(val).toLowerCase();
      return s.includes(q) || (qNorm && s.includes(qNorm));
    });
  };

  const matchedTruthCore = (model.truth_core?.conclusions || []).filter((c) =>
    matchesFields(c.id, [
      c.id,
      c.claim,
      c.status,
      c.scope_boundary,
      c.falsification_condition,
      c.strongest_dissent,
      c.debate_ref,
      c.evidence_sources,
      c.applies_to,
      c.enforced_by,
    ]),
  );

  const matchedRefuted = (model.auxiliary_ledger?.refuted || []).filter((r) =>
    matchesFields(r.id, [
      r.id,
      r.claim,
      r.scope_boundary,
      r.counterexample,
      r.lineage_parent,
      r.debate_ref,
      r.superseded_by,
      r.evidence_sources,
    ]),
  );

  const matchedAgnostic = (model.auxiliary_ledger?.agnostic || []).filter((a) =>
    matchesFields(a.id, [
      a.id,
      a.claim,
      a.scope_boundary,
      a.agnostic_reason,
      a.decisive_test,
      a.falsification_condition,
      a.lineage_parent,
      a.debate_ref,
      a.evidence_sources,
    ]),
  );

  const matchedConcepts = (model.nodes || []).filter(
    (n) =>
      n.type !== 'conclusion' &&
      matchesFields(n.id, [n.id, n.label, n.type, n.status, n.category]),
  );

  return {
    query: rawQ,
    truth_core: {
      assertable: true,
      conclusions: matchedTruthCore,
    },
    auxiliary_do_not_assert: {
      assertable: false,
      do_not_assert: true,
      refuted: matchedRefuted,
      agnostic: matchedAgnostic,
    },
    matched_concepts: matchedConcepts,
  };
}

const PYTHON_VERIFY_SCRIPT = `
import json
import sys
import rdflib
import pyshacl

spec_path = sys.argv[1]
with open(spec_path, "r", encoding="utf-8") as fh:
    spec = json.load(fh)

data_g = rdflib.Graph()
data_g.parse(spec["ontology_ttl"], format="turtle")

shapes_g = rdflib.Graph()
shapes_g.parse(spec["shapes_ttl"], format="turtle")

conforms, _, report_text = pyshacl.validate(
    data_g,
    shacl_graph=shapes_g,
    advanced=True,
)

with open(spec["do_not_assert_rq"], "r", encoding="utf-8") as fh:
    dna_query = fh.read()

dna_rows = [(str(row.cardId), str(row.status)) for row in data_g.query(dna_query)]
sparql_aux_ids = sorted({cid for cid, st in dna_rows if st in ("refuted", "agnostic")})
sparql_all_dna_ids = sorted({cid for cid, _ in dna_rows})
expected_aux_ids = sorted(spec["expected_auxiliary_ids"])
expected_non_truth_ids = sorted(spec["expected_non_truth_ids"])
dna_ok = (sparql_aux_ids == expected_aux_ids) and (sparql_all_dna_ids == expected_non_truth_ids)

with open(spec["affected_rq"], "r", encoding="utf-8") as fh:
    aff_query = fh.read()

# Also check global unparameterized affected.rq execution
global_by_raw = {}
for row in data_g.query(aff_query):
    rp = str(row.rawPath)
    global_by_raw.setdefault(rp, set()).add(str(row.cardId))

withdrawal_index = spec["source_withdrawal_index"]
mismatches = []
exact_matches = 0
for raw_path in sorted(withdrawal_index.keys()):
    entry = withdrawal_index[raw_path]
    expected_set = sorted(
        set(entry.get("impactedTruthCore", [])) | set(entry.get("impactedAuxiliary", []))
    )
    bound_rows = data_g.query(aff_query, initBindings={"rawPath": rdflib.Literal(raw_path)})
    sparql_bound = sorted({str(row.cardId) for row in bound_rows})
    sparql_global = sorted(global_by_raw.get(raw_path, set()))
    if sparql_bound == expected_set and sparql_global == expected_set:
        exact_matches += 1
    else:
        mismatches.append({
            "rawPath": raw_path,
            "expected": expected_set,
            "sparql_bound": sparql_bound,
            "sparql_global": sparql_global,
        })

aff_ok = (len(mismatches) == 0)
overall_ok = bool(conforms) and dna_ok and aff_ok

out = {
    "ok": overall_ok,
    "shacl": {
        "conforms": bool(conforms),
        "triples": len(data_g),
        "report": report_text.strip(),
    },
    "do_not_assert": {
        "ok": dna_ok,
        "sparql_auxiliary_ids": sparql_aux_ids,
        "expected_auxiliary_ids": expected_aux_ids,
        "sparql_all_ids": sparql_all_dna_ids,
        "expected_non_truth_ids": expected_non_truth_ids,
    },
    "affected_parity": {
        "ok": aff_ok,
        "raw_sources_checked": len(withdrawal_index),
        "exact_matches": exact_matches,
        "mismatches": mismatches,
    },
}
print(json.dumps(out, ensure_ascii=False))
`;

export function runVerifyRdf(rootDir, { outDir = null, pythonExe = null, strictV2 = null } = {}) {
  const resolvedRoot = path.resolve(rootDir);
  const py = detectDefaultPython(pythonExe);
  const effectiveOutDir = outDir ? path.resolve(outDir) : path.join(resolvedRoot, 'reports', 'derived', 'ontology');
  const onDiskRdfDir = path.join(effectiveOutDir, 'rdf');

  const model = loadOrBuildOntologyModel(resolvedRoot, { outDir: effectiveOutDir, strictV2 });

  const tmpWorkDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wiki-verify-rdf-'));
  try {
    let targetRdfDir = onDiskRdfDir;
    const requiredRdfFiles = [
      path.join(onDiskRdfDir, 'ontology.ttl'),
      path.join(onDiskRdfDir, 'shapes.ttl'),
      path.join(onDiskRdfDir, 'queries', 'do-not-assert.rq'),
      path.join(onDiskRdfDir, 'queries', 'affected.rq'),
    ];
    if (!requiredRdfFiles.every((p) => fs.existsSync(p))) {
      const lint = model._lintResult || runWikiLint(resolvedRoot, { checkGitRaw: false, strictV2 });
      targetRdfDir = path.join(tmpWorkDir, 'rdf');
      emitRdfArtifacts(model, lint, targetRdfDir);
    }

    const expectedAuxIds = [
      ...(model.auxiliary_ledger?.refuted || []).map((x) => x.id),
      ...(model.auxiliary_ledger?.agnostic || []).map((x) => x.id),
    ].sort();

    const archivedConclusionIds = (model.nodes || [])
      .filter((n) => n.type === 'conclusion' && n.status === 'archived')
      .map((n) => n.id);
    const expectedNonTruthIds = [...new Set([...expectedAuxIds, ...archivedConclusionIds])].sort();

    const specPath = path.join(tmpWorkDir, 'verify-spec.json');
    const scriptPath = path.join(tmpWorkDir, 'verify_rdf.py');
    fs.writeFileSync(
      specPath,
      JSON.stringify(
        {
          ontology_ttl: path.join(targetRdfDir, 'ontology.ttl'),
          shapes_ttl: path.join(targetRdfDir, 'shapes.ttl'),
          do_not_assert_rq: path.join(targetRdfDir, 'queries', 'do-not-assert.rq'),
          affected_rq: path.join(targetRdfDir, 'queries', 'affected.rq'),
          expected_auxiliary_ids: expectedAuxIds,
          expected_non_truth_ids: expectedNonTruthIds,
          source_withdrawal_index: model.source_withdrawal_index || {},
        },
        null,
        2,
      ),
      'utf8',
    );
    fs.writeFileSync(scriptPath, PYTHON_VERIFY_SCRIPT, 'utf8');

    const stdout = execFileSync(py, [scriptPath, specPath], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return JSON.parse(stdout.trim());
  } finally {
    fs.rmSync(tmpWorkDir, { recursive: true, force: true });
  }
}

function buildSelfTestV2Fixture() {
  const rawMain =
    '# 中文主证据库与复杂度基准\nLine 2: 树索引检索在限定边界下满足 "严格" $O(\\log N)$ 时间复杂度\nLine 3: 生产门禁必须拦截越界断言\n';
  const rawCounter =
    '# 反例实验记录\nLine 2: 在无序流式退化输入下普适 "常数级" $O(1)$ 假设被复现反例推翻\n';
  const rawForecast =
    '# 2028 远期硬件预测\nLine 2: 预计下一代神经图元管线将硬件化\n';

  const hashMain12 = computeFragmentSha256(rawMain, 1, 2);
  const hashMain23 = computeFragmentSha256(rawMain, 2, 3);
  const hashCounter12 = computeFragmentSha256(rawCounter, 1, 2);
  const hashForecast12 = computeFragmentSha256(rawForecast, 1, 2);

  return {
    'ontology-schema.json': JSON.stringify({ schema_version: '2.0.0' }, null, 2),
    'raw/中文-main.md': rawMain,
    'raw/counter.md': rawCounter,
    'raw/forecast.md': rawForecast,
    'bin/mock-gate.mjs': '// mock gate\n',
    'entity/e-tree-中文.md': `---
type: entity
category: concept
status: solid
created: 2026-12-29
updated: 2026-12-29
---
# 树索引实体 "Tree" $O(\\log N)$
### 定义
Tree index concept with LaTeX $O(\\log N)$.
`,
    'entity/e-bridge.md': `---
type: entity
category: architecture
status: solid
created: 2026-12-29
updated: 2026-12-29
depends_on:
  - "[[conclusion/c-bounded]]"
---
# Bridge Entity
### 定义
Entity bridging depends_on chain.
`,
    'entity/e-hw.md': `---
type: entity
category: tool
status: provisional
created: 2026-12-29
updated: 2026-12-29
---
# Future HW Entity
### 定义
Future hardware concept.
`,
    'synthesis/s-index.md': `---
type: synthesis
topic: "中文索引与门禁综合图谱 \\"Synthesis\\" $O(\\\\log N)$"
entities:
  - "[[entity/e-tree-中文]]"
  - "[[entity/e-bridge]]"
  - "[[entity/e-hw]]"
status: solid
updated: 2026-12-29
---
# Synthesis
`,
    'debates/c-bounded.md': `---
target_card: "conclusion/c-bounded"
verdict_status: conditional
counsel_run_id: "st-counsel-01"
prosecutor_run_id: "st-prosecutor-02"
judge_run_id: "st-judge-03"
---
# Sealed Receipt c-bounded
`,
    'debates/c-guard.md': `---
target_card: "conclusion/c-guard"
verdict_status: guard
counsel_run_id: "st-counsel-11"
prosecutor_run_id: "st-prosecutor-12"
judge_run_id: "st-judge-13"
---
# Sealed Receipt c-guard
`,
    'debates/c-forecast.md': `---
target_card: "conclusion/c-forecast"
verdict_status: agnostic
counsel_run_id: "st-counsel-21"
prosecutor_run_id: "st-prosecutor-22"
judge_run_id: "st-judge-23"
---
# Sealed Receipt c-forecast
`,
    'conclusion/c-bounded.md': `---
type: conclusion
claim: "中文条件结论：平衡树在受控负载下保持 \\"稳定\\" $O(\\\\log N)$ 检索复杂度"
status: conditional
confidence: fact
scope_boundary: "Balanced in-memory tree with \\"UTF-8\\" keys and $O(\\\\log N)$ depth"
supersedes:
  - "[[conclusion/c-bounded--refuted]]"
evidence_sources:
  - "[[raw/中文-main.md#L1-L2|中文复杂度主证据]]"
evidence_hashes:
  - "raw/中文-main.md#L1-L2:${hashMain12}"
related_entities:
  - "[[entity/e-tree-中文]]"
falsification_condition: "若受控平衡条件下出现退化至 $O(N)$ 的可复现样本则证伪"
strongest_dissent: "高并发写锁竞争可能在尾延迟上掩盖渐近 $O(\\\\log N)$ 优势"
debate_ref: "debates/c-bounded.md"
updated: 2026-12-29
---
# Bounded Claim
`,
    'conclusion/c-bounded--refuted.md': `---
type: conclusion
claim: "被证伪旧主张：无约束流式输入下检索始终满足 \\"普适\\" $O(1)$ 复杂度"
status: refuted
confidence: fact
scope_boundary: "Unconstrained adversarial streaming workload across all inputs"
counterexample: "raw/counter.md#L1-L2 记录了退化输入下打破 \\"常数\\" $O(1)$ 的明确反例"
lineage_parent: "conclusion/c-bounded"
superseded_by: "[[conclusion/c-bounded]]"
evidence_sources:
  - "[[raw/counter.md#L1-L2]]"
evidence_hashes:
  - "raw/counter.md#L1-L2:${hashCounter12}"
related_entities:
  - "[[entity/e-tree-中文]]"
falsification_condition: "已被反例证伪并永久封存于辅助认知账本禁止作为事实断言"
strongest_dissent: "均匀随机哈希分布下平均情况曾接近常数开销"
debate_ref: "debates/c-bounded.md"
updated: 2026-12-29
---
# Refuted Claim
`,
    'conclusion/c-guard.md': `---
type: conclusion
claim: "下游门禁结论：CI 必须校验 SHACL 非断言律以阻断证伪结论污染主库"
status: guard
confidence: fact
scope_boundary: "All automated ontology builds and RDF/SHACL release gates"
depends_on:
  - "[[entity/e-bridge]]"
applies_to:
  - "repo:yuhang-openllmwiki"
enforced_by:
  - "bin/mock-gate.mjs"
evidence_sources:
  - "[[raw/中文-main.md#L2-L3]]"
evidence_hashes:
  - "raw/中文-main.md#L2-L3:${hashMain23}"
related_entities:
  - "[[entity/e-bridge]]"
falsification_condition: "若底层存储具备形式化类型证明只读保证则无需额外脚本校验"
strongest_dissent: "引入 Python pySHACL 子进程校验会增加数百毫秒级门禁耗时"
debate_ref: "debates/c-guard.md"
updated: 2026-12-29
---
# Guard Claim
`,
    'conclusion/c-forecast.md': `---
type: conclusion
claim: "远期预测主张：2028 年硬件管线将原生接管动态图元 $O(\\\\log N)$ 剔除"
status: agnostic
confidence: hypothesis
scope_boundary: "2028 discrete GPU generation with hardware primitive culling"
agnostic_reason: "forecast_hypothesis"
decisive_test: "2028 年旗舰显卡发布后实测千万动态图元硬件剔除耗时是否低于 0.5ms"
evidence_sources:
  - "[[raw/forecast.md#L1-L2]]"
evidence_hashes:
  - "raw/forecast.md#L1-L2:${hashForecast12}"
related_entities:
  - "[[entity/e-hw]]"
falsification_condition: "若 2028 年商用架构仍依赖计算着色器软剔除则预测不成立"
strongest_dissent: "片上高速缓存面积预算可能优先分配给张量核而非固定剔除单元"
debate_ref: "debates/c-forecast.md"
updated: 2026-12-29
---
# Agnostic Claim
`,
  };
}

export function runVerifyRdfSelfTest({ pythonExe = null, asJson = false } = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wiki-rdf-selftest-'));
  const checks = [];
  try {
    const files = buildSelfTestV2Fixture();
    for (const [rel, content] of Object.entries(files)) {
      const full = path.join(tmpDir, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, content, 'utf8');
    }

    const outDir = path.join(tmpDir, 'reports', 'derived', 'ontology');
    const rdfDir = path.join(outDir, 'rdf');
    fs.mkdirSync(outDir, { recursive: true });

    const model = buildOntologyModel(tmpDir);
    fs.writeFileSync(path.join(outDir, 'ontology.json'), JSON.stringify(model, null, 2) + '\n', 'utf8');
    fs.writeFileSync(path.join(outDir, 'index.html'), renderHtml(model), 'utf8');
    emitRdfArtifacts(model, model._lintResult, rdfDir);

    // Step 1: Healthy v2 RDF + Chinese + "quotes" + LaTeX $O(\log N)$ + M4 parity passes
    const healthyRes = runVerifyRdf(tmpDir, { outDir, pythonExe });
    checks.push({
      id: 'RDF-ST-01-HEALTHY-CHINESE-QUOTES-LATEX-SHACL-AND-SPARQL-PARITY',
      ok:
        healthyRes.ok === true &&
        healthyRes.shacl.conforms === true &&
        healthyRes.do_not_assert.ok === true &&
        healthyRes.affected_parity.ok === true,
      detail: `triples=${healthyRes.shacl.triples}, parity=${healthyRes.affected_parity.exact_matches}/${healthyRes.affected_parity.raw_sources_checked}`,
    });

    // Step 2: Mutate ontology.ttl so refuted claim asserts r:assertedTruth true -> pySHACL MUST kill mutation
    const ttlPath = path.join(rdfDir, 'ontology.ttl');
    const originalTtl = fs.readFileSync(ttlPath, 'utf8');
    const mutatedTtl = originalTtl.replace(
      /(r:cardId "conclusion\/c-bounded--refuted"[\s\S]*?r:doNotAssert true)/,
      '$1 ;\n  r:assertedTruth true',
    );
    const mutationApplied = mutatedTtl !== originalTtl;
    fs.writeFileSync(ttlPath, mutatedTtl, 'utf8');

    const mutatedRes = runVerifyRdf(tmpDir, { outDir, pythonExe });
    checks.push({
      id: 'RDF-ST-02-MUTATION-REFUTED-ASSERTED-TRUTH-KILLED-BY-PYSHACL',
      ok: mutationApplied && mutatedRes.shacl.conforms === false && mutatedRes.ok === false,
      detail: `mutationApplied=${mutationApplied}, conforms=${mutatedRes.shacl.conforms}`,
    });

    // Step 3: Mutate ontology.ttl so agnostic claim asserts r:appliesTo -> pySHACL MUST kill mutation
    const mutatedAppliesTtl = originalTtl.replace(
      /(r:cardId "conclusion\/c-forecast"[\s\S]*?r:doNotAssert true)/,
      '$1 ;\n  r:appliesTo "repo:illegal-binding"',
    );
    const appliesMutationApplied = mutatedAppliesTtl !== originalTtl;
    fs.writeFileSync(ttlPath, mutatedAppliesTtl, 'utf8');
    const mutatedAppliesRes = runVerifyRdf(tmpDir, { outDir, pythonExe });
    checks.push({
      id: 'RDF-ST-03-MUTATION-AGNOSTIC-APPLIES-TO-KILLED-BY-PYSHACL',
      ok: appliesMutationApplied && mutatedAppliesRes.shacl.conforms === false && mutatedAppliesRes.ok === false,
      detail: `mutationApplied=${appliesMutationApplied}, conforms=${mutatedAppliesRes.shacl.conforms}`,
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const allOk = checks.every((c) => c.ok);
  if (asJson) {
    console.log(JSON.stringify({ ok: allOk, checks }, null, 2));
  } else {
    for (const c of checks) {
      console.log(`[SELF-TEST] ${c.ok ? 'PASS' : 'FAIL'} ${c.id} (${c.detail})`);
    }
    console.log(
      `VERIFY_RDF_SELF_TEST: ${checks.filter((c) => c.ok).length}/${checks.length} ${allOk ? 'PASS' : 'FAIL'}`,
    );
  }
  return allOk;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const argv = process.argv.slice(2);
  let rootDir = path.resolve(process.cwd());
  let outDir = null;
  let pythonExe = null;
  let statusFilter = null;
  let canonicalRootsOnly = false;
  let selfTest = false;
  let asJson = false;
  let compatV1 = false;
  const positionals = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--root' && argv[i + 1]) rootDir = path.resolve(argv[++i]);
    else if (arg === '--out' && argv[i + 1]) outDir = path.resolve(argv[++i]);
    else if (arg === '--python' && argv[i + 1]) pythonExe = argv[++i];
    else if (arg === '--status' && argv[i + 1]) statusFilter = argv[++i];
    else if (arg === '--canonical-roots') canonicalRootsOnly = true;
    else if (arg === '--self-test') selfTest = true;
    else if (arg === '--json') asJson = true;
    else if (arg === '--compat-v1') compatV1 = true;
    else if (!arg.startsWith('--')) positionals.push(arg);
  }

  const subcommand = positionals[0] || (selfTest ? 'verify-rdf' : '');
  const subArg = positionals.slice(1).join(' ');
  const strictV2 = compatV1 ? false : null;

  try {
    if (subcommand === 'verify-rdf' && selfTest) {
      const ok = runVerifyRdfSelfTest({ pythonExe, asJson });
      process.exit(ok ? 0 : 1);
    }

    if (subcommand === 'ask') {
      const model = loadOrBuildOntologyModel(rootDir, { outDir, strictV2 });
      const res = queryAsk(model, subArg);
      if (asJson) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(`=== Ontology Query: "${res.query}" ===`);
        console.log(`\n[TRUTH_CORE (assertable=true)] (${res.truth_core.conclusions.length})`);
        if (!res.truth_core.conclusions.length) {
          console.log('  (none)');
        } else {
          for (const c of res.truth_core.conclusions) {
            console.log(`  - ${c.id} [${c.status}] ${c.claim}`);
            console.log(`    scope_boundary: ${c.scope_boundary || '—'}`);
          }
        }
        const auxTotal =
          res.auxiliary_do_not_assert.refuted.length + res.auxiliary_do_not_assert.agnostic.length;
        console.log(`\n[AUXILIARY_DO_NOT_ASSERT (do_not_assert=true)] (${auxTotal})`);
        if (!auxTotal) {
          console.log('  (none)');
        } else {
          for (const r of res.auxiliary_do_not_assert.refuted) {
            console.log(`  - [REFUTED · DO NOT ASSERT] ${r.id}: ${r.claim}`);
            console.log(`    counterexample: ${r.counterexample || '—'}`);
          }
          for (const a of res.auxiliary_do_not_assert.agnostic) {
            console.log(`  - [AGNOSTIC · DO NOT ASSERT] ${a.id} (${a.agnostic_reason}): ${a.claim}`);
            console.log(`    decisive_test: ${a.decisive_test || '—'}`);
          }
        }
      }
      process.exit(0);
    }

    if (subcommand === 'withdraw') {
      if (!subArg) {
        console.error('Usage: node bin/query-ontology.mjs withdraw <raw-relpath> [--canonical-roots] [--json]');
        process.exit(1);
      }
      const lint = runWikiLint(rootDir, { checkGitRaw: false, strictV2 });
      const withdrawal = computeSourceWithdrawal(lint.cards, lint.edges, subArg, rootDir);
      if (asJson) {
        console.log(JSON.stringify(withdrawal, null, 2));
      } else if (canonicalRootsOnly) {
        console.log(`=== Canonical Root IDs for Withdrawn Source ${withdrawal.rawPath} ===`);
        if (!withdrawal.canonicalRootIds.length) {
          console.log('(none)');
        } else {
          for (const id of withdrawal.canonicalRootIds) console.log(id);
        }
      } else {
        console.log(`=== Source Withdrawal Closure for ${withdrawal.rawPath} (exists=${withdrawal.exists}) ===`);
        console.log(
          `Impacted Truth Core (${withdrawal.impactedTruthCore.length}): ${withdrawal.impactedTruthCore.join(', ') || '(none)'}`,
        );
        console.log(
          `Impacted Auxiliary (${withdrawal.impactedAuxiliary.length}): ${withdrawal.impactedAuxiliary.join(', ') || '(none)'}`,
        );
        console.log(
          `Canonical Root IDs (${withdrawal.canonicalRootIds.length}): ${withdrawal.canonicalRootIds.join(', ') || '(none)'}`,
        );
        console.log(`Impacted External Targets (${withdrawal.impactedExternal.length}):`);
        for (const e of withdrawal.impactedExternal) console.log(`  ${e.from} --[${e.type}]--> ${e.target}`);
      }
      process.exit(withdrawal.exists ? 0 : 1);
    }

    if (subcommand === 'auxiliary') {
      if (statusFilter && statusFilter !== 'refuted' && statusFilter !== 'agnostic') {
        console.error(`Invalid --status "${statusFilter}". Allowed: refuted | agnostic`);
        process.exit(1);
      }
      const model = loadOrBuildOntologyModel(rootDir, { outDir, strictV2 });
      const ledger = model.auxiliary_ledger || { do_not_assert: true, refuted: [], agnostic: [] };
      const payload =
        statusFilter === 'refuted'
          ? { do_not_assert: true, status: 'refuted', entries: ledger.refuted, refuted: ledger.refuted }
          : statusFilter === 'agnostic'
            ? { do_not_assert: true, status: 'agnostic', entries: ledger.agnostic, agnostic: ledger.agnostic }
            : ledger;

      if (asJson) {
        console.log(JSON.stringify(payload, null, 2));
      } else {
        console.log('=== AUXILIARY EPISTEMIC LEDGER (DO NOT ASSERT AS FACT) ===');
        if (!statusFilter || statusFilter === 'refuted') {
          console.log(`\nRefuted Dead-Ends (${ledger.refuted.length}):`);
          for (const r of ledger.refuted) {
            console.log(`  - ${r.id}: ${r.claim}`);
            console.log(`    counterexample: ${r.counterexample}`);
            if (r.superseded_by?.length) console.log(`    superseded_by: ${r.superseded_by.join(', ')}`);
          }
        }
        if (!statusFilter || statusFilter === 'agnostic') {
          console.log(`\nAgnostic / Forecast Ledger (${ledger.agnostic.length}):`);
          for (const a of ledger.agnostic) {
            console.log(`  - ${a.id} [${a.agnostic_reason}]: ${a.claim}`);
            console.log(`    decisive_test: ${a.decisive_test}`);
          }
        }
      }
      process.exit(0);
    }

    if (subcommand === 'verify-rdf') {
      const report = runVerifyRdf(rootDir, { outDir, pythonExe, strictV2 });
      if (asJson) {
        console.log(JSON.stringify(report, null, 2));
      } else {
        console.log(`=== W3C RDF / SHACL / SPARQL Parity Verification ===`);
        console.log(`SHACL Conforms: ${report.shacl.conforms} (triples=${report.shacl.triples})`);
        if (!report.shacl.conforms) console.error(report.shacl.report);
        console.log(
          `SPARQL do-not-assert.rq Match: ${report.do_not_assert.ok} (auxiliary=${report.do_not_assert.sparql_auxiliary_ids.length})`,
        );
        console.log(
          `SPARQL affected.rq M4 Set Equality: ${report.affected_parity.ok} (${report.affected_parity.exact_matches}/${report.affected_parity.raw_sources_checked} raw sources matched 100%)`,
        );
        console.log(`OVERALL: ${report.ok ? 'PASS' : 'FAIL'}`);
      }
      process.exit(report.ok ? 0 : 1);
    }

    console.error(
      'Usage: node bin/query-ontology.mjs [--root <dir>] [--python <exe>] <ask|withdraw|auxiliary|verify-rdf> [arg] [--canonical-roots] [--status refuted|agnostic] [--self-test] [--json]',
    );
    process.exit(1);
  } catch (err) {
    console.error(err.message || String(err));
    process.exit(1);
  }
}
