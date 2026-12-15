/*
 * 生态足迹计算器 · 参数库（params.js）
 * 条目结构：{ id, value, unit, dataYear, source, url, confidence, note,
 *   publisher, table, accessedAt, sourceType, scope }（后五项用于来源规范化）
 * confidence：high | medium | low | missing（未查到，value 为 null）
 * 规则：查不到的参数一律标 missing，不用旧值冒充；所有数值在界面与导出中带来源与数据年。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(require('./accounts_2026.js')); }
  else { root.EF = root.EF || {}; root.EF.params = factory(root.EF.accounts); }
}(typeof self !== 'undefined' ? self : this, function (accounts) {
  'use strict';

  var VERSION = '2026.12.15.1';
  var registry = {};
  var order = [];

  function P(id, value, unit, dataYear, source, url, confidence, note, meta) {
    var e = { id: id, value: value, unit: unit, dataYear: dataYear, source: source, url: url || '', confidence: confidence || 'low', note: note || '' };
    meta = meta || {};
    ['publisher', 'table', 'accessedAt', 'sourceType', 'scope'].forEach(function (k) { e[k] = meta[k] || ''; });
    registry[id] = e;
    order.push(id);
    return e;
  }

  // ---------- 来源 ----------
  var SRC = {
    wack1999: { name: 'Wackernagel et al. (1999) National natural capital accounting with the ecological footprint concept. Ecological Economics 29:375-390（意大利算例，基于 1993 年数据）', url: 'http://metagraphies.org/Sir-Patrick-Geddes/ecology/Wackernagel_National.pdf' },
    atlas2010: { name: 'Ecological Footprint Atlas 2010 中的 2007 年均衡因子（经 Springer 补充材料转引）', url: 'https://media.springernature.com/original/springer-static/esm/art%3A10.1007%2Fs13412-020-00626-5/MediaObjects/13412_2020_626_MOESM1_ESM.pdf' },
    guo2020: { name: 'Guo et al. (2020) Sustainability 12:562 采用的均衡因子（研究期 2004-2017，具体因子数据年未核）', url: 'https://pdfs.semanticscholar.org/2c7a/940d3bfa59d2fe99535e170028e26a44652a.pdf' },
    nefba2026: { name: 'York University & University of Iceland for FoDaFo (2026). National Ecological Footprint and Biocapacity Accounts, Edition 2026 (1961-2025), v1.0 公开工作簿', url: 'https://footprint.info.yorku.ca/files/2026/04/NEFBA_Data_global_national_ecological_footprint_biocapacity.xlsx' },
    mancini2016: { name: 'Mancini et al. (2016) Ecological Footprint: Refining the carbon Footprint calculation. Ecological Indicators 61:390-403', url: 'https://www.sciencedirect.com/science/article/abs/pii/S1470160X15005269' },
    gcb2025: { name: 'Friedlingstein et al. Global Carbon Budget 2025. Earth System Science Data 18:3211', url: 'https://essd.copernicus.org/articles/18/3211/2026/' },
    meeElec2023: { name: '生态环境部、国家统计局《关于发布2023年电力二氧化碳排放因子的公告》（公告 2025 年第 47 号）附件', url: 'https://www.mee.gov.cn/xxgk2018/xxgk/xxgk01/202512/W020251231726284332528.pdf' },
    meeElecCf2024: { name: '生态环境部等《关于发布2024年电力碳足迹因子数据的公告》官方解读', url: 'https://mee.gov.cn/ywdt/zbft/202510/t20251024_1130763.shtml' },
    ghgGuide2025: { name: '生态环境部《省级温室气体清单编制指南（2025 年版）》表 2.2 与正文', url: 'https://www.mee.gov.cn/xxgk2018/xxgk/xxgk05/202601/W020260104720924663816.pdf' },
    gb2589: { name: 'GB/T 2589 综合能耗计算通则参考热值（经戚晓芳文转引，未核原文）', url: '' },
    faoOwid: { name: 'FAO 2024 年世界平均单产（经 Our World in Data 发布）', url: 'https://ourworldindata.org/grapher/key-crop-yields.csv?country=~OWID_WRL' },
    wbCereal: { name: 'World Bank 转引 FAO：世界谷物单产', url: 'https://api.worldbank.org/v2/country/WLD/indicator/AG.YLD.CREL.KG?format=json&date=2022:2025' },
    nbsFoodNational2024: { name: '国家统计局《中国统计年鉴2025》表 6-4 全国居民人均主要食品消费量（2024 年）', url: 'https://www.stats.gov.cn/sj/ndsj/2025/html/C06-04.jpg' },
    nbsFoodUrban2024: { name: '国家统计局《中国统计年鉴2025》表 6-9 城镇居民人均主要食品消费量（2024 年）', url: 'https://www.stats.gov.cn/sj/ndsj/2025/html/C06-09.jpg' },
    nbsFoodRural2024: { name: '国家统计局《中国统计年鉴2025》表 6-14 农村居民人均主要食品消费量（2024 年）', url: 'https://www.stats.gov.cn/sj/ndsj/2025/html/C06-14.jpg' },
    nbsElectricity2023: { name: '国家统计局《中国统计年鉴2025》表 9-13 人均生活能源消费量（2023 年）', url: 'https://www.stats.gov.cn/sj/ndsj/2025/html/C09-13.jpg' },
    nbsHousehold: { name: '国家统计局 2025 年人口抽样调查：家庭户平均人口', url: 'https://www.stats.gov.cn/zt_18555/zdtjgz/cydc/2025cydc/tzgg/202605/t20260522_1963788.html' },
    cflcad: { name: '中国食品生命周期数据库 CFLCAD（2005-2020 年文献汇编，消费端生命周期均值）', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9117526/' },
    szGuide2025: { name: '深圳市生态环境局温室气体清单指南（2025 版）表 B.1', url: 'https://meeb.sz.gov.cn/attachment/1/1559/1559649/12076111.pdf' },
    transportPkm: { name: '毛保华团队交通方式人均公里排放研究（2019 年数据，中科院转载）', url: 'https://rcees.cas.cn/kx/kxpj/kpwz/202403/t20240305_7011624.html' },
    transportPkm2: { name: '田佩宁等公交与小汽车实际人公里排放研究（2024 年发表，样本年份未查到）', url: 'http://kyyk.yueqikan.com/2024T5T12338/' },
    guizhou2016: { name: '全球足迹网络、贵州省环境科学研究设计院《贵州生态足迹报告》（2016，引用 2012 年数据）', url: 'https://footprintnetwork.org/content/uploads/2020/03/2016_Guizhou_Report_Chinese.pdf' },
    gfnFaq: { name: 'Global Footprint Network Footprint Calculator FAQ', url: 'https://footprintnetwork.org/footprint-calculator-faq/' },
    collins2020: { name: 'Collins, Galli, Hipwood, Murthy (2020) Living within a One Planet reality. Environmental Research Letters 15:025008', url: 'https://iopscience.iop.org/article/10.1088/1748-9326/ab5f96' },
    nbsConsumption2023: { name: '国家统计局《2023年居民收入和消费支出情况》（2024-01-17）', url: 'https://www.stats.gov.cn/sj/zxfb/202401/t20240116_1946622.html' },
    nbsFinalConsumptionShare2023: { name: '国家统计局咨询公开：2023年居民消费支出 493247.2 亿元、最终消费支出 701360.6 亿元，占 70.3%', url: 'https://www.stats.gov.cn/hd/lyzx/zxgk/202411/t20241115_1957452.html' }
  };

  // ---------- 地类 ----------
  var LANDS = [
    { id: 'crop', name: '耕地' },
    { id: 'forest', name: '林地' },
    { id: 'grazing', name: '草地' },
    { id: 'fishing', name: '渔场/内陆水域' },
    { id: 'built', name: '建设用地' },
    { id: 'carbon', name: '碳吸收地' }
  ];

  // ---------- 均衡因子 ----------
  function eqfSet(id, label, dataYear, src, confidence, note, values) {
    var set = { id: id, label: label, dataYear: dataYear, source: src.name, url: src.url, confidence: confidence, note: note, entries: {} };
    LANDS.forEach(function (l) {
      if (values[l.id] === undefined) { return; }
      set.entries[l.id] = P('eqf.' + id + '.' + l.id, values[l.id], 'gha/世界平均公顷', dataYear, src.name, src.url, confidence, note);
    });
    return set;
  }
  var EQF_SETS = {
    'legacy-1999': eqfSet('legacy-1999', '1999 年意大利算例（1993 年数据）', 1993, SRC.wack1999, 'high',
      '长汀与三明研究沿用这一组；耕地偏高、林地与渔场偏低。', { crop: 2.8, forest: 1.1, grazing: 0.5, fishing: 0.2, built: 2.8, carbon: 1.1 }),
    'literature-cn': eqfSet('literature-cn', '国内文献转引的“中国取值”（未核原文）', null, { name: '国内文献一般注为 Wackernagel 等计算中国生态足迹时的取值（未核原文）', url: '' }, 'low',
      '郑淑娟文与杨林香等洛江区研究使用；顺序须按地类核对，文献中曾出现化石能源用地与建设用地对调。', { crop: 2.82, forest: 1.14, grazing: 0.54, fishing: 0.22, built: 2.82, carbon: 1.14 }),
    'atlas-2010': eqfSet('atlas-2010', '生态足迹图集 2010（2007 年数据）', 2007, SRC.atlas2010, 'medium',
      '二手转引；建设用地按耕地取值。', { crop: 2.51, forest: 1.26, grazing: 0.46, fishing: 0.37, built: 2.51, carbon: 1.26 }),
    'nfa-approx-2014': eqfSet('nfa-approx-2014', 'Guo 等 2020 采用（研究期 2004-2017）', null, SRC.guo2020, 'low',
      '具体因子数据年未查到。', { crop: 2.52, forest: 1.29, grazing: 0.46, fishing: 0.37, built: 2.52, carbon: 1.29 }),
    'nfa-2026-derived': eqfSet('nfa-2026-derived', '2026 版账户反推（2023 年）', 2023, SRC.nefba2026, 'medium',
      '由公开工作簿世界表“分地类生物承载力 ÷ 分地类面积”反推；世界产量因子按定义为 1。若某年跨期产量因子不为 1，则该比值为 EQF×IYF。',
      (function () {
        var d = accounts.world['2023'].eqf_derived;
        return { crop: d.crop, forest: d.forest, grazing: d.grazing, fishing: d.fishing, built: d.built, carbon: d.forest };
      })())
  };

  // ---------- 产量因子（用于承载力） ----------
  function yfSet(id, label, dataYear, src, confidence, note, values) {
    var set = { id: id, label: label, dataYear: dataYear, source: src.name, url: src.url, confidence: confidence, note: note, entries: {} };
    ['crop', 'forest', 'grazing', 'fishing', 'built'].forEach(function (l) {
      if (values[l] === undefined) { return; }
      set.entries[l] = P('yf.' + id + '.' + l, values[l], '无量纲', dataYear, src.name, src.url, confidence, note);
    });
    return set;
  }
  var YF_SETS = {
    'italy-1999': yfSet('italy-1999', '1999 年意大利算例', 1993, SRC.wack1999, 'high',
      '长汀研究注明“取自 Wackernagel”，数值与意大利算例逐一相同。', { crop: 1.49, forest: 0.80, grazing: 6.50, fishing: 1.00, built: 1.49 }),
    'china-literature': yfSet('china-literature', '国内文献转引的中国产量因子（未核原文）', null, { name: '国内文献注为 Wackernagel 等计算中国生态足迹时的取值（未核原文）', url: '' }, 'low',
      '郑淑娟文使用；与 2026 版账户隐含值差异很大（尤其草地）。', { crop: 1.66, forest: 0.91, grazing: 0.19, fishing: 1.00, built: 1.66 }),
    'china-2026-derived': yfSet('china-2026-derived', '2026 版账户隐含的中国产量因子（2023 年）', 2023, SRC.nefba2026, 'medium',
      '= 中国“分地类生物承载力 ÷ 面积”÷ 世界同地类均衡因子。账户地类面积与国土调查口径不同（账户草地 4.05 亿公顷），用于国土调查面积时只能作近似。',
      (function () {
        var c = accounts.china['2023'].eqf_times_yf, w = accounts.world['2023'].eqf_derived;
        return { crop: c.crop / w.crop, forest: c.forest / w.forest, grazing: c.grazing / w.grazing, fishing: c.fishing / w.fishing, built: c.built / w.built };
      })()),
    'account-gha-per-ha': yfSet('account-gha-per-ha', '2026 版账户隐含的中国“全球公顷/公顷”系数（2023 年）', 2023, SRC.nefba2026, 'medium',
      '直接等于中国分地类生物承载力 ÷ 面积；与账户口径面积配套使用时不需要再乘均衡因子。',
      (function () { var c = accounts.china['2023'].eqf_times_yf; return { crop: c.crop, forest: c.forest, grazing: c.grazing, fishing: c.fishing, built: c.built }; }()))
  };

  // ---------- 产品与世界平均单产 ----------
  var PRODUCTS = [
    { id: 'grain', name: '粮食（原粮）', land: 'crop', unit: 'kg', legacy: 2744, fao: 4205.8,
      faoNote: 'FAO 2024 年世界谷物单产；粮食含谷物、薯类、豆类，口径不完全一致。',
      baseline: { national: 124.4, urban: 106.7, rural: 148.6 },
      parts: '谷物 110.6、薯类 2.9、豆类 10.8（全国，kg/人·年）',
      co2e: 0.9835, co2eNote: 'CFLCAD 谷物 1.016、豆类 0.832、薯类 0.291 按 2024 年消费构成加权' },
    { id: 'oil', name: '食用油', land: 'crop', unit: 'kg', legacy: 431, fao: 747.7,
      faoNote: 'FAO 2024 年油料作物“油当量”单产，不是油籽原重；与旧值口径不同。',
      baseline: { national: 9.7, urban: 9.2, rural: 10.4 }, co2e: 1.822, co2eNote: 'CFLCAD 油脂' },
    { id: 'vegetables', name: '蔬菜及食用菌', land: 'crop', unit: 'kg', legacy: 18000, fao: 19822.6,
      faoNote: 'FAO 2024 年蔬菜单产；食用菌未单列。',
      baseline: { national: 108.6, urban: 108.5, rural: 108.9 }, co2e: 0.266, co2eNote: 'CFLCAD 蔬菜（菌藻 0.930 未计入）' },
    { id: 'fruit', name: '鲜瓜果', land: 'crop', unit: 'kg', legacy: 18000, fao: 13937.1,
      faoNote: 'FAO 2024 年水果单产。',
      baseline: { national: 61.6, urban: 67.5, rural: 53.5 }, co2e: 0.353, co2eNote: 'CFLCAD 水果' },
    { id: 'sugar', name: '食糖', land: 'crop', unit: 'kg', legacy: 4997, fao: 70901.2,
      faoNote: 'FAO 2024 年糖料作物单产；折成食糖需除以提取率（约 0.1），直接使用会严重低估。',
      baseline: { national: 1.1, urban: 0.9, rural: 1.3 }, co2e: null, co2eNote: '未查到食糖的消费端生命周期系数' },
    { id: 'eggs', name: '蛋类', land: 'crop', unit: 'kg', legacy: 400, fao: null,
      faoNote: '无公开统一单产；账户按饲料转化率与草地/耕地拆分计算。沿用文献旧值。',
      baseline: { national: 14.1, urban: 13.9, rural: 14.4 }, co2e: 2.890, co2eNote: 'CFLCAD 蛋' },
    { id: 'meat', name: '肉类', land: 'grazing', unit: 'kg', legacy: 107, fao: null,
      faoNote: '无公开统一单产。文献把猪牛羊肉全部记为草地；账户把精饲料记入耕地、仅放牧部分记入草地，此处沿用文献口径会高估草地、低估耕地。',
      baseline: { national: 38.1, urban: 37.9, rural: 38.6 },
      parts: '猪肉 28.1、牛肉 3.9、羊肉 1.8、其他 4.3（全国，kg/人·年）',
      co2e: 5.134, co2eNote: 'CFLCAD 畜肉类别均值（分猪牛羊系数未查到）' },
    { id: 'poultry', name: '禽类', land: 'grazing', unit: 'kg', legacy: 764, fao: null,
      faoNote: '无公开统一单产；禽类主要靠粮食饲料，记为草地属地类归属错误，沿用文献口径。',
      baseline: { national: 12.5, urban: 12.8, rural: 12.2 }, co2e: 3.784, co2eNote: 'CFLCAD 禽肉' },
    { id: 'milk', name: '奶类', land: 'grazing', unit: 'kg', legacy: 502, fao: null,
      faoNote: '无公开统一单产，沿用文献旧值。',
      baseline: { national: 12.6, urban: 15.1, rural: 9.0 }, co2e: 1.297, co2eNote: 'CFLCAD 奶' },
    { id: 'fish', name: '水产品', land: 'fishing', unit: 'kg', legacy: 29, fao: null,
      faoNote: '无公开统一单产；账户按鱼种、营养级与初级生产力需求计算（转化效率 10%、丢弃系数 1.27）。沿用文献旧值。',
      baseline: { national: 15.1, urban: 17.0, rural: 12.5 }, co2e: 7.029, co2eNote: 'CFLCAD 水产品' },
    { id: 'timber', name: '木材（原木当量）', land: 'forest', unit: 'm3', legacy: 1.99, fao: null,
      faoNote: '无公开统一单产；账户用去皮材积的年净生长量。沿用文献旧值。',
      baseline: null, co2e: null, co2eNote: '未查到' }
  ];
  var YIELD_SETS = {
    'legacy-1990s': { id: 'legacy-1990s', label: '1990 年代世界平均单产（三篇论文沿用）', dataYear: 1993, source: SRC.wack1999.name + '；数值取自三篇福建论文所列', url: SRC.wack1999.url, confidence: 'medium', note: '长汀文注明采用 FAO 1993 年世界平均产量；三明文列出同组数值。', yields: {} },
    'fao-2024': { id: 'fao-2024', label: 'FAO 2024 年世界平均单产（经 Our World in Data）', dataYear: 2024, source: SRC.faoOwid.name, url: SRC.faoOwid.url, confidence: 'high', note: '畜产品、水产品、木材无公开统一单产，回退到旧值并在结果中标注。', yields: {} }
  };
  PRODUCTS.forEach(function (p) {
    YIELD_SETS['legacy-1990s'].yields[p.id] = P('yield.legacy-1990s.' + p.id, p.legacy, p.unit + '/hm2', 1993, YIELD_SETS['legacy-1990s'].source, YIELD_SETS['legacy-1990s'].url, 'medium', p.faoNote);
    YIELD_SETS['fao-2024'].yields[p.id] = P('yield.fao-2024.' + p.id, p.fao, p.unit + '/hm2', 2024, SRC.faoOwid.name, SRC.faoOwid.url, p.fao === null ? 'missing' : 'high', p.faoNote);
    if (p.baseline) {
      ['national', 'urban', 'rural'].forEach(function (k) {
        var src = { national: SRC.nbsFoodNational2024, urban: SRC.nbsFoodUrban2024, rural: SRC.nbsFoodRural2024 }[k];
        var tableNo = { national: '6-4', urban: '6-9', rural: '6-14' }[k];
        var groupName = { national: '全国居民', urban: '城镇居民', rural: '农村居民' }[k];
        P('food.' + p.id + '.' + k, p.baseline[k], 'kg/人·年', 2024, src.name, src.url, 'high', (p.parts ? p.parts + '；' : '') + '国家统计局住户收支与生活状况调查；不含居民在外饮食服务中消费的食品。', {
          publisher: '国家统计局', table: '《中国统计年鉴2025》表 ' + tableNo, accessedAt: '2026-12-14', sourceType: 'official-statistics', scope: groupName + '人均购买或自产自食量，非高中生专属均值'
        });
      });
    }
    if (p.co2e !== null) {
      P('co2e.food.' + p.id, p.co2e, 'kgCO2e/kg', '2005-2020 汇编', SRC.cflcad.name, SRC.cflcad.url, 'medium', p.co2eNote + '；消费端生命周期，含加工、储存、运输、包装与家庭制备。');
    }
  });
  P('yield.wb.cereal.2023', 4229.283, 'kg/hm2', 2023, SRC.wbCereal.name, SRC.wbCereal.url, 'high', '世界银行口径，勿与 FAO 2024 序列混标。');

  // ---------- 碳换算 ----------
  var CARBON = {
    S: P('carbon.S', 0.73, 'tC/(hm2·年)', 2016, SRC.mancini2016.name, SRC.mancini2016.url, 'high', '世界平均森林固碳率，2016 版账户引入。'),
    Slow: P('carbon.S.low', 0.36, 'tC/(hm2·年)', 2016, SRC.mancini2016.name, SRC.mancini2016.url, 'high', '0.73 ± 0.37 的下界。'),
    Shigh: P('carbon.S.high', 1.10, 'tC/(hm2·年)', 2016, SRC.mancini2016.name, SRC.mancini2016.url, 'high', '0.73 ± 0.37 的上界。'),
    oceanSink: P('carbon.ocean.sink', 3.4, 'GtC/年', 2024, SRC.gcb2025.name, SRC.gcb2025.url, 'high', '±0.4'),
    fossil: P('carbon.fossil', 10.3, 'GtC/年', 2024, SRC.gcb2025.name, SRC.gcb2025.url, 'high', '±0.5，已计水泥碳化汇'),
    anthro: P('carbon.anthro', 11.6, 'GtC/年', 2024, SRC.gcb2025.name, SRC.gcb2025.url, 'high', '±0.9，含土地利用变化'),
    oceanAccount: P('carbon.ocean.account', 3.4 / 10.3, '无量纲', 2024, '账户口径：海洋吸收量 ÷ 全球化石燃料碳排放（2022 版账户指南定义）', SRC.nefba2026.url, 'medium', '默认口径。'),
    oceanAnthro: P('carbon.ocean.anthro', 3.4 / 11.6, '无量纲', 2024, '另一口径：海洋吸收量 ÷ 含土地利用变化的人为排放', SRC.gcb2025.url, 'medium', '敏感性对照。')
  };

  // ---------- 能源 ----------
  var ELECTRICITY = { national: P('elec.co2.national', 0.5306, 'kgCO2/kWh', 2023, SRC.meeElec2023.name, SRC.meeElec2023.url, 'high', '全国电力平均二氧化碳排放因子。') };
  P('elec.co2.national_ex_nonfossil', 0.6096, 'kgCO2/kWh', 2023, SRC.meeElec2023.name, SRC.meeElec2023.url, 'high', '不包括市场化交易的非化石能源电量。');
  P('elec.co2.fossil', 0.8273, 'kgCO2/kWh', 2023, SRC.meeElec2023.name, SRC.meeElec2023.url, 'high', '全国化石能源电力二氧化碳排放因子。');
  P('elec.cf.national', 0.5777, 'kgCO2e/kWh', 2024, SRC.meeElecCf2024.name, SRC.meeElecCf2024.url, 'high', '全生命周期、含其他温室气体；生态足迹只计二氧化碳，碳清单另列。');
  P('elec.cf.td', 0.0046, 'kgCO2e/kWh', 2024, SRC.meeElecCf2024.name, SRC.meeElecCf2024.url, 'high', '输配电碳足迹因子，不含线损。');
  var REGIONS = { '华北': 0.6361, '东北': 0.5122, '华东': 0.5500, '华中': 0.5271, '西北': 0.5543, '南方': 0.4042, '西南': 0.2472 };
  Object.keys(REGIONS).forEach(function (k) { P('elec.co2.region.' + k, REGIONS[k], 'kgCO2/kWh', 2023, SRC.meeElec2023.name, SRC.meeElec2023.url, 'high', '区域电力平均二氧化碳排放因子。'); });
  var PROVINCES = { '北京': 0.5554, '天津': 0.6796, '河北': 0.6516, '山西': 0.6634, '内蒙古': 0.6479, '辽宁': 0.4878, '吉林': 0.4671, '黑龙江': 0.5229, '上海': 0.5737, '江苏': 0.5827, '浙江': 0.4974, '安徽': 0.6553, '福建': 0.4211, '江西': 0.5836, '山东': 0.6191, '河南': 0.5897, '湖北': 0.4044, '湖南': 0.4976, '广东': 0.4419, '广西': 0.4476, '海南': 0.3648, '重庆': 0.5581, '四川': 0.1564, '贵州': 0.5683, '云南': 0.1333, '陕西': 0.6335, '甘肃': 0.4471, '青海': 0.1796, '宁夏': 0.6187, '新疆': 0.6021 };
  Object.keys(PROVINCES).forEach(function (k) { P('elec.co2.' + k, PROVINCES[k], 'kgCO2/kWh', 2023, SRC.meeElec2023.name, SRC.meeElec2023.url, 'high', '省级电力平均二氧化碳排放因子。'); });

  var FUELS = [
    { id: 'rawcoal', name: '原煤', unit: 't', ncv: 20.934, cc: 26.7, ox: 1.0, ccNote: '电力和热力、建筑业、服务业、居民生活的固体燃料缺省值 26.7；其他行业按煤种取值：无烟煤 26.8-27.5、炼焦烟煤 25.8、一般烟煤 26.1-26.7、褐煤 27.2、洗精煤 25.2、其他洗煤 25.4、煤制品 26.6、煤矸石 31.6、焦炭 29.2。通用原煤默认氧化率取其他行业设备缺省值 1.00；电站锅炉应通过覆盖值使用 0.99。' },
    { id: 'washedcoal', name: '洗精煤', unit: 't', ncv: 20.934, cc: 25.2, ox: 1.0, ccNote: '表 2.2 洗精煤 25.2。' },
    { id: 'othercoal', name: '其他洗煤', unit: 't', ncv: 20.934, cc: 25.4, ox: 1.0, ccNote: '表 2.2 其他洗煤 25.4；煤制品 26.6 是另一品种，当前参数库未单列。' },
    { id: 'gangue', name: '煤矸石', unit: 't', ncv: 8.374, cc: 31.6, ox: 1.0, ccNote: '其他行业按煤种取值 31.6；低位发热量未核到参考值，需手工输入。', ncvMissing: true },
    { id: 'coke', name: '焦炭', unit: 't', ncv: 28.47, cc: 29.2, ox: 1.0, ccNote: '' },
    { id: 'cokeovengas', name: '焦炉煤气', unit: '10^3 m3', ncv: 17.354, cc: 12.1, ox: 1.0, ccNote: '低位发热量未核到参考值，需手工输入。', ncvMissing: true },
    { id: 'othergas', name: '其他煤气', unit: '10^3 m3', ncv: 8.374, cc: 12.1, ox: 1.0, ccNote: '低位发热量未核到参考值，需手工输入。', ncvMissing: true },
    { id: 'crude', name: '原油', unit: 't', ncv: 41.868, cc: 20.0, ox: 1.0, ccNote: '' },
    { id: 'gasoline', name: '汽油', unit: 't', ncv: 43.124, cc: 18.9, ox: 1.0, ccNote: '' },
    { id: 'jetkerosene', name: '喷气煤油', unit: 't', ncv: 43.124, cc: 19.5, ox: 1.0, ccNote: '' },
    { id: 'otherkerosene', name: '其他煤油', unit: 't', ncv: 43.124, cc: 19.6, ox: 1.0, ccNote: '' },
    { id: 'diesel', name: '柴油', unit: 't', ncv: 42.705, cc: 20.2, ox: 1.0, ccNote: '' },
    { id: 'fueloil', name: '燃料油', unit: 't', ncv: 41.868, cc: 21.2, ox: 1.0, ccNote: '' },
    { id: 'petcoke', name: '石油焦', unit: 't', ncv: 31.816, cc: 26.6, ox: 1.0, ccNote: '低位发热量未核到参考值，需手工输入。', ncvMissing: true },
    { id: 'lpg', name: '液化石油气', unit: 't', ncv: 50.2, cc: 17.2, ox: 1.0, ccNote: '' },
    { id: 'refinerygas', name: '炼厂干气', unit: 't', ncv: 46.055, cc: 15.7, ox: 1.0, ccNote: '低位发热量未核到参考值，需手工输入。', ncvMissing: true },
    { id: 'otheroil', name: '其他石油制品', unit: 't', ncv: 41.868, cc: 20.0, ox: 1.0, ccNote: '低位发热量沿用原油参考值，需核对。', ncvMissing: true },
    { id: 'naturalgas', name: '天然气', unit: '10^3 m3', ncv: 38.978, cc: 15.3, ox: 1.0, ccNote: '' },
    { id: 'lng', name: '液化天然气', unit: 't', ncv: 51.498, cc: 15.3, ox: 1.0, ccNote: '低位发热量未核到参考值，需手工输入。', ncvMissing: true }
  ];
  FUELS.forEach(function (f) {
    f.ncvEntry = P('fuel.' + f.id + '.ncv', f.ncvMissing ? null : f.ncv, 'GJ/' + f.unit, null, SRC.gb2589.name, SRC.gb2589.url, f.ncvMissing ? 'missing' : 'low', f.ncvMissing ? '未核到参考热值，需手工输入或按“标准煤量 × 292.712 ÷ 实物量”反推。' : '参考热值，优先用本地能源平衡表反推。');
    f.ccEntry = P('fuel.' + f.id + '.cc', f.cc, 'tC/TJ', 2025, SRC.ghgGuide2025.name, SRC.ghgGuide2025.url, 'high', f.ccNote);
    f.oxEntry = P('fuel.' + f.id + '.ox', f.ox, '无量纲', 2025, SRC.ghgGuide2025.name, SRC.ghgGuide2025.url, 'high', '油品与气体 100%；电站锅炉燃煤 99%，其他行业燃煤 100%。');
  });
  P('fuel.stdcoal', 292.712, 'TJ/万吨标准煤', 2025, SRC.ghgGuide2025.name, SRC.ghgGuide2025.url, 'high', '由标准煤量反推低位发热量用。');

  // ---------- 碳清单系数（与足迹账户并行，不折算成 gha） ----------
  var CO2E = {
    naturalGas: P('co2e.fuel.naturalgas', 0.0022, 'tCO2/m3', 2025, SRC.szGuide2025.name, SRC.szGuide2025.url, 'medium', '天然气直接燃烧。'),
    gasoline: P('co2e.fuel.gasoline', 2.92, 'tCO2/t', 2025, SRC.szGuide2025.name, SRC.szGuide2025.url, 'medium', '密度 775 kg/m3。'),
    diesel: P('co2e.fuel.diesel', 3.10, 'tCO2/t', 2025, SRC.szGuide2025.name, SRC.szGuide2025.url, 'medium', '密度 845 kg/m3。'),
    air: P('co2e.transport.air', 95.3, 'gCO2/人公里', 2019, SRC.transportPkm.name, SRC.transportPkm.url, 'medium', '飞行阶段，不含高空非 CO2 效应。'),
    hsr: P('co2e.transport.hsr', 30.48, 'gCO2/人公里', 2019, SRC.transportPkm.name, SRC.transportPkm.url, 'medium', '含站段用能与维修养护，不含施工建设。'),
    busDiesel: P('co2e.transport.bus_diesel', 42.47, 'gCO2/人公里', null, SRC.transportPkm2.name, SRC.transportPkm2.url, 'low', '样本年份未查到。'),
    busGas: P('co2e.transport.bus_gas', 33.24, 'gCO2/人公里', null, SRC.transportPkm2.name, SRC.transportPkm2.url, 'low', '样本年份未查到。'),
    busEv: P('co2e.transport.bus_ev', 15.07, 'gCO2/人公里', null, SRC.transportPkm2.name, SRC.transportPkm2.url, 'low', '样本年份未查到。'),
    carGas: P('co2e.transport.car_gas', 113.02, 'gCO2/人公里', null, SRC.transportPkm2.name, SRC.transportPkm2.url, 'low', '样本年份未查到；已考虑实际载客，不再除以人数。'),
    carEv: P('co2e.transport.car_ev', 59.06, 'gCO2/人公里', null, SRC.transportPkm2.name, SRC.transportPkm2.url, 'low', '样本年份未查到。')
  };

  // ---------- 其他基线 ----------
  P('base.household_size', 2.52, '人/家庭户', 2025, SRC.nbsHousehold.name, SRC.nbsHousehold.url, 'medium', '');
  P('base.residential_electricity_percapita', 997, 'kWh/人·年', 2023, SRC.nbsElectricity2023.name, SRC.nbsElectricity2023.url, 'high', '人均生活电力消费量；计算消费量所使用的人口数为平均人口数。', {
    publisher: '国家统计局', table: '《中国统计年鉴2025》表 9-13', accessedAt: '2026-12-14', sourceType: 'official-statistics', scope: '全国居民生活用电，非家庭总用电，也非高中生专属均值'
  });
  P('base.residential_naturalgas_percapita', 43.4, 'm3/人·年', 2023, SRC.nbsElectricity2023.name, SRC.nbsElectricity2023.url, 'high', '人均生活天然气消费量；用于全国基线、默认课堂参考和燃气目标参考。', {
    publisher: '国家统计局', table: '《中国统计年鉴2025》表 9-13', accessedAt: '2026-12-14', sourceType: 'official-statistics', scope: '全国居民生活天然气，包含炊事与可能的生活取暖用途，不是家庭实测值'
  });
  P('base.residential_lpg_percapita', 17.3, 'kg/人·年', 2023, SRC.nbsElectricity2023.name, SRC.nbsElectricity2023.url, 'high', '人均生活液化石油气消费量；用于全国基线。', {
    publisher: '国家统计局', table: '《中国统计年鉴2025》表 9-13', accessedAt: '2026-12-14', sourceType: 'official-statistics', scope: '全国居民生活液化石油气，不是每户固定用量'
  });
  P('base.residential_coal_percapita', 31, 'kg/人·年', 2023, SRC.nbsElectricity2023.name, SRC.nbsElectricity2023.url, 'high', '人均生活煤炭消费量；用于全国基线。', {
    publisher: '国家统计局', table: '《中国统计年鉴2025》表 9-13', accessedAt: '2026-12-14', sourceType: 'official-statistics', scope: '全国居民生活煤炭，可能包含炊事或取暖，不可与燃气或电力重复填写同一用途'
  });
  P('base.housing_floor_area', null, 'm2/人', null, '未查到', '', 'missing', '七普城镇与农村人均住房建筑面积未核到官方原表，住房占地暂按国家人均建设用地基线处理，不随面积缩放。');

  // ---------- 2023 年全国居民人均消费支出八大类（用于课堂版日常消费调查的分组权重） ----------
  var SPEND2023 = [
    ['food_tobacco', 7983, '食品烟酒'], ['clothing', 1479, '衣着'], ['housing', 6095, '居住'], ['daily', 1526, '生活用品及服务'],
    ['transport_communication', 3652, '交通通信'], ['education_culture', 2904, '教育文化娱乐'], ['health', 2460, '医疗保健'], ['other', 697, '其他用品及服务']
  ];
  P('spend.2023.total', 26796, '元/人·年', 2023, SRC.nbsConsumption2023.name, SRC.nbsConsumption2023.url, 'high', '全国居民人均消费支出；八大类合计复算为 26796 元。', { publisher: '国家统计局', table: '《2023年居民收入和消费支出情况》', accessedAt: '2026-12-15', sourceType: 'official-statistics', scope: '全国居民人均消费支出调查，八大类口径；不是高中生专属，支出结构也不能直接当作足迹结构。' });
  SPEND2023.forEach(function (row) {
    P('spend.2023.' + row[0], row[1], '元/人·年', 2023, SRC.nbsConsumption2023.name, SRC.nbsConsumption2023.url, 'high', row[2] + '；构成比 = 该项 ÷ 26796。', { publisher: '国家统计局', table: '《2023年居民收入和消费支出情况》', accessedAt: '2026-12-15', sourceType: 'official-statistics', scope: '全国居民人均' + row[2] + '消费支出；不是高中生专属，也不是生态足迹。' });
  });

  // ---------- 账户基线（来自 accounts_2026.js） ----------
  var ACCOUNTS = {
    meta: accounts.meta,
    world: accounts.world,
    china: accounts.china
  };
  P('acct.world.2025.biocap_percapita', accounts.world['2025'].biocap_percapita, 'gha/人', 2025, SRC.nefba2026.name, SRC.nefba2026.url, 'high', '2026 版账户 2025 年估计值（质量标记 E）。');
  P('acct.world.2025.efp_percapita', accounts.world['2025'].efp_percapita, 'gha/人', 2025, SRC.nefba2026.name, SRC.nefba2026.url, 'high', '2026 版账户 2025 年估计值（质量标记 E）。');
  P('acct.world.2023.efp_percapita', accounts.world['2023'].efp_percapita, 'gha/人', 2023, SRC.nefba2026.name, SRC.nefba2026.url, 'high', '最后一个分地类数据完整的年份。');
  P('acct.china.2023.efc_percapita', accounts.china['2023'].efc_percapita, 'gha/人', 2023, SRC.nefba2026.name, SRC.nefba2026.url, 'high', '消费足迹 = 生产 + 进口 - 出口。');
  P('acct.china.2025.efc_percapita', accounts.china['2025'].efc_percapita, 'gha/人', 2025, SRC.nefba2026.name, SRC.nefba2026.url, 'medium', '质量标记 E（估计值）。');
  P('acct.china.2023.biocap_percapita', accounts.china['2023'].biocap_percapita, 'gha/人', 2023, SRC.nefba2026.name, SRC.nefba2026.url, 'high', '');

  // ---------- 社会分摊默认设定（GFN 的 CLUM 不公开，以下为可调假设） ----------
  var SERVICE = {
    scalableShare: P('service.scalable_share', 0.5, '无量纲', null, '本项目假设（GFN 未公开政府与军队的具体分摊公式）', SRC.gfnFaq.url, 'low', '社会分摊中随个人消费缩放的比例；其余按国家人均固定。单列展示，不称为官方算法。'),
    householdShare2012: P('service.household_share_2012', 1.8 / 3.4, '无量纲', 2012, SRC.guizhou2016.name, SRC.guizhou2016.url, 'low', '2012 年中国家庭部分 1.8 gha ÷ 消费足迹 3.4 gha；仅作参考，不用于 2023 年基线。'),
    classroomHouseholdShare: P('service.classroom_household_share', 0.703, '无量纲', 2023, SRC.nbsFinalConsumptionShare2023.name, SRC.nbsFinalConsumptionShare2023.url, 'medium', '课堂版把居民消费支出占最终消费支出的 70.3% 当作“可随个人消费调整”的模型上限，其余 29.7% 按公共消费固定。宏观支出法比例，不是个人足迹比例，也不是 GFN 官方算法。', { publisher: '国家统计局', table: '2023 年支出法 GDP 最终消费构成', accessedAt: '2026-12-15', sourceType: 'official-statistics', scope: '全国宏观最终消费支出：居民消费 493247.2 亿元 ÷ 最终消费 701360.6 亿元 = 70.3%；不是个人足迹的实测比例，只作课堂估算的公开依据。' })
  };

  // ---------- 工具函数 ----------
  function get(id) { return registry[id] || null; }
  function value(id) { var e = registry[id]; return e ? e.value : null; }
  function list() { return order.map(function (id) { return registry[id]; }); }
  function listByConfidence(c) { return list().filter(function (e) { return e.confidence === c; }); }
  function eqf(setId, land) { var s = EQF_SETS[setId]; return s && s.entries[land] ? s.entries[land].value : null; }
  function yf(setId, land) { var s = YF_SETS[setId]; return s && s.entries[land] ? s.entries[land].value : null; }
  function yieldOf(setId, productId) {
    var s = YIELD_SETS[setId];
    if (!s) { return null; }
    var e = s.yields[productId];
    if (!e) { return null; }
    if (e.value === null && setId !== 'legacy-1990s') {
      var fb = YIELD_SETS['legacy-1990s'].yields[productId];
      return { value: fb.value, entry: fb, fallback: true };
    }
    return { value: e.value, entry: e, fallback: false };
  }
  function product(id) { for (var i = 0; i < PRODUCTS.length; i++) { if (PRODUCTS[i].id === id) { return PRODUCTS[i]; } } return null; }
  function fuel(id) { for (var i = 0; i < FUELS.length; i++) { if (FUELS[i].id === id) { return FUELS[i]; } } return null; }
  function snapshot(ids) {
    return ids.filter(function (id) { return registry[id]; }).map(function (id) {
      var e = registry[id];
      return { id: e.id, value: e.value, unit: e.unit, dataYear: e.dataYear, source: e.source, url: e.url, confidence: e.confidence, note: e.note, publisher: e.publisher, table: e.table, accessedAt: e.accessedAt, sourceType: e.sourceType, scope: e.scope };
    });
  }
  function validate() {
    var problems = [];
    list().forEach(function (e) {
      if (e.value === null && e.confidence !== 'missing') { problems.push(e.id + '：值为空但未标 missing'); }
      if (e.confidence !== 'missing' && !e.source) { problems.push(e.id + '：缺来源'); }
      if (e.sourceType === 'official-statistics' && (!e.publisher || !e.table || !e.url || !e.accessedAt || !e.scope)) { problems.push(e.id + '：官方统计来源元数据不完整'); }
    });
    return problems;
  }

  return {
    VERSION: VERSION,
    SRC: SRC,
    LANDS: LANDS,
    EQF_SETS: EQF_SETS,
    YF_SETS: YF_SETS,
    YIELD_SETS: YIELD_SETS,
    PRODUCTS: PRODUCTS,
    CARBON: CARBON,
    ELECTRICITY: ELECTRICITY,
    PROVINCES: PROVINCES,
    REGIONS: REGIONS,
    FUELS: FUELS,
    CO2E: CO2E,
    ACCOUNTS: ACCOUNTS,
    SERVICE: SERVICE,
    get: get,
    value: value,
    list: list,
    listByConfidence: listByConfidence,
    eqf: eqf,
    yf: yf,
    yieldOf: yieldOf,
    product: product,
    fuel: fuel,
    snapshot: snapshot,
    validate: validate
  };
}));
