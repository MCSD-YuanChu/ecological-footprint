/* personal 页面：mount 接收明确依赖，不读取其他页面 DOM。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../params.js'), require('../calc.js'), require('../cases.js'), require('../ui.js'), require('../store.js'), require('./helpers.js'));
  else { root.EF = root.EF || {}; root.EF.pages = root.EF.pages || {}; root.EF.pages.personal = factory(root.EF.params, root.EF.calc, root.EF.cases, root.EF.ui, root.EF.store, root.EF.pageHelpers); }
}(typeof self !== 'undefined' ? self : this, function (P, C, K, U, ST, H) {
  'use strict';
  const { el, fmt, pct, icon } = U, clone = ST.clone;
  const { pageHead, EQF_OPTS, YF_OPTS, YIELD_OPTS, GRID_OPTS, OCEAN_OPTS, validOpt, snapshotTable, staleBanner, errSet, oneOf } = H;
  function create(deps = {}) {
    const saved = deps.saved || {}, store = deps.store, publish = deps.publish || (() => {}), prefs = deps.prefs || {}, savePrefs = deps.savePrefs || (() => {});

  // ================= 个人研究版 =================
  const PERSONAL_DEF = { area: 'national', householdSize: 2.52, answers: { meat: 1, animal: 1, plant: 1 }, quick: { electricity: 1, goods: 1 }, electricityMode: 'quick', housing: { electricity_kWh: null, naturalGas_m3: null, lpg_kg: null, coal_kg: null }, transport: { car_km: null, car_type: 'gasoline', car_l_per100km: 7.5, ev_kWh: null, bus_pkm: null, rail_pkm: null, hsr_pkm: null, air_pkm: null }, foodMode: 'quick', amounts: {}, opts: { eqfSet: 'nfa-2026-derived', yieldSet: 'fao-2024', oceanMode: 'account', gridFactor: 0.5306, scalableShare: 0.5 } };
  let personal = (() => {
    const p = ST.mergeKnown(PERSONAL_DEF, saved.personal), d = PERSONAL_DEF;
    p.area = oneOf(p.area, ['national', 'urban', 'rural'], d.area); p.electricityMode = oneOf(p.electricityMode, ['quick', 'actual'], d.electricityMode); p.foodMode = oneOf(p.foodMode, ['quick', 'detailed'], d.foodMode); p.transport.car_type = oneOf(p.transport.car_type, ['gasoline', 'diesel', 'ev'], d.transport.car_type);
    p.opts.eqfSet = validOpt(p.opts.eqfSet, EQF_OPTS, d.opts.eqfSet); p.opts.yieldSet = validOpt(p.opts.yieldSet, YIELD_OPTS, d.opts.yieldSet); p.opts.oceanMode = oneOf(p.opts.oceanMode, ['account', 'anthro'], d.opts.oceanMode);
    if (!GRID_OPTS.some((o) => Number(o[0]) === p.opts.gridFactor)) p.opts.gridFactor = d.opts.gridFactor;
    for (const k of ['meat', 'animal', 'plant']) if (!C.QUICK[k].options.some((o) => o[1] === p.answers[k])) p.answers[k] = 1;
    for (const k of ['electricity', 'goods']) if (!C.QUICK[k].options.some((o) => o[1] === p.quick[k])) p.quick[k] = 1;
    const okP = new Set(P.PRODUCTS.filter((x) => x.baseline).map((x) => x.id));
    for (const k in p.amounts) if (!okP.has(k) || p.amounts[k] < 0) delete p.amounts[k];
    if (!(p.householdSize > 0 && p.householdSize <= 30)) p.householdSize = d.householdSize;
    if (!(p.opts.scalableShare >= 0 && p.opts.scalableShare <= 1)) p.opts.scalableShare = d.opts.scalableShare;
    return p;
  })(), pErrors = {}, pLast = null, pValidDraft = null, personalPeriodControl = null;

  function renderPersonal(page) {
    U.clear(page); pErrors = {};
    const p = personal, pane = el('div', { class: 'split-result', id: 'personal-result', tabindex: '-1', 'aria-live': 'polite' }), changed = () => refreshPersonal(pane);
    personalPeriodControl = U.segmented({ field: '时间尺度', value: prefs.period || 'year', options: [['year', '年度'], ['day', '年平均日']], onChange: (value) => { prefs.period = value; savePrefs(); refreshPersonal(pane, false); } });
    const num = (obj, k, o) => U.numberField({ key: k, value: obj[k], optional: true, min: 0, debounceMs: 150, onChange: errSet(pErrors, k + (o.errKey || ''), (res) => { if (res.ok) obj[k] = res.value; changed(); }), ...o }).node;
    const qSel = (st, k, hint) => { const q = C.QUICK[k]; return U.selectField({ key: k, label: q.label, hint, options: q.options.map((o) => [String(o[1]), o[0]]), value: String(st[k]), onChange: (v) => { st[k] = parseFloat(v); changed(); } }).node; };
    const grp = (kids, vis) => el('div', { class: 'stack-col', hidden: !vis }, kids), foodBody = el('tbody'), foodFields = new Map();
    const drawFood = () => {
      if (!foodFields.size) U.clear(foodBody);
      P.PRODUCTS.filter((x) => x.baseline).forEach((pr) => {
        const baseline = pr.baseline[p.area] ?? pr.baseline.national, existing = foodFields.get(pr.id);
        if (existing) { existing.field.input.placeholder = String(baseline); existing.baselineCell.textContent = fmt(baseline, 1); return; }
        const field = U.numberField({ key: 'food-' + pr.id, label: pr.name, value: p.amounts[pr.id], optional: true, min: 0, placeholder: String(baseline), debounceMs: 150, onChange: errSet(pErrors, 'food.' + pr.id, (res) => { if (res.ok) { if (res.value === null) delete p.amounts[pr.id]; else p.amounts[pr.id] = res.value; } changed(); }) });
        field.node.querySelector('.field-label').classList.add('sr-only');
        const baselineCell = el('td', { class: 'num', text: fmt(baseline, 1) }); foodFields.set(pr.id, { field, baselineCell });
        foodBody.appendChild(el('tr', { 'data-product': pr.name }, [el('th', { scope: 'row' }, [el('span', { class: 'cell-title', text: pr.name }), pr.parts ? el('small', { class: 'cell-sub', text: pr.parts }) : null]), el('td', null, [field.node]), baselineCell]));
      });
    };
    drawFood();
    const qFood = grp([qSel(p.answers, 'meat'), qSel(p.answers, 'animal'), qSel(p.answers, 'plant')], p.foodMode === 'quick'), dFood = grp([U.notice('info', null, '填了实际数量的食品覆盖快速问卷；留空的食品按基线（占位数字）计算。'), el('div', { class: 'table-wrap' }, [el('table', { class: 'table food-table' }, [el('thead', null, [el('tr', null, [el('th', { text: '食物与构成' }), el('th', { text: '实际数量（kg/人·年）' }), el('th', { class: 'num', text: '基线' })])]), foodBody])])], p.foodMode === 'detailed');
    const eQuick = grp([qSel(p.quick, 'electricity')], p.electricityMode === 'quick'), eAct = grp([num(p.housing, 'electricity_kWh', { label: '家庭年用电量', unit: 'kWh/年', hint: '全国人均生活用电 997 kWh/年（2023，《中国统计年鉴2025》表 9-13）' })], p.electricityMode === 'actual');
    const fCar = grp([num(p.transport, 'car_l_per100km', { label: '百公里油耗', unit: 'L', hint: '默认 7.5 L/100km；汽油 0.775 kg/L × 2.92 kgCO₂/kg，约 173.7 gCO₂/公里' })], p.transport.car_type !== 'ev'), evCar = grp([num(p.transport, 'ev_kWh', { label: '电动车年耗电', unit: 'kWh', hint: '留空按 0.16 kWh/公里 × 0.5306 kgCO₂/kWh，约 84.9 gCO₂/公里估算' })], p.transport.car_type === 'ev');
    const form = el('div', { class: 'split-form', id: 'personal-form' }, [
      U.section({ id: 'basic', title: '基本信息', sub: '地区与家庭人数', icon: 'home', open: true }, [U.segmented({ field: '常住地区与城乡', hint: '决定食品消费基线', value: p.area, options: [['national', '全国居民 2024'], ['urban', '城镇居民 2024'], ['rural', '农村居民 2024']], onChange: (v) => { p.area = v; drawFood(); changed(); } }).node, U.numberField({ key: 'householdSize', label: '共同居住人数', unit: '人', value: p.householdSize, minExclusive: 0, max: 30, hint: '家庭能源按人数分摊到个人', debounceMs: 150, onChange: errSet(pErrors, 'householdSize', (res) => { if (res.ok) p.householdSize = res.value; changed(); }) }).node]),
      U.section({ id: 'food', title: '饮食', sub: '快速问卷或逐项清单', icon: 'food', open: true }, [U.segmented({ field: '食物数据来源', value: p.foodMode, options: [['quick', '快速问卷倍数'], ['detailed', '逐项实际数量']], onChange: (v) => { p.foodMode = v; qFood.hidden = v !== 'quick'; dFood.hidden = v !== 'detailed'; changed(); } }).node, qFood, dFood]),
      U.section({ id: 'energy', title: '家庭能源', sub: '电、天然气、液化石油气、煤', icon: 'bolt', open: true }, [U.segmented({ field: '家庭用电口径', value: p.electricityMode, options: [['quick', '按全国平均倍数'], ['actual', '填实际电量']], onChange: (v) => { p.electricityMode = v; eQuick.hidden = v !== 'quick'; eAct.hidden = v !== 'actual'; changed(); } }).node, eQuick, eAct, el('div', { class: 'row3' }, [num(p.housing, 'naturalGas_m3', { label: '管道天然气', unit: 'm³/年' }), num(p.housing, 'lpg_kg', { label: '液化石油气', unit: 'kg/年' }), num(p.housing, 'coal_kg', { label: '生活用煤', unit: 'kg/年' })]), el('p', { class: 'field-hint', text: '燃料填家庭年用量，再按人数分摊。天然气、液化石油气和煤留空时采用全国人均值，不使用请填 0。' })]),
      U.section({ id: 'transport', title: '交通', sub: '小汽车与公共交通', icon: 'car', open: true }, [el('div', { class: 'row2' }, [num(p.transport, 'car_km', { label: '小汽车里程', unit: 'km/年' }), U.segmented({ field: '动力', value: p.transport.car_type, options: [['gasoline', '汽油'], ['diesel', '柴油'], ['ev', '纯电']], onChange: (v) => { p.transport.car_type = v; fCar.hidden = v === 'ev'; evCar.hidden = v !== 'ev'; changed(); } }).node]), fCar, evCar, el('div', { class: 'row2' }, [num(p.transport, 'bus_pkm', { label: '公交', unit: '人公里/年', hint: '42.47 gCO₂/人公里（柴油公交，样本年份未查到）' }), num(p.transport, 'rail_pkm', { label: '轨道交通', unit: '人公里/年', hint: '30.48 gCO₂/人公里（采用高铁系数）' })]), el('div', { class: 'row2' }, [num(p.transport, 'hsr_pkm', { label: '高铁', unit: '人公里/年', hint: '30.48 gCO₂/人公里（含站段用能与维修养护）' }), num(p.transport, 'air_pkm', { label: '民航', unit: '人公里/年', hint: '飞行阶段 95.3 gCO₂/人公里，不含高空非 CO₂ 效应' })])]),
      U.section({ id: 'goods', title: '消费', sub: '商品与私人服务', icon: 'bag', open: true }, [qSel(p.quick, 'goods', '基准：2023 年全国居民六类消费支出合计 12718 元/人·年（国家统计局）。这是消费支出的相对档位，不是生态足迹。')]),
      U.section({ id: 'assumptions', title: '参数与假设', sub: '均衡因子、单产、海洋吸收、电网因子、分摊比例', icon: 'sliders' }, [
        ...[['均衡因子集', EQF_OPTS, 'eqfSet'], ['世界单产集', YIELD_OPTS, 'yieldSet'], ['海洋吸收份额口径', OCEAN_OPTS, 'oceanMode'], ['电网因子（kgCO₂/kWh）', GRID_OPTS, 'gridFactor', true]].map(([lb, opts, k, isF]) => U.selectField({ label: lb, options: opts, value: String(p.opts[k]), onChange: (v) => { p.opts[k] = isF ? parseFloat(v) : v; changed(); } }).node),
        U.numberField({ key: 'scalableShare', label: '社会分摊中随消费缩放的比例', value: p.opts.scalableShare, min: 0, max: 1, hint: '其余按国家人均固定；GFN 未公开政府与军队的分摊公式，这是可调假设。', debounceMs: 150, onChange: errSet(pErrors, 'scalableShare', (res) => { if (res.ok) p.opts.scalableShare = res.value; changed(); }) }).node
      ])
    ]);
    page.append(pageHead('个人研究版', '个人生态足迹（研究口径）', '快速问卷或逐项清单；清单法直接部分与校准分摊分开显示，每个参数带来源与数据年。', [U.jumpButton(() => pane), personalPeriodControl.node, U.button({ text: '恢复默认输入', icon: 'reset', kind: 'ghost', onClick: () => { const snap = Object.keys(pErrors).length ? clone(pValidDraft || PERSONAL_DEF) : clone(personal); personal = clone(PERSONAL_DEF); renderPersonal(page); U.toast('已恢复个人研究版默认输入。', { action: { label: '撤销', run: () => { personal = snap; renderPersonal(page); } } }); } })]), el('div', { class: 'split' }, [form, pane]));
    refreshPersonal(pane);
  }
  function refreshPersonal(pane, recalculate = true) {
    const p = personal, n = Object.keys(pErrors).filter((key) => p.foodMode === 'detailed' || !key.startsWith('food.')).length;
    if (!recalculate) {
      const period = prefs.period || 'year'; if (personalPeriodControl) personalPeriodControl.setValue(period);
      if (pLast && pLast.res && (!pLast.res.presentation || pLast.res.presentation.period !== period)) { pLast.res.presentation = { period }; publish('personal', pLast.res, pLast.input); }
    }
    if (recalculate && !n) {
      const inp = { area: p.area, householdSize: p.householdSize, food: { mode: p.foodMode, answers: { ...p.answers }, amounts: { ...p.amounts } }, quick: { ...p.quick, electricity: p.electricityMode === 'actual' ? null : p.quick.electricity }, housing: { electricity_kWh: p.electricityMode === 'actual' ? p.housing.electricity_kWh : null, naturalGas_m3: p.housing.naturalGas_m3, lpg_kg: p.housing.lpg_kg, coal_kg: p.housing.coal_kg }, transport: { ...p.transport }, scalableShare: p.opts.scalableShare, goodsLevel: p.quick.goods };
      try {
        const result = C.personalFootprint(inp, { eqfSet: p.opts.eqfSet, yieldSet: p.opts.yieldSet, oceanMode: p.opts.oceanMode, gridFactor: p.opts.gridFactor }); result.pressure = EF.core.pressure.forPersonal(result); result.presentation = { period: prefs.period || 'year' };
        pLast = { res: result, input: inp, error: null }; pValidDraft = clone(personal); store.save('personal', personal); publish('personal', pLast.res, pLast.input);
      } catch (e) { pLast = { res: pLast && pLast.res, input: pLast && pLast.input, error: e.message }; }
    }
    U.clear(pane); if (n) pane.appendChild(staleBanner(n)); if (pLast && pLast.error) pane.appendChild(U.notice('bad', '计算出错', pLast.error));
    if (!pLast || !pLast.res) return;
    const res = pLast.res, w = P.ACCOUNTS.world, ch = P.ACCOUNTS.china, m = res.by_module, a = res.allocation, T = res.total_gha, period = res.presentation && res.presentation.period === 'day' ? 'day' : 'year', view = EF.core.scale.present(res, period), display = view.display, periodUnit = period === 'day' ? 'gha/人·日' : 'gha/人·年', periodValue = (value) => EF.core.scale.valueForPeriod(value, period);
    const parts = [
      { label: '食物（清单法）', value: m.food.gha, cls: 'c-food', note: '实物量 ÷ 世界单产 × 均衡因子' },
      { label: '居住能源（清单法）', value: m.housing.gha, cls: 'c-housing', note: '排放量 × K；电量 ' + (m.housing.electricity_kWh === null ? '未填' : fmt(m.housing.electricity_kWh, 0) + ' kWh（家庭）') },
      { label: '交通（清单法）', value: m.transport.gha, cls: 'c-transport', note: '排放量 × K' },
      { label: '建设用地（国家人均固定）', value: m.built.gha, cls: 'c-built', note: '人均住房面积基线未核到，不随面积缩放' },
      { label: '林产品（国家人均固定）', value: m.forest.gha, cls: 'c-forest', note: '2023 年账户人均' },
      { label: '校准分摊（随消费缩放）', value: a.scaled_gha, cls: 'c-scaled', note: `缩放比例 ${a.scalable_share}，消费倍数 ${a.ratio} × 商品水平 ${a.goods_level}` },
      { label: '校准分摊（国家人均固定）', value: a.fixed_gha, cls: 'c-fixed', note: '政府消费、固定资本形成等' }
    ];
    pane.append(
      U.card({ title: '个人结果', icon: 'user', class: 'personal-kpis' }, [U.kpiGrid([{ k: period === 'day' ? '人均生态足迹（年平均日）' : '人均生态足迹', v: period === 'day' ? fmt(display.total_gha, 6) : fmt(T, 2), u: periodUnit }, { k: '需要几个地球', v: fmt(res.planets, 2), u: `分母：世界人均承载力 ${res.world_biocapacity_per_capita} gha/年`, tone: 'blue' }, { k: '个人超载日', v: res.planets === null ? '待补数据' : res.overshoot_day_of_year === null ? '未超载' : `第 ${res.overshoot_day_of_year} 天`, u: '365 ÷ 地球数' }, { k: '清单法覆盖率', v: pct(res.coverage), u: '其余为校准分摊' }]), el('p', { class: 'compare-note', style: 'margin-top:.75rem', text: `${view.presentation.label}仅改变展示单位，不改变年度计算。对照：中国 2023 年人均消费足迹 ${ch['2023'].efc_percapita} gha（2026 版账户）；世界 2023 年人均生产足迹 ${w['2023'].efp_percapita} gha、2025 年估计 ${w['2025'].efp_percapita} gha；世界人均承载力 2023 年 ${w['2023'].biocap_percapita}、2025 年 ${w['2025'].biocap_percapita} gha。` })]),
      U.card({ title: '分模块', sub: '清单法直接部分与校准分摊分开显示', icon: 'layers' }, [U.stackedBar(parts, '个人足迹分模块构成'), U.dataTable([{ label: '模块' }, { label: periodUnit, num: true }, { label: '占总量', num: true }, { label: '说明' }], [...parts.map((x) => [x.label, fmt(periodValue(x.value), period === 'day' ? 6 : 3), pct(x.value / T), x.note]), { cls: 'is-total', cells: ['合计', period === 'day' ? fmt(display.total_gha, 6) : fmt(T, 2), '100%', `账户人均 ${res.baseline.national_per_capita_efc} gha；清单法覆盖的国家人均值 ${res.baseline.national_direct_gha} gha；缺口 ${res.baseline.gap} gha`] }], { label: '分模块' })]),
      U.card({ title: '六类生态足迹（教材分类）', sub: '完整个人总量；校准差额按中国 2023 年消费账户六类构成显式分摊', icon: 'map' }, [U.dataTable([{ label: '地类' }, { label: '清单/固定基线', num: true }, { label: '估算分摊', num: true }, { label: '合计（' + periodUnit + '）', num: true }, { label: '占总量', num: true }], C.LANDS.map((land) => { const item = display.by_land[land]; return [C.LAND_DISPLAY_NAMES[land], fmt(item.direct_gha, period === 'day' ? 8 : 5), fmt(item.allocation_gha, period === 'day' ? 8 : 5), fmt(item.total_gha, period === 'day' ? 8 : 5), pct(item.share)]; }), { class: 'six-land-table', label: '个人完整六类生态足迹' }), U.notice('info', '六类口径与估算边界', '耕地、草地、渔场、林产品、建设用地、森林碳吸收对应国家账户六类。校准差额的地类归属是本项目估算，不是官方个人分解；直接/固定基线与估算分摊分列，不用 0 或旧值补缺。'), U.bars(C.LANDS.map((land) => { const item = display.by_land[land]; return { label: C.LAND_DISPLAY_NAMES[land], value: item.total_gha || 0, share: item.share || 0, cls: 'c-' + land, valueText: fmt(item.total_gha, period === 'day' ? 8 : 5) + ' ' + periodUnit }; }))]),
      U.card({ title: '环境压力（可追溯指标）', sub: res.pressure.reference + '；不合成主观评分', icon: 'globe' }, [U.kpiGrid([{ k: '压力倍数（EF/BC）', v: fmt(res.pressure.pressure_ratio, 2), u: '需求 ÷ 承载力' }, { k: period === 'day' ? '生态赤字/盈余（年平均日）' : '生态赤字/盈余', v: fmt(periodValue(res.pressure.deficit_per_capita), period === 'day' ? 8 : 4), u: periodUnit }, { k: '碳足迹占比', v: pct(res.pressure.carbon_share), u: '碳吸收需求 ÷ 总需求', tone: 'blue' }]), el('p', { class: 'compare-note', text: res.pressure.note + ' 个人参照为世界人均承载力，不等同于本地生态赤字。' })]),
      U.card({ title: '碳排放清单', sub: '与足迹账户并行，不折算成 gha', icon: 'flame' }, [U.dataTable([{ label: '项目' }, { label: '吨 CO₂ 或 CO₂e/' + (period === 'day' ? '日' : '年'), num: true }, { label: '口径' }], [['食物', fmt(periodValue(res.co2.food_tCO2e), period === 'day' ? 8 : 3), '消费端生命周期 CO₂e（CFLCAD）'], ['居住能源', fmt(periodValue(res.co2.energy_tCO2), period === 'day' ? 8 : 3), '直接 CO₂'], ['交通', fmt(periodValue(res.co2.transport_tCO2), period === 'day' ? 8 : 3), '直接 CO₂'], { cls: 'is-total', cells: ['合计（混合口径，仅供参考）', fmt(periodValue(res.co2.mixed_total), period === 'day' ? 8 : 3), '两种口径相加，仅作量级参考'] }], { label: '碳排放清单' }), el('p', { class: 'compare-note', style: 'margin-top:.75rem', text: `对照：按 2026 版账户，中国 2023 年人均消费碳足迹 ${fmt(ch['2023'].efc_components_percapita.carbon, 3)} gha，折合 ${fmt(ch['2023'].efc_components_percapita.carbon / C.carbonK({ eqfSet: 'nfa-2026-derived' }).K, 2)} tCO₂/人（生产 + 进口 − 出口口径，含政府消费与固定资本形成）。` })])
    );
    if (res.warnings.length) pane.appendChild(U.notice('warn', '提示', res.warnings));
    if (res.missing.length) pane.appendChild(U.notice('bad', '缺项（未计入，未用零填充）', res.missing));
    pane.append(
      U.disclosure('食物分项明细', 'food', [U.dataTable([{ label: '食物' }, { label: '数量（年）', num: true }, { label: '单产或折算值', num: true }, { label: '地类' }, { label: periodUnit, num: true }], m.food.items.map((it) => [it.name, `${fmt(it.amount, 1)} ${it.unit}`, fmt(it.yield, 1) + (it.yieldFallback ? '（旧值）' : it.product === 'sugar' && res.yieldSet === 'fao-2024' ? '（估算）' : ''), C.LAND_NAMES[it.land], fmt(periodValue(it.gha), period === 'day' ? 8 : 4)]), { label: '食物分项明细' })]),
      U.disclosure('交通分项明细', 'car', [m.transport.items.length ? U.dataTable([{ label: '方式' }, { label: '年活动量' }, { label: 'tCO₂/' + (period === 'day' ? '日' : '年'), num: true }, { label: '系数' }], m.transport.items.map((it) => [it.mode, it.activity, fmt(periodValue(it.co2_t), period === 'day' ? 8 : 4), it.factor]), { label: '交通分项明细' }) : U.emptyState('未填写交通活动。', 'car')]),
      snapshotTable(res.params) || el('span', { hidden: true })
    );
  }


    return { mount: renderPersonal, refresh: () => { const pane = document.getElementById('personal-result'); if (pane) refreshPersonal(pane, false); } };
  }
  return { create };
}));
