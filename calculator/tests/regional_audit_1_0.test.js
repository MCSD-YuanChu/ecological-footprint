'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Bio = require('../src/core/bio.js');
const Regional = require('../src/core/regional.js');
const National = require('../src/core/national.js');
const P = require('../src/params.js');

const AREAS = { crop: 0, forest: 0, grazing: 0, fishing: 0, built: 0 };
const YIELDS = { timber: 1, meat: 100, fish: 100 };
const zeroElectricity = () => ({ kWh: 0 });
const zeroCarbon = () => ({ co2_t: 0 });
const componentCoverage = () => ({ bioImports: true, bioExports: true, electricityImports: true, electricityExports: true, fuelUpstreamCarbonImports: true, fuelUpstreamCarbonExports: true, embodiedCarbonImports: true, embodiedCarbonExports: true });
function completeInput() {
  return { population: 100, bio: [{ product: 'grain', amount: 1000 }, { product: 'timber', amount: 1 }, { product: 'meat', amount: 100 }, { product: 'fish', amount: 100 }], bioImports: [], bioExports: [], energy: { fuels: { rawcoal: 1 }, boundary: 'primary' }, builtUp_ha: 0, areas: AREAS,
    tradeCoverage: componentCoverage(), electricityImports: zeroElectricity(), electricityExports: zeroElectricity(), fuelUpstreamCarbonImports: { co2_t: 3, source: '合成测试', dataYear: 2023 }, fuelUpstreamCarbonExports: zeroCarbon(), embodiedCarbonImports: zeroCarbon(), embodiedCarbonExports: zeroCarbon() };
}

test('现代单产缺项不回退旧值，显式 legacy 仍复现历史参数', () => {
  const items = ['eggs', 'meat', 'poultry', 'milk', 'fish', 'timber'].map((product) => ({ product, amount: 1 }));
  const modern = Bio.bioFootprint(items, { yieldSet: 'fao-2024' });
  assert.strictEqual(modern.gha, null); assert.strictEqual(modern.items.length, 0); assert.strictEqual(modern.missing.length, 6);
  const legacy = Bio.bioFootprint(items, { yieldSet: 'legacy-1990s' });
  assert.ok(legacy.gha > 0); assert.strictEqual(legacy.missing.length, 0); assert.ok(legacy.items.every((row) => row.yield !== null));
});

test('缺能源时已知小计保留，完整总量、碳占比和敏感性派生为空', () => {
  const result = Regional.regionalFootprint({ population: 100, bio: [{ product: 'grain', amount: 1000 }], builtUp_ha: 0, areas: AREAS });
  assert.strictEqual(result.ef_production.gha, null); assert.ok(result.ef_production.known_gha > 0); assert.strictEqual(result.carbon_share, null);
  const sensitivity = Regional.regionalSensitivity({ population: 100, bio: [{ product: 'grain', amount: 1000 }], builtUp_ha: 0, areas: AREAS });
  assert.ok(sensitivity.rows.every((row) => row.carbon_share === null && row.ef_per_capita === null));
});

test('单地类负消费即使总量为正也阻断结果并记录异常', () => {
  const result = Regional.regionalFootprint({ population: 100, bio: [{ product: 'grain', amount: 0 }, { product: 'fish', amount: 5000 }], bioImports: [{ product: 'grain', amount: 0 }], bioExports: [{ product: 'grain', amount: 1 }], energy: { fuels: { rawcoal: 0 }, boundary: 'primary' }, builtUp_ha: 0, areas: AREAS });
  assert.strictEqual(result.ef_consumption, null); assert.strictEqual(result.trade_adjusted.gha, null);
  assert.ok(result.coverage.missing.includes('trade.negative.crop')); assert.strictEqual(result.boundary, 'partial-bio-trade-adjusted');
});

test('只有生物贸易时保留混合结果但不冒充完整消费', () => {
  const result = Regional.regionalFootprint({ population: 100, bio: [{ product: 'grain', amount: 1000 }], bioImports: [{ product: 'grain', amount: 500 }], bioExports: [{ product: 'grain', amount: 100 }], energy: { fuels: { rawcoal: 1 }, boundary: 'primary' }, builtUp_ha: 0, areas: AREAS });
  assert.strictEqual(result.ef_consumption, null); assert.strictEqual(result.trade_adjusted.scope, 'partial-bio-trade-adjusted');
  assert.ok(result.ef_consumption_missing.includes('tradeCoverage.electricityImports')); assert.ok(result.warnings.some((text) => text.includes('不能称为完整消费足迹')));
});

test('完整消费只调整上游和电力等净贸易，不重复计算当地燃烧', () => {
  const result = Regional.regionalFootprint(completeInput(), { yieldOverrides: YIELDS });
  assert.ok(result.ef_consumption); assert.strictEqual(result.boundary, 'production+consumption');
  const delta = result.ef_consumption.known_gha_by_land.carbon - result.ef_production.known_gha_by_land.carbon;
  assert.ok(Math.abs(delta - 3 * result.carbon.K) < 1e-3); assert.deepStrictEqual(result.ef_consumption_missing, []);
  const notApplicable = completeInput();
  notApplicable.tradeCoverage.fuelUpstreamCarbonImports = 'not-applicable'; delete notApplicable.fuelUpstreamCarbonImports;
  notApplicable.tradeCoverage.bioImports = 'not-applicable';
  assert.ok(Regional.regionalFootprint(notApplicable, { yieldOverrides: YIELDS }).ef_consumption, '明确不适用且未填流量的方向可形成完整消费');
  const conflict = JSON.parse(JSON.stringify(notApplicable));
  conflict.fuelUpstreamCarbonImports = { co2_t: 1, source: '冲突测试', dataYear: 2023 };
  const blocked = Regional.regionalFootprint(conflict, { yieldOverrides: YIELDS });
  assert.strictEqual(blocked.ef_consumption, null); assert.ok(blocked.ef_consumption_missing.includes('tradeCoverage.fuelUpstreamCarbonImports.conflict'));
  const bioConflict = completeInput(); bioConflict.tradeCoverage.bioImports = 'not-applicable'; bioConflict.bioImports = [{ product: 'grain', amount: 1 }];
  assert.ok(Regional.regionalFootprint(bioConflict, { yieldOverrides: YIELDS }).ef_consumption_missing.includes('tradeCoverage.bioImports.conflict'));
});

test('贸易行缺单产同样阻断完整消费，不按零计入', () => {
  const input = completeInput(); input.bioImports = [{ product: 'eggs', amount: 1 }];
  const result = Regional.regionalFootprint(input, { yieldOverrides: YIELDS });
  assert.strictEqual(result.ef_consumption, null);
  assert.ok(result.ef_consumption_missing.some((key) => key.includes('bioImports.eggs')));
  assert.ok(result.coverage.missing.some((key) => key.includes('bioImports.eggs')));
});

test('终端混合口径未经属地拆分不能生成完整消费', () => {
  const input = completeInput(); input.energy.boundary = 'terminal'; input.energy.electricity_kWh = 0;
  const result = Regional.regionalFootprint(input, { yieldOverrides: YIELDS });
  assert.strictEqual(result.ef_consumption, null); assert.ok(result.ef_consumption_missing.includes('energy.territorial-split'));
});

test('EEIO 可独立核算但与分项贸易重叠时阻断', () => {
  const input = completeInput(), coverage = { bioImports: true, bioExports: true, eeioCarbonImports: true, eeioCarbonExports: true };
  const eeio = { ...input, carbonTradeMode: 'eeio', tradeCoverage: coverage, eeioCarbonImports: { co2_t: 3, source: '合成 EEIO', dataYear: 2023 }, eeioCarbonExports: zeroCarbon() };
  delete eeio.electricityImports; delete eeio.electricityExports; delete eeio.fuelUpstreamCarbonImports; delete eeio.fuelUpstreamCarbonExports; delete eeio.embodiedCarbonImports; delete eeio.embodiedCarbonExports;
  assert.ok(Regional.regionalFootprint(eeio, { yieldOverrides: YIELDS }).ef_consumption);
  const overlap = Regional.regionalFootprint({ ...eeio, electricityImports: zeroElectricity() }, { yieldOverrides: YIELDS });
  assert.strictEqual(overlap.ef_consumption, null); assert.ok(overlap.ef_consumption_missing.includes('carbonTrade.overlap'));
});

test('国家账户负分项进入缺项，不输出消费合计', () => {
  const original = P.ACCOUNTS.china['2023'].efc_components_percapita.crop;
  try {
    P.ACCOUNTS.china['2023'].efc_components_percapita.crop = -0.1;
    const result = National.nationalAccount({ year: 2023 });
    assert.strictEqual(result.ef_consumption, null); assert.ok(result.coverage.missing.includes('efc.negative.crop'));
  } finally { P.ACCOUNTS.china['2023'].efc_components_percapita.crop = original; }
});

test('任一碳通量缺失时净通量为 null，不按零相加', () => {
  const input = completeInput(); delete input.electricityExports;
  const result = Regional.regionalFootprint(input, { yieldOverrides: YIELDS });
  assert.strictEqual(result.carbon_trade.net_co2_t, null); assert.strictEqual(result.ef_consumption, null);
});

test('终端与生物贸易混合边界阻断生产口径跨尺度差值', () => {
  const input = completeInput(); input.energy.boundary = 'terminal'; input.energy.electricity_kWh = 0; input.bioImports = [{ product: 'fish', amount: 1 }];
  const result = Regional.regionalFootprint(input, { yieldOverrides: YIELDS });
  assert.strictEqual(result.boundary, 'terminal-demand-mixed+bio-trade-adjusted');
  const comparison = Regional.crossScaleComparison({ city: { result, input: {} }, country: National.nationalAccount({ year: 2023 }) });
  assert.strictEqual(comparison.columns.city.basis, 'terminal-demand-mixed'); assert.strictEqual(comparison.differences[0].status, 'blocked');
  const six = require('../src/core/contributions.js').regionalSixClasses(input, { yieldOverrides: YIELDS });
  assert.strictEqual(six.totals.production.scope, 'terminal-demand-mixed');
});

test('打印日值已知人均和负地类混合合计均有明确处理', () => {
  const source = require('node:fs').readFileSync(require.resolve('../src/print_service.js'), 'utf8');
  assert.ok(source.includes('value(r.ef_production.known_per_capita)'));
  assert.ok(source.includes('生物贸易调整已知项（非完整合计）'));
});
