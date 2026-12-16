/* 生态足迹计算器 · 预置算例（cases.js）：三个福建案例的转录数据与逐步修正 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./params.js'), require('./calc.js'));
  else { root.EF = root.EF || {}; root.EF.cases = factory(root.EF.params, root.EF.calc); }
}(typeof self !== 'undefined' ? self : this, function (P, C) {
  'use strict';
  const r = C.round, LAND5 = ['crop', 'forest', 'grazing', 'fishing', 'built'];
  const lands = (o) => ({ ...C.emptyLands(), ...(o || {}) });
  const scaleLands = (a, k) => Object.fromEntries(C.LANDS.map((l) => [l, r((a[l] || 0) * k, 4)]));
  const noteStep = (id, label, why, notes) => ({ id, label, why, ef_per_capita: null, bc_per_capita: null, bc_deducted: null, deficit: null, deficit_deducted: null, by_land: null, bc_by_land: null, notes });
  const mk = (id, label, why, ef, bc, pop, notes, extra) => {
    const eT = C.sumLands(ef), bT = C.sumLands(bc);
    return { id, label, why, ef_per_capita: r(eT / pop), bc_per_capita: r(bT / pop), bc_deducted: r(bT * 0.88 / pop), deficit: r((eT - bT) / pop), deficit_deducted: r((eT - bT * 0.88) / pop), by_land: scaleLands(ef, 1 / pop), bc_by_land: scaleLands(bc, 1 / pop), notes: notes || [], ...(extra || {}) };
  };

  // ================= 三明 2020（戚晓芳） =================
  const SANMING = {
    id: 'sanming2020', title: '三明市 2020 年（戚晓芳）',
    source: '戚晓芳《三明市生态足迹计算与分析》，《科学咨询》2022 年第 23 期，第 8–10 页', abstract: 'https://journal.yuanpingjia.com.cn/Journal/ArticleDetails/969689', year: 2020,
    evidence: '戚晓芳，第 9 页表 1–3、第 10 页表 4。文中用 287.86 万人，表 3 的电力行未独立注明单位。',
    population: { demand: 2878600, supplyImplied: 2480000, census2020: 2486450 },
    land: { crop: 188725.5, grazing: 142.7, orchard: 47475.6, forest: 1866458.4, otherAgri: 62677.4, built: 54952.7, unused: 72446.4, total: 2292878.7, waterDerived: 18104 },
    bio: [['grain', 477934000], ['oil', 29678370], ['vegetables', 296754900], ['meat', 70007550], ['eggs', 70093910], ['poultry', 34514410], ['fish', 45021300], ['sugar', 14824790], ['fruit', 137741000], ['milk', 30628300], ['timber', 620000]].map(([product, amount]) => ({ product, amount })),
    energy: { rawcoal: 8314597, washedcoal: 594887, coke: 2164953, crude: 0, gasoline: 1707, kerosene: 97, diesel: 13238, fueloil: 1052, lpg: 618, naturalgas: 15101, otheroil: 418 },
    electricity_kWh: 9204927000,
    paperEnergyCoef: { rawcoal: 55, washedcoal: 55, coke: 55, crude: 93, gasoline: 93, kerosene: 93, diesel: 93, fueloil: 71, lpg: 71, naturalgas: 93, otheroil: 93, electricity: 1000 },
    paperNcv: { fueloil: 50.2 },
    paperYF: { crop: 2.464, grazing: 3.619, forest: 1.32, built: 2.464, fishing: 1.1 },
    paperTable4: { demand: { crop: 0.4332, grazing: 0.1321, forest: 0.1191, built: 0.0106, fishing: 0.1079, carbon: 1.7312, total: 2.5340 }, supply: { crop: 0.1875, grazing: 0, forest: 0.9934, built: 0.0546, fishing: 0.0080, total: 1.2435, deducted: 1.0943 }, deficit: 1.4397 }
  };

  function sanmingSupply(withEqf, withOrchard) {
    const d = SANMING, y = d.paperYF, eq = withEqf ? { crop: 2.8, forest: 1.1, built: 2.8, fishing: 0.2, grazing: 0.5 } : { crop: 1, forest: 1, built: 1, fishing: 1, grazing: 1 };
    const by = { crop: (d.land.crop + (withOrchard ? d.land.orchard : 0)) * y.crop * eq.crop, forest: d.land.forest * y.forest * eq.forest, built: d.land.built * y.built * eq.built, fishing: d.land.waterDerived * y.fishing * eq.fishing, grazing: d.land.grazing * y.grazing * eq.grazing, carbon: 0 };
    return { by, total: C.sumLands(by) };
  }

  // 三明统计年鉴 2021 表 5-15。换算人口沿用项目转录，隔离禽蛋对应差异。
  const yearbookBio = SANMING.bio.map(({ product, amount }) => {
    const kg = { poultry: 24.35, eggs: 11.99 }[product];
    return { product, amount: kg === undefined ? amount : kg * SANMING.population.demand };
  });
  function sanmingComparison() {
    const perCapita = items => C.bioFootprint(items, { eqfSet: 'legacy-1999', yieldSet: 'legacy-1990s' }).gha / SANMING.population.demand;
    return { original_bio: perCapita(SANMING.bio), adjusted_bio: perCapita(yearbookBio), industrial_kWh: 10445390000, industrial_gas_m3: 21000000,
      food_source: 'http://tjj.sm.gov.cn/xxgk/tjnj/2021tjnj/cn/html/0515.html', energy_source: 'http://tjj.sm.gov.cn/xxgk/tjnj/2021tjnj/cn/html/0909.html' };
  }

  function sanmingSteps() {
    const d = SANMING, popD = d.population.demand, popC = d.population.census2020;
    const bio = C.bioFootprint(d.bio, { eqfSet: 'legacy-1999', yieldSet: 'legacy-1990s' });
    const legacyEnergy = { eqfSet: 'legacy-1999', coefOverrides: d.paperEnergyCoef, ncvOverrides: d.paperNcv };
    const enPaper = C.legacyEnergyFootprint({ fuels: d.energy, electricity_kWh: d.electricity_kWh }, { ...legacyEnergy, electricityScale: 0.1 });
    const efTot = Object.fromEntries(C.LANDS.map((l) => [l, bio.gha_by_land[l] + enPaper.gha_by_land[l]]));
    const sup0 = sanmingSupply(false, false), sup2 = sanmingSupply(true, false), sup3 = sanmingSupply(true, true);
    const enFixed = C.legacyEnergyFootprint({ fuels: d.energy, electricity_kWh: d.electricity_kWh }, legacyEnergy);
    const efS5 = Object.fromEntries(C.LANDS.map((l) => [l, bio.gha_by_land[l] + enFixed.gha_by_land[l]]));
    const coal = C.fuelCO2('rawcoal', d.energy.rawcoal), K = C.carbonK({ eqfSet: 'nfa-2026-derived' }), coalModern = coal.co2_t * K.K, coalLegacy = (d.energy.rawcoal * 20.934 / 55) * 1.1;
    const efS6 = { ...efS5, carbon: efS5.carbon - coalLegacy + coalModern };
    const allFuels = Object.fromEntries(Object.entries(d.energy).map(([k, v]) => [k === 'kerosene' ? 'otherkerosene' : k, v]));
    const modern = C.energyFootprint({ fuels: allFuels, electricity_kWh: d.electricity_kWh, gridFactor: P.value('elec.co2.福建'), boundary: 'primary' }, { eqfSet: 'nfa-2026-derived' });
    const efS7 = { ...bio.gha_by_land, carbon: modern.gha };
    const bioMod = C.bioFootprint(yearbookBio.filter(item => item.product !== 'sugar'), { eqfSet: 'nfa-2026-derived', yieldSet: 'fao-2024' });
    const efS8 = { ...bioMod.gha_by_land, carbon: modern.gha };
    const bcMod = C.biocapacity({ crop: d.land.crop + d.land.orchard, forest: d.land.forest, grazing: d.land.grazing, fishing: d.land.waterDerived, built: d.land.built }, { eqfSet: 'nfa-2026-derived', yfSet: 'china-2026-derived', population: popC });
    return [
      { id: 's0', label: '刊载口径（表 4）', why: '按第 10 页表 4 的人均数值列示。', ef_per_capita: 2.5340, bc_per_capita: 1.2435, bc_deducted: 1.0943, deficit: r(d.paperTable4.demand.total - d.paperTable4.supply.total, 4), deficit_deducted: 1.4397, by_land: lands(d.paperTable4.demand), bc_by_land: lands(d.paperTable4.supply), notes: ['需求侧人口 287.86 万（核对为 2020 年末户籍人口），供给侧人均面积对应约 248 万。', '表 4 耕地供给列 0.0761 × 2.464 ≈ 0.1875，未再乘 2.8。', '表 2 鲜蛋 70093.91 吨、肉禽类 34514.41 吨，恰与年鉴按户籍人口换算的对应关系相反。'] },
      mk('s1', '由转录总量与系数复算（需求侧户籍人口，电力按转录人均折算）', '用转录表 2、表 3 的消费总量、世界单产、能源地系数和 1999 年均衡因子重算，检验表 4 能否复现。', efTot, sup0.by, popD, [
        '原煤人均 1.0994 hm2，转录为 1.1008，差 0.13%（转录人均值隐含人口 287.53 万）。',
        '液体燃料与天然气转录统一取 93 GJ/hm2（Wackernagel 1999 年算例为液体 71、天然气 93），此处按转录复现。',
        '表 3 燃料油按原表 50.2 GJ/t 折算。电力行列出 92.04927、11.84 和 3.7861 GJ/人，未单列电量单位。',
        '本步的承载力也按户籍人口折算，因此低于转录的 1.2435；转录供给侧人均对应约 248 万人，两侧人口不一致。'
      ], { delta_vs_paper: { ef: r(C.sumLands(efTot) / popD - 2.5340), bc: r(sup0.total / popD - 1.2435) } }),
      mk('s2', '统一人口（第七次人口普查 2,486,450 人）', '需求侧用户籍人口、供给侧用约 248 万，两侧口径不一致；统一用七普常住人口。', efTot, sup0.by, popC, [`需求侧人均足迹按人口比例放大 ${r(popD / popC, 4)} 倍。`, '供给侧人均面积原本已接近七普人口，变化很小。']),
      mk('s3', '供给侧补乘均衡因子', '转录值与只乘产量因子的结果接近；补乘 1999 年均衡因子（耕地与建设用地 2.8、林地 1.1、水域 0.2、草地 0.5）。', efTot, sup2.by, popC, ['按第 9 页供给公式补入均衡因子，保持表 4 所列产量因子不变。']),
      mk('s4', '园地计入供给（其他农用地单列）', '转录表 1 的园地 47,475.6 公顷与其他农用地 62,677.4 公顷完全未进入表 4 供给侧；园地按耕地计。', efTot, sup3.by, popC, [
        `园地按耕地计入：+${r(d.land.orchard * d.paperYF.crop * 2.8 / popC, 4)} gha/人。`,
        `其他农用地（坑塘水面、农村道路、设施农用地、田坎等）构成不明，未计入；按 50% 折成耕地另计约 +${r(d.land.otherAgri * 0.5 * d.paperYF.crop * 2.8 / popC, 4)} gha/人。`,
        '表 4 供给侧“水域 0.0073 hm2/人”在表 1 中没有对应地类，此处按 18,104 公顷反推，来源不明。'
      ], { otherAgriHalf: r((sup3.total + d.land.otherAgri * 0.5 * d.paperYF.crop * 2.8) / popC, 4) }),
      mk('s5', '电力单位敏感性情景', '若将 92.04927 解作亿千瓦时，将 11.84 解作 MJ/kWh，按 287.86 万人得 37.8609 GJ/人，约为表 3 的十倍。', efS5, sup3.by, popC, [`本情景电力项 +${r((enFixed.gha_by_land.built - enPaper.gha_by_land.built) / popC, 4)} gha/人。`, '仅检验假设的单位，表 3 未给出足以确认这一解读的单位说明。']),
      mk('s6', '原煤改现行碳口径（部分现代化）', '只把原煤一项从“能源地”改为“排放量 × 吸碳强度”，其余能源仍沿用转录；用于展示误差量级。', efS6, sup3.by, popC, [
        `原煤 831.46 万吨 × ${r(coal.co2_t / d.energy.rawcoal, 4)} tCO2/t = ${r(coal.co2_t / 1e6, 3)} 百万吨 CO2；人均 ${r(coal.co2_t / popC, 3)} tCO2。`,
        `K = ${r(K.K, 4)} gha·年/tCO2（2026 版账户反推均衡因子 + 账户口径海洋份额 + 固碳率 0.73）。`,
        `原煤一项由 ${r(coalLegacy / popC, 4)} 升到 ${r(coalModern / popC, 4)} gha/人。`,
        '不是完整重算：洗精煤、焦炭与原煤之间的转换重复未排除。'
      ]),
      mk('s7', '燃料改现行碳口径（重复风险情景）', '按已知燃料系数折算 CO₂。一次能源口径不再加入电力。', efS7, sup3.by, popC, [
        `CO2 合计 ${r(modern.co2_t / 1e6, 3)} 百万吨；碳足迹 ${r(modern.gha / popC, 4)} gha/人（区间 ${r(modern.gha_low / popC, 3)}—${r(modern.gha_high / popC, 3)}）。`,
        '洗精煤、焦炭与原煤并列有重复计算风险。未取得能源平衡表，无法确定偏差方向和总量。',
        '按账户口径，电力应与发电用煤二选一；缺少能源平衡表时无法拆分。', ...modern.warnings
      ]),
      mk('s8', '口径对照：2026 版参数替换', '使用 FAOSTAT 作物参数与 2026 版反推均衡因子。年鉴糖果糕点缺成分数据，不作成品糖计入；承载力用 2026 版账户隐含的中国产量因子。仅作口径对照。', efS8, bcMod.gha_by_land, popC, [
        '沿用历史畜禽、水产和木材单产。已按年鉴对应禽、蛋数量。糖果糕点缺成分数据，足迹为已知项小计。',
        '账户地类面积与国土调查口径不同，承载力只能作近似。', ...bioMod.warnings
      ])
    ];
  }

  // ================= 福建 2006—2010（郑淑娟） =================
  const FUJIAN = {
    id: 'fujian2006_2010', title: '福建省 2006—2010 年（郑淑娟）',
    source: '郑淑娟《福建省2006－2010年生态足迹计算与分析》，《安徽农学通报》2012, 18(09):32–34',
    evidence: '郑淑娟，第 32 页第 1.4 节、第 33 页表 1–3。原表用负值表示赤字，本工具另列需求减供给的结果。',
    years: [2006, 2007, 2008, 2009, 2010], population: [35580000, 35810000, 36040000, 36270000, 36930000],
    ef: { crop: [0.3171, 0.3196, 0.3330, 0.3380, 0.3328], grazing: [0.7581, 0.5381, 0.5934, 0.5953, 0.6034], fishing: [1.1164, 1.1270, 1.1666, 1.1915, 1.2067], forest: [0.2347, 0.2330, 0.2426, 0.1752, 0.2258], built: [0.0242, 0.0247, 0.0312, 0.0326, 0.0366], carbon: [1.8020, 2.0610, 2.1530, 2.4030, 2.6050], total: [4.2525, 4.3034, 4.5198, 4.7356, 5.0102] },
    bc: { crop: [0.17592, 0.17427, 0.17355, 0.17318, 0.18144], grazing: [0.00001, 0.00001, 0.00001, 0.00001, 0.00001], forest: [0.24249, 0.24078, 0.23913, 0.23972, 0.25698], fishing: [0.00158, 0.00157, 0.00158, 0.00157, 0.00128], built: [0.03257, 0.03336, 0.03399, 0.03422, 0.03725], total: [0.45257, 0.44999, 0.44825, 0.44870, 0.47695], available: [0.39826, 0.39599, 0.39446, 0.39485, 0.41971] },
    deficitTable: { total: [-3.79989, -3.85342, -4.07156, -4.28693, -4.53321], crop: [-0.14118, -0.14533, -0.15945, -0.16482, -0.15132], grazing: [-0.75809, -0.53809, -0.59339, -0.59529, -0.60337], forest: [0.00779, 0.00778, -0.00347, 0.06452, 0.03122], fishing: [-1.11482, -1.12543, -1.16502, -1.18993, -1.20541], built: [0.00841, 0.00865, 0.00278, 0.00159, 0.00068], carbon: [-1.80200, -2.06100, -2.15300, -2.40300, -2.60500] },
    eqf: { crop: 2.82, grazing: 0.54, forest: 1.14, carbon: 2.82, built: 1.14, fishing: 0.22 },
    yf: { crop: 1.66, grazing: 0.19, forest: 0.91, carbon: 0, built: 1.66, fishing: 1.00 },
    waterProduction_t: { 2009: 5697000, 2010: 5874200 }, waterYield: 29, meatYield: 107
  };

  function fujianSeries() {
    const d = FUJIAN;
    return d.years.map((year, i) => {
      const efSum = C.LANDS.reduce((s, l) => s + d.ef[l][i], 0), bcSum = LAND5.reduce((s, l) => s + d.bc[l][i], 0);
      const efFossilFix = efSum - d.ef.carbon[i] + d.ef.carbon[i] * 1.14 / 2.82;
      const efFullFix = efFossilFix - d.ef.built[i] + d.ef.built[i] * 2.82 / 1.14;
      const bcFullFix = bcSum - d.bc.built[i] + d.bc.built[i] * 2.82 / 1.14;
      return { year, population: d.population[i], ef_paper: r(efSum, 4), ef_paper_table: d.ef.total[i], bc_paper: r(bcSum, 5), bc_paper_table: d.bc.total[i], bc_available: d.bc.available[i], deficit_paper_table: d.deficitTable.total[i], deficit_from_unadjusted: r(d.ef.total[i] - d.bc.total[i], 5), deficit_from_available: r(d.ef.total[i] - d.bc.available[i], 5), ef_fossil_fix: r(efFossilFix, 4), ef_full_fix: r(efFullFix, 4), bc_full_fix: r(bcFullFix, 5), bc_full_fix_available: r(bcFullFix * 0.88, 5), deficit_full_fix_available: r(efFullFix - bcFullFix * 0.88, 4), water_paper: d.ef.fishing[i], water_consumption_15_1kg: r(15.1 / d.waterYield * 0.22, 4) };
    });
  }

  function fujianSteps(year) {
    const d = FUJIAN; let i = d.years.indexOf(year); if (i < 0) { i = d.years.length - 1; year = d.years[i]; }
    const ef = Object.fromEntries(C.LANDS.map((l) => [l, d.ef[l][i]])), bc = { ...Object.fromEntries(LAND5.map((l) => [l, d.bc[l][i]])), carbon: 0 };
    const efSum = C.sumLands(ef), bcSum = C.sumLands(bc);
    const efFossil = { ...ef, carbon: ef.carbon * 1.14 / 2.82 };
    const efFull = { ...efFossil, built: ef.built * 2.82 / 1.14 }, bcFull = { ...bc, built: bc.built * 2.82 / 1.14 };
    const efWater = { ...efFull, fishing: 15.1 / d.waterYield * 0.22 };
    const cagr = (a, b, n) => r((Math.pow(b / a, 1 / n) - 1) * 100, 2);
    return [
      mk('s0', year + ' 年分项复算（表 1、表 2）', '按分项求和，刊载合计另列。', ef, bc, 1, [`表 1 分项和 ${r(efSum, 4)}，转录合计 ${d.ef.total[i]}。`, `表 2 分项和 ${r(bcSum, 5)}，转录合计 ${d.bc.total[i]}；可利用承载力（扣 12%）${d.bc.available[i]}。`, `表 3 总赤字 ${d.deficitTable.total[i]} 的绝对值接近“足迹 − 未扣 12% 的承载力”，与文字中“已扣除 12%”的表述不一致。`]),
      mk('s1', '单项修正：化石能源用地均衡因子 2.82 → 1.14', '转录把化石能源用地与建设用地的均衡因子对调；此处只改化石能源一项，其余不动（与专题报告一致）。', efFossil, bc, 1, [`化石能源足迹 ${ef.carbon} → ${r(efFossil.carbon, 4)} gha/人。`, `修正后总足迹 ${r(C.sumLands(efFossil), 4)}。`]),
      mk('s2', '完整对调修正：建设用地同步改为 2.82', '若认定是“对调”，建设用地一项也应从 1.14 改回 2.82；只改化石能源会低估修正幅度。', efFull, bcFull, 1, [`建设用地足迹 ${ef.built} → ${r(efFull.built, 4)}；建设用地承载力 ${bc.built} → ${r(bcFull.built, 5)}。`, `修正后总足迹 ${r(C.sumLands(efFull), 4)}，承载力 ${r(C.sumLands(bcFull), 5)}。`, '这一条是本次复核新增的：专题报告只做了单项敏感性。']),
      mk('s3', '总赤字改用扣 12% 的可利用承载力', '表 3 的总赤字用未扣除的承载力计算；改为与文字一致的口径。', efFull, bcFull, 1, [`转录口径赤字 ${d.deficitTable.total[i]}；改用可利用承载力后 ${r(C.sumLands(efFull) - C.sumLands(bcFull) * 0.88, 4)}（按完整对调修正的足迹）。`, `按转录足迹与可利用承载力计算：${r(d.ef.total[i] - d.bc.available[i], 5)}。`]),
      mk('s4', '水产品由产量口径改消费口径（示意）', '2009、2010 年转录值与用全省水产品产量反推的结果接近，数据来源待核。用 2024 年全国人均 15.1 kg 作对照。', efWater, bcFull, 1, [`转录水域足迹 ${ef.fishing} → 示意值 ${r(efWater.fishing, 4)} gha/人。`, '福建省级居民水产品消费量未查到，此处只是量级示意，不能当作重算结果。', '2010 年转录 1.2067 = 587.42 万吨 ÷ 3693 万人 ÷ 29 × 0.22，四位小数吻合。']),
      noteStep('s5', '增长率改复合增长率', '转录三个“年均增长率”算法不一：3.56% = 总增幅 17.82% ÷ 5；16.06% 与 14.66% 是绝对增量 ÷ 5 后加百分号。', [`总足迹 2006→2010：${cagr(4.2525, 5.0102, 4)}%（转录 3.56%）。`, `化石能源足迹：${cagr(1.8020, 2.6050, 4)}%（转录 16.06%）。`, `总赤字：${cagr(3.79989, 4.53321, 4)}%（转录 14.66%）。`, '2006—2010 只有 4 个年度间隔。']),
      noteStep('s6', '牧草地量级异常检查', '2006 年牧草地足迹 0.7581 gha/人，按 107 kg/hm2 反推人均肉类约 150 kg，远超福建当年人均肉类产量与消费量。', [`反推：0.7581 ÷ 0.54 × 107 = ${r(0.7581 / 0.54 * 107, 1)} kg/人。`, '2006 年福建人均肉类产量与消费量未核到官方数值，此处只标记异常，需原始工作表确认。', '该分项可能同样使用了产量口径，或使用了与三明文不同的单产。'])
    ];
  }

  // ================= 长汀 2000—2005（马璇等） =================
  const CHANGTING = {
    id: 'changting2000_2005', title: '长汀县 2000—2005 年（马璇等）',
    source: '马璇, 宗跃光, 刘志强《从GDP和生态足迹关联角度研究生态足迹结构——以福建长汀县为例》，《安徽农业科学》2007, 35(24):7540–7542',
    evidence: '马璇等，第 7540 页表 1、第 7541 页表 2–3 及第 3.2.1 节。刊载合计与分项和分别保留。',
    years: [2000, 2001, 2002, 2003, 2004, 2005],
    ef: { crop: [0.411, 0.397, 0.394, 0.403, 0.440, 0.459], forest: [0.091, 0.107, 0.115, 0.141, 0.111, 0.129], grazing: [0.399, 0.545, 0.514, 0.559, 0.614, 0.660], fishing: [0.126, 0.131, 0.180, 0.170, 0.192, 0.190], built: [0.002, 0.003, 0.003, 0.003, 0.003, 0.004], carbon: [0.055, 0.063, 0.051, 0.044, 0.058, 0.060], total: [1.085, 1.246, 1.256, 1.318, 1.419, 1.467] },
    bc: [0.695, 0.691, 0.687, 0.688, 0.688, 0.693],
    table2: { crop: { area: 28846.78, yf: 1.49, eqf: 2.11, percapita: 0.184 }, grazing: { area: 99.69, yf: 6.50, eqf: 1.35, percapita: 0.002 }, forest: { area: 254536.65, yf: 0.80, eqf: 1.35, percapita: 0.556 }, fishing: { area: 5143.85, yf: 1, eqf: 0.35, percapita: 0.004 }, built: { area: 5536.71, yf: 1.49, eqf: 2.11, percapita: 0.035 }, total: 0.781, deducted: 0.688 },
    eqfTable1: { crop: 2.11, forest: 1.35, grazing: 0.47, fishing: 0.35, built: 2.11, carbon: 1.35 },
    wanYuanGDP: { 2001: 2.85, 2003: 2.58, 2005: 2.25 }, compare2003: { fujian: 1.658, national: 1.547, fujianWanYuan: 1.11, nationalWanYuan: 1.71, nanpingWanYuan: 2.08 }
  };

  function changtingSteps(year) {
    const d = CHANGTING; let i = d.years.indexOf(year); if (i < 0) { i = 3; year = d.years[i]; }
    const ef = Object.fromEntries(C.LANDS.map((l) => [l, d.ef[l][i]])), efSum = C.sumLands(ef), t2 = d.table2;
    const bcGha = { ...Object.fromEntries(LAND5.map((l) => [l, t2[l].area * t2[l].yf * t2[l].eqf])), carbon: 0 };
    const bcTotal = C.sumLands(bcGha), pop2003 = bcTotal / t2.total;
    const bcFix = { ...bcGha, grazing: t2.grazing.area * t2.grazing.yf * d.eqfTable1.grazing };
    const bcFixSum = C.sumLands(bcFix);
    const lands2003 = Object.fromEntries(C.LANDS.map(l => [l, d.ef[l][3]])), ef2003 = C.sumLands(lands2003);
    return [
      { id: 's0', label: year + ' 年分项复算（表 3）', why: '按表 3 分项相加，另列刊载合计。表 2 面积与因子只对应 2003 年。', ef_per_capita: r(efSum, 4), published_ef: d.ef.total[i], bc_per_capita: year === 2003 ? t2.total : null, bc_deducted: d.bc[i], deficit: year === 2003 ? r(efSum - t2.total, 4) : null, deficit_deducted: r(efSum - d.bc[i], 4), by_land: scaleLands(ef, 1), bc_by_land: year === 2003 ? scaleLands(bcGha, 1 / pop2003) : null, notes: [`表 3 分项和 ${r(efSum, 4)}，转录合计 ${d.ef.total[i]}。`, `表 2 合计 ${t2.total} gha/人（扣 12% 前），转录扣除后 ${t2.deducted}。`, '表 2 给出各地类总面积，乘产量因子和均衡因子后求和即为总承载力，除以人口才得人均值。'] },
      noteStep('s1', '分项与合计核对', '逐年检查表 3 的分项和与合计。', d.years.map((y, k) => { const s = C.LANDS.reduce((a, l) => a + d.ef[l][k], 0); return `${y} 年：分项和 ${r(s, 3)}，转录合计 ${d.ef.total[k]}，差 ${r(s - d.ef.total[k], 3)}`; }).concat(['2005 年差 0.035，不能用四舍五入解释；其余年份差值的绝对值不超过 0.002。'])),
      { id: 's2', label: '2003 年表 2 牧草地均衡因子 1.35 → 0.47', why: '表 1 给出牧草地均衡因子 0.47，表 2 的牧草地一行却用 1.35（林地值）；按表 1 改正。', ef_per_capita: r(ef2003, 4), bc_per_capita: r(bcFixSum / pop2003, 4), bc_deducted: r(bcFixSum * 0.88 / pop2003, 4), deficit: r(ef2003 - bcFixSum / pop2003, 4), deficit_deducted: r(ef2003 - bcFixSum * 0.88 / pop2003, 4), by_land: scaleLands(lands2003, 1), bc_by_land: scaleLands(bcFix, 1 / pop2003), notes: [`牧草地承载力由 ${r(bcGha.grazing / pop2003, 4)} 降为 ${r(bcFix.grazing / pop2003, 4)} gha/人。`, '总量变化很小（草地面积仅 99.69 公顷），但这是仅凭转录即可确认的内部矛盾。'] },
      noteStep('s3', '2003 年占比核对', '第 7541 页正文写耕地与草地各占 30.5% 和 42.4%，建筑用地与化石燃料用地分别占 0.1% 和 3.3%。', [`耕地 0.403 ÷ 1.318 = ${r(0.403 / 1.318 * 100, 1)}%（正文 30.5%，差异可由舍入解释）。`, `草地 0.559 ÷ 1.318 = ${r(0.559 / 1.318 * 100, 1)}%（转录 42.4%，一致）。`, `建筑用地 0.003 ÷ 1.318 = ${r(0.003 / 1.318 * 100, 2)}%（转录 0.1%）。`, `化石燃料用地 0.044 ÷ 1.318 = ${r(0.044 / 1.318 * 100, 1)}%（转录 3.3%，一致）。`]),
      noteStep('s4', '由表 2 与表 3 反推人口', '表 2 的面积与因子可反推 2003 年人口；表 3 各年承载力可反推人口序列，检验是否“同一套面积除以各年人口”。', [`表 2 反推 2003 年人口约 ${r(pop2003 / 10000, 1)} 万人。`, `表 3 各年承载力反推：${d.years.map((y, k) => `${y} 年 ${r(bcTotal * 0.88 / d.bc[k] / 10000, 1)} 万`).join('；')}。`, '序列在 48.8—49.4 万之间单调变化后回落，与“面积不变、人口变化”的解释一致。']),
      noteStep('s5', '万元 GDP 足迹反推人均 GDP', '转录公式写作 10000·EF/GDP，未写明是人均还是总量。', [`2003 年：10000 × 1.318 ÷ 2.58 = ${r(10000 * 1.318 / 2.58, 0)} 元/人，与人均口径一致。`, '2001 年 2.85、2005 年 2.25 呈下降，但转录未说明 GDP 是否按可比价计算，价格上升本身会压低该比值。']),
      noteStep('s6', '增长分解与复合增长率', '转录只说“增长最快的是牧草地”，未给出增量贡献。', [`2000→2005 合计净增 ${r(1.467 - 1.085, 3)} gha/人；牧草地增加 ${r(0.660 - 0.399, 3)}，占 ${r((0.660 - 0.399) / (1.467 - 1.085) * 100, 1)}%。`, `按转录合计，复合增长率 ${r((Math.pow(1.467 / 1.085, 1 / 5) - 1) * 100, 2)}%；按 2005 分项和 1.502 计为 ${r((Math.pow(1.502 / 1.085, 1 / 5) - 1) * 100, 2)}%。`, '回归模型含 5 个自变量与截距、样本为 6 年，残差自由度为零，无法做常规显著性检验。'])
    ];
  }

  const SANMING2023 = {
    id: 'sanming2023_landbase', title: '三明市 2023 年土地底表（可导入，无能源与消费数据）',
    source: '三明市自然资源局 2023 年度国土变更调查（城镇村及工矿、交通运输等分项）；2025 年常住人口 240.1 万',
    year: 2023, population: 2401000,
    areas: { crop: 164322.42, orchard: 63285.33, forest: 1891818.75, grazing: 11474.41, wetland: 480.07, built: 61289.21 + 31555.56 },
    note: '缺水域面积，只显示已知地类承载力小计。缺能源和消费数据，无法计算总足迹。',
    urls: ['http://zrzyj.sm.gov.cn/xxgk/xzsp/202412/t20241209_2084861.htm', 'https://www.sm.gov.cn/zw/tjxx/tjgb/202606/t20260615_2215907.htm']
  };

  const CASES = {
    sanming2020: { meta: SANMING, steps: sanmingSteps },
    fujian2006_2010: { meta: FUJIAN, steps: fujianSteps, series: fujianSeries },
    changting2000_2005: { meta: CHANGTING, steps: changtingSteps },
    sanming2023_landbase: { meta: SANMING2023, steps: null }
  };
  const cache = Object.create(null);
  const list = () => Object.keys(CASES).map((id) => ({ id, title: CASES[id].meta.title, source: CASES[id].meta.source, hasSteps: !!CASES[id].steps }));
  function reproduce(id, opts) {
    const c = CASES[id];
    if (!c) throw new Error('未知算例 ' + id);
    const y = opts && opts.year !== undefined ? opts.year : '';
    const key = id + '|' + y;
    if (cache[key]) return JSON.parse(JSON.stringify(cache[key]));
    const out = { id, meta: c.meta, steps: c.steps ? c.steps(opts && opts.year) : [], series: c.series ? c.series() : null };
    if (c.meta.evidence) out.evidence = c.meta.evidence;
    if (id === 'sanming2020') out.comparison = sanmingComparison();
    if (id === 'sanming2023_landbase') {
      const bc = C.biocapacity(SANMING2023.areas, { eqfSet: 'nfa-2026-derived', yfSet: 'china-2026-derived', population: SANMING2023.population });
      out.biocapacity = { known_gha: r(bc.known_gha), missing: bc.missing, gha_by_land: C.roundLands(bc.gha_by_land), gha: r(bc.gha_total), per_capita: r(bc.gha_per_capita), per_capita_deducted: r(bc.gha_per_capita_deducted) };
      out.note = SANMING2023.note;
    }
    cache[key] = out;
    return JSON.parse(JSON.stringify(out));
  }

  return { CASES, SANMING, FUJIAN, CHANGTING, SANMING2023, list, reproduce, fujianSeries };
}));
