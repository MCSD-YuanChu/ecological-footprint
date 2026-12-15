/*
 * 生态足迹计算器 · 计算核心（纯函数，无 DOM 依赖；浏览器与 node 通用）
 * 约定：面积单位 hm2，足迹与承载力单位 gha，能源实物量按 params.FUELS 的单位。
 * 缺失输入一律返回 null 并写入 missing/coverage，不返回 0。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(require('./params.js')); }
  else { root.EF = root.EF || {}; root.EF.calc = factory(root.EF.params); }
}(typeof self !== 'undefined' ? self : this, function (P) {
  'use strict';

  var LANDS = ['crop', 'forest', 'grazing', 'fishing', 'built', 'carbon'];
  var LAND_NAMES = { crop: '耕地', forest: '林地', grazing: '草地', fishing: '渔场/内陆水域', built: '建设用地', carbon: '碳吸收地' };

  function emptyLands() { return { crop: 0, forest: 0, grazing: 0, fishing: 0, built: 0, carbon: 0 }; }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function requireNum(x, name) { if (!isNum(x)) { throw new Error('参数 ' + name + ' 必须是数字'); } return x; }
  function requirePositive(x, name) { requireNum(x, name); if (x <= 0) { throw new Error('参数 ' + name + ' 必须大于 0'); } return x; }
  function r(x, n) { if (!isNum(x)) { return x; } var f = Math.pow(10, n === undefined ? 4 : n); return Math.round(x * f) / f; }
  function addLands(a, b, k) { var out = emptyLands(); LANDS.forEach(function (l) { out[l] = (a[l] || 0) + (b[l] || 0) * (k === undefined ? 1 : k); }); return out; }
  function sumLands(a) { var s = 0; LANDS.forEach(function (l) { s += a[l] || 0; }); return s; }
  function roundLands(a, n) { var out = emptyLands(); LANDS.forEach(function (l) { out[l] = r(a[l], n); }); return out; }

  function eqfOf(opts, land) {
    var v = P.eqf((opts && opts.eqfSet) || 'nfa-2026-derived', land);
    if (v === null) { return null; }
    return isNum(opts && opts.eqfScale) ? v * opts.eqfScale : v;
  }

  // ---------- 1. 碳换算 ----------
  // K = (12/44) × (1 − f_ocean) × EQF_forest / S，单位 gha·年/tCO2
  function carbonK(opts) {
    opts = opts || {};
    var eqfSet = opts.eqfSet || 'nfa-2026-derived';
    var eqfForest = eqfOf(opts, 'forest');
    if (eqfForest === null) { throw new Error('均衡因子集 ' + eqfSet + ' 缺少林地取值'); }
    var f = opts.oceanMode === 'anthro' ? P.CARBON.oceanAnthro.value : P.CARBON.oceanAccount.value;
    var S = isNum(opts.S) ? opts.S : P.CARBON.S.value;
    function k(s) { return (12 / 44) * (1 - f) * eqfForest / s; }
    return {
      K: k(S), K_low: k(P.CARBON.Shigh.value), K_high: k(P.CARBON.Slow.value),
      f_ocean: f, S: S, eqf_forest: eqfForest, eqfSet: eqfSet, oceanMode: opts.oceanMode === 'anthro' ? 'anthro' : 'account',
      note: 'K = (12/44) × (1 − f_ocean) × EQF_forest / S；区间只传播森林固碳率 S 的不确定性（0.36—1.10 tC/hm2·年），不是完整置信区间，也不是 2026 版官方系数。'
    };
  }

  function carbonFootprint(co2_t, opts) {
    requireNum(co2_t, 'co2_t');
    var k = carbonK(opts);
    return {
      co2_t: co2_t,
      forest_ha: co2_t * (12 / 44) * (1 - k.f_ocean) / k.S,
      gha: co2_t * k.K, gha_low: co2_t * k.K_low, gha_high: co2_t * k.K_high,
      K: k.K, K_low: k.K_low, K_high: k.K_high, f_ocean: k.f_ocean, S: k.S, eqf_forest: k.eqf_forest, note: k.note
    };
  }

  // ---------- 2. 燃料排放 ----------
  // amount 为燃料实物量（t 或 10^3 m3）；返回 CO2 吨数与所用系数
  function fuelCO2(fuelId, amount, overrides) {
    var f = P.fuel(fuelId);
    if (!f) { throw new Error('未知燃料 ' + fuelId); }
    requireNum(amount, fuelId);
    overrides = overrides || {};
    var ncv = isNum(overrides.ncv) ? overrides.ncv : f.ncvEntry.value;
    var cc = isNum(overrides.cc) ? overrides.cc : f.ccEntry.value;
    var ox = isNum(overrides.ox) ? overrides.ox : f.oxEntry.value;
    if (ncv === null || cc === null || ox === null) {
      return { fuelId: fuelId, name: f.name, amount: amount, unit: f.unit, co2_t: null, missing: ncv === null ? 'ncv' : (cc === null ? 'cc' : 'ox'), ncv: ncv, cc: cc, ox: ox };
    }
    var energyTJ = amount * ncv / 1000;
    var carbon_t = energyTJ * cc * ox;
    return { fuelId: fuelId, name: f.name, amount: amount, unit: f.unit, ncv: ncv, cc: cc, ox: ox, energy_TJ: energyTJ, carbon_t: carbon_t, co2_t: carbon_t * 44 / 12, missing: null };
  }

  // ---------- 3. 能源足迹 ----------
  // input: { fuels: {id: amount}, electricity_kWh, gridFactor, boundary: 'primary'|'terminal', ncv: {id: v}, cc: {id: v}, ox: {id: v} }
  function energyFootprint(input, opts) {
    input = input || {};
    opts = opts || {};
    var boundary = input.boundary === 'terminal' ? 'terminal' : 'primary';
    var warnings = [];
    var byFuel = [];
    var missing = [];
    var co2 = 0;
    var fuels = input.fuels || {};
    var hasCoalChain = (fuels.rawcoal > 0 ? 1 : 0) + (fuels.washedcoal > 0 ? 1 : 0) + (fuels.coke > 0 ? 1 : 0);
    if (hasCoalChain >= 2) { warnings.push('原煤、洗精煤、焦炭同时列入：洗精煤来自原煤、焦炭来自炼焦煤，若能源平衡表未扣除转换环节，会重复计算。'); }
    Object.keys(fuels).forEach(function (id) {
      var amt = fuels[id];
      if (!isNum(amt) || amt === 0) { return; }
      var ov = { ncv: input.ncv && input.ncv[id], cc: input.cc && input.cc[id], ox: input.ox && input.ox[id] };
      var res = fuelCO2(id, amt, ov);
      if (res.co2_t === null) { missing.push(id + '（缺 ' + res.missing + '）'); } else { co2 += res.co2_t; }
      byFuel.push(res);
    });
    var electricity = null;
    if (isNum(input.electricity_kWh) && input.electricity_kWh > 0) {
      if (boundary === 'primary') {
        warnings.push('一次能源口径已含发电用燃料，电力不再单独计；本次输入的电量被忽略。');
      } else {
        var gf = isNum(input.gridFactor) ? input.gridFactor : P.ELECTRICITY.national.value;
        var elecCO2 = input.electricity_kWh * gf / 1000;
        co2 += elecCO2;
        electricity = { kWh: input.electricity_kWh, gridFactor: gf, co2_t: elecCO2 };
        if (fuels.rawcoal > 0 || fuels.washedcoal > 0) { warnings.push('终端口径下化石燃料不应含发电供热用煤；若已含，会与外购电重复计算。'); }
      }
    } else if (boundary === 'terminal') {
      warnings.push('终端口径需要用电量；未提供电量时电力排放缺失。');
      missing.push('electricity');
    }
    var cf = carbonFootprint(co2, opts);
    return {
      boundary: boundary, co2_t: co2, gha: cf.gha, gha_low: cf.gha_low, gha_high: cf.gha_high,
      K: cf.K, K_low: cf.K_low, K_high: cf.K_high, f_ocean: cf.f_ocean, S: cf.S,
      byFuel: byFuel, electricity: electricity, warnings: warnings, missing: missing,
      coverage: { fuels_listed: byFuel.length, fuels_missing: missing.length }
    };
  }

  // ---------- 4. 生物资源足迹 ----------
  // items: [{ product: id, amount }]，amount 单位随产品（kg 或 m3）
  function bioFootprint(items, opts) {
    opts = opts || {};
    var eqfSet = opts.eqfSet || 'nfa-2026-derived';
    var yieldSet = opts.yieldSet || 'fao-2024';
    var ha = emptyLands();
    var gha = emptyLands();
    var out = [];
    var warnings = [];
    var missing = [];
    (items || []).forEach(function (it) {
      var prod = P.product(it.product);
      if (!prod) { throw new Error('未知产品 ' + it.product); }
      if (!isNum(it.amount)) { missing.push(it.product); return; }
      var y = isNum(opts.yieldOverrides && opts.yieldOverrides[it.product]) ? { value: opts.yieldOverrides[it.product], fallback: false, entry: null } : P.yieldOf(yieldSet, it.product);
      if (!y || y.value === null) { missing.push(it.product + '（缺世界平均单产）'); return; }
      var eqf = eqfOf(opts, prod.land);
      if (eqf === null) { throw new Error('均衡因子集 ' + eqfSet + ' 缺少 ' + prod.land); }
      var h = it.amount / y.value;
      ha[prod.land] += h;
      gha[prod.land] += h * eqf;
      if (y.fallback) { warnings.push(prod.name + '：2024 年无公开统一单产，沿用 1990 年代旧值 ' + y.value + ' ' + prod.unit + '/hm2。'); }
      out.push({ product: it.product, name: prod.name, amount: it.amount, unit: prod.unit, yield: y.value, yieldFallback: !!y.fallback, land: prod.land, eqf: eqf, ha: h, gha: h * eqf });
    });
    return { ha_by_land: ha, gha_by_land: gha, gha: sumLands(gha), items: out, warnings: warnings, missing: missing, eqfSet: eqfSet, yieldSet: yieldSet };
  }

  // ---------- 5. 生物承载力 ----------
  // areas: { crop, forest, grazing, fishing, built }（hm2）；yfSet 为 'account-gha-per-ha' 时不再乘均衡因子
  function biocapacity(areas, opts) {
    opts = opts || {};
    var eqfSet = opts.eqfSet || 'nfa-2026-derived';
    var yfSet = opts.yfSet || 'china-2026-derived';
    var byLand = emptyLands();
    var factor = {};
    ['crop', 'forest', 'grazing', 'fishing', 'built'].forEach(function (l) {
      var a = areas && isNum(areas[l]) ? areas[l] : 0;
      var yfv = P.yf(yfSet, l);
      if (yfv === null) { throw new Error('产量因子集 ' + yfSet + ' 缺少 ' + l); }
      var f = yfSet === 'account-gha-per-ha' ? yfv : yfv * eqfOf(opts, l === 'built' ? 'crop' : l);
      factor[l] = f;
      byLand[l] = a * f;
    });
    byLand.carbon = 0;
    var total = sumLands(byLand);
    var pop = isNum(opts.population) && opts.population > 0 ? opts.population : null;
    var deducted = total * 0.88;
    return {
      gha_by_land: byLand, gha_total: total, factor_by_land: factor, eqfSet: eqfSet, yfSet: yfSet,
      population: pop,
      gha_per_capita: pop ? total / pop : null,
      gha_per_capita_deducted: pop ? deducted / pop : null,
      deduct12: true,
      note: '12% 生物多样性扣除是国内文献惯例，国家账户没有规定固定比例；扣与不扣两个结果都报。'
    };
  }

  // ---------- 6. 邱寿丰式本地产量因子 ----------
  // products: [{ p_t, y_world, y_local }] → YF = Σ(p/y_world) ÷ Σ(p/y_local)
  function localYieldFactor(products) {
    var need = 0;
    var have = 0;
    var used = [];
    (products || []).forEach(function (p) {
      if (!isNum(p.p_t) || !isNum(p.y_world) || !isNum(p.y_local) || p.y_world <= 0 || p.y_local <= 0) { return; }
      need += p.p_t / p.y_world;
      have += p.p_t / p.y_local;
      used.push(p);
    });
    if (have === 0) { return { yf: null, products: used, note: '缺少可用的本地单产或世界单产。' }; }
    return { yf: need / have, products: used, need_world_ha: need, local_ha: have, note: 'YF = Σ(Pi/Y世界i) ÷ Σ(Pi/Y本地i)（邱寿丰、朱远 2012 的做法）。' };
  }

  // ---------- 7. 区域足迹 ----------
  // input: { name, year, population, bio, bioImports, bioExports, energy, builtUp_ha, areas, deduct12 }
  function regionalFootprint(input, opts) {
    input = input || {};
    opts = opts || {};
    var pop = requirePositive(input.population, 'population');
    var eqfSet = opts.eqfSet || 'nfa-2026-derived';
    var yfSet = opts.yfSet || 'china-2026-derived';
    var yieldSet = opts.yieldSet || 'fao-2024';
    var warnings = [];
    var missing = [];
    var bio = bioFootprint(input.bio || [], { eqfSet: eqfSet, yieldSet: yieldSet, yieldOverrides: opts.yieldOverrides });
    var energy = energyFootprint(input.energy || {}, opts);
    var builtFactor = yfSet === 'account-gha-per-ha' ? P.yf(yfSet, 'built') : P.yf(yfSet, 'built') * eqfOf(opts, 'crop');
    var builtHa = isNum(input.builtUp_ha) ? input.builtUp_ha : null;
    var prod = emptyLands();
    LANDS.forEach(function (l) { prod[l] = bio.gha_by_land[l] || 0; });
    prod.carbon += energy.gha;
    if (builtHa !== null) { prod.built += builtHa * builtFactor; } else { missing.push('builtUp_ha'); }
    var consumption = null;
    if ((input.bioImports && input.bioImports.length) || (input.bioExports && input.bioExports.length)) {
      var imp = bioFootprint(input.bioImports || [], { eqfSet: eqfSet, yieldSet: yieldSet });
      var exp = bioFootprint(input.bioExports || [], { eqfSet: eqfSet, yieldSet: yieldSet });
      consumption = addLands(prod, imp.gha_by_land, 1);
      consumption = addLands(consumption, exp.gha_by_land, -1);
      warnings.push('消费口径只调整了生物资源项；能源与隐含碳的调入调出未调整，不能称为完整消费足迹。');
    }
    var bc = biocapacity(input.areas || {}, { eqfSet: eqfSet, yfSet: yfSet, population: pop });
    var efTotal = sumLands(prod);
    var efcTotal = consumption ? sumLands(consumption) : null;
    var carbonShare = efTotal > 0 ? prod.carbon / efTotal : null;
    warnings = warnings.concat(bio.warnings, energy.warnings);
    missing = missing.concat(bio.missing, energy.missing);
    return {
      name: input.name || '', year: input.year || null, population: pop, boundary: consumption ? 'production+consumption' : 'production',
      ef_production: { gha_by_land: roundLands(prod), gha: r(efTotal), per_capita: r(efTotal / pop) },
      ef_consumption: consumption ? { gha_by_land: roundLands(consumption), gha: r(efcTotal), per_capita: r(efcTotal / pop) } : null,
      bc: { gha_by_land: roundLands(bc.gha_by_land), gha: r(bc.gha_total), per_capita: r(bc.gha_per_capita), per_capita_deducted: r(bc.gha_per_capita_deducted), factor_by_land: bc.factor_by_land },
      deficit_per_capita: r(efTotal / pop - bc.gha_per_capita),
      deficit_per_capita_deducted: r(efTotal / pop - bc.gha_per_capita_deducted),
      carbon_share: carbonShare === null ? null : r(carbonShare),
      carbon: { co2_t: r(energy.co2_t), K: r(energy.K), K_low: r(energy.K_low), K_high: r(energy.K_high), gha: r(energy.gha), gha_low: r(energy.gha_low), gha_high: r(energy.gha_high) },
      bio_items: bio.items, energy_detail: energy,
      coverage: { bio_items: bio.items.length, fuels: energy.byFuel.length, missing: missing },
      warnings: warnings, eqfSet: eqfSet, yfSet: yfSet, yieldSet: yieldSet,
      params: P.snapshot(['eqf.' + eqfSet + '.crop', 'eqf.' + eqfSet + '.forest', 'eqf.' + eqfSet + '.grazing', 'eqf.' + eqfSet + '.fishing', 'eqf.' + eqfSet + '.built', 'yf.' + yfSet + '.crop', 'yf.' + yfSet + '.forest', 'yf.' + yfSet + '.grazing', 'yf.' + yfSet + '.fishing', 'carbon.S', 'carbon.S.low', 'carbon.S.high', 'carbon.ocean.account', 'carbon.ocean.anthro'])
    };
  }

  // ---------- 8. 个人足迹 ----------
  // 快速问卷量表：每题给出相对全国平均的倍数
  var QUICK = {
    meat: { label: '畜肉（猪牛羊）食用频率', options: [['不吃', 0], ['每周 1—2 次', 0.4], ['每周 3—4 次', 0.8], ['每周 5—6 次（接近全国平均）', 1.0], ['每天 2 次以上', 1.8]] },
    animal: { label: '禽、鱼、蛋、奶食用频率', options: [['基本不吃', 0], ['每周 1—2 次', 0.4], ['每周 3—4 次', 0.8], ['每周 5—6 次（接近全国平均）', 1.0], ['每天 2 次以上', 1.8]] },
    plant: { label: '主食、蔬果、油糖摄入量', options: [['明显偏少', 0.6], ['偏少', 0.8], ['接近全国平均', 1.0], ['偏多', 1.2], ['明显偏多', 1.5]] },
    electricity: { label: '家庭用电（相对全国平均）', options: [['远低于平均', 0.5], ['低于平均', 0.75], ['接近平均', 1.0], ['高于平均', 1.5], ['远高于平均', 2.5]] },
    goods: { label: '商品与私人服务消费水平', options: [['远低于平均', 0.5], ['低于平均', 0.8], ['接近平均', 1.0], ['高于平均', 1.5], ['远高于平均', 2.5]] }
  };
  var QUICK_GROUPS = { meat: ['meat'], animal: ['poultry', 'fish', 'eggs', 'milk'], plant: ['grain', 'oil', 'vegetables', 'fruit', 'sugar'] };

  function quickMultipliers(answers) {
    var m = {};
    Object.keys(QUICK_GROUPS).forEach(function (q) {
      var v = answers && isNum(answers[q]) ? answers[q] : 1;
      QUICK_GROUPS[q].forEach(function (p) { m[p] = v; });
    });
    return m;
  }

  function foodAmounts(input, area) {
    var out = {};
    var mode = input.food && input.food.mode === 'detailed' ? 'detailed' : 'quick';
    var mult = quickMultipliers(input.food && input.food.answers);
    P.PRODUCTS.forEach(function (p) {
      if (!p.baseline) { return; }
      var base = p.baseline[area] !== undefined ? p.baseline[area] : p.baseline.national;
      if (mode === 'detailed' && input.food && isNum(input.food.amounts && input.food.amounts[p.id])) {
        out[p.id] = { amount: input.food.amounts[p.id], source: 'detailed', baseline: base };
      } else {
        out[p.id] = { amount: base * (isNum(mult[p.id]) ? mult[p.id] : 1), source: 'quick', baseline: base, multiplier: isNum(mult[p.id]) ? mult[p.id] : 1 };
      }
    });
    return out;
  }

  function personalFootprint(input, opts) {
    input = input || {};
    opts = opts || {};
    var eqfSet = opts.eqfSet || 'nfa-2026-derived';
    var yieldSet = opts.yieldSet || 'fao-2024';
    var area = input.area === 'urban' || input.area === 'rural' ? input.area : 'national';
    var hh = isNum(input.householdSize) && input.householdSize > 0 ? input.householdSize : P.value('base.household_size');
    var warnings = [];
    var missing = [];
    var gf = isNum(opts.gridFactor) ? opts.gridFactor : P.ELECTRICITY.national.value;

    // 食物
    var food = foodAmounts(input, area);
    var foodItems = Object.keys(food).map(function (id) { return { product: id, amount: food[id].amount }; });
    var foodFp = bioFootprint(foodItems, { eqfSet: eqfSet, yieldSet: yieldSet });
    var foodCO2 = 0;
    var foodCO2missing = [];
    Object.keys(food).forEach(function (id) {
      var e = P.get('co2e.food.' + id);
      if (e && isNum(e.value)) { foodCO2 += food[id].amount * e.value / 1000; } else { foodCO2missing.push(id); }
    });

    // 居住能源（家庭总量按同住人数分摊）
    var h = input.housing || {};
    var elecKWh = isNum(h.electricity_kWh) ? h.electricity_kWh : null;
    if (elecKWh === null && isNum(input.quick && input.quick.electricity)) {
      elecKWh = P.value('base.residential_electricity_percapita') * hh * input.quick.electricity;
    }
    var housingFuels = {};
    if (isNum(h.naturalGas_m3) && h.naturalGas_m3 > 0) { housingFuels.naturalgas = h.naturalGas_m3 / 1000; }
    if (isNum(h.lpg_kg) && h.lpg_kg > 0) { housingFuels.lpg = h.lpg_kg / 1000; }
    if (isNum(h.coal_kg) && h.coal_kg > 0) { housingFuels.rawcoal = h.coal_kg / 1000; }
    var housingEnergy = energyFootprint({ fuels: housingFuels, electricity_kWh: elecKWh === null ? null : elecKWh, gridFactor: gf, boundary: 'terminal' }, opts);
    var housingPerCapita = housingEnergy.gha / hh;
    var housingCO2 = housingEnergy.co2_t / hh;

    // 交通
    var t = input.transport || {};
    var transportCO2 = 0;
    var transportItems = [];
    if (isNum(t.car_km) && t.car_km > 0) {
      if (t.car_type === 'ev') {
        var evKWh = isNum(t.ev_kWh) ? t.ev_kWh : t.car_km * 0.16;
        var evCO2 = evKWh * gf / 1000;
        transportCO2 += evCO2;
        transportItems.push({ mode: '纯电小汽车', activity: t.car_km + ' km', co2_t: evCO2, factor: '按 ' + r(evKWh / t.car_km, 3) + ' kWh/km × ' + gf + ' kgCO2/kWh' });
      } else {
        var lPer100 = isNum(t.car_l_per100km) ? t.car_l_per100km : 7.5;
        var litres = t.car_km * lPer100 / 100;
        var fuelId = t.car_type === 'diesel' ? 'diesel' : 'gasoline';
        var density = fuelId === 'diesel' ? 0.845 : 0.775;
        var tonnes = litres * density / 1000;
        var fc = fuelCO2(fuelId, tonnes);
        transportCO2 += fc.co2_t === null ? 0 : fc.co2_t;
        transportItems.push({ mode: fuelId === 'diesel' ? '柴油小汽车' : '汽油小汽车', activity: t.car_km + ' km', co2_t: fc.co2_t, factor: lPer100 + ' L/100km × 密度 ' + density + ' kg/L' });
      }
    }
    [['bus_pkm', '公交', P.CO2E.busDiesel.value], ['rail_pkm', '轨道交通（按高铁系数）', P.CO2E.hsr.value], ['hsr_pkm', '高铁', P.CO2E.hsr.value], ['air_pkm', '民航', P.CO2E.air.value]].forEach(function (row) {
      var pkm = t[row[0]];
      if (isNum(pkm) && pkm > 0) {
        var c = pkm * row[2] / 1e6;
        transportCO2 += c;
        transportItems.push({ mode: row[1], activity: pkm + ' 人公里', co2_t: c, factor: row[2] + ' gCO2/人公里' });
      }
    });
    var transportFp = carbonFootprint(transportCO2, opts);

    // 建设用地与林产品：按国家人均基线固定（人均住房面积基线未核到，不随面积缩放）
    var china = P.ACCOUNTS.china['2023'];
    var builtFixed = china.efc_components_percapita.built;
    var forestFixed = china.efc_components_percapita.forest;
    if (P.value('base.housing_floor_area') === null) { warnings.push('人均住房建筑面积基线未核到官方原表，建设用地按国家人均 ' + r(builtFixed) + ' gha 固定，不随住房面积缩放。'); }

    // 直接部分
    var direct = emptyLands();
    LANDS.forEach(function (l) { direct[l] = (foodFp.gha_by_land[l] || 0); });
    direct.carbon += housingPerCapita + transportFp.gha;
    direct.built += builtFixed;
    direct.forest += forestFixed;
    var variableUser = sumLands(foodFp.gha_by_land) + housingPerCapita + transportFp.gha;

    // 全国平均基线（用于校准分摊）
    var natFood = foodAmounts({ food: { mode: 'quick', answers: {} } }, 'national');
    var natFoodFp = bioFootprint(Object.keys(natFood).map(function (id) { return { product: id, amount: natFood[id].amount }; }), { eqfSet: eqfSet, yieldSet: yieldSet });
    var natElecKWh = P.value('base.residential_electricity_percapita');
    var natHousingFuels = {
      naturalgas: P.value('base.residential_naturalgas_percapita') / 1000,
      lpg: P.value('base.residential_lpg_percapita') / 1000,
      rawcoal: P.value('base.residential_coal_percapita') / 1000
    };
    var natHousing = energyFootprint({ fuels: natHousingFuels, electricity_kWh: natElecKWh, gridFactor: P.ELECTRICITY.national.value, boundary: 'terminal' }, opts).gha;
    var variableNat = sumLands(natFoodFp.gha_by_land) + natHousing;
    var nationalEfc = china.efc_percapita;
    var gap = nationalEfc - (variableNat + builtFixed + forestFixed);
    var scalable = isNum(input.scalableShare) ? input.scalableShare : P.SERVICE.scalableShare.value;
    var goodsLevel = isNum(input.goodsLevel) ? input.goodsLevel : (isNum(input.quick && input.quick.goods) ? input.quick.goods : 1);
    var ratio = variableNat > 0 ? variableUser / variableNat : 1;
    var scaled = gap > 0 ? gap * scalable * ratio * goodsLevel : 0;
    var fixedAlloc = gap > 0 ? gap * (1 - scalable) : 0;
    if (gap < 0) { warnings.push('清单法覆盖的国家人均值高于账户人均消费足迹（' + r(variableNat + builtFixed + forestFixed) + ' > ' + nationalEfc + '），校准分摊为 0；请检查单产或基线。'); }
    var total = variableUser + builtFixed + forestFixed + scaled + fixedAlloc;
    var worldBc = P.value('acct.world.2025.biocap_percapita');
    var planets = total / worldBc;
    var overshoot = planets > 1 ? Math.floor(365 / planets) : null;
    var coverage = total > 0 ? (variableUser + builtFixed + forestFixed) / total : null;

    warnings = warnings.concat(foodFp.warnings, housingEnergy.warnings);
    if (foodCO2missing.length) { missing.push('食物碳系数：' + foodCO2missing.join('、')); }
    if (elecKWh === null) { missing.push('electricity'); }
    if (P.value('base.residential_electricity_percapita') !== null) { warnings.push('生活用电、天然气、液化石油气和煤炭的全国基线来自《中国统计年鉴2025》表 9-13（2023）；全国基线未单列交通，交通及其他未覆盖项仍进入校准分摊。'); }
    return {
      area: area, householdSize: hh, eqfSet: eqfSet, yieldSet: yieldSet,
      direct: { gha_by_land: roundLands(direct), gha: r(variableUser + builtFixed + forestFixed), variable_gha: r(variableUser), fixed_gha: r(builtFixed + forestFixed) },
      by_module: {
        food: { gha: r(sumLands(foodFp.gha_by_land)), gha_by_land: roundLands(foodFp.gha_by_land), items: foodFp.items },
        housing: { gha: r(housingPerCapita), co2_t: r(housingCO2), electricity_kWh: elecKWh, gridFactor: gf, detail: housingEnergy },
        transport: { gha: r(transportFp.gha), co2_t: r(transportCO2), items: transportItems },
        built: { gha: r(builtFixed), note: '国家人均建设用地足迹（2023 年账户），固定值' },
        forest: { gha: r(forestFixed), note: '国家人均林产品足迹（2023 年账户），固定值' }
      },
      co2: { food_tCO2e: r(foodCO2), energy_tCO2: r(housingCO2), transport_tCO2: r(transportCO2), mixed_total: r(foodCO2 + housingCO2 + transportCO2), note: '食物为消费端生命周期 CO2e，能源与交通为直接 CO2；口径不同，分列展示，不折算成 gha。' },
      baseline: { national_direct_gha: r(variableNat + builtFixed + forestFixed), national_per_capita_efc: nationalEfc, variable_national: r(variableNat), gap: r(gap) },
      allocation: { scalable_share: scalable, goods_level: goodsLevel, ratio: r(ratio), scaled_gha: r(scaled), fixed_gha: r(fixedAlloc), note: '社会分摊与未覆盖项：账户人均消费足迹减去清单法覆盖的国家人均值；其中一部分按个人消费比例缩放，其余按国家人均固定。GFN 未公开政府与军队的分摊公式，此处为可调假设。' },
      total_gha: r(total), planets: r(planets), overshoot_day_of_year: overshoot, world_biocapacity_per_capita: worldBc,
      coverage: coverage === null ? null : r(coverage),
      warnings: warnings, missing: missing,
      params: P.snapshot(['eqf.' + eqfSet + '.crop', 'eqf.' + eqfSet + '.forest', 'eqf.' + eqfSet + '.grazing', 'eqf.' + eqfSet + '.fishing', 'carbon.S', 'carbon.ocean.account', 'acct.world.2025.biocap_percapita', 'acct.china.2023.efc_percapita', 'base.residential_electricity_percapita', 'base.residential_naturalgas_percapita', 'base.residential_lpg_percapita', 'base.residential_coal_percapita', 'base.household_size', 'service.scalable_share'])
    };
  }

  // ---------- 9. 区域敏感性 ----------
  function regionalSensitivity(input, opts) {
    var base = regionalFootprint(input, opts);
    function run(label, patchInput, patchOpts) {
      var i = Object.assign({}, input, patchInput || {});
      var o = Object.assign({}, opts, patchOpts || {});
      var res = regionalFootprint(i, o);
      return { label: label, ef_per_capita: res.ef_production.per_capita, bc_per_capita: res.bc.per_capita, bc_deducted: res.bc.per_capita_deducted, deficit: res.deficit_per_capita_deducted, carbon_share: res.carbon_share };
    }
    var rows = [{ label: '基准', ef_per_capita: base.ef_production.per_capita, bc_per_capita: base.bc.per_capita, bc_deducted: base.bc.per_capita_deducted, deficit: base.deficit_per_capita_deducted, carbon_share: base.carbon_share }];
    rows.push(run('均衡因子 −10%', null, { eqfScale: 0.9 }));
    rows.push(run('均衡因子 +10%', null, { eqfScale: 1.1 }));
    rows.push(run('森林固碳率取上界 1.10（碳足迹最小）', null, { S: P.CARBON.Shigh.value }));
    rows.push(run('森林固碳率取下界 0.36（碳足迹最大）', null, { S: P.CARBON.Slow.value }));
    rows.push(run('海洋吸收份额改用人为排放口径', null, { oceanMode: 'anthro' }));
    rows.push(run('世界单产改用 1990 年代旧值', null, { yieldSet: 'legacy-1990s' }));
    rows.push(run('均衡因子改用 1999 年意大利算例', null, { eqfSet: 'legacy-1999', yfSet: 'italy-1999' }));
    rows.push(run('人口 +5%', { population: input.population * 1.05 }, null));
    rows.push(run('人口 −5%', { population: input.population * 0.95 }, null));
    return { base: base, rows: rows };
  }

  // ---------- 10. 1999 年“能源地”方法（复现旧文献用） ----------
  // 面积 = 能源量(GJ) ÷ 系数(GJ/hm2)；化石能源用地取林地均衡因子，水电/电力取建设用地均衡因子。
  var LEGACY_ENERGY = {
    rawcoal: { ncv: 20.934, coef: 55, land: 'carbon', unit: 't' },
    washedcoal: { ncv: 20.934, coef: 55, land: 'carbon', unit: 't' },
    coke: { ncv: 28.47, coef: 55, land: 'carbon', unit: 't' },
    crude: { ncv: 41.868, coef: 71, land: 'carbon', unit: 't' },
    gasoline: { ncv: 43.124, coef: 71, land: 'carbon', unit: 't' },
    kerosene: { ncv: 43.124, coef: 71, land: 'carbon', unit: 't' },
    diesel: { ncv: 42.705, coef: 71, land: 'carbon', unit: 't' },
    fueloil: { ncv: 41.868, coef: 71, land: 'carbon', unit: 't' },
    lpg: { ncv: 50.2, coef: 71, land: 'carbon', unit: 't' },
    otheroil: { ncv: 41.868, coef: 71, land: 'carbon', unit: 't' },
    naturalgas: { ncv: 38.978, coef: 93, land: 'carbon', unit: '10^3 m3' },
    electricity: { ncv: 11.84, coef: 1000, land: 'built', unit: 'kWh', perKWh: true }
  };
  function legacyEnergyFootprint(input, opts) {
    input = input || {};
    opts = opts || {};
    var eqfSet = opts.eqfSet || 'legacy-1999';
    var byLand = emptyLands();
    var items = [];
    var warnings = [];
    Object.keys(LEGACY_ENERGY).forEach(function (id) {
      var spec = LEGACY_ENERGY[id];
      var amount = id === 'electricity' ? input.electricity_kWh : (input.fuels || {})[id];
      if (!isNum(amount) || amount === 0) { return; }
      var ncv = isNum(opts.ncvOverrides && opts.ncvOverrides[id]) ? opts.ncvOverrides[id] : spec.ncv;
      var coef = isNum(opts.coefOverrides && opts.coefOverrides[id]) ? opts.coefOverrides[id] : spec.coef;
      var scale = id === 'electricity' && isNum(opts.electricityScale) ? opts.electricityScale : 1;
      var energyGJ = spec.perKWh ? amount * ncv / 1000 * scale : amount * ncv;
      var ha = energyGJ / coef;
      var eqf = P.eqf(eqfSet, spec.land === 'built' ? 'built' : 'forest');
      byLand[spec.land] += ha * eqf;
      items.push({ id: id, amount: amount, unit: spec.unit, ncv: ncv, coef: coef, energy_GJ: energyGJ, ha: ha, eqf: eqf, land: spec.land, gha: ha * eqf });
    });
    if (opts.electricityScale && opts.electricityScale !== 1) { warnings.push('电力项按原文的人均折算（比按总量计算小 10 倍）复现，原文疑有单位错误。'); }
    return { gha_by_land: byLand, gha: sumLands(byLand), items: items, warnings: warnings, eqfSet: eqfSet };
  }

  return {
    LANDS: LANDS, LAND_NAMES: LAND_NAMES, QUICK: QUICK, QUICK_GROUPS: QUICK_GROUPS, LEGACY_ENERGY: LEGACY_ENERGY, legacyEnergyFootprint: legacyEnergyFootprint,
    emptyLands: emptyLands, round: r, sumLands: sumLands, roundLands: roundLands, eqfOf: eqfOf,
    carbonK: carbonK, carbonFootprint: carbonFootprint, fuelCO2: fuelCO2, energyFootprint: energyFootprint,
    bioFootprint: bioFootprint, biocapacity: biocapacity, localYieldFactor: localYieldFactor,
    regionalFootprint: regionalFootprint, regionalSensitivity: regionalSensitivity,
    quickMultipliers: quickMultipliers, foodAmounts: foodAmounts, personalFootprint: personalFootprint
  };
}));
