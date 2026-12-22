'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const Cases = require('../src/cases.js');

const ROOT = path.join(__dirname, '..');
const PUBLIC_JSON = path.join(ROOT, 'data', 'historical', 'changting_reconstruction.json');
const REPORT = path.join(ROOT, '..', 'docs', '长汀_同口径复算与论文差异校验.md');
const CROP_ITEMS = { grain: '粮食产量', sugar: '甘蔗产量', tea: '茶叶产量', fruit: '水果产量' };
const FAO_ITEMS = { grain: 'Cereals, primary', sugar: 'Sugar cane', tea: 'Tea leaves', fruit: 'Fruit Primary' };
const POPULATION_PRIORITY = ['年末户籍统计人口数', '年末总人口数'];
const MISSING = ['crop.oil', 'crop.grain.tubers-pulses', 'crop.vegetables-and-other-products', 'grazing.eggs', 'grazing.milk', 'grazing.poultry', 'forest', 'built', 'carbon', 'food-consumption-and-trade', 'same-classification-land-original'];
const COVERAGE_NOTES = [
  '长汀“粮食产量”按中国统计口径含谷物、薯类、豆类；FAOSTAT Cereals, primary 只覆盖谷物，薯类、豆类覆盖差异未消除（crop.grain.tubers-pulses）。',
  '长汀 2003 官方农产品产量表只有肉类，无蛋类、奶类、禽类产量；grazing.eggs、grazing.milk、grazing.poultry 已列入 missing，不用其他年份或全国均值补。',
  '油料原重没有匹配的 FAOSTAT 世界单产：Oilcrops, Oil Equivalent 是油当量（flag E），不能除以油料原重；oil gha=null 并入 missing。',
  'FAO 单产逐项透出 item、unit、flag；A=官方统计、E=估计，flag 原样列示，不当作可信度。'
];
const round6 = value => Math.round((value + Number.EPSILON) * 1e6) / 1e6;
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function parseTsv(file) {
  const [header, ...rows] = fs.readFileSync(file, 'utf8').trimEnd().split(/\r?\n/).map(line => line.split('\t'));
  return rows.map(row => Object.fromEntries(header.map((key, index) => [key, row[index] ?? ''])));
}

function verifyArchive(archive) {
  const manifestFile = path.join(archive, 'MANIFEST.tsv'), seriesFile = path.join(archive, 'changting-series.tsv');
  const manifest = parseTsv(manifestFile); let totalBytes = 0;
  for (const row of manifest) {
    const bytes = fs.readFileSync(path.join(archive, row['原件相对路径']));
    if (sha256(bytes) !== row['SHA-256'] || String(bytes.length) !== row['字节数']) throw new Error(`原件哈希或字节数不符：${row['原件相对路径']}`);
    totalBytes += bytes.length;
  }
  return {
    manifest, rows: parseTsv(seriesFile),
    summary: { verifiedFiles: manifest.length, totalBytes, seriesRows: parseTsv(seriesFile).length, manifestSha256: sha256(fs.readFileSync(manifestFile)), seriesSha256: sha256(fs.readFileSync(seriesFile)) }
  };
}

function faoYields() {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'historical', 'faostat_qcl.json'), 'utf8'));
  const fields = Object.fromEntries(data.fields.map((field, index) => [field, index])), values = {};
  for (const [id, name] of Object.entries(FAO_ITEMS)) {
    const row = data.records.find(record => record[fields.area] === 'World' && record[fields.item] === name && record[fields.element] === 'Yield' && record[fields.year] === 1993);
    if (!row) throw new Error(`FAOSTAT 缺 1993 年世界单产：${name}`);
    const info = { item: row[fields.item], unit: row[fields.unit], value: row[fields.value], flag: row[fields.flag], year: row[fields.year], element: row[fields.element], area: row[fields.area] };
    const expected = Cases.CHANGTING_PRIMARY_2003.faoYield1993[id];
    if (!expected || expected.value !== info.value || expected.item !== info.item || expected.unit !== info.unit || expected.flag !== info.flag) throw new Error(`FAOSTAT 单产或元数据与复算参数不一致：${id}`);
    values[id] = info;
  }
  const yieldRows = data.records.filter(record => record[fields.area] === 'World' && record[fields.element] === 'Yield' && record[fields.year] === 1993);
  const oilRows = yieldRows.filter(record => /oil|seed/i.test(record[fields.item]));
  const aggregate = oilRows.filter(record => /^Oilcrops/.test(record[fields.item])).map(record => ({ item: record[fields.item], unit: record[fields.unit], value: record[fields.value], flag: record[fields.flag], usable: false }));
  const individual = oilRows.filter(record => !/^Oilcrops/.test(record[fields.item])).map(record => record[fields.item]);
  const oilCheck = {
    status: 'missing', matched: false, checked: { dataset: 'faostat_qcl', area: 'World', element: 'Yield', year: 1993 },
    aggregate_candidates: aggregate, individual_items: individual,
    reason: 'FAOSTAT QCL 无与长汀“油料产量”原重匹配的汇总单产：Oilcrops, Oil Equivalent 是油当量、Oilcrops, Cake Equivalent 是饼粕当量；另有 ' + individual.length + ' 个油籽单品单产，但长汀无分品种产量，不能加权。'
  };
  return { values, oilCheck };
}

function fullHistory(rows, archiveSummary) {
  const fields = ['period', 'year', 'indicator', 'value', 'unit', 'table', 'locator', 'sourcePath', 'officialUrl', 'publicationDate', 'sha256'];
  const records = rows.map(row => {
    const period = row['数据年/原表期段'], numericYear = /^\d{4}$/.test(period) ? Number(period) : null;
    return [period, numericYear, row['指标'], Number(row['数值']), row['原单位'], row['表名'], row['定位'], row['相对路径'], row['官方URL'], row['年鉴上网日'], row['原件SHA-256']];
  });
  return {
    schemaVersion: 'ef-historical-dataset/v1', datasetId: 'changting-official-history-local',
    meta: { visibility: 'local-only', selection: '全部现有转录行，不合并版次、不补断年', ...archiveSummary, fieldsNote: 'period 保留原表期段；year 仅在单一数据年时为数字' },
    fields, records
  };
}

function select(rows, year, indicator) {
  const matches = rows.filter(row => row['数据年/原表期段'] === String(year) && row['指标'] === indicator);
  if (matches.length !== 1) throw new Error(`${year} ${indicator} 记录数为 ${matches.length}，无法唯一复算`);
  return matches[0];
}

function source(row) {
  return { table: row['表名'], locator: row['定位'], url: row['官方URL'], sha256: row['原件SHA-256'] };
}

function reconstruct(rows, archiveSummary) {
  const fao = faoYields(), yields = fao.values, calculatedYears = [];
  for (let year = 1999; year <= 2009; year++) {
    const populationRow = POPULATION_PRIORITY.map(indicator => rows.find(row => row['数据年/原表期段'] === String(year) && row['指标'] === indicator)).find(Boolean);
    if (!populationRow) throw new Error(`${year} 缺户籍/年末总人口`);
    const population = Number(populationRow['数值']) * (populationRow['原单位'] === '万人' ? 10000 : 1);
    let crop = 0; const cropItems = {};
    for (const [item, indicator] of Object.entries(CROP_ITEMS)) {
      const production = select(rows, year, indicator), info = yields[item];
      const hectares = Number(production['数值']) * 1000 / info.value, value = hectares / population * 2.11;
      cropItems[item] = { production_t: Number(production['数值']), world_yield_kg_ha: info.value, hectares: round6(hectares), gha_per_capita: round6(value), status: 'available', fao_item: info.item, fao_unit: info.unit, fao_flag: info.flag, fao: info };
      crop += value;
    }
    const oilProduction = select(rows, year, '油料产量');
    const oilCandidate = fao.oilCheck.aggregate_candidates.find(row => row.item === 'Oilcrops, Oil Equivalent') || null;
    cropItems.oil = { production_t: Number(oilProduction['数值']), world_yield_kg_ha: null, hectares: null, gha_per_capita: null, status: 'missing', fao_item: null, fao_unit: null, fao_flag: null, missing_reason: 'FAOSTAT QCL 无与长汀“油料产量”原重匹配的汇总单产；Oilcrops, Oil Equivalent 是油当量，不能除以原重。', fao_candidate: oilCandidate };
    const meat = select(rows, year, '肉类产量'), fish = select(rows, year, '水产品产量');
    const grazing = Number(meat['数值']) * 1000 / 107 / population * 0.47;
    const fishing = Number(fish['数值']) * 1000 / 29 / population * 0.35;
    const knownSubtotal = crop + grazing + fishing;
    const byLand = { crop: round6(crop), grazing: round6(grazing), fishing: round6(fishing), forest: null, built: null, carbon: null };
    const paperIndex = Cases.CHANGTING.years.indexOf(year); let paper = null;
    if (paperIndex >= 0) {
      const published = { crop: Cases.CHANGTING.ef.crop[paperIndex], grazing: Cases.CHANGTING.ef.grazing[paperIndex], fishing: Cases.CHANGTING.ef.fishing[paperIndex] };
      const paperKnown = published.crop + published.grazing + published.fishing;
      paper = {
        byLand: published, knownSubtotal: round6(paperKnown), publishedTotal: Cases.CHANGTING.ef.total[paperIndex],
        deltaByLand: { crop: round6(crop - published.crop), grazing: round6(grazing - published.grazing), fishing: round6(fishing - published.fishing) },
        knownDelta: round6(knownSubtotal - paperKnown), comparison_status: 'non-comparable'
      };
    }
    const productionProxy = { status: 'partial-production-proxy', by_land: byLand, known_subtotal: round6(knownSubtotal), crop_items: cropItems, missing: MISSING.slice() };
    const paperConsumption = paper ? { by_land: paper.byLand, known_subtotal: paper.knownSubtotal, source: '马璇等（2007）第 7541 页表 3；论文消费口径，与生产代理独立，不可按同口径比较。' } : null;
    calculatedYears.push({
      year, population, populationType: populationRow['指标'], byLand, cropItems, knownSubtotal: round6(knownSubtotal), ef_per_capita: null,
      missing: MISSING.slice(), production_proxy: productionProxy, paper_consumption: paperConsumption, paper,
      comparison_status: 'non-comparable',
      sources: { population: source(populationRow), production: source(meat), oil_production: source(oilProduction) }
    });
  }
  return {
    schemaVersion: 'ef-paper-reconstruction/v1', datasetId: 'changting-production-proxy-1993-yields',
    status: 'partial-production-proxy',
    method: {
      boundary: '官方农产品产量代理，不等于消费；不输出完整总 EF 或生态赤字；与论文消费口径分列，不作误差解释',
      crop: 'Σ(有匹配原重单产的官方产量kg / FAOSTAT 1993世界单产kg/ha) / 当年人口 × 耕地EQF 2.11（grain、sugar、tea、fruit）',
      oil: '油料原重无匹配 FAOSTAT 世界单产（Oilcrops, Oil Equivalent 为油当量，flag E），oil gha=null 并进入 missing，不编造',
      grazing: '肉类kg / 107 kg/hm² / 当年人口 × 草地EQF 0.47；蛋类、奶类、禽类无官方产量，grazing.eggs/milk/poultry 列入 missing',
      fishing: '水产品kg / 29 kg/hm² / 当年人口 × 水域EQF 0.35',
      population: '优先年末户籍人口；早期仅有时使用年末总人口；不混用常住人口',
      faoWorldYield1993_kg_ha: Object.fromEntries(Object.entries(yields).map(([id, info]) => [id, info.value])),
      fao_yields_1993: yields,
      fao_yield_check: fao.oilCheck,
      coverage_notes: COVERAGE_NOTES.slice()
    },
    archive: archiveSummary,
    coverage: { historyFirstYear: 1999, historyLastYear: 2025, calculatedYears: calculatedYears.map(row => row.year), comparedYears: calculatedYears.filter(row => row.paper).map(row => row.year), missing: MISSING.slice(), notes: COVERAGE_NOTES.slice(), coveredCropItems: ['grain', 'sugar', 'tea', 'fruit'], availableGrazingItems: ['meat'] },
    years: calculatedYears,
    fao_yield_check: fao.oilCheck
  };
}

function renderReport(data) {
  const out = ['# 长汀现有官方数据同口径复算与论文差异校验', '',
    '> 本报告由 `node tools/reconstruct_changting.js --archive <本地归档目录>` 生成。仅使用现有官方活动量和明确的历史参数，不用论文值补未知分项。', '',
    '## 流水线执行结果', '',
    '| 阶段 | 结果 |', '|---|---|',
    `| 归档 | 长汀官方原件 ${data.archive.verifiedFiles} 份，${data.archive.totalBytes.toLocaleString('en-US')} 字节 |`,
    `| 哈希 | ${data.archive.verifiedFiles}/${data.archive.verifiedFiles} 份 SHA-256 与字节数匹配 |`,
    `| 全历史提取 | ${data.archive.seriesRows} 行，主年度 ${data.coverage.historyFirstYear}—${data.coverage.historyLastYear}，另保留回溯期段 |`,
    `| 同口径复算 | ${data.coverage.calculatedYears[0]}—${data.coverage.calculatedYears.at(-1)} 共 ${data.coverage.calculatedYears.length} 年，输出生产代理的耕地、牧草地、水域已知分项 |`,
    `| 论文消费对照 | ${data.coverage.comparedYears[0]}—${data.coverage.comparedYears.at(-1)} 共 ${data.coverage.comparedYears.length} 年，与马璇等表 3 的消费口径并列展示，不作误差解释 |`, '',
    '## 方法与边界', '',
    `- 耕地：${data.method.crop}。`,
    `- 油料：${data.method.oil}。`,
    `- 牧草地：${data.method.grazing}。`,
    `- 水域：${data.method.fishing}。`,
    `- 人口：${data.method.population}。`,
    '- 官方产量不自动等于消费；生产代理与论文消费是两套独立口径，只能并列，不能把差当误差。', '',
    '## FAO 1993 世界单产映射与 flag', '',
    '| 长汀作物项 | FAOSTAT item | 单位 | 1993 世界单产 kg/ha | flag | 处理 |',
    '|---|---|---|---:|---|---|'];
  for (const [id, info] of Object.entries(data.method.fao_yields_1993)) out.push(`| ${id} | ${info.item} | ${info.unit} | ${info.value} | ${info.flag} | 计入 |`);
  const oilCandidate = (data.fao_yield_check.aggregate_candidates || []).find(row => row.item === 'Oilcrops, Oil Equivalent');
  out.push(`| oil | ${oilCandidate ? oilCandidate.item : '—'} | ${oilCandidate ? oilCandidate.unit : '—'} | ${oilCandidate ? oilCandidate.value : '—'} | ${oilCandidate ? oilCandidate.flag : '—'} | 油当量，不是原重单产，不采用；oil gha=null 并进入 missing |`);
  out.push('', '覆盖差异：');
  for (const note of data.coverage.notes || []) out.push('- ' + note);
  out.push('', '## 2000—2005 年生产代理与论文消费分列', '',
    '单位：gha/人；左列 production_proxy 与右列 paper_consumption 是两套独立口径，不能互相替代或把差当误差。', '',
    '| 年份 | 生产代理耕地 | 论文消费耕地 | 生产代理牧草 | 论文消费牧草 | 生产代理水域 | 论文消费水域 | 生产代理已知小计 | 论文消费已知小计 |',
    '|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const row of data.years.filter(item => item.paper)) out.push(`| ${row.year} | ${row.byLand.crop.toFixed(4)} | ${row.paper.byLand.crop.toFixed(3)} | ${row.byLand.grazing.toFixed(4)} | ${row.paper.byLand.grazing.toFixed(3)} | ${row.byLand.fishing.toFixed(4)} | ${row.paper.byLand.fishing.toFixed(3)} | ${row.knownSubtotal.toFixed(4)} | ${row.paper.knownSubtotal.toFixed(3)} |`);
  out.push('', '## 比较边界', '',
    '- 分项是 production_proxy（官方生产代理＋历史参数）与 paper_consumption（论文表 3）的并列，不是误差，也不能据此判论文或官方统计错误。',
    '- 2005 年论文六类分项和 1.502 与刊载总 EF 1.467 的矛盾属于另一项表内问题；本报告的三类论文消费小计只使用对应刊载分项。',
    '- 未取得完整消费、能源及同分类土地原表前，不把三类小计扩展成完整总足迹，也不以接近论文为目标调参。', '',
    '三篇论文的表内算术和其他独立问题另见[全量重算校验](论文算例_全量重算校验.md)。', '');
  return out.join('\n');
}

function run(archive) {
  const { rows, summary } = verifyArchive(archive), history = fullHistory(rows, summary), result = reconstruct(rows, summary);
  return { history, result, historyText: JSON.stringify(history, null, 2) + '\n', resultText: JSON.stringify(result, null, 2) + '\n', reportText: renderReport(result) };
}

if (require.main === module) {
  const args = process.argv.slice(2), archiveFlag = args.indexOf('--archive');
  const archive = archiveFlag >= 0 ? args[archiveFlag + 1] : process.env.EF_CHANGTING_ARCHIVE;
  if (!archive) throw new Error('请用 --archive 指定本地长汀归档目录');
  const output = run(archive), historyFile = path.join(archive, 'changting-history.json'), check = args.includes('--check');
  for (const [file, content] of [[historyFile, output.historyText], [PUBLIC_JSON, output.resultText], [REPORT, output.reportText]]) {
    if (check) {
      if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content) throw new Error(`输出已过期或缺失：${file}`);
    } else fs.writeFileSync(file, content);
  }
  console.log(`${check ? 'verified' : 'written'}: ${output.result.archive.verifiedFiles} archives, ${output.result.archive.seriesRows} history rows, ${output.result.coverage.calculatedYears.length} calculated years, ${output.result.coverage.comparedYears.length} paper comparisons`);
}
module.exports = { parseTsv, verifyArchive, fullHistory, reconstruct, renderReport, run };
