'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Simple = require('../src/core/simple.js');
const Changting = require('../src/core/changting_economy.js');

test('简略个人改进建议：对高肉类、燃油车和高用电生成高优先级建议', () => {
  const high = Simple.personal({ meat: 2.0, fish: 1.5, commute: 'gasoline', monthlyKWh: 400 });
  const tips = Simple.personalAdvice(high);
  assert.ok(tips.some((t) => t.id === 'meat' && t.priority === 'high'));
  assert.ok(tips.some((t) => t.id === 'commute-gas' && t.priority === 'high'));
  assert.ok(tips.some((t) => t.id === 'power' && t.priority === 'high'));
  const low = Simple.personal({ grain: 0.8, vegetables: 1, fruit: 1, meat: 0.5, fish: 0.5, commute: 'walk', monthlyKWh: 120 });
  assert.ok(Simple.personalAdvice(low).some((t) => t.id === 'keep'));
});

test('简略区域新增远程代步工具与家庭用水能耗折算碳足迹', () => {
  const base = Simple.regional();
  const air = Simple.regional({ personal: { longMode: 'air' } });
  const none = Simple.regional({ personal: { longMode: 'none' } });
  assert.ok(air.ef.gha > base.ef.gha, '民航长途出行应高于高铁默认');
  assert.ok(none.ef.gha < base.ef.gha, '无长途出行应低于高铁默认');
  assert.ok(air.extras.long_delta_gha_per_capita > 0);
  assert.ok(none.extras.long_delta_gha_per_capita < 0);

  const highWater = Simple.regional({ personal: { monthlyWaterM3: 30 } });
  const lowWater = Simple.regional({ personal: { monthlyWaterM3: 8 } });
  assert.ok(highWater.ef.gha > base.ef.gha, '高用水量应增加供水/污水能耗碳足迹');
  assert.ok(lowWater.ef.gha < base.ef.gha, '低用水量应减少供水/污水能耗碳足迹');
  assert.equal(Simple.waterLevel(16).id, 'medium');
});

test('长汀经济分析模块：历史序列完整、缺项显式标 null 且产业结构占比守恒', () => {
  const series = Changting.getHistorySeries();
  assert.equal(series.length, 6);
  assert.equal(series[0].year, 2000);
  assert.equal(series.at(-1).year, 2005);
  assert.equal(Changting.MODERN_STATS.year2025.county_ef_per_capita, null);
  assert.equal(Changting.MODERN_STATS.year2025.county_wan_yuan_ef, null);
  const shares = Changting.getModernSectorShares('year2025');
  assert.equal(shares.length, 3);
  assert.ok(Math.abs(shares.reduce((sum, s) => sum + s.share, 0) - 1) < 1e-9);
  assert.match(Changting.FACTOR_BASELINES.modern2025.note, /教学模拟参考基准（非官方公布值）/);
  assert.match(Changting.FACTOR_BASELINES.changting2003.label, /论文报告/);
  assert.ok(Changting.PAST_VS_NOW.length >= 5);
  assert.ok(Changting.RECOMMENDATIONS.length >= 4);
  assert.ok(Changting.FORMULAS.length >= 3);
});

test('简略个人新增远程代步方式与家庭用水档位：计入总足迹并触发对应建议', () => {
  const base = Simple.personal();
  const high = Simple.personal({ longMode: 'air', monthlyWaterM3: 30 });
  const low = Simple.personal({ longMode: 'none', monthlyWaterM3: 8 });
  assert.ok(high.total_gha > base.total_gha);
  assert.ok(low.total_gha < base.total_gha);
  const tips = Simple.personalAdvice(high);
  assert.ok(tips.some((t) => t.id === 'long-air' && t.priority === 'high'));
  assert.ok(tips.some((t) => t.id === 'water' && t.priority === 'medium'));
});

test('简略区域新增六类供需对照与生态赤字来源占比数据', () => {
  const r = Simple.regional({ year: 2023 });
  assert.equal(r.charts.supply_demand.length, 6);
  assert.ok(r.charts.deficit_share.length >= 1);
  assert.ok(Math.abs(r.charts.deficit_share.reduce((s, it) => s + it.share, 0) - 1) < 1e-6);
});

test('万元 GDP 生态足迹因素探究模型：支持 2003/2025 双基准并按敏感性降序识别最大影响因素', () => {
  const r2003 = Changting.simulateWanYuanFactors({ baseline: 'changting2003' });
  assert.equal(r2003.baseWanYuanEf, 2.58);
  assert.equal(r2003.wanYuanEf, 2.58);
  assert.equal(r2003.sensitivity.length, 4);
  assert.ok(r2003.sensitivity[0].reductionGha >= r2003.sensitivity[1].reductionGha);
  assert.equal(r2003.topFactor.id, r2003.sensitivity[0].id);

  const combo = Changting.simulateWanYuanFactors({ baseline: 'changting2003', techEfficiency: 25, tertiaryShift: 15, cleanEnergy: 35, ecoYield: 25 });
  assert.ok(combo.wanYuanEf < r2003.wanYuanEf);

  const r2025 = Changting.simulateWanYuanFactors({ baseline: 'modern2025' });
  const clean2003 = r2003.sensitivity.find((s) => s.id === 'cleanEnergy').reductionPct;
  const clean2025 = r2025.sensitivity.find((s) => s.id === 'cleanEnergy').reductionPct;
  assert.ok(clean2025 > clean2003, '现代结构下清洁能源对万元 GDP 足迹的降幅占比应显著高于 2003 农林牧阶段');
});

test('简略区域城市基础转型政策杠杆：绿电与工业节能配合生态治理可扭转三明赤字', () => {
  const base = Simple.regional({ year: 2023 });
  assert.equal(base.balance.status, 'deficit');
  const trans = Simple.regional({
    year: 2023,
    personal: { grain: 1, vegetables: 1, fruit: 1, meat: 0.5, fish: 0.5, commute: 'rail', longMode: 'rail', monthlyKWh: 187, monthlyWaterM3: 12 },
    policy: { cleanEnergyPct: 75, industrySavePct: 50, landRecyclePct: 40, ecoRestorePct: 25 }
  });
  assert.ok(trans.ef.gha < base.ef.gha);
  assert.ok(trans.bc.gha_deducted > base.bc.gha_deducted);
  assert.equal(trans.balance.status, 'surplus');
});

test('万元 GDP 模拟器监测生态赤字与超限警示', () => {
  const over = Changting.simulateWanYuanFactors({ baseline: 'changting2003', gdpGrowthPct: 40 });
  assert.equal(over.deficitStatus, 'excessive_deficit');
  assert.ok(over.simBalance > over.deficitThreshold);
  const green = Changting.simulateWanYuanFactors({ baseline: 'changting2003', techEfficiency: 45, tertiaryShift: 25, ecoYield: 35, cleanEnergy: 40 });
  assert.equal(green.deficitStatus, 'surplus');
  assert.ok(green.simBalance <= 0);
});
