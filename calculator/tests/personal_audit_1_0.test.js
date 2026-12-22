'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const C = require('../src/calc.js');
const K = require('../src/classroom.js');
const { personalContributions } = require('../src/core/contributions.js');
const { quickOptionLabels } = require('../src/pages/personal_page.js');

const QUICK = { area: 'national', householdSize: 3, electricityMode: 'quick', food: { mode: 'quick', answers: { meat: 1, animal: 1, plant: 1 } }, quick: { electricity: 1, goods: 1 } };

test('个人快速问卷缺 electricity：完整值阻断、已知小计保留、显式 0 有效', () => {
  const missing = C.personalFootprint({ ...QUICK, quick: { goods: 1 } });
  assert.strictEqual(missing.total_gha, null);
  assert.strictEqual(missing.direct.gha, null);
  assert.strictEqual(missing.direct.known_gha, 1.0352);
  assert.strictEqual(missing.by_module.housing.gha, null);
  assert.strictEqual(missing.by_module.housing.known_gha, 0.0684);
  assert.strictEqual(missing.by_module.housing.electricity_kWh, null);
  assert.ok(missing.missing.includes('electricity'));
  assert.strictEqual(missing.allocation.applied_gha, null);
  assert.strictEqual(missing.co2.mixed_total, null);
  assert.strictEqual(C.personalFootprint(QUICK).total_gha, 3.57);
  const zero = C.personalFootprint({ ...QUICK, quick: { electricity: 0, goods: 1 } });
  assert.strictEqual(zero.by_module.housing.electricity_kWh, 0);
  assert.ok(!zero.missing.includes('electricity'));
  assert.strictEqual(zero.total_gha, 3.1552);
});

test('food CO2e 缺系数不按 0 计入：food_tCO2e/mixed_total 为 null，known 小计与土地足迹保留', () => {
  const r = C.personalFootprint(QUICK);
  assert.strictEqual(r.total_gha, 3.57);
  assert.ok(r.by_module.food.gha > 0);
  assert.strictEqual(r.co2.food_tCO2e, null);
  assert.strictEqual(r.co2.mixed_total, null);
  assert.strictEqual(r.co2.food_known_tCO2e, 0.5968);
  assert.strictEqual(r.co2.known_total, 1.339);
  assert.ok(r.missing.includes('食物碳系数：sugar'));
});

test('快速问卷显式 null 食品倍率与 personalFootprint/contributions 一致按缺失处理', () => {
  const omitted = { ...QUICK, food: { mode: 'quick', answers: { meat: 1, animal: 1, plant: 1 } } };
  const nulled = { ...QUICK, food: { mode: 'quick', answers: { meat: 1, animal: 1, plant: 1, poultry: null } } };
  const record = (input) => personalContributions(input).activity.records.find((row) => row.id === 'food.poultry');
  assert.strictEqual(record(omitted).status, 'known');
  assert.strictEqual(record(omitted).amount, 12.5);
  assert.strictEqual(C.quickMultipliers(omitted.food.answers).poultry, 1);
  assert.strictEqual(C.foodAmounts(omitted).poultry.amount, record(omitted).amount);
  assert.strictEqual(record(nulled).status, 'missing');
  assert.strictEqual(record(nulled).amount, null);
  assert.strictEqual(C.quickMultipliers(nulled.food.answers).poultry, null);
  assert.strictEqual(C.foodAmounts(nulled).poultry.amount, null);
  assert.strictEqual(C.personalInventory(nulled).foodItems.find((x) => x.product === 'poultry').amount, null);
  assert.strictEqual(C.personalFootprint(nulled).total_gha, null);
  const groupNull = { ...QUICK, food: { mode: 'quick', answers: { meat: 1, animal: null, plant: 1 } } };
  for (const id of ['poultry', 'fish', 'eggs', 'milk']) {
    assert.strictEqual(C.quickMultipliers(groupNull.food.answers)[id], null);
    assert.strictEqual(personalContributions(groupNull).activity.records.find((row) => row.id === 'food.' + id).status, 'missing');
  }
});

test('地区快速问卷选项文案按当前地区实际食物基线生成', () => {
  assert.deepStrictEqual(quickOptionLabels('meat'), C.QUICK.meat.options.map(([text, value]) => [String(value), text]));
  assert.ok(quickOptionLabels('meat', 'urban').find(([value]) => value === '1')[1].includes('城镇居民人均肉类 37.9 千克/年'));
  assert.ok(quickOptionLabels('animal', 'rural').find(([value]) => value === '1')[1].includes('48.1 千克/年'));
  assert.ok(quickOptionLabels('plant', 'urban').find(([value]) => value === '1')[1].includes('292.8 千克/年'));
  assert.ok(!quickOptionLabels('meat', 'urban').find(([value]) => value === '1')[1].includes('38.1'));
});

test('汽油提示引用实现中的 GASOLINE_CO2，不混用 2.92 系数', () => {
  const source = fs.readFileSync(require.resolve('../src/pages/personal_page.js'), 'utf8');
  assert.ok(source.includes('GASOLINE_CO2.toFixed(4)'));
  assert.ok(!source.includes('2.92 kgCO₂/kg'));
  const co2 = C.fuelCO2('gasoline', 1).co2_t;
  assert.ok(Math.abs(co2 - 2.9884932) < 1e-9);
  assert.strictEqual((7.5 * 0.775 * co2 / 100 * 1000).toFixed(1), '173.7');
});

test('课堂 missing 不再复制仅属个人并行碳清单的 sugar 碳系数缺项', () => {
  assert.ok(C.personalFootprint(QUICK).missing.includes('食物碳系数：sugar'));
  assert.deepStrictEqual(K.calculate(K.DEFAULTS).missing, []);
  assert.ok(!K.calculate(K.DEFAULTS).missing.some((item) => item.includes('sugar') || item.includes('食物碳系数')));
});
