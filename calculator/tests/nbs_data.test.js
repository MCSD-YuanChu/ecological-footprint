'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const registry = require('../data/historical/nbs_public_china.json');

const { sources, tables, indicators } = registry;
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const years = indicator => [...new Set(tables.filter(t => t.indicator === indicator).flatMap(t => t.dataYears))].sort();
const table = source => tables.find(t => t.source === source);

test('NBS 目录版次不冒充数据年，覆盖注册表不复制本地原表', () => {
  assert.equal(registry.schemaVersion, 'ef-historical-coverage/v1');
  assert.equal(registry.kind, 'coverage-only');
  assert.equal(registry.coverage, 'partial');
  assert.doesNotMatch(JSON.stringify(registry), /"(?:rows|value|records|file)":|docs\/research|\/opt\/|easyquery/i);
  for (const y of range(1999, 2025)) assert.ok(sources[`index-${y}`]);
  for (const s of Object.values(sources)) {
    assert.deepEqual(Object.keys(s).sort(), ['sha256', 'title', 'url']);
    assert.match(s.url, /^https:\/\/www\.stats\.gov\.cn\//);
    assert.match(s.sha256, /^[a-f0-9]{64}$/);
    assert.ok(s.title);
  }
  const unique = new Set();
  for (const t of tables) {
    const fields = ['source', 'indicator', 'editionYear', 'locator', 'dataYears', 'localObservations', 'missingYears'];
    assert.ok(Object.keys(t).every(k => fields.includes(k)));
    assert.ok(sources[t.source] && indicators[t.indicator] && t.locator);
    const id = `${t.indicator}/${t.source}`;
    assert.ok(!unique.has(id), id);
    unique.add(id);
    assert.ok(t.dataYears.length > 0);
    assert.deepEqual(t.dataYears, [...new Set(t.dataYears)].sort());
    assert.equal(t.editionYear === null, t.indicator === 'census');
    for (const y of t.dataYears) assert.ok(Number.isInteger(y) && (t.editionYear === null || y < t.editionYear));
    if ('localObservations' in t) assert.equal(t.localObservations + t.missingYears.length, t.dataYears.length);
  }
});

test('年末人口与普查登记人口分开，跨版选年不插值', () => {
  assert.deepEqual(years('census'), [2000, 2010, 2020]);
  assert.deepEqual(years('pop'), [1949, 1950, 1951, 1952, 1955, 1957, 1960, 1962, 1965, ...range(1970, 2024)]);
  assert.equal(table('pop-2025').localObservations, 61);
  assert.ok(!table('pop-2025').dataYears.includes(1952));
  assert.ok(table('pop-1999').dataYears.includes(1952));
  assert.match(registry.notes['pop-2025'], /户籍.*普查.*抽样/);
  assert.notEqual(indicators.census.unit, indicators.pop.unit);
});

test('现价与不变价、核算与住户调查、全社会总量与能源平衡表不混用', () => {
  assert.deepEqual(years('gdp'), range(1978, 2024));
  assert.equal(table('realgdp-2015').dataYears.at(-1), 2013);
  assert.equal(table('realgdp-2025').localObservations, undefined);
  assert.match(indicators.realgdp.basis, /基期/);
  assert.match(registry.notes['intro03-2025'], /修订/);
  assert.match(registry.notes['intro09-2025'], /全社会/);
  assert.deepEqual(years('cons'), range(1978, 2024));
  assert.deepEqual(years('expense'), [1978, 1980, 1985, 1990, 1995, ...range(2000, 2024)]);
  for (const id of ['production', 'energyuse']) {
    assert.deepEqual(years(id), [1978, 1980, 1985, ...range(1989, 2024)]);
    assert.deepEqual(table(`${id}-2024`).dataYears, [1978, 1980, 1985, ...range(1990, 2023)]);
  }
  for (const id of ['balance', 'oil', 'coal', 'electric']) {
    assert.deepEqual(table(`${id}-2025`).dataYears, [1990, 1995, 2000, 2005, 2010, 2015, 2020, 2022, 2023]);
  }
});

test('离线适配器保留真实零，拒绝重复年份和失配原件', context => {
  const result = spawnSync('python3', ['-B', '-c', [
    'from extract_nbs import table_coverage, source_info, Path',
    'from unittest.mock import patch',
    "m = dict(url='https://www.stats.gov.cn/a.htm', file='a.htm', sha256='0'*64)",
    "with patch('extract_nbs.load', return_value=m), patch.object(Path, 'read_bytes', return_value=b'changed'):",
    "    try: source_info(Path('.'), 'example')",
    "    except ValueError as err: assert 'SHA-256 mismatch' in str(err)",
    "    else: raise AssertionError('accepted edited original')",
    "sources = {'example': {'sha256': 'abc'}}",
    "t = dict(indicator='pop', editionYear=2025, locator='2-1', source='example', digest='abc')",
    'out = table_coverage(dict(t, rows=[[2020, 0], [2022, None]]), sources)',
    "assert out['dataYears'] == [2020, 2022] and out['localObservations'] == 1 and out['missingYears'] == [2022]",
    "for bad in [dict(years=[2022, 2022]), dict(years=[2025]), dict(years=[2020], digest='changed')]:",
    '    try: table_coverage(dict(t, **bad), sources)',
    '    except ValueError: continue',
    "    raise AssertionError('accepted bad input')"
  ].join('\n')], { cwd: path.join(__dirname, '../tools'), encoding: 'utf8' });
  if (result.error?.code === 'ENOENT') return context.skip('未安装 python3，跳过离线提取器测试');
  assert.equal(result.status, 0, result.stderr || result.error?.message);
});
