/* 生态足迹计算器 · 计算核心（calc.js，纯函数、无 DOM 依赖） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./params.js'));
  else { root.EF = root.EF || {}; root.EF.calc = factory(root.EF.params); }
}(typeof self !== 'undefined' ? self : this, function (P) {
  'use strict';

  const LANDS = ['crop', 'forest', 'grazing', 'fishing', 'built', 'carbon'], LAND5 = LANDS.slice(0, 5);
  const LAND_NAMES = { crop: '耕地', forest: '林地', grazing: '草地', fishing: '渔场/内陆水域', built: '建设用地', carbon: '碳吸收地' };
  const K_NOTE = 'K = (12/44) × (1 − f_ocean) × EQF_forest / S；区间只传播森林固碳率 S 的不确定性（0.36—1.10 tC/hm2·年），不是完整置信区间，也不是 2026 版官方系数。';
  const POW10 = [1, 10, 100, 1e3, 1e4, 1e5, 1e6];

  const isNum = (x) => typeof x === 'number' && isFinite(x);
  const reqNum = (x, n) => { if (!isNum(x)) throw new Error(`参数 ${n} 必须是数字`); return x; };
  const reqPos = (x, n) => { reqNum(x, n); if (x <= 0) throw new Error(`参数 ${n} 必须大于 0`); return x; };
  const reqNN = (x, n) => { reqNum(x, n); if (x < 0) throw new Error(`参数 ${n} 不能小于 0`); return x; };
  const r = (x, n) => { if (!isNum(x)) return x; const f = n === undefined ? 1e4 : (POW10[n] || Math.pow(10, n)); return Math.round(x * f) / f; };
  const emptyLands = () => ({ crop: 0, forest: 0, grazing: 0, fishing: 0, built: 0, carbon: 0 });
  const sumLands = (a) => (a.crop || 0) + (a.forest || 0) + (a.grazing || 0) + (a.fishing || 0) + (a.built || 0) + (a.carbon || 0);
  const addLands = (a, b, k = 1) => ({ crop: (a.crop || 0) + (b.crop || 0) * k, forest: (a.forest || 0) + (b.forest || 0) * k, grazing: (a.grazing || 0) + (b.grazing || 0) * k, fishing: (a.fishing || 0) + (b.fishing || 0) * k, built: (a.built || 0) + (b.built || 0) * k, carbon: (a.carbon || 0) + (b.carbon || 0) * k });
  const roundLands = (a, n) => ({ crop: r(a.crop, n), forest: r(a.forest, n), grazing: r(a.grazing, n), fishing: r(a.fishing, n), built: r(a.built, n), carbon: r(a.carbon, n) });
  const scaleOf = (o) => (o && o.eqfScale != null ? reqPos(o.eqfScale, 'eqfScale') : 1);
  const eqfOf = (o, l) => { const v = P.eqf((o && o.eqfSet) || 'nfa-2026-derived', l); return v === null ? null : v * scaleOf(o); };
  const bcFactor = (yfSet, o, l) => {
    const yfv = P.yf(yfSet, l); if (yfv === null) throw new Error(`产量因子集 ${yfSet} 缺少 ${l}`);
    if (yfSet === 'account-gha-per-ha') return yfv * scaleOf(o);
    const e = eqfOf(o, l === 'built' ? 'crop' : l); if (e === null) throw new Error(`均衡因子集 ${(o && o.eqfSet) || 'nfa-2026-derived'} 缺少 ${l}`);
    return yfv * e;
  };

  // 1. 碳换算
  const kCache = Object.create(null);
  function carbonK(opts = {}) {
    opts = opts || {};
    const eqfSet = opts.eqfSet || 'nfa-2026-derived', oceanMode = opts.oceanMode === 'anthro' ? 'anthro' : 'account';
    const scale = scaleOf(opts), S = isNum(opts.S) ? reqPos(opts.S, 'S') : P.CARBON.S.value;
    const key = `${eqfSet}|${oceanMode}|${S}|${scale}`;
    if (kCache[key]) return { ...kCache[key] };
    const eqf_forest = eqfOf({ eqfSet, eqfScale: scale }, 'forest');
    if (eqf_forest === null) throw new Error(`均衡因子集 ${eqfSet} 缺少林地取值`);
    const f_ocean = oceanMode === 'anthro' ? P.CARBON.oceanAnthro.value : P.CARBON.oceanAccount.value, c = (12 / 44) * (1 - f_ocean) * eqf_forest;
    const out = { K: c / S, K_low: c / P.CARBON.Shigh.value, K_high: c / P.CARBON.Slow.value, f_ocean, S, eqf_forest, eqfSet, oceanMode, note: K_NOTE };
    kCache[key] = out;
    return { ...out };
  }
  function carbonFootprint(co2_t, opts) {
    reqNum(co2_t, 'co2_t');
    const k = carbonK(opts), a = co2_t * k.K_low, b = co2_t * k.K_high;
    return { co2_t, forest_ha: co2_t * (12 / 44) * (1 - k.f_ocean) / k.S, gha: co2_t * k.K, gha_low: a <= b ? a : b, gha_high: a <= b ? b : a, K: k.K, K_low: k.K_low, K_high: k.K_high, f_ocean: k.f_ocean, S: k.S, eqf_forest: k.eqf_forest, note: k.note };
  }

  // 2. 燃料与能源足迹
  function fuelCO2(fuelId, amount, ov = {}) {
    ov = ov || {};
    const f = P.fuel(fuelId); if (!f) throw new Error('未知燃料 ' + fuelId);
    reqNN(amount, fuelId);
    const ncv = isNum(ov.ncv) ? reqNN(ov.ncv, 'ncv') : f.ncvEntry.value, cc = isNum(ov.cc) ? reqNN(ov.cc, 'cc') : f.ccEntry.value, ox = isNum(ov.ox) ? reqNN(ov.ox, 'ox') : f.oxEntry.value;
    if (ncv === null || cc === null || ox === null) return { fuelId, name: f.name, amount, unit: f.unit, co2_t: null, missing: ncv === null ? 'ncv' : (cc === null ? 'cc' : 'ox'), ncv, cc, ox };
    const energy_TJ = amount * ncv / 1000, carbon_t = energy_TJ * cc * ox;
    return { fuelId, name: f.name, amount, unit: f.unit, ncv, cc, ox, energy_TJ, carbon_t, co2_t: carbon_t * 44 / 12, missing: null };
  }
  function energyFootprint(input = {}, opts = {}) {
    input = input || {}; opts = opts || {};
    const boundary = input.boundary === 'terminal' ? 'terminal' : 'primary';
    const warnings = [], byFuel = [], missing = [], fuels = input.fuels || {};
    let co2 = 0, fuelsMissing = 0, electricity = null;
    if ((fuels.rawcoal > 0) + (fuels.washedcoal > 0) + (fuels.coke > 0) >= 2) warnings.push('原煤、洗精煤、焦炭同时列入：洗精煤来自原煤、焦炭来自炼焦煤，若能源平衡表未扣除转换环节，会重复计算。');
    for (const id in fuels) {
      const amt = fuels[id]; if (!isNum(amt) || amt === 0) continue;
      const res = fuelCO2(id, amt, { ncv: input.ncv && input.ncv[id], cc: input.cc && input.cc[id], ox: input.ox && input.ox[id] });
      if (res.co2_t === null) { missing.push(`${id}（缺 ${res.missing}）`); fuelsMissing++; } else co2 += res.co2_t;
      byFuel.push(res);
    }
    if (isNum(input.electricity_kWh)) {
      reqNN(input.electricity_kWh, 'electricity_kWh');
      if (boundary === 'primary') { if (input.electricity_kWh > 0) warnings.push('一次能源口径已含发电用燃料，电力不再单独计；本次输入的电量被忽略。'); }
      else {
        const gf = isNum(input.gridFactor) ? reqNN(input.gridFactor, 'gridFactor') : P.ELECTRICITY.national.value, elecCO2 = input.electricity_kWh * gf / 1000;
        co2 += elecCO2; electricity = { kWh: input.electricity_kWh, gridFactor: gf, co2_t: elecCO2 };
        if (input.electricity_kWh > 0 && (fuels.rawcoal > 0 || fuels.washedcoal > 0)) warnings.push('终端口径下化石燃料不应含发电供热用煤；若已含，会与外购电重复计算。');
      }
    } else if (boundary === 'terminal') { warnings.push('终端口径需要用电量；未提供电量时电力排放缺失。'); missing.push('electricity'); }
    const cf = carbonFootprint(co2, opts);
    return { boundary, co2_t: co2, gha: cf.gha, gha_low: cf.gha_low, gha_high: cf.gha_high, K: cf.K, K_low: cf.K_low, K_high: cf.K_high, f_ocean: cf.f_ocean, S: cf.S, byFuel, electricity, warnings, missing, coverage: { fuels_listed: byFuel.length, fuels_missing: fuelsMissing } };
  }

  // 3. 生物资源、承载力与本地产量因子
  function bioFootprint(items, opts = {}) {
    opts = opts || {};
    const eqfSet = opts.eqfSet || 'nfa-2026-derived', yieldSet = opts.yieldSet || 'fao-2024', ov = opts.yieldOverrides;
    const ha = emptyLands(), gha = emptyLands(), out = [], warnings = [], missing = [];
    for (let i = 0, n = items ? items.length : 0; i < n; i++) {
      const it = items[i], prod = P.product(it.product); if (!prod) throw new Error('未知产品 ' + it.product);
      if (!isNum(it.amount)) { missing.push(it.product); continue; }
      reqNN(it.amount, it.product);
      const y = ov && isNum(ov[it.product]) ? { value: reqPos(ov[it.product], 'yieldOverrides.' + it.product), fallback: false } : P.yieldOf(yieldSet, it.product);
      if (!y || y.value === null) { missing.push(it.product + '（缺世界平均单产）'); continue; }
      const eqf = eqfOf(opts, prod.land); if (eqf === null) throw new Error(`均衡因子集 ${eqfSet} 缺少 ${prod.land}`);
      const h = it.amount / y.value, g = h * eqf;
      ha[prod.land] += h; gha[prod.land] += g;
      if (y.fallback) warnings.push(`${prod.name}：2024 年无公开统一单产，沿用 1990 年代旧值 ${y.value} ${prod.unit}/hm2。`);
      if (y.entry && y.entry.id === 'yield.fao-2024.sugar') warnings.push(y.entry.note);
      out.push({ product: it.product, name: prod.name, amount: it.amount, unit: prod.unit, yield: y.value, yieldFallback: !!y.fallback, land: prod.land, eqf, ha: h, gha: g });
    }
    return { ha_by_land: ha, gha_by_land: gha, gha: sumLands(gha), items: out, warnings, missing, eqfSet, yieldSet };
  }
  function bioGhaScalar(items, eqfSet, yieldSet, ov, scale) {
    let sum = 0;
    for (let i = 0, n = items ? items.length : 0; i < n; i++) {
      const it = items[i]; if (!isNum(it.amount)) continue;
      const prod = P.product(it.product), yv = ov && isNum(ov[it.product]) ? ov[it.product] : (P.yieldOf(yieldSet, it.product) || {}).value;
      if (yv != null) sum += (it.amount / yv) * P.eqf(eqfSet, prod.land) * scale;
    }
    return sum;
  }
  function biocapacity(areas, opts = {}) {
    opts = opts || {};
    const eqfSet = opts.eqfSet || 'nfa-2026-derived', yfSet = opts.yfSet || 'china-2026-derived', byLand = emptyLands(), factor = {}, missing = [];
    const separateOrchard = areas && Object.hasOwn(areas, 'orchard');
    for (const l of LAND5) {
      const fields = l === 'crop' && separateOrchard ? ['crop', 'orchard'] : [l];
      let area = 0, complete = true;
      for (const key of fields) {
        if (!areas || !isNum(areas[key])) { missing.push(`areas.${key}`); complete = false; }
        else area += reqNN(areas[key], 'areas.' + key);
      }
      factor[l] = bcFactor(yfSet, opts, l);
      byLand[l] = complete ? area * factor[l] : null;
    }
    const known = LAND5.some(l => byLand[l] !== null) ? sumLands(byLand) : null;
    const total = missing.length ? null : known;
    const pop = isNum(opts.population) && opts.population > 0 ? opts.population : null;
    const perCapita = pop && total !== null ? total / pop : null;
    return { gha_by_land: byLand, gha_total: total, known_gha: known, missing, factor_by_land: factor, eqfSet, yfSet, population: pop, gha_per_capita: perCapita, gha_per_capita_deducted: perCapita === null ? null : perCapita * 0.88, deduct12: true, note: '12% 生物多样性扣除是国内文献惯例，国家账户没有规定固定比例；扣与不扣两个结果都报。' };
  }
  function localYieldFactor(products) {
    let need = 0, have = 0; const used = [];
    for (let i = 0, n = products ? products.length : 0; i < n; i++) {
      const p = products[i];
      if (!p || !isNum(p.p_t) || p.p_t < 0 || !isNum(p.y_world) || !isNum(p.y_local) || p.y_world <= 0 || p.y_local <= 0) continue;
      need += p.p_t / p.y_world; have += p.p_t / p.y_local; used.push(p);
    }
    return have === 0 ? { yf: null, products: used, note: '缺少可用的本地单产或世界单产。' } : { yf: need / have, products: used, need_world_ha: need, local_ha: have, note: 'YF = Σ(Pi/Y世界i) ÷ Σ(Pi/Y本地i)（邱寿丰、朱远 2012 的做法）。' };
  }

  // 4. 区域足迹与敏感性
  const snapCache = Object.create(null);
  const cachedSnap = (k, ids) => {
    if (!snapCache[k]) snapCache[k] = P.snapshot(ids);
    return snapCache[k].map((x) => ({ ...x }));
  };
  function regionalFootprint(input = {}, opts = {}) {
    input = input || {}; opts = opts || {};
    const pop = reqPos(input.population, 'population'), eqfSet = opts.eqfSet || 'nfa-2026-derived', yfSet = opts.yfSet || 'china-2026-derived', yieldSet = opts.yieldSet || 'fao-2024', scale = scaleOf(opts);
    const bioOpts = { eqfSet, yieldSet, yieldOverrides: opts.yieldOverrides, eqfScale: scale };
    const bio = bioFootprint(input.bio || [], bioOpts), energy = energyFootprint(input.energy || {}, opts);
    const builtFactor = bcFactor(yfSet, opts, 'built'), builtHa = isNum(input.builtUp_ha) ? reqNN(input.builtUp_ha, 'builtUp_ha') : null;
    const productionMissing = [...bio.missing, ...energy.missing];
    if (!input.bio?.length) productionMissing.push('bio');
    if (energy.boundary === 'primary' && !Object.values(input.energy?.fuels || {}).some(isNum)) productionMissing.push('fuels');
    const prod = { ...bio.gha_by_land, carbon: bio.gha_by_land.carbon + energy.gha };
    if (builtHa !== null) prod.built += builtHa * builtFactor; else productionMissing.push('builtUp_ha');
    const warnings = new Set([...bio.warnings, ...energy.warnings]), tradeMissing = [];
    const yields = new Map();
    const collectYields = items => {
      for (const it of items) {
        if (yields.has(it.product)) continue;
        const entry = isNum(opts.yieldOverrides?.[it.product])
          ? { id: `yield.override.${it.product}`, value: it.yield, unit: it.unit + '/hm2', dataYear: null, source: '用户手动指定', url: '', confidence: 'low' }
          : { ...P.yieldOf(yieldSet, it.product).entry };
        yields.set(it.product, entry);
      }
    };
    collectYields(bio.items);
    let consumption = null;
    if (input.bioImports?.length || input.bioExports?.length) {
      const trade = key => {
        const flows = bioFootprint(input[key], bioOpts);
        collectYields(flows.items);
        for (const w of flows.warnings) warnings.add(w);
        for (const m of flows.missing) tradeMissing.push(`${key}.${m}`);
        return flows.gha_by_land;
      };
      const imports = trade('bioImports'), exports = trade('bioExports');
      if (!tradeMissing.length) {
        consumption = addLands(addLands(prod, imports), exports, -1);
        warnings.add('消费口径只调整了生物资源项，能源与隐含碳的调入调出未调整，不能称为完整消费足迹。');
      }
    }
    const bc = biocapacity(input.areas || {}, { eqfSet, yfSet, eqfScale: scale, population: pop });
    const canCompare = bc.gha_total !== null && !productionMissing.length;
    const efTotal = sumLands(prod), efcTotal = consumption ? sumLands(consumption) : null, carbonShare = efTotal > 0 ? prod.carbon / efTotal : null;
    const out = {
      name: input.name || '', year: input.year || null, population: pop, boundary: consumption ? 'production+consumption' : 'production',
      ef_production: { missing: productionMissing, gha_by_land: roundLands(prod), gha: r(efTotal), per_capita: r(efTotal / pop) },
      ef_consumption: consumption ? { gha_by_land: roundLands(consumption), gha: r(efcTotal), per_capita: r(efcTotal / pop) } : null,
      bc: { known_gha: r(bc.known_gha), missing: bc.missing, gha_by_land: roundLands(bc.gha_by_land), gha: r(bc.gha_total), per_capita: r(bc.gha_per_capita), per_capita_deducted: r(bc.gha_per_capita_deducted), factor_by_land: bc.factor_by_land },
      deficit_per_capita: !canCompare ? null : r(efTotal / pop - bc.gha_per_capita), deficit_per_capita_deducted: !canCompare ? null : r(efTotal / pop - bc.gha_per_capita_deducted),
      carbon_share: carbonShare === null ? null : r(carbonShare),
      carbon: { co2_t: r(energy.co2_t), K: r(energy.K), K_low: r(energy.K_low), K_high: r(energy.K_high), gha: r(energy.gha), gha_low: r(energy.gha_low), gha_high: r(energy.gha_high) },
      bio_items: bio.items, energy_detail: energy, coverage: { bio_items: bio.items.length, fuels: energy.byFuel.length, missing: productionMissing.concat(bc.missing, tradeMissing) },
      warnings: [...warnings], eqfSet, yfSet, yieldSet,
      params: [...yields.values(), ...cachedSnap(`r|${eqfSet}|${yfSet}`, [...LAND5.map((l) => `eqf.${eqfSet}.${l}`), ...['crop', 'forest', 'grazing', 'fishing'].map((l) => `yf.${yfSet}.${l}`), 'carbon.S', 'carbon.S.low', 'carbon.S.high', 'carbon.ocean.account', 'carbon.ocean.anthro'])],
    };
    Object.defineProperty(out, '_raw', { value: { efTotal, bcTotal: bc.gha_total, carbonGha: energy.gha, builtGha: builtHa !== null ? builtHa * builtFactor : 0, co2_t: energy.co2_t } });
    return out;
  }
  function regionalSensitivity(input, opts = {}) {
    const base = regionalFootprint(input, opts), { efTotal, bcTotal, carbonGha, builtGha, co2_t } = base._raw;
    const pop = base.population, nonC = efTotal - carbonGha, scale = scaleOf(opts), areas = input.areas || {};
    const row = (label, ef, bc, c, p = pop) => ({
      label, ef_per_capita: r(ef / p), carbon_share: ef > 0 ? r(c / ef) : null,
      bc_per_capita: bc === null ? null : r(bc / p), bc_deducted: bc === null ? null : r(bc * 0.88 / p),
      deficit: bc === null || base.ef_production.missing.length ? null : r((ef - bc * 0.88) / p)
    });
    const kAnthro = carbonK({ ...opts, oceanMode: 'anthro' }).K;
    const bioLeg = bioGhaScalar(input.bio, base.eqfSet, 'legacy-1990s', opts.yieldOverrides, scale);
    const legO = { ...opts, eqfSet: 'legacy-1999', yfSet: 'italy-1999' }, c99 = co2_t * carbonK(legO).K;
    const bio99 = bioGhaScalar(input.bio, 'legacy-1999', base.yieldSet, opts.yieldOverrides, scale);
    const built99 = isNum(input.builtUp_ha) ? input.builtUp_ha * bcFactor('italy-1999', legO, 'built') : 0;
    const bc99 = biocapacity(areas, legO).gha_total;
    return { base, rows: [
      { label: '基准', ef_per_capita: base.ef_production.per_capita, bc_per_capita: base.bc.per_capita, bc_deducted: base.bc.per_capita_deducted, deficit: base.deficit_per_capita_deducted, carbon_share: base.carbon_share },
      row('均衡因子 −10%', efTotal * 0.9, bcTotal === null ? null : bcTotal * 0.9, carbonGha * 0.9),
      row('均衡因子 +10%', efTotal * 1.1, bcTotal === null ? null : bcTotal * 1.1, carbonGha * 1.1),
      row('森林固碳率取上界 1.10（碳足迹最小）', nonC + base.energy_detail.gha_low, bcTotal, base.energy_detail.gha_low),
      row('森林固碳率取下界 0.36（碳足迹最大）', nonC + base.energy_detail.gha_high, bcTotal, base.energy_detail.gha_high),
      row('海洋吸收份额改用人为排放口径', nonC + co2_t * kAnthro, bcTotal, co2_t * kAnthro),
      row('世界单产改用 1990 年代旧值', bioLeg + builtGha + carbonGha, bcTotal, carbonGha),
      row('均衡因子改用 1999 年意大利算例', bio99 + built99 + c99, bc99, c99),
      row('人口 +5%', efTotal, bcTotal, carbonGha, pop * 1.05),
      row('人口 −5%', efTotal, bcTotal, carbonGha, pop * 0.95)
    ] };
  }

  // 5. 个人足迹
  const QUICK_GOODS_BASE = ['clothing', 'daily', 'transport_communication', 'education_culture', 'health', 'other'].reduce((s, k) => s + (P.value('spend.2023.' + k) || 0), 0);
  const QUICK = {
    meat: { label: '畜肉（猪牛羊）食用频率', options: [['不吃畜肉（0 倍）', 0], ['每周 1—2 次（0.4 倍，约 15.2 千克/年）', 0.4], ['每周 3—4 次（0.8 倍，约 30.5 千克/年）', 0.8], ['每周 5—6 次（1 倍，2024 年全国居民人均肉类 38.1 千克/年）', 1.0], ['每天 2 次以上（1.8 倍，约 68.6 千克/年）', 1.8]] },
    animal: { label: '禽、鱼、蛋、奶食用频率', options: [['基本不吃（0 倍）', 0], ['每周 1—2 次（0.4 倍，约 21.7 千克/年）', 0.4], ['每周 3—4 次（0.8 倍，约 43.4 千克/年）', 0.8], ['每周 5—6 次（1 倍，2024 年全国居民人均禽、鱼、蛋、奶合计 54.3 千克/年）', 1.0], ['每天 2 次以上（1.8 倍，约 97.7 千克/年）', 1.8]] },
    plant: { label: '主食、蔬果、油糖摄入量', options: [['明显偏少（0.6 倍，约 183.2 千克/年）', 0.6], ['偏少（0.8 倍，约 244.3 千克/年）', 0.8], ['接近全国居民平均（1 倍，2024 年全国居民人均主食、蔬果和油糖合计 305.4 千克/年）', 1.0], ['偏多（1.2 倍，约 366.5 千克/年）', 1.2], ['明显偏多（1.5 倍，约 458.1 千克/年）', 1.5]] },
    electricity: { label: '家庭用电（相对全国居民人均 997 kWh/年）', options: [['远低于平均（0.5 倍，约 499 kWh/人·年）', 0.5], ['低于平均（0.75 倍，约 748 kWh/人·年）', 0.75], ['接近平均（1 倍，约 997 kWh/人·年）', 1.0], ['高于平均（1.5 倍，约 1496 kWh/人·年）', 1.5], ['远高于平均（2.5 倍，约 2493 kWh/人·年）', 2.5]] },
    goods: { label: '商品与私人服务消费水平（相对全国平均）', options: [[`远低于平均（0.5 倍，约 ${Math.round(QUICK_GOODS_BASE * 0.5)} 元/人·年）`, 0.5], [`低于平均（0.8 倍，约 ${Math.round(QUICK_GOODS_BASE * 0.8)} 元/人·年）`, 0.8], [`接近平均（1 倍，约 ${Math.round(QUICK_GOODS_BASE)} 元/人·年）`, 1.0], [`高于平均（1.5 倍，约 ${Math.round(QUICK_GOODS_BASE * 1.5)} 元/人·年）`, 1.5], [`远高于平均（2.5 倍，约 ${Math.round(QUICK_GOODS_BASE * 2.5)} 元/人·年）`, 2.5]] }
  };
  const QUICK_GROUPS = { meat: ['meat'], animal: ['poultry', 'fish', 'eggs', 'milk'], plant: ['grain', 'oil', 'vegetables', 'fruit', 'sugar'] };
  const FOOD_PRODUCTS = P.PRODUCTS.filter((p) => p.baseline), FOOD_CO2E_MISSING = FOOD_PRODUCTS.filter((p) => p.co2e === null).map((p) => p.id);
  const PROD_GROUP = Object.fromEntries(Object.entries(QUICK_GROUPS).flatMap(([g, ps]) => ps.map((p) => [p, g])));
  const CHINA23 = P.ACCOUNTS.china['2023'], BUILT_FIXED = CHINA23.efc_components_percapita.built, FOREST_FIXED = CHINA23.efc_components_percapita.forest, NAT_EFC = CHINA23.efc_percapita;
  const WORLD_BC = P.value('acct.world.2025.biocap_percapita'), NAT_ELEC = P.value('base.residential_electricity_percapita');
  const NAT_FUELS = { naturalgas: P.value('base.residential_naturalgas_percapita') / 1000, lpg: P.value('base.residential_lpg_percapita') / 1000, rawcoal: P.value('base.residential_coal_percapita') / 1000 };
  const [GAS_CO2, LPG_CO2, COAL_CO2, GASOLINE_CO2, DIESEL_CO2] = ['naturalgas', 'lpg', 'rawcoal', 'gasoline', 'diesel'].map((id) => fuelCO2(id, 1).co2_t);
  const natBaseCache = Object.create(null), foodPlanCache = Object.create(null);

  function quickMultipliers(ans) { const m = {}; for (const q in QUICK_GROUPS) { const v = ans && isNum(ans[q]) ? ans[q] : 1; for (const pid of QUICK_GROUPS[q]) m[pid] = v; } return m; }
  function foodAmounts(input, area) {
    const out = {}, food = input && input.food, det = food && food.mode === 'detailed', mult = quickMultipliers(food && food.answers);
    for (const p of FOOD_PRODUCTS) {
      const base = p.baseline[area] !== undefined ? p.baseline[area] : p.baseline.national;
      if (det && isNum(food.amounts && food.amounts[p.id])) out[p.id] = { amount: food.amounts[p.id], source: 'detailed', baseline: base };
      else { const k = isNum(mult[p.id]) ? mult[p.id] : 1; out[p.id] = { amount: base * k, source: 'quick', baseline: base, multiplier: k }; }
    }
    return out;
  }
  function getFoodPlan(eqfSet, yieldSet, scale) {
    const key = `${eqfSet}|${yieldSet}|${scale}`;
    if (foodPlanCache[key]) return foodPlanCache[key];
    const rows = [], warns = [];
    for (const p of FOOD_PRODUCTS) {
      const y = P.yieldOf(yieldSet, p.id), eqf = P.eqf(eqfSet, p.land) * scale;
      if (y.fallback) warns.push(`${p.name}：2024 年无公开统一单产，沿用 1990 年代旧值 ${y.value} ${p.unit}/hm2。`);
      if (y.entry.id === 'yield.fao-2024.sugar') warns.push(y.entry.note);
      rows.push({ id: p.id, name: p.name, unit: p.unit, land: p.land, group: PROD_GROUP[p.id], baseline: p.baseline, yield: y.value, yieldFallback: !!y.fallback, eqf, invY: 1 / y.value, ghaPerUnit: eqf / y.value, co2ePerUnit: p.co2e === null ? 0 : p.co2e / 1000 });
    }
    return (foodPlanCache[key] = { rows, warns });
  }
  function getNatBaseline(eqfSet, yieldSet, opts) {
    const k = carbonK(opts), key = `${eqfSet}|${yieldSet}|${k.oceanMode}|${k.S}|${k.eqf_forest}`;
    if (natBaseCache[key]) return natBaseCache[key];
    const plan = getFoodPlan(eqfSet, yieldSet, scaleOf(opts));
    let natFood = 0; for (const row of plan.rows) natFood += row.baseline.national * row.ghaPerUnit;
    const natH = energyFootprint({ fuels: NAT_FUELS, electricity_kWh: NAT_ELEC, gridFactor: P.ELECTRICITY.national.value, boundary: 'terminal' }, opts).gha;
    return (natBaseCache[key] = { variableNat: natFood + natH, gap: NAT_EFC - (natFood + natH + BUILT_FIXED + FOREST_FIXED) });
  }

  function personalFootprint(input = {}, opts = {}) {
    input = input || {}; opts = opts || {};
    const eqfSet = opts.eqfSet || 'nfa-2026-derived', yieldSet = opts.yieldSet || 'fao-2024', scale = scaleOf(opts);
    const area = input.area === 'urban' || input.area === 'rural' ? input.area : 'national';
    const hh = isNum(input.householdSize) && input.householdSize > 0 ? input.householdSize : P.value('base.household_size');
    const gf = isNum(opts.gridFactor) ? reqNN(opts.gridFactor, 'gridFactor') : P.ELECTRICITY.national.value;
    const scalable = isNum(input.scalableShare) ? input.scalableShare : P.SERVICE.scalableShare.value;
    if (scalable < 0 || scalable > 1) throw new Error('参数 scalableShare 必须在 0—1 之间');
    const goodsLevel = reqNN(isNum(input.goodsLevel) ? input.goodsLevel : (isNum(input.quick && input.quick.goods) ? input.quick.goods : 1), 'goodsLevel');

    const food = input.food, det = food && food.mode === 'detailed', ans = food && food.answers, amts = food && food.amounts;
    const plan = getFoodPlan(eqfSet, yieldSet, scale), foodGhaLand = emptyLands(), foodItems = new Array(plan.rows.length);
    let foodCO2 = 0, foodGha = 0;
    for (let i = 0; i < plan.rows.length; i++) {
      const rp = plan.rows[i], base = rp.baseline[area];
      const amt = det && amts && isNum(amts[rp.id]) ? reqNN(amts[rp.id], rp.id) : base * (ans && isNum(ans[rp.group]) ? reqNN(ans[rp.group], rp.group) : 1);
      const h = amt * rp.invY, g = amt * rp.ghaPerUnit;
      foodGhaLand[rp.land] += g; foodGha += g; foodCO2 += amt * rp.co2ePerUnit;
      foodItems[i] = { product: rp.id, name: rp.name, amount: amt, unit: rp.unit, yield: rp.yield, yieldFallback: rp.yieldFallback, land: rp.land, eqf: rp.eqf, ha: h, gha: g };
    }

    const h = input.housing || {};
    const elecKWh = isNum(h.electricity_kWh) ? h.electricity_kWh : (isNum(input.quick && input.quick.electricity) ? NAT_ELEC * hh * input.quick.electricity : null);
    const housingFuels = {}, assumedFuels = [];
    for (const [id, field] of [['naturalgas', 'naturalGas_m3'], ['lpg', 'lpg_kg'], ['rawcoal', 'coal_kg']]) {
      if (h[field] != null) housingFuels[id] = reqNN(h[field], field) / 1000;
      else {
        housingFuels[id] = NAT_FUELS[id] * hh;
        assumedFuels.push(P.fuel(id).name);
      }
    }
    const housingEnergy = energyFootprint({ fuels: housingFuels, electricity_kWh: elecKWh, gridFactor: gf, boundary: 'terminal' }, opts);
    const housingPerCapita = housingEnergy.gha / hh, housingCO2 = housingEnergy.co2_t / hh;

    const t = input.transport || {}, transportItems = []; let transportCO2 = 0;
    if (isNum(t.car_km) && t.car_km > 0) {
      if (t.car_type === 'ev') {
        const evKWh = isNum(t.ev_kWh) ? reqNN(t.ev_kWh, 'ev_kWh') : t.car_km * 0.16, c = evKWh * gf / 1000;
        transportCO2 += c; transportItems.push({ mode: '纯电小汽车', activity: t.car_km + ' km', co2_t: c, factor: `按 ${r(evKWh / t.car_km, 3)} kWh/km × ${gf} kgCO2/kWh` });
      } else {
        const lp = isNum(t.car_l_per100km) ? reqNN(t.car_l_per100km, 'car_l_per100km') : 7.5, d = t.car_type === 'diesel', den = d ? 0.845 : 0.775;
        const c = (t.car_km * lp / 100) * den / 1000 * (d ? DIESEL_CO2 : GASOLINE_CO2);
        transportCO2 += c; transportItems.push({ mode: d ? '柴油小汽车' : '汽油小汽车', activity: t.car_km + ' km', co2_t: c, factor: `${lp} L/100km × 密度 ${den} kg/L` });
      }
    }
    for (const [k, lb, cf] of [['bus_pkm', '公交', P.CO2E.busDiesel.value], ['rail_pkm', '轨道交通（按高铁系数）', P.CO2E.hsr.value], ['hsr_pkm', '高铁', P.CO2E.hsr.value], ['air_pkm', '民航', P.CO2E.air.value]]) {
      if (isNum(t[k]) && t[k] > 0) { const c = t[k] * cf / 1e6; transportCO2 += c; transportItems.push({ mode: lb, activity: t[k] + ' 人公里', co2_t: c, factor: cf + ' gCO2/人公里' }); }
    }
    const transportFp = carbonFootprint(transportCO2, opts);
    const direct = { ...foodGhaLand, carbon: foodGhaLand.carbon + housingPerCapita + transportFp.gha, built: foodGhaLand.built + BUILT_FIXED, forest: foodGhaLand.forest + FOREST_FIXED };
    const variableUser = foodGha + housingPerCapita + transportFp.gha, { variableNat, gap } = getNatBaseline(eqfSet, yieldSet, opts);
    const ratio = variableNat > 0 ? variableUser / variableNat : 1, scaled = gap > 0 ? gap * scalable * ratio * goodsLevel : 0, fixedAlloc = gap > 0 ? gap * (1 - scalable) : 0;
    const total = variableUser + BUILT_FIXED + FOREST_FIXED + scaled + fixedAlloc, planets = total / WORLD_BC;
    const warnings = [];
    if (P.value('base.housing_floor_area') === null) warnings.push(`人均住房建筑面积基线未核到官方原表，建设用地按国家人均 ${r(BUILT_FIXED)} gha 固定，不随住房面积缩放。`);
    if (gap < 0) warnings.push(`清单法覆盖的国家人均值高于账户人均消费足迹（${r(variableNat + BUILT_FIXED + FOREST_FIXED)} > ${NAT_EFC}），校准分摊为 0；请检查单产或基线。`);
    warnings.push(...plan.warns, ...housingEnergy.warnings);
    if (assumedFuels.length) warnings.push(`${assumedFuels.join('、')}留空，按全国人均用量估算。家中不用的燃料请填 0。`);
    if (NAT_ELEC !== null) warnings.push('生活用电、天然气、液化石油气和煤炭的全国基线来自《中国统计年鉴2025》表 9-13（2023）；全国基线未单列交通，交通及其他未覆盖项仍进入校准分摊。');
    const missing = FOOD_CO2E_MISSING.length ? ['食物碳系数：' + FOOD_CO2E_MISSING.join('、')] : [];
    for (const m of housingEnergy.missing) if (!missing.includes(m)) missing.push(m);
    return {
      area, householdSize: hh, eqfSet, yieldSet,
      direct: { gha_by_land: roundLands(direct), gha: r(variableUser + BUILT_FIXED + FOREST_FIXED), variable_gha: r(variableUser), fixed_gha: r(BUILT_FIXED + FOREST_FIXED) },
      by_module: { food: { gha: r(foodGha), gha_by_land: roundLands(foodGhaLand), items: foodItems }, housing: { assumed_fuels: assumedFuels, gha: r(housingPerCapita), co2_t: r(housingCO2), electricity_kWh: elecKWh, gridFactor: gf, detail: housingEnergy }, transport: { gha: r(transportFp.gha), co2_t: r(transportCO2), items: transportItems }, built: { gha: r(BUILT_FIXED), note: '国家人均建设用地足迹（2023 年账户），固定值' }, forest: { gha: r(FOREST_FIXED), note: '国家人均林产品足迹（2023 年账户），固定值' } },
      co2: { food_tCO2e: r(foodCO2), energy_tCO2: r(housingCO2), transport_tCO2: r(transportCO2), mixed_total: r(foodCO2 + housingCO2 + transportCO2), note: '食物为消费端生命周期 CO2e，能源与交通为直接 CO2；口径不同，分列展示，不折算成 gha。' },
      baseline: { national_direct_gha: r(variableNat + BUILT_FIXED + FOREST_FIXED), national_per_capita_efc: NAT_EFC, variable_national: r(variableNat), gap: r(gap) },
      allocation: { scalable_share: scalable, goods_level: goodsLevel, ratio: r(ratio), scaled_gha: r(scaled), fixed_gha: r(fixedAlloc), note: '社会分摊与未覆盖项：账户人均消费足迹减去清单法覆盖的国家人均值；其中一部分按个人消费比例缩放，其余按国家人均固定。GFN 未公开政府与军队的分摊公式，此处为可调假设。' },
      total_gha: r(total), planets: r(planets), overshoot_day_of_year: planets > 1 ? Math.max(1, Math.floor(365 / planets)) : null, world_biocapacity_per_capita: WORLD_BC,
      coverage: total > 0 ? r((variableUser + BUILT_FIXED + FOREST_FIXED) / total) : null, warnings, missing,
      params: cachedSnap(`p|${eqfSet}|${yieldSet}`, [...plan.rows.map(row => P.yieldOf(yieldSet, row.id).entry.id), `eqf.${eqfSet}.crop`, `eqf.${eqfSet}.forest`, `eqf.${eqfSet}.grazing`, `eqf.${eqfSet}.fishing`, 'carbon.S', 'carbon.ocean.account', 'acct.world.2025.biocap_percapita', 'acct.china.2023.efc_percapita', 'base.residential_electricity_percapita', 'base.residential_naturalgas_percapita', 'base.residential_lpg_percapita', 'base.residential_coal_percapita', 'base.household_size', 'service.scalable_share'])
    };
  }

  let crModel = null;
  function _classroomModel() {
    if (crModel) return JSON.parse(JSON.stringify(crModel));
    const opts = { eqfSet: 'nfa-2026-derived', yieldSet: 'fao-2024', oceanMode: 'account' }, K = carbonK(opts).K, gf = P.ELECTRICITY.national.value, base = getNatBaseline(opts.eqfSet, opts.yieldSet, opts);
    const plan = getFoodPlan(opts.eqfSet, opts.yieldSet, 1), foodByArea = {};
    for (const area of ['national', 'urban', 'rural']) { const g = { meat: 0, animal: 0, plant: 0 }; for (const row of plan.rows) g[row.group] += row.baseline[area] * row.ghaPerUnit; foodByArea[area] = g; }
    const sample = personalFootprint({ area: 'national', householdSize: 3, housing: { electricity_kWh: NAT_ELEC * 3 } }, { ...opts, gridFactor: gf });
    crModel = { K, gf, worldBc: WORLD_BC, builtFixed: BUILT_FIXED, forestFixed: FOREST_FIXED, variableNat: base.variableNat, gap: base.gap, foodByArea, gasCO2: GAS_CO2 / 1000, lpgCO2: LPG_CO2 / 1000, coalCO2: COAL_CO2 / 1000, carGasCO2: (7.5 / 100) * 0.775 / 1000 * GASOLINE_CO2, carEvCO2: 0.16 * gf / 1000, busCO2: P.CO2E.busDiesel.value / 1e6, railCO2: P.CO2E.hsr.value / 1e6, hsrCO2: P.CO2E.hsr.value / 1e6, airCO2: P.CO2E.air.value / 1e6, baseWarnings: Object.freeze(sample.warnings.slice()), baseMissing: Object.freeze(sample.missing.slice()), params: sample.params };
    return JSON.parse(JSON.stringify(crModel));
  }

  // 6. 1999 年“能源地”方法
  const LEGACY_ENERGY = Object.fromEntries([
    ['rawcoal', 20.934, 55, 'carbon', 't'], ['washedcoal', 20.934, 55, 'carbon', 't'], ['coke', 28.47, 55, 'carbon', 't'], ['crude', 41.868, 71, 'carbon', 't'],
    ['gasoline', 43.124, 71, 'carbon', 't'], ['kerosene', 43.124, 71, 'carbon', 't'], ['diesel', 42.705, 71, 'carbon', 't'], ['fueloil', 41.868, 71, 'carbon', 't'],
    ['lpg', 50.2, 71, 'carbon', 't'], ['otheroil', 41.868, 71, 'carbon', 't'], ['naturalgas', 38.978, 93, 'carbon', '10^3 m3'], ['electricity', 11.84, 1000, 'built', 'kWh', true]
  ].map(([id, ncv, coef, land, unit, perKWh]) => [id, perKWh ? { ncv, coef, land, unit, perKWh } : { ncv, coef, land, unit }]));
  function legacyEnergyFootprint(input = {}, opts = {}) {
    input = input || {}; opts = opts || {};
    const eqfSet = opts.eqfSet || 'legacy-1999', byLand = emptyLands(), items = [], warnings = [];
    for (const id in LEGACY_ENERGY) {
      const s = LEGACY_ENERGY[id], amount = id === 'electricity' ? input.electricity_kWh : (input.fuels || {})[id];
      if (!isNum(amount) || amount === 0) continue;
      const ncv = isNum(opts.ncvOverrides && opts.ncvOverrides[id]) ? opts.ncvOverrides[id] : s.ncv, coef = isNum(opts.coefOverrides && opts.coefOverrides[id]) ? opts.coefOverrides[id] : s.coef;
      const energy_GJ = s.perKWh ? amount * ncv / 1000 * (isNum(opts.electricityScale) ? opts.electricityScale : 1) : amount * ncv;
      const ha = energy_GJ / coef, eqf = P.eqf(eqfSet, s.land === 'built' ? 'built' : 'forest');
      byLand[s.land] += ha * eqf; items.push({ id, amount, unit: s.unit, ncv, coef, energy_GJ, ha, eqf, land: s.land, gha: ha * eqf });
    }
    if (opts.electricityScale && opts.electricityScale !== 1) warnings.push('电力按指定比例缩放。三明表 3 未单列电量单位，按亿千瓦时换算是对照假设。');
    return { gha_by_land: byLand, gha: sumLands(byLand), items, warnings, eqfSet };
  }

  return {
    LANDS, LAND_NAMES, QUICK, QUICK_GROUPS, LEGACY_ENERGY, legacyEnergyFootprint, emptyLands, round: r, sumLands, roundLands, eqfOf,
    carbonK, carbonFootprint, fuelCO2, energyFootprint, bioFootprint, biocapacity, localYieldFactor, regionalFootprint, regionalSensitivity,
    quickMultipliers, foodAmounts, personalFootprint, _classroomModel
  };
}));
