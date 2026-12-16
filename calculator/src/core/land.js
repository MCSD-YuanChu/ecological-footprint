/* 六类地类与数值代数：无 DOM、无参数注册表依赖。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.EF = root.EF || {}; root.EF.core = root.EF.core || {}; root.EF.core.land = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LANDS = ['crop', 'forest', 'grazing', 'fishing', 'built', 'carbon'];
  const LAND5 = LANDS.slice(0, 5);
  const LAND_META = Object.freeze(Object.fromEntries([
    ['crop', '耕地', []], ['forest', '林地', ['林产品']], ['grazing', '草地', []],
    ['fishing', '渔业用地', ['渔场', '渔场/内陆水域']], ['built', '建设用地', []],
    ['carbon', '碳足迹', ['森林碳吸收', '碳吸收地']]
  ].map(([id, name, aliases]) => [id, Object.freeze({ id, name, aliases: Object.freeze(aliases), supply: LAND5.includes(id) })])));
  const LAND_NAMES = { crop: '耕地', forest: '林地', grazing: '草地', fishing: '渔场/内陆水域', built: '建设用地', carbon: '碳吸收地' };
  const LAND_DISPLAY_NAMES = { crop: '耕地', forest: '林产品（林地）', grazing: '草地', fishing: '渔场/内陆水域', built: '建设用地', carbon: '森林碳吸收（碳吸收地）' };
  const LAND_DEFINITIONS = { crop: '耕地：生产食物、饲料和纤维作物。', forest: '林产品：收获木材和纸浆材所需的林地。', grazing: '草地：提供作物饲料之外的牲畜饲草。', fishing: '渔场：生产捕捞或养殖鱼类及其他水产品的海域和内陆水域。', built: '建设用地：住房、建筑、道路、铺装地面和城市绿地。', carbon: '森林碳吸收：扣除海洋吸收后，人为碳排放所需的森林吸收面积。' };
  const POW10 = [1, 10, 100, 1e3, 1e4, 1e5, 1e6];
  const isNum = (x) => typeof x === 'number' && isFinite(x);
  const reqNum = (x, n) => { if (!isNum(x)) throw new Error(`参数 ${n} 必须是数字`); return x; };
  const reqPos = (x, n) => { reqNum(x, n); if (x <= 0) throw new Error(`参数 ${n} 必须大于 0`); return x; };
  const reqNN = (x, n) => { reqNum(x, n); if (x < 0) throw new Error(`参数 ${n} 不能小于 0`); return x; };
  const r = (x, n) => { if (!isNum(x)) return x; const f = n === undefined ? 1e4 : (POW10[n] || Math.pow(10, n)); return Math.round(x * f) / f; };
  const emptyLands = () => ({ crop: 0, forest: 0, grazing: 0, fishing: 0, built: 0, carbon: 0 });
  const sumLands = (a) => LANDS.reduce((sum, land) => sum + (isNum(a && a[land]) ? a[land] : 0), 0);
  const addLands = (a, b, k = 1) => Object.fromEntries(LANDS.map((land) => [land, (a && isNum(a[land]) ? a[land] : 0) + (b && isNum(b[land]) ? b[land] : 0) * k]));
  const roundLands = (a, n) => Object.fromEntries(LANDS.map((land) => [land, r(a && a[land], n)]));
  const clone = (x) => { if (x === null || typeof x !== 'object') return x; if (Array.isArray(x)) return x.map(clone); const out = {}; for (const key of Object.keys(x)) if (x[key] !== undefined) out[key] = clone(x[key]); return out; };
  return { LANDS, LAND5, LAND_META, LAND_NAMES, LAND_DISPLAY_NAMES, LAND_DEFINITIONS, isNum, reqNum, reqPos, reqNN, round: r, emptyLands, sumLands, addLands, roundLands, clone };
}));
