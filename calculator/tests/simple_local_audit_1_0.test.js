'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Simple = require('../src/core/simple.js');
const LocalAccounts = require('../src/local_accounts.js');
const SimpleUI = require('../src/simple_regional_ui.js');

test('当地缺项时使用全国整链补缺，不叠加当地生产小计', () => {
  const result = Simple.regional({ city: 'changting', year: 2003 });
  assert.strictEqual(result.accounting.basis, 'national-account-fill-estimate');
  assert.ok(Math.abs(result.ef.gha - result.base.gha - result.personal.gha) < 0.0002);
  assert.ok(result.local_account.scopes.find((scope) => scope.id === 'production-bio').known_gha > 0);
  assert.ok(result.local_account.scopes.find((scope) => scope.id === 'production-bio').missing.some((key) => key.includes('油料')));
  assert.strictEqual(result.bc.gha, null); assert.strictEqual(result.balance.status, 'unknown');
});

test('三明人口时点与园地包含关系进入实际承载力', () => {
  const selected2020 = Simple.cityYear('sanming', 2020);
  assert.strictEqual(selected2020.population, 2490000); assert.strictEqual(selected2020.localRecord.population.timePoint.value, 2486450);
  const selected2023 = Simple.cityYear('sanming', 2023);
  assert.strictEqual(selected2023.areas.orchard, undefined); assert.strictEqual(selected2023.areas.crop, 164322.42 + 63285.33);
  const result = Simple.regional({ city: 'sanming', year: 2023, policy: { ecoRestorePct: 20 } });
  assert.ok(Math.abs(result.bc.gha_by_land.crop - selected2023.areas.crop * result.bc.effective_factor_by_land.crop) < 0.001);
  assert.ok(result.bc.estimatedAreas.includes('fishing')); assert.ok(result.local_account.unmodelledAreas.some((row) => row.id === 'wetland'));
});

test('完整当地消费账户自动退出全国补缺且不与全国量相加', () => {
  const record = JSON.parse(JSON.stringify(LocalAccounts.get('changting', 2003))), percapita_by_land = { crop: 0.1, forest: 0.2, grazing: 0.3, fishing: 0.4, built: 0.5, carbon: 0.6 };
  record.consumption = { complete: true, source: '合成完整账户测试', percapita_by_land };
  const result = Simple.regional({ city: 'changting', year: 2003, localAccount: record });
  assert.strictEqual(result.accounting.basis, 'local-consumption-account'); assert.strictEqual(result.ef.basis, 'local');
  assert.strictEqual(result.base, null); assert.strictEqual(result.personal, null); assert.strictEqual(result.national_reference.role, 'reference');
  assert.ok(Math.abs(result.ef.gha - 2.1 * 492370) < 0.001);
  assert.strictEqual(result.local_account.complete, true);
  assert.strictEqual(result.charts.energy.length, 0);
  assert.strictEqual(SimpleUI.fillParts(result), null, '完整当地账户没有全国补缺的 base/personal 时不得读取 gha');
  assert.ok(SimpleUI.fillParts(Simple.regional({ city: 'changting', year: 2003 })), '普通补缺结果仍保留城市基础与个人部分');
});

test('地方数据生成文件保持同步', () => {
  assert.strictEqual(LocalAccounts.records.length, 4); assert.strictEqual(LocalAccounts.get('sanming', 2023).areas.orchard, 63285.33);
});
