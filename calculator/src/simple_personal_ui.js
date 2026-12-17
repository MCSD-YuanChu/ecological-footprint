/* 生态足迹计算器 · 简略版个人界面（simple_personal_ui.js）：左侧食堂、出行与用电，右侧估算总足迹、紧凑示意图与活动构成；数值全部来自 EF.core.simple */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(null, require('./core/simple.js'), require('./classroom.js'));
  else { root.EF = root.EF || {}; root.EF.simplePersonalUI = factory(root, null, null); }
}(typeof self !== 'undefined' ? self : this, function (root, SimpleLib, ClassroomLib) {
  'use strict';
  const libs = () => ({ Simple: SimpleLib || root.EF.core.simple, K: ClassroomLib || root.EF.classroom });
  const FOOD_LABELS = Object.freeze({ grain: '主食', vegetables: '素菜', fruit: '水果', meat: '畜肉', fish: '海鲜' });
  const COMMUTE_ICONS = Object.freeze({ walk: 'walk', bus: 'bus', rail: 'train', gasoline: 'car', ev: 'plug' });
  const MODULE_CLASS = Object.freeze({ food: 'c-food', housing: 'c-housing', transport: 'c-transport', 'estimated-other': 'c-scaled' });
  const FOOD_STEP = 0.1, FOOD_MAX = 3, SAVE_KEY = 'simplePersonal';
  const snap = (x, step, max) => Math.min(max, Math.max(0, Math.round(x / step) * step));
  const visibleInput = (s, Simple) => Object.fromEntries(Simple.PERSONAL_INPUT_KEYS.map((k) => [k, s[k]]));

  /** 只恢复简略版能调整的七项，并对齐滑杆刻度与用电档位；saved 可以是输入本身或 { input } */
  function restore(saved) {
    const { Simple, K } = libs();
    const defaults = () => restoreFrom(Simple.normalizePersonal({}), Simple, K);
    const raw = saved && typeof saved === 'object' ? (saved.input && typeof saved.input === 'object' ? saved.input : saved) : null;
    if (!raw) return { input: defaults() };
    try { return { input: restoreFrom(Simple.normalizePersonal(raw), Simple, K) }; }
    catch (e) { return { input: defaults(), error: `本地保存的简略版个人设置无效（${e.message}），已恢复默认值。` }; }
  }
  function restoreFrom(s, Simple, K) {
    for (const k of Simple.PERSONAL_FOOD_KEYS) s[k] = Number(snap(s[k], FOOD_STEP, FOOD_MAX).toFixed(1));
    s.monthlyKWh = K.electricityLevel(s.monthlyKWh).monthlyKWh;
    return visibleInput(s, Simple);
  }
  /** 课堂用的“倍数 → 每天约多少克”，只换算文案，计算仍由核心按统计基线进行 */
  function foodText(key, v) {
    const { K } = libs();
    return `${Number(v).toFixed(1)} 倍 · 约 ${Math.round(K.foodAmount(key, v, 'urban') * 1000 / 365)} 克/天`;
  }
  function overshootText(day) {
    if (typeof day !== 'number' || !isFinite(day)) return '地球超载日：—';
    const date = new Date(Date.UTC(2023, 0, Math.round(day)));
    return `若人人如此，地球超载日约在 ${date.getUTCMonth() + 1} 月 ${date.getUTCDate()} 日`;
  }

  function mount(container, hooks = {}) {
    const EF = root && root.EF, U = EF && EF.ui;
    if (!root || !root.document || !U) throw new Error('simplePersonalUI.mount() 需要浏览器 DOM 和 EF.ui');
    const { Simple, K } = libs(), { el, fmt, icon } = U, LEVELS = K.ELECTRICITY_LEVELS;
    const first = restore(hooks.saved);
    let input = first.input, result = null, computeError = null, anchor = null, dragging = false, raf = null, refreshers = [], saveWarned = false;
    const notify = (msg, o) => (hooks.notify ? hooks.notify(msg, o) : U.toast(msg, o));
    const compute = () => { try { result = Simple.personal(input); computeError = null; } catch (e) { result = null; computeError = e.message; } };
    const persistNow = () => {
      if (!hooks.store) return;
      try { hooks.store.save(SAVE_KEY, { ...input }); }
      catch (e) { if (!saveWarned) { saveWarned = true; notify(`简略版个人设置未能保存到本机（${e.message}），本次结果不受影响。`, { kind: 'warn' }); } }
    };
    const publishNow = () => { if (result && hooks.onResult) hooks.onResult(result, { ...input }); };
    const persist = U.debounce(persistNow, 150), publishSoon = U.debounce(publishNow, 150);
    const live = el('p', { class: 'sr-only', 'aria-live': 'polite', 'data-role': 'simple-personal-live' });
    const announce = U.debounce(() => { if (result) live.textContent = `估算生态足迹 ${fmt(result.total_gha, 3)} gha/年，${fmt(result.planets, 2)} 个地球当量。`; }, 600);

    const jumpBtn = U.jumpButton(() => pane);
    const bar = el('div', { class: 'cr-bar sp-bar' }, [
      el('div', { class: 'cr-bar-title' }, [el('span', { class: 'card-icon' }, [icon('school')]), el('div', null, [el('h2', { text: '个人' }), el('p', { text: '简略版 · 城镇居民口径 · 左边调整食堂、出行和用电，右边同步估算总生态足迹' })])]),
      el('div', { class: 'page-actions' }, [jumpBtn, U.button({ text: '恢复默认', icon: 'reset', kind: 'ghost', onClick: resetAll, attrs: { 'data-role': 'simple-personal-reset' } })])
    ]);
    const form = el('div', { class: 'split-form sp-settings', role: 'form', 'aria-label': '简略版个人设置' });
    const pane = el('div', { class: 'split-result sp-result', id: 'simple-personal-result', tabindex: '-1', 'aria-label': '简略版个人结果' });
    U.clear(container); container.append(bar, el('div', { class: 'split sp-live', id: 'simple-personal-body' }, [form, pane]), live);

    function begin() { if (!dragging && result) anchor = { total: result.total_gha, planets: result.planets }; }
    function setValue(k, v) {
      if (input[k] === v) return false;
      try { Simple.normalizePersonal({ ...input, [k]: v }); input = { ...input, [k]: v }; return true; } catch (e) { notify(e.message, { kind: 'warn' }); return false; }
    }
    function refreshNow() { if (raf !== null) { (root.cancelAnimationFrame || clearTimeout)(raf); raf = null; } compute(); renderResult(); persist(); publishSoon(); announce(); }
    const schedule = () => { if (raf === null) raf = (root.requestAnimationFrame || ((f) => setTimeout(f, 16)))(() => { raf = null; refreshNow(); }); };
    const settle = () => { persist.flush(); publishSoon.flush(); };
    const onSlide = (k, map) => (v, final) => {
      if (!dragging) { begin(); dragging = true; }
      const changed = setValue(k, map ? map(v) : v);
      if (final) { dragging = false; if (changed || raf !== null) refreshNow(); settle(); } else if (changed) schedule();
    };
    const onPick = (k) => (v) => { begin(); if (setValue(k, v)) { refreshNow(); settle(); } };

    function settingCard(step, ic, title, sub, kids) {
      const tid = U.nextId('sp-title');
      return el('section', { class: 'card sp-card', 'data-step': step, 'aria-labelledby': tid }, [
        el('div', { class: 'card-head' }, [el('span', { class: 'card-icon' }, [icon(ic)]), el('div', null, [el('h3', { id: tid, text: title }), el('p', { class: 'card-sub', text: sub })])]),
        el('div', { class: 'sp-card-body' }, kids)
      ]);
    }
    function foodCard() {
      const sliders = Simple.PERSONAL_FOOD_KEYS.map((key) => {
        const s = U.slider({ key, label: FOOD_LABELS[key], min: 0, max: FOOD_MAX, step: FOOD_STEP, value: input[key], format: (v) => foodText(key, v), ticks: [[0, '0'], [1, '1 倍'], [2, '2 倍'], [3, '3 倍']], onInput: onSlide(key, (v) => Number(v.toFixed(1))) });
        refreshers.push(s.refresh);
        return s.node;
      });
      return settingCard('food', 'food', '食堂吃什么？', '1 倍 = 2024 年城镇居民人均消费量；禽肉、蛋奶、油和糖不用调，按默认估算。', [el('div', { class: 'food-sliders' }, sliders)]);
    }
    function commuteCard() {
      const mode = U.choiceCards({ key: 'commute', label: '上学最常用的出行方式', value: input.commute, onChange: onPick('commute'), options: K.OPTIONS.commute.map(([v, t]) => ({ value: v, title: t, icon: COMMUTE_ICONS[v] })) });
      return settingCard('commute', 'school', '出行方式', '只选方式；单程距离、上学天数和同乘人数按默认值估算。', [mode.node]);
    }
    function energyCard() {
      const desc = el('p', { class: 'field-hint sp-level-desc', 'data-role': 'simple-electricity-desc' });
      const levelIndex = (kWh) => LEVELS.findIndex((l) => l.id === K.electricityLevel(kWh).id);
      const syncDesc = (i) => { desc.textContent = `${LEVELS[i].desc}。`; };
      const s = U.slider({ key: 'monthlyKWh', label: '家庭用电档位', min: 0, max: LEVELS.length - 1, step: 1, value: levelIndex(input.monthlyKWh), format: (i) => `${LEVELS[i].label} · 约 ${Math.round(LEVELS[i].monthlyKWh)} kWh/月`, ticks: LEVELS.map((l, i) => [i, l.label]), tickButtons: true, onInput: (i, final) => { syncDesc(i); onSlide('monthlyKWh', (x) => LEVELS[x].monthlyKWh)(i, final); } });
      syncDesc(levelIndex(input.monthlyKWh));
      return settingCard('energy', 'bolt', '家庭用电', '按家里平时的用电习惯选一档；燃气等其他家庭能源按默认估算。', [s.node, desc]);
    }
    function renderForm() {
      refreshers = []; U.clear(form);
      form.append(el('div', { class: 'sp-columns' }, [foodCard(), el('div', { class: 'sp-col' }, [commuteCard(), energyCard()])]));
    }
    function replaceInput(next) { input = next; renderForm(); refreshNow(); settle(); }
    function resetAll() {
      const before = { ...input }; begin(); replaceInput(restore(null).input);
      notify('已恢复默认设置。', { action: { label: '撤销', run: () => { begin(); replaceInput(before); } } });
    }

    const deltaChip = (now, before, d) => (before == null || Math.abs(now - before) < Math.pow(10, -d) / 2 ? null : el('span', { class: 'delta ' + (now < before ? 'down' : 'up'), text: (now < before ? '▼ ' : '▲ ') + fmt(Math.abs(now - before), d) }));
    const keyed = (node, key) => { node.setAttribute('data-key', key); return node; };
    function fillResults(target) {
      if (!result) { target.appendChild(U.notice('bad', '无法估算', computeError || '请检查设置。')); return; }
      const r = result, prev = anchor, ref = r.national_reference;
      const totalValue = el('div', { class: 'ledger-value' }, [el('strong', { 'data-metric': 'total', text: fmt(r.total_gha, 3) }), el('span', { text: 'gha/年' }), prev ? deltaChip(r.total_gha, prev.total, 3) : null]);
      const planetsValue = el('div', { class: 'ledger-value' }, [el('strong', { 'data-metric': 'planets', text: fmt(r.planets, 2) }), el('span', { text: '个地球当量' }), prev ? deltaChip(r.planets, prev.planets, 2) : null]);
      target.append(
        U.card({ title: '我的估算生态足迹', icon: 'globe', class: 'classroom-score sp-score' }, [
          el('div', { class: 'ledger-grid' }, [
            el('article', { class: 'ledger ledger-direct' }, [el('span', { class: 'ledger-kicker' }, [icon('target'), '总估算足迹（含未询问项）']), totalValue, planetsValue, U.planetsGraphic(r.planets, { size: 30 }), el('span', { class: 'ledger-foot', text: overshootText(r.overshoot_day_of_year) })]),
            el('article', { class: 'ledger ledger-model' }, [el('span', { class: 'ledger-kicker' }, [icon('globe'), '全国人均消费足迹（参照）']), el('div', { class: 'ledger-value' }, [el('strong', { 'data-metric': 'reference-total', text: fmt(ref.per_capita, 3) }), el('span', { text: 'gha/年' })]), el('p', { text: '全体居民平均的账户结果，只作对照，不与你的结果相加。' }), el('span', { class: 'ledger-foot', text: `${ref.year} 年数据 · 2026 版国家生态足迹账户` })])
          ]),
          el('p', { class: 'sp-estimate-note', 'data-role': 'simple-estimate-note' }, [icon('info'), el('span', { text: `未询问的项目已估算并计入总量（约 ${fmt(r.other_gha, 3)} gha）：其他食物、通勤距离、燃气、日常消费与公共服务等。gha 按全球平均生物生产力折算，不是实际占地。` })]),
          keyed(U.disclosure('估算口径', 'info', [el('ul', { class: 'sp-estimates' }, r.estimates.map((t) => el('li', { text: t })))]), 'estimates')
        ])
      );
      if (EF.footprintDiagram) target.appendChild(EF.footprintDiagram.make({ result: r, variant: 'compact' }));
      target.appendChild(U.card({ title: '活动构成', sub: `合计 ${fmt(r.total_gha, 3)} gha；条形长度按占总估算足迹的比例绘制。`, icon: 'layers', class: 'composition sp-composition' }, [
        U.bars(r.modules.map((m) => ({ label: m.label, value: m.gha, share: m.share, cls: MODULE_CLASS[m.id] || 'c-scaled', valueText: fmt(m.gha, 3) + ' gha' })))
      ]));
      if (prev && Math.abs(prev.total - r.total_gha) > 1e-9) U.flash(totalValue);
      if (prev && Math.abs(prev.planets - r.planets) > 1e-9) U.flash(planetsValue);
    }
    function renderResult() {
      const top = pane.scrollTop, open = {};
      pane.querySelectorAll('details[data-key]').forEach((d) => { open[d.getAttribute('data-key')] = d.open; });
      U.clear(pane); fillResults(pane);
      pane.querySelectorAll('details[data-key]').forEach((d) => { const k = d.getAttribute('data-key'); if (k in open) d.open = open[k]; });
      pane.scrollTop = top;
    }
    function refresh() { refreshers.forEach((fn) => fn()); compute(); renderResult(); publishNow(); }

    compute(); renderForm(); renderResult(); persistNow(); publishNow();
    if (first.error) notify(first.error, { kind: 'warn' });
    return { publish: publishNow, refresh, getState: () => ({ input: { ...input } }), getResult: () => result };
  }

  return { FOOD_LABELS, COMMUTE_ICONS, SAVE_KEY, restore, foodText, overshootText, mount };
}));
