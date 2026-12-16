/* 页面共享展示辅助：不含计算公式和页面状态。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../params.js'), require('../calc.js'), require('../ui.js'));
  else { root.EF = root.EF || {}; root.EF.pageHelpers = factory(root.EF.params, root.EF.calc, root.EF.ui); }
}(typeof self !== 'undefined' ? self : this, function (P, C, U) {
  'use strict';
  const { el, fmt, icon } = U;
  const oneOf = (v, list, fb) => (list.includes(v) ? v : fb);
  const pageHead = (ey, title, lead, acts) => el('div', { class: 'page-head' }, [el('div', null, [el('p', { class: 'eyebrow', text: ey }), el('h2', { text: title }), lead ? el('p', { class: 'lead', text: lead }) : null]), acts ? el('div', { class: 'page-actions' }, acts) : null]);
  const EQF_OPTS = Object.entries(P.EQF_SETS).map(([id, s]) => [id, `${s.label}（${s.confidence === 'high' ? '高' : s.confidence === 'medium' ? '中' : '低'}）`]);
  const YF_OPTS = Object.entries(P.YF_SETS).map(([id, s]) => [id, s.label]), YIELD_OPTS = Object.entries(P.YIELD_SETS).map(([id, s]) => [id, s.label]);
  const GRID_OPTS = [['0.5306', '全国 0.5306（2023）'], ...Object.entries(P.PROVINCES).map(([k, v]) => [String(v), `${k} ${v}（2023）`])];
  const OCEAN_OPTS = [['account', '账户口径：海洋吸收 ÷ 化石排放（33.01%）'], ['anthro', '另一口径：海洋吸收 ÷ 人为排放（29.31%）']];
  const validOpt = (v, opts, fb) => (opts.some((o) => String(o[0]) === String(v)) ? v : fb);
  const snapshotTable = (ps) => (!ps || !ps.length ? null : U.disclosure(`参数快照（${ps.length} 项，随结果一并导出）`, 'database', [U.dataTable([{ label: '参数' }, { label: '值', num: true }, { label: '单位' }, { label: '数据年' }, { label: '来源' }, { label: '可信度' }], ps.map((p) => [p.id, p.value === null ? '未查到' : fmt(p.value, 4), p.unit, p.dataYear === null ? '—' : p.dataYear, p.url ? el('a', { href: p.url, target: '_blank', rel: 'noopener', text: p.source.slice(0, 40) + (p.source.length > 40 ? '…' : '') }) : p.source, U.badge(p.confidence)]), { label: '参数快照' })]));
  const staleBanner = (n) => (n ? U.notice('warn', '结果未更新', `请先修正 ${n} 处标红的输入；下方仍是上一次有效输入的结果。`) : null);
  const errSet = (errs, k, after) => (res) => { if (res.ok) delete errs[k]; else errs[k] = res.message; after(res); };


  return { pageHead, EQF_OPTS, YF_OPTS, YIELD_OPTS, GRID_OPTS, OCEAN_OPTS, validOpt, snapshotTable, staleBanner, errSet, oneOf };
}));