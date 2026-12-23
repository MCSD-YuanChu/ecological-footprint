/* 地区活动强度校正：用当地与全国同类人均活动量之比，校正全国账户的分地类人均足迹；跨年代理在方法中注明；无 DOM。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../params.js'), require('./land.js'));
  else { root.EF = root.EF || {}; root.EF.core = root.EF.core || {}; root.EF.core.localIntensity = factory(root.EF.params, root.EF.core.land); }
}(typeof self !== 'undefined' ? self : this, function (P, Land) {
  'use strict';
  const COUNTY = 'county.changting.2003.', PROVINCE = 'province.fujian.2003.', CITY = 'city.longyan.2005.', NATION = 'national.2003.';
  const WEIGHT_YIELD_SET = 'legacy-1990s';
  const FOOD_ITEMS = Object.freeze(['grain', 'vegetables', 'oil', 'fruit', 'eggs', 'meat', 'poultry', 'milk', 'fish']);

  function changting2003({ nationalByLand, areas, bcFactors }) {
    const used = new Set();
    const read = (id) => {
      const value = P.value(id);
      if (!Land.isNum(value)) throw new Error(`地区强度校正缺少参数 ${id}`);
      used.add(id);
      return value;
    };
    const population = read(COUNTY + 'population');

    const meatShare = (area) => {
      const meat = read(`${PROVINCE}food.${area}.meat`), poultry = read(`${PROVINCE}food.${area}.poultry`);
      return meat / (meat + poultry);
    };
    const localFood = (area, item) => {
      if (item === 'meat') return read(`${COUNTY}food.${area}.meat_poultry`) * meatShare(area);
      if (item === 'poultry') return read(`${COUNTY}food.${area}.meat_poultry`) * (1 - meatShare(area));
      const countyId = `${COUNTY}food.${area}.${item}`;
      return read(P.get(countyId) ? countyId : `${PROVINCE}food.${area}.${item}`);
    };
    const nationalFood = (area, item) => read(`${NATION}food.${area}.${item}`);
    const demandByLand = (food, townShare) => {
      const demand = { crop: 0, grazing: 0, fishing: 0 };
      for (const item of FOOD_ITEMS) {
        const kgPerCapita = food('town', item) * townShare + food('rural', item) * (1 - townShare);
        demand[P.product(item).land] += kgPerCapita / P.yieldOf(WEIGHT_YIELD_SET, item).value;
      }
      return demand;
    };
    const townPopulation = read(COUNTY + 'population_town'), ruralPopulation = read(COUNTY + 'population_rural');
    const localDemand = demandByLand(localFood, townPopulation / (townPopulation + ruralPopulation));
    const nationalDemand = demandByLand(nationalFood, read(NATION + 'population_town') / read(NATION + 'population'));

    const electricity = read(COUNTY + 'electricity_total');
    const energyPerKWh = read(CITY + 'energy_per_gdp') / read(CITY + 'electricity_per_gdp');
    const localEnergy = electricity * energyPerKWh;
    const nationalEnergyPerCapita = read(NATION + 'energy_total') / read(NATION + 'population');
    const builtPerCapita = areas.built * bcFactors.built / population;

    const lands = {
      crop: { ratio: localDemand.crop / nationalDemand.crop, basis: 'local', method: '粮、菜、油、果、蛋的人均消费按单产折算后，与全国同年之比' },
      grazing: { ratio: localDemand.grazing / nationalDemand.grazing, basis: 'local', method: '肉、禽、奶的人均消费按单产折算后，与全国同年之比' },
      fishing: { ratio: localDemand.fishing / nationalDemand.fishing, basis: 'local', method: '水产品人均消费与全国同年之比' },
      forest: { ratio: 1, basis: 'national', method: '未取得当地木材消费量，沿用全国人均值' },
      built: { ratio: builtPerCapita / nationalByLand.built, basis: 'local', method: '当地建设用地面积 × 同年账户系数 ÷ 人口' },
      carbon: { ratio: localEnergy / population / nationalEnergyPerCapita, basis: 'local', proxyYear: 2005, method: '全县用电量按龙岩 2005 年能耗/电耗比（代理 2003 年）折成总能耗，再与全国同年人均能耗相比' }
    };
    return {
      lands,
      energy: { total_tce: localEnergy, per_capita_tce: localEnergy / population, national_per_capita_tce: nationalEnergyPerCapita },
      caveats: [
        '碳校正借用龙岩 2005 年能耗/电耗比代理 2003 年，并按全国同年人均能耗折算；未按当地水电等能源结构修正。',
        '城镇食品消费来自 50 户调查样本；缺失食品项借用福建同年城乡均值，农村肉类仅有现金购买量并按福建肉禽比例拆分。',
        '未计当地调入调出与隐含排放差异；工业用煤没有原表，由用电量推算。',
        '整体可信度低。'
      ],
      params: [...used]
    };
  }

  const REGIONS = Object.freeze({ 'changting-2003': changting2003 });

  /** 返回分地类校正倍数；没有当地活动数据的地区年份返回 null，调用方保持全国人均值 */
  function forRegion(city, year, account) {
    const estimate = REGIONS[`${city}-${year}`];
    if (!estimate) return null;
    const result = estimate(account);
    return { city, year, confidence: 'low', ...result, ratio: (land) => result.lands[land].ratio };
  }

  return { FOOD_ITEMS, WEIGHT_YIELD_SET, forRegion };
}));
