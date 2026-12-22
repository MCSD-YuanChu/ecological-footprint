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
  assert.strictEqual(K.DEFAULTS.area, 'urban', '参照人群默认城镇居民');
  near(r.direct_gha, 0.8323, 1e-4);
  near(K.calculate({ ...K.DEFAULTS, area: 'national' }).direct_gha, 0.8199, 1e-4, '全国参照与旧版默认值一致');
  assert.strictEqual(r.total_gha, r.direct_gha);
  assert.strictEqual(r.accounted_gha, r.direct_gha);
  assert.strictEqual(r.other_gha, null);
  near(r.planets, 0.5624, 1e-4);
  near(r.national_reference.gha, 3.57, 1e-9);
  near(r.national_reference.planets, 2.4122, 1e-4);
  assert.ok(r.national_reference.gha > r.total_gha * 3);
  assert.ok(!('estimates' in r) && !('coverage' in r) && !('coverage_with_survey' in r));
  near(r.modules.reduce((sum, m) => sum + m.gha, 0), r.direct_gha, 1e-4);
  assert.strictEqual(r.sources.length, 7);
  assert.deepStrictEqual(r.unaccounted.map((u) => u.id), ['consumption', 'public', 'forest', 'built', 'long-travel']);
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
  const low = K.calculate({ ...K.DEFAULTS, ...Object.fromEntries(K.FOOD_ITEMS.map((f) => [f.key, 0])), distanceKm: 0, schoolDays: 0, monthlyKWh: 0, householdSize: 1, homeNights: 0, monthlyGasM3: 0, annualLpgKg: 0, annualCoalKg: 0, longTrips: 0 });
  assert.ok(low.planets < 1, '全选最低应低于 1 个地球当量，实际 ' + low.planets);
  assert.strictEqual(low.total_gha, low.direct_gha);
  assert.strictEqual(low.unaccounted.length, 5);
  assert.ok(low.unaccounted.every((x) => x.note.length > 0));
});
test('课堂住校折算：每周在家晚数只按学生在家时间折算家庭能源', () => {
  const full = K.calculate(K.DEFAULTS);
  const half = K.calculate({ ...K.DEFAULTS, homeNights: 3.5 });
  near(half.activity.personalKWh, full.activity.personalKWh / 2, 1e-6);
  near(half.direct_gha, full.direct_gha - full.modules[1].gha / 2, 0.001);
});

test('课堂食堂：几大默认食品逐项映射到个人清单的统计食品', () => {
  assert.deepStrictEqual(K.FOOD_ITEMS.map((f) => f.key), ['grain', 'vegetables', 'fruit', 'meat', 'poultry', 'eggs', 'milk', 'fish', 'oilSugar']);
  const products = K.FOOD_ITEMS.flatMap((f) => f.ids).sort();
  assert.deepStrictEqual(products, P.PRODUCTS.filter((p) => p.baseline).map((p) => p.id).sort(), '每种统计食品恰好属于一项');
  const base = K.calculate(K.DEFAULTS);
  for (const f of K.FOOD_ITEMS) {
    assert.strictEqual(K.DEFAULTS[f.key], 1, f.key + ' 默认 1 倍');
    const more = K.calculate({ ...K.DEFAULTS, [f.key]: 1.8 }), answers = K.toPersonalInput({ ...K.DEFAULTS, [f.key]: 1.8 }).food.answers;
    f.ids.forEach((id) => assert.strictEqual(answers[id], 1.8, id));
    assert.ok(more.direct_gha > base.direct_gha, f.key);
  }
  assert.strictEqual(K.optionLabel('grain', 1), '1 倍，约 106.7 千克/年（每天约 292 克）');
  assert.strictEqual(K.optionLabel('grain', 1, 'national'), '1 倍，约 124.4 千克/年（每天约 341 克）');
  assert.strictEqual(K.optionLabel('oilSugar', 0.5), '0.5 倍，约 5.0 千克/年（每天约 14 克）');
  assert.strictEqual(K.foodReference('oilSugar'), '2024 年城镇居民人均油和糖 10.1 千克/年');
  near(K.foodAmount('fish', 2, 'rural'), 25, 1e-9);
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
  Object.keys(K.OPTIONAL_LIMITS).forEach((key) => {
    const l = K.OPTIONAL_LIMITS[key];
    assert.strictEqual(l.optional, true, key);
    assert.strictEqual(K.DEFAULTS[key], null, key + ' 默认留空，不用 0 代替');
    assert.throws(() => K.normalize({ [key]: l.max + 1 }), (e) => e.message === l.message, key + ' 超上限');
    assert.throws(() => K.normalize({ [key]: l.min - 1 }), (e) => e.message === l.message, key + ' 低于下限');
    assert.strictEqual(K.normalize({ [key]: l.min })[key], l.min, key + ' 下限本身有效');
    for (const blank of ['', '  ', null, undefined, 'abc']) assert.strictEqual(K.normalize({ [key]: blank })[key], null, key + ' 空白或非数字视为未填写');
    assert.deepStrictEqual(K.validateField(key, ''), { ok: true, value: null, message: '' }, key + ' 可留空');
    assert.strictEqual(K.validateField(key, 'abc').ok, false);
    assert.strictEqual(K.validateField(key, String(l.max + 1)).message, l.message);
  });
  assert.strictEqual(K.validateField('landUsers', '2.5').ok, false, '共享人数应为整数');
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

test('课堂界面元数据：三张设置卡只放可调字段，其余固定按默认值', () => {
  assert.deepStrictEqual(K.STEPS.map((s) => s.id), ['food', 'commute', 'energy']);
  assert.deepStrictEqual(K.STEPS.map((s) => s.title), ['食堂吃什么？', '出行方式', '家庭用电']);
  const fields = K.STEPS.flatMap((s) => s.fields);
  assert.deepStrictEqual(fields, ['area', ...K.FOOD_ITEMS.map((f) => f.key), 'commute', 'distanceKm', 'monthlyKWh']);
  assert.deepStrictEqual([...fields, ...K.FIXED_FIELDS].sort(), Object.keys(K.DEFAULTS).sort(), '每个输入字段要么可调、要么固定，不重复');
  for (const k of ['monthlyGasM3', 'annualLpgKg', 'annualCoalKg', 'householdSize', 'homeNights', 'schoolDays', 'occupants', 'longTrips', 'paperKg', 'timberM3', 'builtLandM2', 'landUsers']) assert.ok(K.FIXED_FIELDS.includes(k), k);
  assert.strictEqual(K.DEFAULTS.longTrips, 0, '出远门不计入');
  assert.deepStrictEqual(K.OPTIONS.area.map((o) => o[0]), ['urban', 'national', 'rural']);
  assert.deepStrictEqual(K.OPTIONS.commute.map((o) => o[0]), ['walk', 'bus', 'rail', 'gasoline', 'ev']);
  assert.deepStrictEqual(K.FIXED_NOTES.map((n) => n.id), ['household', 'fuels', 'school']);
  assert.ok(K.FIXED_NOTES[1].text.includes('43.4') && K.FIXED_NOTES[1].text.includes('17.3') && K.FIXED_NOTES[1].text.includes('31'));
  assert.strictEqual(K.stepOfField('meat'), 'food'); assert.strictEqual(K.stepOfField('monthlyGasM3'), null);
});
test('课堂家庭用电：五个档位以全国居民人均为中等，默认中等档', () => {
  assert.deepStrictEqual(K.ELECTRICITY_LEVELS.map((l) => [l.id, l.label, l.factor]), [['light', '轻度', 0.5], ['low', '较轻', 0.75], ['medium', '中等', 1], ['high', '较重', 1.5], ['heavy', '重度', 2]]);
  for (const l of K.ELECTRICITY_LEVELS) near(l.monthlyKWh, 997 * l.factor * 3 / 12, 1e-9, l.id);
  assert.strictEqual(K.electricityLevel(K.DEFAULTS.monthlyKWh).id, 'medium');
  assert.strictEqual(K.electricityLevel(0).id, 'light'); assert.strictEqual(K.electricityLevel(10000).id, 'heavy'); assert.strictEqual(K.electricityLevel(330).id, 'high');
  const heavy = K.calculate({ ...K.DEFAULTS, monthlyKWh: K.ELECTRICITY_LEVELS[4].monthlyKWh }), act = K.actionList(heavy.input).find((a) => a.id === 'electricity');
  assert.strictEqual(act.input.monthlyKWh, K.ELECTRICITY_LEVELS[2].monthlyKWh, '节电行动的终点正是中等档');
  assert.ok(act.label.includes('中等档'));
});
test('课堂界面元数据：答案摘要随输入变化', () => {
  const base = K.answerSummary(K.DEFAULTS);
  assert.deepStrictEqual(base.map((x) => x.step), ['food', 'commute', 'energy']);
  assert.strictEqual(base[0].text, '城镇居民参照 · 各食品均为 1 倍');
  assert.strictEqual(base[1].text, '步行 / 骑行 · 单程 3 公里');
  assert.strictEqual(base[2].text, '中等档 · 约 249.3 kWh/月');
  const car = K.answerSummary({ commute: 'gasoline', distanceKm: 12, meat: 0.5, fish: 1.8, area: 'rural', monthlyKWh: K.ELECTRICITY_LEVELS[0].monthlyKWh });
  assert.strictEqual(car[0].text, '农村居民参照 · 畜肉 0.5 倍、水产品 1.8 倍');
  assert.strictEqual(car[1].text, '汽油小汽车 · 单程 12 公里');
  assert.ok(car[2].text.startsWith('轻度档'));
});

const L = require('../src/core/land.js');
const { personalContributions } = require('../src/core/contributions.js');
const eqf = (land) => P.eqf('nfa-2026-derived', land);
const CARBON_K = (12 / 44) * (1 - 3.4 / 10.3) * eqf('forest') / 0.73;
const landOf = (r, id) => r.six.lands.find((l) => l.id === id);
const moduleOf = (r, id) => r.modules.find((m) => m.id === id);
const landValues = (r) => r.six.lands.map((l) => [l.id, l.gha, l.status]);
function onlyChanged(base, next, landIds, moduleIds) {
  for (const l of base.six.lands) if (!landIds.includes(l.id)) assert.deepStrictEqual([l.gha, l.status], [landOf(next, l.id).gha, landOf(next, l.id).status], '不应变化的地类：' + l.name);
  for (const m of base.modules) if (!moduleIds.includes(m.id)) assert.deepStrictEqual([m.gha, m.status], [moduleOf(next, m.id).gha, moduleOf(next, m.id).status], '不应变化的活动组：' + m.name);
}

test('课堂六类：默认输入四类已知、林地与建设用地待补；按活动与按六类是同一批贡献', () => {
  const r = K.calculate(K.DEFAULTS);
  assert.deepStrictEqual(r.modules.map((m) => m.id), ['food', 'housing', 'transport', 'wood', 'land']);
  assert.deepStrictEqual(r.six.lands.map((l) => l.name), ['耕地', '林地', '草地', '渔业用地', '建设用地', '碳足迹']);
  assert.deepStrictEqual(landValues(r).map(([id, , status]) => [id, status]), [['crop', 'known'], ['forest', 'missing'], ['grazing', 'known'], ['fishing', 'known'], ['built', 'missing'], ['carbon', 'known']]);
  assert.strictEqual(landOf(r, 'forest').gha, null, '未填写不是 0');
  assert.strictEqual(moduleOf(r, 'wood').gha, null); assert.strictEqual(moduleOf(r, 'land').gha, null);
  assert.deepStrictEqual(r.six.missing.map((m) => [m.id, m.reason, m.step]), [['timber_m3', 'unanswered', null], ['paper_kg', 'unanswered', null], ['builtUp_m2', 'unanswered', null]], '木纸与占地课堂版不询问：留空待补，不属于任何设置卡');
  assert.strictEqual(r.six.complete, false); assert.strictEqual(r.six.total_gha, null); assert.strictEqual(r.six.known_gha, r.direct_gha);
  assert.strictEqual(r.comparable_gha, r.direct_gha, '新增项留空时，可核算足迹与原三项同值');
  near(r.six.lands.reduce((sum, l) => sum + (l.gha || 0), 0), r.direct_gha, 2e-4, '六类已知小计与活动分组合计相同');
  near(r.modules.reduce((sum, m) => sum + (m.gha || 0), 0), r.direct_gha, 1e-9);
  const raw = r.six.lands.flatMap((l) => l.items).filter((i) => i.status === 'known').reduce((sum, i) => sum + i.gha, 0);
  near(raw, r.direct_gha, 1e-4, '同一批贡献只计一次');
  assert.ok(r.warnings.some((w) => w.startsWith('完整六类目标尚未完成')) && r.warnings.some((w) => w.includes('不能相加')));
  assert.ok(r.six.note.includes('不能相加'));
  const json = JSON.parse(JSON.stringify(r));
  assert.deepStrictEqual(json.six, JSON.parse(JSON.stringify(r.six))); assert.strictEqual(json.comparable_gha, r.comparable_gha); assert.ok(json.coverage_note.includes('旧版'));
  assert.ok(!('by_land' in r), '课堂结果不暴露个人版的 by_land，避免被年平均日展示误转换');
});

test('课堂六类：每一项都能回到设置卡或默认值字段，并有简单公式', () => {
  const r = K.calculate({ ...K.DEFAULTS, area: 'national', commute: 'gasoline', longTrips: 2, longMode: 'air', longRoundTripKm: 1200, paperKg: 0, timberM3: 0.05, builtLandM2: 600, landUsers: 60 });
  const stepIds = K.STEPS.map((s) => s.id);
  for (const land of r.six.lands) {
    assert.ok(land.formula.startsWith(land.name + ' = '), land.formula);
    for (const a of land.answers) { assert.ok(a.field in K.DEFAULTS && a.label && a.text, JSON.stringify(a)); if (a.step === null) assert.ok(K.FIXED_FIELDS.includes(a.field), a.field); else { assert.ok(stepIds.includes(a.step)); assert.ok(K.STEPS.find((s) => s.id === a.step).fields.includes(a.field)); } }
    for (const it of land.items) { assert.ok(it.formula && it.factors.length && it.fields.every((k) => k in K.DEFAULTS), it.id); assert.strictEqual(it.land, land.id); }
  }
  const fish = landOf(r, 'fishing').items[0];
  assert.strictEqual(fish.formula, '1 倍 × 15.1 千克 ÷ 世界单产 29 千克/公顷 × 均衡因子 0.3563 = 0.1855 gha');
  assert.strictEqual(landOf(r, 'fishing').answers[0].field, 'fish');
  const built = landOf(r, 'built');
  assert.ok(built.items[0].formula.startsWith('600 平方米 ÷ 60 人 ÷ 10000 × 产量因子'), built.items[0].formula);
  assert.deepStrictEqual(built.answers.map((a) => [a.field, a.text]), [['builtLandM2', '600 平方米 ÷ 60 人']]);
  const carbon = landOf(r, 'carbon');
  assert.ok(carbon.answers.some((a) => a.field === 'commute' && a.gha > 0) && carbon.answers.some((a) => a.field === 'longTrips' && a.gha > 0));
  assert.ok(carbon.items.find((i) => i.id === 'housing.electricity_kWh').formula.includes('kWh × 0.5306 kgCO₂/kWh ÷ 1000'));
  assert.ok(carbon.items.find((i) => i.id === 'transport.air_pkm').formula.startsWith('2400 人公里 × 95.3 gCO₂/人公里'));
  assert.strictEqual(landOf(r, 'forest').items.find((i) => i.id === 'paper_kg').formula, '用纸 0 千克，无需换算 = 0 gha');
});

test('课堂验收：只调水产品，只有渔业用地与食物组变化；旧存档的四组倍数迁移到几大默认食品', () => {
  const base = K.calculate(K.DEFAULTS), more = K.calculate({ ...K.DEFAULTS, fish: 1.8 }), none = K.calculate({ ...K.DEFAULTS, fish: 0 });
  onlyChanged(base, more, ['fishing'], ['food']);
  near(landOf(more, 'fishing').gha - landOf(base, 'fishing').gha, 0.8 * P.value('food.fish.urban') / 29 * eqf('fishing'), 2e-4);
  assert.strictEqual(landOf(none, 'fishing').gha, 0); assert.strictEqual(landOf(none, 'fishing').status, 'known', '实际填 0 保留 0');
  assert.ok(landOf(more, 'fishing').items[0].formula.startsWith('1.8 倍 × 17 千克'));
  const old = K.normalize({ animal: 1.8, plant: 0.6 });
  assert.deepStrictEqual([old.poultry, old.eggs, old.milk, old.fish, old.grain, old.vegetables, old.fruit, old.oilSugar, old.meat], [1.8, 1.8, 1.8, 1.8, 0.6, 0.6, 0.6, 0.6, 1], '旧组倍数写到组内每种食品');
  assert.strictEqual(K.normalize({ animal: 1.8, fish: 0 }).fish, 0, '显式 0 不被旧字段覆盖');
  assert.deepStrictEqual(K.migrateInput({ animal: 0.4, meat: 1 }), { meat: 1, poultry: 0.4, eggs: 0.4, milk: 0.4, fish: 0.4 });
  assert.deepStrictEqual(K.migrateInput({ animal: 0.4, fish: 1 }), { fish: 1, poultry: 0.4, eggs: 0.4, milk: 0.4 });
  assert.deepStrictEqual(K.migrateInput({ meat: 1 }), { meat: 1 }, '新存档原样返回');
  const ST = require('../src/store.js');
  const restored = K.normalize(ST.mergeKnown(K.DEFAULTS, K.migrateInput({ animal: 1.8, monthlyKWh: 300 })));
  assert.strictEqual(restored.fish, 1.8); assert.strictEqual(restored.paperKg, null);
  const legacyInventory = C.personalInventory({ ...K.toPersonalInput(K.DEFAULTS), food: { mode: 'quick', answers: { meat: 1, animal: 1.8, fish: 1.8, plant: 1 }, amounts: {} } }, { eqfSet: 'nfa-2026-derived', yieldSet: 'personal-mixed-2024-legacy', oceanMode: 'account' });
  near(K.calculate({ animal: 1.8 }).comparable_gha, Math.round(legacyInventory.foodGha * 1e4) / 1e4 + K.calculate({ animal: 1.8 }).modules[1].gha, 1e-9, '旧答案的原三项与旧算法一致');
});

test('课堂验收：只调纸量或原木，只改林地；纸品缺系数时非零待补、不以全国均值填', () => {
  const timberOnly = K.calculate({ ...K.DEFAULTS, timberM3: 0.05 }), paperZero = K.calculate({ ...K.DEFAULTS, timberM3: 0.05, paperKg: 0 }), paperFive = K.calculate({ ...K.DEFAULTS, timberM3: 0.05, paperKg: 5 });
  onlyChanged(K.calculate(K.DEFAULTS), timberOnly, ['forest'], ['wood']);
  near(landOf(paperZero, 'forest').gha, 0.05 / 1.99 * eqf('forest'), 1e-4);
  assert.strictEqual(landOf(paperZero, 'forest').status, 'known');
  const forest = landOf(paperFive, 'forest');
  assert.deepStrictEqual([forest.status, forest.gha, forest.total_gha], ['missing', landOf(paperZero, 'forest').gha, null], '已知原木保留，纸品待补使林地完整值为空');
  const paper = forest.items.find((i) => i.id === 'paper_kg');
  assert.deepStrictEqual([paper.status, paper.gha, paper.reason, paper.value], ['missing', null, 'factor-missing', 5]);
  assert.ok(paper.note.includes('不按全国平均或 0 代替') && paper.note.includes('转换系数待补'), paper.note);
  assert.strictEqual(paperFive.direct_gha, paperZero.direct_gha, '纸品待补不进入可核算足迹，也不改动已知小计');
  assert.strictEqual(paperFive.six.complete, false);
  for (const kg of [1, 50, 500]) assert.strictEqual(landOf(K.calculate({ ...K.DEFAULTS, timberM3: 0, paperKg: kg }), 'forest').total_gha, null, '任何非零纸量都待补');
  const nat = P.ACCOUNTS.china['2023'].efc_components_percapita.forest;
  assert.ok(paperFive.six.lands.every((l) => l.gha !== nat), '不把全国人均林产品足迹补到个人');
});

test('课堂验收：只调实际共享占地，只改建设用地；缺共享人数时待补', () => {
  const base = K.calculate(K.DEFAULTS), noUsers = K.calculate({ ...K.DEFAULTS, builtLandM2: 600 }), shared = K.calculate({ ...K.DEFAULTS, builtLandM2: 600, landUsers: 60 });
  assert.deepStrictEqual(landOf(noUsers, 'built').missing.map((m) => m.reason), ['denominator-missing']);
  onlyChanged(base, shared, ['built'], ['land']);
  near(landOf(shared, 'built').gha, 600 / 60 / 10000 * P.yf('china-2026-derived', 'built') * eqf('crop'), 1e-4);
  near(shared.direct_gha - base.direct_gha, landOf(shared, 'built').gha, 1e-9);
  assert.strictEqual(shared.activity.personalLandM2, 10);
  assert.strictEqual(landOf(K.calculate({ ...K.DEFAULTS, builtLandM2: 0, landUsers: 1 }), 'built').gha, 0);
});

test('课堂验收：只调电量，只改碳足迹与家庭能源，手算步骤一致', () => {
  const base = K.calculate(K.DEFAULTS), high = K.calculate({ ...K.DEFAULTS, monthlyKWh: 500 });
  onlyChanged(base, high, ['carbon'], ['housing']);
  const kWh = (500 - K.DEFAULTS.monthlyKWh) * 12;
  near(landOf(high, 'carbon').gha - landOf(base, 'carbon').gha, kWh * 0.5306 / 1000 * CARBON_K / 3, 2e-4);
  const item = landOf(high, 'carbon').items.find((i) => i.id === 'housing.electricity_kWh');
  assert.ok(item.formula.startsWith('6000 kWh × 0.5306 kgCO₂/kWh ÷ 1000 = 3.1836 tCO₂；3.1836 tCO₂ × K'), item.formula);
  assert.deepStrictEqual(item.fields, ['monthlyKWh', 'householdSize', 'homeNights']);
});

test('课堂六类守恒：完整输入时六类总量与可核算足迹相同，设置与结果共用同一模型', () => {
  const input = { ...K.DEFAULTS, area: 'national', commute: 'ev', distanceKm: 8, occupants: 2, longTrips: 1, longMode: 'bus', longRoundTripKm: 800, paperKg: 0, timberM3: 0.05, builtLandM2: 600, landUsers: 60, fish: 0.8 };
  const r = K.calculate(input), view = K.scenarios(input);
  assert.strictEqual(r.six.complete, true); assert.strictEqual(r.six.total_gha, r.direct_gha, '本例未修约总和与活动组修约合计的末位恰好一致'); assert.deepStrictEqual(r.six.missing, []);
  near(r.six.lands.reduce((sum, l) => sum + l.gha, 0), r.direct_gha, 3e-4);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(view.current.six)), JSON.parse(JSON.stringify(r.six)), '左侧设置与右侧结果都调用同一个 scenarios/calculate');
  const contributions = personalContributions(K.contributionInput(input), { eqfSet: 'nfa-2026-derived', yieldSet: 'personal-mixed-2024-legacy', oceanMode: 'account' }).activity;
  for (const land of L.LANDS) near(landOf(r, land).gha, Math.round(contributions.by_land[land].total_gha * 1e4) / 1e4, 1e-9, '课堂六类直接来自 EF.core.contributions：' + land);
  assert.strictEqual(contributions.missing.length, 0, '没用到的出行方式按实际 0 传入，不产生待补');
  const ci = K.contributionInput(input);
  assert.strictEqual(ci.transport.ev_kWh, ci.transport.car_km * 0.16); assert.strictEqual(ci.transport.rail_pkm, 0); assert.strictEqual(ci.transport.bus_pkm, 800);
  near(view.combined.directSaved, view.actions.reduce((sum, a) => sum + a.directSaved, 0), 0.0002, '新增项不影响行动卡可加性');
  for (const a of view.actions) assert.deepStrictEqual(landOf(a.result, 'forest').gha, landOf(r, 'forest').gha, '原三项行动卡不改动新增项');
});

test('课堂六类总量：按未修约贡献求和后修约到 4 位，可核算足迹、原三项与活动组仍按修约后相加', () => {
  const r4 = (x) => Math.round(x * 1e4) / 1e4, exactOf = (list) => list.reduce((sum, i) => sum + i.gha, 0);
  const input = { ...K.DEFAULTS, area: 'national', commute: 'ev', distanceKm: 3, occupants: 2, longTrips: 1, longMode: 'bus', longRoundTripKm: 800, monthlyKWh: 60, paperKg: 0, timberM3: 0.1, builtLandM2: 120, landUsers: 60, fish: 0.8 };
  const r = K.calculate(input), known = r.six.lands.flatMap((l) => l.items).filter((i) => i.status === 'known');
  near(exactOf(known), 0.7461886, 1e-7);
  assert.strictEqual(r.six.complete, true);
  assert.strictEqual(r.six.total_gha, 0.7462, '六类总量 = 未修约贡献之和再修约，不是 0.7463');
  assert.strictEqual(r.six.total_gha, r4(exactOf(known))); assert.strictEqual(r.six.known_gha, r.six.total_gha);
  assert.strictEqual(r.direct_gha, 0.7463, '可核算足迹保持各活动组先修约再相加'); assert.strictEqual(r.total_gha, 0.7463); assert.strictEqual(r.accounted_gha, 0.7463);
  assert.deepStrictEqual(r.modules.map((m) => [m.id, m.gha]), [['food', 0.5445], ['housing', 0.1093], ['transport', 0.0273], ['wood', 0.0645], ['land', 0.0007]]);
  for (const m of r.modules) assert.strictEqual(m.gha, r4(exactOf(known.filter((i) => i.module === m.id))), '活动组口径不变：' + m.name);
  assert.strictEqual(r.comparable_gha, 0.6811, '原三项口径不变'); assert.strictEqual(r.comparable_gha, r4(0.5445 + 0.1093 + 0.0273));
  assert.strictEqual(r.six.total_gha.toFixed(4), '0.7462', '显示仍为 4 位');
  const pending = K.calculate({ ...input, landUsers: null }), pendingKnown = pending.six.lands.flatMap((l) => l.items).filter((i) => i.status === 'known');
  assert.strictEqual(pending.six.complete, false); assert.strictEqual(pending.six.total_gha, null, '有待补时完整总量仍为 null');
  assert.strictEqual(pending.six.known_gha, 0.7455); assert.strictEqual(pending.six.known_gha, r4(exactOf(pendingKnown)));
  assert.strictEqual(pending.direct_gha, 0.7456); assert.strictEqual(pending.comparable_gha, 0.6811);
});

test('课堂题目地类提示与答案摘要', () => {
  assert.strictEqual(K.landHint('fish'), '计入：渔业用地');
  for (const k of ['meat', 'poultry', 'milk']) assert.strictEqual(K.landHint(k), '计入：草地', k);
  for (const k of ['grain', 'vegetables', 'fruit', 'eggs', 'oilSugar']) assert.strictEqual(K.landHint(k), '计入：耕地', k);
  assert.strictEqual(K.landHint('area'), '计入：耕地、草地、渔业用地');
  assert.strictEqual(K.landHint('paperKg'), '计入：林地');
  assert.strictEqual(K.landHint('timberM3'), '计入：林地');
  assert.strictEqual(K.landHint('builtLandM2'), '计入：建设用地');
  for (const k of ['commute', 'monthlyKWh', 'monthlyGasM3', 'longMode']) assert.strictEqual(K.landHint(k), '计入：碳足迹');
});
