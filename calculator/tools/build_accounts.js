// 由 data/baselines_2026.json 生成 src/accounts_2026.js（数据源：约克大学 2026 版国家账户公开工作簿）
'use strict';
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, '..', 'data', 'baselines_2026.json');
const out = path.join(__dirname, '..', 'src', 'accounts_2026.js');
const raw = JSON.parse(fs.readFileSync(src, 'utf8'));
const r6 = (x) => (x == null ? null : Math.round(x * 1e6) / 1e6);
const SCALAR = ['efp_percapita', 'efi_percapita', 'efe_percapita', 'efc_percapita', 'biocap_percapita', 'efp_over_biocap'];
const COMP = ['efp_components_percapita', 'efi_components_percapita', 'efe_components_percapita', 'efc_components_percapita', 'biocap_components_percapita', 'area_ha', 'eqf_derived', 'eqf_times_yf'];
const slim = (d) => {
  const o = { flag: d.flag, pop: d.pop };
  for (const k of SCALAR) if (d[k] != null) o[k] = d[k];
  for (const k of COMP) if (d[k] && Object.keys(d[k]).length) o[k] = Object.fromEntries(Object.entries(d[k]).map(([c, v]) => [c, r6(v)]));
  return o;
};
const mapYears = (obj) => Object.entries(obj).map(([y, d]) => `  "${y}": ${JSON.stringify(slim(d))}`).join(',\n');
const body = `/* 自动生成：tools/build_accounts.js；请勿手改。数据源见 meta。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.EF = root.EF || {}; root.EF.accounts = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  return {
  "meta": ${JSON.stringify(raw.meta)},
  "world": {\n${mapYears(raw.world)}\n  },
  "china": {\n${mapYears(raw.china)}\n  }
  };
}));
`;
if (process.argv.includes('--check')) {
  if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== body) throw new Error('accounts_2026.js 已过期，请运行 node tools/build_accounts.js');
  console.log('accounts_2026.js 与 baselines_2026.json 一致，中国与世界覆盖 1961—2025。');
} else {
  fs.writeFileSync(out, body);
  console.log('written', out, body.length, 'chars');
}
