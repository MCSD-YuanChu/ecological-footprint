/* 生态足迹计算器 · 计算核心兼容 facade；具体公式位于 core/ 纯服务。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./params.js'), require('./core/land.js'), require('./core/factors.js'), require('./core/carbon.js'), require('./core/energy.js'), require('./core/bio.js'), require('./core/biocapacity.js'), require('./core/personal.js'), require('./core/regional.js'), require('./core/legacy.js'));
  } else {
    root.EF = root.EF || {};
    root.EF.calc = factory(root.EF.params, root.EF.core.land, root.EF.core.factors, root.EF.core.carbon, root.EF.core.energy, root.EF.core.bio, root.EF.core.biocapacity, root.EF.core.personal, root.EF.core.regional, root.EF.core.legacy);
  }
}(typeof self !== 'undefined' ? self : this, function (P, L, F, Carbon, Energy, Bio, BC, Personal, Regional, Legacy) {
  'use strict';
  return {
    LANDS: L.LANDS, LAND_NAMES: L.LAND_NAMES, LAND_DISPLAY_NAMES: L.LAND_DISPLAY_NAMES, LAND_DEFINITIONS: L.LAND_DEFINITIONS,
    QUICK: Personal.QUICK, QUICK_GROUPS: Personal.QUICK_GROUPS, LEGACY_ENERGY: Legacy.LEGACY_ENERGY,
    emptyLands: L.emptyLands, round: L.round, sumLands: L.sumLands, addLands: L.addLands, roundLands: L.roundLands, eqfOf: F.eqfOf,
    carbonK: Carbon.carbonK, carbonFootprint: Carbon.carbonFootprint,
    fuelCO2: Energy.fuelCO2, energyFootprint: Energy.energyFootprint,
    bioFootprint: Bio.bioFootprint, bioGhaScalar: Bio.bioGhaScalar, biocapacity: BC.biocapacity, localYieldFactor: Bio.localYieldFactor,
    regionalFootprint: Regional.regionalFootprint, regionalSensitivity: Regional.regionalSensitivity,
    quickMultipliers: Personal.quickMultipliers, foodAmounts: Personal.foodAmounts, personalInventory: Personal.personalInventory, personalFootprint: Personal.personalFootprint,
    legacyEnergyFootprint: Legacy.legacyEnergyFootprint
  };
}));