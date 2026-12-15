/* 生态足迹计算器 · 应用外壳与研究页面（app.js）
 * 外壳：hash 路由、键盘可用的页面标签、主题 / 投屏、导出与打印、本地保存。
 * 页面：个人研究版、区域、算例复现、参数库、说明（高中课堂版在 classroom_ui.js）。 */
(function () {
  'use strict';
  var EF = window.EF, P = EF.params, C = EF.calc, K = EF.cases, U = EF.ui, ST = EF.store;
  var el = U.el, fmt = U.fmt, pct = U.pct, icon = U.icon;
  var APP_VERSION = '2026.12.14.3';

  var TABS = [
    { id: 'classroom', label: '高中课堂版', icon: 'school' },
    { id: 'personal', label: '个人研究版', icon: 'user' },
    { id: 'regional', label: '区域', icon: 'map' },
    { id: 'cases', label: '算例复现', icon: 'book' },
    { id: 'params', label: '参数库', icon: 'database' },
    { id: 'about', label: '说明', icon: 'info' }
  ];
  var TAB_IDS = TABS.map(function (t) { return t.id; });
  var TAB_KIND = { classroom: 'classroom', personal: 'personal', regional: 'regional', cases: 'case' };
  var KIND_LABEL = { classroom: '高中课堂版', personal: '个人研究版', regional: '区域', 'case': '算例复现' };
  var THEMES = [['auto', '跟随系统', 'auto'], ['light', '浅色', 'sun'], ['dark', '深色', 'moon']];

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function oneOf(v, list, fallback) { return list.indexOf(v) >= 0 ? v : fallback; }

  // ================= 本地保存 =================
  function safeStorage() {
    try { var s = window.localStorage; var k = '__ef_probe__'; s.setItem(k, '1'); s.removeItem(k); return s; }
    catch (e) { var err = e; return { getItem: function () { throw err; }, setItem: function () { throw err; }, removeItem: function () { throw err; } }; }
  }
  var saveStatus = { kind: 'idle', savedAt: null, persistent: true };
  var store = ST.createStore({ storage: safeStorage(), onStatus: function (s) { saveStatus = s; renderSaveStatus(); } });
  var saved = store.load();
  var PREF_DEFAULTS = { theme: 'auto', projection: false, tab: 'classroom', caseId: 'sanming2020', caseYears: { fujian2006_2010: 2010, changting2000_2005: 2003 } };
  var prefs = ST.mergeKnown(PREF_DEFAULTS, saved.prefs);
  prefs.theme = oneOf(prefs.theme, ['auto', 'light', 'dark'], 'auto');
  prefs.tab = oneOf(prefs.tab, TAB_IDS, 'classroom');
  function savePrefs() { store.save('prefs', prefs); }

  var state = { tab: null, rendered: {} };
  var results = {};
  function publish(kind, result, input) {
    if (result) { results[kind] = { result: result, input: input, at: Date.now() + Math.random() / 1000 }; }
    else { delete results[kind]; }
    updateExportState();
  }
  function exportTarget() {
    var kind = TAB_KIND[state.tab];
    if (kind) { return { kind: kind, entry: results[kind] || null, fromActive: true }; }
    var best = null;
    Object.keys(results).forEach(function (k) { if (!best || results[k].at > results[best].at) { best = k; } });
    return { kind: best, entry: best ? results[best] : null, fromActive: false };
  }

  // ================= 外壳 =================
  var html = document.documentElement;
  function applyTheme() { html.setAttribute('data-theme', prefs.theme); html.setAttribute('data-projection', prefs.projection ? 'on' : 'off'); syncToolbar(); }
  var nav = document.getElementById('app-nav');
  var toolbar = document.getElementById('toolbar');
  var tabButtons = {};
  var tb = {};

  function buildNav() {
    TABS.forEach(function (t) {
      var b = el('button', { type: 'button', class: 'nav-tab', role: 'tab', id: 'tab-btn-' + t.id, 'aria-controls': 'tab-' + t.id, 'aria-selected': 'false', tabindex: '-1', 'data-tab': t.id }, [icon(t.icon), el('span', { text: t.label })]);
      b.addEventListener('click', function () { go(t.id); });
      b.addEventListener('keydown', function (e) {
        var i = TAB_IDS.indexOf(t.id), j = null;
        if (e.key === 'ArrowRight') { j = (i + 1) % TABS.length; } else if (e.key === 'ArrowLeft') { j = (i - 1 + TABS.length) % TABS.length; } else if (e.key === 'Home') { j = 0; } else if (e.key === 'End') { j = TABS.length - 1; }
        if (j !== null) { e.preventDefault(); go(TAB_IDS[j]); tabButtons[TAB_IDS[j]].focus(); }
      });
      tabButtons[t.id] = b;
      nav.appendChild(b);
    });
  }

  function buildToolbar() {
    tb.theme = U.button({ icon: 'auto', text: '跟随系统', kind: 'ghost', class: 'tool-btn icon-only', attrs: { id: 'btn-theme' }, onClick: function () {
      var i = THEMES.map(function (t) { return t[0]; }).indexOf(prefs.theme);
      prefs.theme = THEMES[(i + 1) % THEMES.length][0]; applyTheme(); savePrefs();
      U.toast('主题：' + THEMES[(i + 1) % THEMES.length][1], { id: 'theme' });
    } });
    tb.projection = U.button({ icon: 'screen', text: '投屏大字', kind: 'ghost', class: 'tool-btn icon-only', attrs: { id: 'btn-projection', 'aria-pressed': 'false', 'aria-label': '投屏大字' }, onClick: function () {
      prefs.projection = !prefs.projection; applyTheme(); savePrefs(); updateHeaderHeight();
      U.toast(prefs.projection ? '已开启投屏大字模式' : '已关闭投屏大字模式', { id: 'projection' });
    } });
    tb.exp = U.button({ icon: 'download', text: '导出 JSON', kind: 'ghost', class: 'tool-btn', attrs: { id: 'btn-export' }, onClick: exportJson });
    tb.print = U.button({ icon: 'printer', text: '打印', kind: 'ghost', class: 'tool-btn', attrs: { id: 'btn-print' }, onClick: printResult });
    tb.status = el('div', { class: 'menu-status' }, [el('span', { class: 'dot' }), el('span', { class: 'menu-status-text' })]);
    var armed = null;
    tb.clear = U.button({ icon: 'trash', text: '清除本地数据并恢复默认', kind: 'danger', attrs: { id: 'btn-clear-data' }, onClick: function () {
      if (!armed) {
        tb.clear.querySelector('.btn-text').textContent = '再次点击确认清除';
        tb.clear.setAttribute('data-armed', 'true');
        armed = setTimeout(function () { armed = null; tb.clear.removeAttribute('data-armed'); tb.clear.querySelector('.btn-text').textContent = '清除本地数据并恢复默认'; }, 4000);
        return;
      }
      clearTimeout(armed); armed = null;
      store.clear();
      window.location.reload();
    } });
    tb.menu = el('details', { class: 'menu', id: 'data-menu' }, [
      el('summary', { class: 'btn btn-ghost tool-btn icon-only', 'aria-label': '本地数据', title: '本地数据' }, [icon('save'), el('span', { class: 'btn-text', text: '本地数据' })]),
      el('div', { class: 'menu-panel' }, [el('h4', { text: '本地自动保存' }), tb.status, el('p', { text: '输入、课堂进度、主题与投屏设置只保存在本机浏览器，不会上传。用 http:// 与直接打开文件（file://）属于不同来源，进度分别保存。' }), tb.clear])
    ]);
    document.addEventListener('click', function (e) { if (tb.menu.open && !tb.menu.contains(e.target)) { tb.menu.open = false; } });
    [tb.theme, tb.projection, tb.exp, tb.print, tb.menu].forEach(function (n) { toolbar.appendChild(n); });
  }
  function setBtn(b, iconName, text) {
    var old = b.querySelector('.icon'); if (old) { b.replaceChild(icon(iconName), old); }
    var t = b.querySelector('.btn-text'); if (t) { t.textContent = text; }
  }
  function syncToolbar() {
    if (!tb.theme) { return; }
    var th = THEMES.filter(function (t) { return t[0] === prefs.theme; })[0];
    setBtn(tb.theme, th[2], th[1]);
    tb.theme.setAttribute('title', '主题：' + th[1] + '（点击切换）');
    tb.theme.setAttribute('aria-label', '主题：' + th[1] + '，点击切换');
    tb.projection.setAttribute('aria-pressed', prefs.projection ? 'true' : 'false');
    tb.projection.setAttribute('title', prefs.projection ? '关闭投屏大字' : '开启投屏大字');
  }
  function renderSaveStatus() {
    if (!tb.status) { return; }
    var text = tb.status.querySelector('.menu-status-text');
    tb.status.classList.toggle('is-memory', !saveStatus.persistent);
    if (!saveStatus.persistent) { text.textContent = '仅保存在内存中（浏览器禁止本地存储）'; return; }
    if (saveStatus.kind === 'saved' && saveStatus.savedAt) { text.textContent = '已自动保存 · ' + new Date(saveStatus.savedAt).toLocaleTimeString('zh-CN', { hour12: false }); return; }
    text.textContent = store.savedAt ? '已载入本机保存的数据' : '尚未保存，正在使用默认值';
  }
  function updateExportState() {
    if (!tb.exp) { return; }
    var t = exportTarget();
    var label = t.entry ? (t.fromActive ? '当前页结果' : '最近一次结果（' + KIND_LABEL[t.kind] + '）') : (t.kind === 'classroom' ? '完成向导并揭晓后可导出' : '暂无可导出的结果');
    tb.exp.setAttribute('title', '导出 JSON：' + label);
    tb.print.setAttribute('title', '打印：' + label);
    tb.exp.setAttribute('aria-disabled', t.entry ? 'false' : 'true');
    tb.print.setAttribute('aria-disabled', t.entry ? 'false' : 'true');
  }
  function updateHeaderHeight() {
    var h = document.getElementById('app-header');
    if (h) { html.style.setProperty('--header-h', h.offsetHeight + 'px'); }
  }

  // ================= 路由 =================
  function tabFromHash() { var m = /^#\/([a-z]+)$/.exec(window.location.hash || ''); return m && TAB_IDS.indexOf(m[1]) >= 0 ? m[1] : null; }
  function go(tab) { if (tabFromHash() !== tab) { window.location.hash = '#/' + tab; } else { activate(tab); } }
  function activate(tab) {
    if (TAB_IDS.indexOf(tab) < 0) { tab = 'classroom'; }
    var changed = state.tab !== tab;
    state.tab = tab;
    TABS.forEach(function (t) {
      var on = t.id === tab;
      tabButtons[t.id].setAttribute('aria-selected', on ? 'true' : 'false');
      tabButtons[t.id].tabIndex = on ? 0 : -1;
      document.getElementById('tab-' + t.id).hidden = !on;
    });
    if (!state.rendered[tab]) { state.rendered[tab] = true; PAGES[tab](document.getElementById('tab-' + tab)); }
    else if (tab === 'classroom' && classroom) { classroom.publish(); }
    if (prefs.tab !== tab) { prefs.tab = tab; savePrefs(); }
    if (changed && window.scrollY > 0) { window.scrollTo(0, 0); }
    updateExportState();
  }

  // ================= 通用小件 =================
  function pageHead(eyebrow, title, lead, actions) {
    return el('div', { class: 'page-head' }, [el('div', null, [el('p', { class: 'eyebrow', text: eyebrow }), el('h2', { text: title }), lead ? el('p', { class: 'lead', text: lead }) : null]), actions ? el('div', { class: 'page-actions' }, actions) : null]);
  }
  function eqfOptions() { return Object.keys(P.EQF_SETS).map(function (id) { var c = P.EQF_SETS[id].confidence; return [id, P.EQF_SETS[id].label + '（' + (c === 'high' ? '高' : c === 'medium' ? '中' : '低') + '）']; }); }
  function yfOptions() { return Object.keys(P.YF_SETS).map(function (id) { return [id, P.YF_SETS[id].label]; }); }
  function yieldOptions() { return Object.keys(P.YIELD_SETS).map(function (id) { return [id, P.YIELD_SETS[id].label]; }); }
  function gridOptions() { var o = [['0.5306', '全国 0.5306（2023）']]; Object.keys(P.PROVINCES).forEach(function (k) { o.push([String(P.PROVINCES[k]), k + ' ' + P.PROVINCES[k] + '（2023）']); }); return o; }
  function oceanOptions() { return [['account', '账户口径：海洋吸收 ÷ 化石排放（33.01%）'], ['anthro', '另一口径：海洋吸收 ÷ 人为排放（29.31%）']]; }
  function validOpt(v, options, fallback) { return options.some(function (o) { return String(o[0]) === String(v); }) ? v : fallback; }
  function snapshotTable(params) {
    if (!params || !params.length) { return null; }
    return disclosure('参数快照（' + params.length + ' 项，随结果一并导出）', 'database', [U.dataTable([{ label: '参数' }, { label: '值', num: true }, { label: '单位' }, { label: '数据年' }, { label: '来源' }, { label: '可信度' }], params.map(function (p) {
      return [p.id, p.value === null ? '未查到' : fmt(p.value, 4), p.unit, p.dataYear === null ? '—' : p.dataYear, p.url ? el('a', { href: p.url, target: '_blank', rel: 'noopener', text: p.source.slice(0, 40) + (p.source.length > 40 ? '…' : '') }) : p.source, U.badge(p.confidence)];
    }), { label: '参数快照' })]);
  }
  function disclosure(title, iconName, kids, open) {
    return el('details', { class: 'disclosure', open: open ? true : null }, [el('summary', null, [icon(iconName || 'layers'), el('span', { text: title }), el('span', { class: 'section-chevron' }, [icon('down')])]), el('div', { class: 'disclosure-body' }, kids)]);
  }
  function staleBanner(n) { return n ? U.notice('warn', '结果未更新', '请先修正 ' + n + ' 处标红的输入；下方仍是上一次有效输入的结果。') : null; }
  function errorSetter(errors, key, after) {
    return function (res) { if (res.ok) { delete errors[key]; } else { errors[key] = res.message; } after(res); };
  }

  // ================= 个人研究版 =================
  var PERSONAL_DEFAULTS = {
    area: 'national', householdSize: 2.52,
    answers: { meat: 1.0, animal: 1.0, plant: 1.0 },
    quick: { electricity: 1.0, goods: 1.0 },
    electricityMode: 'quick',
    housing: { electricity_kWh: null, naturalGas_m3: null, lpg_kg: null, coal_kg: null },
    transport: { car_km: null, car_type: 'gasoline', car_l_per100km: 7.5, ev_kWh: null, bus_pkm: null, rail_pkm: null, hsr_pkm: null, air_pkm: null },
    foodMode: 'quick', amounts: {},
    opts: { eqfSet: 'nfa-2026-derived', yieldSet: 'fao-2024', oceanMode: 'account', gridFactor: 0.5306, scalableShare: 0.5 }
  };
  function restorePersonal(savedP) {
    var p = ST.mergeKnown(PERSONAL_DEFAULTS, savedP);
    var d = PERSONAL_DEFAULTS;
    p.area = oneOf(p.area, ['national', 'urban', 'rural'], d.area);
    p.electricityMode = oneOf(p.electricityMode, ['quick', 'actual'], d.electricityMode);
    p.foodMode = oneOf(p.foodMode, ['quick', 'detailed'], d.foodMode);
    p.transport.car_type = oneOf(p.transport.car_type, ['gasoline', 'diesel', 'ev'], d.transport.car_type);
    p.opts.eqfSet = validOpt(p.opts.eqfSet, eqfOptions(), d.opts.eqfSet);
    p.opts.yieldSet = validOpt(p.opts.yieldSet, yieldOptions(), d.opts.yieldSet);
    p.opts.oceanMode = oneOf(p.opts.oceanMode, ['account', 'anthro'], d.opts.oceanMode);
    if (!gridOptions().some(function (o) { return Number(o[0]) === p.opts.gridFactor; })) { p.opts.gridFactor = d.opts.gridFactor; }
    ['meat', 'animal', 'plant'].forEach(function (k) { if (!C.QUICK[k].options.some(function (o) { return o[1] === p.answers[k]; })) { p.answers[k] = 1; } });
    ['electricity', 'goods'].forEach(function (k) { if (!C.QUICK[k].options.some(function (o) { return o[1] === p.quick[k]; })) { p.quick[k] = 1; } });
    var valid = {}; P.PRODUCTS.forEach(function (x) { if (x.baseline) { valid[x.id] = true; } });
    Object.keys(p.amounts).forEach(function (k) { if (!valid[k] || p.amounts[k] < 0) { delete p.amounts[k]; } });
    if (!(p.householdSize > 0 && p.householdSize <= 30)) { p.householdSize = d.householdSize; }
    if (!(p.opts.scalableShare >= 0 && p.opts.scalableShare <= 1)) { p.opts.scalableShare = d.opts.scalableShare; }
    return p;
  }
  var personal = restorePersonal(saved.personal);
  var pErrors = {};
  var pLast = null;

  function personalInput() {
    var p = personal;
    return {
      area: p.area, householdSize: p.householdSize,
      food: { mode: p.foodMode, answers: clone(p.answers), amounts: clone(p.amounts) },
      quick: { electricity: p.quick.electricity, goods: p.quick.goods },
      housing: { electricity_kWh: p.electricityMode === 'actual' ? p.housing.electricity_kWh : null, naturalGas_m3: p.housing.naturalGas_m3, lpg_kg: p.housing.lpg_kg, coal_kg: p.housing.coal_kg },
      transport: clone(p.transport),
      scalableShare: p.opts.scalableShare,
      goodsLevel: p.quick.goods
    };
  }

  function renderPersonal(page) {
    U.clear(page);
    pErrors = {};
    var p = personal;
    var resultPane = el('div', { class: 'split-result', id: 'personal-result', 'aria-live': 'polite' });
    function changed() { refreshPersonal(resultPane); }
    function num(obj, key, o) {
      return U.numberField(Object.assign({ key: key, value: obj[key], optional: true, min: 0, debounceMs: 150, onChange: errorSetter(pErrors, key + (o.errKey || ''), function (res) { if (res.ok) { obj[key] = res.value; } changed(); }) }, o)).node;
    }
    function quickSelect(store, key) {
      var q = C.QUICK[key];
      return U.selectField({ key: key, label: q.label, options: q.options.map(function (o) { return [String(o[1]), o[0] + '（×' + o[1] + '）']; }), value: String(store[key]), onChange: function (v) { store[key] = parseFloat(v); changed(); } }).node;
    }
    function toggleGroup(kids, visible) { var g = el('div', { class: 'stack-col', hidden: !visible }, kids); return g; }

    // 食物明细表：地区变化时只重绘表体
    var foodBody = el('tbody');
    function renderFoodRows() {
      U.clear(foodBody);
      P.PRODUCTS.filter(function (x) { return x.baseline; }).forEach(function (prod) {
        var base = prod.baseline[p.area] !== undefined ? prod.baseline[p.area] : prod.baseline.national;
        var f = U.numberField({ key: 'food-' + prod.id, label: prod.name, value: p.amounts[prod.id], optional: true, min: 0, placeholder: String(base), debounceMs: 150, onChange: errorSetter(pErrors, 'food.' + prod.id, function (res) { if (res.ok) { if (res.value === null) { delete p.amounts[prod.id]; } else { p.amounts[prod.id] = res.value; } } changed(); }) });
        f.node.querySelector('.field-label').classList.add('sr-only');
        foodBody.appendChild(el('tr', { 'data-product': prod.name }, [el('th', { scope: 'row' }, [el('span', { class: 'cell-title', text: prod.name }), prod.parts ? el('small', { class: 'cell-sub', text: prod.parts }) : null]), el('td', null, [f.node]), el('td', { class: 'num', text: fmt(base, 1) })]));
      });
    }
    renderFoodRows();
    var quickFood = toggleGroup([quickSelect(p.answers, 'meat'), quickSelect(p.answers, 'animal'), quickSelect(p.answers, 'plant')], p.foodMode === 'quick');
    var detailedFood = toggleGroup([U.notice('info', null, '填了实际数量的食品覆盖快速问卷；留空的食品按基线（占位数字）计算。'), el('div', { class: 'table-wrap' }, [el('table', { class: 'table food-table' }, [el('thead', null, [el('tr', null, [el('th', { text: '食物与构成' }), el('th', { text: '实际数量（kg/人·年）' }), el('th', { class: 'num', text: '基线' })])]), foodBody])])], p.foodMode === 'detailed');
    var elecQuick = toggleGroup([quickSelect(p.quick, 'electricity')], p.electricityMode === 'quick');
    var elecActual = toggleGroup([num(p.housing, 'electricity_kWh', { label: '家庭年用电量', unit: 'kWh/年', hint: '全国人均生活用电 997 kWh/年（2023，《中国统计年鉴2025》表 9-13）' })], p.electricityMode === 'actual');
    var fuelCar = toggleGroup([num(p.transport, 'car_l_per100km', { label: '百公里油耗', unit: 'L', hint: '默认 7.5' })], p.transport.car_type !== 'ev');
    var evCar = toggleGroup([num(p.transport, 'ev_kWh', { label: '电动车年耗电', unit: 'kWh', hint: '留空按 0.16 kWh/km 估算' })], p.transport.car_type === 'ev');

    var form = el('div', { class: 'split-form', id: 'personal-form' }, [
      U.section({ id: 'basic', title: '基本信息', sub: '地区与家庭人数', icon: 'home', open: true }, [
        U.segmented({ field: '常住地区与城乡', hint: '决定食品消费基线', value: p.area, options: [['national', '全国平均'], ['urban', '城镇'], ['rural', '农村']], onChange: function (v) { p.area = v; renderFoodRows(); changed(); } }).node,
        U.numberField({ key: 'householdSize', label: '共同居住人数', unit: '人', value: p.householdSize, minExclusive: 0, max: 30, hint: '家庭能源按人数分摊到个人', debounceMs: 150, onChange: errorSetter(pErrors, 'householdSize', function (res) { if (res.ok) { p.householdSize = res.value; } changed(); }) }).node
      ]),
      U.section({ id: 'food', title: '饮食', sub: '快速问卷或逐项清单', icon: 'food', open: true }, [
        U.segmented({ field: '食物数据来源', value: p.foodMode, options: [['quick', '快速问卷倍数'], ['detailed', '逐项实际数量']], onChange: function (v) { p.foodMode = v; quickFood.hidden = v !== 'quick'; detailedFood.hidden = v !== 'detailed'; changed(); } }).node,
        quickFood, detailedFood
      ]),
      U.section({ id: 'energy', title: '家庭能源', sub: '电、天然气、液化石油气、煤', icon: 'bolt', open: true }, [
        U.segmented({ field: '家庭用电口径', value: p.electricityMode, options: [['quick', '按相对水平'], ['actual', '填实际电量']], onChange: function (v) { p.electricityMode = v; elecQuick.hidden = v !== 'quick'; elecActual.hidden = v !== 'actual'; changed(); } }).node,
        elecQuick, elecActual,
        el('div', { class: 'row3' }, [num(p.housing, 'naturalGas_m3', { label: '管道天然气', unit: 'm³/年' }), num(p.housing, 'lpg_kg', { label: '液化石油气', unit: 'kg/年' }), num(p.housing, 'coal_kg', { label: '生活用煤', unit: 'kg/年' })]),
        el('p', { class: 'field-hint', text: '燃料均按家庭年用量填写，再按共同居住人数分摊。' })
      ]),
      U.section({ id: 'transport', title: '交通', sub: '小汽车与公共交通', icon: 'car', open: true }, [
        el('div', { class: 'row2' }, [num(p.transport, 'car_km', { label: '小汽车里程', unit: 'km/年' }), U.segmented({ field: '动力', value: p.transport.car_type, options: [['gasoline', '汽油'], ['diesel', '柴油'], ['ev', '纯电']], onChange: function (v) { p.transport.car_type = v; fuelCar.hidden = v === 'ev'; evCar.hidden = v !== 'ev'; changed(); } }).node]),
        fuelCar, evCar,
        el('div', { class: 'row2' }, [num(p.transport, 'bus_pkm', { label: '公交', unit: '人公里/年' }), num(p.transport, 'rail_pkm', { label: '轨道交通', unit: '人公里/年', hint: '按高铁系数' })]),
        el('div', { class: 'row2' }, [num(p.transport, 'hsr_pkm', { label: '高铁', unit: '人公里/年' }), num(p.transport, 'air_pkm', { label: '民航', unit: '人公里/年', hint: '飞行阶段 95.3 gCO₂/人公里，不含高空非 CO₂ 效应' })])
      ]),
      U.section({ id: 'goods', title: '消费', sub: '商品与私人服务', icon: 'bag', open: true }, [quickSelect(p.quick, 'goods')]),
      U.section({ id: 'assumptions', title: '参数与假设', sub: '均衡因子、单产、海洋吸收、电网因子、分摊比例', icon: 'sliders' }, [
        U.selectField({ label: '均衡因子集', options: eqfOptions(), value: p.opts.eqfSet, onChange: function (v) { p.opts.eqfSet = v; changed(); } }).node,
        U.selectField({ label: '世界单产集', options: yieldOptions(), value: p.opts.yieldSet, onChange: function (v) { p.opts.yieldSet = v; changed(); } }).node,
        U.selectField({ label: '海洋吸收份额口径', options: oceanOptions(), value: p.opts.oceanMode, onChange: function (v) { p.opts.oceanMode = v; changed(); } }).node,
        U.selectField({ label: '电网因子（kgCO₂/kWh）', options: gridOptions(), value: String(p.opts.gridFactor), onChange: function (v) { p.opts.gridFactor = parseFloat(v); changed(); } }).node,
        U.numberField({ key: 'scalableShare', label: '社会分摊中随消费缩放的比例', value: p.opts.scalableShare, min: 0, max: 1, hint: '其余按国家人均固定；GFN 未公开政府与军队的分摊公式，这是可调假设。', debounceMs: 150, onChange: errorSetter(pErrors, 'scalableShare', function (res) { if (res.ok) { p.opts.scalableShare = res.value; } changed(); }) }).node
      ])
    ]);
    var resetBtn = U.button({ text: '恢复默认输入', icon: 'reset', kind: 'ghost', onClick: function () {
      var snap = clone(personal);
      personal = clone(PERSONAL_DEFAULTS); renderPersonal(page); store.save('personal', personal);
      U.toast('已恢复个人研究版默认输入。', { action: { label: '撤销', run: function () { personal = snap; renderPersonal(page); store.save('personal', personal); } } });
    } });
    page.appendChild(pageHead('个人研究版', '个人生态足迹（研究口径）', '快速问卷或逐项清单；清单法直接部分与校准分摊分开显示，每个参数带来源与数据年。', [resetBtn]));
    page.appendChild(el('div', { class: 'split' }, [form, resultPane]));
    refreshPersonal(resultPane);
  }

  function refreshPersonal(pane) {
    var n = Object.keys(pErrors).length;
    if (!n) {
      var input = personalInput();
      try { pLast = { res: C.personalFootprint(input, { eqfSet: personal.opts.eqfSet, yieldSet: personal.opts.yieldSet, oceanMode: personal.opts.oceanMode, gridFactor: personal.opts.gridFactor }), input: input, error: null }; }
      catch (e) { pLast = { res: pLast && pLast.res, input: pLast && pLast.input, error: e.message }; }
      store.save('personal', personal);
      if (pLast.res && !pLast.error) { publish('personal', pLast.res, pLast.input); }
    }
    U.clear(pane);
    pane.appendChild(staleBanner(n) || el('span', { hidden: true }));
    if (pLast && pLast.error) { pane.appendChild(U.notice('bad', '计算出错', pLast.error)); }
    if (pLast && pLast.res) { renderPersonalResult(pane, pLast.res); }
  }

  function renderPersonalResult(pane, res) {
    var world = P.ACCOUNTS.world, china = P.ACCOUNTS.china;
    var m = res.by_module, a = res.allocation, T = res.total_gha;
    var parts = [
      { label: '食物（清单法）', value: m.food.gha, cls: 'c-food', note: '实物量 ÷ 世界单产 × 均衡因子' },
      { label: '居住能源（清单法）', value: m.housing.gha, cls: 'c-housing', note: '排放量 × K；电量 ' + (m.housing.electricity_kWh === null ? '未填' : fmt(m.housing.electricity_kWh, 0) + ' kWh（家庭）') },
      { label: '交通（清单法）', value: m.transport.gha, cls: 'c-transport', note: '排放量 × K' },
      { label: '建设用地（国家人均固定）', value: m.built.gha, cls: 'c-built', note: '人均住房面积基线未核到，不随面积缩放' },
      { label: '林产品（国家人均固定）', value: m.forest.gha, cls: 'c-forest', note: '2023 年账户人均' },
      { label: '校准分摊（随消费缩放）', value: a.scaled_gha, cls: 'c-scaled', note: '缩放比例 ' + a.scalable_share + '，消费倍数 ' + a.ratio + ' × 商品水平 ' + a.goods_level },
      { label: '校准分摊（国家人均固定）', value: a.fixed_gha, cls: 'c-fixed', note: '政府消费、固定资本形成等' }
    ];
    var landTotal = C.LANDS.reduce(function (s, l) { return s + (res.direct.gha_by_land[l] || 0); }, 0);
    pane.appendChild(U.card({ title: '个人结果', icon: 'user', class: 'personal-kpis' }, [
      U.kpiGrid([
        { k: '人均生态足迹', v: fmt(T, 2), u: 'gha/人·年' },
        { k: '需要几个地球', v: fmt(res.planets, 2), u: '分母：世界人均承载力 ' + res.world_biocapacity_per_capita + ' gha', tone: 'blue' },
        { k: '个人超载日', v: res.overshoot_day_of_year === null ? '未超载' : '第 ' + res.overshoot_day_of_year + ' 天', u: '365 ÷ 地球数' },
        { k: '清单法覆盖率', v: pct(res.coverage), u: '其余为校准分摊' }
      ]),
      el('p', { class: 'compare-note', style: 'margin-top:.75rem', text: '对照：中国 2023 年人均消费足迹 ' + china['2023'].efc_percapita + ' gha（2026 版账户）；世界 2023 年人均生产足迹 ' + world['2023'].efp_percapita + ' gha、2025 年估计 ' + world['2025'].efp_percapita + ' gha；世界人均承载力 2023 年 ' + world['2023'].biocap_percapita + '、2025 年 ' + world['2025'].biocap_percapita + ' gha。' })
    ]));
    pane.appendChild(U.card({ title: '分模块', sub: '清单法直接部分与校准分摊分开显示', icon: 'layers' }, [
      U.stackedBar(parts, '个人足迹分模块构成'),
      U.dataTable([{ label: '模块' }, { label: 'gha/人·年', num: true }, { label: '占总量', num: true }, { label: '说明' }], parts.map(function (x) { return [x.label, fmt(x.value), pct(x.value / T), x.note]; }).concat([{ cls: 'is-total', cells: ['合计', fmt(T, 2), '100%', '账户人均 ' + res.baseline.national_per_capita_efc + ' gha；清单法覆盖的国家人均值 ' + res.baseline.national_direct_gha + ' gha；缺口 ' + res.baseline.gap + ' gha'] }]), { label: '分模块' })
    ]));
    pane.appendChild(U.card({ title: '分地类（清单法直接部分）', icon: 'map' }, [
      U.bars(C.LANDS.map(function (l) { var v = res.direct.gha_by_land[l] || 0; return { label: C.LAND_NAMES[l], value: v, share: landTotal > 0 ? v / landTotal : 0, cls: 'c-' + l, valueText: fmt(v, 4) + ' gha' }; }))
    ]));
    pane.appendChild(U.card({ title: '碳排放清单', sub: '与足迹账户并行，不折算成 gha', icon: 'flame' }, [
      U.dataTable([{ label: '项目' }, { label: '吨 CO₂ 或 CO₂e', num: true }, { label: '口径' }], [
        ['食物', fmt(res.co2.food_tCO2e), '消费端生命周期 CO₂e（CFLCAD）'],
        ['居住能源', fmt(res.co2.energy_tCO2), '直接 CO₂'],
        ['交通', fmt(res.co2.transport_tCO2), '直接 CO₂'],
        { cls: 'is-total', cells: ['合计（混合口径，仅供参考）', fmt(res.co2.mixed_total), '两种口径相加，仅作量级参考'] }
      ], { label: '碳排放清单' }),
      el('p', { class: 'compare-note', style: 'margin-top:.75rem', text: '对照：按 2026 版账户，中国 2023 年人均消费碳足迹 ' + fmt(china['2023'].efc_components_percapita.carbon, 3) + ' gha，折合 ' + fmt(china['2023'].efc_components_percapita.carbon / C.carbonK({ eqfSet: 'nfa-2026-derived' }).K, 2) + ' tCO₂/人（生产 + 进口 − 出口口径，含政府消费与固定资本形成）。' })
    ]));
    if (res.warnings.length) { pane.appendChild(U.notice('warn', '提示', res.warnings)); }
    if (res.missing.length) { pane.appendChild(U.notice('bad', '缺项（未计入，未用零填充）', res.missing)); }
    pane.appendChild(disclosure('食物分项明细', 'food', [U.dataTable([{ label: '食物' }, { label: '数量', num: true }, { label: '世界单产', num: true }, { label: '地类' }, { label: 'gha', num: true }], res.by_module.food.items.map(function (it) { return [it.name, fmt(it.amount, 1) + ' ' + it.unit, fmt(it.yield, 1) + (it.yieldFallback ? '（旧值）' : ''), C.LAND_NAMES[it.land], fmt(it.gha, 4)]; }), { label: '食物分项明细' })]));
    pane.appendChild(disclosure('交通分项明细', 'car', [res.by_module.transport.items.length ? U.dataTable([{ label: '方式' }, { label: '活动量' }, { label: 'tCO₂', num: true }, { label: '系数' }], res.by_module.transport.items.map(function (it) { return [it.mode, it.activity, fmt(it.co2_t, 4), it.factor]; }), { label: '交通分项明细' }) : U.emptyState('未填写交通活动。', 'car')]));
    var snap = snapshotTable(res.params); if (snap) { pane.appendChild(snap); }
  }

  // ================= 区域 =================
  var ROW_TPL = { product: 'grain', amount: null };
  var REGIONAL_DEFAULTS = {
    name: '', year: 2024, population: 100000, popType: '年末常住人口',
    bio: [{ product: 'grain', amount: null }, { product: 'vegetables', amount: null }, { product: 'meat', amount: null }],
    imports: [], exports: [],
    fuels: {}, electricity_kWh: null, gridFactor: 0.5306, boundary: 'terminal',
    builtUp_ha: null,
    areas: { crop: null, orchard: null, forest: null, grazing: null, fishing: null, built: null },
    opts: { eqfSet: 'nfa-2026-derived', yfSet: 'china-2026-derived', yieldSet: 'fao-2024', oceanMode: 'account' }
  };
  function restoreRegional(savedR) {
    var g = ST.mergeKnown(REGIONAL_DEFAULTS, savedR, { bio: ROW_TPL, imports: ROW_TPL, exports: ROW_TPL });
    var d = REGIONAL_DEFAULTS;
    var ids = P.PRODUCTS.map(function (x) { return x.id; });
    ['bio', 'imports', 'exports'].forEach(function (k) { g[k] = g[k].filter(function (r) { return ids.indexOf(r.product) >= 0 && (r.amount === null || r.amount >= 0); }); });
    var fuelIds = P.FUELS.map(function (f) { return f.id; });
    Object.keys(g.fuels).forEach(function (k) { if (fuelIds.indexOf(k) < 0 || g.fuels[k] < 0) { delete g.fuels[k]; } });
    g.boundary = oneOf(g.boundary, ['primary', 'terminal'], d.boundary);
    g.opts.eqfSet = validOpt(g.opts.eqfSet, eqfOptions(), d.opts.eqfSet);
    g.opts.yfSet = validOpt(g.opts.yfSet, yfOptions(), d.opts.yfSet);
    g.opts.yieldSet = validOpt(g.opts.yieldSet, yieldOptions(), d.opts.yieldSet);
    g.opts.oceanMode = oneOf(g.opts.oceanMode, ['account', 'anthro'], d.opts.oceanMode);
    if (!(g.population > 0)) { g.population = d.population; }
    return g;
  }
  var regional = restoreRegional(saved.regional);
  var rErrors = {};
  var rLast = null;

  function regionalInput() {
    var g = regional;
    var areas = { crop: (g.areas.crop || 0) + (g.areas.orchard || 0), forest: g.areas.forest, grazing: g.areas.grazing, fishing: g.areas.fishing, built: g.areas.built };
    return {
      name: g.name, year: g.year, population: g.population,
      bio: g.bio.filter(function (b) { return b.amount !== null && b.amount > 0; }).map(clone),
      bioImports: g.imports.filter(function (b) { return b.amount !== null && b.amount > 0; }).map(clone),
      bioExports: g.exports.filter(function (b) { return b.amount !== null && b.amount > 0; }).map(clone),
      energy: { fuels: clone(g.fuels), electricity_kWh: g.electricity_kWh, gridFactor: g.gridFactor, boundary: g.boundary },
      builtUp_ha: g.builtUp_ha,
      areas: areas
    };
  }
  function loadSanming() {
    var d = K.SANMING;
    var g = clone(REGIONAL_DEFAULTS);
    g.name = '三明市'; g.year = 2020; g.population = d.population.census2020; g.popType = '年末常住人口（七普）';
    g.bio = d.bio.map(function (b) { return { product: b.product, amount: b.amount }; });
    g.fuels = Object.assign({}, d.energy);
    g.fuels.otherkerosene = d.energy.kerosene;
    delete g.fuels.kerosene;
    g.electricity_kWh = d.electricity_kWh; g.gridFactor = P.value('elec.co2.福建'); g.boundary = 'primary';
    g.builtUp_ha = d.land.built;
    g.areas = { crop: d.land.crop, orchard: d.land.orchard, forest: d.land.forest, grazing: d.land.grazing, fishing: d.land.waterDerived, built: d.land.built };
    g.opts = { eqfSet: 'legacy-1999', yfSet: 'italy-1999', yieldSet: 'legacy-1990s', oceanMode: 'account' };
    return g;
  }
  function loadSanming2023() {
    var d = K.SANMING2023;
    var g = clone(REGIONAL_DEFAULTS);
    g.name = '三明市'; g.year = 2023; g.population = d.population; g.popType = '年末常住人口';
    g.bio = [];
    g.builtUp_ha = d.areas.built;
    g.areas = { crop: d.areas.crop, orchard: d.areas.orchard, forest: d.areas.forest, grazing: d.areas.grazing, fishing: null, built: d.areas.built };
    return g;
  }
  function emptyRegional() { var g = clone(REGIONAL_DEFAULTS); g.bio = [{ product: 'grain', amount: null }]; return g; }

  function renderRegional(page) {
    U.clear(page);
    rErrors = {};
    var g = regional;
    var resultPane = el('div', { class: 'split-result', id: 'regional-result', 'aria-live': 'polite' });
    function changed() { refreshRegional(resultPane); }
    function num(obj, key, o) {
      return U.numberField(Object.assign({ key: key, value: obj[key], optional: true, min: 0, debounceMs: 200, onChange: errorSetter(rErrors, (o.prefix || '') + key, function (res) { if (res.ok) { obj[key] = res.value; } changed(); }) }, o)).node;
    }
    function preset(label, make) {
      return U.button({ text: label, kind: 'ghost', size: 'sm', onClick: function () {
        var snap = clone(regional);
        regional = make(); renderRegional(page);
        U.toast('已' + label.replace(/^载入/, '载入') + '。', { action: { label: '撤销', run: function () { regional = snap; renderRegional(page); store.save('regional', regional); } } });
      } });
    }
    var productOpts = P.PRODUCTS.map(function (x) { return [x.id, x.name + '（' + x.unit + '）']; });
    function rowList(list, key, addText) {
      var box = el('div', { class: 'row-list', 'data-list': key });
      function draw() {
        U.clear(box);
        Object.keys(rErrors).forEach(function (k) { if (k.indexOf(key + '.') === 0) { delete rErrors[k]; } });
        if (!list.length) { box.appendChild(el('p', { class: 'field-hint', text: '还没有数据行。' })); }
        list.forEach(function (row, idx) {
          var prod = U.selectField({ label: '产品', options: productOpts, value: row.product, onChange: function (v) { row.product = v; changed(); } });
          var amt = U.numberField({ label: '数量（kg 或 m³）', value: row.amount, optional: true, min: 0, debounceMs: 200, onChange: errorSetter(rErrors, key + '.' + idx, function (res) { if (res.ok) { row.amount = res.value; } changed(); }) });
          var del = U.button({ icon: 'trash', kind: 'ghost', class: 'btn-icon', ariaLabel: '删除第 ' + (idx + 1) + ' 行', onClick: function () { list.splice(idx, 1); draw(); changed(); } });
          amt.input.setAttribute('placeholder', '数量（kg 或 m³）');
          box.appendChild(el('div', { class: 'row-item' }, [prod.node, amt.node, del]));
        });
        box.appendChild(U.button({ text: addText, icon: 'plus', kind: 'ghost', size: 'sm', onClick: function () { list.push({ product: 'grain', amount: null }); draw(); changed(); var inputs = box.querySelectorAll('input'); if (inputs.length) { inputs[inputs.length - 1].focus(); } } }));
      }
      draw();
      return box;
    }
    var fuelRows = P.FUELS.map(function (f) {
      var inp = U.numberField({ label: f.name, value: g.fuels[f.id], optional: true, min: 0, debounceMs: 200, onChange: errorSetter(rErrors, 'fuel.' + f.id, function (res) { if (res.ok) { if (res.value === null) { delete g.fuels[f.id]; } else { g.fuels[f.id] = res.value; } } changed(); }) });
      inp.node.querySelector('.field-label').classList.add('sr-only');
      return [el('div', null, [el('span', { class: 'cell-title', text: f.name }), el('small', { class: 'cell-sub', text: '单位：' + f.unit })]), inp.node, el('small', { class: 'cell-sub', text: (f.ncvEntry.value === null ? '低位发热量未查到' : fmt(f.ncvEntry.value, 3) + ' GJ/' + f.unit) + ' · ' + fmt(f.ccEntry.value, 1) + ' tC/TJ · 氧化率 ' + fmt(f.oxEntry.value, 2) })];
    });
    var form = el('div', { class: 'split-form', id: 'regional-form' }, [
      U.section({ id: 'basic', title: '基本信息', sub: '名称、年份、人口与预置数据', icon: 'map', open: true }, [
        el('div', { class: 'row2' }, [U.textField({ label: '区域名称', value: g.name, onChange: function (v) { g.name = v; changed(); } }).node, num(g, 'year', { label: '核算年份', integer: true, min: 1900, max: 2100 })]),
        U.numberField({ key: 'population', label: '人口', unit: '人', value: g.population, minExclusive: 0, debounceMs: 200, hint: '一个数全用；' + g.popType, onChange: errorSetter(rErrors, 'population', function (res) { if (res.ok) { g.population = res.value; } changed(); }) }).node,
        U.segmented({ field: '人口口径', value: g.popType, options: [['年末常住人口', '年末常住人口'], ['年平均人口', '年平均人口']].concat(['年末常住人口', '年平均人口'].indexOf(g.popType) < 0 ? [[g.popType, g.popType]] : []), onChange: function (v) { g.popType = v; changed(); } }).node,
        el('div', { class: 'field' }, [el('span', { class: 'field-label', text: '预置数据' }), el('div', { class: 'page-actions' }, [preset('载入三明 2020 原文数据', loadSanming), preset('载入三明 2023 土地底表', loadSanming2023), preset('清空', emptyRegional)]), el('span', { class: 'field-hint', text: '载入或清空会覆盖当前输入，可在提示中撤销。' })])
      ]),
      U.section({ id: 'bio', title: '生物资源（产量或消费量）', sub: '数量为 0 或空白的行不参与计算', icon: 'leaf', open: true }, [rowList(g.bio, 'bio', '添加一行')]),
      U.section({ id: 'trade', title: '调入 / 调出', sub: '提供后才给消费口径', icon: 'layers', open: g.imports.length > 0 || g.exports.length > 0 }, [
        el('h4', { class: 'subhead', text: '调入' }), rowList(g.imports, 'imports', '添加调入行'),
        el('h4', { class: 'subhead', text: '调出' }), rowList(g.exports, 'exports', '添加调出行')
      ]),
      U.section({ id: 'energy', title: '能源', sub: '口径、电力与分品种燃料', icon: 'bolt', open: true }, [
        U.segmented({ field: '能源口径', value: g.boundary, options: [['primary', '一次能源口径'], ['terminal', '终端口径']], hint: '一次能源口径含发电用燃料，电力不再单计；终端口径只计终端化石燃料，电力按排放因子计。两者同时给会重复计算。', onChange: function (v) { g.boundary = v; changed(); } }).node,
        U.selectField({ label: '电网因子（kgCO₂/kWh）', options: gridOptions(), value: String(g.gridFactor), onChange: function (v) { g.gridFactor = parseFloat(v); changed(); } }).node,
        num(g, 'electricity_kWh', { label: '用电量', unit: 'kWh', hint: '终端口径必填；一次能源口径下会被忽略并提示' }),
        disclosure('分品种燃料（' + P.FUELS.length + ' 种，含未查到热值的品种）', 'flame', [U.dataTable([{ label: '燃料' }, { label: '数量' }, { label: '热值 · 含碳量 · 氧化率' }], fuelRows, { class: 'fuel-table', label: '分品种燃料' })], Object.keys(g.fuels).length > 0)
      ]),
      U.section({ id: 'land', title: '土地面积（hm²）', sub: '供给侧承载力与需求侧建设用地', icon: 'globe', open: true }, [
        el('div', { class: 'row3' }, [num(g.areas, 'crop', { label: '耕地', prefix: 'area.' }), num(g.areas, 'orchard', { label: '园地（并入耕地）', prefix: 'area.' }), num(g.areas, 'forest', { label: '林地', prefix: 'area.' })]),
        el('div', { class: 'row3' }, [num(g.areas, 'grazing', { label: '草地', prefix: 'area.' }), num(g.areas, 'fishing', { label: '水域（渔场/内陆水域）', prefix: 'area.' }), num(g.areas, 'built', { label: '建设用地（承载力）', prefix: 'area.' })]),
        num(g, 'builtUp_ha', { label: '建设用地（需求侧压占面积）', hint: '缺省时列为缺项，不填零' })
      ]),
      U.section({ id: 'assumptions', title: '参数与假设', sub: '均衡因子、产量因子、单产、海洋吸收', icon: 'sliders' }, [
        U.selectField({ label: '均衡因子集', options: eqfOptions(), value: g.opts.eqfSet, onChange: function (v) { g.opts.eqfSet = v; changed(); } }).node,
        U.selectField({ label: '产量因子集', options: yfOptions(), value: g.opts.yfSet, hint: '选“账户隐含全球公顷/公顷”时不再乘均衡因子', onChange: function (v) { g.opts.yfSet = v; changed(); } }).node,
        U.selectField({ label: '世界单产集', options: yieldOptions(), value: g.opts.yieldSet, onChange: function (v) { g.opts.yieldSet = v; changed(); } }).node,
        U.selectField({ label: '海洋吸收份额口径', options: oceanOptions(), value: g.opts.oceanMode, onChange: function (v) { g.opts.oceanMode = v; changed(); } }).node
      ])
    ]);
    page.appendChild(pageHead('区域', '区域生态足迹与承载力', '默认生产口径；提供调入调出才给消费口径。缺项不填零，并给出敏感性分析。'));
    page.appendChild(el('div', { class: 'split' }, [form, resultPane]));
    refreshRegional(resultPane);
  }

  function refreshRegional(pane) {
    var n = Object.keys(rErrors).length;
    if (!n) {
      var input = regionalInput();
      var o = { eqfSet: regional.opts.eqfSet, yfSet: regional.opts.yfSet, yieldSet: regional.opts.yieldSet, oceanMode: regional.opts.oceanMode };
      try {
        var res = C.regionalFootprint(input, o);
        var sens = null;
        try { sens = C.regionalSensitivity(input, o); } catch (e2) { sens = null; }
        rLast = { res: res, sens: sens, input: input, error: null };
        publish('regional', res, input);
      } catch (e) { rLast = { res: rLast && rLast.res, sens: rLast && rLast.sens, input: rLast && rLast.input, error: e.message }; }
      store.save('regional', regional);
    }
    U.clear(pane);
    pane.appendChild(staleBanner(n) || el('span', { hidden: true }));
    if (rLast && rLast.error) { pane.appendChild(U.notice('bad', '计算出错', rLast.error)); }
    if (rLast && rLast.res) { renderRegionalResult(pane, rLast.res, rLast.sens); }
  }

  function renderRegionalResult(pane, res, sens) {
    var ef = res.ef_production;
    var deficit = res.deficit_per_capita_deducted;
    pane.appendChild(U.card({ title: '区域结果' + (res.name ? '：' + res.name : '') + (res.year ? '（' + res.year + ' 年）' : ''), icon: 'map' }, [
      U.kpiGrid([
        { k: '人均生态足迹（生产口径）', v: fmt(ef.per_capita, 3), u: 'gha/人·年' },
        { k: '人均承载力（不扣 12%）', v: fmt(res.bc.per_capita, 3), u: 'gha/人·年', tone: 'ok' },
        { k: '人均承载力（扣 12%）', v: fmt(res.bc.per_capita_deducted, 3), u: 'gha/人·年', tone: 'ok' },
        { k: '人均赤字（扣 12%）', v: fmt(deficit, 3), u: deficit > 0 ? 'gha/人·年 · 生态赤字' : 'gha/人·年 · 盈余', tone: deficit > 0 ? 'bad' : 'ok' },
        { k: '碳吸收地占足迹', v: pct(res.carbon_share), u: '碳 vs 非碳', tone: 'blue' }
      ]),
      el('div', { style: 'margin-top:.75rem' }, [res.ef_consumption ? U.notice('info', null, '消费口径人均足迹 ' + fmt(res.ef_consumption.per_capita, 3) + ' gha（= 生产 + 调入 − 调出，只调整了生物资源项）。') : el('p', { class: 'compare-note', text: '未提供调入调出数据，仅给生产口径。' })])
    ]));
    var maxLand = 0;
    C.LANDS.forEach(function (l) { maxLand = Math.max(maxLand, ef.gha_by_land[l] / res.population, res.bc.gha_by_land[l] / res.population); });
    pane.appendChild(U.card({ title: '分地类（人均 gha）', sub: '同一刻度下比较足迹与承载力', icon: 'layers', aside: el('div', { class: 'legend-inline' }, [el('span', null, [el('span', { class: 'dot c-carbon' }), '足迹']), el('span', null, [el('span', { class: 'dot c-bc' }), '承载力'])]) }, [
      el('div', { class: 'dual-bars' }, C.LANDS.map(function (l) {
        var e = ef.gha_by_land[l] / res.population, b = res.bc.gha_by_land[l] / res.population;
        function line(v, cls) { return el('div', { class: 'dual-line' }, [el('div', { class: 'bar-track' }, [el('div', { class: 'bar-fill ' + cls, style: 'width:' + (maxLand > 0 ? Math.min(100, v / maxLand * 100) : 0).toFixed(2) + '%' })]), el('em', { text: fmt(v, 4) })]); }
        return el('div', { class: 'dual-row' }, [el('span', { text: C.LAND_NAMES[l] }), line(e, 'c-carbon'), line(b, 'c-bc')]);
      })),
      disclosure('分地类数值表', 'database', [U.dataTable([{ label: '地类' }, { label: '足迹', num: true }, { label: '承载力', num: true }], C.LANDS.map(function (l) { return [C.LAND_NAMES[l], fmt(ef.gha_by_land[l] / res.population, 4), fmt(res.bc.gha_by_land[l] / res.population, 4)]; }), { label: '分地类' })])
    ]));
    pane.appendChild(U.card({ title: '碳', icon: 'flame' }, [U.dataTable([{ label: '项目' }, { label: '数值', num: true }, { label: '说明' }], [
      ['CO₂ 排放量（吨）', fmt(res.carbon.co2_t, 1), '按分品种燃料与电力'],
      ['K（gha·年/tCO₂）', fmt(res.carbon.K, 4), '区间 ' + fmt(res.carbon.K_low, 4) + '—' + fmt(res.carbon.K_high, 4) + '（只传播森林固碳率）'],
      ['碳吸收地（gha）', fmt(res.carbon.gha, 1), '区间 ' + fmt(res.carbon.gha_low, 1) + '—' + fmt(res.carbon.gha_high, 1)]
    ], { label: '碳' })]));
    if (res.warnings.length) { pane.appendChild(U.notice('warn', '提示', res.warnings)); }
    if (res.coverage.missing.length) { pane.appendChild(U.notice('bad', '缺项（未计入，未用零填充）', res.coverage.missing)); }
    if (sens) {
      pane.appendChild(U.card({ title: '敏感性分析（人均 gha）', sub: '“赤字是否稳健”看各情景的赤字符号是否一致', icon: 'sliders' }, [
        U.dataTable([{ label: '情景' }, { label: '足迹', num: true }, { label: '承载力', num: true }, { label: '承载力扣 12%', num: true }, { label: '赤字（扣 12%）', num: true }, { label: '碳占比', num: true }], sens.rows.map(function (row) { return [row.label, fmt(row.ef_per_capita, 3), fmt(row.bc_per_capita, 3), fmt(row.bc_deducted, 3), fmt(row.deficit, 3), pct(row.carbon_share)]; }), { label: '敏感性分析' }),
        el('p', { class: 'compare-note', style: 'margin-top:.75rem', text: '碳吸收地的不确定性来自森林固碳率 0.73 ± 0.37。' })
      ]));
    }
    pane.appendChild(disclosure('能源分品种', 'bolt', [U.dataTable([{ label: '燃料' }, { label: '数量', num: true }, { label: '单位' }, { label: 'tCO₂', num: true }, { label: '低位发热量' }, { label: '含碳量' }, { label: '氧化率' }], res.energy_detail.byFuel.map(function (f) {
      return [f.name, fmt(f.amount, 2), f.unit, f.co2_t === null ? '缺 ' + f.missing : fmt(f.co2_t, 1), f.ncv === null ? '未查到' : fmt(f.ncv, 3), fmt(f.cc, 1), fmt(f.ox, 2)];
    }).concat(res.energy_detail.electricity ? [['电力', fmt(res.energy_detail.electricity.kWh, 0), 'kWh', fmt(res.energy_detail.electricity.co2_t, 1), '—', '—', '因子 ' + res.energy_detail.electricity.gridFactor]] : []), { label: '能源分品种' })]));
    pane.appendChild(disclosure('生物资源分项', 'leaf', [res.bio_items.length ? U.dataTable([{ label: '产品' }, { label: '数量', num: true }, { label: '世界单产', num: true }, { label: '地类' }, { label: 'gha', num: true }], res.bio_items.map(function (it) { return [it.name, fmt(it.amount, 1) + ' ' + it.unit, fmt(it.yield, 1) + (it.yieldFallback ? '（旧值）' : ''), C.LAND_NAMES[it.land], fmt(it.gha, 1)]; }), { label: '生物资源分项' }) : U.emptyState('没有填写生物资源数量。', 'leaf')]));
    var snap = snapshotTable(res.params); if (snap) { pane.appendChild(snap); }
  }

  // ================= 算例复现 =================
  var CASE_YEARS = { fujian2006_2010: K.FUJIAN.years, changting2000_2005: K.CHANGTING.years };
  function renderCases(page) {
    U.clear(page);
    var ids = K.list();
    if (!ids.some(function (c) { return c.id === prefs.caseId; })) { prefs.caseId = ids[0].id; }
    var picker = el('div', { class: 'case-grid', role: 'group', 'aria-label': '选择算例' });
    var yearBox = el('div');
    var out = el('div', { class: 'stack-col', id: 'case-result', 'aria-live': 'polite' });
    ids.forEach(function (c) {
      var b = el('button', { type: 'button', class: 'case-card', 'aria-pressed': 'false', 'data-case': c.id }, [el('strong', { text: c.title }), el('small', { text: c.source }), c.hasSteps ? el('span', { class: 'badge badge-medium', text: '逐步修正' }) : el('span', { class: 'badge badge-low', text: '仅承载力' })]);
      b.addEventListener('click', function () { prefs.caseId = c.id; savePrefs(); draw(); });
      picker.appendChild(b);
    });
    function draw() {
      Array.prototype.forEach.call(picker.children, function (b) { var on = b.getAttribute('data-case') === prefs.caseId; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.classList.toggle('is-selected', on); });
      U.clear(yearBox);
      var years = CASE_YEARS[prefs.caseId];
      var year = years ? (years.indexOf(prefs.caseYears[prefs.caseId]) >= 0 ? prefs.caseYears[prefs.caseId] : years[years.length - 1]) : undefined;
      if (years) {
        yearBox.appendChild(U.segmented({ field: '年份', value: year, options: years.map(function (y) { return [y, y + ' 年']; }), onChange: function (v) { prefs.caseYears[prefs.caseId] = Number(v); savePrefs(); draw(); } }).node);
      }
      var res = K.reproduce(prefs.caseId, { year: year });
      U.clear(out);
      out.appendChild(U.card({ title: res.meta.title, sub: '来源：' + res.meta.source, icon: 'book' }, [
        res.steps.length ? el('ol', { class: 'timeline' }, res.steps.map(function (s, i) {
          return el('li', { class: 'tl-step' }, [el('span', { class: 'tl-dot', text: String(i) }), el('div', { class: 'tl-body' }, [
            el('h4', { text: s.label }),
            el('p', { text: s.why }),
            el('div', { class: 'tl-metrics' }, [
              metric('人均足迹', s.ef_per_capita, 4), metric('承载力', s.bc_per_capita, 4), metric('扣 12%', s.bc_deducted, 4), metric('赤字（扣 12%）', s.deficit_deducted, 4)
            ]),
            s.notes && s.notes.length ? el('ul', null, s.notes.map(function (n) { return el('li', { text: n }); })) : null
          ])]);
        })) : null,
        res.biocapacity ? el('div', { class: 'stack-col' }, [
          el('h4', { text: '生物承载力（2026 版参数）' }),
          U.dataTable([{ label: '地类' }, { label: 'gha', num: true }], C.LANDS.map(function (l) { return [C.LAND_NAMES[l], fmt(res.biocapacity.gha_by_land[l], 4)]; }), { label: '生物承载力' }),
          el('p', { text: '人均 ' + fmt(res.biocapacity.per_capita, 4) + ' gha；扣 12% 后 ' + fmt(res.biocapacity.per_capita_deducted, 4) + ' gha。' }),
          U.notice('warn', null, res.note)
        ]) : null
      ]));
      if (res.series) {
        out.appendChild(U.card({ title: '五年序列（人均 gha）', icon: 'layers' }, [U.dataTable([{ label: '年份' }, { label: '人口' }, { label: '原文足迹', num: true }, { label: '原文承载力', num: true }, { label: '表 3 赤字', num: true }, { label: '按可利用承载力的赤字', num: true }, { label: '单项修正足迹', num: true }, { label: '完整对调足迹', num: true }, { label: '完整对调承载力', num: true }, { label: '水域（原文）', num: true }, { label: '水域（15.1 kg 示意）', num: true }],
          res.series.map(function (r) { return [r.year, r.population, fmt(r.ef_paper, 4), fmt(r.bc_paper, 5), fmt(r.deficit_paper_table, 5), fmt(r.deficit_from_available, 5), fmt(r.ef_fossil_fix, 4), fmt(r.ef_full_fix, 4), fmt(r.bc_full_fix, 5), fmt(r.water_paper, 4), fmt(r.water_consumption_15_1kg, 4)]; }), { label: '五年序列' })]));
      }
      publish('case', res, { id: prefs.caseId, year: year === undefined ? null : year });
    }
    function metric(label, v, d) { return el('div', { class: 'metric' }, [el('small', { text: label }), el('strong', { text: fmt(v, d) })]); }
    page.appendChild(pageHead('算例复现', '三篇论文的原文数据与逐步修正', '每一步只改一处，并说明为什么改；数值随步骤累积，便于看清每处修正的影响。'));
    page.appendChild(el('div', { class: 'stack-col' }, [picker, yearBox, out]));
    draw();
  }

  // ================= 参数库 =================
  function renderParams(page) {
    U.clear(page);
    var all = P.list();
    var q = '', conf = 'all';
    var countNode = el('p', { class: 'mini', 'aria-live': 'polite' });
    var tableBox = el('div');
    var chips = [['all', '全部', all.length], ['high', '高', P.listByConfidence('high').length], ['medium', '中', P.listByConfidence('medium').length], ['low', '低', P.listByConfidence('low').length], ['missing', '未查到', P.listByConfidence('missing').length]];
    var chipBox = el('div', { class: 'filter-chips', role: 'group', 'aria-label': '按可信度筛选' }, chips.map(function (c) {
      var b = el('button', { type: 'button', class: 'filter-chip', 'aria-pressed': c[0] === 'all' ? 'true' : 'false', 'data-confidence': c[0] }, [el('span', { text: c[1] }), el('em', { text: String(c[2]) })]);
      b.addEventListener('click', function () { conf = c[0]; Array.prototype.forEach.call(chipBox.children, function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); draw(); });
      return b;
    }));
    function draw() {
      var needle = q.trim().toLowerCase();
      var rows = all.filter(function (e) {
        if (conf !== 'all' && e.confidence !== conf) { return false; }
        if (!needle) { return true; }
        return (e.id + ' ' + e.source + ' ' + e.note + ' ' + e.unit).toLowerCase().indexOf(needle) >= 0;
      });
      countNode.textContent = '显示 ' + rows.length + ' / ' + all.length + ' 项。高 ' + chips[1][2] + ' · 中 ' + chips[2][2] + ' · 低 ' + chips[3][2] + ' · 未查到 ' + chips[4][2] + '。';
      U.clear(tableBox);
      tableBox.appendChild(rows.length ? U.dataTable([{ label: '参数 ID' }, { label: '值', num: true }, { label: '单位' }, { label: '数据年' }, { label: '来源' }, { label: '可信度' }, { label: '备注' }], rows.map(function (e) {
        return [e.id, e.value === null ? '未查到' : fmt(e.value, 4), e.unit, e.dataYear === null ? '—' : e.dataYear, e.url ? el('a', { href: e.url, target: '_blank', rel: 'noopener', text: e.source }) : e.source, U.badge(e.confidence), e.note];
      }), { class: 'params-table', wrapClass: 'table-tall', label: '参数库' }) : U.emptyState('没有匹配的参数。换个关键词，或把可信度筛选改为“全部”。', 'database'));
    }
    var search = U.textField({ label: '搜索', placeholder: '参数名、来源或备注', leadingIcon: 'database', onChange: U.debounce(function (v) { q = v; draw(); }, 150) });
    search.input.setAttribute('type', 'search');
    page.appendChild(pageHead('参数库', '参数库（' + all.length + ' 项）', '每个参数带值、单位、数据年、来源链接与可信度；标“未查到”的参数不会被旧值冒充。'));
    page.appendChild(U.card({ class: 'params-card' }, [el('div', { class: 'params-bar' }, [search.node, el('div', { class: 'field' }, [el('span', { class: 'field-label', text: '可信度' }), chipBox])]), countNode, tableBox]));
    draw();
  }

  // ================= 说明 =================
  function renderAbout(page) {
    var article = document.getElementById('about-article');
    var toc = document.getElementById('about-toc');
    if (!article || !toc) { return; }
    U.clear(toc);
    toc.appendChild(el('strong', { text: '目录' }));
    Array.prototype.forEach.call(article.querySelectorAll('h2'), function (h, i) {
      h.id = 'about-' + (i + 1);
      var a = el('a', { href: '#/about', 'data-target': h.id, text: h.textContent });
      a.addEventListener('click', function (e) { e.preventDefault(); h.scrollIntoView({ block: 'start', behavior: U.reducedMotion() ? 'auto' : 'smooth' }); });
      toc.appendChild(a);
    });
  }

  // ================= 导出与打印 =================
  function exportJson() {
    var t = exportTarget();
    if (!t.entry) { U.toast(t.kind === 'classroom' ? '完成学生向导并揭晓结果后，才能导出课堂结果；教师面板可直接导出。' : '还没有可导出的结果。', { kind: 'warn' }); return; }
    var payload = { kind: t.kind, generatedAt: new Date().toISOString(), app: '生态足迹计算器', appVersion: APP_VERSION, paramsVersion: P.VERSION, accountsSource: P.ACCOUNTS.meta, input: t.entry.input, result: t.entry.result };
    var name = 'ecological-footprint-' + t.kind + '.json';
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var a = el('a', { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    U.toast('已导出' + (t.fromActive ? '' : '最近一次') + '「' + KIND_LABEL[t.kind] + '」结果：' + name, { kind: 'ok' });
  }
  function printResult() {
    var t = exportTarget();
    var area = document.getElementById('print-area');
    U.clear(area);
    if (!t.entry) { U.toast(t.kind === 'classroom' ? '完成学生向导并揭晓结果后，才能打印课堂结果。' : '还没有可打印的结果。', { kind: 'warn' }); return; }
    var r = t.entry.result;
    area.appendChild(el('h1', { text: '生态足迹计算结果 · ' + KIND_LABEL[t.kind] }));
    area.appendChild(el('p', { class: 'mini', text: '界面版本 ' + APP_VERSION + ' · 参数版本 ' + P.VERSION + ' · 生成时间 ' + new Date().toISOString() + ' · 账户来源：' + P.ACCOUNTS.meta.source }));
    if (t.kind === 'classroom') {
      area.appendChild(el('h2', { text: '高中课堂版：两本账' }));
      area.appendChild(U.kpiGrid([{ k: '已填写活动直接足迹', v: fmt(r.direct_gha, 3), u: 'gha/年' }, { k: '含未调查部分教学估算', v: fmt(r.total_gha, 3), u: 'gha/年' }, { k: '需要几个地球', v: fmt(r.planets, 2), u: '按完整教学估算' }]));
      area.appendChild(U.dataTable([{ label: '直接模块' }, { label: 'gha', num: true }, { label: '占直接足迹', num: true }], r.modules.map(function (m) { return [m.name, fmt(m.gha, 3), pct(m.share)]; }), { focusable: false }));
      area.appendChild(el('p', { class: 'mini', text: '固定用地、林产品、商品服务、公共消费与校准分摊合计 ' + fmt(r.other_gha, 3) + ' gha；社会分摊是模型假设。' }));
      var sv = EF.classroom.scenarios(t.entry.input);
      if (sv.actions.length) {
        area.appendChild(el('h2', { text: '方案情景对比' }));
        var rows = [['当前方案', fmt(sv.current.direct_gha, 3), fmt(sv.current.total_gha, 3), '—', '—']].concat(sv.actions.concat(sv.actions.length > 1 ? [sv.combined] : []).map(function (a) { return [a.label, fmt(a.result.direct_gha, 3), fmt(a.result.total_gha, 3), U.signed(-a.directSaved, 3), U.signed(-a.modelLinkedSaved, 3)]; }));
        area.appendChild(U.dataTable([{ label: '方案' }, { label: '直接足迹', num: true }, { label: '完整估算', num: true }, { label: '直接变化', num: true }, { label: '模型联动', num: true }], rows, { focusable: false }));
      }
      area.appendChild(el('h2', { text: '数据来源与适用边界' }));
      area.appendChild(U.dataTable([{ label: '来源类型' }, { label: '发布者 / 资料' }, { label: '数据期' }, { label: '适用边界' }], r.sources.map(function (s) { return [s.kind, s.publisher + '：' + s.table, s.dataYear, s.scope]; }), { focusable: false }));
    } else if (t.kind === 'personal') {
      area.appendChild(U.kpiGrid([{ k: '人均生态足迹', v: fmt(r.total_gha, 2), u: 'gha/人·年' }, { k: '几个地球', v: fmt(r.planets, 2), u: '' }, { k: '覆盖率', v: pct(r.coverage), u: '' }]));
      area.appendChild(U.dataTable([{ label: '模块' }, { label: 'gha', num: true }], [['食物', fmt(r.by_module.food.gha)], ['居住能源', fmt(r.by_module.housing.gha)], ['交通', fmt(r.by_module.transport.gha)], ['建设用地', fmt(r.by_module.built.gha)], ['林产品', fmt(r.by_module.forest.gha)], ['校准分摊（缩放）', fmt(r.allocation.scaled_gha)], ['校准分摊（固定）', fmt(r.allocation.fixed_gha)], ['合计', fmt(r.total_gha, 2)]], { focusable: false }));
      if (r.missing.length) { area.appendChild(U.notice('bad', '缺项：', r.missing)); }
    } else if (t.kind === 'regional') {
      area.appendChild(el('h2', { text: '区域：' + (r.name || '') + ' ' + (r.year || '') }));
      area.appendChild(U.kpiGrid([{ k: '人均足迹', v: fmt(r.ef_production.per_capita, 3), u: 'gha' }, { k: '承载力扣 12%', v: fmt(r.bc.per_capita_deducted, 3), u: 'gha' }, { k: '赤字', v: fmt(r.deficit_per_capita_deducted, 3), u: 'gha' }, { k: '碳占比', v: pct(r.carbon_share), u: '' }]));
      area.appendChild(U.dataTable([{ label: '地类' }, { label: '足迹', num: true }, { label: '承载力', num: true }], C.LANDS.map(function (l) { return [C.LAND_NAMES[l], fmt(r.ef_production.gha_by_land[l] / r.population, 4), fmt(r.bc.gha_by_land[l] / r.population, 4)]; }), { focusable: false }));
    } else {
      area.appendChild(el('h2', { text: '算例：' + r.meta.title }));
      area.appendChild(U.dataTable([{ label: '步骤' }, { label: '足迹', num: true }, { label: '承载力扣 12%', num: true }, { label: '赤字', num: true }], r.steps.map(function (s) { return [s.label, fmt(s.ef_per_capita, 4), fmt(s.bc_deducted, 4), fmt(s.deficit_deducted, 4)]; }), { focusable: false }));
    }
    if (r.warnings && r.warnings.length) { area.appendChild(U.notice('warn', '提示：', r.warnings)); }
    window.print();
  }

  // ================= 启动 =================
  var classroom = null;
  var PAGES = {
    classroom: function () { /* 启动时已挂载 */ },
    personal: renderPersonal,
    regional: renderRegional,
    cases: renderCases,
    params: renderParams,
    about: renderAbout
  };

  function init() {
    document.getElementById('brand-mark').appendChild(icon('leaf'));
    document.getElementById('app-version').textContent = APP_VERSION;
    document.getElementById('version2').textContent = P.VERSION;
    buildNav();
    buildToolbar();
    applyTheme();
    renderSaveStatus();
    classroom = EF.classroomUI.mount(document.getElementById('tab-classroom'), {
      store: store, saved: saved.classroom,
      onResult: function (result, input) { publish('classroom', result, input); },
      notify: function (msg, opts) { U.toast(msg, opts); }
    });
    state.rendered.classroom = true;
    var skip = document.querySelector('.skip-link');
    if (skip) { skip.addEventListener('click', function (e) { e.preventDefault(); document.getElementById('main').focus(); }); }
    window.addEventListener('hashchange', function () { var t = tabFromHash(); if (t) { activate(t); } });
    var initial = tabFromHash() || prefs.tab || 'classroom';
    if (!tabFromHash()) { try { window.history.replaceState(null, '', '#/' + initial); } catch (e) { /* file:// 下个别浏览器不允许 */ } }
    activate(initial);
    updateHeaderHeight();
    window.addEventListener('resize', U.debounce(updateHeaderHeight, 100));
    function flushSave() { if (store.pending()) { store.flush(); } }
    window.addEventListener('pagehide', flushSave);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') { flushSave(); } });
    store.notices.forEach(function (n) { U.toast(n, { kind: 'warn', timeout: 8000 }); });
    window.EF.app = { version: APP_VERSION, store: store, go: go, results: function () { return results; } };
  }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
}());
