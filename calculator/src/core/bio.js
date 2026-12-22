/* 生物资源、世界单产与本地产量因子。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../params.js'), require('./land.js'), require('./factors.js'));
  else { root.EF = root.EF || {}; root.EF.core = root.EF.core || {}; root.EF.core.bio = factory(root.EF.params, root.EF.core.land, root.EF.core.factors); }
}(typeof self !== 'undefined' ? self : this, function (P, L, F) {
  'use strict';
  function bioFootprint(items, opts = {}) {
    opts = opts || {}; const eqfSet = opts.eqfSet || 'nfa-2026-derived', yieldSet = opts.yieldSet || 'fao-2024', overrides = opts.yieldOverrides;
    const ha = L.emptyLands(), gha = L.emptyLands(), output = [], warnings = [], missing = [], incompleteLands = new Set();
    for (let i = 0, n = items ? items.length : 0; i < n; i++) {
      const item = items[i], product = P.product(item.product); if (!product) throw new Error('未知产品 ' + item.product);
      if (!L.isNum(item.amount)) { missing.push(item.product); incompleteLands.add(product.land); continue; }
      L.reqNN(item.amount, item.product);
      const y = overrides && L.isNum(overrides[item.product]) ? { value: L.reqPos(overrides[item.product], 'yieldOverrides.' + item.product), fallback: false } : P.yieldOf(yieldSet, item.product);
      if (item.amount === 0) {
        const eqf = F.eqfOf(opts, product.land);
        output.push({ product: item.product, name: product.name, amount: 0, unit: product.unit, yield: y && L.isNum(y.value) ? y.value : null, yieldFallback: false, land: product.land, eqf, ha: 0, gha: 0 });
        continue;
      }
      if (!y || y.value === null || (y.fallback && yieldSet !== 'legacy-1990s')) { missing.push(item.product + '（缺世界平均单产）'); incompleteLands.add(product.land); continue; }
      const eqf = F.eqfOf(opts, product.land); if (eqf === null) throw new Error(`均衡因子集 ${eqfSet} 缺少 ${product.land}`);
      const hectares = item.amount / y.value, globalHectares = hectares * eqf;
      ha[product.land] += hectares; gha[product.land] += globalHectares;
      if (y.entry && y.entry.id === 'yield.fao-2024.sugar') warnings.push(y.entry.note);
      output.push({ product: item.product, name: product.name, amount: item.amount, unit: product.unit, yield: y.value, yieldFallback: !!y.fallback, land: product.land, eqf, ha: hectares, gha: globalHectares });
    }
    const knownTotal = L.sumLands(gha), completeGha = Object.fromEntries(L.LANDS.map((land) => [land, incompleteLands.has(land) ? null : gha[land]]));
    return { ha_by_land: ha, gha_by_land: completeGha, known_gha_by_land: gha, gha: missing.length ? null : knownTotal, known_gha: knownTotal, complete: missing.length === 0, items: output, warnings, missing, missingLands: [...incompleteLands], eqfSet, yieldSet };
  }
  function bioGhaScalar(items, eqfSet, yieldSet, overrides, scale) {
    let sum = 0;
    for (let i = 0, n = items ? items.length : 0; i < n; i++) {
      const item = items[i]; if (!L.isNum(item.amount)) continue;
      const product = P.product(item.product), info = overrides && L.isNum(overrides[item.product]) ? null : P.yieldOf(yieldSet, item.product), yieldValue = overrides && L.isNum(overrides[item.product]) ? overrides[item.product] : (info || {}).value;
      if (info && info.fallback && yieldSet !== 'legacy-1990s') continue;
      if (yieldValue != null) sum += (item.amount / yieldValue) * P.eqf(eqfSet, product.land) * scale;
    }
    return sum;
  }
  function localYieldFactor(products) {
    let need = 0, have = 0; const used = [];
    for (let i = 0, n = products ? products.length : 0; i < n; i++) {
      const p = products[i];
      if (!p || !L.isNum(p.p_t) || p.p_t < 0 || !L.isNum(p.y_world) || !L.isNum(p.y_local) || p.y_world <= 0 || p.y_local <= 0) continue;
      need += p.p_t / p.y_world; have += p.p_t / p.y_local; used.push(p);
    }
    return have === 0 ? { yf: null, products: used, note: '缺少可用的本地单产或世界单产。' } : { yf: need / have, products: used, need_world_ha: need, local_ha: have, note: 'YF = Σ(Pi/Y世界i) ÷ Σ(Pi/Y本地i)（邱寿丰、朱远 2012 的做法）。' };
  }
  return { bioFootprint, bioGhaScalar, localYieldFactor };
}));
