'use strict';
const test = require('node:test');
const assert = require('node:assert');
const A = require('../src/accounts_2026.js');
const P = require('../src/params.js');
const C = require('../src/calc.js');
const CR = require('../src/classroom.js');
const K = require('../src/cases.js');
const ST = require('../src/store.js');

// 确定性伪随机数生成器（Mulberry32，无第三方依赖）
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const uniform = (r, lo, hi) => lo + r() * (hi - lo);
const randInt = (r, lo, hi) => Math.floor(uniform(r, lo, hi + 1));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} |${a} - ${b}| = ${Math.abs(a - b)} > ${tol}`);

const EQF_IDS = Object.keys(P.EQF_SETS);
const YF_IDS = Object.keys(P.YF_SETS);
const YIELD_IDS = Object.keys(P.YIELD_SETS);
const PROD_IDS = P.PRODUCTS.map((p) => p.id);
const FUEL_IDS_WITH_NCV = P.FUELS.filter((f) => f.ncvEntry.value !== null).map((f) => f.id);

function genClassroomInput(r) {
  return {
    area: pick(r, ['national', 'urban', 'rural']),
    meat: uniform(r, 0, 3), animal: uniform(r, 0, 3), plant: uniform(r, 0, 3),
    commute: pick(r, ['walk', 'bus', 'rail', 'gasoline', 'ev']),
    distanceKm: uniform(r, 0, 100), schoolDays: uniform(r, 0, 366), occupants: randInt(r, 1, 8),
    monthlyKWh: uniform(r, 0, 5000), householdSize: randInt(r, 1, 15), homeNights: uniform(r, 0, 7),
    monthlyGasM3: uniform(r, 0, 500), annualLpgKg: uniform(r, 0, 500), annualCoalKg: uniform(r, 0, 2000),
    longMode: pick(r, ['hsr', 'air', 'bus']), longTrips: randInt(r, 0, 20), longRoundTripKm: uniform(r, 0, 10000),
    clothingLevel: uniform(r, 0.4, 2.5), dailyLevel: uniform(r, 0.4, 2.5), transportLevel: uniform(r, 0.4, 2.5),
    educationLevel: uniform(r, 0.4, 2.5), healthLevel: uniform(r, 0.4, 2.5), otherLevel: uniform(r, 0.4, 2.5)
  };
}

function genRegionalInput(r) {
  const bioCount = randInt(r, 0, 5), impCount = randInt(r, 0, 2), expCount = randInt(r, 0, 2);
  const mkBio = (n) => Array.from({ length: n }, () => ({ product: pick(r, PROD_IDS), amount: uniform(r, 0, 1e7) }));
  const fuels = {};
  for (let i = 0; i < randInt(r, 0, 4); i++) fuels[pick(r, FUEL_IDS_WITH_NCV)] = uniform(r, 0, 1e5);
  return {
    name: '随机区', year: 2024, population: uniform(r, 1000, 1e7),
    bio: mkBio(bioCount), bioImports: mkBio(impCount), bioExports: mkBio(expCount),
    energy: { fuels, electricity_kWh: r() < 0.8 ? uniform(r, 0, 1e9) : null, gridFactor: uniform(r, 0.1, 1.0), boundary: pick(r, ['primary', 'terminal']) },
    builtUp_ha: r() < 0.8 ? uniform(r, 0, 50000) : null,
    areas: { crop: uniform(r, 0, 1e5), forest: uniform(r, 0, 2e5), grazing: uniform(r, 0, 5e4), fishing: uniform(r, 0, 2e4), built: uniform(r, 0, 5e4) }
  };
}

// =========================================================================
// 第一部分：所有已修复 Bug 对应的属性测试（Bug #1 ~ Bug #9）
// =========================================================================

test('属性测试 [Bug #1]：regionalFootprint 对 eqfScale 满足严格一次齐次性（含所有 yfSet 与贸易项）', () => {
  const r = rng(1001);
  for (let i = 0; i < 150; i++) {
    const inp = genRegionalInput(r);
    const opts = { eqfSet: pick(r, EQF_IDS), yfSet: pick(r, YF_IDS), yieldSet: pick(r, YIELD_IDS), oceanMode: pick(r, ['account', 'anthro']), yieldOverrides: { grain: uniform(r, 1000, 8000) } };
    const lambda = uniform(r, 0.25, 3.5);
    const base = C.regionalFootprint(inp, opts);
    const scaled = C.regionalFootprint(inp, { ...opts, eqfScale: lambda });
    near(scaled._raw.efTotal, base._raw.efTotal * lambda, Math.max(1e-6, base._raw.efTotal * lambda * 1e-11), 'EF 1-齐次');
    near(scaled._raw.bcTotal, base._raw.bcTotal * lambda, Math.max(1e-6, base._raw.bcTotal * lambda * 1e-11), 'BC 1-齐次');
    near(scaled.deficit_per_capita, C.round((base._raw.efTotal - base._raw.bcTotal) * lambda / base.population), 1e-4, '赤字 1-齐次');
    if (base.ef_consumption) {
      near(scaled.ef_consumption.gha, C.round(base.ef_consumption.gha * lambda), Math.max(1e-3, Math.abs(base.ef_consumption.gha * lambda) * 1e-4 + 2e-4), '消费足迹 1-齐次');
    }
    if (base.carbon_share !== null) near(scaled.carbon_share, base.carbon_share, 1e-4, '碳占比 0-齐次');
  }
  const k1 = C.carbonK({}), k2 = C.carbonK({});
  assert.notStrictEqual(k1, k2); const k0 = k2.K; k1.K = 999; assert.strictEqual(C.carbonK({}).K, k0);
  const ro = C.regionalFootprint(genRegionalInput(r), {});
  assert.ok(!Object.keys(ro).includes('_raw') && !JSON.stringify(ro).includes('_raw')); assert.ok(ro._raw);
});

test('属性测试 [Bug #2]：energyFootprint 显式 0 kWh 不视为缺项，且 0 <= fuels_missing <= fuels_listed', () => {
  const r = rng(1002);
  const allFuelIds = P.FUELS.map((f) => f.id);
  for (let i = 0; i < 200; i++) {
    const fuels = {};
    for (let j = 0; j < randInt(r, 0, 5); j++) fuels[pick(r, allFuelIds)] = uniform(r, 0, 1000);
    const gf = uniform(r, 0, 1.5);
    // 终端口径显式 0 kWh
    const zero = C.energyFootprint({ fuels, electricity_kWh: 0, gridFactor: gf, boundary: 'terminal' }, {});
    assert.ok(!zero.missing.includes('electricity'), '显式 0 kWh 不得标记缺失');
    assert.ok(!zero.warnings.some((w) => w.includes('未提供电量')), '显式 0 kWh 不得触发缺失警告');
    assert.strictEqual(zero.electricity.kWh, 0);
    assert.strictEqual(zero.electricity.co2_t, 0);
    assert.ok(zero.coverage.fuels_missing >= 0 && zero.coverage.fuels_missing <= zero.coverage.fuels_listed);
    // 终端口径缺失电量时，fuels_missing 仍只统计燃料
    const miss = C.energyFootprint({ fuels, electricity_kWh: null, gridFactor: gf, boundary: 'terminal' }, {});
    assert.ok(miss.missing.includes('electricity'));
    assert.ok(miss.coverage.fuels_missing >= 0 && miss.coverage.fuels_missing <= miss.coverage.fuels_listed);
  }
});

test('属性测试 [Bug #3]：personalFootprint 超载日始终落在 [1, 365] 或 null（含极端消费）', () => {
  const r = rng(1003);
  for (let i = 0; i < 200; i++) {
    const huge = i % 3 === 0;
    const inp = {
      area: pick(r, ['national', 'urban', 'rural']),
      householdSize: uniform(r, 1, 10),
      food: { mode: 'quick', answers: { meat: uniform(r, 0, 3), animal: uniform(r, 0, 3), plant: uniform(r, 0, 3) } },
      housing: { electricity_kWh: huge ? uniform(r, 1e6, 1e8) : uniform(r, 0, 20000) },
      transport: { car_km: huge ? uniform(r, 1e6, 1e7) : uniform(r, 0, 50000), air_pkm: huge ? uniform(r, 1e7, 1e8) : uniform(r, 0, 20000) },
      scalableShare: uniform(r, 0, 1), goodsLevel: uniform(r, 0, 5)
    };
    const res = C.personalFootprint(inp, {});
    if (res.planets > 1) {
      assert.ok(Number.isInteger(res.overshoot_day_of_year) && res.overshoot_day_of_year >= 1 && res.overshoot_day_of_year <= 365, `planets=${res.planets} day=${res.overshoot_day_of_year}`);
    } else {
      assert.strictEqual(res.overshoot_day_of_year, null);
    }
  }
});

test('属性测试 [Bug #4]：碳换算/单产/非负输入域守卫与区间单调有序', () => {
  const r = rng(1004);
  for (let i = 0; i < 200; i++) {
    const badS = -uniform(r, 0, 10);
    assert.throws(() => C.carbonK({ S: badS }));
    assert.throws(() => C.carbonK({ eqfScale: badS }));
    assert.throws(() => C.bioFootprint([{ product: 'grain', amount: 100 }], { yieldOverrides: { grain: badS } }));
    assert.throws(() => C.bioFootprint([{ product: 'grain', amount: -uniform(r, 0.01, 100) }], {}));
    assert.throws(() => C.fuelCO2('rawcoal', -uniform(r, 0.01, 100)));
    assert.throws(() => C.biocapacity({ crop: -uniform(r, 0.01, 100) }, {}));
    assert.throws(() => C.personalFootprint({ scalableShare: r() < 0.5 ? -uniform(r, 0.01, 1) : 1 + uniform(r, 0.01, 2) }, {}));

    const co2 = uniform(r, -1e4, 1e4);
    const S = uniform(r, 0.36, 1.10);
    const cf = C.carbonFootprint(co2, { eqfSet: pick(r, EQF_IDS), oceanMode: pick(r, ['account', 'anthro']), S });
    assert.ok(cf.gha_low <= cf.gha + 1e-12 && cf.gha <= cf.gha_high + 1e-12, `co2=${co2}, S=${S}: [${cf.gha_low}, ${cf.gha}, ${cf.gha_high}]`);
  }
});

test('属性测试 [Bug #5]：localYieldFactor 过滤负产量且满足凸包界与尺度不变性', () => {
  const r = rng(1005);
  for (let i = 0; i < 250; i++) {
    const n = randInt(r, 1, 8);
    const prods = Array.from({ length: n }, () => ({
      p_t: r() < 0.2 ? -uniform(r, 1, 100) : uniform(r, 0.1, 1000),
      y_world: uniform(r, 0.5, 50), y_local: uniform(r, 0.5, 50)
    }));
    const valid = prods.filter((p) => p.p_t > 0);
    const res = C.localYieldFactor(prods);
    if (!valid.length) { assert.strictEqual(res.yf, null); continue; }
    const ratios = valid.map((p) => p.y_local / p.y_world);
    const lo = Math.min(...ratios), hi = Math.max(...ratios);
    assert.ok(res.yf >= lo - 1e-12 && res.yf <= hi + 1e-12, `yf=${res.yf} not in [${lo}, ${hi}]`);
    // 产量尺度不变性 YF(λp) = YF(p)
    const lam = uniform(r, 0.1, 100);
    const resScaled = C.localYieldFactor(prods.map((p) => ({ ...p, p_t: p.p_t * lam })));
    near(resScaled.yf, res.yf, 1e-11, 'YF 产量尺度不变');
    // 单产齐次性 YF(α·y_local, β·y_world) = (α/β)·YF
    const a = uniform(r, 0.2, 5), b = uniform(r, 0.2, 5);
    const resHom = C.localYieldFactor(prods.map((p) => ({ p_t: p.p_t, y_local: p.y_local * a, y_world: p.y_world * b })));
    near(resHom.yf, res.yf * (a / b), Math.max(1e-10, res.yf * (a / b) * 1e-11), 'YF 单产齐次');
  }
});

test('属性测试 [Bug #6]：classroom.normalize 与 validateField 拒绝空白串与非数值强制转换', () => {
  const badValues = ['', ' ', '   ', '\t\n ', false, true, [], [1], {}, NaN, Infinity, -Infinity, 'abc'];
  for (const key of Object.keys(CR.LIMITS)) {
    for (const bad of badValues) {
      const norm = CR.normalize({ [key]: bad });
      assert.strictEqual(norm[key], CR.DEFAULTS[key], `normalize({${key}: ${JSON.stringify(bad)}}) 应回退默认值`);
      const v = CR.validateField(key, bad);
      assert.strictEqual(v.ok, false, `validateField(${key}, ${JSON.stringify(bad)}) 必须为 false`);
    }
  }

  // 非法枚举必须是自有白名单成员，不能命中原型链
  for (const key of ['area', 'commute', 'longMode']) for (const bad of ['toString', 'constructor', '__proto__']) {
    assert.strictEqual(CR.normalize({ [key]: bad })[key], CR.DEFAULTS[key]);
    assert.ok(Number.isFinite(CR.calculate({ ...CR.DEFAULTS, [key]: bad }).total_gha));
  }
  assert.deepStrictEqual(CR.normalize(null), CR.normalize({}));
  assert.doesNotThrow(() => CR.calculate(null));
});

test('属性测试 [Bug #7]：classroom.applyActionIds 按当前行动列表逐步应用，且有限行动序列必然终止', () => {
  const r = rng(1007);
  for (let i = 0; i < 200; i++) {
    const inp = genClassroomInput(r);
    const actions = CR.actionList(inp);
    if (actions.length >= 2) {
      const a = actions[0].id, b = actions[actions.length - 1].id;
      const afterA = CR.applyActionIds(inp, [a]);
      const next = CR.actionList(afterA).find((x) => x.id === b);
      assert.deepStrictEqual(CR.applyActionIds(inp, [a, b]), next ? CR.normalize(next.input) : CR.normalize(afterA));
    }
    // 有限终止性与单调递减性
    let cur = CR.normalize(inp), prev = CR.calculate(cur), steps = 0;
    while (steps < 15) {
      const list = CR.actionList(cur);
      if (!list.length) break;
      const nx = list[0];
      assert.ok(nx.directSaved > 1e-6 || nx.totalSaved > 1e-6);
      assert.ok(nx.result.direct_gha <= prev.direct_gha + 1e-9 && nx.result.total_gha <= prev.total_gha + 1e-9);
      cur = nx.input; prev = nx.result; steps++;
    }
    assert.strictEqual(CR.actionList(cur).length, 0, '未在 15 步内终止');
  }
  // 已消失的行动不得凭初始快照再次应用：先 meat 后 commute 不应把 rail 改成 walk
  const x = { ...CR.DEFAULTS, commute: 'rail', distanceKm: 1, schoolDays: 1, monthlyKWh: 0, dailyLevel: 2.393125148653053, transportLevel: 0.4, healthLevel: 0.4 };
  assert.deepStrictEqual(CR.actionList(x).map((a) => a.id), ['commute', 'meat', 'dailyLevel']);
  assert.strictEqual(CR.applyActionIds(x, ['meat', 'commute']).commute, 'rail');
  assert.strictEqual(CR.applyActionIds(x, ['commute', 'meat']).commute, 'walk');
});

test('属性测试 [Bug #8 & #9]：store.load 彻底清零陈旧状态、降级保留 savedAt、mergeKnown 免疫原型污染', () => {
  const r = rng(1008);
  const corruptSamples = ['', '{bad', 'null', '[]', JSON.stringify({ schema: 2, prefs: { theme: 'dark' } }), JSON.stringify({ schema: 0 })];
  for (let i = 0; i < 60; i++) {
    const stg = ST.memoryStorage();
    const s = ST.createStore({ storage: stg, debounceMs: 0 });
    s.save('prefs', { theme: pick(r, ['light', 'dark', 'auto']), projection: r() < 0.5 });
    s.save('classroom', { mode: pick(r, ['wizard', 'dashboard']), step: randInt(r, 0, 4) });
    stg.setItem(ST.DEFAULT_KEY, pick(r, corruptSamples));
    assert.deepStrictEqual(s.load(), {});
    for (const sec of ST.SECTIONS) assert.strictEqual(s.get(sec), undefined, `损坏载入后 ${sec} 不得残留`);
    assert.strictEqual(s.savedAt, null);
  }
  // 写入超限降级后仍记录 savedAt 与内存数据
  const full = { getItem: () => null, setItem() { throw new Error('QuotaExceededError'); }, removeItem() {} };
  const sf = ST.createStore({ storage: full, debounceMs: 0 });
  assert.strictEqual(sf.save('prefs', { theme: 'dark' }), false);
  assert.strictEqual(sf.persistent, false);
  assert.ok(typeof sf.savedAt === 'string' && sf.savedAt.length > 0);
  assert.deepStrictEqual(sf.get('prefs'), { theme: 'dark' });
  // 原型污染免疫与深度隔离
  const poison = JSON.parse('{"__proto__": 1, "constructor": 2, "prototype": 3, "toString": 4, "valueOf": 5, "grain": 42}');
  const out = ST.mergeKnown({}, poison);
  assert.deepStrictEqual(Object.keys(out), ['grain']);
  assert.strictEqual(out.grain, 42);
  assert.strictEqual(typeof out.toString, 'function');
  assert.strictEqual(({}).polluted, undefined);
});

// =========================================================================
// 第二部分：隐式不变量形式化验证 + 优化等价性证明 + 构造性反例
// =========================================================================

test('隐式不变量 [等价性]：classroom 快速路径与 personalFootprint 完整口径逐字段一致', () => {
  const r = rng(2001);
  for (let i = 0; i < 300; i++) {
    const inp = genClassroomInput(r);
    const fast = CR.calculate(inp);
    const p = fast.personal; // 触发完整 personalFootprint
    const refDirect = C.round(p.by_module.food.gha + p.by_module.housing.gha + p.by_module.transport.gha, 4);
    near(fast.direct_gha, refDirect, 1e-4, 'direct_gha');
    near(fast.total_gha, p.total_gha, 1e-4, 'total_gha');
    near(fast.planets, p.planets, 1e-4, 'planets');
    near(fast.other_gha, C.round(p.total_gha - refDirect, 4), 1e-4, 'other_gha');
    near(fast.modules[0].gha, p.by_module.food.gha, 1e-4, 'food');
    near(fast.modules[1].gha, p.by_module.housing.gha, 1e-4, 'housing');
    near(fast.modules[2].gha, p.by_module.transport.gha, 1e-4, 'transport');
    near(fast.estimates[0].gha, p.allocation.scaled_gha, 1e-4, 'scaled');
    near(fast.estimates[1].gha, p.allocation.fixed_gha, 1e-4, 'fixed');
    // JSON.stringify 仍完整序列化 personal 字段
    if (i < 5) assert.ok(JSON.parse(JSON.stringify(fast)).personal.total_gha === p.total_gha);
    for (const w of p.warnings) assert.ok(fast.warnings.includes(w), 'warnings 应含 personal 的输入相关告警');
  }
  assert.ok(CR.calculate(CR.DEFAULTS).warnings.some((w) => w.includes('终端口径下化石燃料')));
  const f1 = CR.calculate(CR.DEFAULTS), f2 = CR.calculate(CR.DEFAULTS);
  assert.notStrictEqual(f1.sources, f2.sources); assert.notStrictEqual(f1.estimates[1], f2.estimates[1]); assert.notStrictEqual(f1.params, f2.params);
  f1.sources[0].scope = 'POISON'; assert.notStrictEqual(f2.sources[0].scope, 'POISON');
});

test('隐式不变量 [等价性]：代数快速 regionalSensitivity 与 10 次朴素 regionalFootprint 完全一致', () => {
  const r = rng(2002);
  for (let i = 0; i < 120; i++) {
    const inp = genRegionalInput(r);
    const opts = { eqfSet: pick(r, EQF_IDS), yfSet: pick(r, YF_IDS), yieldSet: pick(r, YIELD_IDS), oceanMode: pick(r, ['account', 'anthro']) };
    const fast = C.regionalSensitivity(inp, opts).rows;
    const patches = [
      [null, null], [null, { eqfScale: 0.9 }], [null, { eqfScale: 1.1 }],
      [null, { S: P.CARBON.Shigh.value }], [null, { S: P.CARBON.Slow.value }],
      [null, { oceanMode: 'anthro' }], [null, { yieldSet: 'legacy-1990s' }],
      [null, { eqfSet: 'legacy-1999', yfSet: 'italy-1999' }],
      [{ population: inp.population * 1.05 }, null], [{ population: inp.population * 0.95 }, null]
    ];
    patches.forEach(([pi, po], idx) => {
      const ref = C.regionalFootprint({ ...inp, ...(pi || {}) }, { ...opts, ...(po || {}) });
      near(fast[idx].ef_per_capita, ref.ef_production.per_capita, 1e-4, `row ${idx} ef`);
      near(fast[idx].bc_per_capita, ref.bc.per_capita, 1e-4, `row ${idx} bc`);
      near(fast[idx].bc_deducted, ref.bc.per_capita_deducted, 1e-4, `row ${idx} bc_ded`);
      near(fast[idx].deficit, ref.deficit_per_capita_deducted, 1e-4, `row ${idx} deficit`);
      if (ref.carbon_share === null) assert.strictEqual(fast[idx].carbon_share, null);
      else near(fast[idx].carbon_share, ref.carbon_share, 1e-4, `row ${idx} carbon_share`);
    });
  }
});

test('隐式不变量 [代数定理]：课堂直接节减精确可加、总节减满足双线性次可加公式', () => {
  const r = rng(2003);
  const M = C._classroomModel();
  const c = (M.gap * P.value('service.classroom_household_share')) / M.variableNat;
  for (let i = 0; i < 200; i++) {
    const inp = genClassroomInput(r);
    const sc = CR.scenarios(inp);
    const sumDirect = sc.actions.reduce((a, x) => a + x.directSaved, 0);
    const sumTotal = sc.actions.reduce((a, x) => a + x.totalSaved, 0);
    // 定理 1：直接节减可加性（误差仅来自各单项 4 位小数舍入累积）
    near(sc.combined.directSaved, sumDirect, 0.0005 * Math.max(1, sc.actions.length), '直接节减可加');
    // 定理 2：总节减严格次可加：Σ ΔT_i - ΔT_comb = c · Δu · Δg >= 0
    const du = sc.combined.directSaved;
    const dg = CR.lifeConsumptionIndex(sc.current.input) - CR.lifeConsumptionIndex(sc.combined.input);
    const interaction = c * du * dg;
    near(sumTotal - sc.combined.totalSaved, interaction, 0.002 * Math.max(1, sc.actions.length), '双线性交互项');
    if (du > 0.02 && dg > 0.05) {
      assert.ok(sc.combined.totalSaved < sumTotal, `双线性次可加性：${sc.combined.totalSaved} < ${sumTotal}`);
    }
  }
});

test('隐式不变量 [构造性反例]：证伪 6 条表面成立但实际不成立的隐式假设', () => {
  // 反例 CE-1：NEFBA 2026 世界账户并非每年都有 EQF_built === EQF_crop（2018 与 2019 不等）
  assert.notStrictEqual(A.world['2018'].eqf_derived.built, A.world['2018'].eqf_derived.crop);
  assert.notStrictEqual(A.world['2019'].eqf_derived.built, A.world['2019'].eqf_derived.crop);
  assert.ok(Math.abs(A.world['2019'].eqf_derived.built - A.world['2019'].eqf_derived.crop) > 0.01);

  // 反例 CE-2：NEFBA 中国 2023 年账户公开圆整数不满足 EFC === EFP + EFI - EFE（差 0.01）
  const cn23 = A.china['2023'];
  near((cn23.efp_percapita + cn23.efi_percapita - cn23.efe_percapita) - cn23.efc_percapita, 0.01, 1e-9);

  // 反例 CE-3：小汽车改乘公交并非总是降排（纯电 2 人同乘或燃油 5 人同乘低于柴油公交 42.47 gCO2/pkm）
  const ev2 = CR.calculate({ ...CR.DEFAULTS, commute: 'ev', occupants: 2, distanceKm: 10, schoolDays: 200 });
  const bus = CR.calculate({ ...CR.DEFAULTS, commute: 'bus', occupants: 2, distanceKm: 10, schoolDays: 200 });
  const gas5 = CR.calculate({ ...CR.DEFAULTS, commute: 'gasoline', occupants: 5, distanceKm: 10, schoolDays: 200 });
  assert.ok(ev2.personal.by_module.transport.co2_t < bus.personal.by_module.transport.co2_t, 'EV 2 人同乘碳排低于柴油公交');
  assert.ok(gas5.personal.by_module.transport.co2_t < bus.personal.by_module.transport.co2_t, '燃油车 5 人同乘碳排低于柴油公交');
  assert.strictEqual(CR.actionList({ ...CR.DEFAULTS, commute: 'ev', occupants: 2, distanceKm: 3 }).find((a) => a.id === 'commute'), undefined);

  // 反例 CE-4：区域消费足迹在出口大于“生产+进口”时可以为负（非负性不成立）
  const negCons = C.regionalFootprint({
    population: 1000, bio: [{ product: 'grain', amount: 1000 }],
    bioExports: [{ product: 'grain', amount: 5000 }], energy: {}, areas: {}, builtUp_ha: 0
  }, {});
  assert.ok(negCons.ef_consumption.gha < 0, '净出口大于生产时消费足迹可为负');

  // 反例 CE-5：当自定义固碳率 S 超出 Mancini [0.36, 1.10] 区间时，K_low <= K <= K_high 不成立
  const kOut = C.carbonK({ S: 2.0 });
  assert.ok(kOut.K < kOut.K_low, 'S = 2.0 > 1.10 时中心值 K 小于 K_low');

  // 反例 CE-6：预置算例长汀 2005 年表 3 原文分项和（1.502）与合计（1.467）相差 0.035
  const ct = K.reproduce('changting2000_2005', { year: 2005 });
  assert.ok(Math.abs(ct.steps[0].ef_per_capita - K.CHANGTING.ef.total[5]) > 0.03);
});
