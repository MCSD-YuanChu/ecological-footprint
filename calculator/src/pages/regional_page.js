/* regional 页面：mount 接收明确依赖，不读取其他页面 DOM。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../params.js'), require('../calc.js'), require('../cases.js'), require('../ui.js'), require('../store.js'), require('./helpers.js'));
  else { root.EF = root.EF || {}; root.EF.pages = root.EF.pages || {}; root.EF.pages.regional = factory(root.EF.params, root.EF.calc, root.EF.cases, root.EF.ui, root.EF.store, root.EF.pageHelpers); }
}(typeof self !== 'undefined' ? self : this, function (P, C, K, U, ST, H) {
  'use strict';
  const { el, fmt, pct, icon } = U, clone = ST.clone;
  const { pageHead, EQF_OPTS, YF_OPTS, YIELD_OPTS, GRID_OPTS, OCEAN_OPTS, validOpt, snapshotTable, staleBanner, errSet, oneOf } = H;
  function create(deps = {}) {
    const saved = deps.saved || {}, store = deps.store, publish = deps.publish || (() => {}), prefs = deps.prefs || {}, savePrefs = deps.savePrefs || (() => {});

  // ================= 区域 =================
  const ROW_TPL = { product: 'grain', amount: null }, REGIONAL_DEF = { name: '', year: 2024, population: 100000, popType: '年末常住人口', bio: [{ product: 'grain', amount: null }, { product: 'vegetables', amount: null }, { product: 'meat', amount: null }], imports: [], exports: [], fuels: {}, electricity_kWh: null, gridFactor: 0.5306, boundary: 'terminal', builtUp_ha: null, areas: { crop: null, orchard: null, forest: null, grazing: null, fishing: null, built: null }, opts: { eqfSet: 'nfa-2026-derived', yfSet: 'china-2026-derived', yieldSet: 'fao-2024', oceanMode: 'account' } };
  let regional = (() => {
    const g = ST.mergeKnown(REGIONAL_DEF, saved.regional, { bio: ROW_TPL, imports: ROW_TPL, exports: ROW_TPL }), d = REGIONAL_DEF, pIds = new Set(P.PRODUCTS.map((x) => x.id)), fIds = new Set(P.FUELS.map((f) => f.id));
    for (const k of ['bio', 'imports', 'exports']) g[k] = g[k].filter((r) => pIds.has(r.product) && (r.amount === null || r.amount >= 0));
    for (const k in g.fuels) if (!fIds.has(k) || g.fuels[k] < 0) delete g.fuels[k];
    g.boundary = oneOf(g.boundary, ['primary', 'terminal'], d.boundary); g.opts.eqfSet = validOpt(g.opts.eqfSet, EQF_OPTS, d.opts.eqfSet); g.opts.yfSet = validOpt(g.opts.yfSet, YF_OPTS, d.opts.yfSet); g.opts.yieldSet = validOpt(g.opts.yieldSet, YIELD_OPTS, d.opts.yieldSet); g.opts.oceanMode = oneOf(g.opts.oceanMode, ['account', 'anthro'], d.opts.oceanMode);
    if (!(g.population > 0)) g.population = d.population;
    return g;
  })(), rErrors = {}, rLast = null, rCityValid = null, regionalScaleControl = null, regionalPeriodControl = null;
  const PRESETS = [
    ['载入三明 2020 转录数据', () => { const d = K.SANMING, f = { ...d.energy, otherkerosene: d.energy.kerosene }; delete f.kerosene; return { ...clone(REGIONAL_DEF), name: '三明市', year: 2020, population: d.population.census2020, popType: '年末常住人口（七普）', bio: d.bio.map((b) => ({ ...b })), fuels: f, electricity_kWh: d.electricity_kWh, gridFactor: P.value('elec.co2.福建'), boundary: 'primary', builtUp_ha: d.land.built, areas: { crop: d.land.crop, orchard: d.land.orchard, forest: d.land.forest, grazing: d.land.grazing, fishing: d.land.waterDerived, built: d.land.built }, opts: { eqfSet: 'legacy-1999', yfSet: 'italy-1999', yieldSet: 'legacy-1990s', oceanMode: 'account' } }; }],
    ['载入三明 2023 土地底表', () => { const d = K.SANMING2023; return { ...clone(REGIONAL_DEF), name: '三明市', year: 2023, population: d.population, popType: '2025 年末常住人口（跨年参照）', bio: [], builtUp_ha: d.areas.built, areas: { crop: d.areas.crop, orchard: d.areas.orchard, forest: d.areas.forest, grazing: d.areas.grazing, fishing: null, built: d.areas.built } }; }],
    ['清空', () => ({ ...clone(REGIONAL_DEF), bio: [{ product: 'grain', amount: null }] })]
  ];

  function renderRegional(page) {
    U.clear(page); rErrors = {};
    const g = regional, pane = el('div', { class: 'split-result', id: 'regional-result', tabindex: '-1', 'aria-live': 'polite' }), changed = () => refreshRegional(pane), restore = (snap) => {
      regional = snap;
      if ((prefs.regionalScale || 'city') === 'country') {
        const input = regionalInput(regional); C.regionalSensitivity(input, { ...regional.opts });
        rCityValid = { input: clone(input), opts: clone(regional.opts), draft: clone(regional) }; store.save('regional', regional);
      }
      renderRegional(page);
    };
    regionalScaleControl = U.segmented({ field: '空间尺度', value: prefs.regionalScale || 'city', options: [['person', '个人（区域人均）'], ['city', '城市'], ['country', '国家（中国 2023）']], onChange: (value) => { prefs.regionalScale = value; savePrefs(); syncRegionalLayout(); refreshRegional(pane, 'scale'); } });
    regionalPeriodControl = U.segmented({ field: '时间尺度', value: prefs.period || 'year', options: [['year', '年度'], ['day', '年平均日']], onChange: (value) => { prefs.period = value; savePrefs(); refreshRegional(pane, 'period'); } });
    const num = (obj, k, o) => U.numberField({ key: k, value: obj[k], optional: true, min: 0, debounceMs: 200, onChange: errSet(rErrors, (o.prefix || '') + k, (res) => { if (res.ok) obj[k] = res.value; changed(); }), ...o }).node;
    const prodOpts = P.PRODUCTS.map((x) => [x.id, `${x.name}（${x.unit}）`]);
    function rowList(list, key, addText) {
      const box = el('div', { class: 'row-list', 'data-list': key });
      const draw = () => {
        U.clear(box); for (const k in rErrors) if (k.startsWith(key + '.')) delete rErrors[k];
        if (!list.length) box.appendChild(el('p', { class: 'field-hint', text: '还没有数据行。' }));
        list.forEach((row, idx) => { const pr = U.selectField({ label: '产品', options: prodOpts, value: row.product, onChange: (v) => { row.product = v; changed(); } }), am = U.numberField({ label: '数量（kg 或 m³）', value: row.amount, optional: true, min: 0, placeholder: '数量（kg 或 m³）', debounceMs: 200, onChange: errSet(rErrors, `${key}.${idx}`, (res) => { if (res.ok) row.amount = res.value; changed(); }) }); box.appendChild(el('div', { class: 'row-item' }, [pr.node, am.node, U.button({ icon: 'trash', kind: 'ghost', class: 'btn-icon', ariaLabel: `删除第 ${idx + 1} 行`, onClick: () => { list.splice(idx, 1); draw(); changed(); } })])); });
        box.appendChild(U.button({ text: addText, icon: 'plus', kind: 'ghost', size: 'sm', onClick: () => { list.push({ product: 'grain', amount: null }); draw(); changed(); const ins = box.querySelectorAll('input'); if (ins.length) ins[ins.length - 1].focus(); } }));
      };
      draw(); return box;
    }
    const fuelRows = P.FUELS.map((f) => { const inp = U.numberField({ label: f.name, value: g.fuels[f.id], optional: true, min: 0, debounceMs: 200, onChange: errSet(rErrors, 'fuel.' + f.id, (res) => { if (res.ok) { if (res.value === null) delete g.fuels[f.id]; else g.fuels[f.id] = res.value; } changed(); }) }); inp.node.querySelector('.field-label').classList.add('sr-only'); return [el('div', null, [el('span', { class: 'cell-title', text: f.name }), el('small', { class: 'cell-sub', text: '单位：' + f.unit })]), inp.node, el('small', { class: 'cell-sub', text: `${f.ncvEntry.value === null ? '低位发热量未查到' : fmt(f.ncvEntry.value, 3) + ' GJ/' + f.unit} · ${fmt(f.ccEntry.value, 1)} tC/TJ · 氧化率 ${fmt(f.oxEntry.value, 2)}` })]; });
    const form = el('div', { class: 'split-form', id: 'regional-form' }, [
      U.section({ id: 'basic', title: '基本信息', sub: '名称、年份、人口与预置数据', icon: 'map', open: true }, [
        el('div', { class: 'row2' }, [U.textField({ label: '区域名称', value: g.name, onChange: (v) => { g.name = v; changed(); } }).node, num(g, 'year', { label: '核算年份', integer: true, min: 1900, max: 2100 })]),
        U.numberField({ key: 'population', label: '人口', unit: '人', value: g.population, minExclusive: 0, debounceMs: 200, hint: '一个数全用；' + g.popType, onChange: errSet(rErrors, 'population', (res) => { if (res.ok) g.population = res.value; changed(); }) }).node,
        U.segmented({ field: '人口口径', value: g.popType, options: [['年末常住人口', '年末常住人口'], ['年平均人口', '年平均人口'], ...(!['年末常住人口', '年平均人口'].includes(g.popType) ? [[g.popType, g.popType]] : [])], onChange: (v) => { g.popType = v; changed(); } }).node,
        el('div', { class: 'field' }, [el('span', { class: 'field-label', text: '预置数据' }), el('div', { class: 'page-actions' }, PRESETS.map(([lb, make]) => U.button({ text: lb, kind: 'ghost', size: 'sm', onClick: () => { const snap = Object.keys(rErrors).length && rCityValid ? clone(rCityValid.draft) : clone(regional); regional = make(); renderRegional(page); U.toast(`已${lb}。`, { action: { label: '撤销', run: () => restore(snap) } }); } }))), el('span', { class: 'field-hint', text: '载入或清空会覆盖当前输入，可在提示中撤销。' })])
      ]),
      U.section({ id: 'bio', title: '生物资源（产量或消费量）', sub: '空白行不参与计算，确认没有产量或消费量请填 0', icon: 'leaf', open: true }, [rowList(g.bio, 'bio', '添加一行')]),
      U.section({ id: 'trade', title: '调入 / 调出', sub: '提供后才给消费口径', icon: 'layers', open: g.imports.length > 0 || g.exports.length > 0 }, [el('h4', { class: 'subhead', text: '调入' }), rowList(g.imports, 'imports', '添加调入行'), el('h4', { class: 'subhead', text: '调出' }), rowList(g.exports, 'exports', '添加调出行')]),
      U.section({ id: 'energy', title: '能源', sub: '口径、电力与分品种燃料', icon: 'bolt', open: true }, [U.segmented({ field: '能源口径', value: g.boundary, options: [['primary', '一次能源口径'], ['terminal', '终端口径']], hint: '一次能源口径含发电用燃料，电力不再单计；终端口径只计终端化石燃料，电力按排放因子计。两者同时给会重复计算。', onChange: (v) => { g.boundary = v; changed(); } }).node, U.selectField({ label: '电网因子（kgCO₂/kWh）', options: GRID_OPTS, value: String(g.gridFactor), onChange: (v) => { g.gridFactor = parseFloat(v); changed(); } }).node, num(g, 'electricity_kWh', { label: '用电量', unit: 'kWh', hint: '终端口径必填；一次能源口径下会被忽略并提示' }), U.disclosure(`分品种燃料（${P.FUELS.length} 种，含未查到热值的品种）`, 'flame', [U.dataTable([{ label: '燃料' }, { label: '数量' }, { label: '热值 · 含碳量 · 氧化率' }], fuelRows, { class: 'fuel-table', label: '分品种燃料' })], Object.keys(g.fuels).length > 0)]),
      U.section({ id: 'land', title: '土地面积（hm²）', sub: '无该地类填 0，未知留空。耕地和园地分开填写。', icon: 'globe', open: true }, [el('div', { class: 'row3' }, [num(g.areas, 'crop', { label: '耕地', prefix: 'area.' }), num(g.areas, 'orchard', { label: '园地（并入耕地）', prefix: 'area.' }), num(g.areas, 'forest', { label: '林地', prefix: 'area.' })]), el('div', { class: 'row3' }, [num(g.areas, 'grazing', { label: '草地', prefix: 'area.' }), num(g.areas, 'fishing', { label: '水域（渔场/内陆水域）', prefix: 'area.' }), num(g.areas, 'built', { label: '建设用地（承载力）', prefix: 'area.' })]), num(g, 'builtUp_ha', { label: '建设用地（需求侧压占面积）', hint: '缺省时列为缺项，不填零' })]),
      U.section({ id: 'assumptions', title: '参数与假设', sub: '均衡因子、产量因子、单产、海洋吸收', icon: 'sliders' }, [['均衡因子集', EQF_OPTS, 'eqfSet'], ['产量因子集', YF_OPTS, 'yfSet', '选“账户隐含全球公顷/公顷”时不再乘均衡因子'], ['世界单产集', YIELD_OPTS, 'yieldSet'], ['海洋吸收份额口径', OCEAN_OPTS, 'oceanMode']].map(([lb, opts, k, hint]) => U.selectField({ label: lb, options: opts, value: g.opts[k], hint, onChange: (v) => { g.opts[k] = v; changed(); } }).node))
    ]);
    const layout = el('div', { class: 'split' }, [form, pane]);
    function syncRegionalLayout() { const country = (prefs.regionalScale || 'city') === 'country'; form.hidden = country; layout.className = country ? 'stack-col' : 'split'; }
    page.append(pageHead('区域', '个人—城市—国家生态足迹', '城市使用当前输入；国家使用内置中国 2023 账户。年平均日 = 年值 ÷ 365，缺项不填零。', [U.jumpButton(() => pane), regionalScaleControl.node, regionalPeriodControl.node]), layout);
    syncRegionalLayout();
    refreshRegional(pane);
  }
  const bcPerPerson = (res, land) => res.bc.percapita_by_land ? res.bc.percapita_by_land[land] : res.bc.gha_by_land[land] === null ? null : res.bc.gha_by_land[land] / res.population;
  function landNotice(res, period) {
    const names = res.bc.missing.map(key => key === 'areas.orchard' ? '园地' : C.LAND_NAMES[key.slice(6)]);
    const subtotal = res.bc.known_gha === null ? '' : `已知地类小计 ${fmt(EF.core.scale.valueForPeriod(res.bc.known_gha, period), period === 'day' ? 8 : 2)} gha/${period === 'day' ? '日' : '年'}。`;
    return U.notice('warn', '土地面积不完整', `缺少${names.join('、')}面积。${subtotal}暂不计算总承载力和赤字。无该地类请填 0。`);
  }
  function appendRegionalNotices(node, res, period) {
    if (res.bc.missing.length) node.appendChild(landNotice(res, period));
    const labels = { bio: '生物资源数量', fuels: '一次能源用量', electricity: '终端用电量', builtUp_ha: '建设用地压占面积' };
    const missing = res.ef_production.missing.map(k => labels[k] || k);
    if (missing.length) node.appendChild(U.notice('warn', '生产足迹仅为已知项小计', `缺少${missing.join('、')}，暂不判断赤字或盈余。`));
  }
 const regionalRows = rows => rows.filter(b => b.amount !== null).map(b => ({ ...b }));
  const regionalInput = (g) => ({ name: g.name, year: g.year, population: g.population, popType: g.popType,
    bio: regionalRows(g.bio), bioImports: regionalRows(g.imports), bioExports: regionalRows(g.exports),
    energy: { fuels: { ...g.fuels }, electricity_kWh: g.electricity_kWh, gridFactor: g.gridFactor, boundary: g.boundary },
    builtUp_ha: g.builtUp_ha, areas: { ...g.areas } });
  function renderCountryResult(pane, res, period) {
    const view = EF.core.scale.present(res, period), display = view.display, unit = period === 'day' ? 'gha/人·日' : 'gha/人·年', periodValue = (value) => EF.core.scale.valueForPeriod(value, period), pressure = res.pressure;
    const perLand = (side, land) => side && side.percapita_by_land ? side.percapita_by_land[land] : null;
    const production = display.ef_production, consumption = display.ef_consumption, biocapacity = display.bc;
    pane.append(
      U.card({ title: '国家结果：中国（2023）', sub: 'NEFBA 2026 内置账户；国家压力默认使用消费口径', icon: 'map' }, [U.kpiGrid([{ k: '人均生产足迹', v: fmt(production.per_capita, period === 'day' ? 8 : 4), u: unit }, { k: '人均消费足迹', v: consumption ? fmt(consumption.per_capita, period === 'day' ? 8 : 4) : '—', u: unit }, { k: '人均承载力', v: fmt(biocapacity.per_capita, period === 'day' ? 8 : 4), u: unit }, { k: '压力倍数（消费 EF/BC）', v: fmt(pressure.pressure_ratio, 2), u: '需求 ÷ 承载力', tone: 'blue' }, { k: '消费口径赤字/盈余', v: fmt(periodValue(pressure.deficit_per_capita), period === 'day' ? 8 : 4), u: unit, tone: pressure.deficit_per_capita === null ? '' : pressure.deficit_per_capita > 0 ? 'bad' : 'ok' }]), el('p', { class: 'compare-note', text: view.presentation.label + '仅作展示转换；人口、比例和年度 canonical 结果不重复折算。' })]),
      U.card({ title: '六类供需（人均）', sub: '需求六类；承载力五类，碳吸收地供给不适用', icon: 'layers' }, [U.dataTable([{ label: '地类' }, { label: '生产足迹', num: true }, { label: '消费足迹', num: true }, { label: '承载力', num: true }], C.LANDS.map((land) => [C.LAND_DISPLAY_NAMES[land], fmt(perLand(production, land), period === 'day' ? 8 : 5), consumption ? fmt(perLand(consumption, land), period === 'day' ? 8 : 5) : '—', land === 'carbon' ? '不适用' : fmt(perLand(biocapacity, land), period === 'day' ? 8 : 5)]), { class: 'six-land-table', label: '国家六类供需' }), el('p', { class: 'compare-note', text: '森林承载力可服务林产品或碳吸收，但只计一次；碳吸收需求没有独立的碳吸收地供给。' })]),
      U.card({ title: '环境压力与账户核验', icon: 'globe' }, [U.kpiGrid([{ k: '碳足迹占比（生产）', v: pct(res.carbon_share), u: '碳吸收需求 ÷ 生产需求' }, { k: '消费口径碳占比', v: pct(pressure.carbon_share), u: '消费碳吸收 ÷ 消费总需求' }, { k: '人口', v: res.population.toLocaleString('zh-CN'), u: '人（不随日值换算）' }]), el('p', { class: 'compare-note', text: `公布值：生产 ${res.account.published.production_per_capita}、消费 ${res.account.published.consumption_per_capita}、承载力 ${res.account.published.biocap_per_capita} gha/人；完整分项和：生产 ${res.account.componentSums.production_per_capita}、消费 ${res.account.componentSums.consumption_per_capita}、承载力 ${res.account.componentSums.biocap_per_capita}。差异为账户舍入，不强行改平。` }), el('a', { href: res.account.url, target: '_blank', rel: 'noopener', text: '查看 NEFBA 2026 官方账户工作簿 ↗' })]),
      U.card({ title: '后续经济扩展接口（本轮不计算）', icon: 'layers' }, [el('p', { text: '万元 GDP 生态足迹、产业利用率和产业结构优化需要独立 GDP、价格年、产业活动量与来源数据；本轮只保留账户/指标服务接口，不用假设值推导经济结论。' })])
    );
    if (res.warnings.length) pane.appendChild(U.notice('warn', '口径与限制', res.warnings));
    if (res.coverage.missing.length) pane.appendChild(U.notice('bad', '账户缺项（未用 0 或旧值填充）', res.coverage.missing));
    if (res.account.documents) pane.appendChild(U.disclosure('权威定义与版本来源', 'book', [el('ul', null, res.account.documents.map((item) => el('li', null, [el('a', { href: item.url, target: '_blank', rel: 'noopener', text: item.title + ' ↗' })])))]));
    pane.appendChild(snapshotTable(res.params) || el('span', { hidden: true }));
  }
  function publishCountry(period) {
    const result = EF.core.national.nationalAccount({ country: 'china', year: 2023 }), input = { scale: 'country', country: 'china', year: 2023 };
    result.pressure = EF.core.pressure.forRegional(result); result.presentation = { period };
    rLast = { res: result, sens: null, input, error: null }; publish('regional', result, input);
  }
  function publishCity(evaluation, input, scale, period) {
    const result = evaluation.base; result.scale = scale;
    if (scale === 'person') {
      result.pressure = EF.core.pressure.calculate({ efGha: result.ef_production.missing.length ? null : result.ef_production.per_capita, bcGha: P.value('acct.world.2025.biocap_percapita'), carbonGha: result.ef_production.missing.length ? null : result.ef_production.gha_by_land.carbon / result.population, population: 1, basis: 'person', reference: '世界人均生物承载力（2025 估计）' });
      result.scale_note = '个人视图是当前城市生产足迹的人均归一化，不是个人研究版问卷，也不代表本地完整消费足迹。';
    } else result.pressure = EF.core.pressure.forRegional(result, 'production');
    result.presentation = { period }; rLast = { res: result, sens: scale === 'city' ? evaluation : null, input, error: null }; publish('regional', result, input);
  }
  function refreshRegional(pane, mode = 'draft') {
    const n = Object.keys(rErrors).length, g = regional, requestedScale = prefs.regionalScale || 'city', requestedPeriod = prefs.period || 'year';
    if (mode === 'period') {
      if (regionalScaleControl) regionalScaleControl.setValue(requestedScale); if (regionalPeriodControl) regionalPeriodControl.setValue(requestedPeriod);
      if (rLast && rLast.res) { rLast.res.presentation = { period: requestedPeriod }; publish('regional', rLast.res, rLast.input); }
    } else if (requestedScale === 'country' && (mode === 'scale' || !n)) {
      try { publishCountry(requestedPeriod); } catch (e) { rLast = { res: rLast && rLast.res, sens: rLast && rLast.sens, input: rLast && rLast.input, error: e.message }; }
    } else if (mode === 'scale' || !n) {
      try {
        let evaluation = null, publishedInput = null, commitDraft = false;
        if (mode === 'scale' && rCityValid) { publishedInput = clone(rCityValid.input); evaluation = C.regionalSensitivity(publishedInput, clone(rCityValid.opts)); }
        else if (!n) {
          publishedInput = regionalInput(g);
          evaluation = C.regionalSensitivity(publishedInput, { ...g.opts }); commitDraft = true;
        }
        if (evaluation) {
          publishCity(evaluation, publishedInput, requestedScale, requestedPeriod);
          if (commitDraft) { rCityValid = { input: clone(publishedInput), opts: clone(g.opts), draft: clone(regional) }; store.save('regional', regional); }
        } else if (mode === 'scale') { rLast = { res: null, sens: null, input: null, error: '尚无完整有效的城市输入，请先修正标红字段。' }; publish('regional', null, null); }
      } catch (e) { rLast = { res: rLast && rLast.res, sens: rLast && rLast.sens, input: rLast && rLast.input, error: e.message }; }
    }
    U.clear(pane); if (n && requestedScale !== 'country') pane.appendChild(staleBanner(n)); if (rLast && rLast.error) pane.appendChild(U.notice('bad', '计算出错', rLast.error));
    if (!rLast || !rLast.res) return;
    const res = rLast.res, scale = res.scale || requestedScale, period = res.presentation && res.presentation.period === 'day' ? 'day' : 'year';
    if (scale === 'country') { renderCountryResult(pane, res, period); return; }
    const sens = rLast.sens, ef = res.ef_production, def = res.deficit_per_capita_deducted, view = EF.core.scale.present(res, period), unit = period === 'day' ? 'gha/人·日' : 'gha/人·年', periodValue = (value) => EF.core.scale.valueForPeriod(value, period), pressure = res.pressure;
    const maxL = Math.max(0, ...C.LANDS.flatMap((l) => [ef.gha_by_land[l] / res.population, bcPerPerson(res, l) ?? 0]));
    const line = (v, cls) => v === null || v === undefined ? el('em', { text: '—' }) : el('div', { class: 'dual-line' }, [el('div', { class: 'bar-track' }, [el('div', { class: 'bar-fill ' + cls, style: `width:${(maxL > 0 ? Math.min(100, v / maxL * 100) : 0).toFixed(2)}%` })]), el('em', { text: fmt(periodValue(v), period === 'day' ? 8 : 4) })]);
    pane.append(
      U.card({ title: scale === 'person' ? '个人结果（当前区域人均）' : `区域结果${res.name ? '：' + res.name : ''}${res.year ? `（${res.year} 年）` : ''}`, icon: 'map' }, [U.kpiGrid([{ k: ef.missing.length ? '人均生产足迹（已知项小计）' : '人均生态足迹（生产口径）', v: fmt(periodValue(ef.per_capita), period === 'day' ? 8 : 3), u: unit }, { k: '人均承载力（不扣 12%）', v: fmt(periodValue(res.bc.per_capita), period === 'day' ? 8 : 3), u: unit, tone: res.bc.gha === null ? '' : 'ok' }, { k: '人均承载力（扣 12%）', v: fmt(periodValue(res.bc.per_capita_deducted), period === 'day' ? 8 : 3), u: unit, tone: res.bc.gha === null ? '' : 'ok' }, { k: '人均赤字（扣 12%）', v: fmt(periodValue(def), period === 'day' ? 8 : 3), u: def === null ? (res.bc.missing.length ? '面积待补' : '需求待补') : def > 0 ? unit + ' · 生态赤字' : def < 0 ? unit + ' · 盈余' : unit + ' · 平衡', tone: def === null ? '' : def > 0 ? 'bad' : 'ok' }, { k: '碳吸收地占足迹', v: pct(res.carbon_share), u: '碳 vs 非碳', tone: 'blue' }]), el('div', { style: 'margin-top:.75rem' }, [scale === 'person' ? U.notice('info', '个人尺度边界', res.scale_note) : null, res.ef_consumption ? U.notice('info', null, `消费口径人均足迹${ef.missing.length ? '（已知项小计）' : ''} ${fmt(periodValue(res.ef_consumption.per_capita), period === 'day' ? 8 : 3)} ${unit}（= 生产 + 调入 − 调出，只调整了生物资源项）。`) : el('p', { class: 'compare-note', text: '未提供调入调出数据，仅给生产口径。' }), el('p', { class: 'compare-note', text: view.presentation.label + '只改变展示单位，不改变年度结果。' })])]),
      U.card({ title: '分地类（人均 ' + unit + '）', sub: '同一刻度下比较足迹与承载力；碳吸收地供给不适用', icon: 'layers', aside: el('div', { class: 'legend-inline' }, [el('span', null, [el('span', { class: 'dot c-carbon' }), '足迹']), el('span', null, [el('span', { class: 'dot c-bc' }), '承载力'])]) }, [el('div', { class: 'dual-bars' }, C.LANDS.map((l) => el('div', { class: 'dual-row' }, [el('span', { text: C.LAND_DISPLAY_NAMES[l] }), line(ef.gha_by_land[l] / res.population, 'c-carbon'), line(bcPerPerson(res, l), 'c-bc')]))), U.disclosure('分地类数值表', 'database', [U.dataTable([{ label: '地类' }, { label: '足迹（' + unit + '）', num: true }, { label: '承载力（' + unit + '）', num: true }], C.LANDS.map((l) => [C.LAND_DISPLAY_NAMES[l], fmt(periodValue(ef.gha_by_land[l] / res.population), period === 'day' ? 8 : 4), l === 'carbon' ? '不适用' : fmt(periodValue(bcPerPerson(res, l)), period === 'day' ? 8 : 4)]), { label: '分地类' })])]),
      U.card({ title: '碳', icon: 'flame' }, [U.dataTable([{ label: '项目' }, { label: '数值', num: true }, { label: '说明' }], [['CO₂ 排放量（吨/' + (period === 'day' ? '日' : '年') + '）', fmt(periodValue(res.carbon.co2_t), period === 'day' ? 8 : 1), '按分品种燃料与电力'], ['K（gha·年/tCO₂）', fmt(res.carbon.K, 4), `区间 ${fmt(res.carbon.K_low, 4)}—${fmt(res.carbon.K_high, 4)}（只传播森林固碳率）`], ['碳吸收地（gha/' + (period === 'day' ? '日' : '年') + '）', fmt(periodValue(res.carbon.gha), period === 'day' ? 8 : 1), `区间 ${fmt(periodValue(res.carbon.gha_low), period === 'day' ? 8 : 1)}—${fmt(periodValue(res.carbon.gha_high), period === 'day' ? 8 : 1)}（只传播森林固碳率）`]], { label: '碳' })])
    );
    pane.appendChild(U.card({ title: '环境压力（可追溯指标）', sub: pressure.reference + '；不合成主观评分', icon: 'globe' }, [U.kpiGrid([{ k: '压力倍数（EF/BC）', v: fmt(pressure.pressure_ratio, 2), u: '需求 ÷ 承载力' }, { k: pressure.deficit_per_capita === null ? '供需差额（待补数据）' : '生态赤字/盈余', v: fmt(periodValue(pressure.deficit_per_capita), period === 'day' ? 8 : 4), u: unit }, { k: '碳足迹占比', v: pct(pressure.carbon_share), u: '碳吸收需求 ÷ 总需求', tone: 'blue' }]), el('p', { class: 'compare-note', text: pressure.note + (scale === 'person' ? ' 个人视图使用世界人均承载力参照，不等同于本地生态赤字。' : '') })]));
    if (res.warnings.length) pane.appendChild(U.notice('warn', '提示', res.warnings));
    appendRegionalNotices(pane, res, period);
    if (sens) pane.appendChild(U.card({ title: '敏感性分析（人均 ' + unit + '）', sub: def === null ? '供需数据补齐后显示各情景的赤字' : '比较各情景的赤字符号是否一致', icon: 'sliders' }, [U.dataTable([{ label: '情景' }, { label: '足迹', num: true }, { label: '承载力', num: true }, { label: '承载力扣 12%', num: true }, { label: '赤字（扣 12%）', num: true }, { label: '碳占比', num: true }], sens.rows.map((w) => [w.label, fmt(periodValue(w.ef_per_capita), period === 'day' ? 8 : 3), fmt(periodValue(w.bc_per_capita), period === 'day' ? 8 : 3), fmt(periodValue(w.bc_deducted), period === 'day' ? 8 : 3), fmt(periodValue(w.deficit), period === 'day' ? 8 : 3), pct(w.carbon_share)]), { label: '敏感性分析' }), el('p', { class: 'compare-note', style: 'margin-top:.75rem', text: '碳吸收地的不确定性来自森林固碳率 0.73 ± 0.37。' })]));
    pane.append(
      U.disclosure('能源分品种（活动量为年度）', 'bolt', [U.dataTable([{ label: '燃料' }, { label: '数量（年）', num: true }, { label: '单位' }, { label: 'tCO₂/' + (period === 'day' ? '日' : '年'), num: true }, { label: '低位发热量' }, { label: '含碳量' }, { label: '氧化率' }], [...res.energy_detail.byFuel.map((f) => [f.name, fmt(f.amount, 2), f.unit, f.co2_t === null ? '缺 ' + f.missing : fmt(periodValue(f.co2_t), period === 'day' ? 8 : 1), f.ncv === null ? '未查到' : fmt(f.ncv, 3), fmt(f.cc, 1), fmt(f.ox, 2)]), ...(res.energy_detail.electricity ? [['电力', fmt(res.energy_detail.electricity.kWh, 0), 'kWh', fmt(periodValue(res.energy_detail.electricity.co2_t), period === 'day' ? 8 : 1), '—', '—', '因子 ' + res.energy_detail.electricity.gridFactor]] : [])], { label: '能源分品种' })]),
      U.disclosure('生物资源分项（活动量与单产为年度）', 'leaf', [res.bio_items.length ? U.dataTable([{ label: '产品' }, { label: '数量（年）', num: true }, { label: '单产或折算值', num: true }, { label: '地类' }, { label: 'gha/' + (period === 'day' ? '日' : '年'), num: true }], res.bio_items.map((it) => [it.name, `${fmt(it.amount, 1)} ${it.unit}`, fmt(it.yield, 1) + (it.yieldFallback ? '（旧值）' : it.product === 'sugar' && res.yieldSet === 'fao-2024' ? '（估算）' : ''), C.LAND_NAMES[it.land], fmt(periodValue(it.gha), period === 'day' ? 8 : 1)]), { label: '生物资源分项' }) : U.emptyState('没有填写生物资源数量。', 'leaf')]),
      snapshotTable(res.params) || el('span', { hidden: true })
    );
  }


    return { mount: renderRegional, refresh: () => { const pane = document.getElementById('regional-result'); if (pane) refreshRegional(pane, 'period'); } };
  }
  return { create };
}));
