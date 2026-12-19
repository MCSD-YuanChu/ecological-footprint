'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { verifyDataset } = require('../tools/verify_historical.js');
const dataset = require('../data/historical/electricity_factors.json');

const years = [2021, 2022, 2023];
const grids = '华北 东北 华东 华中 西北 南方 西南'.split(' ');
const provinces = '北京 天津 河北 山西 内蒙古 辽宁 吉林 黑龙江 上海 江苏 浙江 安徽 福建 江西 山东 河南 湖北 湖南 广东 广西 海南 重庆 四川 贵州 云南 陕西 甘肃 青海 宁夏 新疆'.split(' ');
const tables = [
  [1, 'average', 'national', ['全国']],
  [2, 'average', 'regional', grids],
  [3, 'average', 'provincial', provinces],
  [4, 'average-excluding-traded-non-fossil', 'national', ['全国']],
  [5, 'fossil', 'national', ['全国']]
];

test('三年电力 CO2 公告各五表，按实际公布的地区收录，不补未列地区', () => {
  assert.equal(dataset.datasetId, 'mee-electricity-factors-china');
  assert.deepEqual(dataset.fields, ['year', 'table', 'factorType', 'level', 'region', 'unit', 'value']);
  assert.deepEqual(verifyDataset(dataset), { errors: [], years: 3, records: 120, zeroValues: 0, nullValues: 0 });
  assert.deepEqual(dataset.meta.missingYears, []);
  assert.equal(dataset.meta.zeroValues, 0);
  assert.equal(dataset.meta.nullValues, 0);
  for (const year of years) {
    for (const [table, type, level, regions] of tables) {
      const rows = dataset.records.filter(row => row[0] === year && row[1] === table);
      assert.deepEqual(rows.map(row => row.slice(2, 6)),
        regions.map(region => [type, level, region, 'kgCO2/kWh']), `${year} 表 ${table}`);
    }
  }
});

test('表 1、4、5 全国平均、扣除市场化非化石交易、化石能源电力不混用，表 2、3 核查区域及跨页省份', () => {
  const expected = [
    [2021, 0.5568, 0.5942, 0.8426, 0.7120, 0.2113, 0.5422, 0.4711, 0.6577],
    [2022, 0.5366, 0.5856, 0.8325, 0.6776, 0.2268, 0.5153, 0.4092, 0.6231],
    [2023, 0.5306, 0.6096, 0.8273, 0.6361, 0.2472, 0.4974, 0.4211, 0.6021]
  ];
  for (const [year, ...values] of expected) {
    const factor = (table, region = '全国') => dataset.records.find(row =>
      row[0] === year && row[1] === table && row[4] === region)[6];
    assert.deepEqual([factor(1), factor(4), factor(5),
      factor(2, '华北'), factor(2, '西南'), factor(3, '浙江'), factor(3, '福建'), factor(3, '新疆')], values);
  }
});

test('数据年与公告年分离，逐年指向对应的生态环境部原表、哈希和覆盖行数', () => {
  const { sources } = dataset.meta;
  assert.deepEqual(sources.map(source => source.dataYear), years);
  assert.deepEqual(sources.map(source => source.releaseId), [
    'mee-announcement-2024-12', 'mee-announcement-2024-33', 'mee-announcement-2025-47'
  ]);
  assert.deepEqual(sources.map(source => source.sha256), [
    '2ce5bcc5edc6870fed566ff20acf5e771d8f7fd4c02c41eea2f703c5d99c8297',
    '00954bf81012f0816f3bb76f7ba18c7b2c095af7bb4d625e9857bb4d959c46d7',
    'd43b60a3eaad9f3fe59ca37c204d3d0e1b6ea52742a092f0d856971a3f018e5a'
  ]);
  for (const source of sources) {
    assert.equal(source.sourceId, `mee-electricity-${source.dataYear}`);
    assert.match(source.announcementUrl, /^https:\/\/www\.mee\.gov\.cn\/.*\.html$/);
    assert.match(source.announcementSha256, /^[a-f0-9]{64}$/);
    if (source.dataYear === 2022) assert.equal(source.url, source.announcementUrl);
    else assert.match(source.url, /^https:\/\/www\.mee\.gov\.cn\/.*\.pdf$/);
    assert.deepEqual(source.tableRows, { 1: 1, 2: 7, 3: 30, 4: 1, 5: 1 });
  }
});
