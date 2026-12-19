'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Cases = require('../src/cases.js');
const { render } = require('../tools/audit_cases.js');

const check = (audit, caseId, year, id) => {
  const item = audit.cases.find(entry => entry.id === caseId);
  const row = item.rows.find(entry => entry.year === year);
  return row.checks.find(entry => entry.id === id);
};
const near = (actual, expected, tolerance = 0.0001) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);

test('论文全量审计覆盖三组十二年和非论文土地底表排除项', () => {
  const audit = Cases.auditAll();
  assert.deepEqual(audit.cases.map(item => item.rows.length), [1, 5, 6]);
  assert.deepEqual(audit.summary, { paperYears: 12, checks: 66, match: 37, roundingConsistent: 27, discrepancy: 2, fullyReproducibleYears: 0 });
  assert.equal(audit.excluded[0].id, 'sanming2023_landbase');
  assert.match(audit.excluded[0].reason, /无对应论文刊载 EF/);
  assert.doesNotMatch(audit.excluded[0].reason, /承载力缺项/);
});

test('三明原表算术、推导赤字与现代能源缺项均显式保留', () => {
  const audit = Cases.auditAll();
  near(check(audit, 'sanming2020', 2020, 'ef_components').recalculated, 2.5341);
  assert.equal(check(audit, 'sanming2020', 2020, 'ef_components').status, 'rounding-consistent');
  assert.equal(check(audit, 'sanming2020', 2020, 'bc_components').recalculated, 1.2435);
  assert.equal(check(audit, 'sanming2020', 2020, 'bc_deducted').status, 'match');
  const row = audit.cases[0].rows[0];
  assert.deepEqual(row.derived, { deficitBeforeDeduction: 1.2905, deficitAfterDeduction: 1.4397, narrativeDeficit: 1.44 });
  assert.equal(Cases.SANMING.paperTable4.deficit, undefined);
  const reproduced = Cases.reproduce('sanming2020');
  near(reproduced.comparison.original_bio, 0.7922198202, 1e-9);
  near(reproduced.comparison.adjusted_bio, 0.7137888263, 1e-9);
  for (const step of reproduced.steps.slice(7)) {
    assert.deepEqual(step.energy_missing, ['otheroil（缺 ncv）']);
    assert.deepEqual(step.energy_coverage, { fuels_listed: 10, fuels_missing: 1 });
    assert.match(step.notes.join(''), /能源覆盖率 9\/10/);
  }
});

test('福建五年三表及分地类赤字全部在舍入界内，替代参数不冒充纠错', () => {
  const audit = Cases.auditAll(), item = audit.cases.find(entry => entry.id === 'fujian2006_2010');
  assert.equal(item.rows.flatMap(row => row.checks).filter(entry => entry.status === 'discrepancy').length, 0);
  assert.deepEqual(item.rows.map(row => row.checks.find(entry => entry.id === 'ef_components').recalculated), [4.2525, 4.3034, 4.5198, 4.7356, 5.0103]);
  assert.deepEqual(item.rows.map(row => row.checks.find(entry => entry.id === 'deficit_from_published_totals').delta), [-0.00004, 0.00001, 0.00001, 0.00003, -0.00004]);
  assert.deepEqual(item.rows.map(row => row.derived.deficitFromAvailable), [3.85424, 3.90741, 4.12534, 4.34075, 4.59049]);
  const steps = Cases.reproduce('fujian2006_2010', { year: 2010 }).steps;
  assert.match(steps[0].notes.join(''), /未明确表 3 必须使用哪一种/);
  assert.match(steps[1].why, /替代参数情景，不是纠正转录/);
  assert.doesNotMatch(steps[2].why, /低估修正幅度/);
  assert.match(steps[4].notes.join(''), /2009 年为 1.1916（刊载 1.1915）/);
  const series = Cases.fujianSeries();
  near(series[4].ef_fossil_fix, 3.4584);
  near(series[4].ef_full_fix, 3.5123);
  near(series[4].bc_full_fix, 0.53185, 1e-8);
});

test('长汀六年分项、人口约束和正文占比分别判定', () => {
  const audit = Cases.auditAll(), id = 'changting2000_2005';
  assert.deepEqual(Cases.CHANGTING.years.map(year => check(audit, id, year, 'ef_components').recalculated), [1.084, 1.246, 1.257, 1.32, 1.418, 1.502]);
  assert.deepEqual(Cases.CHANGTING.years.map(year => check(audit, id, year, 'ef_components').status), ['rounding-consistent', 'match', 'rounding-consistent', 'rounding-consistent', 'rounding-consistent', 'discrepancy']);
  assert.equal(check(audit, id, 2003, 'built_share_narrative').status, 'discrepancy');
  assert.equal(check(audit, id, 2003, 'bc_deducted_from_published_gross').status, 'rounding-consistent');
  const derived = audit.cases.find(item => item.id === id).derived2003;
  assert.ok(derived.forestMinimumPopulation > derived.deductedMaximumPopulation);
  near(derived.populationFromGrossTotal, 493819.415443, 1e-6);
  const steps = Cases.reproduce(id, { year: 2003 }).steps;
  assert.match(steps[2].why, /敏感性情景/);
  assert.match(steps[3].notes.join(''), /建筑用地.*不相容/);
  assert.match(steps[3].notes.join(''), /六年化石燃料单项占比均大于 3%/);
  assert.match(steps[5].notes.join(''), /2.32.*原文列 2.30/);
});

test('论文审计报告确定性生成并与仓库版本一致', () => {
  const audit = Cases.auditAll(), first = render(audit), second = render(Cases.auditAll());
  assert.equal(first, second);
  assert.match(first, /\| 12 \| 66 \| 37 \| 27 \| 2 \| 0 \|/);
  assert.match(first, /完整底层复现年份为 0/);
  const saved = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', '论文算例_全量重算校验.md'), 'utf8');
  assert.equal(saved, first);
});
