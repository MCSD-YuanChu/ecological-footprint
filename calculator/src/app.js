/* 生态足迹计算器 · 应用外壳与研究页面（app.js） */
(function () {
  'use strict';
  const EF = window.EF, P = EF.params, C = EF.calc, K = EF.cases, U = EF.ui, ST = EF.store, { el, fmt, pct, icon } = U, clone = ST.clone;
  const APP_VERSION = '2026.12.16.13';
  const TABS = [['classroom', '高中课堂版', 'school'], ['personal', '个人研究版', 'user'], ['regional', '区域', 'map'], ['cases', '算例复现', 'book'], ['params', '参数库', 'database'], ['about', '说明', 'info']].map(([id, label, ic]) => ({ id, label, icon: ic }));
  const TAB_IDS = TABS.map((t) => t.id), TAB_KIND = { classroom: 'classroom', personal: 'personal', regional: 'regional', cases: 'case' }, KIND_LABEL = { classroom: '高中课堂版', personal: '个人研究版', regional: '区域', case: '算例复现' }, THEMES = [['auto', '跟随系统', 'auto'], ['light', '浅色', 'sun'], ['dark', '深色', 'moon']];
  const oneOf = (v, list, fb) => (list.includes(v) ? v : fb);

  function safeStorage() { try { const s = window.localStorage; s.setItem('__ef_probe__', '1'); s.removeItem('__ef_probe__'); return s; } catch (e) { const fail = () => { throw e; }; return { getItem: fail, setItem: fail, removeItem: fail }; } }
  let saveStatus = { kind: 'idle', savedAt: null, persistent: true }, classroom = null;
  const store = ST.createStore({ storage: safeStorage(), onStatus: (s) => { saveStatus = s; renderSaveStatus(); } });
  const saved = store.load();
  const prefs = ST.mergeKnown({ theme: 'auto', projection: false, tab: 'classroom', caseId: 'sanming2020', caseYears: { fujian2006_2010: 2010, changting2000_2005: 2003 } }, saved.prefs);
  prefs.theme = oneOf(prefs.theme, ['auto', 'light', 'dark'], 'auto'); prefs.tab = oneOf(prefs.tab, TAB_IDS, 'classroom');
  const savePrefs = () => store.save('prefs', prefs), state = { tab: null, rendered: {} }, results = {}, tabButtons = {}, tb = {}, html = document.documentElement;

  const publish = (kind, result, input) => { if (result) results[kind] = { result, input, at: Date.now() + Math.random() / 1000 }; else delete results[kind]; updateExportState(); };
  function exportTarget() {
    const kind = TAB_KIND[state.tab]; if (kind) return { kind, entry: results[kind] || null, fromActive: true };
    let best = null; for (const k in results) if (!best || results[k].at > results[best].at) best = k;
    return { kind: best, entry: best ? results[best] : null, fromActive: false };
  }
  function syncToolbar() {
    if (!tb.theme) return;
    const th = THEMES.find((t) => t[0] === prefs.theme), old = tb.theme.querySelector('.icon'), tx = tb.theme.querySelector('.btn-text');
    if (old) tb.theme.replaceChild(icon(th[2]), old); if (tx) tx.textContent = th[1];
    tb.theme.setAttribute('title', `主题：${th[1]}（点击切换）`); tb.theme.setAttribute('aria-label', `主题：${th[1]}，点击切换`);
    tb.projection.setAttribute('aria-pressed', prefs.projection ? 'true' : 'false'); tb.projection.setAttribute('title', prefs.projection ? '关闭投屏大字' : '开启投屏大字');
  }
  const applyTheme = () => { html.setAttribute('data-theme', prefs.theme); html.setAttribute('data-projection', prefs.projection ? 'on' : 'off'); syncToolbar(); };
  function renderSaveStatus() {
    if (!tb.status) return;
    tb.status.classList.toggle('is-memory', !saveStatus.persistent);
    tb.status.querySelector('.menu-status-text').textContent = !saveStatus.persistent ? '仅保存在内存中（浏览器禁止本地存储）' : saveStatus.kind === 'saved' && saveStatus.savedAt ? '已自动保存 · ' + new Date(saveStatus.savedAt).toLocaleTimeString('zh-CN', { hour12: false }) : store.savedAt ? '已载入本机保存的数据' : '尚未保存，正在使用默认值';
  }
  function updateExportState() {
    if (!tb.exp) return;
    const t = exportTarget(), lb = t.entry ? (t.fromActive ? '当前页结果' : `最近一次结果（${KIND_LABEL[t.kind]}）`) : (t.kind === 'classroom' ? '完成向导并揭晓后可导出' : '暂无可导出的结果');
    tb.exp.setAttribute('title', '导出 JSON：' + lb); tb.print.setAttribute('title', '打印：' + lb);
    tb.exp.setAttribute('aria-disabled', t.entry ? 'false' : 'true'); tb.print.setAttribute('aria-disabled', t.entry ? 'false' : 'true');
  }
  const updateHeaderHeight = () => { const h = document.getElementById('app-header'); if (h) html.style.setProperty('--header-h', h.offsetHeight + 'px'); };
  const tabFromHash = () => { const m = /^#\/([a-z]+)$/.exec(window.location.hash || ''); return m && TAB_IDS.includes(m[1]) ? m[1] : null; };
  const go = (tab) => { if (tabFromHash() !== tab) window.location.hash = '#/' + tab; else activate(tab); };
  function activate(tab) {
    if (!TAB_IDS.includes(tab)) tab = 'classroom';
    const changed = state.tab !== tab; state.tab = tab;
    TABS.forEach((t) => { const on = t.id === tab; tabButtons[t.id].setAttribute('aria-selected', on ? 'true' : 'false'); tabButtons[t.id].tabIndex = on ? 0 : -1; document.getElementById('tab-' + t.id).hidden = !on; });
    if (!state.rendered[tab]) { state.rendered[tab] = true; PAGES[tab](document.getElementById('tab-' + tab)); } else if (tab === 'classroom' && classroom) classroom.publish();
    if (prefs.tab !== tab) { prefs.tab = tab; savePrefs(); }
    if (changed && window.scrollY > 0) window.scrollTo(0, 0);
    updateExportState();
  }

  const pageHead = (ey, title, lead, acts) => el('div', { class: 'page-head' }, [el('div', null, [el('p', { class: 'eyebrow', text: ey }), el('h2', { text: title }), lead ? el('p', { class: 'lead', text: lead }) : null]), acts ? el('div', { class: 'page-actions' }, acts) : null]);
  const EQF_OPTS = Object.entries(P.EQF_SETS).map(([id, s]) => [id, `${s.label}（${s.confidence === 'high' ? '高' : s.confidence === 'medium' ? '中' : '低'}）`]);
  const YF_OPTS = Object.entries(P.YF_SETS).map(([id, s]) => [id, s.label]), YIELD_OPTS = Object.entries(P.YIELD_SETS).map(([id, s]) => [id, s.label]);
  const GRID_OPTS = [['0.5306', '全国 0.5306（2023）'], ...Object.entries(P.PROVINCES).map(([k, v]) => [String(v), `${k} ${v}（2023）`])];
  const OCEAN_OPTS = [['account', '账户口径：海洋吸收 ÷ 化石排放（33.01%）'], ['anthro', '另一口径：海洋吸收 ÷ 人为排放（29.31%）']];
  const validOpt = (v, opts, fb) => (opts.some((o) => String(o[0]) === String(v)) ? v : fb);
  const snapshotTable = (ps) => (!ps || !ps.length ? null : U.disclosure(`参数快照（${ps.length} 项，随结果一并导出）`, 'database', [U.dataTable([{ label: '参数' }, { label: '值', num: true }, { label: '单位' }, { label: '数据年' }, { label: '来源' }, { label: '可信度' }], ps.map((p) => [p.id, p.value === null ? '未查到' : fmt(p.value, 4), p.unit, p.dataYear === null ? '—' : p.dataYear, p.url ? el('a', { href: p.url, target: '_blank', rel: 'noopener', text: p.source.slice(0, 40) + (p.source.length > 40 ? '…' : '') }) : p.source, U.badge(p.confidence)]), { label: '参数快照' })]));
  const staleBanner = (n) => (n ? U.notice('warn', '结果未更新', `请先修正 ${n} 处标红的输入；下方仍是上一次有效输入的结果。`) : null);
  const errSet = (errs, k, after) => (res) => { if (res.ok) delete errs[k]; else errs[k] = res.message; after(res); };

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
  })(), pErrors = {}, pLast = null;

  function renderPersonal(page) {
    U.clear(page); pErrors = {};
    const p = personal, pane = el('div', { class: 'split-result', id: 'personal-result', tabindex: '-1', 'aria-live': 'polite' }), changed = () => refreshPersonal(pane);
    const num = (obj, k, o) => U.numberField({ key: k, value: obj[k], optional: true, min: 0, debounceMs: 150, onChange: errSet(pErrors, k + (o.errKey || ''), (res) => { if (res.ok) obj[k] = res.value; changed(); }), ...o }).node;
    const qSel = (st, k, hint) => { const q = C.QUICK[k]; return U.selectField({ key: k, label: q.label, hint, options: q.options.map((o) => [String(o[1]), o[0]]), value: String(st[k]), onChange: (v) => { st[k] = parseFloat(v); changed(); } }).node; };
    const grp = (kids, vis) => el('div', { class: 'stack-col', hidden: !vis }, kids), foodBody = el('tbody');
    const drawFood = () => { U.clear(foodBody); P.PRODUCTS.filter((x) => x.baseline).forEach((pr) => { const b = pr.baseline[p.area] ?? pr.baseline.national, f = U.numberField({ key: 'food-' + pr.id, label: pr.name, value: p.amounts[pr.id], optional: true, min: 0, placeholder: String(b), debounceMs: 150, onChange: errSet(pErrors, 'food.' + pr.id, (res) => { if (res.ok) { if (res.value === null) delete p.amounts[pr.id]; else p.amounts[pr.id] = res.value; } changed(); }) }); f.node.querySelector('.field-label').classList.add('sr-only'); foodBody.appendChild(el('tr', { 'data-product': pr.name }, [el('th', { scope: 'row' }, [el('span', { class: 'cell-title', text: pr.name }), pr.parts ? el('small', { class: 'cell-sub', text: pr.parts }) : null]), el('td', null, [f.node]), el('td', { class: 'num', text: fmt(b, 1) })])); }); };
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
    page.append(pageHead('个人研究版', '个人生态足迹（研究口径）', '快速问卷或逐项清单；清单法直接部分与校准分摊分开显示，每个参数带来源与数据年。', [U.jumpButton(() => pane), U.button({ text: '恢复默认输入', icon: 'reset', kind: 'ghost', onClick: () => { const snap = clone(personal); personal = clone(PERSONAL_DEF); renderPersonal(page); store.save('personal', personal); U.toast('已恢复个人研究版默认输入。', { action: { label: '撤销', run: () => { personal = snap; renderPersonal(page); store.save('personal', personal); } } }); } })]), el('div', { class: 'split' }, [form, pane]));
    refreshPersonal(pane);
  }
  function refreshPersonal(pane) {
    const n = Object.keys(pErrors).length, p = personal;
    if (!n) {
      const inp = { area: p.area, householdSize: p.householdSize, food: { mode: p.foodMode, answers: { ...p.answers }, amounts: { ...p.amounts } }, quick: { ...p.quick, electricity: p.electricityMode === 'actual' ? null : p.quick.electricity }, housing: { electricity_kWh: p.electricityMode === 'actual' ? p.housing.electricity_kWh : null, naturalGas_m3: p.housing.naturalGas_m3, lpg_kg: p.housing.lpg_kg, coal_kg: p.housing.coal_kg }, transport: { ...p.transport }, scalableShare: p.opts.scalableShare, goodsLevel: p.quick.goods };
      try { pLast = { res: C.personalFootprint(inp, { eqfSet: p.opts.eqfSet, yieldSet: p.opts.yieldSet, oceanMode: p.opts.oceanMode, gridFactor: p.opts.gridFactor }), input: inp, error: null }; } catch (e) { pLast = { res: pLast && pLast.res, input: pLast && pLast.input, error: e.message }; }
      store.save('personal', personal); if (pLast.res && !pLast.error) publish('personal', pLast.res, pLast.input);
    }
    U.clear(pane); if (n) pane.appendChild(staleBanner(n)); if (pLast && pLast.error) pane.appendChild(U.notice('bad', '计算出错', pLast.error));
    if (!pLast || !pLast.res) return;
    const res = pLast.res, w = P.ACCOUNTS.world, ch = P.ACCOUNTS.china, m = res.by_module, a = res.allocation, T = res.total_gha, landTot = C.sumLands(res.direct.gha_by_land);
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
      U.card({ title: '个人结果', icon: 'user', class: 'personal-kpis' }, [U.kpiGrid([{ k: '人均生态足迹', v: fmt(T, 2), u: 'gha/人·年' }, { k: '需要几个地球', v: fmt(res.planets, 2), u: `分母：世界人均承载力 ${res.world_biocapacity_per_capita} gha`, tone: 'blue' }, { k: '个人超载日', v: res.overshoot_day_of_year === null ? '未超载' : `第 ${res.overshoot_day_of_year} 天`, u: '365 ÷ 地球数' }, { k: '清单法覆盖率', v: pct(res.coverage), u: '其余为校准分摊' }]), el('p', { class: 'compare-note', style: 'margin-top:.75rem', text: `对照：中国 2023 年人均消费足迹 ${ch['2023'].efc_percapita} gha（2026 版账户）；世界 2023 年人均生产足迹 ${w['2023'].efp_percapita} gha、2025 年估计 ${w['2025'].efp_percapita} gha；世界人均承载力 2023 年 ${w['2023'].biocap_percapita}、2025 年 ${w['2025'].biocap_percapita} gha。` })]),
      U.card({ title: '分模块', sub: '清单法直接部分与校准分摊分开显示', icon: 'layers' }, [U.stackedBar(parts, '个人足迹分模块构成'), U.dataTable([{ label: '模块' }, { label: 'gha/人·年', num: true }, { label: '占总量', num: true }, { label: '说明' }], [...parts.map((x) => [x.label, fmt(x.value), pct(x.value / T), x.note]), { cls: 'is-total', cells: ['合计', fmt(T, 2), '100%', `账户人均 ${res.baseline.national_per_capita_efc} gha；清单法覆盖的国家人均值 ${res.baseline.national_direct_gha} gha；缺口 ${res.baseline.gap} gha`] }], { label: '分模块' })]),
      U.card({ title: '分地类（清单法直接部分）', icon: 'map' }, [U.bars(C.LANDS.map((l) => { const v = res.direct.gha_by_land[l] || 0; return { label: C.LAND_NAMES[l], value: v, share: landTot > 0 ? v / landTot : 0, cls: 'c-' + l, valueText: fmt(v, 4) + ' gha' }; }))]),
      U.card({ title: '碳排放清单', sub: '与足迹账户并行，不折算成 gha', icon: 'flame' }, [U.dataTable([{ label: '项目' }, { label: '吨 CO₂ 或 CO₂e', num: true }, { label: '口径' }], [['食物', fmt(res.co2.food_tCO2e), '消费端生命周期 CO₂e（CFLCAD）'], ['居住能源', fmt(res.co2.energy_tCO2), '直接 CO₂'], ['交通', fmt(res.co2.transport_tCO2), '直接 CO₂'], { cls: 'is-total', cells: ['合计（混合口径，仅供参考）', fmt(res.co2.mixed_total), '两种口径相加，仅作量级参考'] }], { label: '碳排放清单' }), el('p', { class: 'compare-note', style: 'margin-top:.75rem', text: `对照：按 2026 版账户，中国 2023 年人均消费碳足迹 ${fmt(ch['2023'].efc_components_percapita.carbon, 3)} gha，折合 ${fmt(ch['2023'].efc_components_percapita.carbon / C.carbonK({ eqfSet: 'nfa-2026-derived' }).K, 2)} tCO₂/人（生产 + 进口 − 出口口径，含政府消费与固定资本形成）。` })])
    );
    if (res.warnings.length) pane.appendChild(U.notice('warn', '提示', res.warnings));
    if (res.missing.length) pane.appendChild(U.notice('bad', '缺项（未计入，未用零填充）', res.missing));
    pane.append(
      U.disclosure('食物分项明细', 'food', [U.dataTable([{ label: '食物' }, { label: '数量', num: true }, { label: '单产或折算值', num: true }, { label: '地类' }, { label: 'gha', num: true }], m.food.items.map((it) => [it.name, `${fmt(it.amount, 1)} ${it.unit}`, fmt(it.yield, 1) + (it.yieldFallback ? '（旧值）' : it.product === 'sugar' && res.yieldSet === 'fao-2024' ? '（估算）' : ''), C.LAND_NAMES[it.land], fmt(it.gha, 4)]), { label: '食物分项明细' })]),
      U.disclosure('交通分项明细', 'car', [m.transport.items.length ? U.dataTable([{ label: '方式' }, { label: '活动量' }, { label: 'tCO₂', num: true }, { label: '系数' }], m.transport.items.map((it) => [it.mode, it.activity, fmt(it.co2_t, 4), it.factor]), { label: '交通分项明细' }) : U.emptyState('未填写交通活动。', 'car')]),
      snapshotTable(res.params) || el('span', { hidden: true })
    );
  }

  // ================= 区域 =================
  const ROW_TPL = { product: 'grain', amount: null }, REGIONAL_DEF = { name: '', year: 2024, population: 100000, popType: '年末常住人口', bio: [{ product: 'grain', amount: null }, { product: 'vegetables', amount: null }, { product: 'meat', amount: null }], imports: [], exports: [], fuels: {}, electricity_kWh: null, gridFactor: 0.5306, boundary: 'terminal', builtUp_ha: null, areas: { crop: null, orchard: null, forest: null, grazing: null, fishing: null, built: null }, opts: { eqfSet: 'nfa-2026-derived', yfSet: 'china-2026-derived', yieldSet: 'fao-2024', oceanMode: 'account' } };
  let regional = (() => {
    const g = ST.mergeKnown(REGIONAL_DEF, saved.regional, { bio: ROW_TPL, imports: ROW_TPL, exports: ROW_TPL }), d = REGIONAL_DEF, pIds = new Set(P.PRODUCTS.map((x) => x.id)), fIds = new Set(P.FUELS.map((f) => f.id));
    for (const k of ['bio', 'imports', 'exports']) g[k] = g[k].filter((r) => pIds.has(r.product) && (r.amount === null || r.amount >= 0));
    for (const k in g.fuels) if (!fIds.has(k) || g.fuels[k] < 0) delete g.fuels[k];
    g.boundary = oneOf(g.boundary, ['primary', 'terminal'], d.boundary); g.opts.eqfSet = validOpt(g.opts.eqfSet, EQF_OPTS, d.opts.eqfSet); g.opts.yfSet = validOpt(g.opts.yfSet, YF_OPTS, d.opts.yfSet); g.opts.yieldSet = validOpt(g.opts.yieldSet, YIELD_OPTS, d.opts.yieldSet); g.opts.oceanMode = oneOf(g.opts.oceanMode, ['account', 'anthro'], d.opts.oceanMode);
    if (!(g.population > 0)) g.population = d.population;
    return g;
  })(), rErrors = {}, rLast = null;
  const PRESETS = [
    ['载入三明 2020 转录数据', () => { const d = K.SANMING, f = { ...d.energy, otherkerosene: d.energy.kerosene }; delete f.kerosene; return { ...clone(REGIONAL_DEF), name: '三明市', year: 2020, population: d.population.census2020, popType: '年末常住人口（七普）', bio: d.bio.map((b) => ({ ...b })), fuels: f, electricity_kWh: d.electricity_kWh, gridFactor: P.value('elec.co2.福建'), boundary: 'primary', builtUp_ha: d.land.built, areas: { crop: d.land.crop, orchard: d.land.orchard, forest: d.land.forest, grazing: d.land.grazing, fishing: d.land.waterDerived, built: d.land.built }, opts: { eqfSet: 'legacy-1999', yfSet: 'italy-1999', yieldSet: 'legacy-1990s', oceanMode: 'account' } }; }],
    ['载入三明 2023 土地底表', () => { const d = K.SANMING2023; return { ...clone(REGIONAL_DEF), name: '三明市', year: 2023, population: d.population, popType: '2025 年末常住人口（跨年参照）', bio: [], builtUp_ha: d.areas.built, areas: { crop: d.areas.crop, orchard: d.areas.orchard, forest: d.areas.forest, grazing: d.areas.grazing, fishing: null, built: d.areas.built } }; }],
    ['清空', () => ({ ...clone(REGIONAL_DEF), bio: [{ product: 'grain', amount: null }] })]
  ];

  function renderRegional(page) {
    U.clear(page); rErrors = {};
    const g = regional, pane = el('div', { class: 'split-result', id: 'regional-result', tabindex: '-1', 'aria-live': 'polite' }), changed = () => refreshRegional(pane);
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
        el('div', { class: 'field' }, [el('span', { class: 'field-label', text: '预置数据' }), el('div', { class: 'page-actions' }, PRESETS.map(([lb, make]) => U.button({ text: lb, kind: 'ghost', size: 'sm', onClick: () => { const snap = clone(regional); regional = make(); renderRegional(page); U.toast(`已${lb}。`, { action: { label: '撤销', run: () => { regional = snap; renderRegional(page); store.save('regional', regional); } } }); } }))), el('span', { class: 'field-hint', text: '载入或清空会覆盖当前输入，可在提示中撤销。' })])
      ]),
      U.section({ id: 'bio', title: '生物资源（产量或消费量）', sub: '空白行不参与计算，确认没有产量或消费量请填 0', icon: 'leaf', open: true }, [rowList(g.bio, 'bio', '添加一行')]),
      U.section({ id: 'trade', title: '调入 / 调出', sub: '提供后才给消费口径', icon: 'layers', open: g.imports.length > 0 || g.exports.length > 0 }, [el('h4', { class: 'subhead', text: '调入' }), rowList(g.imports, 'imports', '添加调入行'), el('h4', { class: 'subhead', text: '调出' }), rowList(g.exports, 'exports', '添加调出行')]),
      U.section({ id: 'energy', title: '能源', sub: '口径、电力与分品种燃料', icon: 'bolt', open: true }, [U.segmented({ field: '能源口径', value: g.boundary, options: [['primary', '一次能源口径'], ['terminal', '终端口径']], hint: '一次能源口径含发电用燃料，电力不再单计；终端口径只计终端化石燃料，电力按排放因子计。两者同时给会重复计算。', onChange: (v) => { g.boundary = v; changed(); } }).node, U.selectField({ label: '电网因子（kgCO₂/kWh）', options: GRID_OPTS, value: String(g.gridFactor), onChange: (v) => { g.gridFactor = parseFloat(v); changed(); } }).node, num(g, 'electricity_kWh', { label: '用电量', unit: 'kWh', hint: '终端口径必填；一次能源口径下会被忽略并提示' }), U.disclosure(`分品种燃料（${P.FUELS.length} 种，含未查到热值的品种）`, 'flame', [U.dataTable([{ label: '燃料' }, { label: '数量' }, { label: '热值 · 含碳量 · 氧化率' }], fuelRows, { class: 'fuel-table', label: '分品种燃料' })], Object.keys(g.fuels).length > 0)]),
      U.section({ id: 'land', title: '土地面积（hm²）', sub: '无该地类填 0，未知留空。耕地和园地分开填写。', icon: 'globe', open: true }, [el('div', { class: 'row3' }, [num(g.areas, 'crop', { label: '耕地', prefix: 'area.' }), num(g.areas, 'orchard', { label: '园地（并入耕地）', prefix: 'area.' }), num(g.areas, 'forest', { label: '林地', prefix: 'area.' })]), el('div', { class: 'row3' }, [num(g.areas, 'grazing', { label: '草地', prefix: 'area.' }), num(g.areas, 'fishing', { label: '水域（渔场/内陆水域）', prefix: 'area.' }), num(g.areas, 'built', { label: '建设用地（承载力）', prefix: 'area.' })]), num(g, 'builtUp_ha', { label: '建设用地（需求侧压占面积）', hint: '缺省时列为缺项，不填零' })]),
      U.section({ id: 'assumptions', title: '参数与假设', sub: '均衡因子、产量因子、单产、海洋吸收', icon: 'sliders' }, [['均衡因子集', EQF_OPTS, 'eqfSet'], ['产量因子集', YF_OPTS, 'yfSet', '选“账户隐含全球公顷/公顷”时不再乘均衡因子'], ['世界单产集', YIELD_OPTS, 'yieldSet'], ['海洋吸收份额口径', OCEAN_OPTS, 'oceanMode']].map(([lb, opts, k, hint]) => U.selectField({ label: lb, options: opts, value: g.opts[k], hint, onChange: (v) => { g.opts[k] = v; changed(); } }).node))
    ]);
    page.append(pageHead('区域', '区域生态足迹与承载力', '默认生产口径；提供调入调出才给消费口径。缺项不填零，并给出敏感性分析。', [U.jumpButton(() => pane)]), el('div', { class: 'split' }, [form, pane]));
    refreshRegional(pane);
  }
  const bcPerPerson = (res, land) => res.bc.gha_by_land[land] === null ? null : res.bc.gha_by_land[land] / res.population;
  function landNotice(res) {
    const names = res.bc.missing.map(key => key === 'areas.orchard' ? '园地' : C.LAND_NAMES[key.slice(6)]);
    const subtotal = res.bc.known_gha === null ? '' : `已知地类小计 ${fmt(res.bc.known_gha, 2)} gha。`;
    return U.notice('warn', '土地面积不完整', `缺少${names.join('、')}面积。${subtotal}暂不计算总承载力和赤字。无该地类请填 0。`);
  }
  function appendRegionalNotices(node, res) {
    if (res.bc.missing.length) node.appendChild(landNotice(res));
    const labels = { bio: '生物资源数量', fuels: '一次能源用量', electricity: '终端用电量', builtUp_ha: '建设用地压占面积' };
    const missing = res.ef_production.missing.map(k => labels[k] || k);
    if (missing.length) node.appendChild(U.notice('warn', '生产足迹仅为已知项小计', `缺少${missing.join('、')}，暂不判断赤字或盈余。`));
  }
  const regionalRows = rows => rows.filter(b => b.amount !== null).map(b => ({ ...b }));
  function refreshRegional(pane) {
    const n = Object.keys(rErrors).length, g = regional;
    if (!n) {
      const inp = { name: g.name, year: g.year, population: g.population, popType: g.popType,
        bio: regionalRows(g.bio), bioImports: regionalRows(g.imports), bioExports: regionalRows(g.exports),
        energy: { fuels: { ...g.fuels }, electricity_kWh: g.electricity_kWh, gridFactor: g.gridFactor, boundary: g.boundary },
        builtUp_ha: g.builtUp_ha, areas: { ...g.areas } };
      try { const sens = C.regionalSensitivity(inp, { ...g.opts }); rLast = { res: sens.base, sens, input: inp, error: null }; publish('regional', sens.base, inp); } catch (e) { rLast = { res: rLast && rLast.res, sens: rLast && rLast.sens, input: rLast && rLast.input, error: e.message }; }
      store.save('regional', regional);
    }
    U.clear(pane); if (n) pane.appendChild(staleBanner(n)); if (rLast && rLast.error) pane.appendChild(U.notice('bad', '计算出错', rLast.error));
    if (!rLast || !rLast.res) return;
    const res = rLast.res, sens = rLast.sens, ef = res.ef_production, def = res.deficit_per_capita_deducted;
    const maxL = Math.max(0, ...C.LANDS.flatMap((l) => [ef.gha_by_land[l] / res.population, bcPerPerson(res, l) ?? 0]));
    const line = (v, cls) => v === null ? el('em', { text: '—' }) : el('div', { class: 'dual-line' }, [el('div', { class: 'bar-track' }, [el('div', { class: 'bar-fill ' + cls, style: `width:${(maxL > 0 ? Math.min(100, v / maxL * 100) : 0).toFixed(2)}%` })]), el('em', { text: fmt(v, 4) })]);
    pane.append(
      U.card({ title: `区域结果${res.name ? '：' + res.name : ''}${res.year ? `（${res.year} 年）` : ''}`, icon: 'map' }, [U.kpiGrid([{ k: ef.missing.length ? '人均生产足迹（已知项小计）' : '人均生态足迹（生产口径）', v: fmt(ef.per_capita, 3), u: 'gha/人·年' }, { k: '人均承载力（不扣 12%）', v: fmt(res.bc.per_capita, 3), u: 'gha/人·年', tone: res.bc.gha === null ? '' : 'ok' }, { k: '人均承载力（扣 12%）', v: fmt(res.bc.per_capita_deducted, 3), u: 'gha/人·年', tone: res.bc.gha === null ? '' : 'ok' }, { k: '人均赤字（扣 12%）', v: fmt(def, 3), u: def === null ? (res.bc.missing.length ? '面积待补' : '需求待补') : def > 0 ? 'gha/人·年 · 生态赤字' : def < 0 ? 'gha/人·年 · 盈余' : 'gha/人·年 · 平衡', tone: def === null ? '' : def > 0 ? 'bad' : 'ok' }, { k: '碳吸收地占足迹', v: pct(res.carbon_share), u: '碳 vs 非碳', tone: 'blue' }]), el('div', { style: 'margin-top:.75rem' }, [res.ef_consumption ? U.notice('info', null, `消费口径人均足迹${ef.missing.length ? '（已知项小计）' : ''} ${fmt(res.ef_consumption.per_capita, 3)} gha（= 生产 + 调入 − 调出，只调整了生物资源项）。`) : el('p', { class: 'compare-note', text: '未提供调入调出数据，仅给生产口径。' })])]),
      U.card({ title: '分地类（人均 gha）', sub: '同一刻度下比较足迹与承载力', icon: 'layers', aside: el('div', { class: 'legend-inline' }, [el('span', null, [el('span', { class: 'dot c-carbon' }), '足迹']), el('span', null, [el('span', { class: 'dot c-bc' }), '承载力'])]) }, [el('div', { class: 'dual-bars' }, C.LANDS.map((l) => el('div', { class: 'dual-row' }, [el('span', { text: C.LAND_NAMES[l] }), line(ef.gha_by_land[l] / res.population, 'c-carbon'), line(bcPerPerson(res, l), 'c-bc')]))), U.disclosure('分地类数值表', 'database', [U.dataTable([{ label: '地类' }, { label: '足迹', num: true }, { label: '承载力', num: true }], C.LANDS.map((l) => [C.LAND_NAMES[l], fmt(ef.gha_by_land[l] / res.population, 4), fmt(bcPerPerson(res, l), 4)]), { label: '分地类' })])]),
      U.card({ title: '碳', icon: 'flame' }, [U.dataTable([{ label: '项目' }, { label: '数值', num: true }, { label: '说明' }], [['CO₂ 排放量（吨）', fmt(res.carbon.co2_t, 1), '按分品种燃料与电力'], ['K（gha·年/tCO₂）', fmt(res.carbon.K, 4), `区间 ${fmt(res.carbon.K_low, 4)}—${fmt(res.carbon.K_high, 4)}（只传播森林固碳率）`], ['碳吸收地（gha）', fmt(res.carbon.gha, 1), `区间 ${fmt(res.carbon.gha_low, 1)}—${fmt(res.carbon.gha_high, 1)}`]], { label: '碳' })])
    );
    if (res.warnings.length) pane.appendChild(U.notice('warn', '提示', res.warnings));
    appendRegionalNotices(pane, res);
    if (sens) pane.appendChild(U.card({ title: '敏感性分析（人均 gha）', sub: def === null ? '供需数据补齐后显示各情景的赤字' : '比较各情景的赤字符号是否一致', icon: 'sliders' }, [U.dataTable([{ label: '情景' }, { label: '足迹', num: true }, { label: '承载力', num: true }, { label: '承载力扣 12%', num: true }, { label: '赤字（扣 12%）', num: true }, { label: '碳占比', num: true }], sens.rows.map((w) => [w.label, fmt(w.ef_per_capita, 3), fmt(w.bc_per_capita, 3), fmt(w.bc_deducted, 3), fmt(w.deficit, 3), pct(w.carbon_share)]), { label: '敏感性分析' }), el('p', { class: 'compare-note', style: 'margin-top:.75rem', text: '碳吸收地的不确定性来自森林固碳率 0.73 ± 0.37。' })]));
    pane.append(
      U.disclosure('能源分品种', 'bolt', [U.dataTable([{ label: '燃料' }, { label: '数量', num: true }, { label: '单位' }, { label: 'tCO₂', num: true }, { label: '低位发热量' }, { label: '含碳量' }, { label: '氧化率' }], [...res.energy_detail.byFuel.map((f) => [f.name, fmt(f.amount, 2), f.unit, f.co2_t === null ? '缺 ' + f.missing : fmt(f.co2_t, 1), f.ncv === null ? '未查到' : fmt(f.ncv, 3), fmt(f.cc, 1), fmt(f.ox, 2)]), ...(res.energy_detail.electricity ? [['电力', fmt(res.energy_detail.electricity.kWh, 0), 'kWh', fmt(res.energy_detail.electricity.co2_t, 1), '—', '—', '因子 ' + res.energy_detail.electricity.gridFactor]] : [])], { label: '能源分品种' })]),
      U.disclosure('生物资源分项', 'leaf', [res.bio_items.length ? U.dataTable([{ label: '产品' }, { label: '数量', num: true }, { label: '单产或折算值', num: true }, { label: '地类' }, { label: 'gha', num: true }], res.bio_items.map((it) => [it.name, `${fmt(it.amount, 1)} ${it.unit}`, fmt(it.yield, 1) + (it.yieldFallback ? '（旧值）' : it.product === 'sugar' && res.yieldSet === 'fao-2024' ? '（估算）' : ''), C.LAND_NAMES[it.land], fmt(it.gha, 1)]), { label: '生物资源分项' }) : U.emptyState('没有填写生物资源数量。', 'leaf')]),
      snapshotTable(res.params) || el('span', { hidden: true })
    );
  }

  // ================= 算例、参数库、说明、导出与启动 =================
  function caseBiocapacity(res) {
    const bc = res.biocapacity;
    return el('div', { class: 'stack-col' }, [
      el('h4', { text: '生物承载力（2026 版参数）' }),
      U.dataTable([{ label: '地类' }, { label: 'gha', num: true }], C.LANDS.map(l => [C.LAND_NAMES[l], fmt(bc.gha_by_land[l], 4)]), { label: '生物承载力' }),
      el('p', { text: `已知地类承载力小计 ${fmt(bc.known_gha, 2)} gha。` }), U.notice('warn', null, res.note)
    ]);
  }
  const CASE_YEARS = { fujian2006_2010: K.FUJIAN.years, changting2000_2005: K.CHANGTING.years };
  function renderCases(page) {
    U.clear(page); const ids = K.list(), picker = el('div', { class: 'case-grid', role: 'group', 'aria-label': '选择算例' }), yearBox = el('div'), out = el('div', { class: 'stack-col', id: 'case-result', 'aria-live': 'polite' });
    if (!ids.some((c) => c.id === prefs.caseId)) prefs.caseId = ids[0].id;
    const met = (lb, v, d) => el('div', { class: 'metric' }, [el('small', { text: lb }), el('strong', { text: fmt(v, d) })]);
    ids.forEach((c) => picker.appendChild(el('button', { type: 'button', class: 'case-card', 'aria-pressed': 'false', 'data-case': c.id, onclick: () => { prefs.caseId = c.id; savePrefs(); draw(); } }, [el('strong', { text: c.title }), el('small', { text: c.source }), el('span', { class: 'badge ' + (c.hasSteps ? 'badge-medium' : 'badge-low'), text: c.hasSteps ? '逐步修正' : '已知地类小计' })])));
    function draw() {
      [...picker.children].forEach((b) => { const on = b.getAttribute('data-case') === prefs.caseId; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.classList.toggle('is-selected', on); });
      U.clear(yearBox);
      const yrs = CASE_YEARS[prefs.caseId], year = yrs ? (yrs.includes(prefs.caseYears[prefs.caseId]) ? prefs.caseYears[prefs.caseId] : yrs[yrs.length - 1]) : undefined;
      if (yrs) yearBox.appendChild(U.segmented({ field: '年份', value: year, options: yrs.map((y) => [y, y + ' 年']), onChange: (v) => { prefs.caseYears[prefs.caseId] = Number(v); savePrefs(); draw(); } }).node);
      const res = K.reproduce(prefs.caseId, { year }); U.clear(out);
      out.appendChild(U.card({ title: res.meta.title, sub: '来源：' + res.meta.source, icon: 'book' }, [
        res.evidence ? U.notice('info', '已核对期刊原表', res.evidence) : null,
        res.comparison ? U.notice('info', '三明统计年鉴 2021 对照', [`论文表 2 刊载鲜蛋 70,093.91 吨、肉禽类 34,514.41 吨。年鉴表 5-15 禽类 24.35、蛋类及蛋制品 11.99 kg/人，与论文两行对应相反。只调整这两项，人均生物资源足迹从 ${fmt(res.comparison.original_bio, 4)} 变为 ${fmt(res.comparison.adjusted_bio, 4)} gha。`, '表 9-9 规上工业用电 104.4539 亿千瓦时，天然气 2100 万立方米。表 3 的电力与天然气单位仍有歧义。']) : null,
        res.steps.length ? el('ol', { class: 'timeline' }, res.steps.map((s, i) => el('li', { class: 'tl-step' }, [el('span', { class: 'tl-dot', text: String(i) }), el('div', { class: 'tl-body' }, [el('h4', { text: s.label }), el('p', { text: s.why }), el('div', { class: 'tl-metrics' }, [met('人均足迹', s.ef_per_capita, 4), met('承载力', s.bc_per_capita, 4), met('扣 12%', s.bc_deducted, 4), met('赤字（扣 12%）', s.deficit_deducted, 4)]), s.notes && s.notes.length ? el('ul', null, s.notes.map((n) => el('li', { text: n }))) : null])]))) : null,
        res.biocapacity ? caseBiocapacity(res) : null
      ]));
      if (res.series) out.appendChild(U.card({ title: '五年序列（人均 gha）', icon: 'layers' }, [U.dataTable([{ label: '年份' }, { label: '人口' }, { label: '表 1 足迹', num: true }, { label: '足迹分项和', num: true }, { label: '表 2 承载力', num: true }, { label: '承载力分项和', num: true }, { label: '表 3 赤字', num: true }, { label: '按可利用承载力的赤字', num: true }, { label: '单项修正足迹', num: true }, { label: '完整对调足迹', num: true }, { label: '完整对调承载力', num: true }, { label: '水域（原文）', num: true }, { label: '水域（15.1 kg 示意）', num: true }], res.series.map((r) => [r.year, r.population, fmt(r.ef_paper_table, 4), fmt(r.ef_paper, 4), fmt(r.bc_paper_table, 5), fmt(r.bc_paper, 5), fmt(r.deficit_paper_table, 5), fmt(r.deficit_from_available, 5), fmt(r.ef_fossil_fix, 4), fmt(r.ef_full_fix, 4), fmt(r.bc_full_fix, 5), fmt(r.water_paper, 4), fmt(r.water_consumption_15_1kg, 4)]), { label: '五年序列' })]));
      publish('case', res, { id: prefs.caseId, year: year === undefined ? null : year });
    }
    page.append(pageHead('算例复现', '三篇论文的期刊原表与分步复算', '保留历史输入，按步骤对照统计年鉴和不同计算假设。'), el('div', { class: 'stack-col' }, [picker, yearBox, out]));
    draw();
  }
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
  function renderAbout() {
    const art = document.getElementById('about-article'), toc = document.getElementById('about-toc'); if (!art || !toc) return;
    U.clear(toc); toc.appendChild(el('strong', { text: '目录' }));
    art.querySelectorAll('h2').forEach((h, i) => { h.id = 'about-' + (i + 1); toc.appendChild(el('a', { href: '#/about', 'data-target': h.id, text: h.textContent, onclick: (e) => { e.preventDefault(); h.scrollIntoView({ block: 'start', behavior: U.reducedMotion() ? 'auto' : 'smooth' }); } })); });
  }
  function exportJson() {
    const t = exportTarget(); if (!t.entry) { U.toast(t.kind === 'classroom' ? '完成学生向导并揭晓结果后，才能导出课堂结果；教师面板可直接导出。' : '还没有可导出的结果。', { kind: 'warn' }); return; }
    const name = `ecological-footprint-${t.kind}.json`, a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ kind: t.kind, generatedAt: new Date().toISOString(), app: '生态足迹计算器', appVersion: APP_VERSION, paramsVersion: P.VERSION, accountsSource: P.ACCOUNTS.meta, input: t.entry.input, result: t.entry.result }, null, 2)], { type: 'application/json' })), download: name });
    document.body.appendChild(a); a.click(); a.remove();
    U.toast(`已导出${t.fromActive ? '' : '最近一次'}「${KIND_LABEL[t.kind]}」结果：${name}`, { kind: 'ok' });
  }
  function printResult() {
    const t = exportTarget(), area = document.getElementById('print-area'); U.clear(area);
    if (!t.entry) { U.toast(t.kind === 'classroom' ? '完成学生向导并揭晓结果后，才能打印课堂结果。' : '还没有可打印的结果。', { kind: 'warn' }); return; }
    const r = t.entry.result, tbl = (h, rows) => U.dataTable(h, rows, { focusable: false });
    area.append(el('h1', { text: '生态足迹计算结果 · ' + KIND_LABEL[t.kind] }), el('p', { class: 'mini', text: `界面版本 ${APP_VERSION} · 参数版本 ${P.VERSION} · 生成时间 ${new Date().toISOString()} · 账户来源：${P.ACCOUNTS.meta.source}` }));
    if (t.kind === 'classroom') {
      const sv = EF.classroom.scenarios(t.entry.input);
      area.append(el('h2', { text: '高中课堂版：可核算足迹' }), U.kpiGrid([{ k: '可核算足迹', v: fmt(r.direct_gha, 3), u: 'gha/年' }, { k: '地球当量', v: fmt(r.planets, 2), u: '按世界人均生物承载力' }, { k: '全国人均参照（非本人）', v: fmt(r.national_reference.gha, 3), u: 'gha/年' }]), tbl([{ label: '可核算模块' }, { label: 'gha', num: true }, { label: '占可核算足迹', num: true }], r.modules.map((m) => [m.name, fmt(m.gha, 3), pct(m.share)])), el('p', { class: 'mini', text: '只含你填的食物、家庭能源和出行；未计入的日常消费、公共服务、木材纸品和住房与道路用地不按全国平均补。全国人均 3.570 gha 只作背景参照。' }));
      if (sv.actions.length) area.append(el('h2', { text: '方案情景对比' }), tbl([{ label: '方案' }, { label: '可核算足迹', num: true }, { label: '变化', num: true }], [['当前方案', fmt(sv.current.direct_gha, 3), '—'], ...[...sv.actions, ...(sv.actions.length > 1 ? [sv.combined] : [])].map((a) => [a.label, fmt(a.result.direct_gha, 3), U.signed(-a.directSaved, 3)])]));
      area.append(el('h2', { text: '数据来源与适用边界' }), tbl([{ label: '来源类型' }, { label: '发布者 / 资料' }, { label: '数据期' }, { label: '适用边界' }], r.sources.map((s) => [s.kind, `${s.publisher}：${s.table}`, s.dataYear, s.scope])));
    } else if (t.kind === 'personal') {
      area.append(U.kpiGrid([{ k: '人均生态足迹', v: fmt(r.total_gha, 2), u: 'gha/人·年' }, { k: '几个地球', v: fmt(r.planets, 2), u: '' }, { k: '覆盖率', v: pct(r.coverage), u: '' }]), tbl([{ label: '模块' }, { label: 'gha', num: true }], [['食物', fmt(r.by_module.food.gha)], ['居住能源', fmt(r.by_module.housing.gha)], ['交通', fmt(r.by_module.transport.gha)], ['建设用地', fmt(r.by_module.built.gha)], ['林产品', fmt(r.by_module.forest.gha)], ['校准分摊（缩放）', fmt(r.allocation.scaled_gha)], ['校准分摊（固定）', fmt(r.allocation.fixed_gha)], ['合计', fmt(r.total_gha, 2)]]));
      if (r.missing.length) area.appendChild(U.notice('bad', '缺项：', r.missing));
    } else if (t.kind === 'regional') {
      area.append(el('h2', { text: `区域：${r.name || ''} ${r.year || ''}` }), U.kpiGrid([{ k: r.ef_production.missing.length ? '人均足迹（已知项小计）' : '人均足迹', v: fmt(r.ef_production.per_capita, 3), u: 'gha' }, { k: '承载力扣 12%', v: fmt(r.bc.per_capita_deducted, 3), u: 'gha' }, { k: '赤字', v: fmt(r.deficit_per_capita_deducted, 3), u: 'gha' }, { k: '碳占比', v: pct(r.carbon_share), u: '' }]), tbl([{ label: '地类' }, { label: '足迹', num: true }, { label: '承载力', num: true }], C.LANDS.map((l) => [C.LAND_NAMES[l], fmt(r.ef_production.gha_by_land[l] / r.population, 4), fmt(bcPerPerson(r, l), 4)])));
      appendRegionalNotices(area, r);
    } else {
      area.appendChild(el('h2', { text: '算例：' + r.meta.title }));
      if (r.evidence) area.appendChild(U.notice('info', '证据范围', r.evidence));
      if (r.biocapacity) area.appendChild(caseBiocapacity(r));
      else area.appendChild(tbl([{ label: '步骤' }, { label: '足迹', num: true }, { label: '承载力扣 12%', num: true }, { label: '赤字', num: true }], r.steps.map((s) => [s.label, fmt(s.ef_per_capita, 4), fmt(s.bc_deducted, 4), fmt(s.deficit_deducted, 4)])));
    }
    if (r.warnings && r.warnings.length) area.appendChild(U.notice('warn', '提示：', r.warnings));
    window.print();
  }
  const PAGES = { classroom: () => {}, personal: renderPersonal, regional: renderRegional, cases: renderCases, params: renderParams, about: renderAbout };
  function init() {
    document.getElementById('brand-mark').appendChild(icon('leaf')); document.getElementById('app-version').textContent = APP_VERSION; document.getElementById('version2').textContent = P.VERSION;
    const nav = document.getElementById('app-nav'), bar = document.getElementById('toolbar');
    TABS.forEach((t, i) => { tabButtons[t.id] = nav.appendChild(el('button', { type: 'button', class: 'nav-tab', role: 'tab', id: 'tab-btn-' + t.id, 'aria-controls': 'tab-' + t.id, 'aria-selected': 'false', tabindex: '-1', 'data-tab': t.id, onclick: () => go(t.id), onkeydown: (e) => { const j = e.key === 'ArrowRight' ? (i + 1) % TABS.length : e.key === 'ArrowLeft' ? (i - 1 + TABS.length) % TABS.length : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : null; if (j !== null) { e.preventDefault(); go(TAB_IDS[j]); tabButtons[TAB_IDS[j]].focus(); } } }, [icon(t.icon), el('span', { text: t.label })])); });
    let armed = null;
    tb.theme = U.button({ icon: 'auto', text: '跟随系统', kind: 'ghost', class: 'tool-btn icon-only', attrs: { id: 'btn-theme' }, onClick: () => { const nx = THEMES[(THEMES.findIndex((t) => t[0] === prefs.theme) + 1) % THEMES.length]; prefs.theme = nx[0]; applyTheme(); savePrefs(); U.toast('主题：' + nx[1], { id: 'theme' }); } });
    tb.projection = U.button({ icon: 'screen', text: '投屏大字', kind: 'ghost', class: 'tool-btn icon-only', attrs: { id: 'btn-projection', 'aria-pressed': 'false', 'aria-label': '投屏大字' }, onClick: () => { prefs.projection = !prefs.projection; applyTheme(); savePrefs(); updateHeaderHeight(); U.toast(prefs.projection ? '已开启投屏大字模式' : '已关闭投屏大字模式', { id: 'projection' }); } });
    tb.exp = U.button({ icon: 'download', text: '导出 JSON', kind: 'ghost', class: 'tool-btn', attrs: { id: 'btn-export' }, onClick: exportJson });
    tb.print = U.button({ icon: 'printer', text: '打印', kind: 'ghost', class: 'tool-btn', attrs: { id: 'btn-print' }, onClick: printResult });
    tb.status = el('div', { class: 'menu-status' }, [el('span', { class: 'dot' }), el('span', { class: 'menu-status-text' })]);
    tb.clear = U.button({ icon: 'trash', text: '清除本地数据并恢复默认', kind: 'danger', attrs: { id: 'btn-clear-data' }, onClick: () => { if (!armed) { tb.clear.querySelector('.btn-text').textContent = '再次点击确认清除'; tb.clear.setAttribute('data-armed', 'true'); armed = setTimeout(() => { armed = null; tb.clear.removeAttribute('data-armed'); tb.clear.querySelector('.btn-text').textContent = '清除本地数据并恢复默认'; }, 4000); return; } clearTimeout(armed); armed = null; store.clear(); window.location.reload(); } });
    tb.menu = el('details', { class: 'menu', id: 'data-menu' }, [el('summary', { class: 'btn btn-ghost tool-btn icon-only', 'aria-label': '本地数据', title: '本地数据' }, [icon('save'), el('span', { class: 'btn-text', text: '本地数据' })]), el('div', { class: 'menu-panel' }, [el('h4', { text: '本地自动保存' }), tb.status, el('p', { text: '输入、课堂进度、主题与投屏设置只保存在本机浏览器，不会上传。用 http:// 与直接打开文件（file://）属于不同来源，进度分别保存。' }), tb.clear])]);
    document.addEventListener('click', (e) => { if (tb.menu.open && !tb.menu.contains(e.target)) tb.menu.open = false; });
    tb.menu.addEventListener('keydown', (e) => { if (e.key === 'Escape' && tb.menu.open) { tb.menu.open = false; tb.menu.querySelector('summary').focus(); } });
    bar.append(tb.theme, tb.projection, tb.exp, tb.print, tb.menu); applyTheme(); renderSaveStatus();
    classroom = EF.classroomUI.mount(document.getElementById('tab-classroom'), { store, saved: saved.classroom, onResult: (res, inp) => publish('classroom', res, inp), notify: (msg, o) => U.toast(msg, o) });
    state.rendered.classroom = true;
    const skip = document.querySelector('.skip-link'); if (skip) skip.addEventListener('click', (e) => { e.preventDefault(); document.getElementById('main').focus(); });
    window.addEventListener('hashchange', () => { const t = tabFromHash(); if (t) activate(t); });
    const initial = tabFromHash() || prefs.tab || 'classroom';
    if (!tabFromHash()) try { window.history.replaceState(null, '', '#/' + initial); } catch {}
    activate(initial); updateHeaderHeight(); window.addEventListener('resize', U.debounce(updateHeaderHeight, 100));
    const flushSave = () => { if (store.pending()) store.flush(); };
    window.addEventListener('pagehide', flushSave); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSave(); });
    store.notices.forEach((n) => U.toast(n, { kind: 'warn', timeout: 8000 }));
    window.EF.app = { version: APP_VERSION, store, go, results: () => results };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
}());
