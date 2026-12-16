/* params 页面：mount 接收明确依赖，不读取其他页面 DOM。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../params.js'), require('../calc.js'), require('../cases.js'), require('../ui.js'), require('../store.js'), require('./helpers.js'));
  else { root.EF = root.EF || {}; root.EF.pages = root.EF.pages || {}; root.EF.pages.params = factory(root.EF.params, root.EF.calc, root.EF.cases, root.EF.ui, root.EF.store, root.EF.pageHelpers); }
}(typeof self !== 'undefined' ? self : this, function (P, C, K, U, ST, H) {
  'use strict';
  const { el, fmt, pct, icon } = U, clone = ST.clone;
  const { pageHead, EQF_OPTS, YF_OPTS, YIELD_OPTS, GRID_OPTS, OCEAN_OPTS, validOpt, snapshotTable, staleBanner, errSet, oneOf } = H;
  function create(deps = {}) {
    const saved = deps.saved || {}, store = deps.store, publish = deps.publish || (() => {}), prefs = deps.prefs || {}, savePrefs = deps.savePrefs || (() => {});

  function renderParams(page) {
    U.clear(page); const all = P.list(); let q = '', conf = 'all';
    const cntNode = el('p', { class: 'mini', 'aria-live': 'polite' }), box = el('div');
    const chips = [['all', '全部', all.length], ['high', '高', P.listByConfidence('high').length], ['medium', '中', P.listByConfidence('medium').length], ['low', '低', P.listByConfidence('low').length], ['missing', '未查到', P.listByConfidence('missing').length]];
    const chipBox = el('div', { class: 'filter-chips', role: 'group', 'aria-label': '按可信度筛选' }, chips.map(([k, lb, c]) => { const b = el('button', { type: 'button', class: 'filter-chip', 'aria-pressed': k === 'all' ? 'true' : 'false', 'data-confidence': k, onclick: () => { conf = k; [...chipBox.children].forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); draw(); } }, [el('span', { text: lb }), el('em', { text: String(c) })]); return b; }));
    const draw = () => {
      const nd = q.trim().toLowerCase(), rows = all.filter((e) => (conf === 'all' || e.confidence === conf) && (!nd || `${e.id} ${e.source} ${e.note} ${e.unit}`.toLowerCase().includes(nd)));
      cntNode.textContent = `显示 ${rows.length} / ${all.length} 项。高 ${chips[1][2]} · 中 ${chips[2][2]} · 低 ${chips[3][2]} · 未查到 ${chips[4][2]}。`;
      U.clear(box);
      box.appendChild(rows.length ? U.dataTable([{ label: '参数 ID' }, { label: '值', num: true }, { label: '单位' }, { label: '数据年' }, { label: '来源' }, { label: '可信度' }, { label: '备注' }], rows.map((e) => [e.id, e.value === null ? '未查到' : fmt(e.value, 4), e.unit, e.dataYear === null ? '—' : e.dataYear, e.url ? el('a', { href: e.url, target: '_blank', rel: 'noopener', text: e.source }) : e.source, U.badge(e.confidence), e.note]), { class: 'params-table', wrapClass: 'table-tall', label: '参数库' }) : U.emptyState('没有匹配的参数。换个关键词，或把可信度筛选改为“全部”。', 'database'));
    };
    const search = U.textField({ label: '搜索', placeholder: '参数名、来源或备注', leadingIcon: 'database', type: 'search', onChange: U.debounce((v) => { q = v; draw(); }, 150) });
    page.append(pageHead('参数库', `参数库（${all.length} 项）`, '每个参数带值、单位、数据年、来源链接与可信度；标“未查到”的参数不会被旧值冒充。'), U.card({ class: 'params-card' }, [el('div', { class: 'params-bar' }, [search.node, el('div', { class: 'field' }, [el('span', { class: 'field-label', text: '可信度' }), chipBox])]), cntNode, box]));
    draw();
  }

    return { mount: renderParams };
  }
  return { create };
}));