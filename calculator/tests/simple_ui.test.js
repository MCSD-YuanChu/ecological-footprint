'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Simple = require('../src/core/simple.js');
const K = require('../src/classroom.js');
const PersonalUI = require('../src/simple_personal_ui.js');
const RegionalUI = require('../src/simple_regional_ui.js');
const source = (file) => fs.readFileSync(path.join(__dirname, '..', 'src', file), 'utf8');

test('简略界面在 Node 中只导出纯函数，挂载需要浏览器 DOM', () => {
  assert.equal(typeof PersonalUI.mount, 'function');
  assert.equal(typeof RegionalUI.mount, 'function');
  assert.throws(() => PersonalUI.mount({}), /需要浏览器 DOM/);
  assert.throws(() => RegionalUI.mount({}), /需要浏览器 DOM/);
  assert.equal(PersonalUI.SAVE_KEY, 'simplePersonal');
  assert.equal(RegionalUI.SAVE_KEY, 'simpleRegional');
});

test('简略个人食堂只有五项，素菜与海鲜分别对应 vegetables 与 fish', () => {
  assert.deepEqual(Object.keys(PersonalUI.FOOD_LABELS), Simple.PERSONAL_FOOD_KEYS);
  assert.deepEqual(Object.values(PersonalUI.FOOD_LABELS), ['主食', '素菜', '水果', '畜肉', '海鲜']);
  assert.deepEqual(Object.keys(PersonalUI.FOOD_INDICATORS), Simple.PERSONAL_FOOD_KEYS);
  assert.match(PersonalUI.FOOD_INDICATOR_NOTE, /主食＝粮食（原粮，含谷物、薯类、豆类）；素菜＝蔬菜及食用菌；水果＝鲜瓜果；畜肉＝肉类.*；海鲜＝水产品/);
  assert.deepEqual(Object.keys(PersonalUI.COMMUTE_ICONS), K.OPTIONS.commute.map(([value]) => value));
  assert.match(PersonalUI.foodText('vegetables', 1), /^1\.0 倍 · 约 \d+ 克\/天$/);
  assert.equal(PersonalUI.overshootText(150), '若人人如此，地球超载日约在 5 月 30 日');
  assert.equal(PersonalUI.overshootText(null), '地球超载日：—');
});

test('简略个人恢复只保留七个可见键，对齐刻度与用电档位，无效存档回到默认并提示', () => {
  const { input, error } = PersonalUI.restore({ grain: 1.23, meat: 2, area: 'rural', poultry: 3, distanceKm: 20, commute: 'bus', monthlyKWh: 300 });
  assert.equal(error, undefined);
  assert.deepEqual(Object.keys(input), Simple.PERSONAL_INPUT_KEYS);
  assert.deepEqual([input.grain, input.meat, input.commute], [1.2, 2, 'bus']);
  assert.ok(K.ELECTRICITY_LEVELS.some((level) => level.monthlyKWh === input.monthlyKWh));
  assert.deepEqual(PersonalUI.restore({ input }).input, input, '兼容 { input } 包装');
  assert.equal(Simple.personal(input).input.area, 'urban');
  const bad = PersonalUI.restore({ vegetables: 9 });
  assert.match(bad.error, /已恢复默认值/);
  assert.deepEqual(bad.input, PersonalUI.restore(null).input);
  assert.deepEqual(PersonalUI.restore(null).input, Object.fromEntries(Simple.PERSONAL_INPUT_KEYS.map((key) => [key, Simple.normalizePersonal({})[key]])));
});

test('简略区域恢复：城市与年份来自 CITY_OPTIONS，人数为正整数，五类食物独立保存并恢复远程出行与用水档位', () => {
  const first = Simple.CITY_OPTIONS[0], def = RegionalUI.restore(null);
  assert.deepEqual([def.input.city, def.input.year], [first.id, first.years[0]]);
  assert.equal(def.input.residents, Simple.cityYear(first.id, first.years[0]).population);
  assert.equal(def.input.personal.longMode, Simple.DEFAULT_LONG_MODE);
  assert.equal(def.input.personal.monthlyWaterM3, Simple.DEFAULT_WATER_M3);
  const fixed = RegionalUI.restore({ city: 'unknown', year: 1999, residents: 1.5, personal: { grain: 2, vegetables: 1, fruit: 1, meat: 1, fish: 1, longMode: 'invalid', monthlyWaterM3: 23 } });
  assert.deepEqual([fixed.input.city, fixed.input.year, fixed.input.residents], [first.id, first.years[0], def.input.residents]);
  assert.deepEqual([fixed.input.personal.grain, fixed.input.personal.vegetables], [2, 1]);
  assert.equal(fixed.input.personal.longMode, Simple.DEFAULT_LONG_MODE);
  assert.equal(fixed.input.personal.monthlyWaterM3, 22);
  const kept = RegionalUI.restore({ city: 'sanming', year: 2023, residents: 1000, personal: { meat: 2, commute: 'ev', longMode: 'air', monthlyWaterM3: 30 } });
  assert.deepEqual([kept.input.year, kept.input.residents, kept.input.personal.commute, kept.input.personal.longMode, kept.input.personal.monthlyWaterM3], [2023, 1000, 'ev', 'air', 30]);
  assert.equal(Simple.regional(kept.input).residents, 1000);
  assert.match(RegionalUI.restore({ personal: { meat: 99 } }).error, /恢复默认值/);
});

test('简略区域三张图按生物资源、能源、土地排列，数值原样来自 result.charts', () => {
  for (const year of [2020, 2023]) {
    const result = Simple.regional({ year }), model = RegionalUI.chartModel(result.charts);
    assert.deepEqual(model.map((chart) => chart.key), ['bio', 'energy', 'land']);
    for (const chart of model) {
      assert.deepEqual(chart.items.map((item) => [item.land, item.label, item.value]), result.charts[chart.key].map((item) => [item.land, item.label, item.value]));
      assert.ok(chart.items.every((item) => item.pct >= 0 && item.pct <= 100));
      assert.ok(chart.axis.max >= Math.max(...chart.items.map((item) => item.value)));
      assert.deepEqual([chart.axis.ticks[0], chart.axis.ticks.at(-1)], [0, chart.axis.max]);
    }
  }
  assert.deepEqual(RegionalUI.chartAxis([0, null]), { max: 1, ticks: [0, 1] });
  assert.equal(RegionalUI.chartAxis([1040129]).max, 1200000);
  assert.equal(RegionalUI.chartAxis([6353128]).max, 8000000);
  assert.deepEqual([RegionalUI.ghaText(5524862.416), RegionalUI.ghaText(51.4), RegionalUI.ghaText(null)], ['552.5 万', '51', '—']);
});

test('简略界面源码不含详细版栏目、经济或尺度切换，也不复制足迹公式', () => {
  const personal = source('simple_personal_ui.js'), regional = source('simple_regional_ui.js');
  for (const text of ['参照人群', '按默认值计入', '有限行动', '方案对比', '按教材六类', '没有算的部分', '待补', 'K.scenarios', 'K.calculate', 'fetch(', 'XMLHttpRequest']) assert.ok(!personal.includes(text), '个人简略版不应出现：' + text);
  for (const text of ['经济', 'GDP', '空间尺度', '时间尺度', '年平均日', '人口口径', '预置', '录入指引', 'textField', 'fetch(', '0.88', 'regionalFootprint']) assert.ok(!regional.includes(text), '区域简略版不应出现：' + text);
  assert.ok(personal.includes('store.save(SAVE_KEY') && regional.includes('store.save(SAVE_KEY'));
  assert.ok(personal.includes("variant: 'compact'"), '个人简略版使用紧凑示意图');
  assert.ok(regional.includes('chartModel(r.charts)'), '区域图表直接读取 result.charts');
});
