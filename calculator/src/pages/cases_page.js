/* cases 页面：mount 接收明确依赖，不读取其他页面 DOM。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../params.js'), require('../calc.js'), require('../cases.js'), require('../ui.js'), require('../store.js'), require('./helpers.js'));
  else { root.EF = root.EF || {}; root.EF.pages = root.EF.pages || {}; root.EF.pages.cases = factory(root.EF.params, root.EF.calc, root.EF.cases, root.EF.ui, root.EF.store, root.EF.pageHelpers); }
}(typeof self !== 'undefined' ? self : this, function (P, C, K, U, ST, H) {
  'use strict';
  const { el, fmt, pct, icon } = U, clone = ST.clone;
  const { pageHead, EQF_OPTS, YF_OPTS, YIELD_OPTS, GRID_OPTS, OCEAN_OPTS, validOpt, snapshotTable, staleBanner, errSet, oneOf } = H;
  function create(deps = {}) {
    const saved = deps.saved || {}, store = deps.store, publish = deps.publish || (() => {}), prefs = deps.prefs || {}, savePrefs = deps.savePrefs || (() => {});

  function caseBiocapacity(res) {
    const bc = res.biocapacity;
    return el('div', { class: 'stack-col' }, [
      el('h4', { text: '生物承载力（2026 版参数）' }),
      U.dataTable([{ label: '地类' }, { label: 'gha', num: true }], C.LANDS.map(l => [C.LAND_NAMES[l], fmt(bc.gha_by_land[l], 4)]), { label: '生物承载力' }),
      el('p', { text: `已知地类承载力小计 ${fmt(bc.known_gha, 2)} gha。` }), U.notice('warn', null, res.note)
    ]);
  }
  function casePrimary2003(data) {
    const proxy = data.production_proxy, paper = data.paper_consumption, lands = ['crop', 'grazing', 'fishing'];
    return el('div', { class: 'stack-col' }, [
      U.card({ title: '长汀 2003 · 官方生产量分项复算（生产口径）', icon: 'layers' }, [
        U.notice('warn', '生产量不是消费量', data.notes.join(' ')),
        U.dataTable([{ label: '地类' }, { label: '生产侧已知值（gha/人）', num: true }], lands.map((land) => [C.LAND_NAMES[land], fmt(proxy.by_land[land], 4)]), { label: '长汀 2003 官方生产量分项复算' }),
        el('p', { text: `生产侧三类已知项小计 ${fmt(proxy.known_subtotal, 4)} gha/人；油料等缺项不补零，不输出完整生产或消费总 EF。` }),
        el('p', { class: 'mini', text: `缺项：${proxy.missing.join('、')}。${proxy.crop_items.oil.missing_reason}` })
      ]),
      U.card({ title: '论文表 3 · 消费口径刊载值（独立资料）', icon: 'document' }, [
        U.dataTable([{ label: '地类' }, { label: '论文刊载（gha/人）', num: true }], lands.map((land) => [C.LAND_NAMES[land], fmt(paper.by_land[land], 4)]), { label: '长汀 2003 论文消费口径刊载值' }),
        el('p', { text: `论文对应三类小计 ${fmt(paper.known_subtotal, 4)} gha/人。${paper.source} 两类账户不计算差值，也不据此判断论文误差。` })
      ])
    ]);
  }
  const CASE_YEARS = { fujian2006_2010: K.FUJIAN.years, changting2000_2005: K.CHANGTING.years };
  function renderCases(page) {
    U.clear(page); const ids = K.list(), picker = el('div', { class: 'case-grid', role: 'group', 'aria-label': '选择算例' }), yearBox = el('div'), out = el('div', { class: 'stack-col', id: 'case-result', 'aria-live': 'polite' });
    if (!ids.some((c) => c.id === prefs.caseId)) prefs.caseId = ids[0].id;
    const met = (lb, v, d) => el('div', { class: 'metric' }, [el('small', { text: lb }), el('strong', { text: fmt(v, d) })]);
    ids.forEach((c) => picker.appendChild(el('button', { type: 'button', class: 'case-card', 'aria-pressed': 'false', 'data-case': c.id, onclick: () => { prefs.caseId = c.id; savePrefs(); draw(); } }, [el('strong', { text: c.title }), el('small', { text: c.source }), el('span', { class: 'badge ' + (c.hasSteps ? 'badge-medium' : 'badge-low'), text: c.hasSteps ? '原表与情景' : '已知地类小计' })])));
    function draw() {
      [...picker.children].forEach((b) => { const on = b.getAttribute('data-case') === prefs.caseId; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.classList.toggle('is-selected', on); });
      U.clear(yearBox);
      const yrs = CASE_YEARS[prefs.caseId], year = yrs ? (yrs.includes(prefs.caseYears[prefs.caseId]) ? prefs.caseYears[prefs.caseId] : yrs[yrs.length - 1]) : undefined;
      if (yrs) yearBox.appendChild(U.segmented({ field: '年份', value: year, options: yrs.map((y) => [y, y + ' 年']), onChange: (v) => { prefs.caseYears[prefs.caseId] = Number(v); savePrefs(); draw(); } }).node);
      const res = K.reproduce(prefs.caseId, { year }); U.clear(out);
      out.appendChild(U.card({ title: res.meta.title, sub: '来源：' + res.meta.source, icon: 'book' }, [
        res.evidence ? U.notice('info', '已核对期刊原表', res.evidence) : null,
        res.comparison ? U.notice('info', '三明统计年鉴 2021 对照', [`论文表 2 刊载鲜蛋 70,093.91 吨、肉禽类 34,514.41 吨。年鉴表 5-15 禽类 24.35、蛋类及蛋制品 11.99 kg/人，与论文两行对应相反。只调整这两项，人均生物资源足迹从 ${fmt(res.comparison.original_bio, 4)} 变为 ${fmt(res.comparison.adjusted_bio, 4)} gha。`, '表 9-9 规上工业用电 104.4539 亿千瓦时，天然气 2100 万立方米。表 3 的电力与天然气单位仍有歧义。']) : null,
        res.primary2003 ? casePrimary2003(res.primary2003) : null,
        res.steps.length ? el('ol', { class: 'timeline' }, res.steps.map((s, i) => el('li', { class: 'tl-step' }, [el('span', { class: 'tl-dot', text: String(i) }), el('div', { class: 'tl-body' }, [el('h4', { text: s.label }), el('p', { text: s.why }), el('div', { class: 'tl-metrics' }, [met('人均足迹', s.ef_per_capita, 4), met('承载力', s.bc_per_capita, 4), met('扣 12%', s.bc_deducted, 4), met('赤字（扣 12%）', s.deficit_deducted, 4)]), s.notes && s.notes.length ? el('ul', null, s.notes.map((n) => el('li', { text: n }))) : null])]))) : null,
        res.biocapacity ? caseBiocapacity(res) : null
      ]));
      if (res.series) out.appendChild(U.card({ title: '五年序列（人均 gha）', icon: 'layers' }, [U.dataTable([{ label: '年份' }, { label: '人口' }, { label: '表 1 足迹', num: true }, { label: '足迹分项和', num: true }, { label: '表 2 承载力', num: true }, { label: '承载力分项和', num: true }, { label: '表 3 赤字', num: true }, { label: '按可利用承载力的赤字', num: true }, { label: '单项替代 EF', num: true }, { label: '双项替代 EF', num: true }, { label: '双项替代 BC', num: true }, { label: '水域（原文）', num: true }, { label: '水域（15.1 kg 示意）', num: true }], res.series.map((r) => [r.year, r.population, fmt(r.ef_paper_table, 4), fmt(r.ef_paper, 4), fmt(r.bc_paper_table, 5), fmt(r.bc_paper, 5), fmt(r.deficit_paper_table, 5), fmt(r.deficit_from_available, 5), fmt(r.ef_fossil_fix, 4), fmt(r.ef_full_fix, 4), fmt(r.bc_full_fix, 5), fmt(r.water_paper, 4), fmt(r.water_consumption_15_1kg, 4)]), { label: '五年序列' })]));
      publish('case', res, { id: prefs.caseId, year: year === undefined ? null : year });
    }
    page.append(pageHead('算例复现', '三篇论文的期刊原表与分步复算', '保留历史输入，按步骤对照统计年鉴和不同计算假设。'), el('div', { class: 'stack-col' }, [picker, yearBox, out]));
    draw();
  }

    return { mount: renderCases };
  }
  return { create };
}));
