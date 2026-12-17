'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

test('样式表完整：括号配对，手机、减少动态效果与打印规则都在', () => {
  let depth = 0;
  for (const ch of css) {
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; assert.ok(depth >= 0, '出现多余的右括号'); }
  }
  assert.strictEqual(depth, 0, '样式表结尾有未闭合的规则块，文件可能被截断');
  assert.match(css, /@media \(max-width: 68rem\) \{ \.split, \.about-layout \{ grid-template-columns: minmax\(0, 1fr\); \}/, '窄屏时左右布局（课堂设置 / 结果）应改为单列');
  assert.match(css, /\.range::-webkit-slider-thumb \{/, '滑杆应有统一样式');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \*, \*::before, \*::after/, '应保留全局减少动态效果规则');
  assert.match(css, /\.print-area \{ display: none; \}/, '屏幕上应隐藏打印区');
  assert.match(css, /@media print \{[\s\S]*body > \*:not\(#print-area\) \{ display: none !important; \}/, '打印时只输出打印区');
});
