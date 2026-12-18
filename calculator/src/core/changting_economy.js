/* 生态足迹计算器 · 长汀县经济与生态协同分析数据模块（changting_economy.js，无 DOM） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../cases.js'));
  else { root.EF = root.EF || {}; root.EF.core = root.EF.core || {}; root.EF.core.changtingEconomy = factory(root.EF.cases); }
}(typeof self !== 'undefined' ? self : this, function (Cases) {
  'use strict';

  const CHANGTING_HISTORY = Object.freeze(Cases.CHANGTING);

  /** 2003 年长汀县生态足迹六类构成（马璇等 2007 表 3 与正文第 7541 页） */
  const COMPOSITION_2003 = Object.freeze([
    Object.freeze({ land: 'grazing', label: '牧草地（畜禽肉蛋）', value: 0.559, share: 0.559 / 1.318 }),
    Object.freeze({ land: 'crop', label: '耕地（粮食蔬果）', value: 0.403, share: 0.403 / 1.318 }),
    Object.freeze({ land: 'fishing', label: '水域（水产品）', value: 0.170, share: 0.170 / 1.318 }),
    Object.freeze({ land: 'forest', label: '林地（果茶木菌）', value: 0.141, share: 0.141 / 1.318 }),
    Object.freeze({ land: 'carbon', label: '化石燃料用地', value: 0.044, share: 0.044 / 1.318 }),
    Object.freeze({ land: 'built', label: '建设用地（电力等）', value: 0.003, share: 0.003 / 1.318 })
  ]);

  /** 2001 / 2003 / 2005 万元 GDP 生态足迹（gha/万元，马璇等 2007） */
  const WAN_YUAN_SERIES = Object.freeze([
    Object.freeze({ year: 2001, value: 2.85, note: '论文原文报告值（未说明是否按可比价折算）' }),
    Object.freeze({ year: 2003, value: 2.58, note: '10000 × 1.318 ÷ 2.58 ≈ 5,109 元/人，与人均 GDP 口径一致' }),
    Object.freeze({ year: 2005, value: 2.25, note: '较 2001 年下降 21.1%' })
  ]);

  /** 2003 年四地横向对比（gha/万元，马璇等 2007 第 7542 页） */
  const COMPARE_2003 = Object.freeze([
    Object.freeze({ id: 'changting', name: '长汀县', wanYuan: 2.58, perCapitaEf: 1.318, note: '是全省的 2.30 倍、全国的 1.50 倍' }),
    Object.freeze({ id: 'nanping', name: '南平市', wanYuan: 2.08, perCapitaEf: null, note: '同省山区市对照' }),
    Object.freeze({ id: 'national', name: '全国', wanYuan: 1.71, perCapitaEf: 1.547, note: '全国平均对照' }),
    Object.freeze({ id: 'fujian', name: '福建省', wanYuan: 1.11, perCapitaEf: 1.658, note: '全省平均对照' })
  ]);

  /** 近年长汀县官方统计公报与生态治理公开数据（缺失的县域统一口径 EF 显式标 null） */
  const MODERN_STATS = Object.freeze({
    year2024: Object.freeze({
      gdp_yi: 357.8,
      gdp_per_capita_yuan: 91169,
      primary_yi: 43.9,
      secondary_yi: 133.5,
      tertiary_yi: 180.5,
      forest_coverage_pct: 79.6,
      source: '《2024年长汀县国民经济和社会发展统计公报》（长汀县统计局，2025年3月）',
      url: 'https://tjgb.hongheiku.com/xjtjgb/xj2020/65034.html'
    }),
    year2025: Object.freeze({
      gdp_yi: 372.5,
      gdp_per_capita_yuan: 95768,
      population_wan: 38.6,
      urbanization_pct: 57.75,
      primary_yi: 43.7,
      secondary_yi: 146.7,
      tertiary_yi: 182.1,
      forest_coverage_pct: 79.55,
      soil_erosion_pct: 6.18,
      soil_conservation_pct: 93.69,
      county_ef_per_capita: null,
      county_wan_yuan_ef: null,
      source: '《2025年长汀县国民经济和社会发展统计公报》、新华网及福建日报公开报道',
      url: 'https://tjgb.hongheiku.com/xjtjgb/xj2020/71831.html'
    }),
    erosionHistory: Object.freeze([
      Object.freeze({ year: 1985, erosion_pct: 31.5, area_wan_mu: 146.2, note: '卫星遥感普查，“火焰山”时期' }),
      Object.freeze({ year: 2023, erosion_pct: 6.31, area_wan_mu: 29.35, note: '福建省人民政府披露治理进展' }),
      Object.freeze({ year: 2025, erosion_pct: 6.18, area_wan_mu: null, note: '新华网报道水土流失面积占比降至 6.18%' })
    ])
  });

  /** 薛若晗论文：福建省 2004—2013 年万元 GDP 生态赤字参考（ghm²/万元） */
  const FUJIAN_DEFICIT_REF = Object.freeze({
    source: '薛若晗《福建省万元GDP生态赤字动态变化及影响因素研究》（闽江学院）',
    fromYear: 2004,
    fromValue: 0.522,
    toYear: 2013,
    toValue: 0.247,
    summary: '省级万元 GDP 生态赤字 10 年下降约 52.7%，表明经济资源利用效率提升，但 GDP 总量增速快于效率改善速度，区域总赤字仍在扩张。'
  });

  /** 从生态足迹组成推理区域经济类型 */
  const STRUCTURE_INFERENCE = Object.freeze([
    Object.freeze({
      step: '观察足迹构成',
      finding: '2003 年耕地（30.5%）+ 牧草地（42.4%）占总足迹 72.9%，水域占 12.9%，化石燃料仅 3.3%、建设用地约 0.2%。',
      meaning: '消耗高度集中在生物资源，工业与能源足迹占比极低。'
    }),
    Object.freeze({
      step: '反推产业与能源特征',
      finding: '“靠山吃山”型农林牧主导经济：工业化处于初级阶段，居民历史上缺煤少电，依赖砍伐薪柴获取生活能源。',
      meaning: '薪柴直接燃烧热效率低、污染重且破坏植被，直接诱发红壤丘陵水土流失（1985 年流失率达 31.5%）。'
    }),
    Object.freeze({
      step: '结合万元 GDP 足迹诊断',
      finding: '虽然长汀人均足迹（1.318 gha）低于福建（1.658）和全国（1.547），但万元 GDP 足迹高达 2.58 gha，是福建的 2.30 倍。',
      meaning: '“低消费、高单耗”——绝对消耗不大，但每创造 1 万元 GDP 占用的生态空间远高于发达地区，核心短板在于效率低而非消费过度。'
    })
  ]);

  /** 今昔对比表（结构化展示） */
  const PAST_VS_NOW = Object.freeze([
    Object.freeze({
      dimension: '能源获取方式',
      past: '缺煤少电，普遍砍伐山林作为薪柴；化石燃料足迹仅占 3.3%',
      now: '农村能源转型为电网电力、燃气与清洁能源替代，封山育林与“以电代柴”常态化',
      impact: '大幅减少毁林压力，能源商品化与清洁化程度显著提升'
    }),
    Object.freeze({
      dimension: '能量利用率',
      past: '传统薪柴灶热效率低、能源转换链条粗放',
      now: '电力与现代燃气终端利用效率大幅提高，能耗强度持续受约束',
      impact: '同等生活与生产需求下，直接生物质耗损大幅下降'
    }),
    Object.freeze({
      dimension: '产业结构',
      past: '第一产业比重大、第二产业薄弱，典型农林牧主导经济（2003 年人均 GDP 约 5,109 元）',
      now: '2025 年三次产业比为 11.7% : 39.4% : 48.9%，三产主导、二产升级（人均 GDP 95,768 元）',
      impact: '从低附加值生物资源输出转向服务业、绿色制造与生态产品开发'
    }),
    Object.freeze({
      dimension: '生态本底',
      past: '1985 年水土流失率 31.5%（146.2 万亩“火焰山”），生态修复刚起步',
      now: '2025 年水土流失率降至 6.18%，水土保持率达 93.69%，森林覆盖率稳定在 79.55%—79.6%',
      impact: '生态安全屏障稳固，林地承载力与碳汇能力大幅增强'
    }),
    Object.freeze({
      dimension: '资源利用效率（万元 GDP 足迹）',
      past: '2001 年 2.85 → 2003 年 2.58 → 2005 年 2.25 gha/万元（5 年降 21.1%，仍为全省 2.30 倍）',
      now: '县域统一口径近年 EF 数据暂缺（标 null）；参考福建 2004—2013 万元 GDP 赤字降 52.7%',
      impact: '效率改善趋势明确，但需警惕经济总量扩大带来的绝对生态压力反弹'
    }),
    Object.freeze({
      dimension: '生态-经济转化机制',
      past: '以牺牲林木换取短期燃料与农牧收入，生态负外部性未计入成本',
      now: '落地全国首单水保碳汇交易、水土流失区林业碳汇保险及全省首笔“水票质押贷”',
      impact: '“森林水库”开始通过金融与产权工具转化为“绿色金库”'
    })
  ]);

  /** 未来发展与平衡经济-生态建议 */
  const RECOMMENDATIONS = Object.freeze([
    Object.freeze({
      id: 'understory',
      title: '做深林下经济与生态产品溢价',
      tag: '特色农业升级',
      simple: '依托近 80% 的森林覆盖率发展中草药、菌类、果茶等林下产业，提升单位林地和耕地的经济附加值。',
      detail: '长汀历史上靠消耗林木换取低效能源；如今应把“砍树卖柴”彻底转为“养山生金”，提高第一产业单位 gha 产出率，降低农牧产品足迹强度。'
    }),
    Object.freeze({
      id: 'carbon-water',
      title: '扩大碳汇与“水票”交易机制',
      tag: '生态价值实现',
      simple: '将新增森林碳汇和水土保持生态收益转化为可交易的市场收益，反哺生态管护与农村增收。',
      detail: '在严格遵守核算边界（避免“一林两用”重复计算）的前提下，巩固水保项目碳汇交易、林业碳汇保险与水权/水票质押模式，形成生态保护的正向现金流。'
    }),
    Object.freeze({
      id: 'green-industry',
      title: '推进绿色低碳工业与能源替代',
      tag: '二产提质增效',
      simple: '提高制造业能效与绿电占比，控制高耗能扩张，防止二产比重上升重新推高碳足迹。',
      detail: '马璇等（2007）警示“二产比重上升将大幅推高能源消耗”。长汀在 2025 年二产占比达 39.4% 后，须重点引导医疗器械、稀土深加工等高附加值低碳产业并强化单位增加值能耗约束。'
    }),
    Object.freeze({
      id: 'ecotourism',
      title: '发展生态康养与红色文旅融合',
      tag: '三产低足迹增长',
      simple: '发挥“水土流失治理示范县”与历史文化名城优势，以低资源消耗的服务业带动 GDP 增长。',
      detail: '2025 年三产已占 48.9%。通过低碳旅游、生态研学与康养服务扩大高产值低足迹经济比重，推动经济增长与生态足迹实现相对乃至绝对脱钩。'
    })
  ]);

  /** 详细版学术公式与口径考证 */
  const FORMULAS = Object.freeze([
    Object.freeze({
      name: '万元 GDP 生态足迹',
      expr: 'EF₁₀₄ = 10000 × EF / GDP',
      desc: '衡量每创造 1 万元 GDP 所占用的生物生产性土地面积（gha/万元）；数值越低，资源利用效率越高。需确保 EF 与 GDP 同域、同年、同人口口径且尽量使用可比价 GDP。'
    }),
    Object.freeze({
      name: '生态资源产出率（效率倒数）',
      expr: 'EP = GDP / EF',
      desc: '衡量每 1 gha 生态足迹所创造的经济产值（万元/gha）。2003 年长汀约为 1 / 2.58 ≈ 0.388 万元/gha，而福建约为 1 / 1.11 ≈ 0.901 万元/gha。'
    }),
    Object.freeze({
      name: 'Tapio 脱钩弹性系数',
      expr: 'ε = (%ΔEF) / (%ΔGDP)',
      desc: '当 GDP 增长（%ΔGDP > 0）时：ε < 0 为强脱钩（理想：经济增、足迹降）；0 ≤ ε < 0.8 为弱脱钩（效率提升但总量仍增）；ε ≥ 0.8 为耦合/负脱钩。'
    })
  ]);

  const AUDIT_NOTES = Object.freeze([
    '缺项显式保留：目前公开统计公报尚未发布与 2000—2005 年完全同口径的 2024/2025 年县域生态足迹（EF），因此近年万元 GDP 足迹明确标记为 null，不用省级或估算值静默替代。',
    '可比价警示：马璇等（2007）报告 2001→2005 万元 GDP 足迹从 2.85 降至 2.25 gha/万元，但未说明 GDP 是否扣除价格涨幅，现价 GDP 增长本身会压低该比值。',
    '论文内部差异：2005 年表 3 六项相加为 1.502 gha/人，与原文合计 1.467 相差 0.035；2003 年表 2 牧草地均衡因子误用林地值 1.35（表 1 为 0.47）。',
    '统计自由度限制：原文用 6 年样本拟合 5 个自变量加截距的多元回归，残差自由度为零，回归系数仅作定性线索，不能作因果显著性推断。'
  ]);

  const SOURCES = Object.freeze([
    Object.freeze({ title: '马璇, 宗跃光, 刘志强《从GDP和生态足迹关联角度研究生态足迹结构——以福建长汀县为例》，《安徽农业科学》2007, 35(24):7540–7542', year: '2007', type: '学术论文（用户提供）', url: '' }),
    Object.freeze({ title: '薛若晗《福建省万元GDP生态赤字动态变化及影响因素研究》，闽江学院地理科学系', year: '2014+', type: '学术论文（用户提供）', url: '' }),
    Object.freeze({ title: '《2024年长汀县国民经济和社会发展统计公报》（长汀县统计局）', year: '2025', type: '官方统计', url: 'https://tjgb.hongheiku.com/xjtjgb/xj2020/65034.html' }),
    Object.freeze({ title: '《2025年长汀县国民经济和社会发展统计公报》（长汀县统计局）', year: '2026', type: '官方统计', url: 'https://tjgb.hongheiku.com/xjtjgb/xj2020/71831.html' }),
    Object.freeze({ title: '新华网《福建长汀：“火焰山”到“花果山”的蜕变之路》与《龙岩长汀：“森林水库”何以变为“绿色金库”》', year: '2024/2026', type: '权威媒体报道', url: 'http://fj.news.cn/20260905/bac767e02d3140ca97fcba5ea12e4e60/c.html' }),
    Object.freeze({ title: '福建省人民政府《长汀水土流失治理向“生态产品开发”升级》', year: '2025', type: '政府公开信息', url: 'https://www.fj.gov.cn/zwgk/ztzl/sxzygwzxsgzx/sdjj/lsjj/202503/t20250319_6785015.htm' }),
    Object.freeze({ title: '《长汀县2025年政府工作报告》（碳汇交易与全省首笔“水票质押贷”）', year: '2025', type: '政府工作报告', url: 'http://www.zgcounty.com/wap/news/66762.html' })
  ]);

  function getHistorySeries() {
    const d = CHANGTING_HISTORY.ef;
    return CHANGTING_HISTORY.years.map((year, i) => ({
      year,
      crop: d.crop[i],
      forest: d.forest[i],
      grazing: d.grazing[i],
      fishing: d.fishing[i],
      built: d.built[i],
      carbon: d.carbon[i],
      total_published: d.total[i],
      total_sum: Math.round((d.crop[i] + d.forest[i] + d.grazing[i] + d.fishing[i] + d.built[i] + d.carbon[i]) * 1000) / 1000,
      bc_deducted: CHANGTING_HISTORY.bc[i],
      deficit: Math.round((d.total[i] - CHANGTING_HISTORY.bc[i]) * 1000) / 1000
    }));
  }

  function getModernSectorShares(which = 'year2025') {
    const s = MODERN_STATS[which] || MODERN_STATS.year2025;
    const sum = s.primary_yi + s.secondary_yi + s.tertiary_yi;
    return [
      { id: 'primary', label: '第一产业', value_yi: s.primary_yi, share: s.primary_yi / sum },
      { id: 'secondary', label: '第二产业', value_yi: s.secondary_yi, share: s.secondary_yi / sum },
      { id: 'tertiary', label: '第三产业', value_yi: s.tertiary_yi, share: s.tertiary_yi / sum }
    ];
  }


  /** 万元 GDP 生态足迹影响因素探究基准与模型（纯函数，无 DOM） */
  const FACTOR_BASELINES = Object.freeze({
    changting2003: Object.freeze({
      id: 'changting2003',
      label: '2003 年长汀基准（论文报告 2.58 gha/万元）',
      note: '2003 年生物资源足迹占 96.5%、化石能源仅占 3.3%，属传统农林牧主导阶段。',
      wanYuanEf: 2.58,
      efPerCapita: 1.318,
      bcPerCapita: 0.688,
      deficitThreshold: 0.50,
      bioShare: 0.965,
      energyShare: 0.035,
      sectors: Object.freeze({ primary: 0.36, secondary: 0.30, tertiary: 0.34 }),
      sectorIntensity: Object.freeze({ primary: 1.55, secondary: 1.15, tertiary: 0.32 })
    }),
    modern2025: Object.freeze({
      id: 'modern2025',
      label: '2025 年现代结构情景（教学基准 1.00 gha/万元）',
      note: '采用长汀 2025 年真实三次产业占比（11.7% / 39.4% / 48.9%），万元 GDP 足迹 1.00 为教学模拟参考基准（非官方公布值）。',
      wanYuanEf: 1.00,
      efPerCapita: 1.85,
      bcPerCapita: 0.85,
      deficitThreshold: 0.50,
      bioShare: 0.42,
      energyShare: 0.58,
      sectors: Object.freeze({ primary: 0.1173, secondary: 0.3938, tertiary: 0.4889 }),
      sectorIntensity: Object.freeze({ primary: 1.45, secondary: 1.25, tertiary: 0.35 })
    })
  });

  const FACTOR_DEFS = Object.freeze([
    Object.freeze({ id: 'techEfficiency', label: '技术与资源效率', unit: '%', min: -10, max: 50, step: 1, color: '#1b725c', desc: '单位产值能耗与物耗下降比例（技改、循环利用）' }),
    Object.freeze({ id: 'tertiaryShift', label: '产业结构升级', unit: '百分点', min: -10, max: 30, step: 1, color: '#2e86ab', desc: '第三产业（文旅/服务）占比提升，替代高占地/高耗能产值' }),
    Object.freeze({ id: 'cleanEnergy', label: '能源清洁化比例', unit: '%', min: 0, max: 60, step: 1, color: '#d97706', desc: '光伏/水电等非化石能源替代化石能源与薪柴' }),
    Object.freeze({ id: 'ecoYield', label: '生态治理与单产提升', unit: '%', min: 0, max: 40, step: 1, color: '#6b8e23', desc: '水土流失治理、林草恢复与耕地单产提高' })
  ]);

  const FACTOR_PRESETS = Object.freeze([
    Object.freeze({ id: 'reset', label: '恢复基准', params: { techEfficiency: 0, tertiaryShift: 0, cleanEnergy: 0, ecoYield: 0 } }),
    Object.freeze({ id: 'structure', label: '纯产业转型', params: { techEfficiency: 0, tertiaryShift: 20, cleanEnergy: 0, ecoYield: 0 } }),
    Object.freeze({ id: 'tech', label: '纯技术降耗', params: { techEfficiency: 30, tertiaryShift: 0, cleanEnergy: 0, ecoYield: 0 } }),
    Object.freeze({ id: 'clean', label: '纯清洁能源', params: { techEfficiency: 0, tertiaryShift: 0, cleanEnergy: 45, ecoYield: 0 } }),
    Object.freeze({ id: 'combo', label: '长汀综合治理', params: { techEfficiency: 25, tertiaryShift: 15, cleanEnergy: 35, ecoYield: 25 } })
  ]);

  function clampNum(v, min, max, fallback = 0) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function evalFactorFormula(base, p) {
    const baseWeight = base.sectors.primary * base.sectorIntensity.primary +
      base.sectors.secondary * base.sectorIntensity.secondary +
      base.sectors.tertiary * base.sectorIntensity.tertiary;
    const shift = p.tertiaryShift / 100;
    const tNew = Math.min(0.85, Math.max(0.10, base.sectors.tertiary + shift));
    const remOld = base.sectors.primary + base.sectors.secondary;
    const remNew = Math.max(0.15, 1 - tNew);
    const scaleRem = remOld > 0 ? remNew / remOld : 0;
    const pNew = base.sectors.primary * scaleRem;
    const sNew = base.sectors.secondary * scaleRem;
    const newWeight = pNew * base.sectorIntensity.primary +
      sNew * base.sectorIntensity.secondary +
      tNew * base.sectorIntensity.tertiary;
    const fSector = baseWeight > 0 ? newWeight / baseWeight : 1;
    const fTech = Math.max(0.25, 1 - p.techEfficiency / 100);
    const fEnergy = Math.max(0.15, 1 - (p.cleanEnergy / 100) * 0.85);
    const fBio = 1 / (1 + p.ecoYield / 100);
    const fComp = base.bioShare * fBio + base.energyShare * fEnergy;
    const wanYuanEf = Math.max(0.05, base.wanYuanEf * fSector * fTech * fComp);
    return {
      wanYuanEf: Math.round(wanYuanEf * 1000) / 1000,
      factors: { fSector, fTech, fEnergy, fBio, fComp },
      sectors: { primary: pNew, secondary: sNew, tertiary: tNew }
    };
  }

  function simulateWanYuanFactors(input = {}) {
    const base = FACTOR_BASELINES[input.baseline] || FACTOR_BASELINES.changting2003;
    const params = {
      techEfficiency: clampNum(input.techEfficiency, -10, 50, 0),
      tertiaryShift: clampNum(input.tertiaryShift, -10, 30, 0),
      cleanEnergy: clampNum(input.cleanEnergy, 0, 60, 0),
      ecoYield: clampNum(input.ecoYield, 0, 40, 0)
    };
    const gdpGrowthPct = clampNum(input.gdpGrowthPct, 0, 100, 0);
    const cur = evalFactorFormula(base, params);
    const deltaGha = Math.round((cur.wanYuanEf - base.wanYuanEf) * 1000) / 1000;
    const deltaPct = (cur.wanYuanEf - base.wanYuanEf) / base.wanYuanEf;
    const totalEfIndex = Math.round((cur.wanYuanEf / base.wanYuanEf) * (1 + gdpGrowthPct / 100) * 1000) / 1000;

    // 控制变量单因素敏感性：每个因子单独提升 +20（百分点/%），观察对万元 GDP 生态足迹的拉低幅度
    const STEP = 20;
    const sensitivity = FACTOR_DEFS.map((def) => {
      const plus20 = { ...params, [def.id]: params[def.id] + STEP };
      const next = evalFactorFormula(base, plus20);
      const plus1 = evalFactorFormula(base, { ...params, [def.id]: params[def.id] + 1 });
      const reductionGha = Math.round((cur.wanYuanEf - next.wanYuanEf) * 1000) / 1000;
      const reductionPct = cur.wanYuanEf > 0 ? (cur.wanYuanEf - next.wanYuanEf) / cur.wanYuanEf : 0;
      const elasticity = cur.wanYuanEf > 0 ? ((plus1.wanYuanEf - cur.wanYuanEf) / cur.wanYuanEf) * 100 : 0;
      return {
        id: def.id,
        label: def.label,
        color: def.color,
        step: STEP,
        unit: def.unit,
        reductionGha,
        reductionPct,
        elasticity: Math.round(elasticity * 1000) / 1000
      };
    }).sort((a, b) => b.reductionGha - a.reductionGha);

    const simEfPerCapita = Math.round(base.efPerCapita * (cur.wanYuanEf / base.wanYuanEf) * (1 + gdpGrowthPct / 100) * 1000) / 1000;
    const simBcPerCapita = Math.round(base.bcPerCapita * (1 + (params.ecoYield / 100) * 0.4) * 1000) / 1000;
    const simBalance = Math.round((simEfPerCapita - simBcPerCapita) * 1000) / 1000;
    const deficitStatus = simBalance > base.deficitThreshold ? 'excessive_deficit' : simBalance > 0 ? 'deficit' : 'surplus';

    return {
      baseline: base,
      params,
      gdpGrowthPct,
      baseWanYuanEf: base.wanYuanEf,
      wanYuanEf: cur.wanYuanEf,
      deltaGha,
      deltaPct,
      totalEfIndex,
      simEfPerCapita,
      simBcPerCapita,
      simBalance,
      deficitThreshold: base.deficitThreshold,
      deficitStatus,
      sectors: cur.sectors,
      factors: cur.factors,
      sensitivity,
      topFactor: sensitivity[0]
    };
  }

  return {
    FACTOR_BASELINES,
    FACTOR_DEFS,
    FACTOR_PRESETS,
    simulateWanYuanFactors,
    CHANGTING_HISTORY,
    COMPOSITION_2003,
    WAN_YUAN_SERIES,
    COMPARE_2003,
    MODERN_STATS,
    FUJIAN_DEFICIT_REF,
    STRUCTURE_INFERENCE,
    PAST_VS_NOW,
    RECOMMENDATIONS,
    FORMULAS,
    AUDIT_NOTES,
    SOURCES,
    getHistorySeries,
    getModernSectorShares
  };
}));
