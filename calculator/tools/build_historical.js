'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'data', 'historical', 'index.json');
const ENTRIES = [
  ['nefba-2026-china-world', '../baselines_2026.json'],
  ['faostat-qcl-china-world', 'faostat_qcl.json'],
  ['faostat-forestry-china-world', 'faostat_forestry.json'],
  ['faostat-trade-china-world', 'faostat_trade.json'],
  ['fishstat-production-china', 'fishstat_production_china.json'],
  ['fishstat-trade-china', 'fishstat_trade_china.json'],
  ['mee-electricity-factors-china', 'electricity_factors.json'],
  ['gcb-china-world', 'gcb_china_world.json']
];
const COVERAGE_ENTRIES = [['nbs-public-china', 'nbs_public_china.json'], ['nbs-recovered-china', 'nbs_recovered_china.json']];
const RECONSTRUCTION_ENTRIES = [['changting-production-proxy-1993-yields', 'changting_reconstruction.json']];
function build() {
  const datasets = ENTRIES.map(([id, relative]) => {
    const file = path.join(ROOT, 'data', 'historical', relative), bytes = fs.readFileSync(file), data = JSON.parse(bytes);
    const records = data.records ? data.records.length : Object.keys(data.china).length + Object.keys(data.world).length;
    const coverage = data.meta.coverage || { firstYear: data.meta.firstYear, lastYear: data.meta.lastYear, yearCount: data.meta.yearCount, missingYears: data.meta.missingYears };
    return { id, path: relative.startsWith('..') ? 'data/baselines_2026.json' : `data/historical/${relative}`, records, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), sourceUrl: data.meta.url, license: data.meta.license, coverage };
  });
  const coverageRegistries = COVERAGE_ENTRIES.map(([id, relative]) => {
    const file = path.join(ROOT, 'data', 'historical', relative), bytes = fs.readFileSync(file), data = JSON.parse(bytes);
    return { id, path: `data/historical/${relative}`, kind: data.kind, coverage: data.coverage, sources: Object.keys(data.sources).length, tables: data.tables.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') };
  });
  const reconstructions = RECONSTRUCTION_ENTRIES.map(([id, relative]) => {
    const file = path.join(ROOT, 'data', 'historical', relative), bytes = fs.readFileSync(file), data = JSON.parse(bytes);
    return { id, path: `data/historical/${relative}`, status: data.status, calculatedYears: data.coverage.calculatedYears.length, comparedYears: data.coverage.comparedYears.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') };
  });
  return JSON.stringify({ schemaVersion: 'ef-historical-index/v1', datasets, coverageRegistries, reconstructions }, null, 2) + '\n';
}
const content = build();
if (process.argv.includes('--check')) {
  if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== content) throw new Error('historical/index.json 已过期');
  console.log('historical/index.json 与全部登记数据集一致。');
} else {
  fs.writeFileSync(OUT, content); console.log(`written ${OUT}`);
}
if (require.main !== module) module.exports = { build };
