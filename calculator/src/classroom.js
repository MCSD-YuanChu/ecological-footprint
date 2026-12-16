/* 生态足迹计算器 · 高中课堂版（classroom.js，无 DOM 依赖） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./params.js'), require('./calc.js'));
  else { root.EF = root.EF || {}; root.EF.classroom = factory(root.EF.params, root.EF.calc); }
}(typeof self !== 'undefined' ? self : this, function (P, C) {
  'use strict';

  const ACCESS_DATE = '2026-12-15';
  const isNum = (x) => typeof x === 'number' && isFinite(x);
  const parseNum = (v) => (typeof v === 'number' ? (isFinite(v) ? v : NaN) : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN));
  const numOr = (v, fb) => { const x = parseNum(v); return isFinite(x) ? x : fb; };
  const r4 = (x) => Math.round(x * 1e4) / 1e4;
  const clone = (x) => (Array.isArray(x) ? x.map(clone) : (x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, clone(v)])) : x));
  const percapMonthly = (id, sz) => P.value(id) * sz / 12;

  const DEFAULTS = {
    area: 'national', commute: 'walk', longMode: 'hsr', meat: 1, animal: 1, plant: 1, distanceKm: 3, schoolDays: 200, occupants: 2,
    monthlyKWh: percapMonthly('base.residential_electricity_percapita', 3), householdSize: 3, homeNights: 7,
    monthlyGasM3: percapMonthly('base.residential_naturalgas_percapita', 3), annualLpgKg: P.value('base.residential_lpg_percapita') * 3, annualCoalKg: P.value('base.residential_coal_percapita') * 3, longTrips: 0, longRoundTripKm: 600
  };

  const LIMITS = Object.fromEntries([["meat",0,3,0,"畜肉食用频率","倍","畜肉消费倍数应在 0—3 之间"],["animal",0,3,0,"禽、鱼、蛋、奶合计","倍","禽鱼蛋奶消费倍数应在 0—3 之间"],["plant",0,3,0,"主食、蔬果和油糖合计","倍","主食蔬果消费倍数应在 0—3 之间"],["distanceKm",0,100,0,"单程距离","公里","单程距离应在 0—100 公里之间"],["schoolDays",0,366,0,"每年上学天数","天","上学天数应在 0—366 天之间"],["occupants",1,8,1,"小汽车同乘人数","人","小汽车同乘人数应为 1—8 的整数"],["monthlyKWh",0,100000,0,"家庭月用电量","kWh","家庭月用电量应在 0—100000 千瓦时之间"],["householdSize",1,30,1,"共同居住人数","人","共同居住人数应为 1—30 的整数"],["homeNights",0,7,0,"每周在家住几晚","晚","每周在家住的晚数应在 0—7 之间"],["monthlyGasM3",0,10000,0,"每月管道天然气","m³","家庭月用气量应在 0—10000 立方米之间"],["annualLpgKg",0,10000,0,"每年液化石油气","kg","家庭年液化石油气量应在 0—10000 千克之间"],["annualCoalKg",0,100000,0,"每年生活用煤","kg","家庭年生活用煤应在 0—100000 千克之间"],["longTrips",0,100,0,"每年长途出行次数","次","每年长途出行次数应在 0—100 次之间"],["longRoundTripKm",0,50000,0,"每次往返距离","公里","每次长途往返距离应在 0—50000 公里之间"]].map(([k, min, max, integer, label, unit, message]) => [k, integer ? { min, max, integer: true, label, unit, message } : { min, max, label, unit, message }]));
  const AREAS = new Set(['national', 'urban', 'rural']), COMMUTES = new Set(['walk', 'bus', 'rail', 'gasoline', 'ev']), LONGS = new Set(['hsr', 'air', 'bus']);
  const outOfLimit = (k, x) => { const l = LIMITS[k]; return x < l.min || x > l.max || (l.integer && Math.floor(x) !== x); };
  const chk = (k, v) => { const x = numOr(v, DEFAULTS[k]); if (outOfLimit(k, x)) throw new Error(LIMITS[k].message); return x; };

  function normalize(i = {}) {
    i = i || {};
    return {
      area: AREAS.has(i.area) ? i.area : 'national', commute: COMMUTES.has(i.commute) ? i.commute : 'walk', longMode: LONGS.has(i.longMode) ? i.longMode : 'hsr',
      meat: chk('meat', i.meat), animal: chk('animal', i.animal), plant: chk('plant', i.plant), distanceKm: chk('distanceKm', i.distanceKm), schoolDays: chk('schoolDays', i.schoolDays), occupants: chk('occupants', i.occupants),
      monthlyKWh: chk('monthlyKWh', i.monthlyKWh), householdSize: chk('householdSize', i.householdSize), homeNights: chk('homeNights', i.homeNights),
      monthlyGasM3: chk('monthlyGasM3', i.monthlyGasM3), annualLpgKg: chk('annualLpgKg', i.annualLpgKg), annualCoalKg: chk('annualCoalKg', i.annualCoalKg), longTrips: chk('longTrips', i.longTrips), longRoundTripKm: chk('longRoundTripKm', i.longRoundTripKm)
    };
  }
  function toPersonalInput(input, pre) {
    const s = pre ? input : normalize(input), hf = s.homeNights / 7, km = s.distanceKm * 2 * s.schoolDays;
    const tr = { car_km: null, car_type: 'gasoline', car_l_per100km: 7.5, ev_kWh: null, bus_pkm: null, rail_pkm: null, hsr_pkm: null, air_pkm: null };
    if (s.commute === 'bus') tr.bus_pkm = km; else if (s.commute === 'rail') tr.rail_pkm = km; else if (s.commute === 'gasoline' || s.commute === 'ev') { tr.car_type = s.commute; tr.car_km = km / s.occupants; }
    const lp = s.longTrips * s.longRoundTripKm;
    if (lp > 0) { if (s.longMode === 'air') tr.air_pkm = lp; else if (s.longMode === 'hsr') tr.hsr_pkm = lp; else tr.bus_pkm = (tr.bus_pkm || 0) + lp; }
    return { area: s.area, householdSize: s.householdSize, food: { mode: 'quick', answers: { meat: s.meat, animal: s.animal, plant: s.plant }, amounts: {} }, quick: { electricity: 1 }, housing: { electricity_kWh: s.monthlyKWh * 12 * hf, naturalGas_m3: s.monthlyGasM3 * 12 * hf, lpg_kg: s.annualLpgKg * hf, coal_kg: s.annualCoalKg * hf }, transport: tr };
  }

  const SHARED_SRC = [
    ['household-energy', '官方统计', '国家统计局', '人均生活能源：电力 997 kWh、天然气 43.4 m³、液化石油气 17.3 kg、煤炭 31 kg', '《中国统计年鉴2025》表 9-13', 2023, P.SRC.nbsElectricity2023.url, '全国居民人均生活消费量，分母为平均人口数。电力若含取暖，不要再用其他燃料重复填写同一用途；集中供暖没有直接用量时不计入。'],
    ['grid', '官方公告', '生态环境部、国家统计局', '全国电力二氧化碳排放因子 0.5306 kgCO₂/kWh', '2023 年电力二氧化碳排放因子公告附件', 2023, P.SRC.meeElec2023.url, '全国平均电力直接 CO₂ 排放因子，不是电力全生命周期碳足迹因子。'],
    ['transport', '研究参数', '毛保华团队；田佩宁等', '公交、轨道与民航人公里直接 CO₂ 系数', '高铁 30.48、民航 95.3、公交 42.47 gCO₂/人公里', '2019；公交样本年未查到', P.SRC.transportPkm.url, '仅直接 CO₂；民航不含高空非 CO₂ 效应，公交系数样本年未查到、可信度低；不同方式只作数量级比较。'],
    ['account', '研究账户', 'York University & University of Iceland for FoDaFo', '国家生态足迹与生物承载力账户 2026 版', 'NEFBA 2026 公开工作簿', '2023 完整账户；2025 世界承载力估计', P.SRC.nefba2026.url, '仅用其 2023 年全国人均消费足迹 3.570 gha 作背景参照，并用世界人均生物承载力 1.48 gha 换算当量；不用于个人结果补差。'],
    ['yield', '研究参数', 'FAOSTAT 与历史文献', '世界平均单产与均衡因子', '2024 年作物统计，食糖按精炼糖当量估算，畜产和水产沿用文献旧值', '1993 / 2024', P.SRC.faoQcl.url, '以实物量除以对应产品单产，再乘均衡因子。糖料按甘蔗 12%、甜菜 11%、精炼 92% 估算，系数见 FAO 中国大陆技术表第 359 页。'],
    ['assumption', '教学假设', '本计算器', '通勤、住校、家庭分摊与统计边界', '课堂模型设置', '课堂设定', '', '每天往返按 2 倍单程；小汽车按同乘人数分摊；家庭能源按同住人数分摊，再乘“每周在家住几晚 ÷ 7”（学校宿舍能耗没有调查，未计入）。只把可核算项相加，不把日常消费、公共服务、木材纸品和住房道路用地按全国平均补到个人。']
  ].map(([id, kind, publisher, title, table, dataYear, url, scope]) => ({ id, kind, publisher, title, table, dataYear, url, accessedAt: ACCESS_DATE, scope }));
  const SOURCES_CACHE = Object.fromEntries([['national', '《中国统计年鉴2025》表 6-4', '全国居民', P.SRC.nbsFoodNational2024.url], ['urban', '《中国统计年鉴2025》表 6-9', '城镇居民', P.SRC.nbsFoodUrban2024.url], ['rural', '《中国统计年鉴2025》表 6-14', '农村居民', P.SRC.nbsFoodRural2024.url]].map(([a, table, g, url]) => [a, [{ id: 'food', kind: '官方统计', publisher: '国家统计局', title: g + '人均主要食品消费量（食物分组的换算基线）', table, dataYear: 2024, url, accessedAt: ACCESS_DATE, scope: g + '购买或自产自食量；分组倍数会同时作用到组内食品，不是精确的个体膳食调查。不含在外饮食，也不是高中生专属均值。' }, ...SHARED_SRC]]));
  const sourceEntries = (input) => clone(SOURCES_CACHE[normalize(input).area]);

  const FOOD_GROUP_DEFS = {
    meat: { label: '肉类', ids: ['meat'] },
    animal: { label: '禽、鱼、蛋、奶合计', ids: ['poultry', 'fish', 'eggs', 'milk'] },
    plant: { label: '主食、蔬果和油糖合计', ids: ['grain', 'oil', 'vegetables', 'fruit', 'sugar'] }
  };
  const FOOD_AREA_NAMES = { national: '全国居民', urban: '城镇居民', rural: '农村居民' };
  function foodReferenceValue(k, area = 'national') {
    let total = 0; for (const id of FOOD_GROUP_DEFS[k].ids) total += P.product(id).baseline[area];
    return total.toFixed(1);
  }
  function foodReference(k, area = 'national') {
    return `2024 年${FOOD_AREA_NAMES[area]}人均${FOOD_GROUP_DEFS[k].label} ${foodReferenceValue(k, area)} 千克/年`;
  }
  function foodReferenceAll(k) {
    return ['national', 'urban', 'rural'].map((a) => `${FOOD_AREA_NAMES[a]} ${foodReferenceValue(k, a)}`).join('、') + ' 千克/年';
  }
  function foodScale(k, m, area = 'national') {
    return `${m} 倍，约 ${(Number(foodReferenceValue(k, area)) * m).toFixed(1)} 千克/年`;
  }
  function foodOptionLabel(k, v, area = 'national') {
    const h = (OPTIONS[k] || []).find((o) => String(o[0]) === String(v));
    if (!h) return isNum(v) ? '×' + v : String(v);
    const n = Number(v), base = k === 'plant' && n === 1 ? `接近${FOOD_AREA_NAMES[area]}平均` : h[1].split('（')[0];
    if (n === 0) return base + '（0 倍）';
    if (n === 1) return `${base}（1 倍，${foodReference(k, area)}）`;
    return `${base}（${n} 倍，约 ${(Number(foodReferenceValue(k, area)) * n).toFixed(1)} 千克/年）`;
  }

  const M = C._classroomModel();
  const WORLD_BC = M.worldBc, NAT_EFC = P.value('acct.china.2023.efc_percapita'), NAT_REF_PLANETS = r4(NAT_EFC / WORLD_BC);
  const SCOPE_WARN = '本页是“可核算足迹”：只汇总你自己填写的食物、家庭能源和出行，不含日常消费、公共服务、木材纸品和住房道路用地，不是完整生态足迹。';
  const REF_WARN = `全国人均消费足迹 ${NAT_EFC.toFixed(3)} gha 是全体居民平均的账户结果，只作背景参照，不参与你的结果，也不拿来补齐。`;
  const FOOD_WARN = M.baseWarnings.filter((w) => w.includes('单产'));
  const WARN_BASE = [SCOPE_WARN, ...FOOD_WARN, '食物按全国平均消费量和组倍数估算，不是你的实测食谱；家庭能源按同住人数和每周在家晚数分摊，学校宿舍能耗未计入。'];
  const WARN_LONG = [...WARN_BASE, '假期长途出行按人公里乘交通排放系数计算，只含直接 CO₂。'];
  const COAL_WARNING = '终端口径下化石燃料不应含发电供热用煤；若已含，会与外购电重复计算。';
  function classroomWarnings(s, lP) {
    const w = [...(lP > 0 ? WARN_LONG : WARN_BASE), REF_WARN];
    if (s.monthlyKWh > 0 && s.homeNights > 0 && s.annualCoalKg > 0) w.splice(w.length - 1, 0, COAL_WARNING);
    return w;
  }
  const NOTE = '可核算足迹只含你填的食物、家庭能源和出行，能按公式复算；日常消费、公共服务、木材纸品和住房道路用地没有个人可核实的数据，不按全国平均补。它不等于你的完整生态足迹。';
  const UNACCOUNTED = [
    { id: 'consumption', name: '日常消费', note: '衣物、日用品、手机、娱乐等购买没有个人可核实的用量和系数，未计入。' },
    { id: 'public', name: '公共服务', note: '教育、医疗、治安等公共支出无法摊到个人，未计入。' },
    { id: 'forest', name: '木材与纸品', note: '纸张等消费没有个人用量调查，未计入。' },
    { id: 'built', name: '住房与道路用地', note: '住房面积与道路用地没有个人调查数据，未计入。' }
  ];

  function ClassroomResult(s, fG, hG, tG, dir, pl, km, eP, lP) {
    this.kind = 'classroom'; this.input = s; this.direct_gha = dir; this.accounted_gha = dir; this.other_gha = null; this.total_gha = dir; this.planets = pl;
    this.world_biocapacity_per_capita = WORLD_BC;
    this.national_reference = { id: 'national', name: '全国人均消费足迹', gha: NAT_EFC, planets: NAT_REF_PLANETS, dataYear: 2023, note: '全体居民平均的账户结果，只作背景参照，不是你的结果，也不参与你的足迹加总。' };
    this.unaccounted = clone(UNACCOUNTED);
    const m0 = { id: 'food', name: '食物', gha: fG, share: dir > 0 ? fG / dir : 0 }, m1 = { id: 'housing', name: '家庭能源', gha: hG, share: dir > 0 ? hG / dir : 0 }, m2 = { id: 'transport', name: '出行', gha: tG, share: dir > 0 ? tG / dir : 0 };
    this.modules = [m0, m1, m2]; this.largest = m1.gha > m0.gha ? (m2.gha > m1.gha ? m2 : m1) : (m2.gha > m0.gha ? m2 : m0);
    this.activity = { annualRoundTripKm: km, allocatedCarKm: s.commute === 'gasoline' || s.commute === 'ev' ? km / s.occupants : null, annualHouseholdKWh: s.monthlyKWh * 12, personalKWh: eP, annualGasM3: s.monthlyGasM3 * 12, longPkm: lP, homeNights: s.homeNights };
    this.sources = sourceEntries(s); this.params = clone(M.params.filter((p) => p.id !== 'service.scalable_share')); this.warnings = classroomWarnings(s, lP); this.missing = M.baseMissing.slice(); this.note = NOTE;
  }
  ClassroomResult.prototype.toJSON = function () { return { kind: this.kind, input: this.input, direct_gha: this.direct_gha, accounted_gha: this.accounted_gha, other_gha: this.other_gha, total_gha: this.total_gha, planets: this.planets, world_biocapacity_per_capita: this.world_biocapacity_per_capita, national_reference: this.national_reference, unaccounted: this.unaccounted, modules: this.modules, largest: this.largest, activity: this.activity, sources: this.sources, params: this.params, warnings: this.warnings, missing: this.missing, note: this.note }; };

  function calcNorm(s) {
    const f = M.foodByArea[s.area], fR = f.meat * s.meat + f.animal * s.animal + f.plant * s.plant;
    const hS = (s.homeNights / 7) / s.householdSize, eP = s.monthlyKWh * 12 * hS;
    const hR = (eP * M.gf / 1000 + s.monthlyGasM3 * 12 * hS * M.gasCO2 + s.annualLpgKg * hS * M.lpgCO2 + s.annualCoalKg * hS * M.coalCO2) * M.K;
    const km = s.distanceKm * 2 * s.schoolDays, lP = s.longTrips * s.longRoundTripKm;
    let tC = s.commute === 'bus' ? km * M.busCO2 : s.commute === 'rail' ? km * M.railCO2 : s.commute === 'gasoline' ? (km / s.occupants) * M.carGasCO2 : s.commute === 'ev' ? (km / s.occupants) * M.carEvCO2 : 0;
    if (lP > 0) tC += lP * (s.longMode === 'air' ? M.airCO2 : s.longMode === 'hsr' ? M.hsrCO2 : M.busCO2);
    const tR = tC * M.K, fG = r4(fR), hG = r4(hR), tG = r4(tR), dir = r4(fG + hG + tG), pl = r4(dir / WORLD_BC);
    return new ClassroomResult(s, fG, hG, tG, dir, pl, km, eP, lP);
  }
  const calculate = (input) => calcNorm(normalize(input));
  const copyInput = (s) => ({ area: s.area, commute: s.commute, longMode: s.longMode, meat: s.meat, animal: s.animal, plant: s.plant, distanceKm: s.distanceKm, schoolDays: s.schoolDays, occupants: s.occupants, monthlyKWh: s.monthlyKWh, householdSize: s.householdSize, homeNights: s.homeNights, monthlyGasM3: s.monthlyGasM3, annualLpgKg: s.annualLpgKg, annualCoalKg: s.annualCoalKg, longTrips: s.longTrips, longRoundTripKm: s.longRoundTripKm });

  function buildActions(cur) {
    const s = cur.input, list = [];
    const add = (id, label, detail, k, v) => {
      const alt = copyInput(s); alt[k] = v;
      const res = calcNorm(alt), dS = cur.direct_gha - res.direct_gha;
      if (dS <= 1e-6) return;
      const item = { id, label, detail, input: alt, result: res, directSaved: r4(dS), totalSaved: r4(dS) };
      Object.defineProperty(item, '_k', { value: k }); Object.defineProperty(item, '_v', { value: v });
      list.push(item);
    };
    if (s.commute === 'gasoline' || s.commute === 'ev') add('commute', '上学改乘公交', '同样的单程距离、天数和同乘人数，只把主要通勤方式改成公交。', 'commute', 'bus');
    else if ((s.commute === 'bus' || s.commute === 'rail') && s.distanceKm <= 3) add('commute', '在安全且距离合适时改步行或骑行', '单程不超过 3 公里时给出该选项，不把步行当作所有距离的替代。', 'commute', 'walk');
    if (s.meat > 0.4) add('meat', '畜肉降到每周 1—2 次', '只改畜肉档位，禽鱼蛋奶和主食蔬果保持不变。', 'meat', 0.4);
    const eRef = percapMonthly('base.residential_electricity_percapita', s.householdSize);
    if (s.monthlyKWh > eRef * 1.01) add('electricity', '家庭月用电降到全国居民人均参考水平', `目标约 ${eRef.toFixed(1)} kWh/月（同住 ${s.householdSize} 人，按 2023 年全国居民人均生活用电 ${P.value('base.residential_electricity_percapita')} kWh/年折算）；这是全国居民参考，不是达标标准。`, 'monthlyKWh', eRef);
    const gRef = percapMonthly('base.residential_naturalgas_percapita', s.householdSize);
    if (s.monthlyGasM3 > gRef * 1.01) add('gas', '家庭月用气降到全国居民人均参考水平', `目标约 ${gRef.toFixed(1)} m³/月（同住 ${s.householdSize} 人，按 2023 年全国居民人均生活天然气 ${P.value('base.residential_naturalgas_percapita')} m³/年折算）；只比较管道天然气，参考值不是要求。`, 'monthlyGasM3', gRef);
    if (s.longMode === 'air' && s.longTrips > 0 && s.longRoundTripKm > 0) add('long-travel', '长途出行在适合铁路时改乘高铁', '保持次数和往返距离不变，只替换交通方式；不适合铁路的行程不应强行替换。', 'longMode', 'hsr');
    return list;
  }
  const actionList = (input) => buildActions(calculate(input));
  function applyActionIds(input, ids) {
    let st = normalize(input);
    for (let i = 0, n = ids ? ids.length : 0; i < n; i++) {
      const action = buildActions(calcNorm(st)).find((a) => a.id === ids[i]);
      if (action) st[action._k] = action._v;
    }
    return normalize(st);
  }
  function scenarios(input) {
    const current = calculate(input), actions = buildActions(current);
    const combinedInput = applyActionIds(current.input, actions.map((a) => a.id));
    const combinedResult = calcNorm(combinedInput), dS = current.direct_gha - combinedResult.direct_gha;
    return { current, actions, combined: { id: 'combined', label: '全部行动与情景一起尝试', detail: '仅用于观察组合效果，不代表推荐把所有选项都做到；各项变化都可以自己复算，也可直接相加。', input: combinedInput, result: combinedResult, directSaved: r4(dS), totalSaved: r4(dS) } };
  }
  const challenge = (input) => actionList(input)[0] || null;

  const OPTIONS = {
    area: [['national', '全国居民参考'], ['urban', '城镇居民参考'], ['rural', '农村居民参考']],
    meat: [[0, '不吃畜肉（0 倍）'], [0.4, `每周 1—2 次（${foodScale('meat', 0.4)}）`], [0.8, `每周 3—4 次（${foodScale('meat', 0.8)}）`], [1, `每周 5—6 次（1 倍，${foodReference('meat')}）`], [1.8, `每天 2 次以上（${foodScale('meat', 1.8)}）`]],
    animal: [[0, '基本不吃（0 倍）'], [0.4, `每周 1—2 次（${foodScale('animal', 0.4)}）`], [0.8, `每周 3—4 次（${foodScale('animal', 0.8)}）`], [1, `每周 5—6 次（1 倍，${foodReference('animal')}）`], [1.8, `每天 2 次以上（${foodScale('animal', 1.8)}）`]],
    plant: [[0.6, `明显偏少（${foodScale('plant', 0.6)}）`], [0.8, `偏少（${foodScale('plant', 0.8)}）`], [1, `接近全国居民平均（1 倍，${foodReference('plant')}）`], [1.2, `偏多（${foodScale('plant', 1.2)}）`], [1.5, `明显偏多（${foodScale('plant', 1.5)}）`]],
    commute: [['walk', '步行 / 骑行'], ['bus', '公交车'], ['rail', '地铁 / 轨道交通'], ['gasoline', '汽油小汽车'], ['ev', '纯电小汽车']],
    longMode: [['hsr', '高铁'], ['air', '飞机'], ['bus', '长途公交']]
  };
  const STEPS = [
    { id: 'food', title: '食堂怎么吃？', lead: '先选畜肉频率，再按需调整禽鱼蛋奶和主食蔬果；“1 倍”默认是 2024 年全国居民人均消费量。', fields: ['meat', 'animal', 'plant', 'area'], optional: false },
    { id: 'commute', title: '上学怎么去？', lead: '按一年上学通勤估算，不代表全年全部出行。', fields: ['commute', 'distanceKm', 'schoolDays', 'occupants'], optional: false },
    { id: 'energy', title: '家里用多少能源？', lead: '从电费单或用电 App 找月电量；住校生填每周在家住几晚。燃气、液化气和煤默认按全国人均量折算，不用就填 0。', fields: ['monthlyKWh', 'householdSize', 'homeNights', 'monthlyGasM3', 'annualLpgKg', 'annualCoalKg'], optional: false },
    { id: 'travel', title: '寒暑假会出远门吗？', lead: '没有长途出行就填 0 次，或直接跳过。', fields: ['longTrips', 'longMode', 'longRoundTripKm'], optional: true },
  ];
  function validateField(key, raw) {
    const l = LIMITS[key]; if (!l) return { ok: true, value: raw, message: '' };
    if (raw === '' || raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')) return { ok: false, value: null, message: '请填写' + l.label };
    const x = parseNum(raw); if (!isFinite(x)) return { ok: false, value: null, message: l.label + '需要填写数字' };
    return outOfLimit(key, x) ? { ok: false, value: x, message: l.message } : { ok: true, value: x, message: '' };
  }
  const FOOD_OPTION_KEYS = new Set(['meat', 'animal', 'plant']);
  const optionLabel = (k, v, area = 'national') => (FOOD_OPTION_KEYS.has(k) ? foodOptionLabel(k, v, area) : ((OPTIONS[k] || []).find((o) => String(o[0]) === String(v)) || [null, isNum(v) ? '×' + v : String(v)])[1]);
  const shortNum = (x) => (isNum(x) ? String(Math.round(x * 10) / 10) : '—');
  function answerSummary(input) {
    const s = normalize(input), car = s.commute === 'gasoline' || s.commute === 'ev';
    return [
      { step: 'food', title: '饮食', text: `畜肉 ${optionLabel('meat', s.meat, s.area)}${s.animal !== 1 || s.plant !== 1 ? `；禽鱼蛋奶 ${optionLabel('animal', s.animal, s.area)}；主食蔬果 ${optionLabel('plant', s.plant, s.area)}` : ''}` },
      { step: 'commute', title: '上学', text: `${optionLabel('commute', s.commute)} · 单程 ${shortNum(s.distanceKm)} 公里 · ${shortNum(s.schoolDays)} 天${car ? ` · ${s.occupants} 人同乘` : ''}` },
      { step: 'energy', title: '家庭能源', text: `月用电 ${shortNum(s.monthlyKWh)} kWh · ${s.householdSize} 人同住${s.homeNights !== 7 ? ` · 每周在家 ${s.homeNights} 晚` : ''}${s.monthlyGasM3 > 0 ? ` · 天然气 ${shortNum(s.monthlyGasM3)} m³/月` : ''}` },
      { step: 'travel', title: '假期出行', text: s.longTrips > 0 && s.longRoundTripKm > 0 ? `${optionLabel('longMode', s.longMode)} · ${shortNum(s.longTrips)} 次 × ${shortNum(s.longRoundTripKm)} 公里` : '无长途出行' }
    ];
  }

  return { DEFAULTS: clone(DEFAULTS), LIMITS: clone(LIMITS), OPTIONS: clone(OPTIONS), STEPS: clone(STEPS), normalize, validateField, optionLabel, answerSummary, foodReference, foodReferenceAll, toPersonalInput, calculate, actionList, applyActionIds, scenarios, challenge, sourceEntries };
}));
