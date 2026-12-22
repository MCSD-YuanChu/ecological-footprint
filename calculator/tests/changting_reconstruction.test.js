'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const Cases = require('../src/cases.js');
const Pipeline = require('../tools/reconstruct_changting.js');

const root = path.join(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data', 'historical', 'changting_reconstruction.json'), 'utf8'));

test('归档哈希、全历史提取和复算覆盖在结果中完整登记', () => {
  assert.equal(data.schemaVersion, 'ef-paper-reconstruction/v1');
  assert.equal(data.status, 'partial-production-proxy');
  assert.deepEqual(data.archive, {
    verifiedFiles: 250, totalBytes: 22619977, seriesRows: 423,
    manifestSha256: data.archive.manifestSha256, seriesSha256: data.archive.seriesSha256
  });
  assert.match(data.archive.manifestSha256, /^[0-9a-f]{64}$/);
  assert.match(data.archive.seriesSha256, /^[0-9a-f]{64}$/);
  assert.equal(data.coverage.historyFirstYear, 1999);
  assert.equal(data.coverage.historyLastYear, 2025);
  assert.deepEqual(data.coverage.calculatedYears, Array.from({ length: 11 }, (_, index) => 1999 + index));
  assert.deepEqual(data.coverage.comparedYears, [2000, 2001, 2002, 2003, 2004, 2005]);
  assert.ok(data.years.every(row => row.ef_per_capita === null));
  assert.equal(Pipeline.renderReport(data), fs.readFileSync(path.join(root, '..', 'docs', '长汀_同口径复算与论文差异校验.md'), 'utf8'));
});

test('六年生产代理与论文消费分列，2003 与页面复算一致', () => {
  const expected = [
    [2000, 0.767497, 0.936, -0.168503], [2001, 0.773519, 1.073, -0.299481],
    [2002, 0.811517, 1.088, -0.276483], [2003, 0.836427, 1.132, -0.295573],
    [2004, 0.910321, 1.246, -0.335679], [2005, 0.957289, 1.309, -0.351711]
  ];
  assert.deepEqual(data.years.filter(row => row.paper).map(row => [row.year, row.knownSubtotal, row.paper.knownSubtotal, row.paper.knownDelta]), expected);
  for (const row of data.years.filter(item => item.paper)) {
    assert.equal(row.comparison_status, 'non-comparable');
    for (const land of ['crop', 'grazing', 'fishing']) assert.equal(row.paper.deltaByLand[land], Math.round((row.byLand[land] - row.paper.byLand[land]) * 1e6) / 1e6);
  }
  const current = Cases.changtingPrimary2003(), row = data.years.find(item => item.year === 2003);
  assert.equal(row.production_proxy.known_subtotal, current.production_proxy.known_subtotal);
  assert.equal(current.known_subtotal, 0.836427);
  assert.equal(current.known_delta, -0.295573);
  assert.deepEqual(current.comparisons.map(item => item.recalculated), [0.253457, 0.417734, 0.165235]);
  assert.deepEqual(row.paper_consumption, current.paper_consumption ? { by_land: current.paper_consumption.by_land, known_subtotal: current.paper_consumption.known_subtotal, source: current.paper_consumption.source } : null);
  assert.deepEqual([row.byLand.crop, row.byLand.grazing, row.byLand.fishing], [current.production_proxy.by_land.crop, current.production_proxy.by_land.grazing, current.production_proxy.by_land.fishing]);
  assert.equal(current.comparison_status, 'non-comparable');
  assert.ok(row.missing.includes('crop.oil') && row.missing.includes('grazing.eggs') && row.missing.includes('grazing.milk') && row.missing.includes('grazing.poultry'));
  assert.equal(row.cropItems.oil.gha_per_capita, null);
  assert.equal(row.cropItems.grain.fao_item, 'Cereals, primary');
  assert.equal(row.cropItems.grain.fao_unit, 'kg/ha');
  assert.equal(row.cropItems.grain.fao_flag, 'A');
});

test('本地原件存在时重复执行 250 份哈希和生成一致性检查', context => {
  const archive = process.env.EF_CHANGTING_ARCHIVE || path.join(root, '..', 'docs', 'research', 'changting-primary');
  if (!fs.existsSync(archive)) return context.skip('本地长汀原件未挂载');
  const result = spawnSync(process.execPath, ['tools/reconstruct_changting.js', '--archive', archive, '--check'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /250 archives, 423 history rows, 11 calculated years, 6 paper comparisons/);
  const history = JSON.parse(fs.readFileSync(path.join(archive, 'changting-history.json'), 'utf8'));
  assert.equal(history.records.length, 423);
  assert.equal(history.meta.visibility, 'local-only');
});
