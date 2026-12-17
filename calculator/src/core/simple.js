/* 简略版专用估算：显式复用个人清单、国家账户和城市土地底表，无 DOM。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../params.js'), require('../classroom.js'), require('./personal.js'), require('./national.js'), require('./biocapacity.js'), require('./land.js'), require('../cases.js'));
  else { root.EF = root.EF || {}; root.EF.core = root.EF.core || {}; root.EF.core.simple = factory(root.EF.params, root.EF.classroom, root.EF.core.personal, root.EF.core.national, root.EF.core.biocapacity, root.EF.core.land, root.EF.cases); }
}(typeof self !== 'undefined' ? self : this, function (P, Classroom, Personal, National, Biocapacity, Land, Cases) {
  'use strict';
  const PERSONAL_FOOD_KEYS = ['grain', 'vegetables', 'fruit', 'meat', 'fish'];
  const PERSONAL_INPUT_KEYS = [...PERSONAL_FOOD_KEYS, 'commute', 'monthlyKWh'];
  const CITY_OPTIONS = [{ id: 'sanming', name: '三明市', years: [2020, 2023] }];
  const NATIONAL_YEAR = 2023;
  const MAX_RESIDENTS = 1e9;
  const OPTS = { eqfSet: 'nfa-2026-derived', yfSet: 'china-2026-derived', yieldSet: 'fao-2024', oceanMode: 'account' };
  const round = (value) => Land.round(value);
  const roundLands = (lands, digits) => Land.roundLands(lands, digits);
  const sumLands = (lands) => Land.sumLands(lands);
  const mapLands = (read) => Object.fromEntries(Land.LANDS.map((land) => [land, read(land)]));

  function normalizePersonal(input = {}) {
    const visible = {};
    for (const key of PERSONAL_INPUT_KEYS) if (input && input[key] !== undefined) visible[key] = input[key];
    return Classroom.normalize({ ...Classroom.DEFAULTS, ...visible, area: 'urban' });
  }

  function personal(input = {}) {
    const normalized = normalizePersonal(input);
    const inventoryInput = Classroom.toPersonalInput(normalized);
    const estimated = Personal.personalFootprint(inventoryInput, { ...OPTS, scalableShare: 0 });
    const classroom = Classroom.calculate(normalized);
    if (!Land.isNum(estimated.total_gha)) throw new Error('简略版个人估算未能生成完整结果。');
    const direct = classroom.direct_gha;
    const other = estimated.total_gha - direct;
    if (!Land.isNum(direct) || !Land.isNum(other) || other < 0) throw new Error('简略版估算分项边界无效。');
    const modules = classroom.modules.filter((item) => Land.isNum(item.gha)).map((item) => ({ id: item.id, label: item.name, gha: item.gha, share: item.gha / estimated.total_gha }));
    modules.push({ id: 'estimated-other', label: '其他消费、公共服务与未填写项（估算）', gha: round(other), share: other / estimated.total_gha });
    return {
      kind: 'simple-personal', input: normalized, total_gha: estimated.total_gha, direct_gha: direct, other_gha: round(other),
      planets: estimated.planets, overshoot_day_of_year: estimated.overshoot_day_of_year, world_biocapacity_per_capita: estimated.world_biocapacity_per_capita,
      modules, by_land: estimated.by_land,
      // 简略版未询问林产品和实际占地，这两项的 direct_gha 是固定全国参照。
      adjustable_by_land: mapLands((land) => land === 'forest' || land === 'built' ? 0 : estimated.by_land[land].direct_gha),
      national_reference: { year: NATIONAL_YEAR, per_capita: National.nationalAccount({ year: NATIONAL_YEAR }).ef_consumption.per_capita },
      estimates: [
        '食堂只调整主食、素菜、水果、畜肉和海鲜；禽肉、蛋类、奶类、食用油和糖默认采用2024年城镇居民人均量。',
        '通勤距离、上学天数、同乘人数、家庭分摊及其他能源采用详细版默认值；未询问的林产品、建设用地、消费和公共服务按中国2023年消费账户校准估算。',
        '估算值用于课堂简化展示，不是实测清单；详细版仍保留原有缺项与可追溯覆盖口径。'
      ], params: estimated.params
    };
  }

  function cityYear(city = 'sanming', year = 2020) {
    const option = CITY_OPTIONS.find((item) => item.id === city);
    if (typeof year === 'string') year = Number(year);
    if (!option || !option.years.includes(year)) throw new Error('简略版暂只提供有三明底表的2020年和2023年。');
    if (year === 2020) {
      const data = Cases.SANMING;
      return { city, name: option.name, year: 2020, population: data.population.census2020, populationSource: '2020年第七次人口普查', areas: { crop: data.land.crop, orchard: data.land.orchard, forest: data.land.forest, grazing: data.land.grazing, fishing: data.land.waterDerived, built: data.land.built }, estimatedAreas: [] };
    }
    const data = Cases.SANMING2023, fallback = Cases.SANMING.land.waterDerived;
    return { city, name: option.name, year: 2023, population: data.population, populationSource: '底表登记的2025年末常住人口（2023核算的跨年参照）', areas: { ...data.areas, fishing: Land.isNum(data.areas.fishing) ? data.areas.fishing : fallback }, estimatedAreas: Land.isNum(data.areas.fishing) ? [] : ['fishing'] };
  }

  const defaultPersonal = personal();
  const national = National.nationalAccount({ year: NATIONAL_YEAR });
  const nationalByLand = national.ef_consumption.percapita_by_land;
  const referenceAdjustable = mapLands((land) => Math.min(defaultPersonal.adjustable_by_land[land], nationalByLand[land]));
  const basePerCapita = mapLands((land) => nationalByLand[land] - referenceAdjustable[land]);

  function regional(input = {}) {
    const selected = cityYear(input.city, input.year);
    const residents = input.residents === undefined ? selected.population : input.residents;
    if (!Number.isInteger(residents) || residents <= 0 || residents > MAX_RESIDENTS) throw new Error(`核算人数必须是不超过 ${MAX_RESIDENTS} 的正整数。`);
    const person = personal(input.personal || {});
    const adjustablePerCapita = mapLands((land) => referenceAdjustable[land] === 0 ? 0 : referenceAdjustable[land] * person.adjustable_by_land[land] / defaultPersonal.adjustable_by_land[land]);
    const percapitaByLand = mapLands((land) => basePerCapita[land] + adjustablePerCapita[land]);
    const baseByLand = mapLands((land) => basePerCapita[land] * residents);
    const adjustableByLand = mapLands((land) => adjustablePerCapita[land] * residents);
    const efByLand = mapLands((land) => percapitaByLand[land] * residents);
    const bc = Biocapacity.biocapacity(selected.areas, { ...OPTS, population: residents });
    if (bc.gha_total === null) throw new Error('简略版土地底表不完整，无法判断赤字或盈余。');
    const efTotal = sumLands(efByLand), bcDeducted = bc.gha_total * 0.88, balance = efTotal - bcDeducted;
    const estimates = [
      '城市基础部分采用中国2023年国家消费账户扣除个人可调份额后的人均估值，并按核算人数放大；不是该市当年工业或电力实测清单。',
      '林产品和建设用地固定计入城市基础；个人可调部分按简略版个人清单相对默认值的变化缩放国家账户其余地类的可调份额，默认设置回到中国2023年人均消费账户。',
      '承载力使用所选城市土地底表和当前均衡/产量因子；赤字或盈余按扣除12%生物多样性保护面积后的承载力判断。'
    ];
    if (selected.year === 2023) estimates.push(`底表人口采用${selected.populationSource}，本次按 ${residents} 人核算。`);
    if (selected.estimatedAreas.includes('fishing')) estimates.push('2023年水域面积缺失，使用三明2020年底表水域面积估算，已在结果中显式标记。');
    return {
      kind: 'simple-regional', scale: 'city', presentation: { period: 'year' }, city: selected.city, name: selected.name, year: selected.year, residents,
      population: residents, population_reference: { value: selected.population, source: selected.populationSource },
      base: { label: '城市基础与未单独调整部分（估算）', gha_by_land: roundLands(baseByLand), gha: round(sumLands(baseByLand)), percapita_by_land: roundLands(basePerCapita, 8), per_capita: round(sumLands(basePerCapita)) },
      personal: { label: '个人可调部分（按人数放大）', input: person.input, gha_by_land: roundLands(adjustableByLand), gha: round(sumLands(adjustableByLand)), percapita_by_land: roundLands(adjustablePerCapita, 8), per_capita: round(sumLands(adjustablePerCapita)) },
      ef: { gha_by_land: roundLands(efByLand), gha: round(efTotal), percapita_by_land: roundLands(percapitaByLand, 8), per_capita: round(efTotal / residents) },
      bc: { gha_by_land: bc.gha_by_land, gha: round(bc.gha_total), gha_deducted: round(bcDeducted), per_capita: round(bc.gha_per_capita), per_capita_deducted: round(bc.gha_per_capita_deducted), carbon_supply: 'not_applicable', estimatedAreas: selected.estimatedAreas.slice() },
      balance: { status: balance > 0 ? 'deficit' : 'surplus', value_gha: round(balance), value_per_capita: round(balance / residents), absolute_gha: round(Math.abs(balance)), deducted: true, without_deduction_gha: round(efTotal - bc.gha_total) },
      charts: {
        bio: ['crop', 'forest', 'grazing', 'fishing'].map((land) => ({ land, label: Land.LAND_DISPLAY_NAMES[land], value: round(efByLand[land]) })),
        energy: [{ land: 'carbon', label: '能源与隐含碳', value: round(efByLand.carbon) }],
        land: Land.LAND5.map((land) => ({ land, label: Land.LAND_DISPLAY_NAMES[land], value: bc.gha_by_land[land] }))
      },
      national_reference: { year: NATIONAL_YEAR, per_capita: national.ef_consumption.per_capita, source: national.account.source, url: national.account.url },
      estimates, warnings: estimates.slice(), params: [...national.params, ...person.params]
    };
  }

  return { MAX_RESIDENTS, PERSONAL_FOOD_KEYS: PERSONAL_FOOD_KEYS.slice(), PERSONAL_INPUT_KEYS: PERSONAL_INPUT_KEYS.slice(), CITY_OPTIONS: CITY_OPTIONS.map((item) => ({ ...item, years: item.years.slice() })), normalizePersonal, personal, regional, cityYear };
}));
