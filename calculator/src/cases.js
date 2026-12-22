/* 生态足迹计算器 · 预置算例（cases.js）：三个福建案例的原表转录、复算与替代情景 */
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
    paperTable4: { demand: { crop: 0.4332, grazing: 0.1321, forest: 0.1191, built: 0.0106, fishing: 0.1079, carbon: 1.7312, total: 2.5340 }, supply: { crop: 0.1875, grazing: 0, forest: 0.9934, built: 0.0546, fishing: 0.0080, total: 1.2435, deducted: 1.0943 } },
    derivedDeficit: 1.4397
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
      { id: 's0', label: '刊载口径（表 4）', why: '按第 10 页表 4 的人均数值列示；扣后赤字由刊载 EF 减刊载净承载力推得，不是表 4 的独立刊载栏。', ef_per_capita: 2.5340, bc_per_capita: 1.2435, bc_deducted: 1.0943, deficit: r(d.paperTable4.demand.total - d.paperTable4.supply.total, 4), deficit_deducted: d.derivedDeficit, by_land: lands(d.paperTable4.demand), bc_by_land: lands(d.paperTable4.supply), notes: ['需求侧人口 287.86 万（原文称常住人口，官方资料核对为 2020 年末户籍人口），供给侧人均面积对应约 248 万。', '表 4 耕地供给列 0.0761 × 2.464 ≈ 0.1875，未再乘 2.8；1.4397 = 2.5340 − 1.0943，正文仅列约 1.44。', '表 2 鲜蛋 70093.91 吨、肉禽类 34514.41 吨，恰与年鉴按户籍人口换算的对应关系相反。'] },
      mk('s1', '由转录总量与系数复算（需求侧户籍人口，电力按转录人均折算）', '用转录表 2、表 3 的消费总量、世界单产、能源地系数和 1999 年均衡因子重算，检验表 4 能否复现。', efTot, sup0.by, popD, [
        '原煤人均 1.0994 hm2，转录为 1.1008，差 0.13%（转录人均值隐含人口约 287.49 万）。',
        '原表汽油、煤油、柴油、原油、天然气和其他石油制品取 93 GJ/hm2，燃料油和液化石油气取 71；Wackernagel 1999 年算例通常为液体 71、天然气 93，此处按原表复现。',
        '表 3 燃料油按原表 50.2 GJ/t 折算。电力行列出 92.04927、11.84 和 3.7861 GJ/人，未单列电量单位。',
        '本步的承载力也按户籍人口折算，因此低于转录的 1.2435；转录供给侧人均对应约 248 万人，两侧人口不一致。'
      ], { delta_vs_paper: { ef: r(C.sumLands(efTot) / popD - 2.5340), bc: r(sup0.total / popD - 1.2435) } }),
      mk('s2', '统一人口（第七次人口普查 2,486,450 人）', '需求侧用户籍人口、供给侧用约 248 万，两侧口径不一致；统一用七普常住人口。', efTot, sup0.by, popC, [`需求侧人均足迹按人口比例放大 ${r(popD / popC, 4)} 倍。`, '供给侧人均面积原本已接近七普人口，变化很小。']),
      mk('s3', '供给侧补乘均衡因子', '转录值与只乘产量因子的结果接近；补乘 1999 年均衡因子（耕地与建设用地 2.8、林地 1.1、水域 0.2、草地 0.5）。', efTot, sup2.by, popC, ['按第 9 页供给公式补入均衡因子，保持表 4 所列产量因子不变。']),
      mk('s4', '园地计入供给（其他农用地单列）', '表 4 未单列园地 47,475.6 公顷与其他农用地 62,677.4 公顷；本步把园地按耕地计入作情景，原表是否已并入耕地无法确认。', efTot, sup3.by, popC, [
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
      mk('s7', '燃料改现行碳口径（重复与缺项风险情景）', '按已知燃料系数折算 CO₂。一次能源口径不再加入电力；其他石油制品缺热值，结果是已知项小计。', efS7, sup3.by, popC, [
        `CO2 合计 ${r(modern.co2_t / 1e6, 3)} 百万吨；碳足迹 ${r(modern.gha / popC, 4)} gha/人（区间 ${r(modern.gha_low / popC, 3)}—${r(modern.gha_high / popC, 3)}）。`,
        '洗精煤、焦炭与原煤并列有重复计算风险。未取得能源平衡表，无法确定偏差方向和总量。',
        '按账户口径，电力应与发电用煤二选一；缺少能源平衡表时无法拆分。',
        `其他石油制品缺 ncv，未计入；能源覆盖率 ${modern.coverage.fuels_listed - modern.coverage.fuels_missing}/${modern.coverage.fuels_listed}，不得把本情景称为全量。`, ...modern.missing.map(item => `能源缺项：${item}。`), ...modern.warnings
      ], { energy_missing: modern.missing.slice(), energy_coverage: { ...modern.coverage } }),
      mk('s8', '口径对照：2026 版参数替换', '使用 FAOSTAT 作物参数与 2026 版反推均衡因子。年鉴糖果糕点缺成分数据，不作成品糖计入；承载力用 2026 版账户隐含的中国产量因子。仅作口径对照。', efS8, bcMod.gha_by_land, popC, [
        '沿用历史畜禽、水产和木材单产。已按年鉴对应禽、蛋数量。糖果糕点缺成分数据，足迹为已知项小计。',
        '账户地类面积与国土调查口径不同，承载力只能作近似。',
        `其他石油制品缺 ncv，未计入；能源覆盖率 ${modern.coverage.fuels_listed - modern.coverage.fuels_missing}/${modern.coverage.fuels_listed}，本步仍是已知项小计。`, ...modern.missing.map(item => `能源缺项：${item}。`), ...bioMod.warnings
      ], { energy_missing: modern.missing.slice(), energy_coverage: { ...modern.coverage } })
    ];
  }

  // ================= 福建 2006—2010（郑淑娟） =================
  const FUJIAN = {
    id: 'fujian2006_2010', title: '福建省 2006—2010 年（郑淑娟）',
    source: '郑淑娟《福建省2006－2010年生态足迹计算与分析》，《安徽农学通报》2012, 18(09):32–34',
    evidence: '郑淑娟，第 32 页第 1.4 节、第 33 页表 1–3。原表用负值表示赤字，本工具另列需求减供给的结果。表 3 连续两列表头均印“草地赤字”，第二列按数值与正文映射为林地。',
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
      mk('s0', year + ' 年分项复算（表 1、表 2）', '按分项求和，刊载合计另列。', ef, bc, 1, [`表 1 分项和 ${r(efSum, 4)}，刊载合计 ${d.ef.total[i]}。`, `表 2 分项和 ${r(bcSum, 5)}，刊载合计 ${d.bc.total[i]}；可利用承载力（扣 12%）${d.bc.available[i]}。`, `表 3 总赤字 ${d.deficitTable.total[i]} 接近“承载力 − 足迹”的未扣口径；原文另列可利用承载力，但未明确表 3 必须使用哪一种。`]),
      mk('s1', '替代参数：化石能源用地均衡因子 2.82 → 1.14', '原文明确把化石能源用地取为 2.82；此处按常用林地因子 1.14 作替代参数情景，不是纠正转录。', efFossil, bc, 1, [`化石能源足迹 ${ef.carbon} → ${r(efFossil.carbon, 4)} gha/人。`, `替代情景总足迹 ${r(C.sumLands(efFossil), 4)}。`]),
      mk('s2', '替代参数：化石能源与建设用地同步对调', '若采用“两类因子对调”的假设，再把建设用地从 1.14 改为 2.82；这是另一种情景，不是唯一修正。', efFull, bcFull, 1, [`建设用地足迹 ${ef.built} → ${r(efFull.built, 4)}；建设用地承载力 ${bc.built} → ${r(bcFull.built, 5)}。`, `替代情景总足迹 ${r(C.sumLands(efFull), 4)}，承载力 ${r(C.sumLands(bcFull), 5)}。`, '单项与双项情景分别保留，不能与论文原值混称。']),
      mk('s3', '赤字改用扣 12% 的可利用承载力（替代口径）', '表 3 数值支持未扣口径；此处另算扣 12% 后的赤字，不宣称原文表 3 已采用该口径。', efFull, bcFull, 1, [`刊载表 3 赤字 ${d.deficitTable.total[i]}；替代参数与扣减口径下为 ${r(C.sumLands(efFull) - C.sumLands(bcFull) * 0.88, 4)}。`, `仅改扣减口径、沿用刊载足迹时为 ${r(d.ef.total[i] - d.bc.available[i], 5)}。`]),
      mk('s4', '水产品由产量口径改消费口径（示意）', '2009、2010 年刊载值与全省水产品产量反推结果接近，但 2009 年四位小数并不一致，不能据此确认数据来源。用 2024 年全国人均 15.1 kg 作对照。', efWater, bcFull, 1, [`刊载水域足迹 ${ef.fishing} → 示意值 ${r(efWater.fishing, 4)} gha/人。`, '福建省级居民水产品消费量未查到，此处只是量级示意，不能当作重算结果。', '产量反推 2009 年为 1.1916（刊载 1.1915），2010 年为 1.2067（刊载 1.2067）。']),
      noteStep('s5', '增长率改复合增长率', '正文三个“年均增长率”算法不一；3.56% 可由总增幅除以 5 得到，另两项与绝对增量除以 5 相近，但都不是复合增长率。', [`总足迹 2006→2010：${cagr(4.2525, 5.0102, 4)}%（转录 3.56%）。`, `化石能源足迹：${cagr(1.8020, 2.6050, 4)}%（转录 16.06%）。`, `总赤字绝对值：${cagr(3.79989, 4.53321, 4)}%（转录 14.66%）。`, '2006—2010 只有 4 个年度间隔；表 3 赤字的有符号增量为 −0.73332，正文使用 −0.73320。']),
      noteStep('s6', '牧草地量级异常检查', '若把 2006 年牧草地足迹 0.7581 gha/人全部按 107 kg/hm2 的肉类单产折算，对应约 150.2 kg/人；这只是量级检查，不是已核实的消费量。', [`反推：0.7581 ÷ 0.54 × 107 = ${r(0.7581 / 0.54 * 107, 1)} kg/人。`, '2006 年福建人均肉类产量与消费量未核到官方数值，不能据此断言“远超”实际消费；需原始工作表确认。', '该分项可能同样使用了产量口径，或使用了与三明文不同的单产。'])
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

  const CHANGTING_PRIMARY_2003 = Object.freeze({
    population: 492370,
    production_t: { grain: 149875, oil: 5954, sugar: 6707, tea: 1036, fruit: 38273, meat: 46825, fish: 6741 },
    faoWorldYield1993_kg_ha: { grain: 2737.7, oil: 422, sugar: 59196.4, tea: 4827.2, fruit: 9400.1 },
    faoYield1993: {
      grain: { item: 'Cereals, primary', unit: 'kg/ha', value: 2737.7, flag: 'A' },
      sugar: { item: 'Sugar cane', unit: 'kg/ha', value: 59196.4, flag: 'A' },
      tea: { item: 'Tea leaves', unit: 'kg/ha', value: 4827.2, flag: 'E' },
      fruit: { item: 'Fruit Primary', unit: 'kg/ha', value: 9400.1, flag: 'A' }
    },
    faoYield1993Rejected: {
      oil: { item: 'Oilcrops, Oil Equivalent', unit: 'kg/ha', value: 422, flag: 'E', reason: '该字段是油料折油当量，不是油籽原重；不能拿 422 直接除长汀油料产量原重。' }
    },
    paperYield_kg_ha: { meat: 107, fish: 29 }, eqf: { crop: 2.11, grazing: 0.47, fishing: 0.35 },
    sources: {
      population: 'https://tjj.fujian.gov.cn/tongjinianjian/dz04/xls/1706.xls',
      production: 'https://tjj.fujian.gov.cn/tongjinianjian/dz04/xls/1720.xls',
      yields: 'https://bulks-faostat.fao.org/production/Production_Crops_Livestock_E_All_Data_(Normalized).zip'
    }
  });
  function changtingPrimary2003() {
    const d = CHANGTING_PRIMARY_2003, cropItems = {};
    let crop = 0;
    for (const item of ['grain', 'sugar', 'tea', 'fruit']) {
      const productionKg = d.production_t[item] * 1000, info = d.faoYield1993[item];
      const hectares = productionKg / info.value, ghaPerCapita = hectares / d.population * d.eqf.crop;
      cropItems[item] = {
        production_t: d.production_t[item], world_yield_kg_ha: info.value, hectares: r(hectares, 6), gha_per_capita: r(ghaPerCapita, 6),
        status: 'available', fao_item: info.item, fao_unit: info.unit, fao_flag: info.flag,
        fao: { item: info.item, unit: info.unit, flag: info.flag, value: info.value, year: 1993, element: 'Yield', area: 'World' }
      };
      crop += ghaPerCapita;
    }
    cropItems.oil = {
      production_t: d.production_t.oil, world_yield_kg_ha: null, hectares: null, gha_per_capita: null, status: 'missing',
      fao_item: null, fao_unit: null, fao_flag: null,
      missing_reason: 'FAOSTAT QCL 没有与“油料产量”原重匹配的汇总单产；Oilcrops, Oil Equivalent 是油当量（unit kg/ha，flag E），不得直接除以油料原重。',
      fao_candidate: { item: 'Oilcrops, Oil Equivalent', unit: 'kg/ha', flag: 'E', value: 422, year: 1993, element: 'Yield', area: 'World', usable: false }
    };
    const grazing = d.production_t.meat * 1000 / d.paperYield_kg_ha.meat / d.population * d.eqf.grazing;
    const fishing = d.production_t.fish * 1000 / d.paperYield_kg_ha.fish / d.population * d.eqf.fishing;
    const productionTotal = crop + grazing + fishing;
    const missing = ['crop.oil', 'crop.grain.tubers-pulses', 'crop.vegetables-and-other-products', 'grazing.eggs', 'grazing.milk', 'grazing.poultry', 'forest', 'built', 'carbon', 'consumption-and-trade-adjustment'];
    const production_proxy = {
      status: 'partial-production-proxy',
      by_land: { crop: r(crop, 6), grazing: r(grazing, 6), fishing: r(fishing, 6), forest: null, built: null, carbon: null },
      known_subtotal: r(productionTotal, 6), crop_items: cropItems, missing,
      source_details: {
        population: { table: '17-6 年末户籍统计人口数（2003年）', locator: '1706!行70', url: d.sources.population },
        production: { table: '17-20 主要农产品产量(2003年)', locator: '1720!行68', url: d.sources.production },
        fao_yields_1993: d.faoYield1993,
        fao_yield_rejected: d.faoYield1993Rejected,
        fao_dataset: d.sources.yields,
        coverage_notes: [
          '长汀“粮食产量”按中国统计口径含谷物、薯类、豆类；FAOSTAT Cereals, primary 只覆盖谷物，薯类、豆类覆盖差异未消除（crop.grain.tubers-pulses）。',
          '长汀 2003 官方农产品产量表只有肉类，无蛋类、奶类、禽类产量；grazing.eggs、grazing.milk、grazing.poultry 已列入 missing，不用其他年份或全国均值补。',
          'FAO 单产逐项透出 item、unit、flag；A=官方统计、E=估计。flag 原样列示，不当作可信度。'
        ]
      }
    };
    const paper_consumption = {
      by_land: { crop: 0.403, grazing: 0.559, fishing: 0.170 },
      known_subtotal: 1.132,
      source: '马璇等（2007）第 7541 页表 3；论文消费口径，与生产代理独立，不可按同口径比较。'
    };
    const comparisons = ['crop', 'grazing', 'fishing'].map(land => {
      const recalculated = production_proxy.by_land[land], paper = paper_consumption.by_land[land];
      return { land, label: C.LAND_NAMES[land], recalculated: r(recalculated, 6), paper, delta: r(recalculated - paper, 6), comparable: false, comparison_status: 'non-comparable' };
    });
    return {
      status: 'partial-production-proxy', year: 2003, population: d.population, ef_per_capita: null,
      crop_items: cropItems, comparisons,
      known_subtotal: r(productionTotal, 6), paper_known_subtotal: 1.132, known_delta: r(productionTotal - 1.132, 6),
      comparison_status: 'non-comparable',
      comparison_note: 'comparisons 为 production_proxy 与 paper_consumption 的数值差，仅作两套独立口径并列，非误差，不具同口径可比性。',
      coverage: { knownLands: ['crop', 'grazing', 'fishing'], missing },
      sources: { ...d.sources },
      notes: [
        '官方农产品产量不是消费量；production_proxy 只作论文旧方法下的生产代理分项复算，不是完整消费足迹。',
        '耕地只计算有匹配 FAOSTAT 1993 年原重单产的 grain、sugar、tea、fruit；oil 缺原重单产，gha=null 并进入 missing，不用油当量 422 代替。',
        '粮食产量含谷物、薯类、豆类，FAOSTAT Cereals, primary 仅覆盖谷物；薯类、豆类覆盖差异已披露（crop.grain.tubers-pulses）。',
        '肉类 107 kg/hm²、水产 29 kg/hm² 及地类 EQF 2.11/0.47/0.35 沿用论文旧口径；蛋类、奶类、禽类无长汀 2003 官方产量，grazing.eggs/milk/poultry 已列 missing。',
        'FAO item、unit、flag 已逐项进入结果；flag 原样透出，不改变一手来源定义。'
      ],
      production_proxy, paper_consumption
    };
  }

  function changtingSteps(year) {
    const d = CHANGTING; let i = d.years.indexOf(year); if (i < 0) { i = 3; year = d.years[i]; }
    const ef = Object.fromEntries(C.LANDS.map((l) => [l, d.ef[l][i]])), efSum = C.sumLands(ef), t2 = d.table2;
    const bcGha = { ...Object.fromEntries(LAND5.map((l) => [l, t2[l].area * t2[l].yf * t2[l].eqf])), carbon: 0 };
    const bcTotal = C.sumLands(bcGha), pop2003 = bcTotal / t2.total;
    const bcFix = { ...bcGha, grazing: t2.grazing.area * t2.grazing.yf * d.eqfTable1.grazing };
    const bcFixSum = C.sumLands(bcFix);
    const lands2003 = Object.fromEntries(C.LANDS.map(l => [l, d.ef[l][3]])), ef2003 = C.sumLands(lands2003);
    return [
      { id: 's0', label: year + ' 年分项复算（表 3）', why: '按表 3 分项相加，另列刊载合计。表 2 面积与因子只对应 2003 年。', ef_per_capita: r(efSum, 4), published_ef: d.ef.total[i], bc_per_capita: year === 2003 ? t2.total : null, bc_deducted: d.bc[i], deficit: year === 2003 ? r(efSum - t2.total, 4) : null, deficit_deducted: r(efSum - d.bc[i], 4), by_land: scaleLands(ef, 1), bc_by_land: year === 2003 ? scaleLands(bcGha, 1 / pop2003) : null, notes: [`表 3 分项和 ${r(efSum, 4)}，转录合计 ${d.ef.total[i]}。`, `表 3 的 ${year} 年可利用承载力为 ${d.bc[i]} gha/人。`] },
      noteStep('s1', '分项与合计核对', '逐年检查表 3 的分项和与合计。', d.years.map((y, k) => { const s = C.LANDS.reduce((a, l) => a + d.ef[l][k], 0); return `${y} 年：分项和 ${r(s, 3)}，转录合计 ${d.ef.total[k]}，差 ${r(s - d.ef.total[k], 3)}`; }).concat(['2005 年差 0.035，不能用四舍五入解释；其余年份差值的绝对值不超过 0.002。'])),
      { id: 's2', label: '2003 年表 2 牧草地均衡因子 1.35 → 0.47（替代情景）', why: '表 1 给出牧草地均衡因子 0.47，表 2 却列 1.35；此处按表 1 替换作敏感性情景，原始底稿缺失，不能宣称恢复了作者算法。', ef_per_capita: r(ef2003, 4), bc_per_capita: r(bcFixSum / pop2003, 4), bc_deducted: r(bcFixSum * 0.88 / pop2003, 4), deficit: r(ef2003 - bcFixSum / pop2003, 4), deficit_deducted: r(ef2003 - bcFixSum * 0.88 / pop2003, 4), by_land: scaleLands(lands2003, 1), bc_by_land: scaleLands(bcFix, 1 / pop2003), notes: [`牧草地承载力由 ${r(bcGha.grazing / pop2003, 4)} 降为 ${r(bcFix.grazing / pop2003, 4)} gha/人。`, '总量变化很小（草地面积仅 99.69 公顷）；两表因子冲突可确认，作者实际使用的未舍入底稿不可确认。'] },
      noteStep('s3', '2003 年占比核对', '第 7541 页正文写耕地与草地各占 30.5% 和 42.4%，建筑用地与化石燃料用地分别占 0.1% 和 3.3%。', [`耕地 0.403 ÷ 1.318 = ${r(0.403 / 1.318 * 100, 1)}%（正文 30.5%，差异可由隐藏精度解释）。`, `草地 0.559 ÷ 1.318 = ${r(0.559 / 1.318 * 100, 1)}%（正文 42.4%，一致）。`, `建筑用地 0.003 ÷ 1.318 = ${r(0.003 / 1.318 * 100, 2)}%（正文 0.1%；即使考虑三位小数也不相容）。`, `化石燃料用地 0.044 ÷ 1.318 = ${r(0.044 / 1.318 * 100, 1)}%（正文 3.3%，一致）。`, '正文称化石燃料与建设用地占比小于 3%，但六年化石燃料单项占比均大于 3%，2003 年两项合计约 3.57%。']),
      noteStep('s4', '由表 2 与表 3 反推人口', '面积与因子可在“同一套面积”的假设下反推人口，但这不是独立人口证据。', [`按表 2 毛承载力合计 0.781 反推 2003 年人口约 ${r(pop2003 / 10000, 1)} 万人。`, `表 3 各年承载力反推：${d.years.map((y, k) => `${y} 年 ${r(bcTotal * 0.88 / d.bc[k] / 10000, 1)} 万`).join('；')}。`, '固定已印面积和因子时，林地 0.556 与净承载力 0.688 所允许的人口区间没有交集；可能涉及隐藏因子精度，不能强行选定唯一人口。']),
      noteStep('s5', '万元 GDP 足迹反推人均 GDP', '原式为 10000·EF/GDP；总量分子分母同除人口可等价改成人均形式，反推值不是独立 GDP 证据。', [`2003 年：10000 × 1.318 ÷ 2.58 = ${r(10000 * 1.318 / 2.58, 0)} 元/人。`, '2001 年 2.85、2005 年 2.25 呈下降，但未说明 GDP 是否按可比价计算，价格变化本身会影响比值。', `2003 年对福建比较值：2.58 ÷ 1.11 = ${r(2.58 / 1.11, 2)}，原文列 2.30，不能由两位小数舍入解释。`]),
      noteStep('s6', '增长分解与复合增长率', '牧草地是绝对增量最大项，不是相对增幅最大项；建设用地从 0.002 到 0.004，相对增幅为 100%。', [`2000→2005 合计净增 ${r(1.467 - 1.085, 3)} gha/人；牧草地增加 ${r(0.660 - 0.399, 3)}，占 ${r((0.660 - 0.399) / (1.467 - 1.085) * 100, 1)}%。`, `按刊载合计，复合增长率 ${r((Math.pow(1.467 / 1.085, 1 / 5) - 1) * 100, 2)}%；若两端都用分项和，则按 1.502/1.084 为 ${r((Math.pow(1.502 / 1.084, 1 / 5) - 1) * 100, 2)}%。`, '回归模型含 5 个自变量与截距、样本为 6 年，残差自由度为零，无法做常规显著性检验。'])
    ];
  }

  const auditNumber = (value) => Number(value.toFixed(12));
  function auditCheck(id, recalculated, published, tolerance, decimals, extra = {}) {
    const delta = auditNumber(recalculated - published);
    const status = Math.abs(r(recalculated, decimals) - published) < 1e-12 ? 'match'
      : Math.abs(delta) <= tolerance + 1e-12 ? 'rounding-consistent' : 'discrepancy';
    return { id, recalculated: auditNumber(recalculated), published, delta, tolerance, status, ...extra };
  }
  function auditSum(id, values, published, decimals) {
    const recalculated = values.reduce((sum, value) => sum + value, 0);
    return auditCheck(id, recalculated, published, (values.length + 1) * 0.5 * Math.pow(10, -decimals), decimals);
  }
  function auditSanming() {
    const d = SANMING, demand = d.paperTable4.demand, supply = d.paperTable4.supply;
    const checks = [
      auditSum('ef_components', C.LANDS.map(land => demand[land]), demand.total, 4),
      auditSum('bc_components', LAND5.map(land => supply[land]), supply.total, 4),
      auditCheck('bc_deducted', supply.total * 0.88, supply.deducted, 0.5 * 1e-4 * 1.88, 4)
    ];
    return {
      id: d.id, title: d.title, source: d.source, reproduction: 'table-arithmetic-only',
      sourceVerification: '原 PDF 第 8–10 页与内置面积、消费、能源、系数和表 4 分组核对；48 项分组断言通过。',
      rows: [{ year: 2020, checks, derived: { deficitBeforeDeduction: r(demand.total - supply.total, 4), deficitAfterDeduction: d.derivedDeficit, narrativeDeficit: 1.44 } }],
      findings: [
        { severity: 'warning', id: 'population-boundary', text: '需求侧用 2,878,600 人，供给侧已印人均面积对应约 2,480,000 人；两种人口口径不能混为同一分母。' },
        { severity: 'info', id: 'derived-deficit', text: '表 4 没有赤字栏；1.4397 是 2.5340 − 1.0943 的推导值，正文仅刊约 1.44。' },
        { severity: 'warning', id: 'energy-units', text: '电力单位与能源平衡边界不明；原煤和天然气刊载人均值存在尾差，不能宣称由原始输入完整复现。' },
        { severity: 'warning', id: 'modern-energy-missing', text: '现代能源情景中其他石油制品缺 ncv，只计已知项；已在步骤 s7、s8 显式登记缺项与覆盖率。' }
      ]
    };
  }
  function auditFujian() {
    const d = FUJIAN;
    const rows = d.years.map((year, i) => {
      const checks = [
        auditSum('ef_components', C.LANDS.map(land => d.ef[land][i]), d.ef.total[i], 4),
        auditSum('bc_components', LAND5.map(land => d.bc[land][i]), d.bc.total[i], 5),
        auditCheck('bc_available', d.bc.total[i] * 0.88, d.bc.available[i], 0.5 * 1e-5 * 1.88, 5),
        auditSum('deficit_components', C.LANDS.map(land => d.deficitTable[land][i]), d.deficitTable.total[i], 5),
        auditCheck('deficit_from_published_totals', d.bc.total[i] - d.ef.total[i], d.deficitTable.total[i], 0.5 * 1e-4 + 1e-5, 5)
      ];
      for (const land of C.LANDS) {
        const bc = land === 'carbon' ? 0 : d.bc[land][i];
        checks.push(auditCheck(`deficit_${land}`, bc - d.ef[land][i], d.deficitTable[land][i], 0.5 * 1e-4 + 1e-5, 5));
      }
      return { year, checks, derived: { deficitFromAvailable: r(d.ef.total[i] - d.bc.available[i], 5) } };
    });
    return {
      id: d.id, title: d.title, source: d.source, reproduction: 'table-arithmetic-only',
      sourceVerification: '原 PDF 第 33 页三表 105/105 个数值及第 32 页 12 个因子与内置转录一致。', rows,
      findings: [
        { severity: 'info', id: 'deficit-boundary', text: '各年表内差值均在印刷舍入界内；表 3 支持未扣 12% 的 BC−EF 口径，正文未明确要求表 3 扣减。' },
        { severity: 'warning', id: 'duplicate-grazing-heading', text: '原刊表 3 连续两列均题作“草地赤字”；第二列按数值和正文映射为林地，属于原刊表头问题。' },
        { severity: 'info', id: 'factor-scenarios', text: '原文明确使用化石 2.82、建设 1.14；改为 1.14/2.82 是替代参数情景，不是转录纠错。' },
        { severity: 'error', id: 'growth-rates', text: '四个年度间隔的 CAGR 为总 EF 4.18%、化石 9.65%、赤字绝对值 4.51%，不同于正文 3.56%、16.06%、14.66%。' },
        { severity: 'warning', id: 'source-data-missing', text: '逐年消费、能源清单、全球单产和未舍入底稿缺失；表内算术通过不等于完整复现。' }
      ]
    };
  }
  function auditChangting() {
    const d = CHANGTING, t = d.table2;
    const bcTotal = LAND5.reduce((sum, land) => sum + t[land].area * t[land].yf * t[land].eqf, 0);
    const rows = d.years.map((year, i) => {
      const efSum = C.LANDS.reduce((sum, land) => sum + d.ef[land][i], 0);
      const checks = [auditSum('ef_components', C.LANDS.map(land => d.ef[land][i]), d.ef.total[i], 3)];
      if (year === 2003) {
        checks.push(auditCheck('bc_deducted_from_published_gross', t.total * 0.88, t.deducted, 0.5 * 1e-3 * 1.88, 3));
        checks.push(auditCheck('built_share_narrative', d.ef.built[i] / d.ef.total[i] * 100, 0.1, 0.05, 1, { unit: 'percent' }));
      }
      return { year, checks, derived: { deficitFromComponents: r(efSum - d.bc[i], 3), deficitFromPublished: r(d.ef.total[i] - d.bc[i], 3) } };
    });
    return {
      id: d.id, title: d.title, source: d.source, reproduction: 'table-arithmetic-only',
      sourceVerification: '原 PDF 第 7540–7542 页与全部内置年份、EF、BC、表 2 因子及经济比较字段核对一致。', rows,
      derived2003: {
        bcTotalGha: auditNumber(bcTotal), populationFromGrossTotal: auditNumber(bcTotal / t.total),
        forestMinimumPopulation: auditNumber(t.forest.area * t.forest.yf * t.forest.eqf / 0.5565),
        deductedMaximumPopulation: auditNumber(bcTotal * 0.88 / 0.6875)
      },
      findings: [
        { severity: 'error', id: 'ef-2005-sum', text: '2005 年分项和 1.502，刊载合计 1.467，差 0.035，超过七个三位小数值的合成舍入界 0.0035；无法定位错格。' },
        { severity: 'error', id: 'built-share', text: '2003 年建设用地 0.003/1.318 为 0.228%，与正文 0.1% 不相容；六年化石单项也均大于正文所称小于 3%。' },
        { severity: 'warning', id: 'population-no-intersection', text: '固定已印面积和因子时，林地 0.556 要求人口大于 493,979.48，净 BC 0.688 要求人口不超过 493,661.39，两区间无交集；可能涉及隐藏因子精度。' },
        { severity: 'warning', id: 'factor-conflict', text: '表 1 牧草 EQF 0.47 与表 2 的 1.35 冲突；按表 1 替换仅是敏感性情景。' },
        { severity: 'error', id: 'fujian-comparison', text: '2003 年对福建万元 GDP 足迹比较 2.58/1.11=2.3243，原文列 2.30，不能由两位小数舍入解释。' },
        { severity: 'warning', id: 'source-data-missing', text: '生物消费、分品种能源、热值系数、逐年面积人口与 GDP 底稿缺失；0.044 和 1.318 不可据此判错，也无法完整复现。' }
      ]
    };
  }
  function auditAll() {
    const cases = [auditSanming(), auditFujian(), auditChangting()];
    const checks = cases.flatMap(item => item.rows.flatMap(row => row.checks));
    const count = status => checks.filter(check => check.status === status).length;
    return {
      kind: 'paper-case-audit', reproduction: 'table-arithmetic-only', cases,
      excluded: [{ id: SANMING2023.id, reason: '只有土地底表，无对应论文刊载 EF；不纳入 12 个论文年份。' }],
      summary: {
        paperYears: cases.reduce((sum, item) => sum + item.rows.length, 0), checks: checks.length,
        match: count('match'), roundingConsistent: count('rounding-consistent'), discrepancy: count('discrepancy'),
        fullyReproducibleYears: 0
      }
    };
  }

  const SANMING2023 = {
    id: 'sanming2023_landbase', title: '三明市 2023 年土地底表（可导入，无能源与消费数据）',
    source: '三明市自然资源局 2023 年度国土变更调查（统一时点 2023-12-31）；三明市 2023 年统计公报年末常住人口 242.9 万',
    year: 2023, population: 2429000, populationSource: '三明市 2023 年国民经济和社会发展统计公报：年末常住人口 242.9 万人',
    areas: { crop: 164322.42, orchard: 63285.33, forest: 1891818.75, grazing: 11474.41, wetland: 480.07, fishing: 40663.71, built: 61289.21 + 31555.56 },
    fishingSource: '同年国土变更调查：河流 23353.41 + 水库 13373.72 + 坑塘 3936.58 = 40663.71 公顷；不含沟渠和水工建筑，作为渔业水域近似，非官方渔业面积',
    note: '水域按同年官方河流、水库、坑塘水面小计作承载力近似，非官方渔业面积。缺能源和消费数据，无法计算总足迹。',
    urls: ['http://zrzyj.sm.gov.cn/xxgk/xzsp/202412/t20241209_2084861.htm', 'https://www.sm.gov.cn/zw/tjxx/tjgb/202404/t20240408_2015986.htm']
  };

  const CASES = {
    sanming2020: { meta: SANMING, steps: sanmingSteps, defaultYear: 2020 },
    fujian2006_2010: { meta: FUJIAN, steps: fujianSteps, series: fujianSeries, defaultYear: 2010 },
    changting2000_2005: { meta: CHANGTING, steps: changtingSteps, defaultYear: 2003 },
    sanming2023_landbase: { meta: SANMING2023, steps: null, defaultYear: null }
  };
  const cache = Object.create(null);
  const list = () => Object.keys(CASES).map((id) => ({ id, title: CASES[id].meta.title, source: CASES[id].meta.source, hasSteps: !!CASES[id].steps }));
  function reproduce(id, opts) {
    const c = CASES[id];
    if (!c) throw new Error('未知算例 ' + id);
    const year = c.meta.years?.find(y => y === Number(opts?.year)) ?? c.defaultYear ?? undefined;
    const key = id + '|' + (year ?? '');
    if (cache[key]) return JSON.parse(JSON.stringify(cache[key]));
    const out = { id, meta: c.meta, steps: c.steps ? c.steps(year) : [], series: c.series ? c.series() : null };
    if (c.meta.evidence) out.evidence = c.meta.evidence;
    if (id === 'sanming2020') out.comparison = sanmingComparison();
    if (id === 'changting2000_2005' && year === 2003) out.primary2003 = changtingPrimary2003();
    if (id === 'sanming2023_landbase') {
      const bc = C.biocapacity(SANMING2023.areas, { eqfSet: 'nfa-2026-derived', yfSet: 'china-2026-derived', population: SANMING2023.population });
      out.biocapacity = { known_gha: r(bc.known_gha), missing: bc.missing, gha_by_land: C.roundLands(bc.gha_by_land), gha: r(bc.gha_total), per_capita: r(bc.gha_per_capita), per_capita_deducted: r(bc.gha_per_capita_deducted) };
      out.note = SANMING2023.note;
    }
    cache[key] = out;
    return JSON.parse(JSON.stringify(out));
  }

  return { CASES, SANMING, FUJIAN, CHANGTING, SANMING2023, CHANGTING_PRIMARY_2003, list, reproduce, fujianSeries, auditAll, changtingPrimary2003 };
}));
