/* 碳换算服务：缓存只保存内部不可变结果。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../params.js'), require('./land.js'), require('./factors.js'));
  else { root.EF = root.EF || {}; root.EF.core = root.EF.core || {}; root.EF.core.carbon = factory(root.EF.params, root.EF.core.land, root.EF.core.factors); }
}(typeof self !== 'undefined' ? self : this, function (P, L, F) {
  'use strict';
  const K_NOTE = 'K = (12/44) × (1 − f_ocean) × EQF_forest / S；区间只传播森林固碳率 S 的不确定性（0.36—1.10 tC/hm2·年），不是完整置信区间，也不是 2026 版官方系数。';
  const cache = Object.create(null);
  function carbonK(opts = {}) {
    opts = opts || {}; const eqfSet = opts.eqfSet || 'nfa-2026-derived', oceanMode = opts.oceanMode === 'anthro' ? 'anthro' : 'account';
    const scale = F.scaleOf(opts), S = L.isNum(opts.S) ? L.reqPos(opts.S, 'S') : P.CARBON.S.value;
    const key = `${eqfSet}|${oceanMode}|${S}|${scale}`;
    if (cache[key]) return { ...cache[key] };
    const eqfForest = F.eqfOf({ eqfSet, eqfScale: scale }, 'forest');
    if (eqfForest === null) throw new Error(`均衡因子集 ${eqfSet} 缺少林地取值`);
    const fOcean = oceanMode === 'anthro' ? P.CARBON.oceanAnthro.value : P.CARBON.oceanAccount.value, c = (12 / 44) * (1 - fOcean) * eqfForest;
    const out = Object.freeze({ K: c / S, K_low: c / P.CARBON.Shigh.value, K_high: c / P.CARBON.Slow.value, f_ocean: fOcean, S, eqf_forest: eqfForest, eqfSet, oceanMode, note: K_NOTE });
    cache[key] = out; return { ...out };
  }
  function carbonFootprint(co2t, opts) {
    L.reqNum(co2t, 'co2_t'); const k = carbonK(opts), a = co2t * k.K_low, b = co2t * k.K_high;
    return { co2_t: co2t, forest_ha: co2t * (12 / 44) * (1 - k.f_ocean) / k.S, gha: co2t * k.K, gha_low: Math.min(a, b), gha_high: Math.max(a, b), K: k.K, K_low: k.K_low, K_high: k.K_high, f_ocean: k.f_ocean, S: k.S, eqf_forest: k.eqf_forest, note: k.note };
  }
  return { carbonK, carbonFootprint };
}));
