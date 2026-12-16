/* 1999 年能源地方法：与现行碳换算服务分开，供历史算例调用。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../params.js'), require('./land.js'));
  else { root.EF = root.EF || {}; root.EF.core = root.EF.core || {}; root.EF.core.legacy = factory(root.EF.params, root.EF.core.land); }
}(typeof self !== 'undefined' ? self : this, function (P, L) {
  'use strict';
  const LEGACY_ENERGY = Object.fromEntries([['rawcoal', 20.934, 55, 'carbon', 't'], ['washedcoal', 20.934, 55, 'carbon', 't'], ['coke', 28.47, 55, 'carbon', 't'], ['crude', 41.868, 71, 'carbon', 't'], ['gasoline', 43.124, 71, 'carbon', 't'], ['kerosene', 43.124, 71, 'carbon', 't'], ['diesel', 42.705, 71, 'carbon', 't'], ['fueloil', 41.868, 71, 'carbon', 't'], ['lpg', 50.2, 71, 'carbon', 't'], ['otheroil', 41.868, 71, 'carbon', 't'], ['naturalgas', 38.978, 93, 'carbon', '10^3 m3'], ['electricity', 11.84, 1000, 'built', 'kWh', true]].map(([id, ncv, coef, land, unit, perKWh]) => [id, perKWh ? { ncv, coef, land, unit, perKWh } : { ncv, coef, land, unit }]));
  function legacyEnergyFootprint(input = {}, opts = {}) {
    input = input || {}; opts = opts || {}; const eqfSet = opts.eqfSet || 'legacy-1999', byLand = L.emptyLands(), items = [], warnings = [];
    for (const id in LEGACY_ENERGY) {
      const setting = LEGACY_ENERGY[id], amount = id === 'electricity' ? input.electricity_kWh : (input.fuels || {})[id];
      if (!L.isNum(amount) || amount === 0) continue;
      const ncv = L.isNum(opts.ncvOverrides && opts.ncvOverrides[id]) ? opts.ncvOverrides[id] : setting.ncv, coef = L.isNum(opts.coefOverrides && opts.coefOverrides[id]) ? opts.coefOverrides[id] : setting.coef;
      const energyGJ = setting.perKWh ? amount * ncv / 1000 * (L.isNum(opts.electricityScale) ? opts.electricityScale : 1) : amount * ncv;
      const hectares = energyGJ / coef, eqf = P.eqf(eqfSet, setting.land === 'built' ? 'built' : 'forest');
      byLand[setting.land] += hectares * eqf; items.push({ id, amount, unit: setting.unit, ncv, coef, energy_GJ: energyGJ, ha: hectares, eqf, land: setting.land, gha: hectares * eqf });
    }
    if (opts.electricityScale && opts.electricityScale !== 1) warnings.push('电力按指定比例缩放。三明表 3 未单列电量单位，按亿千瓦时换算是对照假设。');
    return { gha_by_land: byLand, gha: L.sumLands(byLand), items, warnings, eqfSet };
  }
  return { LEGACY_ENERGY, legacyEnergyFootprint };
}));
