/* 简略版专用估算：显式复用个人清单、国家账户和城市土地底表，无 DOM。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../params.js'), require('../classroom.js'), require('./personal.js'), require('./national.js'), require('./biocapacity.js'), require('./land.js'), require('./carbon.js'), require('../cases.js'));
  else { root.EF = root.EF || {}; root.EF.core = root.EF.core || {}; root.EF.core.simple = factory(root.EF.params, root.EF.classroom, root.EF.core.personal, root.EF.core.national, root.EF.core.biocapacity, root.EF.core.land, root.EF.core.carbon, root.EF.cases); }
}(typeof self !== 'undefined' ? self : this, function (P, Classroom, Personal, National, Biocapacity, Land, Carbon, Cases) {
  'use strict';
  const PERSONAL_FOOD_KEYS = ['grain', 'vegetables', 'fruit', 'meat', 'fish'];
  const PERSONAL_INPUT_KEYS = [...PERSONAL_FOOD_KEYS, 'commute', 'longMode', 'monthlyKWh', 'monthlyWaterM3'];
  const CITY_OPTIONS = [{ id: 'sanming', name: '三明市', years: [2020, 2023] }, { id: 'fujian', name: '福建省', years: [2010] }, { id: 'changting', name: '长汀县', years: [2003] }];
  const PERSONAL_NATIONAL_YEAR = 2023;
  const MAX_RESIDENTS = 1e9;
  const OPTS = { eqfSet: 'nfa-2026-derived', yfSet: 'china-2026-derived', yieldSet: 'fao-2024', oceanMode: 'account' };

  /** 远程代步工具（按全国平均年度长途出行里程估算：每年 2 次往返、每次往返 760 km，合计 1,520 人公里/年） */
  const LONG_MODE_OPTIONS = Object.freeze([
    Object.freeze({ value: 'none', label: '很少/不出行', icon: 'home', desc: '当年无显著跨城长途出行' }),
    Object.freeze({ value: 'hsr', label: '高铁/动车', icon: 'train', desc: '约 30.48 gCO₂/人公里（毛保华团队 2019）' }),
    Object.freeze({ value: 'bus', label: '长途客车', icon: 'bus', desc: '约 42.47 gCO₂/人公里（田佩宁等 2024）' }),
    Object.freeze({ value: 'air', label: '民航飞机', icon: 'plane', desc: '约 95.3 gCO₂/人公里（毛保华团队 2019）' })
  ]);
  const LONG_MODE_SET = new Set(LONG_MODE_OPTIONS.map((o) => o.value));
  const DEFAULT_LONG_MODE = 'hsr';
  const LONG_TRIP_PKM = 2 * 760;

  /** 家庭用水五档（3 人户城镇均值参考：人均 176 L/天 ≈ 5.3 m³/人·月 ≈ 16 m³/户·月） */
  const WATER_LEVELS = Object.freeze([
    Object.freeze({ id: 'very-low', label: '很低', monthlyWaterM3: 8, desc: '短时间淋浴（5分钟内），一周洗衣1—2次，注意节水' }),
    Object.freeze({ id: 'low', label: '偏低', monthlyWaterM3: 12, desc: '日常淋浴（约8分钟），一周洗衣2—3次，手洗碗筷为主' }),
    Object.freeze({ id: 'medium', label: '中等', monthlyWaterM3: 16, desc: '每天淋浴（10—15分钟），一周洗衣3—4次，正常做饭洗碗' }),
    Object.freeze({ id: 'high', label: '偏高', monthlyWaterM3: 22, desc: '淋浴较长或常泡澡，几乎每天洗衣，用水较宽裕' }),
    Object.freeze({ id: 'very-high', label: '很高', monthlyWaterM3: 30, desc: '多人长时间淋浴或频繁泡澡，每天洗衣且常洗车/浇花' })
  ]);
  const DEFAULT_WATER_M3 = 16;
  const WATER_KWH_PER_M3 = 0.55; // 城市供水约 0.25 + 污水处理约 0.30 kWh/m³

  const round = (value) => Land.round(value);
  const roundLands = (lands, digits) => Land.roundLands(lands, digits);
  const sumLands = (lands) => Land.sumLands(lands);
  const mapLands = (read) => Object.fromEntries(Land.LANDS.map((land) => [land, read(land)]));

  function waterLevel(monthlyWaterM3) {
    const val = typeof monthlyWaterM3 === 'number' && isFinite(monthlyWaterM3) ? monthlyWaterM3 : DEFAULT_WATER_M3;
    let best = WATER_LEVELS[0], bestDist = Math.abs(val - best.monthlyWaterM3);
    for (const level of WATER_LEVELS) {
      const dist = Math.abs(val - level.monthlyWaterM3);
      if (dist < bestDist) { best = level; bestDist = dist; }
    }
    return best;
  }

  function normalizeLongMode(mode) {
    return LONG_MODE_SET.has(mode) ? mode : DEFAULT_LONG_MODE;
  }

  function carbonFactorK() {
    return Carbon.carbonK(OPTS).K;
  }

  function longTravelCarbonGha(longMode) {
    const mode = normalizeLongMode(longMode);
    if (mode === 'none') return 0;
    const paramId = mode === 'air' ? 'co2e.transport.air' : mode === 'hsr' ? 'co2e.transport.hsr' : 'co2e.transport.bus_diesel';
    const gPerPkm = P.value(paramId);
    const tCo2 = (LONG_TRIP_PKM * gPerPkm) / 1e6;
    return tCo2 * carbonFactorK();
  }

  function waterCarbonGha(monthlyWaterM3, householdSize = 3) {
    const m3 = typeof monthlyWaterM3 === 'number' && isFinite(monthlyWaterM3) && monthlyWaterM3 >= 0 ? monthlyWaterM3 : DEFAULT_WATER_M3;
    const kWhPerCapitaYear = (m3 * 12 / householdSize) * WATER_KWH_PER_M3;
    const tCo2 = (kWhPerCapitaYear * P.value('elec.co2.national')) / 1000;
    return tCo2 * carbonFactorK();
  }

  function electricityCarbonGha(monthlyKWh, householdSize = 3) {
    const kWhPerCapitaYear = (monthlyKWh * 12) / householdSize;
    const tCo2 = (kWhPerCapitaYear * P.value('elec.co2.national')) / 1000;
    return tCo2 * carbonFactorK();
  }

  const defaultLongCarbon = longTravelCarbonGha(DEFAULT_LONG_MODE);
  const defaultWaterCarbon = waterCarbonGha(DEFAULT_WATER_M3);

  function normalizePersonal(input = {}) {
    const visible = {};
    for (const key of [...PERSONAL_FOOD_KEYS, 'commute', 'monthlyKWh']) {
      if (input && input[key] !== undefined) visible[key] = input[key];
    }
    const base = Classroom.normalize({ ...Classroom.DEFAULTS, ...visible, area: 'urban' });
    base.longMode = normalizeLongMode(input && input.longMode);
    base.monthlyWaterM3 = waterLevel(input && input.monthlyWaterM3).monthlyWaterM3;
    return base;
  }

  function personal(input = {}) {
    const normalized = normalizePersonal(input);
    const inventoryInput = Classroom.toPersonalInput(normalized);
    const estimated = Personal.personalFootprint(inventoryInput, { ...OPTS, scalableShare: 0 });
    const classroom = Classroom.calculate(normalized);
    if (!Land.isNum(estimated.total_gha)) throw new Error('简略版个人估算未能生成完整结果。');

    const longGha = longTravelCarbonGha(normalized.longMode);
    const waterGha = waterCarbonGha(normalized.monthlyWaterM3);
    const longDelta = longGha - defaultLongCarbon;
    const waterDelta = waterGha - defaultWaterCarbon;

    const totalGha = round(Math.max(0, estimated.total_gha + longDelta + waterDelta));
    const direct = round(classroom.direct_gha + longGha + waterGha);
    const other = round(Math.max(0, totalGha - direct));
    const worldBc = estimated.world_biocapacity_per_capita;
    const planets = worldBc > 0 ? round(totalGha / worldBc) : estimated.planets;
    const overshootDay = totalGha > worldBc ? Math.max(1, Math.min(365, Math.round(365 * worldBc / totalGha))) : null;

    const modules = classroom.modules.filter((item) => Land.isNum(item.gha)).map((item) => {
      let gha = item.gha;
      let label = item.name;
      if (item.id === 'housing') { gha = round(gha + waterGha); label = '家庭能源与用水'; }
      if (item.id === 'transport') { gha = round(gha + longGha); label = '日常与远程出行'; }
      return { id: item.id, label, gha, share: totalGha > 0 ? gha / totalGha : 0 };
    });
    const modSum = modules.reduce((sum, m) => sum + m.gha, 0);
    const rest = round(Math.max(0, totalGha - modSum));
    modules.push({ id: 'estimated-other', label: '其他消费、公共服务与未填写项（估算）', gha: rest, share: totalGha > 0 ? rest / totalGha : 0 });

    const byLand = mapLands((land) => {
      const row = { ...estimated.by_land[land] };
      if (land === 'carbon') {
        row.direct_gha = round(Math.max(0, row.direct_gha + longGha + waterGha));
        row.total_gha = round(Math.max(0, row.total_gha + longDelta + waterDelta));
      }
      return row;
    });
    const byLandSum = Land.LANDS.reduce((s, land) => s + byLand[land].total_gha, 0);
    for (const land of Land.LANDS) byLand[land].share = byLandSum > 0 ? byLand[land].total_gha / byLandSum : 0;

    return {
      kind: 'simple-personal', input: normalized, total_gha: totalGha, direct_gha: direct, other_gha: rest,
      planets, overshoot_day_of_year: overshootDay, world_biocapacity_per_capita: worldBc,
      modules, by_land: byLand,
      adjustable_by_land: mapLands((land) => land === 'forest' || land === 'built' ? 0 : byLand[land].direct_gha),
      national_reference: { year: PERSONAL_NATIONAL_YEAR, per_capita: National.nationalAccount({ year: PERSONAL_NATIONAL_YEAR }).ef_consumption.per_capita },
      estimates: [
        '食堂只调整主食、素菜、水果、畜肉和海鲜；禽肉、蛋类、奶类、食用油和糖默认采用2024年城镇居民人均量。',
        '日常出行按单程 3 km、每日往返、每年 200 天估算；远程出行按每年 2 次往返（约 1,520 人公里）估算并计入碳足迹。',
        `家庭能源包含用电与家庭用水（供水/污水处理综合电耗 ${WATER_KWH_PER_M3} kWh/m³ 折算碳足迹），燃气等其他杂项按全国人均默认估算。`,
        '估算值用于课堂简化展示，不是实测清单；详细版仍保留原有缺项与可追溯覆盖口径。'
      ], params: estimated.params
    };
  }

  /** 根据个人问卷结果生成针对性改进建议（纯函数，无 DOM）；changes 是可直接写回问卷的调整值。 */
  function personalAdvice(result) {
    if (!result || !result.input) return [];
    const s = result.input;
    const tips = [];
    const moderatePower = Classroom.ELECTRICITY_LEVELS.find((level) => level.id === 'medium').monthlyKWh;
    const moderateWater = WATER_LEVELS.find((level) => level.id === 'medium').monthlyWaterM3;
    if (s.meat > 1.2) {
      tips.push({
        id: 'meat',
        priority: 'high',
        title: '适当减少畜肉频率',
        detail: `你当前的畜肉消费约为城镇人均的 ${Number(s.meat).toFixed(1)} 倍，牧草地足迹偏高。每周用 1—2 餐豆制品或禽蛋替代猪牛羊肉，可直接降低食物碳与土地足迹。`,
        changes: { meat: 1 }
      });
    }
    if (s.fish > 1.3) {
      tips.push({
        id: 'fish',
        priority: 'medium',
        title: '合理搭配水产品',
        detail: `当前海鲜消费约为城镇人均的 ${Number(s.fish).toFixed(1)} 倍，建议适度控制频次并优先选择可持续来源，减轻渔业水域压力。`,
        changes: { fish: 1 }
      });
    }
    if (s.commute === 'gasoline') {
      tips.push({
        id: 'commute-gas',
        priority: 'high',
        title: '日常切换低碳通勤方式',
        detail: '燃油小汽车日常通勤的直接碳排放明显高于公交、地铁和步行/骑行。条件允许时优先选择公共交通或拼车出行。',
        changes: { commute: 'bus' }
      });
    } else if (s.commute === 'ev') {
      tips.push({
        id: 'commute-ev',
        priority: 'medium',
        title: '纯电通勤可进一步绿色化',
        detail: '纯电车相比燃油车显著减排，但仍消耗电网电力。中短途通勤可优先步行、骑行或地铁，进一步降低碳吸收地压力。',
        changes: { commute: 'walk' }
      });
    }
    if (s.longMode === 'air') {
      tips.push({
        id: 'long-air',
        priority: 'high',
        title: '中长途优先选择高铁/动车',
        detail: '民航单人公里碳排放约为高铁的 3.1 倍（95.3 vs 30.48 gCO₂/人公里）。1000 公里以内的跨城出行优先改乘高铁可大幅削减出行碳足迹。',
        changes: { longMode: 'hsr' }
      });
    }
    const elecLevel = Classroom.electricityLevel(s.monthlyKWh);
    if (elecLevel.id === 'high' || elecLevel.id === 'heavy') {
      tips.push({
        id: 'power',
        priority: 'high',
        title: '降低家庭用电高峰负载',
        detail: `当前用电为「${elecLevel.label}」档（约 ${Math.round(elecLevel.monthlyKWh)} kWh/月）。空调调高 1℃、随手关闭待机电源及选用一级能效家电通常可省电 10%—20%。`,
        changes: { monthlyKWh: moderatePower }
      });
    }
    const wLevel = waterLevel(s.monthlyWaterM3);
    if (wLevel.id === 'high' || wLevel.id === 'very-high') {
      tips.push({
        id: 'water',
        priority: 'medium',
        title: '节约家庭用水降低水处理能耗',
        detail: `当前家庭用水为「${wLevel.label}」档（约 ${wLevel.monthlyWaterM3} m³/月）。缩短淋浴时间、安装节水花洒和一水多用可同时减少淡水消耗与供水/污水处理碳排放。`,
        changes: { monthlyWaterM3: moderateWater }
      });
    }
    if (s.grain > 1.5) {
      tips.push({
        id: 'food-waste',
        priority: 'low',
        title: '按需取餐避免剩食',
        detail: `主食消费约为城镇人均的 ${Number(s.grain).toFixed(1)} 倍。食堂按需盛饭、光盘行动能直接减少耕地资源浪费。`,
        changes: { grain: 1.5 }
      });
    }
    if (tips.length === 0) {
      tips.push({
        id: 'keep',
        priority: 'low',
        title: '当前生活习惯较为低碳',
        detail: '你的饮食、日常与远程出行以及家庭水电消耗均控制在较合理水平，可继续保持并向家人朋友分享绿色生活习惯。',
        changes: null
      });
    }
    if (result.total_gha > result.national_reference.per_capita) {
      const combined = tips.reduce((changes, tip) => tip.changes ? Object.assign(changes, tip.changes) : changes, {});
      const hasChanges = Object.keys(combined).length > 0;
      tips.push({
        id: 'ref',
        priority: 'medium',
        title: '关注高于全国参照的部分',
        detail: `当前估算足迹 ${result.total_gha.toFixed(3)} gha/年，高于 ${result.national_reference.year} 年全国人均消费足迹（${result.national_reference.per_capita.toFixed(3)} gha/年）。${hasChanges ? '点击可一次应用上方全部可调整建议。' : '可点击「重新填写问卷」体验不同生活方式的差异。'}`,
        changes: hasChanges ? combined : null
      });
    }
    return tips;
  }

  function cityYear(city = 'sanming', year = 2020) {
    const option = CITY_OPTIONS.find((item) => item.id === city);
    if (typeof year === 'string') year = Number(year);
    if (!option || !option.years.includes(year)) throw new Error('简略版暂只提供有底表的地区年份。');
    if (city === 'fujian') return { city, name: option.name, year: 2010, population: 36930000, populationSource: '2010 年末常住人口（重建输入）', areas: { crop: 2024941.25, orchard: 0, forest: 6256412.90, grazing: 1026.12, fishing: 107560.09, built: 415724.55 }, estimatedAreas: [] };
    if (city === 'changting') return { city, name: option.name, year: 2003, population: 492370, populationSource: '2003 年末户籍统计人口（福建统计年鉴 2004 表 17-6 XLS，49.237 万人）', populationUrl: 'https://tjj.fujian.gov.cn/tongjinianjian/dz04/xls/1706.xls', areas: { crop: 28846.78, orchard: 0, forest: 254536.65, grazing: 99.69, fishing: 5143.85, built: 5536.71 }, estimatedAreas: [] };
    if (year === 2020) {
      const data = Cases.SANMING;
      return { city, name: option.name, year: 2020, population: data.population.census2020, populationSource: '2020年第七次人口普查', areas: { crop: data.land.crop, orchard: data.land.orchard, forest: data.land.forest, grazing: data.land.grazing, fishing: data.land.waterDerived, built: data.land.built }, estimatedAreas: [] };
    }
    const data = Cases.SANMING2023;
    return { city, name: option.name, year: 2023, population: data.population, populationSource: data.populationSource, areas: { ...data.areas }, estimatedAreas: ['fishing'] };
  }

  const PUBLISHED_LAND_LABELS = Object.freeze({ grazing: '牧草地', crop: '耕地', fishing: '水域', forest: '林地', carbon: '化石燃料', built: '建设用地' });
  /** 底表城市年份对应的文献刊载人均足迹（gha/人）；三明 2023 只有土地底表，没有刊载分项 */
  const PUBLISHED_FOOTPRINTS = Object.freeze({
    'sanming-2020': () => ({ name: '三明', citation: '戚晓芳 2022 · 表 4', source: Cases.SANMING.source, byLand: Cases.SANMING.paperTable4.demand, total: Cases.SANMING.paperTable4.demand.total }),
    'fujian-2010': () => tableYear(Cases.FUJIAN, 2010, { name: '福建', citation: '郑淑娟 2012 · 表 1' }),
    'changting-2003': () => tableYear(Cases.CHANGTING, 2003, { name: '长汀', citation: '马璇等 2007 · 表 3' })
  });
  function tableYear(table, year, meta) {
    const i = table.years.indexOf(year);
    return { ...meta, source: table.source, byLand: mapLands((land) => table.ef[land][i]), total: table.ef.total[i] };
  }
  /** 刊载人均足迹六类构成：占比以刊载合计为分母（与原文正文一致），按足迹从大到小排列；无刊载值时返回 null */
  function publishedFootprint(city, year) {
    const selected = cityYear(city, year);
    const read = PUBLISHED_FOOTPRINTS[`${selected.city}-${selected.year}`];
    if (!read) return null;
    const { name, citation, source, byLand, total } = read();
    const items = Land.LANDS
      .map((land) => ({ land, label: PUBLISHED_LAND_LABELS[land], value: byLand[land], share: byLand[land] / total }))
      .sort((a, b) => b.value - a.value);
    const leading = items.slice(0, 2);
    return {
      city: selected.city, year: selected.year, name, total, citation, source, items,
      accounting: {
        basis: 'published-paper-table', dataYear: selected.year,
        verification: 'table-arithmetic-audited-not-full-reproduction',
        comparableWithNationalScenario: false
      },
      leading: { labels: leading.map((item) => item.label), share: leading.reduce((sum, item) => sum + item.share, 0) }
    };
  }

  const defaultPersonal = personal();
  function sameYearAccount(year) {
    const national = National.nationalAccount({ year });
    if (!national.ef_consumption) throw new Error(`中国 ${year} 年国家消费账户缺少完整分项，不借用其他年份。`);
    const nationalByLand = national.ef_consumption.percapita_by_land;
    const referenceAdjustable = mapLands((land) => Math.min(defaultPersonal.adjustable_by_land[land], nationalByLand[land]));
    const basePerCapita = mapLands((land) => nationalByLand[land] - referenceAdjustable[land]);
    const bcFactors = P.ACCOUNTS.china[String(year)].eqf_times_yf;
    if (!bcFactors || Land.LAND5.some((land) => !Land.isNum(bcFactors[land]) || bcFactors[land] <= 0)) throw new Error(`中国 ${year} 年账户综合承载力系数不完整，不借用其他年份。`);
    return { national, referenceAdjustable, basePerCapita, bcFactors };
  }

  const DEFAULT_CITY_POLICY = Object.freeze({ cleanEnergyPct: 0, industrySavePct: 0, landRecyclePct: 0, ecoRestorePct: 0 });
  const CITY_POLICY_DEFS = Object.freeze([
    Object.freeze({ id: 'cleanEnergyPct', label: '电网与能源清洁化', min: 0, max: 75, step: 5, unit: '%', desc: '水电/光伏/风电替代煤电与工业燃煤，削减城市基础碳足迹' }),
    Object.freeze({ id: 'industrySavePct', label: '工业节能与低碳转型', min: 0, max: 50, step: 5, unit: '%', desc: '工业技改、循环经济与三产替代，压缩基础能耗与物耗' }),
    Object.freeze({ id: 'landRecyclePct', label: '林木循环与集约用地', min: 0, max: 40, step: 5, unit: '%', desc: '再生林产与存量建设更新，降低林地与建设用地占用' }),
    Object.freeze({ id: 'ecoRestorePct', label: '生态治理与森林提质', min: 0, max: 25, step: 5, unit: '%', desc: '水土治理与森林质量提升，提高区域生物承载力 BC' })
  ]);
  const CITY_POLICY_PRESETS = Object.freeze([
    Object.freeze({ id: 'baseline', label: '现状基准', personal: null, policy: { cleanEnergyPct: 0, industrySavePct: 0, landRecyclePct: 0, ecoRestorePct: 0 } }),
    Object.freeze({ id: 'personal-only', label: '仅个人极致低碳', personal: { grain: 0.5, vegetables: 1, fruit: 0.5, meat: 0, fish: 0, commute: 'walk', longMode: 'none', monthlyKWh: 125, monthlyWaterM3: 8 }, policy: { cleanEnergyPct: 0, industrySavePct: 0, landRecyclePct: 0, ecoRestorePct: 0 } }),
    Object.freeze({ id: 'city-combo', label: '个人 + 城市综合转型', personal: { grain: 1, vegetables: 1, fruit: 1, meat: 0.5, fish: 0.5, commute: 'rail', longMode: 'hsr', monthlyKWh: 187, monthlyWaterM3: 12 }, policy: { cleanEnergyPct: 65, industrySavePct: 40, landRecyclePct: 30, ecoRestorePct: 20 } })
  ]);
  function normalizeCityPolicy(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const clamp = (v, min, max) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : 0; };
    return {
      cleanEnergyPct: clamp(src.cleanEnergyPct, 0, 75),
      industrySavePct: clamp(src.industrySavePct, 0, 50),
      landRecyclePct: clamp(src.landRecyclePct, 0, 40),
      ecoRestorePct: clamp(src.ecoRestorePct, 0, 25)
    };
  }

  function regional(input = {}) {
    const selected = cityYear(input.city, input.year);
    const { national, referenceAdjustable, basePerCapita, bcFactors } = sameYearAccount(selected.year);
    const residents = input.residents === undefined ? selected.population : input.residents;
    if (!Number.isInteger(residents) || residents <= 0 || residents > MAX_RESIDENTS) throw new Error(`核算人数必须是不超过 ${MAX_RESIDENTS} 的正整数。`);
    const rawPersonal = input.personal || {};
    const person = personal(rawPersonal);
    const longMode = person.input.longMode;
    const monthlyWaterM3 = person.input.monthlyWaterM3;

    const policy = normalizeCityPolicy(input.policy);
    const effectiveBasePerCapita = mapLands((land) => {
      let v = basePerCapita[land];
      if (land === 'carbon') v *= (1 - policy.cleanEnergyPct / 100) * (1 - (policy.industrySavePct / 100) * 0.65);
      if (land === 'crop') v *= (1 - (policy.industrySavePct / 100) * 0.35);
      if (land === 'forest' || land === 'built') v *= (1 - policy.landRecyclePct / 100);
      return Math.max(0, v);
    });
    const adjustablePerCapita = mapLands((land) => referenceAdjustable[land] === 0 ? 0 : referenceAdjustable[land] * person.adjustable_by_land[land] / defaultPersonal.adjustable_by_land[land]);
    const percapitaByLand = mapLands((land) => effectiveBasePerCapita[land] + adjustablePerCapita[land]);
    const baseByLand = mapLands((land) => effectiveBasePerCapita[land] * residents);
    const adjustableByLand = mapLands((land) => adjustablePerCapita[land] * residents);
    const efByLand = mapLands((land) => percapitaByLand[land] * residents);
    const bcRaw = Biocapacity.biocapacity(selected.areas, {
      ...OPTS, population: residents, eqfSet: `account-published-${selected.year}`,
      yfSet: `account-published-${selected.year}`, bcFactorOverrides: bcFactors
    });
    if (bcRaw.gha_total === null) throw new Error('简略版土地底表不完整，无法判断赤字或盈余。');
    const bcScale = 1 + policy.ecoRestorePct / 100;
    const bc = {
      ...bcRaw,
      gha_total: bcRaw.gha_total * bcScale,
      gha_per_capita: bcRaw.gha_per_capita * bcScale,
      gha_per_capita_deducted: bcRaw.gha_per_capita_deducted * bcScale,
      gha_by_land: Object.fromEntries(Object.entries(bcRaw.gha_by_land).map(([k, v]) => [k, Land.isNum(v) ? round(v * bcScale) : v]))
    };
    const efTotal = sumLands(efByLand), bcDeducted = bc.gha_total * 0.88, balance = efTotal - bcDeducted;

    // 能源足迹四分项拆分（总和严格等于 efByLand.carbon）
    const carbonScale = defaultPersonal.adjustable_by_land.carbon > 0 ? referenceAdjustable.carbon / defaultPersonal.adjustable_by_land.carbon : 1;
    const elecPart = electricityCarbonGha(person.input.monthlyKWh) * carbonScale * residents;
    const waterPart = waterCarbonGha(monthlyWaterM3) * carbonScale * residents;
    const transportMod = person.modules.find((m) => m.id === 'transport');
    const travelPart = (transportMod ? transportMod.gha : 0) * carbonScale * residents;
    const baseEnergyPart = Math.max(0, efByLand.carbon - elecPart - travelPart - waterPart);

    const longDelta = longTravelCarbonGha(longMode) - defaultLongCarbon;
    const waterDelta = waterCarbonGha(monthlyWaterM3) - defaultWaterCarbon;
    const estimates = [
      `城市基础部分采用中国 ${selected.year} 年国家消费账户扣除个人可调份额后的人均估值，并按核算人数放大；不是该市当年工业或电力实测清单。`,
      '个人与政策调整是当前问卷参数作用于同年全国基准的假设情景，不是当地历史消费复原。',
      '日常代步工具按单程 3 km、每日往返、每年 200 天（小汽车 2 人同乘）估算；远程代步工具参考交通运输部 2023 年铁路平均运距 382.1 km，按每年 2 次往返（合计 1,520 人公里）估算并折算碳足迹。',
      `家庭用水按 3 人户城镇均值（中等 16 m³/月 ≈ 178 L/人·天）设五档，按供水与污水处理综合电耗 ${WATER_KWH_PER_M3} kWh/m³ 乘电网排放因子折算碳足迹计入 EF。`,
      '燃气、液化石油气、煤炭等其他杂项不可调节，默认按 2023 年国家统计局人均生活用能估算（天然气 43.4 m³/人·年、LPG 17.3 kg/人·年、煤 31 kg/人·年）。',
      `林产品和建设用地固定计入城市基础；承载力使用所选城市土地底表和 NEFBA 2026 版中国 ${selected.year} 年账户综合系数，扣除12%生物多样性保护面积后判断赤字或盈余。`
    ];
    if (selected.year === 2023) estimates.push(`底表人口采用${selected.populationSource}，本次按 ${residents} 人核算。`);
    if (selected.estimatedAreas.includes('fishing')) estimates.push(Cases.SANMING2023.fishingSource);
    return {
      kind: 'simple-regional', scale: 'city', presentation: { period: 'year' }, city: selected.city, name: selected.name, year: selected.year, residents,
      accounting: {
        basis: 'national-account-scenario', accountEdition: 'NEFBA-2026',
        accountYear: selected.year, referenceRegion: 'china', targetYear: selected.year,
        historicalReconstruction: false, comparableWithPublishedPaper: false,
        biocapacityBasis: 'local-areas-same-year-national-account-factors',
        biocapacityFactorYear: selected.year, personalAdjustmentBasis: 'current-questionnaire-parameters'
      },
      population: residents, population_reference: { value: selected.population, source: selected.populationSource, ...(selected.populationUrl ? { url: selected.populationUrl } : {}) },
      base: { label: '城市基础与未单独调整部分（估算）', gha_by_land: roundLands(baseByLand), gha: round(sumLands(baseByLand)), percapita_by_land: roundLands(effectiveBasePerCapita, 8), per_capita: round(sumLands(effectiveBasePerCapita)) },
      personal: { label: '个人可调部分（按人数放大）', input: person.input, gha_by_land: roundLands(adjustableByLand), gha: round(sumLands(adjustableByLand)), percapita_by_land: roundLands(adjustablePerCapita, 8), per_capita: round(sumLands(adjustablePerCapita)) },
      ef: { gha_by_land: roundLands(efByLand), gha: round(efTotal), percapita_by_land: roundLands(percapitaByLand, 8), per_capita: round(efTotal / residents) },
      bc: { gha_by_land: bc.gha_by_land, gha: round(bc.gha_total), gha_deducted: round(bcDeducted), per_capita: round(bc.gha_per_capita), per_capita_deducted: round(bc.gha_per_capita_deducted), carbon_supply: 'not_applicable', factor_by_land: { ...bcFactors }, factor_year: selected.year, estimatedAreas: selected.estimatedAreas.slice() },
      balance: { status: balance > 0 ? 'deficit' : 'surplus', value_gha: round(balance), value_per_capita: round(balance / residents), absolute_gha: round(Math.abs(balance)), deducted: true, without_deduction_gha: round(efTotal - bc.gha_total) },
      policy,
      extras: { longMode, monthlyWaterM3, long_delta_gha_per_capita: round(longDelta), water_delta_gha_per_capita: round(waterDelta), long_pkm: LONG_TRIP_PKM, water_kwh_per_m3: WATER_KWH_PER_M3 },
      charts: (() => {
        const supplyDemand = ['crop', 'grazing', 'fishing', 'forest', 'built', 'carbon'].map((land) => {
          const efVal = round(efByLand[land]);
          const bcVal = land === 'carbon' ? 0 : round((bc.gha_by_land[land] || 0) * 0.88);
          return { land, label: Land.LAND_DISPLAY_NAMES[land], ef: efVal, bc: bcVal, deficit: round(efVal - bcVal) };
        });
        const overloaded = supplyDemand.filter((item) => item.deficit > 0);
        const defSum = overloaded.reduce((s, item) => s + item.deficit, 0);
        const deficitShare = defSum > 0
          ? overloaded.map((item) => ({ land: item.land, label: item.label, value: item.deficit, share: item.deficit / defSum }))
          : supplyDemand.map((item) => ({ land: item.land, label: item.label, value: item.ef, share: efTotal > 0 ? item.ef / efTotal : 0 }));
        return {
          bio: ['crop', 'forest', 'grazing', 'fishing'].map((land) => ({ land, label: Land.LAND_DISPLAY_NAMES[land], value: round(efByLand[land]) })),
          energy: [
            { land: 'carbon', label: '城市工业与公共能源', value: round(baseEnergyPart) },
            { land: 'carbon', label: '居民家庭用电', value: round(elecPart) },
            { land: 'carbon', label: '居民日常与远程出行', value: round(travelPart) },
            { land: 'carbon', label: '家庭用水能耗', value: round(waterPart) }
          ],
          land: Land.LAND5.map((land) => ({ land, label: Land.LAND_DISPLAY_NAMES[land], value: bc.gha_by_land[land] })),
          supply_demand: supplyDemand,
          deficit_share: deficitShare,
          deficit_mode: defSum > 0 ? 'deficit' : 'ef'
        };
      })(),
      national_reference: { year: selected.year, per_capita: national.ef_consumption.per_capita, source: national.account.source, url: national.account.url },
      estimates, warnings: estimates.slice(), params: [...national.params, ...person.params]
    };
  }

  return {
    MAX_RESIDENTS,
    PERSONAL_FOOD_KEYS: PERSONAL_FOOD_KEYS.slice(),
    PERSONAL_INPUT_KEYS: PERSONAL_INPUT_KEYS.slice(),
    CITY_OPTIONS: CITY_OPTIONS.map((item) => ({ ...item, years: item.years.slice() })),
    LONG_MODE_OPTIONS,
    DEFAULT_LONG_MODE,
    LONG_TRIP_PKM,
    WATER_LEVELS,
    DEFAULT_WATER_M3,
    DEFAULT_CITY_POLICY,
    CITY_POLICY_DEFS,
    CITY_POLICY_PRESETS,
    normalizeCityPolicy,
    WATER_KWH_PER_M3,
    waterLevel,
    normalizeLongMode,
    longTravelCarbonGha,
    waterCarbonGha,
    normalizePersonal,
    personal,
    personalAdvice,
    regional,
    cityYear,
    publishedFootprint
  };
}));
