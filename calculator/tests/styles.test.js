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

test('深浅色主题：手动深色与跟随系统共用同一组令牌，页面只引用已定义的令牌，绘制前恢复主题', () => {
  const dark = /:root\[data-theme="dark"\] \{([^}]*)\}/.exec(css);
  const auto = /@media \(prefers-color-scheme: dark\) \{\s*:root\[data-theme="auto"\] \{([^}]*)\}/.exec(css);
  assert.ok(dark && auto, '应同时提供手动深色与跟随系统深色');
  const names = (block) => [...block.matchAll(/--([\w-]+):/g)].map((m) => m[1]).sort();
  assert.deepStrictEqual(names(auto[1]), names(dark[1]), '两种深色入口应定义同一组令牌');
  const scripts = ['simple_regional_ui.js', path.join('pages', 'economy_page.js')].map((file) => fs.readFileSync(path.join(__dirname, '..', 'src', file), 'utf8')).join('\n');
  const defined = new Set([...css.matchAll(/--([\w-]+)\s*:/g)].map((m) => m[1]));
  const runtime = new Set(['ext-cols', 'fd-delay']);
  const missing = [...new Set([...(css + scripts).matchAll(/var\(--([\w-]+)/g)].map((m) => m[1]))].filter((name) => !defined.has(name) && !runtime.has(name));
  assert.deepStrictEqual(missing, [], '引用了未定义的颜色或尺寸令牌');
  assert.match(css, /html \{ font-size: 100%;/, '字号滑杆只改 --font-scale，根字号保持 100%');
  const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const restore = index.indexOf("getItem('ef-calculator/v1')");
  assert.ok(restore > 0 && restore < index.indexOf('href="styles.css"'), '应在样式表之前恢复已保存的主题');
  const shell = fs.readFileSync(path.join(__dirname, '..', 'src', 'app_shell.js'), 'utf8');
  assert.match(shell, /\['auto', '跟随系统', 'auto'\], \['light', '浅色', 'sun'\], \['dark', '深色', 'moon'\]/, '顶栏应提供跟随系统 / 浅色 / 深色循环切换');
});
