/* 城市生产/消费核算与敏感性；公开结果只含可序列化业务字段。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../params.js'), require('./land.js'), require('./factors.js'), require('./carbon.js'), require('./energy.js'), require('./bio.js'), require('./biocapacity.js'));
  else { root.EF = root.EF || {}; root.EF.core = root.EF.core || {}; root.EF.core.regional = factory(root.EF.params, root.EF.core.land, root.EF.core.factors, root.EF.core.carbon, root.EF.core.energy, root.EF.core.bio, root.EF.core.biocapacity); }
}(typeof self !== 'undefined' ? self : this, function (P, L, F, Carbon, Energy, Bio, BC) {
  'use strict';
  const snapCache = Object.create(null);
  const cachedSnap = (key, ids) => { if (!snapCache[key]) snapCache[key] = P.snapshot(ids); return snapCache[key].map((item) => ({ ...item })); };
  function evaluateRegional(input = {}, opts = {}) {
    input = input || {}; opts = opts || {}; const population = L.reqPos(input.population, 'population'), eqfSet = opts.eqfSet || 'nfa-2026-derived', yfSet = opts.yfSet || 'china-2026-derived', yieldSet = opts.yieldSet || 'fao-2024', scale = F.scaleOf(opts);
    const bioOpts = { eqfSet, yieldSet, yieldOverrides: opts.yieldOverrides, eqfScale: scale };
    const bio = Bio.bioFootprint(input.bio || [], bioOpts), energy = Energy.energyFootprint(input.energy || {}, opts);
    const builtFactor = F.bcFactor(yfSet, opts, 'built'), builtHa = L.isNum(input.builtUp_ha) ? L.reqNN(input.builtUp_ha, 'builtUp_ha') : null;
    const productionMissing = [...bio.missing, ...energy.missing];
    if (!input.bio?.length) productionMissing.push('bio');
    if (energy.boundary === 'primary' && !Object.values(input.energy?.fuels || {}).some(L.isNum)) productionMissing.push('fuels');
    const production = { ...bio.gha_by_land, carbon: bio.gha_by_land.carbon + energy.gha };
    if (builtHa !== null) production.built += builtHa * builtFactor; else productionMissing.push('builtUp_ha');
    const warnings = new Set([...bio.warnings, ...energy.warnings]), tradeMissing = [], yields = new Map();
    const collectYields = (items) => {
      for (const item of items) {
        if (yields.has(item.product)) continue;
        const entry = L.isNum(opts.yieldOverrides?.[item.product]) ? { id: `yield.override.${item.product}`, value: item.yield, unit: item.unit + '/hm2', dataYear: null, source: '用户手动指定', url: '', confidence: 'low' } : { ...P.yieldOf(yieldSet, item.product).entry };
        yields.set(item.product, entry);
      }
    };
    collectYields(bio.items); let consumption = null;
    if (input.bioImports?.length || input.bioExports?.length) {
      const trade = (key) => {
        const flows = Bio.bioFootprint(input[key], bioOpts); collectYields(flows.items);
        for (const warning of flows.warnings) warnings.add(warning);
        for (const missing of flows.missing) tradeMissing.push(`${key}.${missing}`);
        return flows.gha_by_land;
      };
      const imports = trade('bioImports'), exports = trade('bioExports');
      if (!tradeMissing.length) {
        consumption = L.addLands(L.addLands(production, imports), exports, -1);
        warnings.add('消费口径只调整了生物资源项，能源与隐含碳的调入调出未调整，不能称为完整消费足迹。');
      }
    }
    const bc = BC.biocapacity(input.areas || {}, { eqfSet, yfSet, eqfScale: scale, population });
    const canCompare = bc.gha_total !== null && !productionMissing.length, efTotal = L.sumLands(production), efcTotal = consumption ? L.sumLands(consumption) : null, carbonShare = efTotal > 0 ? production.carbon / efTotal : null;
    const out = {
      name: input.name || '', year: input.year || null, population, boundary: consumption ? 'production+consumption' : 'production',
      ef_production: { missing: productionMissing, gha_by_land: L.roundLands(production), gha: L.round(efTotal), per_capita: L.round(efTotal / population) },
      ef_consumption: consumption ? { missing: [...productionMissing], gha_by_land: L.roundLands(consumption), gha: L.round(efcTotal), per_capita: L.round(efcTotal / population) } : null,
      bc: { known_gha: L.round(bc.known_gha), missing: bc.missing, gha_by_land: L.roundLands(bc.gha_by_land), gha: L.round(bc.gha_total), per_capita: L.round(bc.gha_per_capita), per_capita_deducted: L.round(bc.gha_per_capita_deducted), factor_by_land: bc.factor_by_land, carbon_supply: 'not_applicable' },
      deficit_per_capita: !canCompare ? null : L.round(efTotal / population - bc.gha_per_capita), deficit_per_capita_deducted: !canCompare ? null : L.round(efTotal / population - bc.gha_per_capita_deducted),
      carbon_share: carbonShare === null ? null : L.round(carbonShare),
      carbon: { co2_t: L.round(energy.co2_t), K: L.round(energy.K), K_low: L.round(energy.K_low), K_high: L.round(energy.K_high), gha: L.round(energy.gha), gha_low: L.round(energy.gha_low), gha_high: L.round(energy.gha_high) },
      bio_items: bio.items, energy_detail: energy, coverage: { bio_items: bio.items.length, fuels: energy.byFuel.length, missing: productionMissing.concat(bc.missing, tradeMissing) },
      warnings: [...warnings], eqfSet, yfSet, yieldSet,
      params: [...yields.values(), ...cachedSnap(`r|${eqfSet}|${yfSet}`, [...L.LAND5.map((land) => `eqf.${eqfSet}.${land}`), ...['crop', 'forest', 'grazing', 'fishing'].map((land) => `yf.${yfSet}.${land}`), 'carbon.S', 'carbon.S.low', 'carbon.S.high', 'carbon.ocean.account', 'carbon.ocean.anthro'])]
    };
    const raw = { efTotal, bcTotal: bc.gha_total, carbonGha: energy.gha, builtGha: builtHa !== null ? builtHa * builtFactor : 0, co2_t: energy.co2_t };
    /* 旧属性测试/调用方的只读兼容出口；本模块内部不读取它。 */
    Object.defineProperty(out, '_raw', { value: raw, enumerable: false });
    return { out, raw };
  }
  function regionalFootprint(input = {}, opts = {}) { return evaluateRegional(input, opts).out; }
  function regionalSensitivity(input, opts = {}) {
    const evaluated = evaluateRegional(input, opts), base = evaluated.out, { efTotal, bcTotal, carbonGha, builtGha, co2_t } = evaluated.raw;
    const population = base.population, nonCarbon = efTotal - carbonGha, scale = F.scaleOf(opts), areas = input.areas || {};
    const row = (label, ef, bc, carbon, p = population) => ({ label, ef_per_capita: L.round(ef / p), carbon_share: ef > 0 ? L.round(carbon / ef) : null, bc_per_capita: bc === null ? null : L.round(bc / p), bc_deducted: bc === null ? null : L.round(bc * 0.88 / p), deficit: bc === null || base.ef_production.missing.length ? null : L.round((ef - bc * 0.88) / p) });
    const kAnthro = Carbon.carbonK({ ...opts, oceanMode: 'anthro' }).K;
    const bioLegacy = Bio.bioGhaScalar(input.bio, base.eqfSet, 'legacy-1990s', opts.yieldOverrides, scale);
    const legacyOpts = { ...opts, eqfSet: 'legacy-1999', yfSet: 'italy-1999' }, carbon1999 = co2_t * Carbon.carbonK(legacyOpts).K;
    const bio1999 = Bio.bioGhaScalar(input.bio, 'legacy-1999', base.yieldSet, opts.yieldOverrides, scale);
    const built1999 = L.isNum(input.builtUp_ha) ? input.builtUp_ha * F.bcFactor('italy-1999', legacyOpts, 'built') : 0;
    const bc1999 = BC.biocapacity(areas, legacyOpts).gha_total;
    return { base, rows: [
      { label: '基准', ef_per_capita: base.ef_production.per_capita, bc_per_capita: base.bc.per_capita, bc_deducted: base.bc.per_capita_deducted, deficit: base.deficit_per_capita_deducted, carbon_share: base.carbon_share },
      row('均衡因子 −10%', efTotal * 0.9, bcTotal === null ? null : bcTotal * 0.9, carbonGha * 0.9),
      row('均衡因子 +10%', efTotal * 1.1, bcTotal === null ? null : bcTotal * 1.1, carbonGha * 1.1),
      row('森林固碳率取上界 1.10（碳足迹最小）', nonCarbon + base.energy_detail.gha_low, bcTotal, base.energy_detail.gha_low),
      row('森林固碳率取下界 0.36（碳足迹最大）', nonCarbon + base.energy_detail.gha_high, bcTotal, base.energy_detail.gha_high),
      row('海洋吸收份额改用人为排放口径', nonCarbon + co2_t * kAnthro, bcTotal, co2_t * kAnthro),
      row('世界单产改用 1990 年代旧值', bioLegacy + builtGha + carbonGha, bcTotal, carbonGha),
      row('均衡因子改用 1999 年意大利算例', bio1999 + built1999 + carbon1999, bc1999, carbon1999),
      row('人口 +5%', efTotal, bcTotal, carbonGha, population * 1.05),
      row('人口 −5%', efTotal, bcTotal, carbonGha, population * 0.95)
    ] };
  }
  return { regionalFootprint, regionalSensitivity };
}));
