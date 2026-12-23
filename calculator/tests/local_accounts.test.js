'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const vm = require('node:vm');
const path = require('node:path');
const Build = require('../tools/build_local_accounts.js');
const Local = require('../src/local_accounts.js');

const DATA = Build.loadInputs();
const byId = (id) => DATA.records.find((record) => record.id === id);
const clone = (value) => JSON.parse(JSON.stringify(value));

test('本地账户：schema、四条记录和 get 接口', () => {
  assert.equal(Local.SCHEMA_VERSION, 'ef-local-accounts/v1');
  assert.equal(Local.records.length, 4);
  assert.deepEqual(Local.records.map((record) => record.id), ['sanming-2020', 'sanming-2023', 'fujian-2010', 'changting-2003']);
  assert.equal(Local.get('sanming', 2020).id, 'sanming-2020');
  assert.equal(Local.get('sanming', '2023').id, 'sanming-2023');
  assert.equal(Local.get('三明市', 2020).id, 'sanming-2020');
  assert.equal(Local.get('福建', 2010).id, 'fujian-2010');
  assert.equal(Local.get('长汀县', 2003).id, 'changting-2003');
  assert.equal(Local.get('sanming-2020').id, 'sanming-2020');
  assert.equal(Local.get('sanming', 2022), null);
  assert.equal(Local.get('unknown', 2020), null);
  for (const record of DATA.records) assert.deepEqual(Local.get(record.city, record.year), record);
  assert.equal(DATA.sources.length, 24);
  for (const source of DATA.sources) {
    assert.ok(source.url.startsWith('http') && source.dataYears.length > 0 && source.sourceType, source.id);
  }
  assert.equal(DATA.sources.filter((source) => source.sha256 && source.archivePath).length, 23);
  for (const id of ['sanming-paper-qi-2022', 'fujian-paper-zheng-2012', 'changting-paper-ma-2007']) {
    assert.equal(DATA.sources.find((source) => source.id === id).publishedAt, null, id + ' 的出版日未逐日核到，不能补成 1 月 1 日');
  }
});

test('本地账户 UMD：CommonJS 与浏览器全局一致，生成确定且不泄露本地归档路径', () => {
  const source = fs.readFileSync(Build.OUTPUT, 'utf8');
  const sandbox = {};
  vm.runInNewContext(source, sandbox);
  assert.equal(sandbox.EF.localAccounts.SCHEMA_VERSION, 'ef-local-accounts/v1');
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.EF.localAccounts.records)), JSON.parse(JSON.stringify(Local.records)));
  assert.equal(sandbox.EF.localAccounts.get('sanming', 2020).population.value, 2490000);
  assert.equal(source, Build.render(DATA));
  assert.deepEqual(Local.records, Build.buildPayload(DATA).records);
  assert.ok(!source.includes('docs/research/'));
  assert.ok(!source.includes('archivePath'));
});

test('三明 2020：年末常住人口 2490000，七普 2486450 只作标准时点', () => {
  const record = byId('sanming-2020');
  assert.equal(record.population.value, 2490000);
  assert.equal(record.population.value, 2490000);
  assert.equal(record.population.timePoint.value, 2486450);
  assert.equal(record.population.timePoint.asOf, '2020-11-01T00:00:00');
  assert.match(record.population.note, /2486450/);
  assert.match(record.population.note, /标准时点|时点/);
  assert.notEqual(record.population.timePoint.value, record.population.value);
  assert.equal(record.householdConsumption.bio.length, 13);
  assert.equal(record.householdConsumption.missingBioCount, 0);
  assert.equal(record.areaProvenance.fishing, 'derived');
  assert.ok(record.areaNotes.fishing.includes('248 万'));
  assert.ok(record.notes.some((note) => note.includes('2310982.7') && note.includes('2296500')));
});

test('三明 2023：食品仅 8/13 项，园地 63285.33 单列并入，湿地与未分配水域另列', () => {
  const record = byId('sanming-2023');
  const hh = record.householdConsumption;
  assert.equal(hh.itemCount, 13);
  assert.equal(hh.presentCount, 8);
  assert.equal(hh.missingBioCount, 5);
  assert.equal(hh.bio.length, 8);
  for (const name of ['糖果糕点类', '干鲜瓜果类', '茶叶', '烟叶', '酒']) {
    assert.ok(hh.missing.some((value) => value.includes(name)), name);
    assert.ok(!hh.bio.some((item) => item.item === name), name);
  }
  assert.equal(record.areas.orchard, 63285.33);
  assert.equal(record.areaProvenance.orchard, 'included-in-crop');
  assert.equal(record.areas.wetland, undefined);
  assert.equal(record.unmodelledAreas.find((item) => item.id === 'wetland').value, 480.07);
  assert.equal(record.unmodelledAreas.find((item) => item.id === 'waterUnallocated').value, 2332.89);
  assert.equal(record.areas.built, 61289.21 + 31555.56);
  assert.equal(record.areas.fishing, 23353.41 + 13373.72 + 3936.58);
  assert.equal(record.areaProvenance.fishing, 'derived');
});

test('福建 2010：反推土地全部标 derived，食品未归档留空不得用', () => {
  const record = byId('fujian-2010');
  for (const key of ['crop', 'forest', 'grazing', 'fishing', 'built']) assert.equal(record.areaProvenance[key], 'derived', key);
  assert.equal(record.areas.orchard, 815200);
  assert.equal(record.areaProvenance.orchard, 'estimated');
  assert.equal(record.areaEstimates.orchard.inputs[0].sourceId, 'fujian-second-land-survey-2009');
  assert.equal(record.areas.crop, 2024941.25);
  assert.equal(record.householdConsumption.bio.length, 0);
  assert.ok(record.householdConsumption.missing.includes('householdConsumption.bio'));
  assert.ok(record.householdConsumption.scope.includes('食品'));
});

test('长汀 2003：人口 492370、生产 7 项、论文土地标 paper', () => {
  const record = byId('changting-2003');
  assert.equal(record.population.value, 492370);
  assert.equal(record.production.bio.length, 7);
  assert.deepEqual(record.production.bio.map((item) => item.item), ['粮食', '油料', '甘蔗', '茶叶', '水果', '肉类', '水产品']);
  assert.equal(record.production.bio[0].value, 149875);
  for (const key of ['crop', 'forest', 'grazing', 'fishing', 'built']) assert.equal(record.areaProvenance[key], 'paper', key);
  assert.equal(record.areaProvenance.orchard, 'estimated');
  const estimate = record.areaEstimates.orchard, input = Object.fromEntries(estimate.inputs.map((item) => [item.id, item.value]));
  assert.equal(record.areas.orchard, input['changting.fruitArea'] + input['changting.teaArea'], '园地估算必须能由登记的输入重算');
  assert.ok(estimate.inputs.every((item) => item.sourceId === 'changting-gazetteer-1988-2003'));
  assert.equal(estimate.confidence, 'medium');
  assert.equal(record.production.builtUp_ha, 446.96);
});

test('缺项边界：trade 全为 missing，缺失不写 0，validateAccounts 拒绝伪造零与坏来源', () => {
  for (const record of DATA.records) {
    assert.equal(record.trade.status, 'missing');
    assert.ok(record.trade.missing.length > 0);
  }
  const badZero = clone(DATA);
  badZero.records[2].areas.orchard = 0;
  assert.ok(Build.validateAccounts(badZero).some((error) => error.includes('true-zero')));
  const badEstimate = clone(DATA);
  badEstimate.records.find((record) => record.id === 'changting-2003').areas.orchard = 6000;
  assert.ok(Build.validateAccounts(badEstimate).some((error) => error.includes('必须与 areas 一致')));
  const unsourcedEstimate = clone(DATA);
  delete unsourcedEstimate.records.find((record) => record.id === 'changting-2003').areaEstimates;
  assert.ok(Build.validateAccounts(unsourcedEstimate).some((error) => error.includes('areaEstimates.orchard 缺失')));
  const unlistedSource = clone(DATA);
  const changting = unlistedSource.records.find((record) => record.id === 'changting-2003');
  changting.sources = changting.sources.filter((id) => id !== 'changting-gazetteer-1988-2003');
  assert.ok(Build.validateAccounts(unlistedSource).some((error) => error.includes('未列入本记录 sources')));
  const badProvenance = clone(DATA);
  badProvenance.records[0].areaProvenance.crop = 'rumour';
  assert.ok(Build.validateAccounts(badProvenance).some((error) => error.includes('areaProvenance')));
  const badSource = clone(DATA);
  badSource.records[0].sources.push('not-a-source');
  assert.ok(Build.validateAccounts(badSource).some((error) => error.includes('不存在的来源')));
  const badTrade = clone(DATA);
  badTrade.records[0].trade.status = 'official';
  assert.ok(Build.validateAccounts(badTrade).some((error) => error.includes('trade')));
});

test('来源哈希：匹配通过，篡改或缺失按严格模式报错，生成校验不依赖本地归档', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ef-local-hash-'));
  const file = path.join(dir, 'fixture.bin'), bytes = Buffer.from('ef-local-hash-fixture');
  fs.writeFileSync(file, bytes);
  const fixture = { sources: [{ archivePath: 'fixture.bin', sha256: crypto.createHash('sha256').update(bytes).digest('hex') }] };
  try {
    assert.deepEqual(Build.validateAccounts(DATA), []);
    assert.deepEqual(Build.verifyArchives(fixture, dir), []);
    assert.deepEqual(Build.archivePresence(fixture, dir), { present: 1, total: 1 });
    const changed = clone(fixture);
    changed.sources[0].sha256 = '0'.repeat(64);
    assert.ok(Build.verifyArchives(changed, dir).some((error) => error.includes('SHA-256')));
    const missing = { sources: [{ archivePath: 'missing.bin', sha256: '0'.repeat(64) }] };
    assert.ok(Build.verifyArchives(missing, dir).some((error) => error.includes('归档不存在')));
    assert.deepEqual(Build.verifyArchives(missing, dir, { requireAll: false }), []);
    assert.deepEqual(Build.archivePresence(missing, dir), { present: 0, total: 1 });
  } finally {
    fs.unlinkSync(file);
    fs.rmdirSync(dir);
  }
});
