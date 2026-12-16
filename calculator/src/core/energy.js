/* 燃料与能源足迹：能源边界和缺项集中在此服务。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../params.js'), require('./land.js'), require('./carbon.js'));
  else { root.EF = root.EF || {}; root.EF.core = root.EF.core || {}; root.EF.core.energy = factory(root.EF.params, root.EF.core.land, root.EF.core.carbon); }
}(typeof self !== 'undefined' ? self : this, function (P, L, Carbon) {
  'use strict';
  function fuelCO2(fuelId, amount, ov = {}) {
    ov = ov || {}; const fuel = P.fuel(fuelId); if (!fuel) throw new Error('未知燃料 ' + fuelId);
    L.reqNN(amount, fuelId);
    const ncv = L.isNum(ov.ncv) ? L.reqNN(ov.ncv, 'ncv') : fuel.ncvEntry.value, cc = L.isNum(ov.cc) ? L.reqNN(ov.cc, 'cc') : fuel.ccEntry.value, ox = L.isNum(ov.ox) ? L.reqNN(ov.ox, 'ox') : fuel.oxEntry.value;
    if (ncv === null || cc === null || ox === null) return { fuelId, name: fuel.name, amount, unit: fuel.unit, co2_t: null, missing: ncv === null ? 'ncv' : (cc === null ? 'cc' : 'ox'), ncv, cc, ox };
    const energyTJ = amount * ncv / 1000, carbonT = energyTJ * cc * ox;
    return { fuelId, name: fuel.name, amount, unit: fuel.unit, ncv, cc, ox, energy_TJ: energyTJ, carbon_t: carbonT, co2_t: carbonT * 44 / 12, missing: null };
  }
  function energyFootprint(input = {}, opts = {}) {
    input = input || {}; opts = opts || {}; const boundary = input.boundary === 'terminal' ? 'terminal' : 'primary';
    const warnings = [], byFuel = [], missing = [], fuels = input.fuels || {}; let co2 = 0, fuelsMissing = 0, electricity = null;
    if ((fuels.rawcoal > 0) + (fuels.washedcoal > 0) + (fuels.coke > 0) >= 2) warnings.push('原煤、洗精煤、焦炭同时列入：洗精煤来自原煤、焦炭来自炼焦煤，若能源平衡表未扣除转换环节，会重复计算。');
    for (const id in fuels) {
      const amount = fuels[id]; if (!L.isNum(amount) || amount === 0) continue;
      const result = fuelCO2(id, amount, { ncv: input.ncv && input.ncv[id], cc: input.cc && input.cc[id], ox: input.ox && input.ox[id] });
      if (result.co2_t === null) { missing.push(`${id}（缺 ${result.missing}）`); fuelsMissing++; } else co2 += result.co2_t;
      byFuel.push(result);
    }
    if (L.isNum(input.electricity_kWh)) {
      L.reqNN(input.electricity_kWh, 'electricity_kWh');
      if (boundary === 'primary') { if (input.electricity_kWh > 0) warnings.push('一次能源口径已含发电用燃料，电力不再单独计；本次输入的电量被忽略。'); }
      else {
        const gridFactor = L.isNum(input.gridFactor) ? L.reqNN(input.gridFactor, 'gridFactor') : P.ELECTRICITY.national.value, electricityCO2 = input.electricity_kWh * gridFactor / 1000;
        co2 += electricityCO2; electricity = { kWh: input.electricity_kWh, gridFactor, co2_t: electricityCO2 };
        if (input.electricity_kWh > 0 && (fuels.rawcoal > 0 || fuels.washedcoal > 0)) warnings.push('终端口径下化石燃料不应含发电供热用煤；若已含，会与外购电重复计算。');
      }
    } else if (boundary === 'terminal') { warnings.push('终端口径需要用电量；未提供电量时电力排放缺失。'); missing.push('electricity'); }
    const footprint = Carbon.carbonFootprint(co2, opts);
    return { boundary, co2_t: co2, gha: footprint.gha, gha_low: footprint.gha_low, gha_high: footprint.gha_high, K: footprint.K, K_low: footprint.K_low, K_high: footprint.K_high, f_ocean: footprint.f_ocean, S: footprint.S, byFuel, electricity, warnings, missing, coverage: { fuels_listed: byFuel.length, fuels_missing: fuelsMissing } };
  }
  return { fuelCO2, energyFootprint };
}));
