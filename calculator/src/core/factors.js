/* 参数因子访问：由 params 服务显式注入。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../params.js'), require('./land.js'));
  else { root.EF = root.EF || {}; root.EF.core = root.EF.core || {}; root.EF.core.factors = factory(root.EF.params, root.EF.core.land); }
}(typeof self !== 'undefined' ? self : this, function (P, L) {
  'use strict';
  const scaleOf = (o) => (o && o.eqfScale != null ? L.reqPos(o.eqfScale, 'eqfScale') : 1);
  const eqfOf = (o, land) => { const value = P.eqf((o && o.eqfSet) || 'nfa-2026-derived', land); return value === null ? null : value * scaleOf(o); };
  const bcFactor = (yfSet, o, land) => {
    if (o && o.bcFactorOverrides) {
      const value = o.bcFactorOverrides[land];
      if (!L.isNum(value) || value <= 0) throw new Error(`同年账户综合承载力系数缺少 ${land}`);
      return value * scaleOf(o);
    }
    const yf = P.yf(yfSet, land); if (yf === null) throw new Error(`产量因子集 ${yfSet} 缺少 ${land}`);
    if (yfSet === 'account-gha-per-ha') return yf * scaleOf(o);
    const eqf = eqfOf(o, land === 'built' ? 'crop' : land);
    if (eqf === null) throw new Error(`均衡因子集 ${(o && o.eqfSet) || 'nfa-2026-derived'} 缺少 ${land}`);
    return yf * eqf;
  };
  return { scaleOf, eqfOf, bcFactor };
}));
