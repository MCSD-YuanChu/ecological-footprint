/*
 * 生态足迹计算器 · 预置算例（cases.js）
 * 三个福建案例的原文数据 + 逐步修正。数据来自三篇原文表格，已逐表复算。
 * 每个 step：{ id, label, why, ef_per_capita, bc_per_capita, bc_deducted, deficit, by_land, bc_by_land, notes }
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(require('./params.js'), require('./calc.js')); }
  else { root.EF = root.EF || {}; root.EF.cases = factory(root.EF.params, root.EF.calc); }
}(typeof self !== 'undefined' ? self : this, function (P, C) {
  'use strict';
  var r = C.round;

  function lands(o) { var out = C.emptyLands(); Object.keys(o || {}).forEach(function (k) { out[k] = o[k]; }); return out; }
  function mk(id, label, why, ef, bc, pop, notes, extra) {
    var efTotal = C.sumLands(ef);
    var bcTotal = C.sumLands(bc);
    var s = {
      id: id, label: label, why: why,
      ef_per_capita: r(efTotal / pop), bc_per_capita: r(bcTotal / pop), bc_deducted: r(bcTotal * 0.88 / pop),
      deficit: r((efTotal - bcTotal) / pop), deficit_deducted: r((efTotal - bcTotal * 0.88) / pop),
      by_land: C.roundLands(ef, 4).constructor === Object ? scaleLands(ef, 1 / pop) : null,
      bc_by_land: scaleLands(bc, 1 / pop),
      notes: notes || []
    };
    if (extra) { Object.keys(extra).forEach(function (k) { s[k] = extra[k]; }); }
    return s;
  }
  function scaleLands(a, k) { var out = C.emptyLands(); C.LANDS.forEach(function (l) { out[l] = r((a[l] || 0) * k, 4); }); return out; }

  // ================= 三明 2020（戚晓芳） =================
  var SANMING = {
    id: 'sanming2020',
    title: '三明市 2020 年（戚晓芳）',
    source: '戚晓芳《三明市生态足迹计算与分析》，《科学咨询》第 23 期（总第 797 期）:8–10',
    year: 2020,
    population: { demand: 2878600, supplyImplied: 2480000, census2020: 2486450 },
    land: { crop: 188725.5, grazing: 142.7, orchard: 47475.6, forest: 1866458.4, otherAgri: 62677.4, built: 54952.7, unused: 72446.4, total: 2292878.7, waterDerived: 18104 },
    bio: [
      { product: 'grain', amount: 477934000 }, { product: 'oil', amount: 29678370 }, { product: 'vegetables', amount: 296754900 },
      { product: 'meat', amount: 70007550 }, { product: 'eggs', amount: 70093910 }, { product: 'poultry', amount: 34514410 },
      { product: 'fish', amount: 45021300 }, { product: 'sugar', amount: 14824790 }, { product: 'fruit', amount: 137741000 },
      { product: 'milk', amount: 30628300 }, { product: 'timber', amount: 620000 }
    ],
    energy: { rawcoal: 8314597, washedcoal: 594887, coke: 2164953, crude: 0, gasoline: 1707, kerosene: 97, diesel: 13238, fueloil: 1052, lpg: 618, naturalgas: 15101, otheroil: 418 },
    electricity_kWh: 9204927000,
    paperEnergyCoef: { rawcoal: 55, washedcoal: 55, coke: 55, crude: 93, gasoline: 93, kerosene: 93, diesel: 93, fueloil: 71, lpg: 71, naturalgas: 93, otheroil: 93, electricity: 1000 },
    paperYF: { crop: 2.464, grazing: 3.619, forest: 1.32, built: 2.464, fishing: 1.1 },
    paperTable4: {
      demand: { crop: 0.4332, grazing: 0.1321, forest: 0.1191, built: 0.0106, fishing: 0.1079, carbon: 1.7312, total: 2.5340 },
      supply: { crop: 0.1875, grazing: 0, forest: 0.9934, built: 0.0546, fishing: 0.0080, total: 1.2435, deducted: 1.0943 },
      deficit: 1.4397
    }
  };

  function sanmingSupplyTotal(withEqf, withOrchard, otherAgriShare) {
    var d = SANMING, y = d.paperYF, t = 0, by = C.emptyLands();
    var eqf = withEqf ? { crop: 2.8, forest: 1.1, built: 2.8, fishing: 0.2, grazing: 0.5 } : { crop: 1, forest: 1, built: 1, fishing: 1, grazing: 1 };
    by.crop = d.land.crop * y.crop * eqf.crop;
    by.forest = d.land.forest * y.forest * eqf.forest;
    by.built = d.land.built * y.built * eqf.built;
    by.fishing = d.land.waterDerived * y.fishing * eqf.fishing;
    by.grazing = d.land.grazing * y.grazing * eqf.grazing;
    if (withOrchard) { by.crop += d.land.orchard * y.crop * eqf.crop; }
    if (otherAgriShare) { by.crop += d.land.otherAgri * otherAgriShare * y.crop * eqf.crop; }
    C.LANDS.forEach(function (l) { t += by[l] || 0; });
    return { by: by, total: t };
  }

  function sanmingSteps() {
    var d = SANMING;
    var popD = d.population.demand, popC = d.population.census2020;
    var steps = [];
    steps.push({
      id: 's0', label: '原文口径（表 4 数值）', why: '直接引用原文人均数值，不做任何改动。',
      ef_per_capita: 2.5340, bc_per_capita: 1.2435, bc_deducted: 1.0943, deficit: 1.4397, deficit_deducted: 1.4397,
      by_land: lands(d.paperTable4.demand), bc_by_land: lands(d.paperTable4.supply),
      notes: ['需求侧人口 287.86 万（核对为 2020 年末户籍人口），供给侧人均面积对应约 248 万。', '供给侧“均衡面积”只乘产量因子，未乘均衡因子。', '原文把 ED>0 写成“生态盈利”，与公式和结论相反。']
    });

    var bio = C.bioFootprint(d.bio, { eqfSet: 'legacy-1999', yieldSet: 'legacy-1990s' });
    var enPaper = C.legacyEnergyFootprint({ fuels: d.energy, electricity_kWh: d.electricity_kWh }, { eqfSet: 'legacy-1999', coefOverrides: d.paperEnergyCoef, electricityScale: 0.1 });
    var efTot = C.emptyLands();
    C.LANDS.forEach(function (l) { efTot[l] = (bio.gha_by_land[l] || 0) + (enPaper.gha_by_land[l] || 0); });
    var sup0 = sanmingSupplyTotal(false, false, 0);
    steps.push(mk('s1', '由原文总量与系数复算（需求侧户籍人口，电力按原文人均折算）', '用原文表 2、表 3 的消费总量、世界单产、能源地系数和 1999 年均衡因子重算，检验表 4 能否复现。', efTot, sup0.by, popD, [
      '原煤人均 1.0994 hm2，原文为 1.1008，差 0.13%（原文人均值隐含人口 287.53 万）。',
      '液体燃料与天然气原文统一取 93 GJ/hm2（Wackernagel 1999 原文为液体 71、天然气 93），此处按原文复现。',
      '电力按原文人均 3.7861 GJ/人 复现；按总量 92.05 亿千瓦时计算应为 37.86 GJ/人，原文小 10 倍。',
      '本步的承载力也按户籍人口折算，因此低于原文的 1.2435；原文供给侧人均对应约 248 万人，两侧人口不一致。'
    ], { delta_vs_paper: { ef: r(C.sumLands(efTot) / popD - 2.5340), bc: r(sup0.total / popD - 1.2435) } }));

    var sup1 = sanmingSupplyTotal(false, false, 0);
    steps.push(mk('s2', '统一人口（第七次人口普查 2,486,450 人）', '需求侧用户籍人口、供给侧用约 248 万，两侧口径不一致；统一用七普常住人口。', efTot, sup1.by, popC, [
      '需求侧人均足迹按人口比例放大 ' + r(popD / popC, 4) + ' 倍。',
      '供给侧人均面积原本已接近七普人口，变化很小。'
    ]));

    var sup2 = sanmingSupplyTotal(true, false, 0);
    steps.push(mk('s3', '供给侧补乘均衡因子', '原文供给侧只乘产量因子；补乘 1999 年均衡因子（耕地与建设用地 2.8、林地 1.1、水域 0.2、草地 0.5）。', efTot, sup2.by, popC, [
      '这是原文最直接的算术遗漏，方向是压低供给。'
    ]));

    var sup3 = sanmingSupplyTotal(true, true, 0);
    steps.push(mk('s4', '园地计入供给（其他农用地单列）', '原文表 1 的园地 47,475.6 公顷与其他农用地 62,677.4 公顷完全未进入表 4 供给侧；园地按耕地计。', efTot, sup3.by, popC, [
      '园地按耕地计入：+' + r(d.land.orchard * d.paperYF.crop * 2.8 / popC, 4) + ' gha/人。',
      '其他农用地（坑塘水面、农村道路、设施农用地、田坎等）构成不明，未计入；按 50% 折成耕地另计约 +' + r(d.land.otherAgri * 0.5 * d.paperYF.crop * 2.8 / popC, 4) + ' gha/人。',
      '表 4 供给侧“水域 0.0073 hm2/人”在表 1 中没有对应地类，此处按 18,104 公顷反推，来源不明。'
    ], { otherAgriHalf: r((sup3.total + d.land.otherAgri * 0.5 * d.paperYF.crop * 2.8) / popC, 4) }));

    var enFixed = C.legacyEnergyFootprint({ fuels: d.energy, electricity_kWh: d.electricity_kWh }, { eqfSet: 'legacy-1999', coefOverrides: d.paperEnergyCoef, electricityScale: 1 });
    var efS5 = C.emptyLands();
    C.LANDS.forEach(function (l) { efS5[l] = (bio.gha_by_land[l] || 0) + (enFixed.gha_by_land[l] || 0); });
    steps.push(mk('s5', '电力折算改正（去掉原文的 1/10）', '原文电力人均 3.7861 GJ/人，比按总量计算小 10 倍；改正后建设用地足迹由 0.0106 升到约 0.123 gha/人。', efS5, sup3.by, popC, [
      '改正后电力项 +' + r((enFixed.gha_by_land.built - enPaper.gha_by_land.built) / popC, 4) + ' gha/人。',
      '这是误差方向修正，不是完整重算。'
    ]));

    var coal = C.fuelCO2('rawcoal', d.energy.rawcoal);
    var K = C.carbonK({ eqfSet: 'nfa-2026-derived' });
    var coalModern = coal.co2_t * K.K;
    var coalLegacy = (d.energy.rawcoal * 20.934 / 55) * 1.1;
    var efS6 = C.emptyLands();
    C.LANDS.forEach(function (l) { efS6[l] = efS5[l]; });
    efS6.carbon = efS5.carbon - coalLegacy + coalModern;
    steps.push(mk('s6', '原煤改现行碳口径（部分现代化）', '只把原煤一项从“能源地”改为“排放量 × 吸碳强度”，其余能源仍沿用原文；用于展示误差量级。', efS6, sup3.by, popC, [
      '原煤 831.46 万吨 × ' + r(coal.co2_t / d.energy.rawcoal, 4) + ' tCO2/t = ' + r(coal.co2_t / 1e6, 3) + ' 百万吨 CO2；人均 ' + r(coal.co2_t / popC, 3) + ' tCO2。',
      'K = ' + r(K.K, 4) + ' gha·年/tCO2（2026 版账户反推均衡因子 + 账户口径海洋份额 + 固碳率 0.73）。',
      '原煤一项由 ' + r(coalLegacy / popC, 4) + ' 升到 ' + r(coalModern / popC, 4) + ' gha/人。',
      '不是完整重算：洗精煤、焦炭与原煤之间的转换重复未排除。'
    ]));

    var allFuels = {};
    Object.keys(d.energy).forEach(function (id) { allFuels[id === 'kerosene' ? 'otherkerosene' : id] = d.energy[id]; });
    var modern = C.energyFootprint({ fuels: allFuels, electricity_kWh: d.electricity_kWh, gridFactor: P.value('elec.co2.福建'), boundary: 'primary' }, { eqfSet: 'nfa-2026-derived' });
    var efS7 = C.emptyLands();
    C.LANDS.forEach(function (l) { efS7[l] = (bio.gha_by_land[l] || 0); });
    efS7.carbon = modern.gha;
    efS7.built = bio.gha_by_land.built;
    steps.push(mk('s7', '全部燃料与电力改现行碳口径（上限情景）', '所有燃料按指南系数折算 CO2，电力按福建 2023 年因子 0.4211 kgCO2/kWh；一次能源口径，含重复计算风险。', efS7, sup3.by, popC, [
      'CO2 合计 ' + r(modern.co2_t / 1e6, 3) + ' 百万吨；碳足迹 ' + r(modern.gha / popC, 4) + ' gha/人（区间 ' + r(modern.gha_low / popC, 3) + '—' + r(modern.gha_high / popC, 3) + '）。',
      '发电用煤与外购电同时计入，会重复计算；洗精煤、焦炭与原煤并列也有重复风险。此情景只作上限参考。',
      '按账户口径，电力应与发电用煤二选一；缺少能源平衡表时无法拆分。'
    ].concat(modern.warnings)));

    var bioModern = C.bioFootprint(d.bio, { eqfSet: 'nfa-2026-derived', yieldSet: 'fao-2024' });
    var efS8 = C.emptyLands();
    C.LANDS.forEach(function (l) { efS8[l] = (bioModern.gha_by_land[l] || 0); });
    efS8.carbon = modern.gha;
    var bcModern = C.biocapacity({ crop: d.land.crop + d.land.orchard, forest: d.land.forest, grazing: d.land.grazing, fishing: d.land.waterDerived, built: d.land.built }, { eqfSet: 'nfa-2026-derived', yfSet: 'china-2026-derived', population: popC });
    steps.push(mk('s8', '口径对照：2026 版参数替换', '生物资源用 FAO 2024 年单产与 2026 版反推均衡因子；承载力用 2026 版账户隐含的中国产量因子。仅作口径对照。', efS8, bcModern.gha_by_land, popC, [
      '畜产品、水产品、木材无 2024 年公开单产，回退到 1990 年代旧值，结果偏保守（偏高）。',
      '账户地类面积与国土调查口径不同，承载力只能作近似。'
    ].concat(bioModern.warnings)));
    return steps;
  }

  // ================= 福建 2006—2010（郑淑娟） =================
  var FUJIAN = {
    id: 'fujian2006_2010',
    title: '福建省 2006—2010 年（郑淑娟）',
    source: '郑淑娟《福建省2006－2010年生态足迹计算与分析》，《安徽农学通报》2012, 18(09):32–34',
    years: [2006, 2007, 2008, 2009, 2010],
    population: [35580000, 35810000, 36040000, 36270000, 36930000],
    ef: {
      crop: [0.3171, 0.3196, 0.3330, 0.3380, 0.3328],
      grazing: [0.7581, 0.5381, 0.5934, 0.5953, 0.6034],
      fishing: [1.1164, 1.1270, 1.1666, 1.1915, 1.2067],
      forest: [0.2347, 0.2330, 0.2426, 0.1752, 0.2258],
      built: [0.0242, 0.0247, 0.0312, 0.0326, 0.0366],
      carbon: [1.8020, 2.0610, 2.1530, 2.4030, 2.6050],
      total: [4.2525, 4.3034, 4.5198, 4.7356, 5.0102]
    },
    bc: {
      crop: [0.17592, 0.17427, 0.17355, 0.17318, 0.18144],
      grazing: [0.00001, 0.00001, 0.00001, 0.00001, 0.00001],
      forest: [0.24249, 0.24078, 0.23913, 0.23972, 0.25698],
      fishing: [0.00158, 0.00157, 0.00158, 0.00157, 0.00128],
      built: [0.03257, 0.03336, 0.03399, 0.03422, 0.03725],
      total: [0.45257, 0.44999, 0.44825, 0.44870, 0.47695],
      available: [0.39826, 0.39599, 0.39446, 0.39485, 0.41971]
    },
    deficitTable: {
      total: [-3.79989, -3.85342, -4.07156, -4.28693, -4.53321],
      crop: [-0.14118, -0.14533, -0.15945, -0.16482, -0.15132],
      grazing: [-0.75809, -0.53809, -0.59339, -0.59529, -0.60337],
      forest: [0.00779, 0.00778, -0.00347, 0.06452, 0.03122],
      fishing: [-1.11482, -1.12543, -1.16502, -1.18993, -1.20541],
      built: [0.00841, 0.00865, 0.00278, 0.00159, 0.00068],
      carbon: [-1.80200, -2.06100, -2.15300, -2.40300, -2.60500]
    },
    eqf: { crop: 2.82, grazing: 0.54, forest: 1.14, carbon: 2.82, built: 1.14, fishing: 0.22 },
    yf: { crop: 1.66, grazing: 0.19, forest: 0.91, carbon: 0, built: 1.66, fishing: 1.00 },
    waterProduction_t: { 2009: 5697000, 2010: 5874200 },
    waterYield: 29,
    meatYield: 107
  };

  function fujianSeries() {
    var d = FUJIAN;
    var rows = [];
    d.years.forEach(function (y, i) {
      var ef = C.emptyLands();
      ['crop', 'grazing', 'fishing', 'forest', 'built', 'carbon'].forEach(function (l) { ef[l] = d.ef[l][i]; });
      var bc = C.emptyLands();
      ['crop', 'grazing', 'forest', 'fishing', 'built'].forEach(function (l) { bc[l] = d.bc[l][i]; });
      var efSum = C.sumLands(ef);
      var bcSum = C.sumLands(bc);
      var efFossilFix = efSum - d.ef.carbon[i] + d.ef.carbon[i] * 1.14 / 2.82;
      var efFullFix = efFossilFix - d.ef.built[i] + d.ef.built[i] * 2.82 / 1.14;
      var bcFullFix = bcSum - d.bc.built[i] + d.bc.built[i] * 2.82 / 1.14;
      rows.push({
        year: y, population: d.population[i],
        ef_paper: r(efSum, 4), ef_paper_table: d.ef.total[i],
        bc_paper: r(bcSum, 5), bc_paper_table: d.bc.total[i], bc_available: d.bc.available[i],
        deficit_paper_table: d.deficitTable.total[i],
        deficit_from_unadjusted: r(efSum - bcSum, 5), deficit_from_available: r(efSum - d.bc.available[i], 5),
        ef_fossil_fix: r(efFossilFix, 4), ef_full_fix: r(efFullFix, 4),
        bc_full_fix: r(bcFullFix, 5), bc_full_fix_available: r(bcFullFix * 0.88, 5),
        deficit_full_fix_available: r(efFullFix - bcFullFix * 0.88, 4),
        water_paper: d.ef.fishing[i],
        water_consumption_15_1kg: r(15.1 / d.waterYield * 0.22, 4)
      });
    });
    return rows;
  }

  function fujianSteps(year) {
    var d = FUJIAN;
    var i = d.years.indexOf(year);
    if (i < 0) { i = d.years.length - 1; year = d.years[i]; }
    var steps = [];
    var ef = C.emptyLands();
    ['crop', 'grazing', 'fishing', 'forest', 'built', 'carbon'].forEach(function (l) { ef[l] = d.ef[l][i]; });
    var bc = C.emptyLands();
    ['crop', 'grazing', 'forest', 'fishing', 'built'].forEach(function (l) { bc[l] = d.bc[l][i]; });
    var efSum = C.sumLands(ef), bcSum = C.sumLands(bc);
    steps.push(mk('s0', year + ' 年原文口径（表 1、表 2）', '直接引用原文人均分项与合计。', ef, bc, 1, [
      '表 1 分项和 ' + r(efSum, 4) + '，原文合计 ' + d.ef.total[i] + '。',
      '表 2 分项和 ' + r(bcSum, 5) + '，原文合计 ' + d.bc.total[i] + '；可利用承载力（扣 12%）' + d.bc.available[i] + '。',
      '表 3 总赤字 ' + d.deficitTable.total[i] + ' 等于“足迹 − 未扣 12% 的承载力”，与文字中“已扣除 12%”的表述不一致。'
    ]));
    var efFossil = C.emptyLands();
    C.LANDS.forEach(function (l) { efFossil[l] = ef[l]; });
    efFossil.carbon = ef.carbon * 1.14 / 2.82;
    steps.push(mk('s1', '单项修正：化石能源用地均衡因子 2.82 → 1.14', '原文把化石能源用地与建设用地的均衡因子对调；此处只改化石能源一项，其余不动（与专题报告一致）。', efFossil, bc, 1, [
      '化石能源足迹 ' + ef.carbon + ' → ' + r(efFossil.carbon, 4) + ' gha/人。',
      '修正后总足迹 ' + r(C.sumLands(efFossil), 4) + '。'
    ]));
    var efFull = C.emptyLands();
    C.LANDS.forEach(function (l) { efFull[l] = efFossil[l]; });
    efFull.built = ef.built * 2.82 / 1.14;
    var bcFull = C.emptyLands();
    C.LANDS.forEach(function (l) { bcFull[l] = bc[l]; });
    bcFull.built = bc.built * 2.82 / 1.14;
    steps.push(mk('s2', '完整对调修正：建设用地同步改为 2.82', '若认定是“对调”，建设用地一项也应从 1.14 改回 2.82；只改化石能源会低估修正幅度。', efFull, bcFull, 1, [
      '建设用地足迹 ' + ef.built + ' → ' + r(efFull.built, 4) + '；建设用地承载力 ' + bc.built + ' → ' + r(bcFull.built, 5) + '。',
      '修正后总足迹 ' + r(C.sumLands(efFull), 4) + '，承载力 ' + r(C.sumLands(bcFull), 5) + '。',
      '这一条是本次复核新增的：专题报告只做了单项敏感性。'
    ]));
    steps.push(mk('s3', '总赤字改用扣 12% 的可利用承载力', '表 3 的总赤字用未扣除的承载力计算；改为与文字一致的口径。', efFull, bcFull, 1, [
      '原文口径赤字 ' + d.deficitTable.total[i] + '；改用可利用承载力后 ' + r(C.sumLands(efFull) - C.sumLands(bcFull) * 0.88, 4) + '（按完整对调修正的足迹）。',
      '按原文足迹与可利用承载力计算：' + r(efSum - d.bc.available[i], 5) + '。'
    ]));
    var efWater = C.emptyLands();
    C.LANDS.forEach(function (l) { efWater[l] = efFull[l]; });
    efWater.fishing = 15.1 / d.waterYield * 0.22;
    steps.push(mk('s4', '水产品由产量口径改消费口径（示意）', '原文水域足迹等于“全省水产品产量 ÷ 人口 ÷ 29 kg/hm2 × 0.22”，把产量当成了消费；此处用 2024 年全国人均 15.1 kg 示意。', efWater, bcFull, 1, [
      '原文水域足迹 ' + ef.fishing + ' → 示意值 ' + r(efWater.fishing, 4) + ' gha/人。',
      '福建省级居民水产品消费量未查到，此处只是量级示意，不能当作重算结果。',
      '2010 年原文 1.2067 = 587.42 万吨 ÷ 3693 万人 ÷ 29 × 0.22，四位小数吻合。'
    ]));
    var cagr = function (a, b, n) { return Math.pow(b / a, 1 / n) - 1; };
    steps.push({
      id: 's5', label: '增长率改复合增长率', why: '原文三个“年均增长率”算法不一：3.56% = 总增幅 17.82% ÷ 5；16.06% 与 14.66% 是绝对增量 ÷ 5 后加百分号。',
      ef_per_capita: null, bc_per_capita: null, bc_deducted: null, deficit: null, deficit_deducted: null, by_land: null, bc_by_land: null,
      notes: [
        '总足迹 2006→2010：' + r(cagr(4.2525, 5.0102, 4) * 100, 2) + '%（原文 3.56%）。',
        '化石能源足迹：' + r(cagr(1.8020, 2.6050, 4) * 100, 2) + '%（原文 16.06%）。',
        '总赤字：' + r(cagr(3.79989, 4.53321, 4) * 100, 2) + '%（原文 14.66%）。',
        '2006—2010 只有 4 个年度间隔。'
      ]
    });
    steps.push({
      id: 's6', label: '牧草地量级异常检查', why: '2006 年牧草地足迹 0.7581 gha/人，按 107 kg/hm2 反推人均肉类约 150 kg，远超福建当年人均肉类产量与消费量。',
      ef_per_capita: null, bc_per_capita: null, bc_deducted: null, deficit: null, deficit_deducted: null, by_land: null, bc_by_land: null,
      notes: [
        '反推：0.7581 ÷ 0.54 × 107 = ' + r(0.7581 / 0.54 * 107, 1) + ' kg/人。',
        '2006 年福建人均肉类产量与消费量未核到官方数值，此处只标记异常，需原始工作表确认。',
        '该分项可能同样使用了产量口径，或使用了与三明文不同的单产。'
      ]
    });
    return steps;
  }

  // ================= 长汀 2000—2005（马璇等） =================
  var CHANGTING = {
    id: 'changting2000_2005',
    title: '长汀县 2000—2005 年（马璇等）',
    source: '马璇, 宗跃光, 刘志强《从GDP和生态足迹关联角度研究生态足迹结构——以福建长汀县为例》，《安徽农业科学》2007, 35(24):7540–7542',
    years: [2000, 2001, 2002, 2003, 2004, 2005],
    ef: {
      crop: [0.411, 0.397, 0.394, 0.403, 0.440, 0.459],
      forest: [0.091, 0.107, 0.115, 0.141, 0.111, 0.129],
      grazing: [0.399, 0.545, 0.514, 0.559, 0.614, 0.660],
      fishing: [0.126, 0.131, 0.180, 0.170, 0.192, 0.190],
      built: [0.002, 0.003, 0.003, 0.003, 0.003, 0.004],
      carbon: [0.055, 0.063, 0.051, 0.044, 0.058, 0.060],
      total: [1.085, 1.246, 1.256, 1.318, 1.419, 1.467]
    },
    bc: [0.695, 0.691, 0.687, 0.688, 0.688, 0.693],
    table2: {
      crop: { area: 28846.78, yf: 1.49, eqf: 2.11, percapita: 0.184 },
      grazing: { area: 99.69, yf: 6.50, eqf: 1.35, percapita: 0.002 },
      forest: { area: 254536.65, yf: 0.80, eqf: 1.35, percapita: 0.556 },
      fishing: { area: 5143.85, yf: 1, eqf: 0.35, percapita: 0.004 },
      built: { area: 5536.71, yf: 1.49, eqf: 2.11, percapita: 0.035 },
      total: 0.781, deducted: 0.688
    },
    eqfTable1: { crop: 2.11, forest: 1.35, grazing: 0.47, fishing: 0.35, built: 2.11, carbon: 1.35 },
    wanYuanGDP: { 2001: 2.85, 2003: 2.58, 2005: 2.25 },
    compare2003: { fujian: 1.658, national: 1.547, fujianWanYuan: 1.11, nationalWanYuan: 1.71, nanpingWanYuan: 2.08 }
  };

  function changtingSteps(year) {
    var d = CHANGTING;
    var i = d.years.indexOf(year);
    if (i < 0) { i = 3; year = d.years[i]; }
    var steps = [];
    var ef = C.emptyLands();
    ['crop', 'forest', 'grazing', 'fishing', 'built', 'carbon'].forEach(function (l) { ef[l] = d.ef[l][i]; });
    var efSum = C.sumLands(ef);
    var t2 = d.table2;
    var bcGha = C.emptyLands();
    ['crop', 'grazing', 'forest', 'fishing', 'built'].forEach(function (l) { bcGha[l] = t2[l].area * t2[l].yf * t2[l].eqf; });
    var bcTotal = C.sumLands(bcGha);
    var pop2003 = bcTotal / t2.total;
    steps.push({
      id: 's0', label: year + ' 年原文口径（表 3）', why: '直接引用原文人均分项与合计，承载力按表 2 的面积与因子。',
      ef_per_capita: r(efSum, 4), bc_per_capita: t2.total, bc_deducted: d.bc[i], deficit: r(efSum - t2.total, 4), deficit_deducted: r(efSum - d.bc[i], 4),
      by_land: scaleLands(ef, 1), bc_by_land: scaleLands(bcGha, 1 / pop2003),
      notes: [
        '表 3 分项和 ' + r(efSum, 4) + '，原文合计 ' + d.ef.total[i] + '。',
        '表 2 合计 ' + t2.total + ' gha/人（已扣 12% 前），原文扣除后 ' + t2.deducted + '。',
        '原文承载力公式写作 EC = N·ec = Σa·r·y，右端缺 N，量纲与“总承载力”不一致。'
      ]
    });
    steps.push({
      id: 's1', label: '分项与合计核对', why: '逐年检查表 3 的分项和与合计。',
      ef_per_capita: null, bc_per_capita: null, bc_deducted: null, deficit: null, deficit_deducted: null, by_land: null, bc_by_land: null,
      notes: d.years.map(function (y, k) {
        var s = 0;
        ['crop', 'forest', 'grazing', 'fishing', 'built', 'carbon'].forEach(function (l) { s += d.ef[l][k]; });
        return y + ' 年：分项和 ' + r(s, 3) + '，原文合计 ' + d.ef.total[k] + '，差 ' + r(s - d.ef.total[k], 3);
      }).concat(['2005 年差 0.035，不能用四舍五入解释；其余年份差 0.001—0.002。'])
    });
    var bcFix = C.emptyLands();
    ['crop', 'grazing', 'forest', 'fishing', 'built'].forEach(function (l) { bcFix[l] = t2[l].area * t2[l].yf * (l === 'grazing' ? d.eqfTable1.grazing : t2[l].eqf); });
    steps.push({
      id: 's2', label: '表 2 牧草地均衡因子 1.35 → 0.47', why: '表 1 给出牧草地均衡因子 0.47，表 2 的牧草地一行却用 1.35（林地值）；按表 1 改正。',
      ef_per_capita: r(efSum, 4), bc_per_capita: r(C.sumLands(bcFix) / pop2003, 4), bc_deducted: r(C.sumLands(bcFix) * 0.88 / pop2003, 4),
      deficit: r(efSum - C.sumLands(bcFix) / pop2003, 4), deficit_deducted: r(efSum - C.sumLands(bcFix) * 0.88 / pop2003, 4),
      by_land: scaleLands(ef, 1), bc_by_land: scaleLands(bcFix, 1 / pop2003),
      notes: [
        '牧草地承载力由 ' + r(t2.grazing.area * t2.grazing.yf * 1.35 / pop2003, 4) + ' 降为 ' + r(bcFix.grazing / pop2003, 4) + ' gha/人。',
        '总量变化很小（草地面积仅 99.69 公顷），但这是仅凭原文即可确认的内部矛盾。'
      ]
    });
    steps.push({
      id: 's3', label: '2003 年占比核对', why: '原文称耕地与草地各占 35% 和 42.4%，建筑用地与化石燃料用地分别占 0.1% 和 3.3%。',
      ef_per_capita: null, bc_per_capita: null, bc_deducted: null, deficit: null, deficit_deducted: null, by_land: null, bc_by_land: null,
      notes: [
        '耕地 0.403 ÷ 1.318 = ' + r(0.403 / 1.318 * 100, 1) + '%（原文 35%）。',
        '草地 0.559 ÷ 1.318 = ' + r(0.559 / 1.318 * 100, 1) + '%（原文 42.4%，一致）。',
        '建筑用地 0.003 ÷ 1.318 = ' + r(0.003 / 1.318 * 100, 2) + '%（原文 0.1%）。',
        '化石燃料用地 0.044 ÷ 1.318 = ' + r(0.044 / 1.318 * 100, 1) + '%（原文 3.3%，一致）。'
      ]
    });
    steps.push({
      id: 's4', label: '由表 2 与表 3 反推人口', why: '表 2 的面积与因子可反推 2003 年人口；表 3 各年承载力可反推人口序列，检验是否“同一套面积除以各年人口”。',
      ef_per_capita: null, bc_per_capita: null, bc_deducted: null, deficit: null, deficit_deducted: null, by_land: null, bc_by_land: null,
      notes: [
        '表 2 反推 2003 年人口约 ' + r(pop2003 / 10000, 1) + ' 万人。',
        '表 3 各年承载力反推：' + d.years.map(function (y, k) { return y + ' 年 ' + r(bcTotal * 0.88 / d.bc[k] / 10000, 1) + ' 万'; }).join('；') + '。',
        '序列在 48.8—49.4 万之间单调变化后回落，与“面积不变、人口变化”的解释一致。'
      ]
    });
    steps.push({
      id: 's5', label: '万元 GDP 足迹反推人均 GDP', why: '原文公式写作 10000·EF/GDP，未写明是人均还是总量。',
      ef_per_capita: null, bc_per_capita: null, bc_deducted: null, deficit: null, deficit_deducted: null, by_land: null, bc_by_land: null,
      notes: [
        '2003 年：10000 × 1.318 ÷ 2.58 = ' + r(10000 * 1.318 / 2.58, 0) + ' 元/人，与人均口径一致。',
        '2001 年 2.85、2005 年 2.25 呈下降，但原文未说明 GDP 是否按可比价计算，价格上升本身会压低该比值。'
      ]
    });
    steps.push({
      id: 's6', label: '增长分解与复合增长率', why: '原文只说“增长最快的是牧草地”，未给出增量贡献。',
      ef_per_capita: null, bc_per_capita: null, bc_deducted: null, deficit: null, deficit_deducted: null, by_land: null, bc_by_land: null,
      notes: [
        '2000→2005 合计净增 ' + r(1.467 - 1.085, 3) + ' gha/人；牧草地增加 ' + r(0.660 - 0.399, 3) + '，占 ' + r((0.660 - 0.399) / (1.467 - 1.085) * 100, 1) + '%。',
        '按原文合计，复合增长率 ' + r((Math.pow(1.467 / 1.085, 1 / 5) - 1) * 100, 2) + '%；按 2005 分项和 1.502 计为 ' + r((Math.pow(1.502 / 1.085, 1 / 5) - 1) * 100, 2) + '%。',
        '回归模型含 5 个自变量与截距、样本为 6 年，残差自由度为零，无法做常规显著性检验。'
      ]
    });
    return steps;
  }

  // ================= 三明 2023 土地底表（可导入） =================
  var SANMING2023 = {
    id: 'sanming2023_landbase',
    title: '三明市 2023 年土地底表（可导入，无能源与消费数据）',
    source: '三明市自然资源局 2023 年度国土变更调查（城镇村及工矿、交通运输等分项）；2025 年常住人口 240.1 万',
    year: 2023,
    population: 2401000,
    areas: { crop: 164322.42, orchard: 63285.33, forest: 1891818.75, grazing: 11474.41, wetland: 480.07, built: 61289.21 + 31555.56 },
    note: '能源平衡表与分品种居民消费数据未查到，因此只能算承载力，不能算足迹。',
    urls: ['http://zrzyj.sm.gov.cn/xxgk/xzsp/202412/t20241209_2084861.htm', 'https://www.sm.gov.cn/zw/tjxx/tjgb/202606/t20260615_2215907.htm']
  };

  var CASES = {
    sanming2020: { meta: SANMING, steps: sanmingSteps },
    fujian2006_2010: { meta: FUJIAN, steps: fujianSteps, series: fujianSeries },
    changting2000_2005: { meta: CHANGTING, steps: changtingSteps },
    sanming2023_landbase: { meta: SANMING2023, steps: null }
  };

  function list() {
    return Object.keys(CASES).map(function (id) { return { id: id, title: CASES[id].meta.title, source: CASES[id].meta.source, hasSteps: !!CASES[id].steps }; });
  }
  function reproduce(id, opts) {
    var c = CASES[id];
    if (!c) { throw new Error('未知算例 ' + id); }
    var out = { id: id, meta: c.meta, steps: c.steps ? c.steps(opts && opts.year) : [], series: c.series ? c.series() : null };
    if (id === 'sanming2023_landbase') {
      var bc = C.biocapacity({ crop: SANMING2023.areas.crop + SANMING2023.areas.orchard, forest: SANMING2023.areas.forest, grazing: SANMING2023.areas.grazing, fishing: 0, built: SANMING2023.areas.built }, { eqfSet: 'nfa-2026-derived', yfSet: 'china-2026-derived', population: SANMING2023.population });
      out.biocapacity = { gha_by_land: C.roundLands(bc.gha_by_land), gha: r(bc.gha_total), per_capita: r(bc.gha_per_capita), per_capita_deducted: r(bc.gha_per_capita_deducted) };
      out.note = SANMING2023.note;
    }
    return out;
  }

  return { CASES: CASES, SANMING: SANMING, FUJIAN: FUJIAN, CHANGTING: CHANGTING, SANMING2023: SANMING2023, list: list, reproduce: reproduce, fujianSeries: fujianSeries };
}));