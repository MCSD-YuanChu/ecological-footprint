'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { verifyDataset } = require('../tools/verify_historical.js');
const data = require('../data/historical/gcb_china_world.json');

const rows = data.records.map(record => Object.fromEntries(data.fields.map((key, i) => [key, record[i]])));
const areas = ['China', 'World'];
const models = ['BLUE', 'OSCAR', 'LUCE'];
const series = (area, type, model = null) => rows.filter(row =>
  row.area === area && row.emissionType === type && row.model === model);

test('GCB v1.0 两个官方对象、许可及各序列逐年覆盖', () => {
  assert.equal(data.datasetId, 'gcb-china-world');
  assert.equal(data.meta.url, 'https://doi.org/10.18160/GCP-2025');
  assert.equal(data.meta.license, 'CC BY 4.0');
  assert.equal(data.meta.version, '1.0');
  for (const source of Object.values(data.meta.sources)) {
    const objectId = Buffer.from(source.sha256, 'hex').toString('base64url').slice(0, 24);
    assert.equal(source.url, `https://meta.icos-cp.eu/objects/${objectId}`);
  }
  assert.deepEqual(verifyDataset(data), { errors: [], years: 175, zeroValues: 41, nullValues: 53, records: 1540 });
  for (const area of areas) {
    for (const type of ['territorial', 'consumption', 'transfer', ...models]) {
      const group = models.includes(type) ? series(area, 'landUseChange', type) : series(area, type);
      const start = ['consumption', 'transfer'].includes(type) ? 1990 : 1850;
      assert.deepEqual(group.map(row => row.year), Array.from({ length: 2025 - start }, (_, i) => start + i));
    }
  }
});

test('原表空白保留为 null，不覆盖零值，不转换碳单位或合计土地模型', () => {
  for (const { area, year, emissionType, unit, value, flag, sourceValue } of rows) {
    const missing = area === 'China' && ((emissionType === 'territorial' && (year < 1899 || year === 1900 || year === 1901)) ||
      (['consumption', 'transfer'].includes(emissionType) && year === 2024));
    assert.equal(unit, 'MtC/yr');
    assert.equal(flag, missing ? 'missing' : 'source-estimate');
    assert.equal(value === null, missing);
    if (emissionType !== 'transfer' || missing) assert.equal(value, sourceValue);
  }
  const china = series('China', 'territorial');
  assert.equal(china.find(row => row.year === 1899).value, 0);
  assert.equal(china.at(-1).value, 3353.9947474704);
  assert.equal(series('World', 'territorial').at(-1).value, 10534.5464062896);
  assert.deepEqual(models.map(model => series('China', 'landUseChange', model).at(-1).value),
    [-87.17728, -106.72884, -9.34549]);
});

test('独立核对全部可比年份：消费减属地等于转移，与来源净出口符号相反', () => {
  for (const area of areas) {
    const territorial = new Map(series(area, 'territorial').map(row => [row.year, row.value]));
    const consumption = new Map(series(area, 'consumption').map(row => [row.year, row.value]));
    let checked = 0;
    for (const { year, sourceValue, value } of series(area, 'transfer')) {
      if (value === null) continue;
      assert.ok(Number.isFinite(sourceValue) && Number.isFinite(territorial.get(year)) && Number.isFinite(consumption.get(year)));
      assert.equal(value + sourceValue, 0);
      assert.ok(Math.abs(consumption.get(year) - territorial.get(year) - value) < 1e-9, `${area} ${year}`);
      if (area === 'World') assert.equal(value, 0);
      checked++;
    }
    assert.equal(checked, area === 'China' ? 34 : 35);
  }
  assert.equal(series('China', 'transfer')[0].sourceValue, 33.5053454396932);
});
