/* 生态足迹计算器 · 高中课堂版（classroom.js） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(require('./params.js'), require('./calc.js')); }
  else { root.EF = root.EF || {}; root.EF.classroom = factory(root.EF.params, root.EF.calc); }
}(typeof self !== 'undefined' ? self : this, function (P, C) {
  'use strict';

  var ACCESS_DATE = '2026-12-14';
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function numberOr(value, fallback) { var x = Number(value); return value !== '' && value !== null && isFinite(x) ? x : fallback; }
  function round(x, n) { var p = Math.pow(10, n === undefined ? 6 : n); return Math.round(x * p) / p; }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function percapMonthly(id, size) { return P.value(id) * size / 12; }

  var DEFAULTS = {
    area: 'national', meat: 1, animal: 1, plant: 1, commute: 'walk', distanceKm: 3, schoolDays: 200, occupants: 2,
    monthlyKWh: percapMonthly('base.residential_electricity_percapita', 3), householdSize: 3, goods: 1,
    monthlyGasM3: percapMonthly('base.residential_naturalgas_percapita', 3),
    annualLpgKg: P.value('base.residential_lpg_percapita') * 3, annualCoalKg: P.value('base.residential_coal_percapita') * 3,
    longMode: 'hsr', longTrips: 0, longRoundTripKm: 600
  };
  var MEAT_OPTIONS = [[0, '不吃畜肉'], [0.4, '每周 1—2 次'], [0.8, '每周 3—4 次'], [1, '每周 5—6 次（全国平均参考）'], [1.8, '每天 2 次以上']];
  var ANIMAL_OPTIONS = [[0, '基本不吃'], [0.4, '每周 1—2 次'], [0.8, '每周 3—4 次'], [1, '每周 5—6 次（全国平均参考）'], [1.8, '每天 2 次以上']];
  var PLANT_OPTIONS = [[0.6, '明显偏少'], [0.8, '偏少'], [1, '接近全国平均参考'], [1.2, '偏多'], [1.5, '明显偏多']];
  var COMMUTE_OPTIONS = [['walk', '步行 / 骑行'], ['bus', '公交车'], ['rail', '地铁 / 轨道交通'], ['gasoline', '汽油小汽车'], ['ev', '纯电小汽车']];
  var LONG_OPTIONS = [['hsr', '高铁'], ['air', '飞机'], ['bus', '长途公交']];
  var GOODS_OPTIONS = [[0.5, '很少网购，耐用物品尽量长期使用'], [0.8, '比平均略少'], [1, '接近全国平均参考'], [1.5, '购物和私人服务较多'], [2.5, '购物和私人服务很多']];

  // 数值字段的范围与报错文案：normalize() 与界面逐字段校验共用同一张表
  var LIMITS = {
    meat: { min: 0, max: 3, label: '畜肉食用频率', unit: '倍', message: '畜肉消费倍数应在 0—3 之间' },
    animal: { min: 0, max: 3, label: '禽、鱼、蛋、奶合计', unit: '倍', message: '禽鱼蛋奶消费倍数应在 0—3 之间' },
    plant: { min: 0, max: 3, label: '主食、蔬果和油糖合计', unit: '倍', message: '主食蔬果消费倍数应在 0—3 之间' },
    distanceKm: { min: 0, max: 100, label: '单程距离', unit: '公里', message: '单程距离应在 0—100 公里之间' },
    schoolDays: { min: 0, max: 366, label: '每年上学天数', unit: '天', message: '上学天数应在 0—366 天之间' },
    occupants: { min: 1, max: 8, integer: true, label: '小汽车同乘人数', unit: '人', message: '小汽车同乘人数应为 1—8 的整数' },
    monthlyKWh: { min: 0, max: 100000, label: '家庭月用电量', unit: 'kWh', message: '家庭月用电量应在 0—100000 千瓦时之间' },
    householdSize: { min: 1, max: 30, integer: true, label: '共同居住人数', unit: '人', message: '共同居住人数应为 1—30 的整数' },
    goods: { min: 0, max: 5, label: '商品与服务消费水平', unit: '倍', message: '商品与服务消费水平应在 0—5 倍之间' },
    monthlyGasM3: { min: 0, max: 10000, label: '每月管道天然气', unit: 'm³', message: '家庭月用气量应在 0—10000 立方米之间' },
    annualLpgKg: { min: 0, max: 10000, label: '每年液化石油气', unit: 'kg', message: '家庭年液化石油气量应在 0—10000 千克之间' },
    annualCoalKg: { min: 0, max: 100000, label: '每年生活用煤', unit: 'kg', message: '家庭年生活用煤应在 0—100000 千克之间' },
    longTrips: { min: 0, max: 100, label: '每年长途出行次数', unit: '次', message: '每年长途出行次数应在 0—100 次之间' },
    longRoundTripKm: { min: 0, max: 50000, label: '每次往返距离', unit: '公里', message: '每次长途往返距离应在 0—50000 公里之间' }
  };
  var LIMIT_ORDER = ['meat', 'animal', 'plant', 'distanceKm', 'schoolDays', 'occupants', 'monthlyKWh', 'householdSize', 'goods', 'monthlyGasM3', 'annualLpgKg', 'annualCoalKg', 'longTrips', 'longRoundTripKm'];
  function outOfLimit(key, x) { var l = LIMITS[key]; return x < l.min || x > l.max || (l.integer && Math.floor(x) !== x); }

  function normalize(input) {
    input = input || {};
    var out = {
      area: ['national', 'urban', 'rural'].indexOf(input.area) >= 0 ? input.area : DEFAULTS.area,
      meat: numberOr(input.meat, DEFAULTS.meat), animal: numberOr(input.animal, DEFAULTS.animal), plant: numberOr(input.plant, DEFAULTS.plant),
      commute: COMMUTE_OPTIONS.some(function (o) { return o[0] === input.commute; }) ? input.commute : DEFAULTS.commute,
      distanceKm: numberOr(input.distanceKm, DEFAULTS.distanceKm), schoolDays: numberOr(input.schoolDays, DEFAULTS.schoolDays), occupants: numberOr(input.occupants, DEFAULTS.occupants),
      monthlyKWh: numberOr(input.monthlyKWh, DEFAULTS.monthlyKWh), householdSize: numberOr(input.householdSize, DEFAULTS.householdSize), goods: numberOr(input.goods, DEFAULTS.goods),
      monthlyGasM3: numberOr(input.monthlyGasM3, DEFAULTS.monthlyGasM3), annualLpgKg: numberOr(input.annualLpgKg, DEFAULTS.annualLpgKg), annualCoalKg: numberOr(input.annualCoalKg, DEFAULTS.annualCoalKg),
      longMode: LONG_OPTIONS.some(function (o) { return o[0] === input.longMode; }) ? input.longMode : DEFAULTS.longMode,
      longTrips: numberOr(input.longTrips, DEFAULTS.longTrips), longRoundTripKm: numberOr(input.longRoundTripKm, DEFAULTS.longRoundTripKm)
    };
    LIMIT_ORDER.forEach(function (key) { if (outOfLimit(key, out[key])) { throw new Error(LIMITS[key].message); } });
    return out;
  }

  function toPersonalInput(input) {
    var s = normalize(input);
    var annualRoundTripKm = s.distanceKm * 2 * s.schoolDays;
    var transport = { car_km: null, car_type: 'gasoline', car_l_per100km: 7.5, ev_kWh: null, bus_pkm: null, rail_pkm: null, hsr_pkm: null, air_pkm: null };
    if (s.commute === 'bus') { transport.bus_pkm = annualRoundTripKm; }
    if (s.commute === 'rail') { transport.rail_pkm = annualRoundTripKm; }
    if (s.commute === 'gasoline' || s.commute === 'ev') { transport.car_type = s.commute; transport.car_km = annualRoundTripKm / s.occupants; }
    var longPkm = s.longTrips * s.longRoundTripKm;
    if (longPkm > 0) {
      if (s.longMode === 'air') { transport.air_pkm = longPkm; }
      if (s.longMode === 'hsr') { transport.hsr_pkm = longPkm; }
      if (s.longMode === 'bus') { transport.bus_pkm = (transport.bus_pkm || 0) + longPkm; }
    }
    return {
      area: s.area, householdSize: s.householdSize,
      food: { mode: 'quick', answers: { meat: s.meat, animal: s.animal, plant: s.plant }, amounts: {} },
      quick: { electricity: 1, goods: s.goods },
      housing: { electricity_kWh: s.monthlyKWh * 12, naturalGas_m3: s.monthlyGasM3 * 12, lpg_kg: s.annualLpgKg, coal_kg: s.annualCoalKg },
      transport: transport, scalableShare: 0.5, goodsLevel: s.goods
    };
  }

  function sourceEntries(input) {
    var s = normalize(input);
    var food = {
      national: { table: '《中国统计年鉴2025》表 6-4', group: '全国居民', url: P.SRC.nbsFoodNational2024.url },
      urban: { table: '《中国统计年鉴2025》表 6-9', group: '城镇居民', url: P.SRC.nbsFoodUrban2024.url },
      rural: { table: '《中国统计年鉴2025》表 6-14', group: '农村居民', url: P.SRC.nbsFoodRural2024.url }
    }[s.area];
    return [
      { id: 'food', kind: '官方统计', publisher: '国家统计局', title: food.group + '人均主要食品消费量（食物分组的换算基线）', table: food.table, dataYear: 2024, url: food.url, accessedAt: ACCESS_DATE, scope: food.group + '购买或自产自食量；分组倍数会同时作用到组内食品，不是精确的个体膳食调查。不含在外饮食，也不是高中生专属均值。' },
      { id: 'household-energy', kind: '官方统计', publisher: '国家统计局', title: '人均生活能源：电力 997 kWh、天然气 43.4 m³、液化石油气 17.3 kg、煤炭 31 kg', table: '《中国统计年鉴2025》表 9-13', dataYear: 2023, url: P.SRC.nbsElectricity2023.url, accessedAt: ACCESS_DATE, scope: '全国居民人均生活消费量，分母为平均人口数。电力若含取暖，不要再用其他燃料重复填写同一用途；集中供暖没有直接用量时不计入。' },
      { id: 'grid', kind: '官方公告', publisher: '生态环境部、国家统计局', title: '全国电力二氧化碳排放因子 0.5306 kgCO₂/kWh', table: '2023 年电力二氧化碳排放因子公告附件', dataYear: 2023, url: P.SRC.meeElec2023.url, accessedAt: ACCESS_DATE, scope: '全国平均电力直接 CO₂ 排放因子，不是电力全生命周期碳足迹因子。' },
      { id: 'transport', kind: '研究参数', publisher: '毛保华团队；田佩宁等', title: '公交、轨道与民航人公里直接 CO₂ 系数', table: '高铁 30.48、民航 95.3、公交 42.47 gCO₂/人公里', dataYear: '2019；公交样本年未查到', url: P.SRC.transportPkm.url, accessedAt: ACCESS_DATE, scope: '仅直接 CO₂；民航不含高空非 CO₂ 效应，公交系数样本年未查到、可信度低；不同方式只作数量级比较。' },
      { id: 'account', kind: '研究账户', publisher: 'York University & University of Iceland for FoDaFo', title: '国家生态足迹与生物承载力账户 2026 版', table: 'NEFBA 2026 公开工作簿', dataYear: '2023 完整账户；2025 世界承载力估计', url: P.SRC.nefba2026.url, accessedAt: ACCESS_DATE, scope: '用于国家人均消费校准、固定用地与林产品、社会分摊和世界人均承载力。完整估算中的社会分摊是模型量。' },
      { id: 'yield', kind: '研究参数', publisher: 'FAO / Our World in Data；文献补充', title: '世界平均单产与均衡因子', table: '2024 作物单产；缺失畜产和水产单产回退到文献旧值', dataYear: '1993 / 2024', url: P.SRC.faoOwid.url, accessedAt: ACCESS_DATE, scope: '食物按实物量÷世界单产×均衡因子；畜产和水产旧值回退会在研究版明细中标出。' },
      { id: 'assumption', kind: '教学假设', publisher: '本计算器', title: '通勤、假期出行与家庭分摊', table: '课堂模型设置', dataYear: '课堂设定', url: '', accessedAt: ACCESS_DATE, scope: '每天往返按 2 倍单程；小汽车按同乘人数分摊；家庭能源按人数分摊；社会未覆盖项 50% 随清单比例缩放、50% 固定。完整估算只作模型观察，行动效果以直接足迹为准。' }
    ];
  }

  function calculate(input) {
    var s = normalize(input);
    var personalInput = toPersonalInput(s);
    var p = C.personalFootprint(personalInput, { eqfSet: 'nfa-2026-derived', yieldSet: 'fao-2024', oceanMode: 'account', gridFactor: P.ELECTRICITY.national.value });
    var modules = [
      { id: 'food', name: '食物', gha: p.by_module.food.gha },
      { id: 'housing', name: '家庭能源', gha: p.by_module.housing.gha },
      { id: 'transport', name: '出行', gha: p.by_module.transport.gha }
    ];
    var direct = round(modules.reduce(function (sum, m) { return sum + m.gha; }, 0), 4);
    var other = round(p.total_gha - direct, 4);
    modules.forEach(function (m) { m.share = direct > 0 ? m.gha / direct : 0; });
    var annualRoundTripKm = s.distanceKm * 2 * s.schoolDays;
    var longPkm = s.longTrips * s.longRoundTripKm;
    var warnings = p.warnings.slice();
    warnings.push('完整教学估算中的社会分摊会随清单比例发生模型联动；行动效果只按可手算的直接足迹判断。');
    if (longPkm > 0) { warnings.push('全国平均基线没有单列交通，完整教学估算中的交通增减包含模型分摊联动，不代表全部真实因果变化。'); }
    return {
      kind: 'classroom', input: s, personal: p, direct_gha: direct, other_gha: other, total_gha: p.total_gha, planets: p.planets, coverage: p.coverage,
      modules: modules, largest: modules.slice().sort(function (a, b) { return b.gha - a.gha; })[0],
      activity: { annualRoundTripKm: annualRoundTripKm, allocatedCarKm: s.commute === 'gasoline' || s.commute === 'ev' ? annualRoundTripKm / s.occupants : null, annualHouseholdKWh: s.monthlyKWh * 12, personalKWh: s.monthlyKWh * 12 / s.householdSize, annualGasM3: s.monthlyGasM3 * 12, longPkm: longPkm },
      sources: sourceEntries(s), params: p.params, warnings: warnings, missing: p.missing,
      note: '直接足迹只含已填写且可按公式核对的饮食、家庭能源和出行；完整教学估算再加入固定用地、林产品、商品服务、公共消费与校准分摊。'
    };
  }

  function withAction(current, id, label, detail, mutate) {
    var altInput = clone(current.input); mutate(altInput);
    var res = calculate(altInput);
    var directSaved = current.direct_gha - res.direct_gha;
    var totalSaved = current.total_gha - res.total_gha;
    if (directSaved <= 0.000001 && totalSaved <= 0.000001) { return null; }
    return { id: id, label: label, detail: detail, input: altInput, result: res, directSaved: round(directSaved, 4), totalSaved: round(totalSaved, 4), modelLinkedSaved: round(totalSaved - directSaved, 4), modelOnly: directSaved <= 0.000001 };
  }

  function actionList(input) {
    var current = calculate(input);
    var s = current.input;
    var list = [];
    function add(id, label, detail, mutate) { var action = withAction(current, id, label, detail, mutate); if (action) { list.push(action); } }
    if (s.commute === 'gasoline' || s.commute === 'ev') {
      add('commute', '上学改乘公交', '同样的单程距离、天数和同乘人数，只把主要通勤方式改成公交。', function (x) { x.commute = 'bus'; });
    } else if ((s.commute === 'bus' || s.commute === 'rail') && s.distanceKm <= 3) {
      add('commute', '在安全且距离合适时改步行或骑行', '单程不超过 3 公里时给出该选项，不把步行当作所有距离的替代。', function (x) { x.commute = 'walk'; });
    }
    if (s.meat > 0.4) { add('meat', '畜肉降到每周 1—2 次', '只改畜肉档位，禽鱼蛋奶和主食蔬果保持不变。', function (x) { x.meat = 0.4; }); }
    var elecRef = percapMonthly('base.residential_electricity_percapita', s.householdSize);
    if (s.monthlyKWh > elecRef * 1.01) { add('electricity', '家庭月用电降到全国人均参考水平', '目标约 ' + elecRef.toFixed(1) + ' kWh/月；这是全国居民参考，不是达标标准。', function (x) { x.monthlyKWh = elecRef; }); }
    var gasRef = percapMonthly('base.residential_naturalgas_percapita', s.householdSize);
    if (s.monthlyGasM3 > gasRef * 1.01) { add('gas', '家庭月用气降到全国人均参考水平', '目标约 ' + gasRef.toFixed(1) + ' m³/月；只比较管道天然气，参考值不是要求。', function (x) { x.monthlyGasM3 = gasRef; }); }
    if (s.goods > 0.5) {
      var lower = GOODS_OPTIONS.slice().reverse().filter(function (o) { return o[0] < s.goods; })[0];
      if (lower) { add('goods', '购物与服务降到“' + lower[1] + '”', '只改模型中的消费档位，不改变直接清单；用来观察分摊假设的影响。', function (x) { x.goods = lower[0]; }); }
    }
    if (s.longMode === 'air' && s.longTrips > 0 && s.longRoundTripKm > 0) { add('long-travel', '长途出行在适合铁路时改乘高铁', '保持次数和往返距离不变，只替换交通方式；不适合铁路的行程不应强行替换。', function (x) { x.longMode = 'hsr'; }); }
    return list;
  }

  function applyActionIds(input, ids) {
    var state = normalize(input);
    (ids || []).forEach(function (id) {
      var action = actionList(state).filter(function (a) { return a.id === id; })[0];
      if (action) { state = action.input; }
    });
    return normalize(state);
  }

  function scenarios(input) {
    var current = calculate(input);
    var actions = actionList(current.input);
    var combinedInput = applyActionIds(current.input, actions.map(function (a) { return a.id; }));
    var combinedResult = calculate(combinedInput);
    return { current: current, actions: actions, combined: { id: 'combined', label: '全部行动与情景一起尝试', detail: '仅用于观察组合效果，不代表推荐把所有选项都做到；各项直接变化可相加，完整估算不一定可相加。', input: combinedInput, result: combinedResult, directSaved: round(current.direct_gha - combinedResult.direct_gha, 4), totalSaved: round(current.total_gha - combinedResult.total_gha, 4), modelLinkedSaved: round((current.total_gha - combinedResult.total_gha) - (current.direct_gha - combinedResult.direct_gha), 4) } };
  }

  function challenge(input) { var list = actionList(input); return list.length ? list[0] : null; }

  // ---------- 界面共用的纯数据（无 DOM，可在 Node 中测试） ----------
  var OPTIONS = { area: [['national', '全国居民参考'], ['urban', '城镇居民参考'], ['rural', '农村居民参考']], meat: MEAT_OPTIONS, animal: ANIMAL_OPTIONS, plant: PLANT_OPTIONS, commute: COMMUTE_OPTIONS, longMode: LONG_OPTIONS, goods: GOODS_OPTIONS };
  var STEPS = [
    { id: 'food', title: '食堂怎么吃？', lead: '先选畜肉频率；其余食物默认按全国参考，可展开细调。', fields: ['meat', 'animal', 'plant', 'area'], optional: false },
    { id: 'commute', title: '上学怎么去？', lead: '按一年上学通勤估算，不代表全年全部出行。', fields: ['commute', 'distanceKm', 'schoolDays', 'occupants'], optional: false },
    { id: 'energy', title: '家里用多少能源？', lead: '从电费单或用电 App 找月电量；燃气和取暖可展开填写。', fields: ['monthlyKWh', 'householdSize', 'monthlyGasM3', 'annualLpgKg', 'annualCoalKg'], optional: false },
    { id: 'travel', title: '寒暑假会出远门吗？', lead: '没有长途出行就填 0 次，或直接跳过。', fields: ['longTrips', 'longMode', 'longRoundTripKm'], optional: true },
    { id: 'goods', title: '购物与服务是什么水平？', lead: '只影响完整模型中的分摊假设，不进入直接足迹。', fields: ['goods'], optional: false }
  ];

  function validateField(key, raw) {
    var limit = LIMITS[key];
    if (!limit) { return { ok: true, value: raw, message: '' }; }
    if (raw === '' || raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')) { return { ok: false, value: null, message: '请填写' + limit.label }; }
    var x = Number(raw);
    if (!isFinite(x)) { return { ok: false, value: null, message: limit.label + '需要填写数字' }; }
    if (outOfLimit(key, x)) { return { ok: false, value: x, message: limit.message }; }
    return { ok: true, value: x, message: '' };
  }

  function optionLabel(key, value) {
    var hit = (OPTIONS[key] || []).filter(function (o) { return String(o[0]) === String(value); })[0];
    return hit ? hit[1] : (isNum(value) ? '×' + value : String(value));
  }
  function shortNum(x) { return isNum(x) ? String(round(x, 1)) : '—'; }

  function answerSummary(input) {
    var s = normalize(input);
    var car = s.commute === 'gasoline' || s.commute === 'ev';
    return [
      { step: 'food', title: '饮食', text: '畜肉 ' + optionLabel('meat', s.meat) + (s.animal !== 1 || s.plant !== 1 ? '；禽鱼蛋奶 ' + optionLabel('animal', s.animal) + '；主食蔬果 ' + optionLabel('plant', s.plant) : '') },
      { step: 'commute', title: '上学', text: optionLabel('commute', s.commute) + ' · 单程 ' + shortNum(s.distanceKm) + ' 公里 · ' + shortNum(s.schoolDays) + ' 天' + (car ? ' · ' + s.occupants + ' 人同乘' : '') },
      { step: 'energy', title: '家庭能源', text: '月用电 ' + shortNum(s.monthlyKWh) + ' kWh · ' + s.householdSize + ' 人同住' + (s.monthlyGasM3 > 0 ? ' · 天然气 ' + shortNum(s.monthlyGasM3) + ' m³/月' : '') },
      { step: 'travel', title: '假期出行', text: s.longTrips > 0 && s.longRoundTripKm > 0 ? optionLabel('longMode', s.longMode) + ' · ' + shortNum(s.longTrips) + ' 次 × ' + shortNum(s.longRoundTripKm) + ' 公里' : '无长途出行' },
      { step: 'goods', title: '购物与服务', text: optionLabel('goods', s.goods) }
    ];
  }

  return { DEFAULTS: clone(DEFAULTS), LIMITS: clone(LIMITS), OPTIONS: clone(OPTIONS), STEPS: clone(STEPS), normalize: normalize, validateField: validateField, optionLabel: optionLabel, answerSummary: answerSummary, toPersonalInput: toPersonalInput, calculate: calculate, actionList: actionList, applyActionIds: applyActionIds, scenarios: scenarios, challenge: challenge, sourceEntries: sourceEntries };
}));
