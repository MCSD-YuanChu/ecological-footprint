'use strict';
const test = require('node:test');
const assert = require('node:assert');
const P = require('../src/params.js');
const C = require('../src/calc.js');
const K = require('../src/classroom.js');

function near(actual, expected, tol, msg) {
  assert.ok(Math.abs(actual - expected) <= tol, (msg || '') + ' 期望 ' + expected + ' ± ' + tol + '，实际 ' + actual);
}

test('课堂来源：统计、研究和教学假设字段完整', () => {
  assert.deepStrictEqual(P.validate(), []);
  const electricity = P.get('base.residential_electricity_percapita');
  assert.strictEqual(electricity.value, 997);
  assert.strictEqual(electricity.dataYear, 2023);
  assert.strictEqual(electricity.table, '《中国统计年鉴2025》表 9-13');
  assert.strictEqual(P.value('base.residential_naturalgas_percapita'), 43.4);
  assert.strictEqual(P.value('base.residential_lpg_percapita'), 17.3);
  assert.strictEqual(P.value('base.residential_coal_percapita'), 31);
  ['national', 'urban', 'rural'].forEach((area) => {
    const e = P.get('food.grain.' + area);
    assert.strictEqual(e.confidence, 'high');
    assert.strictEqual(e.publisher, '国家统计局');
    assert.strictEqual(e.sourceType, 'official-statistics');
    assert.ok(e.url.includes('stats.gov.cn/sj/ndsj/2025/'));
    assert.ok(e.scope.includes('非高中生专属'));
  });
});

test('课堂默认：可核算足迹只来自自算项，全国人均只作独立参照', () => {
  const r = K.calculate(K.DEFAULTS);
  near(r.direct_gha, 0.8199, 1e-4);
  assert.strictEqual(r.total_gha, r.direct_gha);
  assert.strictEqual(r.accounted_gha, r.direct_gha);
  assert.strictEqual(r.other_gha, null);
  near(r.planets, 0.5540, 1e-4);
  near(r.national_reference.gha, 3.57, 1e-9);
  near(r.national_reference.planets, 2.4122, 1e-4);
  assert.ok(r.national_reference.gha > r.total_gha * 3);
  assert.ok(!('estimates' in r) && !('coverage' in r) && !('coverage_with_survey' in r));
  near(r.modules.reduce((sum, m) => sum + m.gha, 0), r.direct_gha, 1e-4);
  assert.strictEqual(r.sources.length, 7);
  assert.strictEqual(r.unaccounted.length, 4);
  assert.ok(r.warnings.some((w) => w.includes('可核算足迹')));
});
test('课堂不按全国平均差额回填：改活动只改可核算足迹，没有隐藏的完整估算', () => {
  const base = K.calculate(K.DEFAULTS), high = K.calculate({ ...K.DEFAULTS, monthlyKWh: 500 });
  assert.ok(high.direct_gha > base.direct_gha);
  assert.strictEqual(high.total_gha, high.direct_gha);
  assert.ok(!('estimates' in high));
  assert.strictEqual(K.lifeConsumptionIndex, undefined);
  assert.ok(high.unaccounted.some((x) => x.id === 'consumption'));
});
test('课堂最低答案：可核算足迹随答案变小，未计项仍明确列出', () => {
  const low = K.calculate({ ...K.DEFAULTS, meat: 0, animal: 0, plant: 0.6, distanceKm: 0, schoolDays: 0, monthlyKWh: 0, householdSize: 1, homeNights: 0, monthlyGasM3: 0, annualLpgKg: 0, annualCoalKg: 0, longTrips: 0 });
  assert.ok(low.planets < 1, '全选最低应低于 1 个地球当量，实际 ' + low.planets);
  assert.strictEqual(low.total_gha, low.direct_gha);
  assert.strictEqual(low.unaccounted.length, 4);
  assert.ok(low.unaccounted.every((x) => x.note.length > 0));
});
test('课堂住校折算：每周在家晚数只按学生在家时间折算家庭能源', () => {
  const full = K.calculate(K.DEFAULTS);
  const half = K.calculate({ ...K.DEFAULTS, homeNights: 3.5 });
  near(half.activity.personalKWh, full.activity.personalKWh / 2, 1e-6);
  near(half.direct_gha, full.direct_gha - full.modules[1].gha / 2, 0.001);
});

test('课堂食物分组：禽鱼蛋奶与主食蔬果映射到对应个人参数', () => {
  const base = K.calculate(K.DEFAULTS);
  const animal = K.calculate({ ...K.DEFAULTS, animal: 1.8 });
  const plant = K.calculate({ ...K.DEFAULTS, plant: 1.5 });
  assert.strictEqual(K.toPersonalInput({ ...K.DEFAULTS, animal: 1.8 }).food.answers.animal, 1.8);
  assert.strictEqual(K.toPersonalInput({ ...K.DEFAULTS, plant: 1.5 }).food.answers.plant, 1.5);
  assert.ok(animal.direct_gha > base.direct_gha);
  assert.ok(plant.direct_gha > base.direct_gha);
});

test('课堂通勤：单程、往返、上学天数与小汽车同乘分摊', () => {
  const bus = K.calculate({ ...K.DEFAULTS, commute: 'bus', distanceKm: 3, schoolDays: 200 });
  assert.strictEqual(bus.activity.annualRoundTripKm, 1200);
  assert.strictEqual(K.toPersonalInput(bus.input).transport.bus_pkm, 1200);
  const one = K.calculate({ ...K.DEFAULTS, commute: 'gasoline', occupants: 1 });
  const two = K.calculate({ ...K.DEFAULTS, commute: 'gasoline', occupants: 2 });
  assert.strictEqual(two.activity.allocatedCarKm, 600);
  near(two.modules[2].gha, one.modules[2].gha / 2, 0.00011);
});

test('课堂家庭能源：电量、燃气、液化石油气与煤炭均按全年并分摊', () => {
  const r = K.calculate({ ...K.DEFAULTS, monthlyKWh: 250, householdSize: 4, monthlyGasM3: 20, annualLpgKg: 48, annualCoalKg: 100 });
  assert.strictEqual(r.activity.annualHouseholdKWh, 3000);
  assert.strictEqual(r.activity.personalKWh, 750);
  const input = K.toPersonalInput(r.input).housing;
  assert.strictEqual(input.electricity_kWh, 3000);
  assert.strictEqual(input.naturalGas_m3, 240);
  assert.strictEqual(input.lpg_kg, 48);
  assert.strictEqual(input.coal_kg, 100);
  const zeroFuels = K.calculate({ ...K.DEFAULTS, monthlyKWh: 250, householdSize: 4, monthlyGasM3: 0, annualLpgKg: 0, annualCoalKg: 0 });
  assert.ok(r.modules[1].gha > zeroFuels.modules[1].gha);
  assert.strictEqual(zeroFuels.modules[2].gha, 0);
});
test('课堂假期出行：次数乘往返距离进入人公里，飞机改高铁可手算比较', () => {
  const air = K.calculate({ ...K.DEFAULTS, longMode: 'air', longTrips: 2, longRoundTripKm: 1200 });
  assert.strictEqual(air.activity.longPkm, 2400);
  assert.strictEqual(K.toPersonalInput(air.input).transport.air_pkm, 2400);
  const hsr = K.calculate({ ...air.input, longMode: 'hsr' });
  assert.ok(hsr.direct_gha < air.direct_gha);
});

test('课有限行动：达到绝对目标后消失，不再反复节电', () => {
  let input = { ...K.DEFAULTS, monthlyKWh: 500, monthlyGasM3: 30, clothingLevel: 2.5, dailyLevel: 1.5, commute: 'gasoline' };
  const seen = [];
  for (let i = 0; i < 20; i++) {
    const list = K.actionList(input);
    if (!list.length) { break; }
    const action = list[0];
    seen.push(action.id + ':' + action.label);
    input = action.input;
  }
  assert.strictEqual(K.actionList(input).length, 0, '有限行动应全部有终点');
  assert.ok(seen.length < 12);
  assert.strictEqual(new Set(seen).size, seen.length, '同一绝对目标不应重复出现');
  const afterMeat = K.applyActionIds(K.DEFAULTS, ['meat']);
  assert.ok(!K.actionList(afterMeat).some((a) => a.id === 'meat'));
  assert.ok(!K.actionList(afterMeat).some((a) => a.id === 'electricity'), '默认用电已达到参考目标，不应继续节电');
});

test('课堂节减拆分：直接变化全额进入可核算足迹，没有模型联动虚增', () => {
  const input = { ...K.DEFAULTS };
  const current = K.calculate(input);
  const action = K.actionList(input).find((a) => a.id === 'meat');
  near(action.directSaved, current.direct_gha - action.result.direct_gha, 1e-4);
  assert.strictEqual(action.totalSaved, action.directSaved);
  assert.strictEqual(action.modelLinkedSaved, undefined);
  assert.ok(action.directSaved > 0);
});
test('课堂方案对比：单项与组合的变化都可直接相加', () => {
  const input = { ...K.DEFAULTS, commute: 'gasoline', monthlyKWh: 500 };
  const view = K.scenarios(input);
  assert.ok(view.actions.length >= 3);
  const directSum = view.actions.reduce((sum, a) => sum + a.directSaved, 0);
  near(view.combined.directSaved, directSum, 0.0002, '直接变化应可相加');
  assert.strictEqual(view.combined.totalSaved, view.combined.directSaved);
  assert.ok(view.actions.some((a) => a.id === 'commute'));
});
test('课堂边界：零值有效、整数人数与扩容字段范围', () => {
  const zero = K.calculate({ ...K.DEFAULTS, distanceKm: 0, monthlyKWh: 0, monthlyGasM3: 0, annualLpgKg: 0, annualCoalKg: 0 });
  assert.strictEqual(zero.modules[2].gha, 0);
  assert.strictEqual(zero.modules[1].gha, 0);
  assert.throws(() => K.calculate({ ...K.DEFAULTS, householdSize: 0 }), /共同居住人数/);
  assert.throws(() => K.calculate({ ...K.DEFAULTS, householdSize: 2.5 }), /整数/);
  assert.throws(() => K.calculate({ ...K.DEFAULTS, occupants: 1.5 }), /整数/);
  assert.throws(() => K.calculate({ ...K.DEFAULTS, schoolDays: 400 }), /上学天数/);
  assert.throws(() => K.calculate({ ...K.DEFAULTS, longTrips: 101 }), /出行次数/);
});
test('课堂来源卡：七项按类型展示且说明适用边界', () => {
  const sources = K.sourceEntries({ ...K.DEFAULTS, area: 'urban' });
  assert.strictEqual(sources.length, 7);
  assert.ok(!sources.some((s) => s.id === 'spend' || s.id === 'household-share'));
  assert.ok(sources.some((s) => s.id === 'account' && s.scope.includes('背景参照')));
  assert.ok(sources.some((s) => s.id === 'household-energy' && s.title.includes('43.4') && s.title.includes('997')));
  assert.ok(sources.some((s) => s.id === 'transport' && s.scope.includes('不含高空非 CO₂')));
  assert.ok(sources.some((s) => s.kind === '教学假设' && s.scope.includes('不把日常消费')));
  sources.filter((s) => s.kind !== '教学假设').forEach((s) => assert.ok(s.url && s.accessedAt));
});
test('课堂界面元数据：LIMITS 与 normalize 报错逐字一致', () => {
  Object.keys(K.LIMITS).forEach((key) => {
    const l = K.LIMITS[key];
    assert.throws(() => K.normalize({ [key]: l.max + 1 }), (e) => e.message === l.message, key + ' 超上限');
    assert.throws(() => K.normalize({ [key]: l.min - 1 }), (e) => e.message === l.message, key + ' 低于下限');
    assert.doesNotThrow(() => K.normalize({ [key]: l.min }), key + ' 下限本身有效');
  });
  assert.throws(() => K.normalize({ occupants: 2.5 }), /1—8 的整数/);
  assert.strictEqual(typeof K.mount, 'undefined', '课堂计算模块不再包含 DOM 界面');
});

test('课堂界面元数据：逐字段校验区分空值、非数字、越界与整数', () => {
  assert.deepStrictEqual(K.validateField('distanceKm', '0'), { ok: true, value: 0, message: '' });
  assert.strictEqual(K.validateField('distanceKm', '').message, '请填写单程距离');
  assert.strictEqual(K.validateField('distanceKm', '   ').ok, false);
  assert.strictEqual(K.validateField('schoolDays', 'abc').message, '每年上学天数需要填写数字');
  assert.strictEqual(K.validateField('distanceKm', '500').message, '单程距离应在 0—100 公里之间');
  assert.strictEqual(K.validateField('householdSize', '2.5').ok, false);
  assert.strictEqual(K.validateField('householdSize', 4).value, 4);
  assert.strictEqual(K.validateField('commute', 'bus').ok, true, '非数值字段不做数值校验');
});

test('课堂界面元数据：四步向导覆盖全部输入字段与选项', () => {
  assert.deepStrictEqual(K.STEPS.map((s) => s.id), ['food', 'commute', 'energy', 'travel']);
  assert.deepStrictEqual(K.STEPS.filter((s) => s.optional).map((s) => s.id), ['travel']);
  const fields = K.STEPS.flatMap((s) => s.fields);
  assert.deepStrictEqual(fields.slice().sort(), Object.keys(K.DEFAULTS).sort(), '每个输入字段恰好属于一步');
  Object.keys(K.LIMITS).forEach((key) => assert.ok(fields.includes(key), key));
  ['area', 'meat', 'animal', 'plant', 'commute', 'longMode'].forEach((key) => assert.ok(K.OPTIONS[key].length >= 3, key));
  assert.strictEqual(K.optionLabel('meat', 0.4), '每周 1—2 次（0.4 倍，约 15.2 千克/年）');
  assert.strictEqual(K.optionLabel('meat', 0.9), '×0.9');
  assert.strictEqual(K.optionLabel('meat', 1), '每周 5—6 次（1 倍，2024 年全国居民人均肉类 38.1 千克/年）');
  assert.strictEqual(K.optionLabel('animal', 1), '每周 5—6 次（1 倍，2024 年全国居民人均禽、鱼、蛋、奶合计 54.3 千克/年）');
  assert.strictEqual(K.optionLabel('plant', 1), '接近全国居民平均（1 倍，2024 年全国居民人均主食、蔬果和油糖合计 305.4 千克/年）');
  assert.strictEqual(K.optionLabel('meat', 0.4), '每周 1—2 次（0.4 倍，约 15.2 千克/年）');
  assert.ok(K.optionLabel('meat', 0).endsWith('（0 倍）'));
  assert.ok(K.optionLabel('meat', 1.8).includes('1.8 倍，约 68.6 千克/年'));
  assert.ok(K.optionLabel('animal', 0.4).includes('0.4 倍，约 21.7 千克/年'));
  assert.ok(K.optionLabel('plant', 1.5).includes('1.5 倍，约 458.1 千克/年'));
  assert.deepStrictEqual(K.OPTIONS.plant.map((o) => K.optionLabel('plant', o[0], 'rural').split('（')[0]), ['明显偏少', '偏少', '接近农村居民平均', '偏多', '明显偏多']);
  assert.strictEqual(K.foodReference('animal', 'urban'), '2024 年城镇居民人均禽、鱼、蛋、奶合计 58.8 千克/年');
  assert.ok(K.foodReferenceAll('plant').includes('全国居民 305.4') && K.foodReferenceAll('plant').includes('农村居民 322.7'));
  assert.strictEqual(K.optionLabel('meat', 0.4, 'rural'), '每周 1—2 次（0.4 倍，约 15.4 千克/年）');
  assert.strictEqual(K.optionLabel('animal', 1, 'urban'), '每周 5—6 次（1 倍，2024 年城镇居民人均禽、鱼、蛋、奶合计 58.8 千克/年）');
  assert.strictEqual(K.optionLabel('plant', 1, 'urban'), '接近城镇居民平均（1 倍，2024 年城镇居民人均主食、蔬果和油糖合计 292.8 千克/年）');
  assert.ok(K.answerSummary({ ...K.DEFAULTS, area: 'rural' })[0].text.includes('2024 年农村居民人均肉类 38.6 千克/年'));
});
test('课堂界面元数据：答案摘要随输入变化', () => {
  const base = K.answerSummary(K.DEFAULTS);
  assert.deepStrictEqual(base.map((x) => x.step), ['food', 'commute', 'energy', 'travel']);
  assert.ok(base[0].text.includes('每周 5—6 次'));
  assert.strictEqual(base[3].text, '无长途出行');
  assert.ok(!base[1].text.includes('同乘'));
  const car = K.answerSummary({ commute: 'gasoline', occupants: 3, longTrips: 2, longMode: 'air', longRoundTripKm: 2400 });
  assert.ok(car[1].text.includes('汽油小汽车') && car[1].text.includes('3 人同乘'));
  assert.strictEqual(car[3].text, '飞机 · 2 次 × 2400 公里');
});
