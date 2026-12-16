/* 个人清单与校准分摊：课堂和个人研究页共享同一活动量计算。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../params.js'), require('./land.js'), require('./factors.js'), require('./carbon.js'), require('./energy.js'));
  else { root.EF = root.EF || {}; root.EF.core = root.EF.core || {}; root.EF.core.personal = factory(root.EF.params, root.EF.core.land, root.EF.core.factors, root.EF.core.carbon, root.EF.core.energy); }
}(typeof self !== 'undefined' ? self : this, function (P, L, F, Carbon, Energy) {
  'use strict';
  const QUICK_GOODS_BASE = ['clothing', 'daily', 'transport_communication', 'education_culture', 'health', 'other'].reduce((sum, key) => sum + (P.value('spend.2023.' + key) || 0), 0);
  const QUICK = {
    meat: { label: '畜肉（猪牛羊）食用频率', options: [['不吃畜肉（0 倍）', 0], ['每周 1—2 次（0.4 倍，约 15.2 千克/年）', 0.4], ['每周 3—4 次（0.8 倍，约 30.5 千克/年）', 0.8], ['每周 5—6 次（1 倍，2024 年全国居民人均肉类 38.1 千克/年）', 1], ['每天 2 次以上（1.8 倍，约 68.6 千克/年）', 1.8]] },
    animal: { label: '禽、鱼、蛋、奶食用频率', options: [['基本不吃（0 倍）', 0], ['每周 1—2 次（0.4 倍，约 21.7 千克/年）', 0.4], ['每周 3—4 次（0.8 倍，约 43.4 千克/年）', 0.8], ['每周 5—6 次（1 倍，2024 年全国居民人均禽、鱼、蛋、奶合计 54.3 千克/年）', 1], ['每天 2 次以上（1.8 倍，约 97.7 千克/年）', 1.8]] },
    plant: { label: '主食、蔬果、油糖摄入量', options: [['明显偏少（0.6 倍，约 183.2 千克/年）', 0.6], ['偏少（0.8 倍，约 244.3 千克/年）', 0.8], ['接近全国居民平均（1 倍，2024 年全国居民人均主食、蔬果和油糖合计 305.4 千克/年）', 1], ['偏多（1.2 倍，约 366.5 千克/年）', 1.2], ['明显偏多（1.5 倍，约 458.1 千克/年）', 1.5]] },
    electricity: { label: '家庭用电（相对全国居民人均 997 kWh/年）', options: [['远低于平均（0.5 倍，约 499 kWh/人·年）', 0.5], ['低于平均（0.75 倍，约 748 kWh/人·年）', 0.75], ['接近平均（1 倍，约 997 kWh/人·年）', 1], ['高于平均（1.5 倍，约 1496 kWh/人·年）', 1.5], ['远高于平均（2.5 倍，约 2493 kWh/人·年）', 2.5]] },
    goods: { label: '商品与私人服务消费水平（相对全国平均）', options: [[`远低于平均（0.5 倍，约 ${Math.round(QUICK_GOODS_BASE * 0.5)} 元/人·年）`, 0.5], [`低于平均（0.8 倍，约 ${Math.round(QUICK_GOODS_BASE * 0.8)} 元/人·年）`, 0.8], [`接近平均（1 倍，约 ${Math.round(QUICK_GOODS_BASE)} 元/人·年）`, 1], [`高于平均（1.5 倍，约 ${Math.round(QUICK_GOODS_BASE * 1.5)} 元/人·年）`, 1.5], [`远高于平均（2.5 倍，约 ${Math.round(QUICK_GOODS_BASE * 2.5)} 元/人·年）`, 2.5]] }
  };
  const QUICK_GROUPS = { meat: ['meat'], animal: ['poultry', 'fish', 'eggs', 'milk'], plant: ['grain', 'oil', 'vegetables', 'fruit', 'sugar'] };
  const FOOD_PRODUCTS = P.PRODUCTS.filter((p) => p.baseline), FOOD_CO2E_MISSING = FOOD_PRODUCTS.filter((p) => p.co2e === null).map((p) => p.id);
  const PROD_GROUP = Object.fromEntries(Object.entries(QUICK_GROUPS).flatMap(([group, products]) => products.map((product) => [product, group])));
  const CHINA23 = P.ACCOUNTS.china['2023'], BUILT_FIXED = CHINA23.efc_components_percapita.built, FOREST_FIXED = CHINA23.efc_components_percapita.forest, NAT_EFC = CHINA23.efc_percapita;
  const WORLD_BC = P.value('acct.world.2025.biocap_percapita'), NAT_ELEC = P.value('base.residential_electricity_percapita');
  const NAT_FUELS = { naturalgas: P.value('base.residential_naturalgas_percapita') / 1000, lpg: P.value('base.residential_lpg_percapita') / 1000, rawcoal: P.value('base.residential_coal_percapita') / 1000 };
  const [GAS_CO2, LPG_CO2, COAL_CO2, GASOLINE_CO2, DIESEL_CO2] = ['naturalgas', 'lpg', 'rawcoal', 'gasoline', 'diesel'].map((id) => Energy.fuelCO2(id, 1).co2_t);
  const natBaseCache = Object.create(null), foodPlanCache = Object.create(null);
  function quickMultipliers(answers) { const multipliers = {}; for (const group in QUICK_GROUPS) { const value = answers && L.isNum(answers[group]) ? answers[group] : 1; for (const product of QUICK_GROUPS[group]) multipliers[product] = value; } return multipliers; }
  function foodAmounts(input, area) {
    const output = {}, food = input && input.food, detailed = food && food.mode === 'detailed', multipliers = quickMultipliers(food && food.answers);
    for (const product of FOOD_PRODUCTS) {
      const baseline = product.baseline[area] !== undefined ? product.baseline[area] : product.baseline.national;
      if (detailed && L.isNum(food.amounts && food.amounts[product.id])) output[product.id] = { amount: food.amounts[product.id], source: 'detailed', baseline };
      else { const multiplier = L.isNum(multipliers[product.id]) ? multipliers[product.id] : 1; output[product.id] = { amount: baseline * multiplier, source: 'quick', baseline, multiplier }; }
    }
    return output;
  }
  function getFoodPlan(eqfSet, yieldSet, scale) {
    const key = `${eqfSet}|${yieldSet}|${scale}`; if (foodPlanCache[key]) return foodPlanCache[key];
    const rows = [], warnings = [];
    for (const product of FOOD_PRODUCTS) {
      const yieldInfo = P.yieldOf(yieldSet, product.id), eqf = P.eqf(eqfSet, product.land) * scale;
      if (yieldInfo.fallback) warnings.push(`${product.name}：2024 年无公开统一单产，沿用 1990 年代旧值 ${yieldInfo.value} ${product.unit}/hm2。`);
      if (yieldInfo.entry && yieldInfo.entry.id === 'yield.fao-2024.sugar') warnings.push(yieldInfo.entry.note);
      rows.push({ id: product.id, name: product.name, unit: product.unit, land: product.land, group: PROD_GROUP[product.id], baseline: product.baseline, yield: yieldInfo.value, yieldFallback: !!yieldInfo.fallback, eqf, invY: 1 / yieldInfo.value, ghaPerUnit: eqf / yieldInfo.value, co2ePerUnit: product.co2e === null ? 0 : product.co2e / 1000 });
    }
    return (foodPlanCache[key] = Object.freeze({ rows, warnings }));
  }
  function getNatBaseline(eqfSet, yieldSet, opts) {
    const k = Carbon.carbonK(opts), key = `${eqfSet}|${yieldSet}|${k.oceanMode}|${k.S}|${k.eqf_forest}`; if (natBaseCache[key]) return natBaseCache[key];
    const plan = getFoodPlan(eqfSet, yieldSet, F.scaleOf(opts)); let nationalFood = 0;
    for (const row of plan.rows) nationalFood += row.baseline.national * row.ghaPerUnit;
    const nationalHousing = Energy.energyFootprint({ fuels: NAT_FUELS, electricity_kWh: NAT_ELEC, gridFactor: P.ELECTRICITY.national.value, boundary: 'terminal' }, opts).gha;
    return (natBaseCache[key] = Object.freeze({ variableNat: nationalFood + nationalHousing, gap: NAT_EFC - (nationalFood + nationalHousing + BUILT_FIXED + FOREST_FIXED) }));
  }
  const PASSENGER_MODES = [
    ['bus_pkm', '公交', P.CO2E.busDiesel], ['rail_pkm', '轨道交通（按高铁系数）', P.CO2E.hsr],
    ['hsr_pkm', '高铁', P.CO2E.hsr], ['air_pkm', '民航', P.CO2E.air]
  ];
  const carDensity = (type) => type === 'diesel' ? 0.845 : 0.775;
  function calibrate(variableUser, national, scalableShare, goodsLevel) {
    const ratio = national.variableNat > 0 ? variableUser / national.variableNat : 1;
    const scaled = national.gap > 0 ? national.gap * scalableShare * ratio * goodsLevel : 0;
    const fixedAllocation = national.gap > 0 ? national.gap * (1 - scalableShare) : 0;
    const components = CHINA23.efc_components_percapita, sum = L.sumLands(components);
    const byLand = Object.fromEntries(L.LANDS.map(land => [land, sum > 0 ? (scaled + fixedAllocation) * components[land] / sum : 0]));
    return { ratio, scaled, fixedAllocation, byLand };
  }
  function personalInventory(input = {}, opts = {}) {
    input = input || {}; opts = opts || {}; const eqfSet = opts.eqfSet || 'nfa-2026-derived', yieldSet = opts.yieldSet || 'fao-2024', scale = F.scaleOf(opts);
    const area = input.area === 'urban' || input.area === 'rural' ? input.area : 'national';
    const householdSize = L.isNum(input.householdSize) && input.householdSize > 0 ? input.householdSize : P.value('base.household_size');
    const gridFactor = L.isNum(opts.gridFactor) ? L.reqNN(opts.gridFactor, 'gridFactor') : P.ELECTRICITY.national.value;
    const scalableShare = L.isNum(input.scalableShare) ? input.scalableShare : P.SERVICE.scalableShare.value;
    if (scalableShare < 0 || scalableShare > 1) throw new Error('参数 scalableShare 必须在 0—1 之间');
    const goodsLevel = L.reqNN(L.isNum(input.goodsLevel) ? input.goodsLevel : (L.isNum(input.quick && input.quick.goods) ? input.quick.goods : 1), 'goodsLevel');
    const food = input.food, detailed = food && food.mode === 'detailed', answers = food && food.answers, amounts = food && food.amounts;
    const plan = L.clone(getFoodPlan(eqfSet, yieldSet, scale)), foodGhaLand = L.emptyLands(), foodItems = new Array(plan.rows.length);
    let foodCO2 = 0, foodGha = 0;
    for (let i = 0; i < plan.rows.length; i++) {
      const row = plan.rows[i], baseline = row.baseline[area];
      const amount = detailed && amounts && L.isNum(amounts[row.id]) ? L.reqNN(amounts[row.id], row.id) : baseline * (answers && L.isNum(answers[row.group]) ? L.reqNN(answers[row.group], row.group) : 1);
      const hectares = amount * row.invY, globalHectares = amount * row.ghaPerUnit;
      foodGhaLand[row.land] += globalHectares; foodGha += globalHectares; foodCO2 += amount * row.co2ePerUnit;
      foodItems[i] = { product: row.id, name: row.name, amount, unit: row.unit, yield: row.yield, yieldFallback: row.yieldFallback, land: row.land, eqf: row.eqf, ha: hectares, gha: globalHectares };
    }
    const housing = input.housing || {};
    const electricityKWh = L.isNum(housing.electricity_kWh) ? housing.electricity_kWh : (L.isNum(input.quick && input.quick.electricity) ? NAT_ELEC * householdSize * input.quick.electricity : null);
    const housingFuels = {}, assumedFuels = [];
    for (const [id, field] of [['naturalgas', 'naturalGas_m3'], ['lpg', 'lpg_kg'], ['rawcoal', 'coal_kg']]) {
      if (housing[field] != null) housingFuels[id] = L.reqNN(housing[field], field) / 1000;
      else { housingFuels[id] = NAT_FUELS[id] * householdSize; assumedFuels.push(P.fuel(id).name); }
    }
    const housingEnergy = Energy.energyFootprint({ fuels: housingFuels, electricity_kWh: electricityKWh, gridFactor, boundary: 'terminal' }, opts);
    const housingPerCapita = housingEnergy.gha / householdSize, housingCO2 = housingEnergy.co2_t / householdSize;
    const transport = input.transport || {}, transportItems = []; let transportCO2 = 0;
    if (L.isNum(transport.car_km) && transport.car_km > 0) {
      if (transport.car_type === 'ev') {
        const evKWh = L.isNum(transport.ev_kWh) ? L.reqNN(transport.ev_kWh, 'ev_kWh') : transport.car_km * 0.16, co2 = evKWh * gridFactor / 1000;
        transportCO2 += co2; transportItems.push({ mode: '纯电小汽车', activity: transport.car_km + ' km', co2_t: co2, factor: `按 ${L.round(evKWh / transport.car_km, 3)} kWh/km × ${gridFactor} kgCO2/kWh` });
      } else {
        const liters = L.isNum(transport.car_l_per100km) ? L.reqNN(transport.car_l_per100km, 'car_l_per100km') : 7.5, diesel = transport.car_type === 'diesel', density = carDensity(transport.car_type);
        const co2 = (transport.car_km * liters / 100) * density / 1000 * (diesel ? DIESEL_CO2 : GASOLINE_CO2);
        transportCO2 += co2; transportItems.push({ mode: diesel ? '柴油小汽车' : '汽油小汽车', activity: transport.car_km + ' km', co2_t: co2, factor: `${liters} L/100km × 密度 ${density} kg/L` });
      }
    }
    for (const [key, label, { value: factor }] of PASSENGER_MODES) {
      if (L.isNum(transport[key]) && transport[key] > 0) { const co2 = transport[key] * factor / 1e6; transportCO2 += co2; transportItems.push({ mode: label, activity: transport[key] + ' 人公里', co2_t: co2, factor: factor + ' gCO2/人公里' }); }
    }
    const transportFp = Carbon.carbonFootprint(transportCO2, opts);
    const variableUser = foodGha + housingPerCapita + transportFp.gha;
    const warnings = [...plan.warnings, ...housingEnergy.warnings];
    if (P.value('base.housing_floor_area') === null) warnings.push(`人均住房建筑面积基线未核到官方原表，建设用地按国家人均 ${L.round(BUILT_FIXED)} gha 固定，不随住房面积缩放。`);
    if (assumedFuels.length) warnings.push(`${assumedFuels.join('、')}留空，按全国人均用量估算。家中不用的燃料请填 0。`);
    if (NAT_ELEC !== null) warnings.push('生活用电、天然气、液化石油气和煤炭的全国基线来自《中国统计年鉴2025》表 9-13（2023）；全国基线未单列交通，交通及其他未覆盖项仍进入校准分摊。');
    const missing = FOOD_CO2E_MISSING.length ? ['食物碳系数：' + FOOD_CO2E_MISSING.join('、')] : [];
    for (const item of housingEnergy.missing) if (!missing.includes(item)) missing.push(item);
    return { area, householdSize, gridFactor, scalableShare, goodsLevel, foodGhaLand, foodItems, foodGha, foodCO2, housingEnergy, housingPerCapita, housingCO2, electricityKWh, assumedFuels, transportItems, transportCO2, transportFp, variableUser, plan, warnings, missing, eqfSet, yieldSet, opts };
  }
  function personalFootprint(input = {}, opts = {}) {
    const inventory = personalInventory(input, opts), { area, householdSize, gridFactor, scalableShare, goodsLevel, foodGhaLand, foodItems, foodGha, foodCO2, housingEnergy, housingPerCapita, housingCO2, electricityKWh, assumedFuels, transportItems, transportCO2, transportFp, variableUser, plan, eqfSet, yieldSet } = inventory;
    const directLand = { ...foodGhaLand, carbon: foodGhaLand.carbon + housingPerCapita + transportFp.gha, built: foodGhaLand.built + BUILT_FIXED, forest: foodGhaLand.forest + FOREST_FIXED };
    const national = getNatBaseline(eqfSet, yieldSet, opts), { ratio, scaled, fixedAllocation, byLand: allocations } = calibrate(variableUser, national, scalableShare, goodsLevel);
    const total = variableUser + BUILT_FIXED + FOREST_FIXED + scaled + fixedAllocation, planets = housingEnergy.missing.length === 0 && L.isNum(WORLD_BC) && WORLD_BC > 0 ? total / WORLD_BC : null;
    const warnings = [];
    if (P.value('base.housing_floor_area') === null) warnings.push(`人均住房建筑面积基线未核到官方原表，建设用地按国家人均 ${L.round(BUILT_FIXED)} gha 固定，不随住房面积缩放。`);
    if (national.gap < 0) warnings.push(`清单法覆盖的国家人均值高于账户人均消费足迹（${L.round(national.variableNat + BUILT_FIXED + FOREST_FIXED)} > ${NAT_EFC}），校准分摊为 0；请检查单产或基线。`);
    warnings.push(...plan.warnings, ...housingEnergy.warnings);
    if (assumedFuels.length) warnings.push(`${assumedFuels.join('、')}留空，按全国人均用量估算。家中不用的燃料请填 0。`);
    if (NAT_ELEC !== null) warnings.push('生活用电、天然气、液化石油气和煤炭的全国基线来自《中国统计年鉴2025》表 9-13（2023）；全国基线未单列交通，交通及其他未覆盖项仍进入校准分摊。');
    const allocationTotal = scaled + fixedAllocation;
    const byLand = {};
    for (const land of L.LANDS) {
      const direct = directLand[land] || 0, allocation = allocations[land];
      byLand[land] = { direct_gha: L.round(direct, 8), allocation_gha: L.round(allocation, 8), total_gha: L.round(direct + allocation, 8), share: total > 0 ? L.round((direct + allocation) / total, 8) : null, method: allocation > 0 ? 'inventory+fixed-baseline+modeled-allocation' : 'inventory+fixed-baseline', source: '中国 2023 年国家消费账户六类构成；分摊为本项目模型，不是官方个人分解。' };
    }
    return {
      area, householdSize, eqfSet, yieldSet,
      direct: { gha_by_land: L.roundLands(directLand), gha: L.round(variableUser + BUILT_FIXED + FOREST_FIXED), variable_gha: L.round(variableUser), fixed_gha: L.round(BUILT_FIXED + FOREST_FIXED) },
      by_module: { food: { gha: L.round(foodGha), gha_by_land: L.roundLands(foodGhaLand), items: foodItems }, housing: { assumed_fuels: assumedFuels, gha: L.round(housingPerCapita), co2_t: L.round(housingCO2), electricity_kWh: electricityKWh, gridFactor, detail: housingEnergy }, transport: { gha: L.round(transportFp.gha), co2_t: L.round(transportCO2), items: transportItems }, built: { gha: L.round(BUILT_FIXED), note: '国家人均建设用地足迹（2023 年账户），固定值' }, forest: { gha: L.round(FOREST_FIXED), note: '国家人均林产品足迹（2023 年账户），固定值' } },
      co2: { food_tCO2e: L.round(foodCO2), energy_tCO2: L.round(housingCO2), transport_tCO2: L.round(transportCO2), mixed_total: L.round(foodCO2 + housingCO2 + transportCO2), note: '食物为消费端生命周期 CO2e，能源与交通为直接 CO2；口径不同，分列展示，不折算成 gha。' },
      baseline: { national_direct_gha: L.round(national.variableNat + BUILT_FIXED + FOREST_FIXED), national_per_capita_efc: NAT_EFC, variable_national: L.round(national.variableNat), gap: L.round(national.gap) },
      allocation: { scalable_share: scalableShare, goods_level: goodsLevel, ratio: L.round(ratio), scaled_gha: L.round(scaled), fixed_gha: L.round(fixedAllocation), raw_gap_gha: L.round(national.gap), applied_gha: L.round(allocationTotal), status: national.gap < 0 ? 'negative-gap-clamped-with-warning' : 'ok', method: '按中国 2023 年消费账户六类构成分摊；本项目模型，不是官方个人分解。', note: '社会分摊与未覆盖项：账户人均消费足迹减去清单法覆盖的国家人均值；其中一部分按个人消费比例缩放，其余按国家人均固定。GFN 未公开政府与军队的分摊公式，此处为可调假设。' },
      by_land: byLand,
      total_gha: L.round(total), planets: L.round(planets), overshoot_day_of_year: L.isNum(planets) && planets > 1 ? Math.max(1, Math.floor(365 / planets)) : null, world_biocapacity_per_capita: WORLD_BC,
      coverage: total > 0 ? L.round((variableUser + BUILT_FIXED + FOREST_FIXED) / total) : null, warnings, missing: inventory.missing,
      params: P.snapshot([...plan.rows.map((row) => P.yieldOf(yieldSet, row.id).entry.id), `eqf.${eqfSet}.crop`, `eqf.${eqfSet}.forest`, `eqf.${eqfSet}.grazing`, `eqf.${eqfSet}.fishing`, 'carbon.S', 'carbon.ocean.account', 'acct.world.2025.biocap_percapita', 'acct.china.2023.efc_percapita', 'base.residential_electricity_percapita', 'base.residential_naturalgas_percapita', 'base.residential_lpg_percapita', 'base.residential_coal_percapita', 'base.household_size', 'service.scalable_share'])
    };
  }
  return { QUICK, QUICK_GROUPS, PROD_GROUP, PASSENGER_MODES, carDensity, calibrate, quickMultipliers, foodAmounts, personalInventory, personalFootprint, getNatBaseline, WORLD_BC, NAT_EFC, BUILT_FIXED, FOREST_FIXED };
}));
