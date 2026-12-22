/* 生态足迹计算器 · 长汀县经济与生态协同分析数据模块（changting_economy.js，无 DOM） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../cases.js'));
  else { root.EF = root.EF || {}; root.EF.core = root.EF.core || {}; root.EF.core.changtingEconomy = factory(root.EF.cases); }
}(typeof self !== 'undefined' ? self : this, function (Cases) {
  'use strict';

  const CHANGTING_HISTORY = Object.freeze(Cases.CHANGTING);

  /** 2003 年长汀县生态足迹六类构成（马璇等 2007 表 3 与正文第 7541 页；六项和 1.320 与刊载总量 1.318 差 0.002，为原表舍入） */
  const COMPOSITION_2003_SOURCE = Object.freeze([
    Object.freeze({ land: 'grazing', label: '牧草地（畜禽肉蛋）', value: 0.559 }),
    Object.freeze({ land: 'crop', label: '耕地（粮食蔬果）', value: 0.403 }),
    Object.freeze({ land: 'fishing', label: '水域（水产品）', value: 0.170 }),
    Object.freeze({ land: 'forest', label: '林地（果茶木菌）', value: 0.141 }),
    Object.freeze({ land: 'carbon', label: '化石燃料用地', value: 0.044 }),
    Object.freeze({ land: 'built', label: '建设用地（电力等）', value: 0.003 })
  ]);
  const COMPOSITION_2003_SUM = COMPOSITION_2003_SOURCE.reduce((sum, item) => sum + item.value, 0);
  const COMPOSITION_2003_PUBLISHED_TOTAL = 1.318;
  /** share 按六项和归一化；publishedShare 按论文刊载总量计算，保留原刊载占比。 */
  const COMPOSITION_2003 = Object.freeze(COMPOSITION_2003_SOURCE.map((item) => Object.freeze({
    ...item,
    share: item.value / COMPOSITION_2003_SUM,
    publishedShare: item.value / COMPOSITION_2003_PUBLISHED_TOTAL
  })));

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

  /** 2003 年长汀县地区生产总值与三次产业增加值（当年价，《福建统计年鉴 2004》表 17-2） */
  const YEARBOOK_2003 = Object.freeze({
    gdp_yi: 25.1272,
    gdp_per_capita_yuan: 5105,
    primary_yi: 9.3068,
    secondary_yi: 6.8755,
    tertiary_yi: 8.9449,
    source: '《福建统计年鉴 2004》表 17-2 地区生产总值（2003 年）',
    url: 'https://tjj.fujian.gov.cn/tongjinianjian/dz04/xls/1702.xls'
  });

  /** 年末户籍人口（人）：2001、2002、2006 年鉴表 17-6；2005 年原表单位万人，已换算为人 */
  const POPULATION = Object.freeze({ 2000: 488319, 2001: 490551, 2005: 493742 });
  /** GDP 可比价指数（上年 = 100）：2003、2004、2006 年鉴表 17-3，2005 年鉴表 16-3；修约至三位小数 */
  const GDP_INDEX = Object.freeze({ 2002: 109, 2003: 108.988, 2004: 110.963, 2005: 110.206 });

  /** 近年长汀县官方统计公报与生态治理公开数据（缺失的县域统一口径 EF 显式标 null） */
  const MODERN_STATS = Object.freeze({
    year2024: Object.freeze({
      gdp_yi: 357.8,
      gdp_per_capita_yuan: 91169,
      primary_yi: 43.9,
      secondary_yi: 133.5,
      tertiary_yi: 180.5,
      sectorSumTolerance: 0.1,
      roundingNote: '三次产业增加值 43.9 + 133.5 + 180.5 = 357.9 亿元，与地区生产总值 357.8 亿元相差 0.1 亿元，属公报分项独立四舍五入；保留原值，不将分项改平。',
      forest_coverage_pct: 79.6,
      source: '《2024年长汀县国民经济和社会发展统计公报》（长汀县统计局，2025年6月）',
      url: 'https://www.changting.gov.cn/xxgk/tjxx/tjgb/202506/t20250630_2226041.htm'
    }),
    year2025: Object.freeze({
      gdp_yi: 372.5,
      gdp_per_capita_yuan: 95768,
      population_wan: 38.6,
      gdp_per_capita_denominator: '年平均常住人口',
      gdp_per_capita_note: '人均 GDP 95,768 元通常以年平均常住人口为分母，不是年末人口 38.6 万；不能用 38.6 万反推该值（372.5 亿元 ÷ 95,768 元 ≈ 38.90 万人）。',
      urbanization_pct: 57.75,
      primary_yi: 43.7,
      secondary_yi: 146.7,
      tertiary_yi: 182.1,
      forest_coverage_pct: 79.55,
      soil_erosion_pct: 6.18,
      soil_conservation_pct: 93.82,
      county_ef_per_capita: null,
      county_wan_yuan_ef: null,
      source: '《2025年长汀县国民经济和社会发展统计公报》及新华网《福建长汀：“森林水库”何以变为“绿色金库”》',
      url: 'https://www.changting.gov.cn/xxgk/tjxx/tjgb/202605/t20260518_2292784.htm'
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

  // 以同年福建省万元 GDP 足迹为参照，不作为跨年度的实际效率标准。
  const EFFICIENCY_REF = COMPARE_2003.find((r) => r.id === 'fujian').wanYuan;

  function locateQuadrant(balance, wanYuanEf) {
    if (!Number.isFinite(balance) || !Number.isFinite(wanYuanEf)) return null;
    const ecology = balance > 0 ? '赤字' : balance < 0 ? '盈余' : '平衡';
    const efficiency = wanYuanEf > EFFICIENCY_REF ? '低效率' : wanYuanEf < EFFICIENCY_REF ? '高效率' : '效率在参照线上';
    return { ecology, efficiency };
  }

  /** 2000—2025 年措施：早期见县政府网 2009 与光明日报 2021，近年见《2026 年政府工作报告》 */
  const MEASURES = Object.freeze([
    Object.freeze({
      tag: '提高承载力', title: '封山育林，治理水土',
      simple: '封禁山林，种树种草，改良贫瘠林地，再逐步扩大到全县治理。',
      detail: '2000 年起封山育林，种树种草，给“老头松”松土施肥。近年转向全县治理，仅 2025 年就封山育林 3.29 万亩，抚育森林 7.27 万亩。'
    }),
    Object.freeze({
      tag: '降低消耗', title: '从替代烧柴到节能改造',
      simple: '早期补贴农户烧煤、建沼气池，近年更新工厂设备，建设绿色园区。',
      detail: '2000—2008 年，燃料补贴惠及 44,791 户，新建沼气池 1 万多口。2025 年工业技改投资增长 22%，长汀经济开发区入选省级绿色园区。'
    }),
    Object.freeze({
      tag: '农业增效', title: '从循环种养到林下经济',
      simple: '早期推广“草牧沼果”循环种养，近年在林下种药材、育菌菇。',
      detail: '早期种草养猪，猪粪产沼气，沼液给果树施肥，2000—2008 年新增果园和茶园 4.5 万亩。近年发展林下经济，2025 年新建基地 10 个。'
    }),
    Object.freeze({
      tag: '调整产业', title: '从劳动力转移到文旅融合',
      simple: '引导农村劳动力向二、三产业转移，近年发展古城和生态旅游。',
      detail: '通过招商办厂组织劳动力向二、三产业转移，减轻水土流失区农业人口对生态的承载压力。近年发展文旅，2025 年推出主题旅游线路 30 余条。'
    })
  ]);

  /** 2025 年成果，与四类措施依次对应（治理面积、能耗、旅游收入见 2025 年统计公报；林下经济产值见新华网） */
  const RESULTS = Object.freeze([
    Object.freeze({ value: '13.5', unit: '万亩', label: '水土流失治理和生态修复面积' }),
    Object.freeze({ value: '0.7', unit: '%', label: '规模以上工业单位增加值能耗降幅' }),
    Object.freeze({ value: '41.2', unit: '亿元', label: '林下经济年产值' }),
    Object.freeze({ value: '101.2', unit: '亿元', label: '旅游总收入' })
  ]);

  /** 2027—2030 年计划。“十五五”规划期为 2026—2030 年，这里只引用 2030 年末目标，不引用五年累计量 */
  const FUTURE_PLANS = Object.freeze([
    Object.freeze({ title: '继续提高承载力', text: '到 2030 年，水土保持率达到 94% 以上，森林覆盖率稳定在 79.55% 以上。' }),
    Object.freeze({ title: '让保护带来收入', text: '推进碳汇、“水票”和“林票”交易，让护林护水的人有收益。' }),
    Object.freeze({ title: '发展低消耗产业', text: '到 2030 年，林下经济产业链产值力争达到 45 亿元，带动加工和生态旅游。' })
  ]);

  /** 未来发展与平衡经济-生态建议 */
  const RECOMMENDATIONS = Object.freeze([
    Object.freeze({
      id: 'understory',
      title: '提高单位林地产出',
      tag: '特色农业升级',
      detail: '在现有林地试种菌菇和药材，保留林下植被。把每亩净收入和植被覆盖率放在一起看，判断增收是否依赖扩地。',
      indicators: '每亩净收入、植被覆盖率'
    }),
    Object.freeze({
      id: 'carbon-water',
      title: '让保护者获得收益',
      tag: '生态价值实现',
      detail: '把水保碳汇交易的部分收入用于补植、巡护和维护水土保持设施，让参与管护的村民获得稳定报酬。',
      indicators: '水土流失面积、村民管护收入'
    }),
    Object.freeze({
      id: 'green-industry',
      title: '降低制造业能耗',
      tag: '二产提质增效',
      detail: '先找出工厂最耗电的工序，再改造设备、回收余热。若单位产品用电下降而全厂用电仍上升，就要同时检查产量变化。',
      indicators: '单位产品耗电量、全厂总用电量'
    }),
    Object.freeze({
      id: 'ecotourism',
      title: '控制旅游新增足迹',
      tag: '三产低足迹增长',
      detail: '把水土保持示范点串成研学线路，用接驳车替代分散自驾。比较每位游客带来的本地收入和交通排放。',
      indicators: '人均旅游收入、每人次交通排放'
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
      name: '产业与技术怎样影响足迹？',
      expr: '足迹强度 = 基准强度 × 产业系数 × 技术系数 × 资源系数',
      desc: '资源系数按生物资源和能源在足迹中的比重，对单产与清洁能源两项系数加权。'
    }),
    Object.freeze({
      name: '经济增长到哪里达到平衡？',
      expr: '平衡增长率 = 人均承载力 ÷ 固定规模下的人均足迹 − 1',
      desc: '保持治理措施与人口不变，人均足迹随 GDP 成比例增长。比值小于 1，说明维持原有经济规模也会超载。'
    }),
    Object.freeze({
      name: 'Tapio 脱钩弹性系数',
      expr: 'ε = (%ΔEF) / (%ΔGDP)',
      desc: '当 GDP 增长（%ΔGDP > 0）时：ε < 0 为强脱钩（理想：经济增、足迹降）；0 ≤ ε < 0.8 为弱脱钩（效率提升但总量仍增）；ε ≥ 0.8 为耦合/负脱钩。'
    })
  ]);

  const AUDIT_NOTES = Object.freeze([
    '2003 年的足迹与承载力取自马璇等（2007）；跨年比较万元 GDP 足迹时，价格变化也会影响比值。',
    '2025 年产业增加值取自统计公报。今昔表中该年的 1.00 gha/万元取自探究器的现代结构情景。',
    '分产业足迹占比按各产业的增加值占比乘以资源消耗强度后归一化，强度为教学设定。2003 年三次产业增加值取自《福建统计年鉴 2004》表 17-2。',
    '2001—2005 年人口取自《福建统计年鉴》2001、2002、2006 各年表 17-6；2005 年原表单位万人，换算为人。GDP 实际增速取 2003—2006 年鉴可比价指数（2005 年鉴为表 16-3，其余为表 17-3），修约至三位小数后连乘。',
    '2003 年万元 GDP 足迹的展示计算使用年鉴人均 GDP 5,105 元；论文 2.58 对应的约 5,109 元仅用于说明原刊口径。',
    '2025 年 GDP、产业构成与人均 GDP 统一采用 2026 年 5 月 18 日统计公报（市统计局初步反馈），不与“十五五”规划纲要中的 2025 年回顾值拼接；规划只用于未来目标，2026 年政府工作报告只用于措施与成果。',
    '2003 与 2025 年人均 GDP 均为当年价，人口口径按各自来源；仅作名义值对照，不推算实际购买力。',
    '2024 年统计公报三次产业增加值 43.9 + 133.5 + 180.5 = 357.9 亿元，与地区生产总值 357.8 亿元相差 0.1 亿元，属公报分项独立四舍五入；保留原值，不将分项改平，产业占比按三项合计计算。',
    '2025 年人均 GDP 95,768 元通常以年平均常住人口为分母，不是年末人口 38.6 万；不能用 38.6 万反推该值（372.5 亿元 ÷ 95,768 元 ≈ 38.90 万人）。',
    '2003 年六类足迹原值之和为 1.320 gha/人，刊载总量为 1.318 gha/人（差 0.002 为原表舍入）；share 按六项和归一化，publishedShare 仍以刊载总量为分母并保留原刊载占比。',
    '2025 年“林下经济年产值”与 2030 年“林下经济产业链产值”按原文分别表述，不据此计算增幅。',
    '2000—2025 年的措施与 2025 年的成果取自政府公开信息和媒体报道；同期还有其他因素变化，不能全部归因于某一项措施。',
    '论文表 2 的牧草地均衡因子为 1.35，表 1 为 0.47。原文回归用 6 年数据估计 6 个参数，残差自由度为零。'
  ]);

  const SOURCES = Object.freeze([
    Object.freeze({ title: '马璇, 宗跃光, 刘志强《从GDP和生态足迹关联角度研究生态足迹结构——以福建长汀县为例》，《安徽农业科学》2007, 35(24):7540–7542', year: '2007', type: '学术论文（用户提供）', url: '' }),
    Object.freeze({ title: '薛若晗《福建省万元GDP生态赤字动态变化及影响因素研究》，闽江学院地理科学系', year: '2014+', type: '学术论文（用户提供）', url: '' }),
    Object.freeze({ title: '《福建统计年鉴 2004》表 17-2 地区生产总值（2003 年）', year: '2004', type: '官方统计', url: YEARBOOK_2003.url }),
    Object.freeze({ title: '《福建统计年鉴 2001》表 17-6 年末总人口数（2000 年）', year: '2001', type: '官方统计', url: 'https://tjj.fujian.gov.cn/tongjinianjian/dz01/xls/1706.xls' }),
    Object.freeze({ title: '《福建统计年鉴 2002》表 17-6 年末总人口数（2001 年）', year: '2002', type: '官方统计', url: 'https://tjj.fujian.gov.cn/tongjinianjian/dz02/xls/1706.xls' }),
    Object.freeze({ title: '《福建统计年鉴 2006》表 17-6 年末户籍统计人口数（2005 年，原表单位万人）', year: '2006', type: '官方统计', url: 'https://tjj.fujian.gov.cn/tongjinianjian/dz06/xls/1706.xls' }),
    Object.freeze({ title: '《福建统计年鉴 2003》表 17-3 国内生产总值指数（2002 年）', year: '2003', type: '官方统计', url: 'https://tjj.fujian.gov.cn/tongjinianjian/dz03/xls/1703.xls' }),
    Object.freeze({ title: '《福建统计年鉴 2004》表 17-3 地区生产总值指数（2003 年）', year: '2004', type: '官方统计', url: 'https://tjj.fujian.gov.cn/tongjinianjian/dz04/xls/1703.xls' }),
    Object.freeze({ title: '《福建统计年鉴 2005》表 16-3 地区生产总值指数（2004 年）', year: '2005', type: '官方统计', url: 'https://tjj.fujian.gov.cn/tongjinianjian/dz05/xls/1603.xls' }),
    Object.freeze({ title: '《福建统计年鉴 2006》表 17-3 地区生产总值指数（2005 年）', year: '2006', type: '官方统计', url: 'https://tjj.fujian.gov.cn/tongjinianjian/dz06/xls/1703.xls' }),
    Object.freeze({ title: '长汀县人民政府《长汀县2000年以来治理水土流失面积99万亩》', year: '2009', type: '政府公开信息', url: 'http://www.changting.gov.cn/xwzx/ctxw/200901/t20090130_828340.htm' }),
    Object.freeze({ title: '中国经济网转农民日报《人呵护山水 山水养育人：福建长汀38年水土流失治理记》', year: '2021', type: '媒体报道', url: 'http://www.ce.cn/cysc/stwm/gd/202112/10/t20211210_37159442.shtml' }),
    Object.freeze({ title: '光明日报《“红土地”上的“绿色奇迹”：治理的是水土，改善的是民生》（新浪新闻转载）', year: '2021', type: '媒体转载', url: 'https://news.sina.com.cn/c/xl/2021-12-18/doc-ikyakumx4853539.shtml' }),
    Object.freeze({ title: '长汀县《2026 年政府工作报告》（2025 年工作回顾）', year: '2026', type: '政府工作报告', url: 'http://www.changting.gov.cn/xxgk/gzbg/202601/t20260109_2270111.htm' }),
    Object.freeze({ title: '《长汀县国民经济和社会发展第十五个五年规划纲要》（2026—2030 年）', year: '2026', type: '政府规划', url: 'https://www.changting.gov.cn/xxgk/zfxxgk/xrmzf/xzfwj/tzz/202605/t20260507_2290683.htm' }),
    Object.freeze({ title: '福建日报《以“长汀经验”解码水土流失治理的成功之道》（福建省人民政府网）', year: '2025', type: '政府网站转载', url: 'http://fujian.gov.cn/zwgk/ztzl/gjcjgxgg/px/202505/t20250506_6908222.htm' }),
    Object.freeze({ title: '《2024年长汀县国民经济和社会发展统计公报》（长汀县统计局）', year: '2025', type: '官方统计', url: MODERN_STATS.year2024.url }),
    Object.freeze({ title: '《2025年长汀县国民经济和社会发展统计公报》（长汀县统计局）', year: '2026', type: '官方统计', url: MODERN_STATS.year2025.url }),
    Object.freeze({ title: '新华网《福建长汀：“森林水库”何以变为“绿色金库”》', year: '2026', type: '权威媒体报道（AI 辅助生成，原文已标注）', url: 'http://fj.news.cn/20260905/bac767e02d3140ca97fcba5ea12e4e60/c.html' }),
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

  // 取论文同时给出足迹、承载力与万元 GDP 足迹的首末两年。
  function getHistoryChange() {
    const first = WAN_YUAN_SERIES[0], last = WAN_YUAN_SERIES.at(-1);
    const history = getHistorySeries();
    const from = history.find((r) => r.year === first.year);
    const to = history.find((r) => r.year === last.year);
    return {
      from, to,
      footprintChange: to.total_published - from.total_published,
      capacityChange: to.bc_deducted - from.bc_deducted,
      deficitChange: to.deficit - from.deficit,
      intensityDrop: 1 - last.value / first.value
    };
  }

  /** 2001—2005 年人口、承载力、足迹与 GDP 的增幅；GDP 用可比价指数连乘，不受价格变化影响 */
  function getGrowthComparison() {
    const { from, to } = getHistoryChange();
    const rate = (a, b) => b / a - 1;
    let gdp = 1;
    for (let year = from.year + 1; year <= to.year; year++) gdp *= GDP_INDEX[year] / 100;
    return {
      fromYear: from.year,
      toYear: to.year,
      population: rate(POPULATION[from.year], POPULATION[to.year]),
      capacity: rate(from.bc_deducted, to.bc_deducted),
      footprint: rate(from.total_published, to.total_published),
      gdp: gdp - 1
    };
  }

  const SECTORS = Object.freeze([
    Object.freeze({ id: 'primary', label: '第一产业' }),
    Object.freeze({ id: 'secondary', label: '第二产业' }),
    Object.freeze({ id: 'tertiary', label: '第三产业' })
  ]);

  function sectorShares(s) {
    const sum = s.primary_yi + s.secondary_yi + s.tertiary_yi;
    return SECTORS.map(({ id, label }) => {
      const value_yi = s[id + '_yi'];
      return { id, label, value_yi, share: value_yi / sum };
    });
  }

  const getModernSectorShares = (which = 'year2025') => sectorShares(MODERN_STATS[which] || MODERN_STATS.year2025);
  const SECTORS_2003 = Object.freeze(Object.fromEntries(sectorShares(YEARBOOK_2003).map((s) => [s.id, s.share])));
  const CHANGTING_2003_ENERGY_SHARE = COMPOSITION_2003.find(({ land }) => land === 'carbon').share;
  const CHANGTING_2003_BIO_SHARE = 1 - CHANGTING_2003_ENERGY_SHARE;


  /** 万元 GDP 生态足迹影响因素探究基准与模型（纯函数，无 DOM） */
  const FACTOR_BASELINES = Object.freeze({
    changting2003: Object.freeze({
      id: 'changting2003',
      label: '2003 年长汀基准（论文报告 2.58 gha/万元）',
      note: `2003 年生物资源足迹占 ${(CHANGTING_2003_BIO_SHARE * 100).toFixed(1)}%、化石能源仅占 ${(CHANGTING_2003_ENERGY_SHARE * 100).toFixed(1)}%，属传统农林牧主导阶段。`,
      wanYuanEf: 2.58,
      efPerCapita: 1.318,
      bcPerCapita: 0.688,
      deficitThreshold: 0.50,
      bioShare: CHANGTING_2003_BIO_SHARE,
      energyShare: CHANGTING_2003_ENERGY_SHARE,
      sectors: SECTORS_2003,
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

  /** 今昔对比表（结构化展示） */
  const PAST_VS_NOW = Object.freeze([
    Object.freeze({
      dimension: '用能方式', past: '烧薪柴做饭，消耗林木', now: '用电和燃气替代薪柴',
      impact: '减少对山林的直接采伐'
    }),
    Object.freeze({
      dimension: '产业结构', past: '以农林牧业为主', now: '服务业占 48.9%，制造业向精深加工转型',
      impact: '同样的原料可以创造更多产值'
    }),
    Object.freeze({
      dimension: '水土治理', past: '1985 年水土流失率为 31.5%', now: '2025 年降至 6.18%，森林覆盖率达 79.55%',
      impact: '植被恢复有助于保持水土'
    }),
    Object.freeze({
      dimension: '人均 GDP', past: '2003 年为 5,105 元（当年价）', now: '2025 年为 95,768 元（当年价）',
      impact: '名义产值增长不等于生态赤字缩小，也不代表实际购买力增幅'
    }),
    Object.freeze({
      dimension: '万元 GDP 足迹',
      past: `2003 年 ${FACTOR_BASELINES.changting2003.wanYuanEf.toFixed(2)} gha/万元`,
      now: `2025 年 ${FACTOR_BASELINES.modern2025.wanYuanEf.toFixed(2)} gha/万元`,
      impact: '每万元产值占用的生态空间越少，资源利用效率越高'
    }),
    Object.freeze({
      dimension: '生态收益', past: '伐木取薪，收益来自木材消耗', now: '开展水保碳汇交易、林业碳汇保险和水票质押贷款',
      impact: '让护林也能带来收入'
    })
  ]);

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

  // 与万元 GDP 探究器共用产业权重。三产足迹为情景分摊，不按六类土地硬套行业。
  function sectorWeights(sectors, intensity) {
    const weights = SECTORS.map(({ id }) => sectors[id] * intensity[id]);
    return { weights, total: weights.reduce((sum, w) => sum + w, 0) };
  }

  function getSectorComparison(baseline) {
    const base = FACTOR_BASELINES[baseline];
    if (!base) return null;
    const gdp = sectorShares(baseline === 'modern2025' ? MODERN_STATS.year2025 : YEARBOOK_2003);
    const { weights, total } = sectorWeights(base.sectors, base.sectorIntensity);
    return gdp.map((sector, i) => ({ ...sector, footprintShare: weights[i] / total }));
  }

  function evalFactorFormula(base, p) {
    const baseWeight = sectorWeights(base.sectors, base.sectorIntensity).total;
    const shift = p.tertiaryShift / 100;
    const tNew = Math.min(0.85, Math.max(0.10, base.sectors.tertiary + shift));
    const remOld = base.sectors.primary + base.sectors.secondary;
    const remNew = Math.max(0.15, 1 - tNew);
    const scaleRem = remOld > 0 ? remNew / remOld : 0;
    const pNew = base.sectors.primary * scaleRem;
    const sNew = base.sectors.secondary * scaleRem;
    const sectors = { primary: pNew, secondary: sNew, tertiary: tNew };
    const newWeight = sectorWeights(sectors, base.sectorIntensity).total;
    const fSector = baseWeight > 0 ? newWeight / baseWeight : 1;
    const fTech = Math.max(0.25, 1 - p.techEfficiency / 100);
    const fEnergy = Math.max(0.15, 1 - (p.cleanEnergy / 100) * 0.85);
    const fBio = 1 / (1 + p.ecoYield / 100);
    const fComp = base.bioShare * fBio + base.energyShare * fEnergy;
    const wanYuanEf = Math.max(0.05, base.wanYuanEf * fSector * fTech * fComp);
    return {
      wanYuanEf: Math.round(wanYuanEf * 1000) / 1000,
      factors: { fSector, fTech, fEnergy, fBio, fComp },
      sectors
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

    const fixedScaleEf = base.efPerCapita * (cur.wanYuanEf / base.wanYuanEf);
    const simEfPerCapita = Math.round(fixedScaleEf * (1 + gdpGrowthPct / 100) * 1000) / 1000;
    const simBcPerCapita = Math.round(base.bcPerCapita * (1 + (params.ecoYield / 100) * 0.4) * 1000) / 1000;
    const simBalance = Math.round((simEfPerCapita - simBcPerCapita) * 1000) / 1000;
    const quadrant = locateQuadrant(simBalance, cur.wanYuanEf);
    const deficitStatus = simBalance > base.deficitThreshold ? 'excessive_deficit' : simBalance > 0 ? 'deficit' : simBalance < 0 ? 'surplus' : 'balanced';

    return {
      baseline: base,
      params,
      gdpGrowthPct,
      baseWanYuanEf: base.wanYuanEf,
      wanYuanEf: cur.wanYuanEf,
      deltaGha,
      deltaPct,
      totalEfIndex,
      fixedScaleEf: Math.round(fixedScaleEf * 1000) / 1000,
      balanceGrowth: simBcPerCapita / fixedScaleEf - 1,
      simEfPerCapita,
      simBcPerCapita,
      simBalance,
      deficitThreshold: base.deficitThreshold,
      deficitStatus,
      quadrant,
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
    COMPOSITION_2003_SUM,
    COMPOSITION_2003_PUBLISHED_TOTAL,
    WAN_YUAN_SERIES,
    COMPARE_2003,
    YEARBOOK_2003,
    POPULATION,
    MODERN_STATS,
    FUJIAN_DEFICIT_REF,
    EFFICIENCY_REF,
    locateQuadrant,
    PAST_VS_NOW,
    MEASURES,
    RESULTS,
    FUTURE_PLANS,
    RECOMMENDATIONS,
    FORMULAS,
    AUDIT_NOTES,
    SOURCES,
    getHistorySeries,
    getHistoryChange,
    getGrowthComparison,
    getModernSectorShares,
    getSectorComparison
  };
}));
