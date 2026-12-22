'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Cases = require('../src/cases.js');
const Params = require('../src/params_registry.js');

const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'historical', 'changting_reconstruction.json'), 'utf8'));
const fao = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'historical', 'faostat_qcl.json'), 'utf8'));
const fields = Object.fromEntries(fao.fields.map((field, index) => [field, index]));

test('长汀 2003 生产代理与论文消费分列，delta 标 non-comparable', () => {
  const primary = Cases.changtingPrimary2003();
  assert.equal(primary.production_proxy.status, 'partial-production-proxy');
  assert.equal(primary.production_proxy.by_land.crop, 0.253457);
  assert.equal(primary.production_proxy.by_land.grazing, 0.417734);
  assert.equal(primary.production_proxy.by_land.fishing, 0.165235);
  assert.equal(primary.production_proxy.known_subtotal, 0.836427);
  assert.deepEqual(primary.paper_consumption.by_land, { crop: 0.403, grazing: 0.559, fishing: 0.170 });
  assert.equal(primary.paper_consumption.known_subtotal, 1.132);
  assert.match(primary.paper_consumption.source, /表 3/);
  assert.equal(primary.comparison_status, 'non-comparable');
  assert.ok(primary.comparisons.every(row => row.comparable === false));
  assert.equal(primary.known_subtotal, 0.836427);
  assert.equal(primary.known_delta, -0.295573);
  assert.deepEqual(primary.comparisons.map(row => [row.land, row.recalculated, row.paper, row.delta]), [
    ['crop', 0.253457, 0.403, -0.149543], ['grazing', 0.417734, 0.559, -0.141266], ['fishing', 0.165235, 0.17, -0.004765]
  ]);
  assert.ok(!JSON.stringify(primary).includes('0.896889') && !JSON.stringify(primary).includes('0.313919'));
});

test('油料原重不除 Oilcrops, Oil Equivalent 422，oil gha=null 并进入 missing', () => {
  const primary = Cases.changtingPrimary2003(), oil = primary.production_proxy.crop_items.oil;
  assert.equal(oil.world_yield_kg_ha, null);
  assert.equal(oil.hectares, null);
  assert.equal(oil.gha_per_capita, null);
  assert.equal(oil.status, 'missing');
  assert.equal(oil.fao_candidate.item, 'Oilcrops, Oil Equivalent');
  assert.equal(oil.fao_candidate.value, 422);
  assert.equal(oil.fao_candidate.flag, 'E');
  assert.equal(oil.fao_candidate.usable, false);
  assert.ok(primary.production_proxy.missing.includes('crop.oil'));
  assert.equal(primary.production_proxy.source_details.fao_yield_rejected.oil.value, 422);
  assert.equal(primary.production_proxy.source_details.fao_yields_1993.oil, undefined);
  assert.ok(data.years.every(row => row.cropItems.oil.gha_per_capita === null && row.missing.includes('crop.oil')));
  assert.equal(data.fao_yield_check.status, 'missing');
  assert.equal(data.fao_yield_check.matched, false);
  assert.ok(data.fao_yield_check.aggregate_candidates.every(row => row.usable === false));
});

test('粮食薯豆覆盖差异、grazing 蛋奶禽缺项均显式披露', () => {
  const primary = Cases.changtingPrimary2003();
  for (const item of ['crop.oil', 'crop.grain.tubers-pulses', 'grazing.eggs', 'grazing.milk', 'grazing.poultry']) assert.ok(primary.production_proxy.missing.includes(item), item);
  assert.ok(primary.production_proxy.source_details.coverage_notes.some(line => /薯类/.test(line) && /豆类/.test(line)));
  assert.ok(primary.production_proxy.source_details.coverage_notes.some(line => /grazing\.eggs/.test(line) && /grazing\.milk/.test(line) && /grazing\.poultry/.test(line)));
  assert.ok(data.coverage.missing.includes('crop.grain.tubers-pulses'));
  assert.ok(data.coverage.notes.some(line => /蛋类/.test(line) && /奶类/.test(line) && /禽类/.test(line)));
});

test('FAO 1993 世界单产的 item/unit/flag 进入结果且与 QCL 原件一致', () => {
  const primary = Cases.changtingPrimary2003(), items = primary.production_proxy.crop_items;
  for (const [id, item, flag] of [['grain', 'Cereals, primary', 'A'], ['sugar', 'Sugar cane', 'A'], ['tea', 'Tea leaves', 'E'], ['fruit', 'Fruit Primary', 'A']]) {
    const row = fao.records.find(record => record[fields.area] === 'World' && record[fields.item] === item && record[fields.element] === 'Yield' && record[fields.year] === 1993);
    assert.ok(row);
    assert.equal(items[id].fao_item, item);
    assert.equal(items[id].fao_unit, row[fields.unit]);
    assert.equal(items[id].fao_flag, flag);
    assert.equal(items[id].fao.flag, row[fields.flag]);
    assert.equal(items[id].fao.value, row[fields.value]);
  }
  assert.equal(data.method.fao_yields_1993.tea.flag, 'E');
  assert.equal(data.years.find(row => row.year === 2003).cropItems.grain.fao_flag, 'A');
});

test('sanming-2020-paper 产量因子集取 paperYF、2020 年且非 high', () => {
  const set = Params.YF_SETS['sanming-2020-paper'];
  assert.ok(set);
  assert.equal(set.dataYear, 2020);
  assert.notEqual(set.confidence, 'high');
  assert.equal(set.confidence, 'medium');
  assert.match(set.source, /戚晓芳/);
  assert.match(set.source, /表 4/);
  for (const land of ['crop', 'forest', 'grazing', 'fishing', 'built']) {
    assert.equal(set.entries[land].value, Cases.SANMING.paperYF[land]);
    assert.equal(Params.value('yf.sanming-2020-paper.' + land), Cases.SANMING.paperYF[land]);
    assert.equal(set.entries[land].dataYear, 2020);
  }
  assert.match(Params.EQF_SETS['legacy-1999'].note, /仅三明 2020 沿用/);
  assert.match(Params.EQF_SETS['legacy-1999'].note, /长汀.*eqfTable1/);
  assert.match(Params.YIELD_SETS['legacy-1990s'].note, /仅三明 2020 沿用/);
  assert.match(Params.YIELD_SETS['legacy-1990s'].note, /长汀.*FAOSTAT 1993/);
});

test('FAO 2024 参数透出 flag 且一手来源仍为 high', () => {
  for (const [id, flag] of [['grain', 'A'], ['oil', 'E'], ['vegetables', 'E'], ['fruit', 'E']]) {
    const entry = Params.get('yield.fao-2024.' + id);
    assert.equal(entry.flag, flag);
    assert.equal(entry.faoFlag, flag);
    assert.equal(entry.faoUnit, 'kg/ha');
    assert.ok(entry.faoItem.length > 0);
    assert.equal(entry.confidence, 'high');
  }
});
