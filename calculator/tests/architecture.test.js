'use strict';
const test = require('node:test');
const assert = require('node:assert');
const P = require('../src/params.js');
const C = require('../src/calc.js');
const K = require('../src/classroom.js');
const National = require('../src/core/national.js');
const Scale = require('../src/core/scale.js');
const Pressure = require('../src/core/pressure.js');
const ResultCenter = require('../src/result_center.js');
const Version = require('../src/version.js');
const Exporter = require('../src/export_service.js');
const near = (actual, expected, tolerance = 1e-6) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}（容差 ${tolerance}）`);
const input = (extra = {}) => ({ householdSize: 3, quick: { electricity: 1, goods: 1 }, ...extra });

test('核心 facade 保持旧接口，课堂不再读取个人私有模型', () => {
  assert.strictEqual(Version.APP_VERSION, require('../package.json').version);
  assert.strictEqual(C._classroomModel, undefined);
  assert.strictEqual(typeof C.personalInventory, 'function');
  assert.strictEqual(typeof C.personalFootprint, 'function');
  assert.strictEqual(typeof C.regionalFootprint, 'function');
  const result = K.calculate(K.DEFAULTS), inventory = C.personalInventory(K.toPersonalInput(K.DEFAULTS), { eqfSet: 'nfa-2026-derived', yieldSet: 'fao-2024', oceanMode: 'account' });
  near(result.modules[0].gha, Math.round(inventory.foodGha * 1e4) / 1e4);
  near(result.modules[1].gha, Math.round(inventory.housingPerCapita * 1e4) / 1e4);
  near(result.modules[2].gha, Math.round(inventory.transportFp.gha * 1e4) / 1e4);
});

test('个人完整六类：直接、估算分摊和总量守恒', () => {
  for (const value of [input(), input({ food: { mode: 'quick', answers: { meat: 0, animal: 0, plant: 0.6 } } }), input({ goodsLevel: 2.5 })]) {
    const result = C.personalFootprint(value), rows = C.LANDS.map((land) => result.by_land[land]);
    assert.deepStrictEqual(Object.keys(result.by_land), C.LANDS);
    near(rows.reduce((sum, row) => sum + row.direct_gha, 0), result.direct.gha, 0.0001);
    near(rows.reduce((sum, row) => sum + row.allocation_gha, 0), result.allocation.applied_gha, 0.0001);
    near(rows.reduce((sum, row) => sum + row.total_gha, 0), result.total_gha, 0.0001);
    near(rows.reduce((sum, row) => sum + row.share, 0), 1, 0.00001);
    assert.ok(rows.every((row) => row.total_gha >= 0 && row.method));
  }
});

test('个人负校准差额显式标记，不静默生成负地类', () => {
  const result = C.personalFootprint(input(), { eqfScale: 100 });
  assert.strictEqual(result.allocation.status, 'negative-gap-clamped-with-warning');
  assert.strictEqual(result.allocation.applied_gha, 0);
  assert.ok(result.warnings.some((warning) => warning.includes('校准分摊为 0')));
  assert.ok(C.LANDS.every((land) => result.by_land[land].allocation_gha === 0));
});

test('国家账户：人口只乘一次，消费六类与五类承载力分列', () => {
  const result = National.nationalAccount(), account = P.ACCOUNTS.china['2023'];
  near(result.ef_consumption.per_capita, C.sumLands(account.efc_components_percapita), 0.0001);
  near(result.ef_consumption.gha_by_land.carbon / result.population, account.efc_components_percapita.carbon, 0.0001);
  near(result.bc.per_capita, C.sumLands(account.biocap_components_percapita), 0.0001);
  assert.strictEqual(result.bc.gha_by_land.carbon, null);
  assert.strictEqual(result.pressure_basis, 'consumption');
  const pressure = Pressure.forRegional(result, 'consumption');
  near(pressure.carbon_share, account.efc_components_percapita.carbon / C.sumLands(account.efc_components_percapita), 0.0001);
  assert.ok(pressure.deficit_gha > 0);
});

test('国家估计年份空分项保持缺项，不回退旧年或填零', () => {
  const result = National.nationalAccount({ year: 2024 });
  assert.strictEqual(result.ef_consumption, null);
  assert.strictEqual(result.ef_production.per_capita, null);
  assert.ok(result.bc.missing.length > 0);
  assert.strictEqual(result.bc.gha, null);
  assert.strictEqual(Pressure.forRegional(result).pressure_ratio, null);
});

test('年平均日只转换展示副本，重复转换幂等且人口不变', () => {
  const annual = C.personalFootprint(input()), day = Scale.present(annual, 'day'), again = Scale.present(annual, 'day');
  near(day.display.total_gha, annual.total_gha / 365);
  assert.deepStrictEqual(day, again);
  assert.strictEqual(annual.total_gha, 3.57);
  assert.strictEqual(day.presentation.period, 'day');
  const national = National.nationalAccount(), nationalDay = Scale.present(national, 'day');
  assert.strictEqual(nationalDay.population, national.population);
  near(nationalDay.display.ef_consumption.per_capita, national.ef_consumption.per_capita / 365);
  assert.strictEqual(nationalDay.display.bc.gha_by_land.carbon, null);
});

test('压力指标固定方向，零分母和缺项返回 null', () => {
  const zero = Pressure.calculate({ efGha: 2, bcGha: 0, carbonGha: 1, population: 1 });
  assert.strictEqual(zero.pressure_ratio, null); assert.strictEqual(zero.deficit_gha, null);
  const missing = Pressure.calculate({ efGha: null, bcGha: 1, carbonGha: null });
  assert.strictEqual(missing.status, 'missing-demand'); assert.strictEqual(missing.carbon_share, null);
  const valid = Pressure.calculate({ efGha: 4, bcGha: 2, carbonGha: 1, population: 2 });
  assert.strictEqual(valid.pressure_ratio, 2); assert.strictEqual(valid.deficit_gha, 2); assert.strictEqual(valid.deficit_per_capita, 1);
});

test('结果中心快照不可变，序号选择最近一次有效结果', () => {
  const center = ResultCenter.createResultCenter(), first = { value: 1 }, second = { value: 2 };
  center.publish('personal', first, { a: 1 }); center.publish('regional', second, { b: 2 });
  const snapshot = center.get('personal'); snapshot.result.value = 99; snapshot.input.a = 99;
  assert.strictEqual(center.get('personal').result.value, 1); assert.strictEqual(center.get('personal').input.a, 1);
  assert.strictEqual(center.target(null).kind, 'regional'); assert.strictEqual(center.target('personal').fromActive, true);
  const frozenTarget = center.target(null); center.publish('regional', { value: 3 }, {});
  assert.strictEqual(frozenTarget.entry.result.value, 2);
  center.publish('regional', null, null); assert.strictEqual(center.get('regional'), null);
});

test('导出 payload 保持八个顶层键并携带同一结果快照', () => {
  const result = C.personalFootprint(input()), payload = Exporter.buildPayload({ kind: 'personal', entry: { result, input: input() } }, '2026.12.16.13');
  assert.deepStrictEqual(Object.keys(payload), ['kind', 'generatedAt', 'app', 'appVersion', 'paramsVersion', 'accountsSource', 'input', 'result']);
  assert.strictEqual(payload.result.total_gha, result.total_gha); assert.deepStrictEqual(payload.result.by_land, result.by_land);
});

