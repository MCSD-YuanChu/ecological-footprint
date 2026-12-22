"use strict";
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const EconomicAccount = require('../src/core/economic_account.js');
const Intensity = require('../src/core/footprint_intensity.js');
const Sector = require('../src/core/sector.js');
const Changting = require('../src/core/changting_economy.js');
const { LANDS } = require('../src/core/land.js');
const economic = require('../src/economic_accounts.js');

const account2023 = economic.accounts.find((account) => account.year === 2023);
const near = (actual, expected, tolerance = 1e-12) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);
const clone = (value) => JSON.parse(JSON.stringify(value));
const lands = (n) => Object.fromEntries(LANDS.map((land) => [land, n]));

function sectorInput() {
  const scope = { regionId: 'demo', year: 2020, footprintBasis: 'production', accountEdition: 'synthetic' };
  const sectors = ['A', 'B'].map((sectorId) => ({ sectorId, valueAdded_亿元: 1 }));
  const account = { year: 2020, region: { id: 'demo' }, classification: 'demo', aggregation: 'total', sectors,
    gdp: { value: 2, unit: '亿元', currency: 'CNY', priceMode: 'current', baseYear: null } };
  const footprint = { ...scope, byLand_gha: lands(10000) };
  const evidence = { ...scope, classification: 'demo', priceMode: 'current', baseYear: null, source: 'synthetic',
    method: 'independent', estimated: false, doubleCountingCheck: 'disjoint', conflicts: [], unallocatedWeight: lands(0),
    rows: [{ sectorId: 'A', direct_gha: lands(2000) }, { sectorId: 'B', direct_gha: lands(8000) }] };
  return { account, footprint, evidence };
}

test('经济强度：yearMismatch 阻断 deficitStatus 与赤字强度，年份无效同样不误报', () => {
  const wrong = Intensity.calculate({ account: account2023, efBasis: 'production', efGha: 20, bcGha: 10, sourceYear: 2024 });
  assert.ok(wrong.missing.includes('yearMismatch'));
  assert.equal(wrong.deficitStatus, null);
  assert.equal(wrong.metrics.deficitIntensity.value, null);
  assert.equal(wrong.metrics.footprintIntensity.value, null);
  assert.equal(wrong.coverage.gdp, false);
  const same = Intensity.calculate({ account: account2023, efBasis: 'production', efGha: 20, bcGha: 10, sourceYear: 2023 });
  assert.equal(same.deficitStatus, 'deficit');
  const noYear = clone(account2023); noYear.year = null;
  assert.equal(Intensity.calculate({ account: noYear, efBasis: 'production', efGha: 20, bcGha: 10 }).deficitStatus, null);
});

test('sector：gdpIn10kCny 判定无效 GDP 时进入 missing 并只阻断依赖总GDP的占比', () => {
  for (const mutate of [
    (account) => { account.gdp.value = 0; },
    (account) => { account.gdp.value = null; },
    (account) => { account.gdp.unit = '元'; },
    (account) => { account.gdp.currency = 'USD'; }
  ]) {
    const input = sectorInput(); mutate(input.account);
    assert.equal(EconomicAccount.gdpIn10kCny(input.account), null);
    const result = Sector.calculate(input);
    assert.ok(result.missing.includes('gdp'));
    assert.equal(result.sectors[0].valueAddedShare, null);
    assert.ok(result.sectors[0].intensity_ghaPer10kCny > 0);
    assert.ok(result.sectors[0].productivity_10kCnyPerGha > 0);
    assert.ok(result.sectors[0].missing.includes('gdp'));
    assert.equal(result.coverage, 1);
  }
  const good = Sector.calculate(sectorInput());
  assert.ok(!good.missing.includes('gdp'));
  assert.equal(good.sectors[0].valueAddedShare, 0.5);
});

test('长汀 2003 六项构成按六项和归一化，保留刊载占比并同源推导模型权重', () => {
  const items = Changting.COMPOSITION_2003;
  const sum = items.reduce((total, item) => total + item.value, 0);
  near(sum, 1.320);
  near(Changting.COMPOSITION_2003_SUM, sum);
  near(Changting.COMPOSITION_2003_PUBLISHED_TOTAL, 1.318);
  near(items.reduce((total, item) => total + item.share, 0), 1);
  near(items.reduce((total, item) => total + item.publishedShare, 0), sum / 1.318);
  for (const item of items) { near(item.share, item.value / sum); near(item.publishedShare, item.value / 1.318); }
  const carbon = items.find((item) => item.land === 'carbon');
  near(Changting.FACTOR_BASELINES.changting2003.energyShare, carbon.share);
  near(Changting.FACTOR_BASELINES.changting2003.bioShare, 1 - carbon.share);
  assert.match(Changting.FACTOR_BASELINES.changting2003.note, /96\.7%.*3\.3%/);
  assert.ok(Changting.AUDIT_NOTES.some((note) => note.includes('六类足迹原值之和')));
});

test('长汀 2024 三产舍入与 2025 人均 GDP 分母有说明，且不改原始值', () => {
  const y24 = Changting.MODERN_STATS.year2024;
  assert.equal(y24.sectorSumTolerance, 0.1);
  near(y24.primary_yi + y24.secondary_yi + y24.tertiary_yi - y24.gdp_yi, 0.1, 1e-9);
  assert.match(y24.roundingNote, /0\.1 亿元.*四舍五入/);
  const y25 = Changting.MODERN_STATS.year2025;
  assert.equal(y25.gdp_per_capita_denominator, '年平均常住人口');
  assert.match(y25.gdp_per_capita_note, /年平均常住人口/);
  assert.match(y25.gdp_per_capita_note, /38\.6/);
  assert.ok(Changting.AUDIT_NOTES.some((note) => note.includes('2024 年统计公报') && note.includes('0.1 亿元')));
  assert.ok(Changting.AUDIT_NOTES.some((note) => note.includes('年平均常住人口')));
});

test('经济 README 限定 dataCutoff 范围且不伪造来源访问日期', () => {
  const readme = fs.readFileSync(path.join(__dirname, '..', 'data', 'economic', 'README.md'), 'utf8');
  assert.match(readme, /dataCutoffAt.*只约束 canonical GDP 发布记录的.*publishedAt/);
  assert.match(readme, /accessedAt=2026-12-18/);
  assert.match(readme, /不得为对齐截止日而改写为更早日期/);
  const sources = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'economic', 'sources.json'), 'utf8'));
  const late = sources.sources.filter((source) => source.accessedAt === '2026-12-18').map((source) => source.id).sort();
  assert.deepEqual(late, ['nefba-2026-baseline', 'nefba-2026-workbook']);
});
