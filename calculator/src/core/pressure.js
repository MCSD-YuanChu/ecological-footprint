/* 可追溯环境压力指标：不引入综合评分或主观权重。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./land.js'));
  else { root.EF = root.EF || {}; root.EF.core = root.EF.core || {}; root.EF.core.pressure = factory(root.EF.core.land); }
}(typeof self !== 'undefined' ? self : this, function (L) {
  'use strict';
  function calculate({ efGha = null, bcGha = null, carbonGha = null, population = null, basis = 'production', reference = '' } = {}) {
    const validEf = L.isNum(efGha) && efGha >= 0, validBc = L.isNum(bcGha) && bcGha > 0;
    return {
      basis, reference,
      pressure_ratio: validEf && validBc ? efGha / bcGha : null,
      deficit_gha: validEf && validBc ? efGha - bcGha : null,
      deficit_per_capita: validEf && validBc && L.isNum(population) && population > 0 ? (efGha - bcGha) / population : null,
      carbon_share: validEf && efGha > 0 && L.isNum(carbonGha) ? carbonGha / efGha : null,
      status: !validEf ? 'missing-demand' : !validBc ? 'missing-biocapacity' : (efGha > bcGha ? 'deficit' : 'reserve'),
      note: '压力倍数 = 生态足迹 ÷ 生物承载力；赤字 = 生态足迹 − 生物承载力。缺项或零承载力不计算倍数。'
    };
  }
  function forRegional(result, basis = 'production') {
    const side = basis === 'consumption' && result.ef_consumption ? result.ef_consumption : result.ef_production;
    const carbon = side && side.gha_by_land ? side.gha_by_land.carbon : null;
    return calculate({ efGha: side && side.gha, bcGha: result.bc && result.bc.gha, carbonGha: carbon, population: result.population, basis, reference: result.scale === 'country' ? '中国 2023 国家账户承载力' : '当前区域承载力' });
  }
  function forPersonal(result) { return calculate({ efGha: result.total_gha, bcGha: result.world_biocapacity_per_capita, carbonGha: result.by_land && result.by_land.carbon && result.by_land.carbon.total_gha, population: 1, basis: 'personal', reference: '世界人均生物承载力（2025 估计）' }); }
  return { calculate, forRegional, forPersonal };
}));
