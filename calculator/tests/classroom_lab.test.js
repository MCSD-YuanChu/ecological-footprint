'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Lab = require('../src/core/classroom_lab.js');
const P = require('../src/params.js');

const near = (actual, expected, tolerance = 1e-8) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);
const input = (extra = {}) => ({ ...Lab.DEFAULT_INPUT, profileId: 'male', prediction: 'balanced', revealed: true, ...extra });

test('高中男女生能量来自同一来源、同一数据期，旧问卷存档不会进入新实验', () => {
  assert.deepEqual(Lab.PROFILES.map((profile) => profile.id), ['male', 'female']);
  const male = P.get('classroom.diet.male.energy_kcal'), female = P.get('classroom.diet.female.energy_kcal');
  assert.ok(male.value > 0 && female.value > 0);
  assert.equal(male.source, female.source);
  assert.equal(male.dataYear, female.dataYear);
  assert.deepEqual(Lab.normalizeInput({ grain: 1, commute: 'bus', monthlyKWh: 300 }), { ...Lab.DEFAULT_INPUT });
  assert.throws(() => Lab.normalizeInput({ schema: 2, profileId: 'adult' }), /未知/);
  assert.throws(() => Lab.normalizeInput({ schema: 2, customEnergyKcal: 0 }), /500—5000/);
  assert.throws(() => Lab.calculate(Lab.DEFAULT_INPUT), /请先选择/);
});

test('每种性别的三种饮食共享每日参考能量，年度化统一为365天', () => {
  for (const profileId of ['male', 'female']) {
    const result = Lab.calculate(input({ profileId }));
    assert.equal(result.diets.length, 3);
    for (const diet of result.diets) {
      assert.equal(diet.dailyEnergyKcal, result.energyKcalPerDay);
      near(diet.annualGha, diet.dailyGha * 365);
      assert.ok(diet.annualGha > 0);
      assert.ok(diet.landAreas.length > 0);
      assert.ok(diet.landAreas.every((area) => area.land !== 'carbon' && area.m2 > 0 && area.mu > 0));
      assert.ok(diet.notes.some((note) => note.includes('CO₂e')));
    }
    for (const id of ['rice', 'pork']) {
      const diet = result.diets.find((item) => item.id === id);
      near(diet.foods.reduce((sum, food) => sum + food.energyKcal, 0), result.energyKcalPerDay);
      assert.equal(diet.hypothetical, true);
    }
    const balanced = result.diets.find((diet) => diet.id === 'balanced');
    assert.ok(balanced.notes.some((note) => note.includes('38.1') && note.includes('12.5')), '均衡餐盘应显示肉禽拆分比例');
  }
});

test('米饭熟重与原粮分开换算，猪肉使用固定可食部能量密度', () => {
  const result = Lab.calculate(input()), energy = result.energyKcalPerDay;
  const rice = result.diets.find((diet) => diet.id === 'rice').foods[0];
  near(rice.dailyGrams, energy / P.value('classroom.food_energy.rice_cooked') * 1000);
  near(rice.inventoryAmount, energy / P.value('classroom.food_energy.rice_raw'));
  assert.notEqual(rice.inventoryAmount * 1000, rice.dailyGrams);
  assert.match(rice.conversionNote, /熟重/);
  const pork = result.diets.find((diet) => diet.id === 'pork').foods[0];
  near(pork.dailyGrams, energy / P.value('classroom.food_energy.pork') * 1000);
  near(pork.inventoryAmount, pork.dailyGrams / 1000);
});

test('自定义能量只改变统一标尺，均衡餐盘构成比例不变', () => {
  const base = Lab.calculate(input()), custom = Lab.calculate(input({ customEnergyKcal: base.energyKcalPerDay * 1.1 }));
  assert.equal(custom.profile.custom, true);
  const before = base.diets[0].foods, after = custom.diets[0].foods;
  for (let i = 0; i < before.length; i++) {
    near(after[i].dailyGrams / before[i].dailyGrams, 1.1);
    near(after[i].dailyGrams / custom.energyKcalPerDay, before[i].dailyGrams / base.energyKcalPerDay);
  }
  for (const diet of custom.diets) near(diet.annualGha, base.diets.find((item) => item.id === diet.id).annualGha * 1.1);
});

test('生活用电1度、日均、年均严格线性，森林面积与gha只相差一次均衡因子', () => {
  const result = Lab.electricityExperiment(1), year = result.year;
  near(result.annualKwh, 997);
  near(year.co2Kg, 997 * 0.5306);
  near(result.day.kwh * 365, year.kwh);
  near(result.day.co2Kg * 365, year.co2Kg);
  near(result.oneKwh.co2Kg * 997, year.co2Kg);
  near(result.oneKwh.gha * 997, year.gha);
  near(year.gha, year.forestM2 / 10000 * P.eqf('nfa-2026-derived', 'forest'));
  near(year.forestMu, year.forestM2 / 10000 * 15);
  assert.ok(year.forestMuLow < year.forestMu && year.forestMu < year.forestMuHigh);
  const doubled = Lab.electricityExperiment(2);
  near(doubled.year.gha, year.gha * 2);
  near(doubled.year.forestMu, year.forestMu * 2);
});

test('综合比较只相加饮食与用电gha，不混入旧问卷的用水出行或账户补差', () => {
  const result = Lab.calculate(input({ selectedDiet: 'pork', electricityScale: 1.5 }));
  const selected = result.diets.find((diet) => diet.id === 'pork');
  near(result.combined.annualGha, selected.annualGha + result.electricity.year.gha);
  near(result.combined.dailyGha * 365, result.combined.annualGha);
  near(result.combined.dietShare + result.combined.electricityShare, 1);
  near(result.total_gha, result.combined.annualGha);
  for (const key of ['monthlyWaterM3', 'commute', 'longMode', 'estimated-other', 'allocation']) assert.ok(!JSON.stringify(result).includes(key), key);
  assert.ok(result.warnings.some((warning) => warning.includes('不是个人完整生态足迹')));
});

test('参数快照和来源覆盖新实验全部必需输入', () => {
  const result = Lab.calculate(input({ profileId: 'female' }));
  const required = [
    'classroom.diet.female.energy_kcal', 'classroom.food_energy.rice_cooked', 'elec.co2.national',
    'food.meat.national', 'food.poultry.national',
    'yield.fao-2024.grain', 'yield.legacy-1990s.meat', 'yield.legacy-1990s.fish',
    'co2e.food.grain', 'co2e.food.meat', 'eqf.nfa-2026-derived.forest'
  ];
  for (const id of required) {
    const entry = P.get(id);
    assert.ok(result.params.some((param) => param.id === id), id + ' 应进入参数快照');
    assert.ok(result.sources.some((source) => source.url === entry.url), id + ' 的来源应进入来源表');
  }
  assert.ok(result.sources.every((source) => source.title && source.url && source.scope));
});
