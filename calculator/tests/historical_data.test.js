'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const P = require('../src/params.js');
const National = require('../src/core/national.js');
const Simple = require('../src/core/simple.js');
const Historical = require('../tools/verify_historical.js');

const root = path.join(__dirname, '..');
const baseline = JSON.parse(fs.readFileSync(path.join(root, 'data', 'baselines_2026.json'), 'utf8'));
const registry = JSON.parse(fs.readFileSync(path.join(root, 'data', 'economic', 'sources.json'), 'utf8'));
const expectedYears = Array.from({ length: 65 }, (_, index) => String(1961 + index));

test('NEFBA 官方全历史数据集覆盖中国与世界 1961—2025', () => {
  assert.equal(baseline.schemaVersion, 'ef-historical-dataset/v1');
  assert.equal(baseline.datasetId, 'nefba-2026-china-world');
  assert.deepEqual(Object.keys(baseline.china), expectedYears);
  assert.deepEqual(Object.keys(baseline.world), expectedYears);
  assert.deepEqual(baseline.meta.coverage, { status: 'complete-for-source', firstYear: 1961, lastYear: 2025, expectedYears: 65, chinaYears: 65, worldYears: 65, estimatedYears: [2024, 2025], missingYears: [] });
  const digest = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'data', 'NEFBA_2026_public.xlsx'))).digest('hex');
  assert.equal(digest, baseline.meta.sha256);
  for (const id of ['nefba-2026-workbook', 'nefba-2026-baseline']) {
    const source = registry.sources.find(item => item.id === id);
    assert.equal(source.dataYears.length, 65);
    assert.equal(source.dataYears[0], 1961);
    assert.equal(source.dataYears.at(-1), 2025);
  }
});

test('NEFBA 2003 精确账户使用原始总量与人口而非 2023 或刊载两位值', () => {
  const account = National.nationalAccount({ country: 'china', year: 2003 });
  assert.equal(account.year, 2003);
  assert.equal(account.population, 1324510000);
  assert.equal(account.ef_consumption.published_per_capita, 1.92);
  assert.equal(account.ef_consumption.component_sum_per_capita, 1.922314);
  assert.deepEqual(account.ef_consumption.percapita_by_land, { crop: 0.25763, forest: 0.166504, grazing: 0.125647, fishing: 0.070498, built: 0.111819, carbon: 1.190216 });
  assert.equal(account.bc.per_capita, 0.7182);
  assert.equal(P.ACCOUNTS.china['2003'].eqf_times_yf.crop, 2.607267);
  assert.notEqual(account.ef_consumption.per_capita, National.nationalAccount({ year: 2023 }).ef_consumption.per_capita);
});

test('长汀 2003 全国基准使用官方县级人口而非论文反推人口', () => {
  const result = Simple.regional({ city: 'changting', year: 2003 });
  assert.equal(result.residents, 492370);
  assert.equal(result.population_reference.value, 492370);
  assert.match(result.population_reference.source, /福建统计年鉴 2004 表 17-6 XLS/);
  assert.equal(result.population_reference.url, 'https://tjj.fujian.gov.cn/tongjinianjian/dz04/xls/1706.xls');
  assert.equal(result.accounting.accountYear, 2003);
  assert.equal(result.bc.factor_year, 2003);
});

test('NEFBA 估计年不回填旧年分项，精确缺年不找最近年份', () => {
  for (const year of [2024, 2025]) {
    const account = National.nationalAccount({ year });
    assert.equal(account.ef_consumption, null);
    assert.equal(account.ef_production.published_per_capita, year === 2024 ? 3.47 : 3.48);
    assert.equal(account.bc.per_capita, null);
    assert.ok(account.coverage.missing.includes('efp.components'));
  }
  assert.throws(() => National.nationalAccount({ year: 1900 }), /未找到 china 1900 年国家账户/);
  assert.throws(() => National.nationalAccount({ year: 2026 }), /未找到 china 2026 年国家账户/);
});

test('NEFBA UMD 可由公开派生 JSON 确定性重建', () => {
  const result = spawnSync(process.execPath, ['tools/build_accounts.js', '--check'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /1961—2025/);
});

test('FAOSTAT 与 FishStat 全历史记录结构、年份、零值和缺项全部通过', () => {
  const results = Historical.verifyAll();
  assert.deepEqual(results.map(result => [result.datasetId, result.records, result.years]), [
    ['faostat-qcl-china-world', 80643, 64], ['faostat-fo-china-world', 32715, 64],
    ['faostat-tcl-china-world', 238312, 64], ['fishstat-production-china', 16756, 75],
    ['fishstat-trade-china', 22407, 49], ['mee-electricity-factors-china', 120, 3],
    ['gcb-china-world', 1540, 175]
  ]);
  for (const result of results) assert.deepEqual(result.errors, [], result.file);
  assert.ok(results[0].nullValues > 0, 'FAO 原始空值必须保留');
  assert.ok(results.slice(0, 5).every(result => result.zeroValues > 0), '官方真实零值不得改为缺失');
});

test('历史数据集校验拒绝非有限值和错误的年份覆盖', () => {
  const valid = { schemaVersion: 'ef-historical-dataset/v1', datasetId: 'fixture', meta: { selectedRows: 2, yearCount: 2, firstYear: 2002, lastYear: 2003 }, fields: ['year', 'value'], records: [[2002, 0], [2003, null]] };
  assert.equal(Historical.verifyDataset(valid).errors.length, 0);
  assert.ok(Historical.verifyDataset({ ...valid, records: [[2002, 0], [2003, NaN]] }).errors.some(error => error.includes('value')));
  assert.ok(Historical.verifyDataset({ ...valid, meta: { ...valid.meta, yearCount: 3 } }).errors.some(error => error.includes('yearCount')));
});

test('全部历史数据集的来源索引和文件哈希保持同步', () => {
  const result = spawnSync(process.execPath, ['tools/build_historical.js', '--check'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const index = JSON.parse(fs.readFileSync(path.join(root, 'data', 'historical', 'index.json'), 'utf8'));
  assert.equal(index.schemaVersion, 'ef-historical-index/v1');
  assert.equal(index.datasets.length, 8);
  assert.deepEqual(index.coverageRegistries.map(entry => [entry.id, entry.kind, entry.coverage, entry.sources, entry.tables]), [['nbs-public-china', 'coverage-only', 'partial', 175, 147], ['nbs-recovered-china', 'coverage-only', 'partial', 98, 98]]);
  assert.deepEqual(index.reconstructions.map(entry => [entry.id, entry.status, entry.calculatedYears, entry.comparedYears]), [['changting-production-proxy-1993-yields', 'partial-production-proxy', 11, 6]]);
  assert.ok(index.datasets.every(dataset => /^[0-9a-f]{64}$/.test(dataset.sha256) && !dataset.path.startsWith('/')));
});
