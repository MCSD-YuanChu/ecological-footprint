/* 可追溯环境压力指标：不引入综合评分或主观权重。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./land.js'));
  else { root.EF = root.EF || {}; root.EF.core = root.EF.core || {}; root.EF.core.pressure = factory(root.EF.core.land); }
}(typeof self !== 'undefined' ? self : this, function (L) {
  'use strict';
  function calculate({ efGha = null, bcGha = null, carbonGha = null, population = null, basis = 'production', reference = '' } = {}) {
    const validEf = L.isNum(efGha) && efGha >= 0, hasBc = L.isNum(bcGha) && bcGha >= 0, positiveBc = hasBc && bcGha > 0;
    return {
      basis, reference,
      pressure_ratio: validEf && positiveBc ? efGha / bcGha : null,
      deficit_gha: validEf && hasBc ? efGha - bcGha : null,
      deficit_per_capita: validEf && hasBc && L.isNum(population) && population > 0 ? (efGha - bcGha) / population : null,
      carbon_share: validEf && efGha > 0 && L.isNum(carbonGha) && carbonGha >= 0 ? carbonGha / efGha : null,
      status: !validEf ? 'missing-demand' : !hasBc ? 'missing-biocapacity' : (efGha > bcGha ? 'deficit' : efGha < bcGha ? 'reserve' : 'balance'),
      note: '压力倍数 = 生态足迹 ÷ 生物承载力；赤字 = 生态足迹 − 生物承载力。需求或承载力缺失时不判断供需；零承载力仅不计算倍数。'
    };
  }
  function forRegional(result, basis = result.pressure_basis || 'production') {
    const useConsumption = basis === 'consumption' && result.ef_consumption, side = useConsumption ? result.ef_consumption : result.ef_production;
    const actualBasis = basis === 'consumption' ? (useConsumption ? 'consumption' : 'production') : basis;
    const demandMissing = !side || (Array.isArray(side.missing) && side.missing.length > 0), carbon = !demandMissing && side.gha_by_land ? side.gha_by_land.carbon : null;
    const reference = result.scale === 'country' ? `${result.name || result.country || '未知账户'} ${result.year || ''} 账户承载力`.trim() : '当前区域承载力';
    return calculate({ efGha: demandMissing ? null : side.gha, bcGha: result.bc && result.bc.gha, carbonGha: carbon, population: result.population, basis: actualBasis, reference });
  }
  function forPersonal(result) {
    const missing = result.by_module?.housing?.detail?.missing, demandMissing = Array.isArray(missing) && missing.length > 0;
    return calculate({ efGha: demandMissing ? null : result.total_gha, bcGha: result.world_biocapacity_per_capita, carbonGha: demandMissing ? null : result.by_land && result.by_land.carbon && result.by_land.carbon.total_gha, population: 1, basis: 'personal', reference: '世界人均生物承载力（2025 估计）' });
  }
  return { calculate, forRegional, forPersonal };
}));
