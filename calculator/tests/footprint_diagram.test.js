'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const D = require('../src/footprint_diagram.js');

const ROOT = path.join(__dirname, '..');
const FROZEN_SHA256 = '2379eb0fd2243c3e1860665de07452b02fbab3d59cb812f47b361a39f3cc4ea7';
const EXPECTED = [
  ['建设用地', '表示交通设施、住房、工业建筑物、水电库区等人类基础设施所占用的土地面积。'],
  ['碳足迹', '表示扣除海洋对碳的吸收量之后，吸收化石燃料排放的二氧化碳等所需的森林面积。'],
  ['林地', '表示生产木材、纸浆、薪柴等林木产品所需的林地面积。'],
  ['草地', '表示生产肉、奶、毛、皮等畜牧产品所需的草地面积。'],
  ['耕地', '表示用来种植人类消费的作物、油料、橡胶以及生产牲畜饲料等农产品所需的农田面积。'],
  ['渔业用地', '表示支持水产品生产所需的水域面积。']
];

test('生态足迹示意图：六类顺序、名称与释义和图中文字逐字一致', () => {
  assert.deepStrictEqual(D.ITEMS.map((it) => [it.name, it.desc]), EXPECTED);
  assert.strictEqual(new Set(D.ITEMS.map((it) => it.id)).size, 6);
  assert.ok(Object.isFrozen(D.ITEMS) && D.ITEMS.every((it) => Object.isFrozen(it)), '图解数据不应在运行时被改写');
});

test('生态足迹示意图：范围说明逐字，图片与短片的替代文本写明面积不按比例', () => {
  assert.strictEqual(D.SCOPE_NOTE, '完整生态足迹的六类组成示意，不是你的可核算足迹；图中区域大小只作示意，不代表比例。');
  assert.ok(D.IMAGE.alt.startsWith('生态足迹示意图：六类组成，面积不按比例'));
  assert.ok(D.FILM.alt.includes('面积不按比例'));
  assert.strictEqual(D.IMAGE.src, 'assets/ecological-footprint-diagram.png');
  assert.strictEqual(D.FILM.src, 'assets/ecological-footprint-diagram-animation.webp');
  EXPECTED.forEach(([name]) => { assert.ok(D.IMAGE.alt.includes(name) && D.FILM.alt.includes(name), '替代文本应列出：' + name); });
});

test('生态足迹示意图：释义不含数值或百分比，不把区域当作学生结果', () => {
  for (const it of D.ITEMS) {
    assert.ok(!/[0-9０-９%％]/.test(it.name + it.desc), '不应出现数值或百分比：' + it.name);
    assert.ok(!/你|可核算|gha/.test(it.desc), '释义不应指向学生结果：' + it.name);
  }
  assert.ok(!/[0-9０-９%％]/.test(D.SCOPE_NOTE + D.IMAGE.alt + D.FILM.alt));
});

test('生态足迹示意图：静态图为冻结版本 1536×1024，各类热点框都落在图内且互不重叠', () => {
  const buf = fs.readFileSync(path.join(ROOT, D.IMAGE.src));
  assert.strictEqual(crypto.createHash('sha256').update(buf).digest('hex'), FROZEN_SHA256, '示意图必须是已验收的冻结版本');
  assert.strictEqual(buf.toString('ascii', 12, 16), 'IHDR');
  assert.deepStrictEqual([buf.readUInt32BE(16), buf.readUInt32BE(20)], [D.IMAGE.width, D.IMAGE.height]);
  assert.deepStrictEqual([D.IMAGE.width, D.IMAGE.height], [1536, 1024]);
  const boxes = D.ITEMS.map((it) => it.box);
  boxes.forEach(([l, t, w, h], i) => { assert.ok(l >= 0 && t >= 0 && w > 0 && h > 0 && l + w <= 100 && t + h <= 100, '热点框越界：' + D.ITEMS[i].name); });
  const overlap = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) assert.ok(!overlap(boxes[i], boxes[j]), `热点框重叠：${D.ITEMS[i].name} / ${D.ITEMS[j].name}`);
});

test('生态足迹示意图：在 Node 中只提供数据，构建 DOM 时明确报错', () => {
  assert.throws(() => D.make(), /需要浏览器 DOM/);
  assert.strictEqual(D.running(), 0);
  assert.ok(D.STEP_MS >= 3000, '自动播放每类至少停留 3 秒，便于课堂讲解');
});
