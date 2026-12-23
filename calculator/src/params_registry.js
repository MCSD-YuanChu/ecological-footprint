/* 生态足迹计算器 · 参数库（params.js）
 * confidence：high | medium | low | missing（未查到，value 为 null，不以旧值冒充） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./accounts_2026.js'), require('./version.js'));
  else { root.EF = root.EF || {}; root.EF.paramsRegistry = factory(root.EF.accounts, root.EF.version); }
}(typeof self !== 'undefined' ? self : this, function (accounts, Version) {
  'use strict';

  const VERSION = Version.VERSION;
  const registry = Object.create(null);
  const allList = [];
  const byConf = { high: [], medium: [], low: [], missing: [] };

  const P = (id, value, unit, dataYear, source, url, confidence, note, meta) => {
    const m = meta || {};
    const c = confidence || 'low';
    const e = {
      id, value, unit, dataYear, source, url: url || '', confidence: c, note: note || '',
      publisher: m.publisher || '', table: m.table || '', accessedAt: m.accessedAt || '', sourceType: m.sourceType || '', scope: m.scope || ''
    };
    registry[id] = e;
    allList.push(e);
    if (byConf[c]) byConf[c].push(e);
    return e;
  };

  const SRC = Object.fromEntries([
    ['wack1999', 'Wackernagel et al. (1999) National natural capital accounting with the ecological footprint concept. Ecological Economics 29:375-390（意大利算例，基于 1993 年数据）', 'http://metagraphies.org/Sir-Patrick-Geddes/ecology/Wackernagel_National.pdf'],
    ['atlas2010', 'Ecological Footprint Atlas 2010 中的 2007 年均衡因子（经 Springer 补充材料转引）', 'https://media.springernature.com/original/springer-static/esm/art%3A10.1007%2Fs13412-020-00626-5/MediaObjects/13412_2020_626_MOESM1_ESM.pdf'],
    ['guo2020', 'Guo et al. (2020) Sustainability 12:562 采用的均衡因子（研究期 2004-2017，具体因子数据年未核）', 'https://pdfs.semanticscholar.org/2c7a/940d3bfa59d2fe99535e170028e26a44652a.pdf'],
    ['nefba2026', 'York University & University of Iceland for FoDaFo (2026). National Ecological Footprint and Biocapacity Accounts, Edition 2026 (1961-2025), v1.0 公开工作簿', 'https://footprint.info.yorku.ca/files/2026/04/NEFBA_Data_global_national_ecological_footprint_biocapacity.xlsx'],
    ['mancini2016', 'Mancini et al. (2016) Ecological Footprint: Refining the carbon Footprint calculation. Ecological Indicators 61:390-403', 'https://www.sciencedirect.com/science/article/abs/pii/S1470160X15005269'],
    ['gcb2025', 'Friedlingstein et al. Global Carbon Budget 2025. Earth System Science Data 18:3211', 'https://essd.copernicus.org/articles/18/3211/2026/'],
    ['meeElec2023', '生态环境部、国家统计局《关于发布2023年电力二氧化碳排放因子的公告》（公告 2025 年第 47 号）附件', 'https://www.mee.gov.cn/xxgk2018/xxgk/xxgk01/202512/W020251231726284332528.pdf'],
    ['meeElecCf2024', '生态环境部等《关于发布2024年电力碳足迹因子数据的公告》官方解读', 'https://mee.gov.cn/ywdt/zbft/202510/t20251024_1130763.shtml'],
    ['ghgGuide2025', '生态环境部《省级温室气体清单编制指南（2025 年版）》表 2.2 与正文', 'https://www.mee.gov.cn/xxgk2018/xxgk/xxgk05/202601/W020260104720924663816.pdf'],
    ['gb2589', 'GB/T 2589 综合能耗计算通则参考热值（经戚晓芳文转引，未核原文）', ''],
    ['faoQcl', 'FAOSTAT 作物与畜产品（QCL），World，2024 年', 'https://bulks-faostat.fao.org/production/Production_Crops_Livestock_E_All_Data_(Normalized).zip'],
    ['faoConversion', 'FAO Technical Conversion Factors，中国大陆表，第 359 页', 'https://www.fao.org/fileadmin/templates/ess/documents/methodology/tcf.pdf#page=371'],
    ['wbCereal', 'World Bank 转引 FAO：世界谷物单产', 'https://api.worldbank.org/v2/country/WLD/indicator/AG.YLD.CREL.KG?format=json&date=2022:2025'],
    ['nbsFoodNational2024', '国家统计局《中国统计年鉴2025》表 6-4 全国居民人均主要食品消费量（2024 年）', 'https://www.stats.gov.cn/sj/ndsj/2025/html/C06-04.jpg'],
    ['nbsFoodUrban2024', '国家统计局《中国统计年鉴2025》表 6-9 城镇居民人均主要食品消费量（2024 年）', 'https://www.stats.gov.cn/sj/ndsj/2025/html/C06-09.jpg'],
    ['nbsFoodRural2024', '国家统计局《中国统计年鉴2025》表 6-14 农村居民人均主要食品消费量（2024 年）', 'https://www.stats.gov.cn/sj/ndsj/2025/html/C06-14.jpg'],
    ['nbsElectricity2023', '国家统计局《中国统计年鉴2025》表 9-13 人均生活能源消费量（2023 年）', 'https://www.stats.gov.cn/sj/ndsj/2025/html/C09-13.jpg'],
    ['nbsHousehold', '国家统计局 2025 年人口抽样调查：家庭户平均人口', 'https://www.stats.gov.cn/zt_18555/zdtjgz/cydc/2025cydc/tzgg/202605/t20260522_1963788.html'],
    ['cflcad', '中国食品生命周期数据库 CFLCAD（2005-2020 年文献汇编，消费端生命周期均值）', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9117526/'],
    ['szGuide2025', '深圳市生态环境局温室气体清单指南（2025 版）表 B.1', 'https://meeb.sz.gov.cn/attachment/1/1559/1559649/12076111.pdf'],
    ['transportPkm', '毛保华团队交通方式人均公里排放研究（2019 年数据，中科院转载）', 'https://rcees.cas.cn/kx/kxpj/kpwz/202403/t20240305_7011624.html'],
    ['transportPkm2', '田佩宁等《城市客运交通方式碳排放强度比较》（《中国环境科学》2024,44(5):2823-2832；小汽车和地面公交为 2023 年北京实载调研，城市轨道交通为 2019 年运营数据）', 'https://doi.org/10.19674/j.cnki.issn1000-6923.2024.0115'],
    ['guizhou2016', '全球足迹网络、贵州省环境科学研究设计院《贵州生态足迹报告》（2016，引用 2012 年数据）', 'https://footprintnetwork.org/content/uploads/2020/03/2016_Guizhou_Report_Chinese.pdf'],
    ['gfnFaq', 'Global Footprint Network Footprint Calculator FAQ', 'https://footprintnetwork.org/footprint-calculator-faq/'],
    ['collins2020', 'Collins, Galli, Hipwood, Murthy (2020) Living within a One Planet reality. Environmental Research Letters 15:025008', 'https://iopscience.iop.org/article/10.1088/1748-9326/ab5f96'],
    ['nbsConsumption2023', '国家统计局《2023年居民收入和消费支出情况》（2024-01-17）', 'https://www.stats.gov.cn/sj/zxfb/202401/t20240116_1946622.html'],
    ['nbsFinalConsumptionShare2023', '国家统计局咨询公开：2023年居民消费支出 493247.2 亿元、最终消费支出 701360.6 亿元，占 70.3%', 'https://www.stats.gov.cn/hd/lyzx/zxgk/202411/t20241115_1957452.html'],
    ['nhcEer2017', '国家卫生健康委员会 WS/T 578.1—2017《中国居民膳食营养素参考摄入量 第1部分：宏量营养素》表 1', 'https://www.nhc.gov.cn/ewebeditor/uploadfile/2017/10/20171017152901174.pdf'],
    ['cnsDiet2022', '中国营养学会《中国学龄儿童平衡膳食宝塔（2022）图示解析》14～17 岁宝塔', 'http://dg.cnsoc.org/article/04/xcIUgHazTFS3Rl8ZsPxOQA.html'],
    ['cdcRiceCooked', '中国疾控中心营养与健康所食物营养成分查询平台：米饭(蒸)(均值)，条目 287', 'https://nlc.chinanutri.cn/fq/foodinfo/287.html'],
    ['cdcRiceRaw', '中国疾控中心营养与健康所食物营养成分查询平台：粳米(标一)，条目 281', 'https://nlc.chinanutri.cn/fq/foodinfo/281.html'],
    ['cdcPork', '中国疾控中心营养与健康所食物营养成分查询平台：猪肉(肥瘦)(均值)，条目 779', 'https://nlc.chinanutri.cn/fq/foodinfo/779.html']
  ].map(([k, name, url]) => [k, { name, url }]));

  const LANDS = [
    ['crop', '耕地'], ['forest', '林地'], ['grazing', '草地'],
    ['fishing', '渔场/内陆水域'], ['built', '建设用地'], ['carbon', '碳吸收地']
  ].map(([id, name]) => ({ id, name }));
  const LAND5 = ['crop', 'forest', 'grazing', 'fishing', 'built'];
  const LAND6 = LANDS.map((l) => l.id);

  const mkSet = (prefix, keys, unit) => (id, label, dataYear, src, confidence, note, vals) => {
    const entries = {};
    for (const k of keys) if (vals[k] !== undefined) entries[k] = P(`${prefix}.${id}.${k}`, vals[k], unit, dataYear, src.name, src.url, confidence, note);
    return { id, label, dataYear, source: src.name, url: src.url, confidence, note, entries };
  };
  const eqfSet = mkSet('eqf', LAND6, 'gha/世界平均公顷');
  const yfSet = mkSet('yf', LAND5, '无量纲');
  const w23 = accounts.world['2023'].eqf_derived;
  const c23 = accounts.china['2023'].eqf_times_yf;
  const litSrc = (t) => ({ name: t, url: '' });

  const EQF_SETS = {
    'legacy-1999': eqfSet('legacy-1999', '1999 年意大利算例（1993 年数据）', 1993, SRC.wack1999, 'high',
      '仅三明 2020 沿用这一组；长汀用自身表 1 的 eqfTable1（耕地 2.11、林地 1.35、草地 0.47、水域 0.35、建设 2.11），不套用本组。', { crop: 2.8, forest: 1.1, grazing: 0.5, fishing: 0.2, built: 2.8, carbon: 1.1 }),
    'literature-cn': eqfSet('literature-cn', '杨林香等 2009 洛江区研究转引的“中国取值”', 1993, { name: '杨林香等《泉州市洛江区2000—2005年生态足迹的测度与分析》（《西南林学院学报》2009,29(5):8-11）', url: 'https://xnldxb.ns.swfu.edu.cn/article/doi/10.3969/j.issn.2095-1914.2009.05.002' }, 'low',
      '原文 p.9 明列（称参照 FAO 1993 年世界平均产量资料设定）：耕地2.82、草地0.54、林地1.14、水域0.22、建筑用地2.82、化石能源用地1.14；原文是转引，非一手计算。', { crop: 2.82, forest: 1.14, grazing: 0.54, fishing: 0.22, built: 2.82, carbon: 1.14 }),
    'atlas-2010': eqfSet('atlas-2010', '生态足迹图集 2010（2007 年数据）', 2007, SRC.atlas2010, 'medium',
      '二手转引；建设用地按耕地取值。', { crop: 2.51, forest: 1.26, grazing: 0.46, fishing: 0.37, built: 2.51, carbon: 1.26 }),
    'nfa-approx-2014': eqfSet('nfa-approx-2014', 'Guo 等 2020 采用（研究期 2004-2017）', null, SRC.guo2020, 'low',
      '具体因子数据年未查到。', { crop: 2.52, forest: 1.29, grazing: 0.46, fishing: 0.37, built: 2.52, carbon: 1.29 }),
    'nfa-2026-derived': eqfSet('nfa-2026-derived', '2026 版账户反推（2023 年）', 2023, SRC.nefba2026, 'medium',
      '由公开工作簿世界表“分地类生物承载力 ÷ 分地类面积”反推；世界产量因子按定义为 1。若某年跨期产量因子不为 1，则该比值为 EQF×IYF。',
      { crop: w23.crop, forest: w23.forest, grazing: w23.grazing, fishing: w23.fishing, built: w23.built, carbon: w23.forest })
  };

  const YF_SETS = {
    'italy-1999': yfSet('italy-1999', '1999 年意大利算例', 1993, SRC.wack1999, 'high',
      '长汀研究注明“取自 Wackernagel”，数值与意大利算例逐一相同。', { crop: 1.49, forest: 0.80, grazing: 6.50, fishing: 1.00, built: 1.49 }),
    'china-literature': yfSet('china-literature', '杨林香等 2009 洛江区研究转引的中国产量因子', 1993, { name: '杨林香等《泉州市洛江区2000—2005年生态足迹的测度与分析》（《西南林学院学报》2009,29(5):8-11）', url: 'https://xnldxb.ns.swfu.edu.cn/article/doi/10.3969/j.issn.2095-1914.2009.05.002' }, 'low',
      '原文 p.9 明列：耕地1.66、草地0.19、林地0.91、水域1.00、建筑用地1.66；原文称以文献 [13]（Wackernagel 等 1999）中的中国平均值为准，属转引；被引研究以 1993 年数据核算。', { crop: 1.66, forest: 0.91, grazing: 0.19, fishing: 1.00, built: 1.66 }),
    'sanming-2020-paper': yfSet('sanming-2020-paper', '三明 2020 论文表 4 的本地化产量因子', 2020, { name: '戚晓芳《三明市生态足迹计算与分析》，《科学咨询》2022 年第 23 期，第 10 页表 4', url: 'https://journal.yuanpingjia.com.cn/Journal/ArticleDetails/969689' }, 'medium',
      '作者按三明统计年鉴估算全市土地生产力约为全国 2.2 倍，再将全国生态足迹产量因子取 2.2 倍；全国因子原出处未追到，属二手研究，不得按一手来源标 high。', { crop: 2.464, forest: 1.32, grazing: 3.619, fishing: 1.1, built: 2.464 }),
    'china-2026-derived': yfSet('china-2026-derived', '2026 版账户隐含的中国产量因子（2023 年）', 2023, SRC.nefba2026, 'medium',
      '= 中国“分地类生物承载力 ÷ 面积”÷ 世界同地类均衡因子。账户地类面积与国土调查口径不同（账户草地 4.05 亿公顷），用于国土调查面积时只能作近似。',
      Object.fromEntries(LAND5.map((l) => [l, c23[l] / w23[l]]))),
    'account-gha-per-ha': yfSet('account-gha-per-ha', '2026 版账户隐含的中国“全球公顷/公顷”系数（2023 年）', 2023, SRC.nefba2026, 'medium',
      '直接等于中国分地类生物承载力 ÷ 面积；与账户口径面积配套使用时不需要再乘均衡因子。',
      Object.fromEntries(LAND5.map((l) => [l, c23[l]])))
  };

  // 世界两种糖料的产量（吨）和收获面积（公顷），配合 FAO 中国大陆技术系数估算精炼糖当量。
  const sugarKgPerHa = (1939782021.25 * 0.12 + 293624598.05 * 0.11) * 0.92 * 1000 / (26743910 + 4654093);
  const sugarNote = `食糖按精炼糖当量估算。FAOSTAT 2024 年世界甘蔗和甜菜（156、157）产量及收获面积，按甘蔗 12%、甜菜 11% 出糖率和 92% 精炼率折算。系数取自 ${SRC.faoConversion.name}，与世界实际加工结构可能不同。${SRC.faoConversion.url}`;

  const PRODUCTS = [
    ['grain', '粮食（原粮）', 'crop', 'kg', 2744, 4205.8, 'FAO 2024 年世界谷物单产；粮食含谷物、薯类、豆类，口径不完全一致。', [124.4, 106.7, 148.6], 0.9835, 'CFLCAD 谷物 1.016、豆类 0.832、薯类 0.291 按 2024 年消费构成加权', '谷物 110.6、薯类 2.9、豆类 10.8（全国，kg/人·年）'],
    ['oil', '食用油', 'crop', 'kg', 431, 747.7, 'FAO 2024 年油料作物“油当量”单产，不是油籽原重；与旧值口径不同。', [9.7, 9.2, 10.4], 1.822, 'CFLCAD 油脂'],
    ['vegetables', '蔬菜及食用菌', 'crop', 'kg', 18000, 19822.6, 'FAO 2024 年蔬菜单产；食用菌未单列。', [108.6, 108.5, 108.9], 0.266, 'CFLCAD 蔬菜（菌藻 0.930 未计入）'],
    ['fruit', '鲜瓜果', 'crop', 'kg', 18000, 13937.1, 'FAO 2024 年水果单产。', [61.6, 67.5, 53.5], 0.353, 'CFLCAD 水果'],
    ['sugar', '食糖', 'crop', 'kg', 4997, sugarKgPerHa, sugarNote, [1.1, 0.9, 1.3], null, '未查到食糖的消费端生命周期系数'],
    ['eggs', '蛋类', 'crop', 'kg', 400, null, '无公开统一单产；账户按饲料转化率与草地/耕地拆分计算。沿用文献旧值。', [14.1, 13.9, 14.4], 2.890, 'CFLCAD 蛋'],
    ['meat', '肉类', 'grazing', 'kg', 107, null, '无公开统一单产。文献把猪牛羊肉全部记为草地；账户把精饲料记入耕地、仅放牧部分记入草地，此处沿用文献口径会高估草地、低估耕地。', [38.1, 37.9, 38.6], 5.134, 'CFLCAD 畜肉类别均值（分猪牛羊系数未查到）', '猪肉 28.1、牛肉 3.9、羊肉 1.8、其他 4.3（全国，kg/人·年）'],
    ['poultry', '禽类', 'grazing', 'kg', 764, null, '无公开统一单产；禽类主要靠粮食饲料，记为草地属地类归属错误，沿用文献口径。', [12.5, 12.8, 12.2], 3.784, 'CFLCAD 禽肉'],
    ['milk', '奶类', 'grazing', 'kg', 502, null, '无公开统一单产，沿用文献旧值。', [12.6, 15.1, 9.0], 1.297, 'CFLCAD 奶'],
    ['fish', '水产品', 'fishing', 'kg', 29, null, '无公开统一单产；账户按鱼种、营养级与初级生产力需求计算（转化效率 10%、丢弃系数 1.27）。沿用文献旧值。', [15.1, 17.0, 12.5], 7.029, 'CFLCAD 水产品'],
    ['timber', '木材（原木当量）', 'forest', 'm3', 1.99, null, '无公开统一单产；账户用去皮材积的年净生长量。沿用文献旧值。', null, null, '未查到']
  ].map(([id, name, land, unit, legacy, fao, faoNote, b, co2e, co2eNote, parts]) => {
    const o = { id, name, land, unit, legacy, fao, faoNote, baseline: b ? { national: b[0], urban: b[1], rural: b[2] } : null };
    if (['eggs', 'meat', 'poultry', 'milk'].includes(id)) o.feedMethod = 'legacy-unsplit';
    if (parts) o.parts = parts;
    o.co2e = co2e; o.co2eNote = co2eNote;
    return o;
  });

  const YIELD_SETS = {
    'legacy-1990s': { id: 'legacy-1990s', label: '1990 年代世界平均单产（项目历史算例）', dataYear: 1993, source: SRC.wack1999.name + '；三明 2020 论文表 2 所列', url: SRC.wack1999.url, confidence: 'medium', note: '仅三明 2020 沿用这一组（表 2 所列 2744、431、18000、107、400、764、29、4997、18000、502、1.99）；长汀 2003 用其自身 FAOSTAT 1993 年原重世界单产，不套用本组。三明原文未列该组数值年份，1993 为项目沿用 Wackernagel 的标注。', yields: {} },
    'fao-2024': { id: 'fao-2024', label: 'FAOSTAT 2024 世界单产与食糖折算值', dataYear: 2024, source: SRC.faoQcl.name, url: SRC.faoQcl.url, confidence: 'medium', note: '食糖按精炼糖当量估算。畜产品、水产品、木材在 FAOSTAT QCL 无公开统一单产，结果标缺项，不回退旧值。', yields: {} }
  };
  const FOOD_META = [['national', SRC.nbsFoodNational2024, '6-4', '全国居民'], ['urban', SRC.nbsFoodUrban2024, '6-9', '城镇居民'], ['rural', SRC.nbsFoodRural2024, '6-14', '农村居民']];
  const PRODUCT_MAP = Object.create(null);
  for (const p of PRODUCTS) {
    PRODUCT_MAP[p.id] = p;
    YIELD_SETS['legacy-1990s'].yields[p.id] = P(`yield.legacy-1990s.${p.id}`, p.legacy, p.unit + '/hm2', 1993, YIELD_SETS['legacy-1990s'].source, YIELD_SETS['legacy-1990s'].url, 'medium', '历史复算用单产，未作现代加工转换。');
    YIELD_SETS['fao-2024'].yields[p.id] = P(`yield.fao-2024.${p.id}`, p.fao, p.unit + '/hm2', 2024, SRC.faoQcl.name, SRC.faoQcl.url, p.fao === null ? 'missing' : p.id === 'sugar' ? 'medium' : 'high', p.faoNote);
    if (p.baseline) {
      for (const [k, src, tab, grp] of FOOD_META) {
        P(`food.${p.id}.${k}`, p.baseline[k], 'kg/人·年', 2024, src.name, src.url, 'high', (p.parts ? p.parts + '；' : '') + '国家统计局住户收支与生活状况调查；不含居民在外饮食服务中消费的食品。',
          { publisher: '国家统计局', table: '《中国统计年鉴2025》表 ' + tab, accessedAt: '2026-12-14', sourceType: 'official-statistics', scope: grp + '人均购买或自产自食量，非高中生专属均值' });
      }
    }
    if (p.co2e !== null) P(`co2e.food.${p.id}`, p.co2e, 'kgCO2e/kg', '2005-2020 汇编', SRC.cflcad.name, SRC.cflcad.url, 'medium', p.co2eNote + '；消费端生命周期，含加工、储存、运输、包装与家庭制备。');
  }
  const FAO_2024_YIELD_ITEM = {
    grain: ['Cereals, primary', 'kg/ha', 'A'], oil: ['Oilcrops, Oil Equivalent', 'kg/ha', 'E'],
    vegetables: ['Vegetables Primary', 'kg/ha', 'E'], fruit: ['Fruit Primary', 'kg/ha', 'E']
  };
  for (const [id, [item, unit, flag]] of Object.entries(FAO_2024_YIELD_ITEM)) {
    const entry = YIELD_SETS['fao-2024'].yields[id]; entry.faoItem = item; entry.faoUnit = unit; entry.flag = flag; entry.faoFlag = flag;
  }
  YIELD_SETS['personal-mixed-2024-legacy'] = {
    id: 'personal-mixed-2024-legacy', label: 'FAO 2024 作物 + 显式旧法动物/水产/木材（教学估算）', dataYear: null,
    source: SRC.faoQcl.name + '；' + SRC.wack1999.name, url: SRC.faoQcl.url, confidence: 'low',
    note: '作物采用 FAO 2024；eggs、meat、poultry、milk、fish、timber 缺少现代统一单产，显式采用 1990 年代旧法估算。混合数据年不统一标为 2024，结果不冒充现代官方个人账户。',
    yields: Object.fromEntries(PRODUCTS.map((p) => [p.id, p.fao === null ? YIELD_SETS['legacy-1990s'].yields[p.id] : YIELD_SETS['fao-2024'].yields[p.id]]))
  };
  P('yield.wb.cereal.2023', 4229.283, 'kg/hm2', 2023, SRC.wbCereal.name, SRC.wbCereal.url, 'high', '世界银行口径，勿与 FAO 2024 序列混标。');

  const CARBON = {
    S: P('carbon.S', 0.73, 'tC/(hm2·年)', 2016, SRC.mancini2016.name, SRC.mancini2016.url, 'high', '世界平均森林固碳率，2016 版账户引入。'),
    Slow: P('carbon.S.low', 0.36, 'tC/(hm2·年)', 2016, SRC.mancini2016.name, SRC.mancini2016.url, 'high', '0.73 ± 0.37 的下界。'),
    Shigh: P('carbon.S.high', 1.10, 'tC/(hm2·年)', 2016, SRC.mancini2016.name, SRC.mancini2016.url, 'high', '0.73 ± 0.37 的上界。'),
    oceanSink: P('carbon.ocean.sink', 3.4, 'GtC/年', 2024, SRC.gcb2025.name, SRC.gcb2025.url, 'high', '±0.4'),
    fossil: P('carbon.fossil', 10.3, 'GtC/年', 2024, SRC.gcb2025.name, SRC.gcb2025.url, 'high', '±0.5，已计水泥碳化汇'),
    anthro: P('carbon.anthro', 11.6, 'GtC/年', 2024, SRC.gcb2025.name, SRC.gcb2025.url, 'high', '±0.9，含土地利用变化'),
    oceanAccount: P('carbon.ocean.account', 3.4 / 10.3, '无量纲', 2024, '账户口径：海洋吸收量 ÷ 全球化石燃料碳排放（2022 版账户指南定义）', SRC.nefba2026.url, 'medium', '默认口径。'),
    oceanAnthro: P('carbon.ocean.anthro', 3.4 / 11.6, '无量纲', 2024, '另一口径：海洋吸收量 ÷ 含土地利用变化的人为排放', SRC.gcb2025.url, 'medium', '敏感性对照。')
  };

  const ELECTRICITY = { national: P('elec.co2.national', 0.5306, 'kgCO2/kWh', 2023, SRC.meeElec2023.name, SRC.meeElec2023.url, 'high', '全国电力平均二氧化碳排放因子。') };
  P('elec.co2.national_ex_nonfossil', 0.6096, 'kgCO2/kWh', 2023, SRC.meeElec2023.name, SRC.meeElec2023.url, 'high', '不包括市场化交易的非化石能源电量。');
  P('elec.co2.fossil', 0.8273, 'kgCO2/kWh', 2023, SRC.meeElec2023.name, SRC.meeElec2023.url, 'high', '全国化石能源电力二氧化碳排放因子。');
  P('elec.cf.national', 0.5777, 'kgCO2e/kWh', 2024, SRC.meeElecCf2024.name, SRC.meeElecCf2024.url, 'high', '全生命周期、含其他温室气体；生态足迹只计二氧化碳，碳清单另列。');
  P('elec.cf.td', 0.0046, 'kgCO2e/kWh', 2024, SRC.meeElecCf2024.name, SRC.meeElecCf2024.url, 'high', '输配电碳足迹因子，不含线损。');
  const REGIONS = { '华北': 0.6361, '东北': 0.5122, '华东': 0.5500, '华中': 0.5271, '西北': 0.5543, '南方': 0.4042, '西南': 0.2472 };
  for (const [k, v] of Object.entries(REGIONS)) P('elec.co2.region.' + k, v, 'kgCO2/kWh', 2023, SRC.meeElec2023.name, SRC.meeElec2023.url, 'high', '区域电力平均二氧化碳排放因子。');
  const PROVINCES = { '北京': 0.5554, '天津': 0.6796, '河北': 0.6516, '山西': 0.6634, '内蒙古': 0.6479, '辽宁': 0.4878, '吉林': 0.4671, '黑龙江': 0.5229, '上海': 0.5737, '江苏': 0.5827, '浙江': 0.4974, '安徽': 0.6553, '福建': 0.4211, '江西': 0.5836, '山东': 0.6191, '河南': 0.5897, '湖北': 0.4044, '湖南': 0.4976, '广东': 0.4419, '广西': 0.4476, '海南': 0.3648, '重庆': 0.5581, '四川': 0.1564, '贵州': 0.5683, '云南': 0.1333, '陕西': 0.6335, '甘肃': 0.4471, '青海': 0.1796, '宁夏': 0.6187, '新疆': 0.6021 };
  for (const [k, v] of Object.entries(PROVINCES)) P('elec.co2.' + k, v, 'kgCO2/kWh', 2023, SRC.meeElec2023.name, SRC.meeElec2023.url, 'high', '省级电力平均二氧化碳排放因子。');

  const FUEL_MAP = Object.create(null);
  const FUELS = [
    ['rawcoal', '原煤', 't', 20.934, 26.7, '电力和热力、建筑业、服务业、居民生活的固体燃料缺省值 26.7；其他行业按煤种取值：无烟煤 26.8-27.5、炼焦烟煤 25.8、一般烟煤 26.1-26.7、褐煤 27.2、洗精煤 25.2、其他洗煤 25.4、煤制品 26.6、煤矸石 31.6、焦炭 29.2。通用原煤默认氧化率取其他行业设备缺省值 1.00；电站锅炉应通过覆盖值使用 0.99。'],
    ['washedcoal', '洗精煤', 't', 20.934, 25.2, '表 2.2 洗精煤 25.2。'],
    ['othercoal', '其他洗煤', 't', 20.934, 25.4, '表 2.2 其他洗煤 25.4；煤制品 26.6 是另一品种，当前参数库未单列。'],
    ['gangue', '煤矸石', 't', 8.374, 31.6, '其他行业按煤种取值 31.6；低位发热量未核到参考值，需手工输入。', 1],
    ['coke', '焦炭', 't', 28.47, 29.2, ''],
    ['cokeovengas', '焦炉煤气', '10^3 m3', 17.354, 12.1, '低位发热量未核到参考值，需手工输入。', 1],
    ['othergas', '其他煤气', '10^3 m3', 8.374, 12.1, '低位发热量未核到参考值，需手工输入。', 1],
    ['crude', '原油', 't', 41.868, 20.0, ''],
    ['gasoline', '汽油', 't', 43.124, 18.9, ''],
    ['jetkerosene', '喷气煤油', 't', 43.124, 19.5, ''],
    ['otherkerosene', '其他煤油', 't', 43.124, 19.6, ''],
    ['diesel', '柴油', 't', 42.705, 20.2, ''],
    ['fueloil', '燃料油', 't', 41.868, 21.2, ''],
    ['petcoke', '石油焦', 't', 31.816, 26.6, '低位发热量未核到参考值，需手工输入。', 1],
    ['lpg', '液化石油气', 't', 50.2, 17.2, ''],
    ['refinerygas', '炼厂干气', 't', 46.055, 15.7, '低位发热量未核到参考值，需手工输入。', 1],
    ['otheroil', '其他石油制品', 't', 41.868, 20.0, '低位发热量沿用原油参考值，需核对。', 1],
    ['naturalgas', '天然气', '10^3 m3', 38.978, 15.3, ''],
    ['lng', '液化天然气', 't', 51.498, 15.3, '低位发热量未核到参考值，需手工输入。', 1]
  ].map(([id, name, unit, ncv, cc, ccNote, miss]) => {
    const f = { id, name, unit, ncv, cc, ox: 1.0, ccNote };
    if (miss) f.ncvMissing = true;
    f.ncvEntry = P(`fuel.${id}.ncv`, miss ? null : ncv, 'GJ/' + unit, null, SRC.gb2589.name, SRC.gb2589.url, miss ? 'missing' : 'low', miss ? '未核到参考热值，需手工输入或按“标准煤量 × 292.712 ÷ 实物量”反推。' : '参考热值，优先用本地能源平衡表反推。');
    f.ccEntry = P(`fuel.${id}.cc`, cc, 'tC/TJ', 2025, SRC.ghgGuide2025.name, SRC.ghgGuide2025.url, 'high', ccNote);
    f.oxEntry = P(`fuel.${id}.ox`, 1.0, '无量纲', 2025, SRC.ghgGuide2025.name, SRC.ghgGuide2025.url, 'high', '油品与气体 100%；电站锅炉燃煤 99%，其他行业燃煤 100%。');
    return (FUEL_MAP[id] = f);
  });
  P('fuel.stdcoal', 292.712, 'TJ/万吨标准煤', 2025, SRC.ghgGuide2025.name, SRC.ghgGuide2025.url, 'high', '由标准煤量反推低位发热量用。');

  const CO2E = Object.fromEntries([
    ['naturalGas', 'co2e.fuel.naturalgas', 0.0022, 'tCO2/m3', 2025, SRC.szGuide2025, 'medium', '天然气直接燃烧。'],
    ['gasoline', 'co2e.fuel.gasoline', 2.92, 'tCO2/t', 2025, SRC.szGuide2025, 'medium', '密度 775 kg/m3。'],
    ['diesel', 'co2e.fuel.diesel', 3.10, 'tCO2/t', 2025, SRC.szGuide2025, 'medium', '密度 845 kg/m3。'],
    ['air', 'co2e.transport.air', 95.3, 'gCO2/人公里', 2019, SRC.transportPkm, 'medium', '飞行阶段，不含高空非 CO2 效应。'],
    ['hsr', 'co2e.transport.hsr', 30.48, 'gCO2/人公里', 2019, SRC.transportPkm, 'medium', '含站段用能与维修养护，不含施工建设。'],
    ['busDiesel', 'co2e.transport.bus_diesel', 42.47, 'gCO2/人公里', null, SRC.transportPkm2, 'high', '原文摘要 APCF 均值=42.47 gCO2/(人·km)；实载量来自 2023 年北京实地调研，原文只对城市轨道交通采用 2019 年运营数据。'],
    ['busGas', 'co2e.transport.bus_gas', 33.24, 'gCO2/人公里', null, SRC.transportPkm2, 'high', '原文摘要 APCF 均值=33.24 gCO2/(人·km)；实载量来自 2023 年北京实地调研，原文只对城市轨道交通采用 2019 年运营数据。'],
    ['busEv', 'co2e.transport.bus_ev', 15.07, 'gCO2/人公里', null, SRC.transportPkm2, 'high', '原文摘要 APCF 均值=15.07 gCO2/(人·km)；实载量来自 2023 年北京实地调研，原文只对城市轨道交通采用 2019 年运营数据。'],
    ['carGas', 'co2e.transport.car_gas', 113.02, 'gCO2/人公里', null, SRC.transportPkm2, 'high', '原文摘要 APCF 均值=113.02 gCO2/(人·km)；实载量来自 2023 年北京实地调研，原文只对城市轨道交通采用 2019 年运营数据；已考虑实际载客。'],
    ['carEv', 'co2e.transport.car_ev', 59.06, 'gCO2/人公里', null, SRC.transportPkm2, 'high', '原文摘要 APCF 均值=59.06 gCO2/(人·km)；实载量来自 2023 年北京实地调研，原文只对城市轨道交通采用 2019 年运营数据。']
  ].map(([k, id, v, u, y, s, c, n]) => [k, P(id, v, u, y, s.name, s.url, c, n)]));

  const nbs913 = (scope) => ({ publisher: '国家统计局', table: '《中国统计年鉴2025》表 9-13', accessedAt: '2026-12-14', sourceType: 'official-statistics', scope });
  P('base.household_size', 2.52, '人/家庭户', 2025, SRC.nbsHousehold.name, SRC.nbsHousehold.url, 'medium', '');
  P('base.residential_electricity_percapita', 997, 'kWh/人·年', 2023, SRC.nbsElectricity2023.name, SRC.nbsElectricity2023.url, 'high', '人均生活电力消费量；计算消费量所使用的人口数为平均人口数。', nbs913('全国居民生活用电，非家庭总用电，也非高中生专属均值'));
  P('base.residential_naturalgas_percapita', 43.4, 'm3/人·年', 2023, SRC.nbsElectricity2023.name, SRC.nbsElectricity2023.url, 'high', '人均生活天然气消费量；用于全国基线、默认课堂参考和燃气目标参考。', nbs913('全国居民生活天然气，包含炊事与可能的生活取暖用途，不是家庭实测值'));
  P('base.residential_lpg_percapita', 17.3, 'kg/人·年', 2023, SRC.nbsElectricity2023.name, SRC.nbsElectricity2023.url, 'high', '人均生活液化石油气消费量；用于全国基线。', nbs913('全国居民生活液化石油气，不是每户固定用量'));
  P('base.residential_coal_percapita', 31, 'kg/人·年', 2023, SRC.nbsElectricity2023.name, SRC.nbsElectricity2023.url, 'high', '人均生活煤炭消费量；用于全国基线。', nbs913('全国居民生活煤炭，可能包含炊事或取暖，不可与燃气或电力重复填写同一用途'));

  const classroomDietMeta = (publisher, table, scope) => ({ publisher, table, accessedAt: '2026-12-23', sourceType: 'standard-or-teaching', scope });
  const eerMeta = classroomDietMeta('国家卫生健康委员会', 'WS/T 578.1—2017 表 1，14～17 岁、轻身体活动水平（I）', '旧版简略课堂曾使用的男女轻活动 EER 参考值；仅保留作参数库历史对照，不参与当前统一教学参考实验；2017 年发布、2018 年实施，未冒充 2023 版 DRIs；标准未标调查数据年，dataYear 留空。');
  P('classroom.diet.male.energy_kcal', 2500, 'kcal/人·天', null, SRC.nhcEer2017.name, SRC.nhcEer2017.url, 'high', '14～17 岁男性、轻身体活动水平 EER；旧版课堂男性情景的历史对照值，不用于当前实验，也不是个体处方。', eerMeta);
  P('classroom.diet.female.energy_kcal', 2000, 'kcal/人·天', null, SRC.nhcEer2017.name, SRC.nhcEer2017.url, 'high', '14～17 岁女性、轻身体活动水平 EER；旧版课堂女性情景的历史对照值，不用于当前实验，也不是个体处方。', eerMeta);
  const pagodaMeta = classroomDietMeta('中国营养学会', '《中国学龄儿童平衡膳食宝塔（2022）图示解析》14～17 岁段及原图', '原建议能量为 2000—2400 kcal/天，不按性别分列；课堂取区间算术中点 2200 kcal 和对应食物结构中点，作为不区分男女的高中生每日教学参考；2200 不是统计调查均值，也不是原指南另设档位。标准未标调查数据年，dataYear 留空。');
  P('classroom.diet.reference.energy_kcal', 2200, 'kcal/人·天', null, SRC.cnsDiet2022.name, SRC.cnsDiet2022.url, 'low', '教学取 2000—2400 kcal/天区间算术中点，不是统计调查均值或原指南另设的独立能量档。', pagodaMeta);
  const balancedParams = [
    ['grain', 378.57142857142856, '谷薯、大豆和坚果：谷类 275 g＋薯类 75 g＋大豆 20 g/天＋坚果 60/7 g/天。土地与碳系数统一以项目粮食综合参数代理，坚果并非原粮，属低可信教学近似。', 'low'],
    ['vegetables', 475, '蔬菜 450—500 g 的区间中点。', 'medium'],
    ['fruit', 325, '水果 300—350 g 的区间中点。', 'medium'],
    ['meat', 47.0602766798419, '畜禽肉中点 62.5 g，按 2024 年全国居民畜肉 38.1、禽肉 12.5 kg/年的消费比例拆分；跨来源教学估算，畜肉不是猪肉专属。' + SRC.nbsFoodNational2024.url, 'low'],
    ['poultry', 15.439723320158102, '畜禽肉中点 62.5 g，按 2024 年全国居民畜肉 38.1、禽肉 12.5 kg/年的消费比例拆分；跨来源教学估算。' + SRC.nbsFoodNational2024.url, 'low'],
    ['eggs', 50, '蛋类原建议固定值 50 g/天。', 'high'],
    ['milk', 300, '奶及奶制品至少相当于鲜奶 300 g/天，课堂按鲜奶 300 g 计量。', 'medium'],
    ['fish', 62.5, '水产品 50—75 g 的区间中点。', 'medium'],
    ['oil', 27.5, '烹调油 25—30 g 的区间中点；食盐没有对应足迹参数，不计入食物量或按 0 补缺。', 'medium']
  ];
  for (const [product, amount, note, confidence] of balancedParams) P(`classroom.diet.reference.${product}`, amount, 'g/人·天', null, SRC.cnsDiet2022.name, SRC.cnsDiet2022.url, confidence, note, pagodaMeta);
  const foodEnergyMeta = (food) => classroomDietMeta('中国疾控中心营养与健康所', `食物营养成分查询平台：${food}`, '每 100 g 可食部能量原值以 kJ 展示；按 1 kcal＝4.184 kJ 换算为 kcal/kg。平台未标版次或数据年，dataYear 留空。');
  P('classroom.food_energy.rice_cooked', 1178.2982791586999, 'kcal/kg', null, SRC.cdcRiceCooked.name, SRC.cdcRiceCooked.url, 'high', '原值 493 kJ/100 g，食部 100%；熟米饭口径。', foodEnergyMeta('米饭(蒸)(均值)，条目 287'));
  P('classroom.food_energy.rice_raw', 3499.043977055449, 'kcal/kg', null, SRC.cdcRiceRaw.name, SRC.cdcRiceRaw.url, 'high', '原值 1464 kJ/100 g，食部 100%；干粳米口径。只以能量守恒折算原粮量，不声称实测生熟出品率。', foodEnergyMeta('粳米(标一)，条目 281'));
  P('classroom.food_energy.pork', 3905.3537284894837, 'kcal/kg', null, SRC.cdcPork.name, SRC.cdcPork.url, 'high', '原值 1634 kJ/100 g，食部 100%；固定为猪肉肥瘦均值，条目未注生熟，不称为熟猪肉或烹调出品率。', foodEnergyMeta('猪肉(肥瘦)(均值)，条目 779'));
  P('conversion.paper_timber', null, 'm3/kg', null, '未查到', '', 'missing', '纸种、回收纤维含量和原木当量转换系数待补。');
  P('conversion.floor_land', null, 'm2/m2', null, '未查到', '', 'missing', '住房建筑面积不能直接作为占地，需实际占地及共享人数。');
  P('conversion.road_land', null, 'm2/km', null, '未查到', '', 'missing', '道路里程不能直接作为占地，需实际占地及共享分母。');
  P('base.housing_floor_area', null, 'm2/人', null, '未查到', '', 'missing', '七普城镇与农村人均住房建筑面积未核到官方原表，住房占地暂按国家人均建设用地基线处理，不随面积缩放。');

  const spMeta = (scope) => ({ publisher: '国家统计局', table: '《2023年居民收入和消费支出情况》', accessedAt: '2026-12-15', sourceType: 'official-statistics', scope });
  P('spend.2023.total', 26796, '元/人·年', 2023, SRC.nbsConsumption2023.name, SRC.nbsConsumption2023.url, 'high', '全国居民人均消费支出；八大类合计复算为 26796 元。', spMeta('全国居民人均消费支出调查，八大类口径；不是高中生专属，支出结构也不能直接当作足迹结构。'));
  for (const [k, v, name] of [['food_tobacco', 7983, '食品烟酒'], ['clothing', 1479, '衣着'], ['housing', 6095, '居住'], ['daily', 1526, '生活用品及服务'], ['transport_communication', 3652, '交通通信'], ['education_culture', 2904, '教育文化娱乐'], ['health', 2460, '医疗保健'], ['other', 697, '其他用品及服务']]) {
    P('spend.2023.' + k, v, '元/人·年', 2023, SRC.nbsConsumption2023.name, SRC.nbsConsumption2023.url, 'high', name + '；构成比 = 该项 ÷ 26796。', spMeta('全国居民人均' + name + '消费支出；不是高中生专属，也不是生态足迹。'));
  }

  const ACCOUNTS = { meta: accounts.meta, world: accounts.world, china: accounts.china };
  for (const [id, v, y, c, n] of [
    ['acct.world.2025.biocap_percapita', accounts.world['2025'].biocap_percapita, 2025, 'high', '2026 版账户 2025 年估计值（质量标记 E）。'],
    ['acct.world.2025.efp_percapita', accounts.world['2025'].efp_percapita, 2025, 'high', '2026 版账户 2025 年估计值（质量标记 E）。'],
    ['acct.world.2023.efp_percapita', accounts.world['2023'].efp_percapita, 2023, 'high', '最后一个分地类数据完整的年份。'],
    ['acct.china.2023.efc_percapita', accounts.china['2023'].efc_percapita, 2023, 'high', '消费足迹 = 生产 + 进口 - 出口。'],
    ['acct.china.2025.efc_percapita', accounts.china['2025'].efc_percapita, 2025, 'medium', '质量标记 E（估计值）。'],
    ['acct.china.2023.biocap_percapita', accounts.china['2023'].biocap_percapita, 2023, 'high', '']
  ]) P(id, v, 'gha/人', y, SRC.nefba2026.name, SRC.nefba2026.url, c, n);

  const SERVICE = {
    scalableShare: P('service.scalable_share', 0.5, '无量纲', null, '本项目假设（GFN 未公开政府与军队的具体分摊公式）', SRC.gfnFaq.url, 'low', '社会分摊中随个人消费缩放的比例；其余按国家人均固定。单列展示，不称为官方算法。'),
    householdShare2012: P('service.household_share_2012', 1.8 / 3.4, '无量纲', 2012, SRC.guizhou2016.name, SRC.guizhou2016.url, 'low', '2012 年中国家庭部分 1.8 gha ÷ 消费足迹 3.4 gha；仅作参考，不用于 2023 年基线。'),
    classroomHouseholdShare: P('service.classroom_household_share', 0.703, '无量纲', 2023, SRC.nbsFinalConsumptionShare2023.name, SRC.nbsFinalConsumptionShare2023.url, 'medium', '已停用的旧课堂版假设：曾把居民消费支出占最终消费支出的 70.3% 当作“可随个人消费调整”的模型上限。课堂版现已取消全国差额回填，此参数不参与任何计算，只留作方法史记录。', { publisher: '国家统计局', table: '2023 年支出法 GDP 最终消费构成', accessedAt: '2026-12-15', sourceType: 'official-statistics', scope: '全国宏观最终消费支出：居民消费 493247.2 亿元 ÷ 最终消费 701360.6 亿元 = 70.3%；旧课堂估算的公开依据，现已停用，不是个人足迹的实测比例。' })
  };

  const fjPrimaryMeta = { publisher: '福建省统计局、国家统计局福建调查总队', table: '《福建统计年鉴 2011》3-1、6-10 及 2010 年福建能源平衡表（实物量）', accessedAt: '2026-12-18', sourceType: 'official-statistics', scope: '福建 2010 年省级统计原表；用户提供 xls 已归档 docs/research/statistical-yearbook-tables/' };
  P('province.fujian.2010.population', 36930000, '人', 2010, '《福建统计年鉴 2011》3-1', 'https://tjj.fujian.gov.cn/tongjinianjian/dz2011/cn/html/0301.htm', 'high', '2010 年末常住人口。', fjPrimaryMeta);
  P('province.fujian.2010.energy.rawcoal_terminal', 31631900, 't', 2010, '《福建统计年鉴 2011》6-13 福建能源平衡表（实物量）2010 四.终端消费量', 'https://tjj.fujian.gov.cn/tongjinianjian/dz2011/', 'high', '原煤终端消费量 3163.19 万吨。', fjPrimaryMeta);
  P('province.fujian.2010.energy.coke_terminal', 6845400, 't', 2010, '《福建统计年鉴 2011》6-13 福建能源平衡表（实物量）2010 四.终端消费量', 'https://tjj.fujian.gov.cn/tongjinianjian/dz2011/', 'high', '焦炭终端消费量 684.54 万吨。', fjPrimaryMeta);
  P('province.fujian.2010.energy.electricity_terminal', 123309000000, 'kWh', 2010, '《福建统计年鉴 2011》6-13 福建能源平衡表（实物量）2010 四.终端消费量', 'https://tjj.fujian.gov.cn/tongjinianjian/dz2011/', 'high', '电力终端消费量 1233.09 亿千瓦时。', fjPrimaryMeta);

  const ACCESSED_CHANGTING = '2026-12-23';
  const yearbookMeta = (publisher, table, scope) => ({ publisher, table, accessedAt: ACCESSED_CHANGTING, sourceType: 'official-statistics', scope });
  const fj2004 = (table, file) => ({ source: `《福建统计年鉴 2004》${table}`, url: `https://tjj.fujian.gov.cn/tongjinianjian/dz04/${file}`, meta: yearbookMeta('福建省统计局', `《福建统计年鉴 2004》${table}`, '2003 年统计原表') });
  const nbs2004 = (table, file) => ({ source: `《中国统计年鉴 2004》${table}`, url: `https://www.stats.gov.cn/english/Statisticaldata/yearlydata/yb2004-e/html/${file}`, meta: yearbookMeta('国家统计局', `《中国统计年鉴 2004》${table}`, '2003 年全国住户调查') });
  const nbs2005 = (table, file) => ({ source: `《中国统计年鉴 2005》${table}`, url: `https://www.stats.gov.cn/sj/ndsj/2005/html/${file}`, meta: yearbookMeta('国家统计局', `《中国统计年鉴 2005》${table}`, '2003 年全国数据') });
  const fj2010 = (table, file) => ({ source: `《福建统计年鉴 2010》${table}`, url: `https://tjj.fujian.gov.cn/tongjinianjian/dz10/cn/html/${file}`, meta: yearbookMeta('福建省统计局', `《福建统计年鉴 2010》${table}`, '龙岩市 2005 年数据') });
  const gazetteer = (page) => ({ source: `《长汀县志（1988—2003）》第 ${page} 页`, url: 'http://data.fjdsfzw.org.cn/upload/Annals/PDF/1988/61acdc2d67904bd889c70c3708ddee80.pdf', meta: { publisher: '长汀县地方志编纂委员会；中华书局', table: `第 ${page} 页`, accessedAt: ACCESSED_CHANGTING, sourceType: 'county-gazetteer', scope: '长汀县全县，2003 年' } });
  const registerAll = (prefix, year, confidence, ref, rows) => rows.forEach(([id, val, unit, note]) => P(prefix + id, val, unit, year, ref.source, ref.url, confidence, note, ref.meta));

  const COUNTY = 'county.changting.2003.', FUJIAN = 'province.fujian.2003.', NATION = 'national.2003.';
  registerAll(COUNTY, 2003, 'high', fj2004('表 17-6', 'xls/1706.xls'), [['population', 492370, '人', '年末户籍统计人口。'], ['population_town', 140071, '人', '年末户籍人口中的市镇人口 14.0071 万，与乡村分项合计 492370。'], ['population_rural', 352299, '人', '年末户籍人口中的乡村人口 35.2299 万，与市镇分项合计 492370。']]);
  registerAll(COUNTY, 2003, 'high', fj2004('表 17-2', 'xls/1702.xls'), [['gdp', 25.1272, '亿元', '地区生产总值，当年价。']]);
  registerAll(COUNTY, 2003, 'high', fj2004('表 17-20', 'xls/1720.xls'), [['production.grain', 149875, 't', '粮食产量；生产量，不是消费量。'], ['production.oilseed', 5954, 't', '油料产量。'], ['production.sugarcane', 6707, 't', '甘蔗产量。'], ['production.tea', 1036, 't', '茶叶产量。'], ['production.fruit', 38273, 't', '水果产量。'], ['production.meat', 46825, 't', '肉类产量。'], ['production.aquatic', 6741, 't', '水产品产量。']]);
  registerAll(COUNTY, 2003, 'medium', gazetteer('222'), [['electricity_total', 163873900, 'kWh', '全县总用电量 16387.39 万千瓦时；同书第 223 页县电力公司供电量为 13601.68 万千瓦时，不能混用。'], ['electricity_industry', 79230800, 'kWh', '其中工业用电 7923.08 万千瓦时。']]);
  registerAll(COUNTY, 2003, 'medium', gazetteer('200'), [['hydropower_generation', 83991300, 'kWh', '县内小水电年发电量 8399.13 万千瓦时。']]);
  registerAll(COUNTY, 2003, 'low', gazetteer('102'), [['residential_coal', 30000, 't', '生活用煤量，由县环保部门按环境统计系数推算。'], ['industrial_so2_listed', 196, 't', '表 4-1 所列重点企业二氧化硫排放合计，用于估计工业用煤下限。'], ['industrial_exhaust', 1399900000, 'm3', '工业废气排放量 139990 万标立方米，用于估计工业用煤上限。']]);
  registerAll(COUNTY, 2003, 'medium', gazetteer('353'), [['gasoline_sales', 5096, 't', '县石油公司汽油销售量，不含其他渠道。'], ['diesel_sales', 8851, 't', '县石油公司柴油销售量，不含其他渠道。'], ['kerosene_sales', 30, 't', '县石油公司煤油销售量。']]);
  registerAll(COUNTY, 2003, 'medium', gazetteer('298'), [['lpg_supply', 950, 't', '液化石油气年供气总量，用户约 2 万户。']]);
  registerAll(COUNTY, 2003, 'medium', gazetteer('145—146'), [['area.fruit', 14360, 'ha', '全县果树面积，农业统计口径，含板栗 5540 公顷。'], ['area.tea', 686.67, 'ha', '全县茶园面积。']]);
  registerAll(COUNTY, 2003, 'medium', gazetteer('138'), [['area.cultivated', 21140, 'ha', '年末耕地面积，农业统计口径；与论文转引的国土口径 28846.78 公顷不同。']]);
  registerAll(COUNTY, 2003, 'medium', gazetteer('165'), [['area.forest_land', 260200, 'ha', '林业用地 26.02 万公顷，森林资源建档统计。']]);
  registerAll(COUNTY, 2003, 'medium', gazetteer('183'), [['area.aquaculture', 1209.47, 'ha', '养鱼水面。']]);
  registerAll(COUNTY, 2003, 'medium', gazetteer('179'), [['timber_production', 43000, 'm3', '木材产量 4.3 万立方米，主要外销，不是消费量。']]);
  registerAll(COUNTY, 2003, 'medium', gazetteer('98'), [['food.town.grain', 96, 'kg/人', '城镇居民人均消费粮食，50 户调查样本。'], ['food.town.meat_poultry', 52.1, 'kg/人', '城镇居民人均消费猪、牛、禽肉合计。'], ['food.town.eggs', 8.3, 'kg/人', '城镇居民人均消费鲜蛋。'], ['food.town.fish', 10.7, 'kg/人', '城镇居民人均消费水产品。']]);
  registerAll(COUNTY, 2003, 'medium', gazetteer('99'), [['food.rural.meat_poultry', 24.5, 'kg/人', '农村居民人均现金购买肉类，不含自产自食，可能偏低；原表未细分禽类，按肉禽合计与福建肉禽比例拆分，属近似。']]);
  P(COUNTY + 'area.built', 5536.71, 'ha', 2003, '马璇等（2007）表 2，转引《长汀县国土资源局土地利用与变化分析报告》', 'https://doi.org/10.13989/j.cnki.0517-6611.2007.24.128', 'medium', '建设用地面积；县国土资源局报告原件未取得。');

  registerAll(FUJIAN, 2003, 'high', fj2004('表 5-16', 'html/0516.htm'), [['food.town.vegetables', 106.93, 'kg/人', '城镇居民人均购买鲜菜。'], ['food.town.oil', 9.49, 'kg/人', '城镇居民人均购买油脂类。'], ['food.town.fruit', 51.58, 'kg/人', '城镇居民人均购买鲜果 40.17 与鲜瓜 11.41 之和。'], ['food.town.milk', 19.52, 'kg/人', '城镇居民人均购买鲜乳品。'], ['food.town.meat', 34.60, 'kg/人', '猪肉 28.70、牛肉 2.06、羊肉 0.62、肉制品 3.22 之和，用于拆分长汀肉禽合计；与长汀“猪牛禽肉”口径相比含羊肉和肉制品，属近似。'], ['food.town.poultry', 12.03, 'kg/人', '城镇居民人均购买禽类，用于拆分长汀肉禽合计。']]);
  registerAll(FUJIAN, 2003, 'high', fj2004('表 5-24', 'html/0524.htm'), [['food.rural.milk', 1.56, 'kg/人', '农民人均消费奶和奶制品。'], ['food.rural.fruit', 15.03, 'kg/人', '农民人均消费水果及水果制品。']]);
  registerAll(FUJIAN, 2003, 'high', nbs2004('表 10-28（福建）', 'J1028ae.htm'), [['food.rural.grain', 198.27, 'kg/人', '农村居民人均粮食消费；《福建统计年鉴 2004》表 5-24 为 234.71，差异原因未核到。'], ['food.rural.vegetables', 99.92, 'kg/人', '农村居民人均蔬菜消费。'], ['food.rural.oil', 5.19, 'kg/人', '农村居民人均食用油消费。'], ['food.rural.meat', 16.51, 'kg/人', '农村居民人均猪牛羊肉消费，用于拆分长汀肉禽合计。'], ['food.rural.poultry', 5.14, 'kg/人', '农村居民人均家禽消费，用于拆分长汀肉禽合计。'], ['food.rural.eggs', 3.55, 'kg/人', '农村居民人均蛋类消费。'], ['food.rural.fish', 13.30, 'kg/人', '农村居民人均水产品消费。']]);
  registerAll('city.longyan.2005.', 2005, 'high', fj2010('表 5-13', '0513.htm'), [['energy_per_gdp', 1.487, 'tce/万元', '龙岩市万元地区生产总值能耗。']]);
  registerAll('city.longyan.2005.', 2005, 'high', fj2010('表 5-14', '0514.htm'), [['electricity_per_gdp', 1342.5, 'kWh/万元', '龙岩市万元地区生产总值电耗。']]);

  registerAll(NATION, 2003, 'high', nbs2005('表 4-1', 'D0401e.htm'), [['population', 1292270000, '人', '年末总人口。'], ['population_town', 523760000, '人', '年末城镇人口。']]);
  registerAll(NATION, 2003, 'high', nbs2005('表 7-2', 'G0702e.htm'), [['energy_total', 1709430000, 'tce', '能源消费总量 170943 万吨标准煤，该版数值，后续年鉴有修订。']]);
  registerAll(NATION, 2003, 'high', nbs2005('表 7-6', 'G0706e.htm'), [['electricity_total', 1903160000000, 'kWh', '电力消费总量 19031.6 亿千瓦时。']]);
  registerAll(NATION, 2003, 'high', nbs2004('表 10-10', 'J1010ae.htm'), [['food.town.grain', 79.52, 'kg/人', '城镇居民人均购买粮食。'], ['food.town.vegetables', 118.34, 'kg/人', '城镇居民人均购买鲜菜。'], ['food.town.oil', 9.20, 'kg/人', '城镇居民人均购买食用植物油。'], ['food.town.meat', 23.74, 'kg/人', '猪肉 20.43 与牛羊肉 3.31 之和。'], ['food.town.poultry', 9.20, 'kg/人', '城镇居民人均购买家禽。'], ['food.town.eggs', 11.19, 'kg/人', '城镇居民人均购买鲜蛋。'], ['food.town.fish', 13.35, 'kg/人', '城镇居民人均购买水产品。'], ['food.town.milk', 18.62, 'kg/人', '城镇居民人均购买鲜奶。'], ['food.town.fruit', 57.79, 'kg/人', '城镇居民人均购买鲜瓜果。']]);
  registerAll(NATION, 2003, 'high', nbs2004('表 10-28（全国）', 'J1028ae.htm'), [['food.rural.grain', 222.44, 'kg/人', '农村居民人均粮食消费，原粮。'], ['food.rural.vegetables', 107.40, 'kg/人', '农村居民人均蔬菜消费。'], ['food.rural.oil', 6.27, 'kg/人', '农村居民人均食用油消费。'], ['food.rural.meat', 15.04, 'kg/人', '农村居民人均猪牛羊肉消费。'], ['food.rural.poultry', 3.20, 'kg/人', '农村居民人均家禽消费。'], ['food.rural.eggs', 4.81, 'kg/人', '农村居民人均蛋类消费。'], ['food.rural.fish', 4.65, 'kg/人', '农村居民人均水产品消费。']]);
  registerAll(NATION, 2003, 'high', nbs2004('表 10-29', 'J1029ae.htm'), [['food.rural.milk', 1.71, 'kg/人', '农村居民人均奶和奶制品消费。'], ['food.rural.fruit', 17.54, 'kg/人', '农村居民人均水果及制品消费。']]);

  const get = (id) => registry[id] || null;
  const value = (id) => { const e = registry[id]; return e ? e.value : null; };
  const list = () => allList.slice();
  const listByConfidence = (c) => (byConf[c] ? byConf[c].slice() : []);
  const eqf = (setId, land) => { const s = EQF_SETS[setId]; return s && s.entries[land] ? s.entries[land].value : null; };
  const yf = (setId, land) => { const s = YF_SETS[setId]; return s && s.entries[land] ? s.entries[land].value : null; };
  const yieldOf = (setId, productId) => {
    const s = YIELD_SETS[setId];
    const e = s && s.yields[productId];
    if (!e) return null;
    return { value: e.value, entry: e, fallback: false };
  };
  const product = (id) => PRODUCT_MAP[id] || null;
  const fuel = (id) => FUEL_MAP[id] || null;
  const snapshot = (ids) => {
    const out = [];
    for (let i = 0; i < ids.length; i++) { const e = registry[ids[i]]; if (e) out.push({ ...e }); }
    return out;
  };
  const validate = () => {
    const problems = [];
    for (const e of allList) {
      if (e.value === null && e.confidence !== 'missing') problems.push(e.id + '：值为空但未标 missing');
      if (e.confidence !== 'missing' && !e.source) problems.push(e.id + '：缺来源');
      if (e.sourceType === 'official-statistics' && (!e.publisher || !e.table || !e.url || !e.accessedAt || !e.scope)) problems.push(e.id + '：官方统计来源元数据不完整');
    }
    return problems;
  };

  return {
    VERSION, SRC, LANDS, EQF_SETS, YF_SETS, YIELD_SETS, PRODUCTS, CARBON, ELECTRICITY, PROVINCES, REGIONS, FUELS, CO2E, ACCOUNTS, SERVICE,
    get, value, list, listByConfidence, eqf, yf, yieldOf, product, fuel, snapshot, validate
  };
}));
