'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const registry = require('../data/historical/nbs_recovered_china.json');

const years = indicator => [...new Set(registry.tables.filter(table => table.indicator === indicator).flatMap(table => table.dataYears))].sort((a, b) => a - b);

test('NBS 恢复登记只含官方 URL、原件哈希和年份覆盖，不泄露原表', () => {
  assert.equal(registry.schemaVersion, 'ef-historical-coverage/v1');
  assert.equal(registry.kind, 'coverage-only');
  assert.equal(registry.coverage, 'partial');
  assert.equal(Object.keys(registry.sources).length, 98);
  assert.equal(registry.tables.length, 98);
  assert.doesNotMatch(JSON.stringify(registry), /docs\/research|\/opt\/|"(?:records|values?|rows)":/i);
  for (const source of Object.values(registry.sources)) {
    assert.match(source.url, /^https:\/\/www\.stats\.gov\.cn\//);
    assert.match(source.sha256, /^[0-9a-f]{64}$/);
  }
  for (const table of registry.tables) {
    assert.ok(registry.sources[table.source]);
    assert.deepEqual(table.dataYears, [...new Set(table.dataYears)].sort((a, b) => a - b));
    assert.ok(table.dataYears.every(year => year < table.editionYear));
  }
});

test('GDP 和能源新增年份来自实际官方表，不按区间插值', () => {
  assert.equal(registry.addedYears.gdp.added.length, 26);
  assert.equal(registry.addedYears.gdp.added[0], 1952);
  assert.equal(registry.addedYears.gdp.added.at(-1), 1977);
  assert.ok(years('gdp').includes(1952) && years('gdp').includes(1977));
  for (const id of ['production', 'energyuse']) {
    for (const year of [1979, 1981, 1982, 1983, 1984, 1986, 1987, 1988]) assert.ok(years(id).includes(year), `${id} ${year}`);
  }
  assert.deepEqual(registry.addedYears.balance.added, [1985, 1996, 1997, 1998, 2002, 2003, 2004, 2006, 2009, 2011]);
  assert.deepEqual(registry.addedYears.balance.uncoveredWithinOriginalSpan, [1991, 1992, 1993, 1994]);
});

test('人口对照和消费口径不混用，受限表仍明确未完成', () => {
  assert.deepEqual(registry.addedYears.pop.added, []);
  assert.deepEqual(registry.addedYears.expense.added, []);
  assert.equal(registry.acquisition.unresolvedRejectedTables, 24);
  assert.match(registry.notes.boundary, /未标年末的人口对照表不并入年末人口/);
  assert.match(registry.notes.access, /未绕过注册、验证码或访问控制/);
});
