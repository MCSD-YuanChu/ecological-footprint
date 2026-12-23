'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SCHEMA_VERSION = 'ef-local-accounts/v1';
const DATA_PATH = path.join(__dirname, '..', 'data', 'local', 'accounts.json');
const OUTPUT = path.join(__dirname, '..', 'src', 'local_accounts.js');
const AREA_KEYS = ['crop', 'orchard', 'forest', 'grazing', 'fishing', 'built'];
const PROVENANCE = new Set(['true-zero', 'unknown', 'included-in-crop', 'official', 'paper', 'derived', 'estimated']);
const EXPECTED_IDS = ['sanming-2020', 'sanming-2023', 'fujian-2010', 'changting-2003'];
const SHA256 = /^[a-f0-9]{64}$/;
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const isIsoDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

function validateSources(sources) {
  const errors = [], ids = new Set();
  if (!Array.isArray(sources) || sources.length === 0) return ['sources 必须是非空数组'];
  for (const [index, source] of sources.entries()) {
    const at = 'sources[' + index + ']';
    if (!isText(source.id)) errors.push(at + '.id 缺失');
    else if (ids.has(source.id)) errors.push(at + '.id 重复：' + source.id);
    else ids.add(source.id);
    for (const field of ['title', 'publisher', 'url', 'sourceType']) if (!isText(source[field])) errors.push(at + '.' + field + ' 缺失');
    if (!Array.isArray(source.dataYears) || !source.dataYears.every(Number.isInteger)) errors.push(at + '.dataYears 必须是整数数组');
    if (source.sha256 !== null && source.sha256 !== undefined && !SHA256.test(source.sha256)) errors.push(at + '.sha256 格式无效');
    if (source.sha256 && !isText(source.archivePath)) errors.push(at + ' 有 sha256 必须有 archivePath');
    if (source.archivePath && (path.isAbsolute(source.archivePath) || source.archivePath.split(/[\\/]/).includes('..'))) errors.push(at + '.archivePath 必须是仓库相对路径');
    if (source.publishedAt !== null && source.publishedAt !== undefined && !isIsoDate(source.publishedAt)) errors.push(at + '.publishedAt 日期无效');
  }
  return errors;
}

function validateAreaEstimates(record, sourceIds, at) {
  const errors = [], estimates = record.areaEstimates || {}, provenance = record.areaProvenance || {}, recordSources = new Set(record.sources || []);
  for (const key of AREA_KEYS) if (provenance[key] === 'estimated' && !estimates[key]) errors.push(at + '.areaEstimates.' + key + ' 缺失');
  for (const [key, estimate] of Object.entries(estimates)) {
    const where = at + '.areaEstimates.' + key;
    if (provenance[key] !== 'estimated') errors.push(where + ' 对应的 provenance 必须是 estimated');
    if (!isNumber(estimate.value) || estimate.value !== record.areas?.[key]) errors.push(where + '.value 必须与 areas 一致');
    if (!isText(estimate.method) || !Number.isInteger(estimate.dataYear)) errors.push(where + ' 缺少 method 或 dataYear');
    if (!['high', 'medium', 'low'].includes(estimate.confidence)) errors.push(where + '.confidence 无效');
    if (!Array.isArray(estimate.inputs) || !estimate.inputs.length) errors.push(where + '.inputs 缺失');
    for (const input of [...(estimate.inputs || []), ...(estimate.crossCheck ? [estimate.crossCheck] : [])]) {
      if (!isNumber(input.value) || !sourceIds.has(input.sourceId)) errors.push(where + ' 的输入缺少数值或来源');
      else if (!recordSources.has(input.sourceId)) errors.push(where + ' 的输入来源未列入本记录 sources：' + input.sourceId);
    }
  }
  return errors;
}

function validateAccounts(data) {
  const errors = [];
  if (!data || typeof data !== 'object') return ['accounts 必须是对象'];
  if (data.schemaVersion !== SCHEMA_VERSION) errors.push('schemaVersion 必须是 ' + SCHEMA_VERSION);
  if (!Array.isArray(data.records) || data.records.length !== 4) errors.push('records 必须恰好 4 条');
  errors.push(...validateSources(data.sources || []));
  const sourceIds = new Set((data.sources || []).map((source) => source.id));
  const recordIds = new Set();
  for (const [index, record] of (data.records || []).entries()) {
    const at = 'records[' + index + ']';
    if (!EXPECTED_IDS.includes(record.id)) errors.push(at + '.id 非预期：' + record.id);
    if (recordIds.has(record.id)) errors.push(at + '.id 重复');
    recordIds.add(record.id);
    for (const field of ['city', 'name']) if (!isText(record[field])) errors.push(at + '.' + field + ' 缺失');
    if (!Number.isInteger(record.year) || record.year < 1900) errors.push(at + '.year 无效');
    const p = record.population || {};
    if (!isNumber(p.value) || p.value <= 0) errors.push(at + '.population.value 必须为正数');
    for (const field of ['source', 'url', 'note']) if (!isText(p[field])) errors.push(at + '.population.' + field + ' 缺失');
    if (!Number.isInteger(p.dataYear)) errors.push(at + '.population.dataYear 缺失');
    if (!['high', 'medium', 'low'].includes(p.confidence)) errors.push(at + '.population.confidence 无效');
    if (p.url && !/^https?:\/\//.test(p.url)) errors.push(at + '.population.url 必须 http(s)');
    if (p.timePoint && (!isNumber(p.timePoint.value) || !isText(p.timePoint.asOf))) errors.push(at + '.population.timePoint 无效');
    const provenance = record.areaProvenance || {};
    for (const key of AREA_KEYS) {
      const value = record.areas && record.areas[key];
      const status = provenance[key];
      if (value !== null && (!isNumber(value) || value < 0)) errors.push(at + '.areas.' + key + ' 必须为正数或 null');
      if (!PROVENANCE.has(status)) errors.push(at + '.areaProvenance.' + key + ' 无效');
      if (value === null && status !== 'unknown') errors.push(at + '.areas.' + key + ' 为 null 时 provenance 必须是 unknown');
      if (isNumber(value) && value > 0 && (status === 'unknown' || status === 'true-zero')) errors.push(at + '.areas.' + key + ' 有值不能用 ' + status);
      if (value === 0 && status !== 'true-zero') errors.push(at + '.areas.' + key + ' 只有 true-zero 才可为 0');
    }
    for (const key of Object.keys(provenance)) if (!PROVENANCE.has(provenance[key])) errors.push(at + '.areaProvenance.' + key + ' 无效');
    errors.push(...validateAreaEstimates(record, sourceIds, at));
    if (!Array.isArray(record.unmodelledAreas)) errors.push(at + '.unmodelledAreas 必须是数组');
    for (const [j, item] of (record.unmodelledAreas || []).entries()) {
      if (item.value !== null && (!isNumber(item.value) || item.value < 0)) errors.push(at + '.unmodelledAreas[' + j + '].value 无效');
      if (item.value === null && item.provenance !== 'unknown') errors.push(at + '.unmodelledAreas[' + j + '] null 必须标 unknown');
      if (!PROVENANCE.has(item.provenance)) errors.push(at + '.unmodelledAreas[' + j + '].provenance 无效');
    }
    const production = record.production || {};
    if (!Array.isArray(production.bio) || !Array.isArray(production.energy)) errors.push(at + '.production bio/energy 必须是数组');
    if (!(production.builtUp_ha === null || isNumber(production.builtUp_ha))) errors.push(at + '.production.builtUp_ha 无效');
    if (!Array.isArray(production.missing) || !isText(production.scope)) errors.push(at + '.production missing/scope 缺失');
    const hh = record.householdConsumption || {};
    if (!Array.isArray(hh.bio) || !Array.isArray(hh.energy) || !Array.isArray(hh.missing) || !isText(hh.scope)) errors.push(at + '.householdConsumption 结构无效');
    if (Number.isInteger(hh.itemCount) && hh.bio.length + hh.missing.filter((x) => String(x).includes('householdConsumption.bio.')).length !== hh.itemCount) errors.push(at + '.householdConsumption 项数不守恒');
    const ie = record.industrialEnergy || {};
    if (!Array.isArray(ie.input) || !Array.isArray(ie.missing) || !isText(ie.scope)) errors.push(at + '.industrialEnergy 结构无效');
    if (!record.trade || record.trade.status !== 'missing' || !Array.isArray(record.trade.missing) || !record.trade.missing.length) errors.push(at + '.trade 必须 status=missing 并登记 missing');
    for (const field of ['eqfSet', 'yfSet', 'yieldSet', 'oceanMode']) if (!record.opts || !isText(record.opts[field])) errors.push(at + '.opts.' + field + ' 缺失');
    if (!Array.isArray(record.sources) || !record.sources.length) errors.push(at + '.sources 缺失');
    for (const id of record.sources || []) if (!sourceIds.has(id)) errors.push(at + '.sources 引用了不存在的来源 ' + id);
  }
  for (const id of EXPECTED_IDS) if (!recordIds.has(id)) errors.push('缺少记录 ' + id);
  return errors;
}

function verifyArchives(data, root = path.resolve(__dirname, '..', '..'), options = {}) {
  const requireAll = options.requireAll !== false;
  const errors = [];
  for (const source of data.sources || []) {
    if (!source.archivePath || !source.sha256) continue;
    const file = path.resolve(root, source.archivePath);
    if (!fs.existsSync(file)) { if (requireAll) errors.push('归档不存在：' + source.archivePath); continue; }
    const actual = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    if (actual !== source.sha256) errors.push('归档 SHA-256 不匹配：' + source.archivePath);
  }
  return errors;
}

function archivePresence(data, root = path.resolve(__dirname, '..', '..')) {
  let present = 0, total = 0;
  for (const source of data.sources || []) {
    if (!source.archivePath || !source.sha256) continue;
    total += 1;
    if (fs.existsSync(path.resolve(root, source.archivePath))) present += 1;
  }
  return { present, total };
}

function buildPayload(data) {
  const sources = data.sources.map(({ archivePath, ...source }) => source);
  return {
    schemaVersion: data.schemaVersion,
    dataCutoffAt: data.dataCutoffAt,
    description: data.description,
    missingPolicy: data.missingPolicy,
    provenanceLegend: data.provenanceLegend,
    records: data.records,
    sources
  };
}

function render(data) {
  const body = JSON.stringify(buildPayload(data), null, 2).split('\n').map((line) => '  ' + line).join('\n');
  return [
    '/* 自动生成：calculator/tools/build_local_accounts.js；请勿手改。数据来源见 calculator/data/local/。 */',
    '(function (root, factory) {',
    "  if (typeof module === 'object' && module.exports) module.exports = factory();",
    '  else { root.EF = root.EF || {}; root.EF.localAccounts = factory(); }',
    "}(typeof self !== 'undefined' ? self : this, function () {",
    "  'use strict';",
    '  var DATA = ' + body + ';',
    "  var ALIAS = { sanming: 'sanming', '三明': 'sanming', '三明市': 'sanming', fujian: 'fujian', '福建': 'fujian', '福建省': 'fujian', changting: 'changting', '长汀': 'changting', '长汀县': 'changting' };",
    "  function normalize(value) { return String(value == null ? '' : value).trim().toLowerCase().replace(/\\s+/g, ''); }",
    '  function get(city, year) {',
    "    if (year === undefined || year === null || year === '') {",
    '      var idMatch = /^(.+)-(\\d{4})$/.exec(normalize(city));',
    '      if (!idMatch) return null;',
    '      city = idMatch[1]; year = Number(idMatch[2]);',
    '    }',
    '    var key = normalize(city); key = ALIAS[key] || key;',
    "    var wanted = typeof year === 'string' ? Number(year) : year;",
    '    if (!Number.isInteger(wanted)) return null;',
    '    for (var i = 0; i < DATA.records.length; i++) {',
    '      if (DATA.records[i].city === key && DATA.records[i].year === wanted) return DATA.records[i];',
    '    }',
    '    return null;',
    '  }',
    '  return Object.freeze({ SCHEMA_VERSION: DATA.schemaVersion, schemaVersion: DATA.schemaVersion, dataCutoffAt: DATA.dataCutoffAt, provenanceLegend: DATA.provenanceLegend, records: DATA.records, sources: DATA.sources, get: get });',
    '}));',
    ''
  ].join('\n');
}

function loadInputs() {
  return JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
}

if (require.main === module) {
  const data = loadInputs();
  const requireAll = process.argv.includes('--verify-archives');
  const errors = validateAccounts(data).concat(verifyArchives(data, undefined, { requireAll }));
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else if (process.argv.includes('--check')) {
    const actual = fs.existsSync(OUTPUT) ? fs.readFileSync(OUTPUT, 'utf8') : '';
    if (actual !== render(data)) { console.error('local_accounts.js 与生成结果不一致，请运行 node tools/build_local_accounts.js'); process.exitCode = 1; }
    else {
      console.log('local_accounts.js up to date');
      const presence = archivePresence(data);
      console.log(requireAll ? `all ${presence.total} archived sources verified` : `${presence.present}/${presence.total} archived sources present and hash-checked; use --verify-archives to require all`);
    }
  } else {
    const output = render(data);
    fs.writeFileSync(OUTPUT, output);
    console.log('written ' + OUTPUT + ' (' + output.length + ' chars)');
    const presence = archivePresence(data);
    console.log(requireAll ? `all ${presence.total} archived sources verified` : `${presence.present}/${presence.total} archived sources present and hash-checked; use --verify-archives to require all`);
  }
}

module.exports = { SCHEMA_VERSION, DATA_PATH, OUTPUT, AREA_KEYS, PROVENANCE, validateSources, validateAccounts, verifyArchives, archivePresence, buildPayload, render, loadInputs };
