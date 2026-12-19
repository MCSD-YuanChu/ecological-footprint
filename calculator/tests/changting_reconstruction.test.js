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

test('六年论文差异均由对应分项计算，2003 与页面复算完全一致', () => {
  const expected = [
    [2000, 0.83229, 0.936, -0.10371], [2001, 0.839761, 1.073, -0.233239],
    [2002, 0.874224, 1.088, -0.213776], [2003, 0.896889, 1.132, -0.235111],
    [2004, 0.972016, 1.246, -0.273984], [2005, 1.024186, 1.309, -0.284814]
  ];
  assert.deepEqual(data.years.filter(row => row.paper).map(row => [row.year, row.knownSubtotal, row.paper.knownSubtotal, row.paper.knownDelta]), expected);
  for (const row of data.years.filter(item => item.paper)) {
    for (const land of ['crop', 'grazing', 'fishing']) assert.equal(row.paper.deltaByLand[land], Math.round((row.byLand[land] - row.paper.byLand[land]) * 1e6) / 1e6);
  }
  const current = Cases.changtingPrimary2003(), row = data.years.find(item => item.year === 2003);
  assert.equal(row.knownSubtotal, current.known_subtotal);
  assert.deepEqual(row.paper.knownDelta, current.known_delta);
  assert.deepEqual([row.byLand.crop, row.byLand.grazing, row.byLand.fishing], current.comparisons.map(item => item.recalculated));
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
