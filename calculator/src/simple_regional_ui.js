/* 生态足迹计算器 · 简略版区域界面（simple_regional_ui.js）：城市 + 年份、城市基础与个人可调两部分，右侧对比 EF 与扣 12% 后的 BC 并画三张立体条形图；数值全部来自 EF.core.simple */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(null, require('./core/simple.js'), require('./classroom.js'));
  else { root.EF = root.EF || {}; root.EF.simpleRegionalUI = factory(root, null, null); }
}(typeof self !== 'undefined' ? self : this, function (root, SimpleLib, ClassroomLib) {
  'use strict';
  const libs = () => ({ Simple: SimpleLib || root.EF.core.simple, K: ClassroomLib || root.EF.classroom });
  const SAVE_KEY = 'simpleRegional', FOOD_STEP = 0.1, FOOD_MAX = 3, MAX_RESIDENTS = 1e9;
  const COMMUTE_ICONS = Object.freeze({ walk: 'walk', bus: 'bus', rail: 'train', gasoline: 'car', ev: 'plug' });
  const CHARTS = Object.freeze([
    Object.freeze({ key: 'bio', title: '生物资源足迹', sub: '食物与林产品对应的年度足迹，单位 gha。', icon: 'food' }),
    Object.freeze({ key: 'energy', title: '能源足迹', sub: '能源消费与隐含碳对应的年度足迹，单位 gha。', icon: 'bolt' }),
    Object.freeze({ key: 'land', title: '土地面积（折算承载力）', sub: '所选年份各地类面积折算的年度生物承载力（未扣 12%），单位 gha。', icon: 'globe' })
  ]);
  const AXIS_STEPS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const isNum = (x) => typeof x === 'number' && isFinite(x);
  const snap = (x, step, max) => Math.min(max, Math.max(0, Math.round(x / step) * step));

  /** 万 gha 显示：≥1 万时以“万”为单位，其余取整，只用于文字 */
  function ghaText(x) {
    if (!isNum(x)) return '—';
    return Math.abs(x) >= 1e4 ? `${(x / 1e4).toFixed(1)} 万` : String(Math.round(x));
  }
  /** 纵轴：把本图最大值向上取到 1/1.2/1.5/2/… × 10ⁿ，并给出 4 段刻度；只决定绘图比例 */
  function chartAxis(values) {
    const top = Math.max(0, ...values.filter(isNum));
    if (!(top > 0)) return { max: 1, ticks: [0, 1] };
    const unit = Math.pow(10, Math.floor(Math.log10(top))), max = AXIS_STEPS.find((s) => s * unit >= top * (1 - 1e-12)) * unit;
    return { max, ticks: [0, 1, 2, 3, 4].map((i) => max * i / 4) };
  }
  /** charts：Simple.regional() 的 result.charts；数值原样保留，只附加柱高百分比 */
  function chartModel(charts) {
    return CHARTS.map((def) => {
      const items = (charts && Array.isArray(charts[def.key]) ? charts[def.key] : []).map((item) => ({ land: item.land, label: item.label, value: isNum(item.value) ? item.value : null }));
      const axis = chartAxis(items.map((item) => item.value));
      return { ...def, axis, items: items.map((item) => ({ ...item, pct: item.value === null ? 0 : Math.max(0, Math.min(100, item.value / axis.max * 100)) })) };
    });
  }

  /** 只恢复城市、年份、核算人数和个人七项；五类食物在区域页统一为一个倍数 */
  function restore(saved) {
    const { Simple, K } = libs(), raw = saved && typeof saved === 'object' ? saved : {};
    const option = Simple.CITY_OPTIONS.find((c) => c.id === raw.city) || Simple.CITY_OPTIONS[0];
    const year = option.years.includes(Number(raw.year)) ? Number(raw.year) : option.years[0];
    const reference = Simple.cityYear(option.id, year).population;
    const residents = Number.isInteger(raw.residents) && raw.residents > 0 && raw.residents <= MAX_RESIDENTS ? raw.residents : reference;
    let personal, error = null;
    try { personal = Simple.normalizePersonal(raw.personal && typeof raw.personal === 'object' ? raw.personal : {}); }
    catch (e) { personal = Simple.normalizePersonal({}); error = `本地保存的简略版区域设置无效（${e.message}），个人部分已恢复默认值。`; }
    const foods = Simple.PERSONAL_FOOD_KEYS.map((k) => personal[k]);
    const foodScale = Number(snap(foods.reduce((sum, x) => sum + x, 0) / foods.length, FOOD_STEP, FOOD_MAX).toFixed(1));
    const next = { ...Object.fromEntries(Simple.PERSONAL_FOOD_KEYS.map((k) => [k, foodScale])), commute: personal.commute, monthlyKWh: K.electricityLevel(personal.monthlyKWh).monthlyKWh };
    return { input: { city: option.id, year, residents, personal: next }, foodScale, error };
  }

  function mount(container, hooks = {}) {
    const EF = root && root.EF, U = EF && EF.ui;
    if (!root || !root.document || !U) throw new Error('simpleRegionalUI.mount() 需要浏览器 DOM 和 EF.ui');
    const { Simple, K } = libs(), { el, fmt, icon } = U, LEVELS = K.ELECTRICITY_LEVELS;
    const first = restore(hooks.saved);
    let input = first.input, foodScale = first.foodScale, result = null, computeError = null, residentsError = null, dragging = false, raf = null, saveWarned = false, residentsField = null, previousEf = null;
    const notify = (msg, o) => (hooks.notify ? hooks.notify(msg, o) : U.toast(msg, o));
    const cloneInput = () => ({ ...input, personal: { ...input.personal } });
    const reference = (city, year) => Simple.cityYear(city, year);
    const compute = () => { try { result = Simple.regional(input); computeError = null; } catch (e) { result = null; computeError = e.message; } };
    const persistNow = () => {
      if (!hooks.store) return;
      try { hooks.store.save(SAVE_KEY, cloneInput()); }
      catch (e) { if (!saveWarned) { saveWarned = true; notify(`简略版区域设置未能保存到本机（${e.message}），本次结果不受影响。`, { kind: 'warn' }); } }
    };
    const publishNow = () => { if (result && !residentsError && hooks.onResult) hooks.onResult(result, cloneInput()); };
    const persist = U.debounce(persistNow, 150), publishSoon = U.debounce(publishNow, 150);
    const live = el('p', { class: 'sr-only', 'aria-live': 'polite', 'data-role': 'simple-regional-live' });
    const announce = U.debounce(() => { if (result) live.textContent = `${result.name}${result.year}年：生态${result.balance.status === 'deficit' ? '赤字' : '盈余'} ${ghaText(result.balance.absolute_gha)} gha/年。`; }, 600);

    const jumpBtn = U.jumpButton(() => pane);
    const bar = el('div', { class: 'cr-bar srg-bar-head' }, [
      el('div', { class: 'cr-bar-title' }, [el('span', { class: 'card-icon' }, [icon('map')]), el('div', null, [el('h2', { text: '区域' }), el('p', { text: '简略版 · 城市尺度 · 年度 · 城市基础加个人可调部分，对比生态足迹与承载力' })])]),
      el('div', { class: 'page-actions' }, [jumpBtn, U.button({ text: '恢复默认', icon: 'reset', kind: 'ghost', onClick: resetAll, attrs: { 'data-role': 'simple-regional-reset' } })])
    ]);
    const form = el('div', { class: 'split-form srg-settings', role: 'form', 'aria-label': '简略版区域设置' });
    const pane = el('div', { class: 'split-result srg-result', id: 'simple-regional-result', tabindex: '-1', 'aria-label': '简略版区域结果' });
    const baseSlot = el('div', { class: 'srg-part-values', 'data-role': 'simple-base-values', 'aria-live': 'polite' });
    const personalSlot = el('div', { class: 'srg-part-values', 'data-role': 'simple-personal-values', 'aria-live': 'polite' });
    U.clear(container); container.append(bar, el('div', { class: 'split srg-live', id: 'simple-regional-body' }, [form, pane]), live);

    function refreshNow() { if (raf !== null) { (root.cancelAnimationFrame || clearTimeout)(raf); raf = null; } compute(); renderResult(); persist(); publishSoon(); announce(); }
    const schedule = () => { if (raf === null) raf = (root.requestAnimationFrame || ((f) => setTimeout(f, 16)))(() => { raf = null; refreshNow(); }); };
    const settle = () => { persist.flush(); publishSoon.flush(); };
    function setPersonal(patch) {
      const next = { ...input.personal, ...patch };
      if (Object.keys(patch).every((k) => input.personal[k] === patch[k])) return false;
      try { Simple.normalizePersonal(next); input = { ...input, personal: next }; return true; } catch (e) { notify(e.message, { kind: 'warn' }); return false; }
    }
    const onSlide = (toPatch) => (v, final) => {
      dragging = !final;
      const changed = setPersonal(toPatch(v));
      if (final) { if (changed || raf !== null) refreshNow(); settle(); } else if (changed) schedule();
    };
    /** 换城市或年份时，核算人数若仍是原底表人口，就跟随新底表人口；手动改过的人数保持不变 */
    function moveTo(city, year) {
      const option = Simple.CITY_OPTIONS.find((c) => c.id === city) || Simple.CITY_OPTIONS[0];
      const nextYear = option.years.includes(Number(year)) ? Number(year) : option.years[0];
      const followed = input.residents === reference(input.city, input.year).population;
      input = { ...input, city: option.id, year: nextYear, residents: followed || residentsError ? reference(option.id, nextYear).population : input.residents };
      residentsError = null; renderForm(); refreshNow(); settle();
    }

    function partCard(part, ic, title, sub, kids) {
      const tid = U.nextId('srg-title');
      return el('section', { class: 'card srg-card srg-part-' + part, 'data-part': part, 'aria-labelledby': tid }, [
        el('div', { class: 'card-head' }, [el('span', { class: 'card-icon' }, [icon(ic)]), el('div', null, [el('h3', { id: tid, text: title }), sub ? el('p', { class: 'card-sub', text: sub }) : null])]),
        el('div', { class: 'srg-card-body' }, kids)
      ]);
    }
    function basicCard() {
      const option = Simple.CITY_OPTIONS.find((c) => c.id === input.city);
      const city = U.selectField({ key: 'city', label: '城市', value: input.city, options: Simple.CITY_OPTIONS.map((c) => [c.id, c.name]), onChange: (v) => moveTo(v, input.year) });
      const year = U.selectField({ key: 'year', label: '年份', value: input.year, options: option.years.map((y) => [y, `${y} 年`]), onChange: (v) => moveTo(input.city, Number(v)) });
      return partCard('basic', 'map', '基本信息', '城市尺度 · 年度核算；暂只提供有土地底表的城市和年份。', [el('div', { class: 'row2' }, [city.node, year.node])]);
    }
    function baseCard() {
      return partCard('base', 'database', '城市基础（自动估算）', '工业、公共电力、公共服务和公共设施等个人不可调部分，按国家账户人均估值自动估算，并按核算人数放大。', [baseSlot]);
    }
    function personalCard() {
      const ref = reference(input.city, input.year);
      residentsField = U.numberField({ key: 'residents', label: '核算人数', unit: '人', value: input.residents, min: 1, max: MAX_RESIDENTS, integer: true, debounceMs: 300, hint: `默认取底表人口 ${ref.population.toLocaleString('zh-CN')} 人；个人部分与城市基础都按此人数放大。`, onChange: onResidents });
      const useReference = U.button({ text: '用底表人口', icon: 'reset', kind: 'link', size: 'sm', class: 'srg-use-reference', attrs: { 'data-role': 'simple-use-reference' }, onClick: () => { residentsField.setValue(ref.population); onResidents({ ok: true, value: ref.population }); } });
      const food = U.slider({ key: 'foodScale', label: '人均食物（五类一起调）', min: 0, max: FOOD_MAX, step: FOOD_STEP, value: foodScale, format: (v) => `${Number(v).toFixed(1)} 倍城镇人均`, ticks: [[0, '0'], [1, '1 倍'], [2, '2 倍'], [3, '3 倍']], hint: '主食、素菜、水果、畜肉、海鲜按同一倍数调整；1 倍 = 2024 年城镇居民人均。', onInput: onSlide((v) => { foodScale = Number(v.toFixed(1)); return Object.fromEntries(Simple.PERSONAL_FOOD_KEYS.map((k) => [k, foodScale])); }) });
      const commute = U.choiceCards({ key: 'commute', label: '常用出行方式', value: input.personal.commute, onChange: (v) => { if (setPersonal({ commute: v })) { refreshNow(); settle(); } }, options: K.OPTIONS.commute.map(([v, t]) => ({ value: v, title: t, icon: COMMUTE_ICONS[v] })) });
      const levelIndex = LEVELS.findIndex((l) => l.id === K.electricityLevel(input.personal.monthlyKWh).id);
      const power = U.slider({ key: 'monthlyKWh', label: '家庭用电档位', min: 0, max: LEVELS.length - 1, step: 1, value: levelIndex, format: (i) => `${LEVELS[i].label} · 约 ${Math.round(LEVELS[i].monthlyKWh)} kWh/月`, ticks: LEVELS.map((l, i) => [i, l.label]), tickButtons: true, onInput: onSlide((i) => ({ monthlyKWh: LEVELS[i].monthlyKWh })) });
      return partCard('personal', 'user', '个人可调部分', '每位居民可以改变的食物、出行和家庭用电；结果按核算人数放大。', [
        el('div', { class: 'srg-residents' }, [residentsField.node, useReference]), food.node, commute.node, power.node, personalSlot
      ]);
    }
    function onResidents(res) {
      if (!res.ok || !Number.isInteger(res.value) || res.value <= 0) { residentsError = res.message || '核算人数必须是正整数。'; publishSoon.cancel(); renderResult(); return; }
      residentsError = null;
      if (res.value === input.residents) { renderResult(); return; }
      input = { ...input, residents: res.value }; refreshNow(); settle();
    }
    function renderForm() { U.clear(form); form.append(basicCard(), baseCard(), personalCard()); }
    function resetAll() {
      const before = cloneInput(), beforeScale = foodScale, next = restore(null);
      input = next.input; foodScale = next.foodScale; residentsError = null; renderForm(); refreshNow(); settle();
      notify('已恢复默认设置。', { action: { label: '撤销', run: () => { input = before; foodScale = beforeScale; residentsError = null; renderForm(); refreshNow(); settle(); } } });
    }

    const partValues = (part) => el('dl', { class: 'srg-mini' }, [el('div', null, [el('dt', { text: '人均' }), el('dd', null, [el('strong', { text: fmt(part.per_capita, 3) }), ' gha/年'])]), el('div', null, [el('dt', { text: '全市' }), el('dd', null, [el('strong', { text: ghaText(part.gha) }), ' gha/年'])])]);
    function statusBanner(r) {
      const deficit = r.balance.status === 'deficit';
      return el('div', { class: 'srg-status ' + (deficit ? 'is-deficit' : 'is-surplus'), 'data-status': r.balance.status }, [
        el('span', { class: 'srg-status-icon' }, [icon(deficit ? 'alert' : 'check')]),
        el('div', { class: 'srg-status-main' }, [
          el('span', { class: 'srg-status-label', text: deficit ? '生态赤字' : '生态盈余' }),
          el('div', { class: 'srg-status-value' }, [el('strong', { 'data-metric': 'balance', text: ghaText(r.balance.absolute_gha) }), el('span', { text: 'gha/年' })]),
          el('p', { text: `总足迹 EF ${deficit ? '超过' : '低于'}扣除 12% 后的承载力 BC；人均${deficit ? '赤字' : '盈余'} ${fmt(Math.abs(r.balance.value_per_capita), 3)} gha。` })
        ])
      ]);
    }
    function chartCard(model) {
      const valueText = (item) => (item.value === null ? '—' : ghaText(item.value));
      const label = `${model.title}（gha/年）：${model.items.map((item) => `${item.label} ${valueText(item)}`).join('，')}`;
      const tickText = (t) => (t >= 1e4 ? `${Number((t / 1e4).toFixed(1))} 万` : String(Math.round(t)));
      return U.card({ title: model.title, sub: model.sub, icon: model.icon, class: 'srg-chart-card' }, [
        el('div', { class: 'srg-chart', role: 'group', 'aria-label': label, 'data-chart': model.key, style: `--cols:${Math.max(1, model.items.length)}` }, [
          el('div', { class: 'srg-axis', 'aria-hidden': 'true' }, model.axis.ticks.map((t) => el('span', { class: 'srg-tick', style: `bottom:${(t / model.axis.max * 100).toFixed(2)}%`, text: tickText(t) }))),
          el('div', { class: 'srg-plot' }, [
            ...model.axis.ticks.slice(1).map((t) => el('span', { class: 'srg-grid', 'aria-hidden': 'true', style: `bottom:${(t / model.axis.max * 100).toFixed(2)}%` })),
            ...model.items.map((item) => el('div', { class: 'srg-col', 'data-land': item.land }, [
              el('div', { class: 'srg-bar3d' + (item.value ? '' : ' is-zero'), style: `--h:${item.pct.toFixed(2)}%`, 'data-value': String(item.value) }, [el('span', { class: 'srg-value', text: valueText(item) })])
            ]))
          ]),
          el('div', { class: 'srg-labels', 'aria-hidden': 'true' }, model.items.map((item) => el('span', { class: 'srg-label', text: item.label })))
        ])
      ]);
    }
    function fillResults(target) {
      if (residentsError) target.appendChild(U.notice('warn', '核算人数无效', `${residentsError} 右侧保持上次有效结果。`));
      if (!result) { target.appendChild(U.notice('bad', '无法估算', computeError || '请检查设置。')); return; }
      const r = result, efNode = el('strong', { 'data-metric': 'ef', text: ghaText(r.ef.gha) });
      target.appendChild(U.card({ title: `${r.name} ${r.year} 年 · 足迹与承载力`, sub: `核算人数 ${r.residents.toLocaleString('zh-CN')} 人 · 年度 · 城市尺度`, icon: 'globe', class: 'srg-summary' }, [
        statusBanner(r),
        el('div', { class: 'srg-kpis' }, [
          el('div', { class: 'kpi tone-blue', 'data-kpi': 'ef' }, [el('span', { class: 'kpi-k', text: '总生态足迹 EF' }), el('span', { class: 'kpi-v' }, [efNode]), el('span', { class: 'kpi-u', text: 'gha/年' })]),
          el('div', { class: 'kpi tone-ok', 'data-kpi': 'bc' }, [el('span', { class: 'kpi-k', text: '承载力 BC（扣 12%）' }), el('strong', { class: 'kpi-v', text: ghaText(r.bc.gha_deducted) }), el('span', { class: 'kpi-u', text: 'gha/年' })]),
          el('div', { class: 'kpi tone-blue', 'data-kpi': 'ef-per-capita' }, [el('span', { class: 'kpi-k', text: '人均 EF' }), el('strong', { class: 'kpi-v', text: fmt(r.ef.per_capita, 3) }), el('span', { class: 'kpi-u', text: 'gha/人·年' })]),
          el('div', { class: 'kpi tone-ok', 'data-kpi': 'bc-per-capita' }, [el('span', { class: 'kpi-k', text: '人均 BC（扣 12%）' }), el('strong', { class: 'kpi-v', text: fmt(r.bc.per_capita_deducted, 3) }), el('span', { class: 'kpi-u', text: 'gha/人·年' })])
        ]),
        el('div', { class: 'srg-parts' }, [
          el('div', { class: 'srg-parts-head' }, [el('strong', { text: 'EF 由两部分组成' }), el('span', { text: '城市基础 + 个人可调' })]),
          U.stackedBar([{ label: '城市基础（自动估算）', value: r.base.gha, cls: 'c-fixed' }, { label: '个人可调部分', value: r.personal.gha, cls: 'c-food' }], `EF 构成：城市基础 ${ghaText(r.base.gha)} gha，个人可调 ${ghaText(r.personal.gha)} gha`),
          el('dl', { class: 'srg-parts-values' }, [
            el('div', { 'data-part': 'base' }, [el('dt', { text: '城市基础' }), el('dd', null, [el('strong', { text: ghaText(r.base.gha) }), ' gha/年', el('small', { text: `人均 ${fmt(r.base.per_capita, 3)} gha` })])]),
            el('div', { 'data-part': 'personal' }, [el('dt', { text: '个人可调' }), el('dd', null, [el('strong', { text: ghaText(r.personal.gha) }), ' gha/年', el('small', { text: `人均 ${fmt(r.personal.per_capita, 3)} gha` })])])
          ])
        ]),
        el('p', { class: 'srg-scope', 'data-role': 'simple-regional-scope' }, [icon('info'), el('span', { text: '估算口径：城市基础按国家账户人均估值、个人部分按左侧设置缩放，二者乘以核算人数；承载力用所选年份土地底表，扣除 12% 生物多样性保护面积后判断赤字或盈余。' })]),
        r.bc.estimatedAreas.includes('fishing') ? U.notice('warn', '水域面积为估算', `${r.year} 年底表缺水域面积，暂用 2020 年底表水域面积估算。`) : null,
        (() => { const d = U.disclosure('估算说明', 'info', [el('ul', { class: 'sp-estimates' }, r.estimates.map((t) => el('li', { text: t })))]); d.setAttribute('data-key', 'estimates'); return d; })()
      ]));
      chartModel(r.charts).forEach((model) => target.appendChild(chartCard(model)));
      if (previousEf !== null && Math.abs(previousEf - r.ef.gha) > 1e-6) U.flash(efNode);
      previousEf = r.ef.gha;
    }
    function renderParts() {
      U.clear(baseSlot); U.clear(personalSlot);
      if (!result) return;
      baseSlot.append(partValues(result.base));
      personalSlot.append(el('p', { class: 'srg-part-title', text: '个人可调部分（按人数放大）' }), partValues(result.personal));
    }
    function renderResult() {
      const top = pane.scrollTop, open = {};
      pane.querySelectorAll('details[data-key]').forEach((d) => { open[d.getAttribute('data-key')] = d.open; });
      U.clear(pane); fillResults(pane); renderParts();
      pane.querySelectorAll('details[data-key]').forEach((d) => { const k = d.getAttribute('data-key'); if (k in open) d.open = open[k]; });
      pane.scrollTop = top;
    }
    function refresh() { compute(); renderResult(); publishNow(); }

    renderForm(); compute(); renderResult(); persistNow(); publishNow();
    if (first.error) notify(first.error, { kind: 'warn' });
    return { publish: publishNow, refresh, getState: () => ({ input: cloneInput(), foodScale }), getResult: () => result };
  }

  return { SAVE_KEY, CHARTS, COMMUTE_ICONS, restore, chartAxis, chartModel, ghaText, mount };
}));
