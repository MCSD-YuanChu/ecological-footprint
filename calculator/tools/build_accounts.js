// 由 data/baselines_2026.json 生成 src/accounts_2026.js（数据源：约克大学 2026 版国家账户公开工作簿）
'use strict';
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, '..', 'data', 'baselines_2026.json');
const out = path.join(__dirname, '..', 'src', 'accounts_2026.js');
const raw = JSON.parse(fs.readFileSync(src, 'utf8'));
const r6 = (x) => (x === null || x === undefined ? null : Math.round(x * 1e6) / 1e6);
function slim(d) {
  const o = { flag: d.flag, pop: d.pop };
  for (const k of ['efp_percapita', 'efi_percapita', 'efe_percapita', 'efc_percapita', 'biocap_percapita', 'efp_over_biocap']) {
    if (d[k] !== undefined && d[k] !== null) o[k] = d[k];
  }
  for (const k of ['efp_components_percapita', 'efi_components_percapita', 'efe_components_percapita', 'efc_components_percapita', 'biocap_components_percapita', 'area_ha', 'eqf_derived', 'eqf_times_yf']) {
    if (d[k] && Object.keys(d[k]).length) {
      o[k] = {};
      for (const [c, v] of Object.entries(d[k])) o[k][c] = r6(v);
    }
  }
  return o;
}
const data = { meta: raw.meta, world: {}, china: {} };
for (const [y, d] of Object.entries(raw.world)) data.world[y] = slim(d);
for (const [y, d] of Object.entries(raw.china)) data.china[y] = slim(d);
const body = '/* 自动生成：tools/build_accounts.js；请勿手改。数据源见 meta。 */\n' +
  '(function (root, factory) {\n' +
  '  if (typeof module === "object" && module.exports) { module.exports = factory(); }\n' +
  '  else { root.EF = root.EF || {}; root.EF.accounts = factory(); }\n' +
  '}(typeof self !== "undefined" ? self : this, function () {\n' +
  '  "use strict";\n' +
  '  return ' + JSON.stringify(data, null, 1) + ';\n' +
  '}));\n';
fs.writeFileSync(out, body);
console.log('written', out, body.length, 'chars');
