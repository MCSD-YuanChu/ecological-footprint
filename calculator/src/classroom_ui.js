/* 生态足迹计算器 · 高中课堂版界面（classroom_ui.js）：左侧是三张设置卡，右侧是结果；左边每次改动后右边同步重算 */
(function (root) {
  'use strict';
  const EF = root.EF, K = EF.classroom, U = EF.ui, { el, fmt, icon, signed } = U;
  const STEP_ICONS = { food: 'food', commute: 'school', energy: 'bolt' };
  const SAVE_VERSION = 2, EDITABLE = new Set(K.STEPS.flatMap((s) => s.fields)), LEVELS = K.ELECTRICITY_LEVELS;
  const FOOD_STEP = 0.1, FOOD_MAX = 3, DIST_STEP = 0.5, DIST_MAX = 30;
  const COMMUTE_META = {
    walk: ['walk', '直接排放按 0 计（不含车辆制造）'],
    bus: ['bus', '42.47 gCO₂/人公里（柴油公交）'],
    rail: ['train', '30.48 gCO₂/人公里（采用高铁系数）'],
    gasoline: ['car', '单车约 173.7 gCO₂/公里，按 2 人同乘分摊'],
    ev: ['plug', '单车约 84.9 gCO₂/公里，按 2 人同乘分摊']
  };
  const FOOD_HINT = '1 倍 = 参照人群 2024 年人均消费量（《中国统计年鉴2025》，不含在外饮食，也不是高中生专属均值）。滑杆每格 0.1 倍。';
  const BOUNDARY = '统计边界：只算页面设置和固定默认值中能按公式复算的项目；日常消费、公共服务和学校道路等公共用地没有个人数据，不估算，也不按全国平均补。木材纸品和住房占地课堂版不询问，标为待补，不当作 0。';
  const snap = (x, step, max) => Math.min(max, Math.max(0, Math.round(x / step) * step));
  const tagLand = (node, k) => { const lb = node.querySelector('.field-label'); if (lb) lb.appendChild(el('span', { class: 'land-tag', text: K.landHint(k) })); return node; };
  const levelIndex = (kWh) => LEVELS.findIndex((l) => l.id === K.electricityLevel(kWh).id);

  /** 只恢复界面上能调整的字段，其余一律按默认值；旧版（学生向导 / 教师面板）存档的参照人群改用新默认城镇居民 */
  function restore(saved) {
    if (!saved || typeof saved !== 'object' || !saved.input || typeof saved.input !== 'object') return { input: K.normalize(K.DEFAULTS) };
    const raw = K.migrateInput(saved.input), keep = {};
    for (const k of EDITABLE) if (Object.prototype.hasOwnProperty.call(raw, k)) keep[k] = raw[k];
    if (saved.v !== SAVE_VERSION) delete keep.area;
    try {
      const s = K.normalize({ ...K.DEFAULTS, ...keep });
      for (const f of K.FOOD_ITEMS) s[f.key] = Number(snap(s[f.key], FOOD_STEP, FOOD_MAX).toFixed(1));
      s.distanceKm = snap(s.distanceKm, DIST_STEP, DIST_MAX); s.monthlyKWh = K.electricityLevel(s.monthlyKWh).monthlyKWh;
      return { input: s };
    } catch (e) { return { input: K.normalize(K.DEFAULTS), error: `本地保存的课堂输入无效（${e.message}），已恢复默认值。` }; }
  }

  function mount(container, hooks = {}) {
    const first = restore(hooks.saved);
    let S = { input: first.input }, view = null, computeError = null, anchor = null, dragging = false, raf = null, refreshers = [];
    const compute = () => { try { view = K.scenarios(S.input); computeError = null; } catch (e) { view = null; computeError = e.message; } };
    const persistNow = () => { if (hooks.store) hooks.store.save('classroom', { v: SAVE_VERSION, input: S.input }); };
    const publishNow = () => { if (hooks.onResult) hooks.onResult(view ? view.current : null, view ? { ...S.input } : null); };
    const persist = U.debounce(persistNow, 150), publishSoon = U.debounce(publishNow, 150);
    const notify = (msg, o) => (hooks.notify ? hooks.notify(msg, o) : U.toast(msg, o));
    const live = el('p', { class: 'sr-only', 'aria-live': 'polite', 'data-role': 'classroom-live' });
    const announce = U.debounce(() => { if (view) live.textContent = `可核算足迹 ${fmt(view.current.direct_gha, 3)} gha/年，${fmt(view.current.planets, 2)} 个地球当量。`; }, 600);

    const jumpBtn = U.jumpButton(() => pane);
    const bar = el('div', { class: 'cr-bar' }, [
      el('div', { class: 'cr-bar-title' }, [el('span', { class: 'card-icon' }, [icon('school')]), el('div', null, [el('h2', { text: '个人' }), el('p', { text: '高中课堂 · 左边调整设置，右边同步显示可核算足迹与有限行动' })])]),
      el('div', { class: 'page-actions' }, [jumpBtn, U.button({ text: '恢复默认', icon: 'reset', kind: 'ghost', onClick: resetAll, attrs: { 'data-role': 'classroom-reset' } })])
    ]);
    const form = el('div', { class: 'split-form cr-settings', role: 'form', 'aria-label': '课堂设置' });
    const pane = el('div', { class: 'split-result cr-result', id: 'classroom-result', tabindex: '-1', 'aria-label': '课堂结果' });
    const body = el('div', { class: 'split cr-live', id: 'classroom-body' }, [form, pane]);
    U.clear(container); container.append(bar, body, live);

    /** 一次调整开始前记下结果，右侧的增减提示比较的是这次调整前后 */
    function begin() { if (!dragging && view) anchor = { direct: view.current.direct_gha, planets: view.current.planets }; }
    function setValue(k, v) {
      if (S.input[k] === v) return false;
      try { S.input = K.normalize({ ...S.input, [k]: v }); return true; } catch (e) { notify(e.message, { kind: 'warn' }); return false; }
    }
    function refreshNow() { if (raf !== null) { (root.cancelAnimationFrame || clearTimeout)(raf); raf = null; } compute(); renderResult(); persist(); publishSoon(); announce(); }
    const schedule = () => { if (raf === null) raf = (root.requestAnimationFrame || ((f) => setTimeout(f, 16)))(() => { raf = null; refreshNow(); }); };
    const settle = () => { persist.flush(); publishSoon.flush(); };
    /** 滑杆拖动时按帧重算，松开后立即保存和发布 */
    const onSlide = (k, map) => (v, final) => {
      if (!dragging) { begin(); dragging = true; }
      const changed = setValue(k, map ? map(v) : v);
      if (final) { dragging = false; if (changed || raf !== null) refreshNow(); settle(); } else if (changed) schedule();
    };
    /** 选项类控件：一次点击就是一次完整调整 */
    const onPick = (k, after) => (v) => { begin(); if (setValue(k, v)) { if (after) after(); refreshNow(); settle(); } };

    function stepCard(step, i, kids) {
      const tid = 'cr-step-title-' + step.id;
      return el('section', { class: 'card cr-step', id: 'cr-step-' + step.id, 'data-step': step.id, 'aria-labelledby': tid }, [
        el('div', { class: 'card-head' }, [el('span', { class: 'card-icon' }, [icon(STEP_ICONS[step.id])]), el('div', null, [el('span', { class: 'step-kicker', text: `设置 ${i + 1}` }), el('h3', { id: tid, text: step.title }), el('p', { class: 'card-sub', text: step.lead })])]),
        el('div', { class: 'cr-step-body' }, kids)
      ]);
    }
    function foodFields() {
      const area = U.segmented({ field: '参照人群', hint: '决定每种食品“1 倍”对应哪类人群的人均消费量；默认城镇居民。', value: S.input.area, options: K.OPTIONS.area.map(([v, t]) => [v, t.replace('参考', '')]), onChange: onPick('area', () => refreshers.forEach((fn) => fn())) });
      area.node.setAttribute('data-field', 'area');
      const sliders = K.FOOD_ITEMS.map((f) => {
        const s = U.slider({ key: f.key, label: f.label, min: 0, max: FOOD_MAX, step: FOOD_STEP, value: S.input[f.key], format: (v) => K.optionLabel(f.key, v, S.input.area), ticks: [[0, '0'], [1, '1 倍'], [2, '2 倍'], [3, '3 倍']], onInput: onSlide(f.key, (v) => Number(v.toFixed(1))) });
        refreshers.push(s.refresh);
        return tagLand(s.node, f.key);
      });
      return [area.node, el('div', { class: 'food-sliders' }, sliders), el('p', { class: 'field-hint', text: FOOD_HINT })];
    }
    function commuteFields() {
      const mode = U.choiceCards({ key: 'commute', label: '上学最常用的出行方式', value: S.input.commute, onChange: onPick('commute'), options: K.OPTIONS.commute.map(([v, t]) => ({ value: v, title: t, desc: COMMUTE_META[v][1], icon: COMMUTE_META[v][0] })) }).node;
      const dist = U.slider({ key: 'distanceKm', label: '单程距离', min: 0, max: DIST_MAX, step: DIST_STEP, value: S.input.distanceKm, format: (v) => `${v} 公里`, ticks: [[0, '0'], [10, '10'], [20, '20'], [30, '30 公里']], hint: '步行或骑行按 0 排放计，距离不影响结果。', onInput: onSlide('distanceKm') }).node;
      return [tagLand(mode, 'commute'), dist];
    }
    function energyFields() {
      const desc = el('p', { class: 'field-hint cr-level-desc', 'data-role': 'electricity-desc' });
      const text = (i) => { const l = LEVELS[i]; return `${l.label} · 约 ${Math.round(l.monthlyKWh)} kWh/月`; };
      const syncDesc = (i) => { const l = LEVELS[i]; desc.textContent = `${l.desc}。家庭约 ${l.monthlyKWh.toFixed(1)} kWh/月 = 2023 年全国居民人均生活用电 997 kWh/年 × ${l.factor} 倍 × 3 人 ÷ 12；档位是教学设定，不是统计分档。`; };
      const s = U.slider({ key: 'monthlyKWh', label: '家庭用电档位', min: 0, max: LEVELS.length - 1, step: 1, value: levelIndex(S.input.monthlyKWh), format: text, ticks: LEVELS.map((l, i) => [i, l.label]), tickButtons: true, onInput: (i, final) => { syncDesc(i); onSlide('monthlyKWh', (x) => LEVELS[x].monthlyKWh)(i, final); } });
      syncDesc(levelIndex(S.input.monthlyKWh));
      return [tagLand(s.node, 'monthlyKWh'), desc];
    }
    function renderForm() {
      refreshers = []; U.clear(form);
      const build = { food: foodFields, commute: commuteFields, energy: energyFields };
      form.append(...K.STEPS.map((step, i) => stepCard(step, i, build[step.id]())),
        el('section', { class: 'card cr-fixed', 'aria-labelledby': 'cr-fixed-title' }, [
          el('div', { class: 'card-head' }, [el('span', { class: 'card-icon' }, [icon('home')]), el('div', null, [el('h3', { id: 'cr-fixed-title', text: '按默认值计入（不用调整）' }), el('p', { class: 'card-sub', text: '这些项目不再单独询问，固定按下列默认值进入结果。' })])]),
          el('ul', { class: 'cr-fixed-list' }, K.FIXED_NOTES.map((n) => el('li', null, [el('b', { text: n.title + '：' }), n.text]))),
          el('p', { class: 'field-hint', text: BOUNDARY })
        ]));
    }
    function fieldControl(key) { const f = form.querySelector(`[data-field="${key}"]`); return f ? (f.matches('input, select') ? f : f.querySelector('input, select, [role=radio][tabindex="0"]')) : null; }
    function editField(key) { const c = fieldControl(key); if (!c) return; c.scrollIntoView({ block: 'center', behavior: U.reducedMotion() ? 'auto' : 'smooth' }); c.focus({ preventScroll: true }); }
    function replaceInput(next) { S.input = next; renderForm(); refreshNow(); settle(); }
    function resetAll() { const bef = { ...S.input }; begin(); replaceInput(K.normalize(K.DEFAULTS)); notify('已恢复默认设置（城镇居民参照）。', { action: { label: '撤销', run: () => { begin(); replaceInput(bef); } } }); }
    function applyScenario(it) { const bef = { ...S.input }; begin(); replaceInput(K.normalize(it.input)); notify('已应用：' + it.label, { kind: 'ok', action: { label: '撤销', run: () => { begin(); replaceInput(bef); } } }); }

    const deltaChip = (now, bef, d) => (bef == null || Math.abs(now - bef) < Math.pow(10, -d) / 2 ? null : el('span', { class: 'delta ' + (now < bef ? 'down' : 'up'), text: (now < bef ? '▼ ' : '▲ ') + fmt(Math.abs(now - bef), d) }));
    const applyBtn = (it, text) => U.button({ text, icon: it.id === 'combined' ? 'layers' : 'sparkle', kind: 'primary', size: 'sm', class: 'inline-action', attrs: { 'data-action': it.id }, onClick: () => applyScenario(it) });
    const metrics = (it) => el('div', { class: 'metric-row' }, [el('div', { class: 'metric' }, [el('small', { text: '可核算足迹' }), el('strong', { text: fmt(it.result.direct_gha, 3) })]), el('div', { class: 'metric' + (it.directSaved > 0 ? ' is-good' : '') }, [el('small', { text: '变化' }), el('strong', { text: signed(-it.directSaved, 3) })])]);
    const pendingLands = (r) => [...new Set(r.six.missing.map((m) => m.landName))].join('、');
    const keyed = (node, key) => { node.setAttribute('data-key', key); return node; };
    function sixCard(r) {
      const six = r.six;
      if (!six) return null;
      const askable = six.missing.filter((m) => EDITABLE.has(m.field));
      const head = six.complete ? U.notice('ok', '完整六类目标：已完成', six.note)
        : askable.length ? U.notice('warn', '完整六类目标：未完成', [`待补：${askable.map((m) => `${m.landName}·${m.label}（${m.reasonLabel}）`).join('、')}。待补项不填 0，也不按全国平均补。`, six.note])
          : U.notice('info', `完整六类：${pendingLands(r)}待补`, [`课堂版不询问${[...new Set(six.missing.map((m) => m.label))].join('、')}，这些项标为待补；不填 0，也不按全国平均补。`, six.note]);
      const rows = six.lands.map((l) => {
        const pending = l.status === 'missing', value = l.gha === null ? '待补' : fmt(l.gha, 3) + ' gha' + (pending ? '（另有待补）' : '');
        const shown = l.answers.filter((a) => a.status === 'missing' || a.gha > 0), zeros = l.answers.length - shown.length;
        const answers = shown.map((a) => el('li', null, [
          el('span', { class: 'six-answer' }, [el('b', { text: a.label + '：' }), a.text, ' → ', a.status === 'missing' ? el('em', { class: 'six-pending', text: '待补' }) : fmt(a.gha, 3) + ' gha']),
          EDITABLE.has(a.field) ? U.button({ text: '去调整', icon: 'edit', kind: 'link', size: 'sm', class: 'six-edit', ariaLabel: `到左侧调整${a.label}（${l.name}）`, attrs: { 'data-edit-field': a.field }, onClick: () => editField(a.field) })
            : el('span', { class: 'six-fixed', text: a.status === 'missing' ? '课堂版不询问' : '默认值' })
        ]));
        return el('li', { class: 'six-row' + (pending ? ' is-pending' : ''), 'data-land': l.id, 'data-status': l.status }, [
          el('div', { class: 'six-head' }, [el('strong', { text: l.name }), el('span', { class: 'six-value', 'data-land-value': l.id, text: value })]),
          el('div', { class: 'bar-track', role: 'img', 'aria-label': `${l.name} ${value}，占可核算足迹 ${U.pct(l.share)}` }, l.gha === null ? [] : [el('div', { class: 'bar-fill c-' + l.id, style: `width:${(Math.max(0, Math.min(1, l.share || 0)) * 100).toFixed(2)}%` })]),
          answers.length ? el('ul', { class: 'six-answers' }, answers) : el('p', { class: 'mini', text: '你的设置没有落入这一类（0 gha）。' }),
          zeros && answers.length ? el('p', { class: 'mini', text: `另有 ${zeros} 项为 0。` }) : null,
          el('p', { class: 'six-formula', text: l.formula })
        ]);
      });
      const detail = six.lands.flatMap((l) => l.items.filter((i) => i.status !== 'known' || i.gha > 0).map((i) => el('li', { text: `${l.name} · ${i.label}：${i.formula}` })));
      return U.card({ title: '按教材六类看', sub: '每一类都能回到左侧设置和简单公式。数值按 gha 计算，条形长度按数值比例绘制。', icon: 'map', class: 'six-classes' }, [head, el('ul', { class: 'six-list' }, rows), keyed(U.disclosure('六类逐项怎么算（可复算）', 'book', [el('ol', { class: 'formula-steps' }, detail)]), 'six-detail')]);
    }
    function formulaSteps(r) {
      const s = r.input, lv = K.electricityLevel(s.monthlyKWh);
      return [
        s.commute === 'walk' ? '步行 / 骑行：本模型直接排放按 0 计；不含车辆制造和额外食物能耗。' : `年往返距离 = ${s.distanceKm} × 2 × ${s.schoolDays} 天 = ${r.activity.annualRoundTripKm} 公里${r.activity.allocatedCarKm !== null ? `；小汽车按 ${s.occupants} 人同乘分摊 = ${fmt(r.activity.allocatedCarKm, 1)} 公里。` : '。'}`,
        `家庭用电「${lv.label}」档 = 全国居民人均 997 kWh/年 × ${lv.factor} × ${s.householdSize} 人 ÷ 12 ≈ ${fmt(s.monthlyKWh, 1)} kWh/月；人均年用电 = ${fmt(s.monthlyKWh, 2)} × 12 × ${s.homeNights} ÷ 7 ÷ ${s.householdSize} = ${fmt(r.activity.personalKWh, 1)} kWh。天然气、液化石油气和煤炭按全国居民人均默认用量计入。`,
        `用电和燃料足迹 = 能源排放量 × 碳换算系数 K；电力排放因子为 ${EF.params.ELECTRICITY.national.value} kgCO₂/kWh。`,
        '食物足迹 = 参照人群人均消费量 × 滑杆倍数 ÷ 世界平均单产 × 均衡因子；倍数是你的估计，不是实测数量。水产品计入渔业用地。',
        ...(r.activity.longPkm > 0 ? [`假期长途年人公里 = ${s.longTrips} 次 × ${s.longRoundTripKm} 公里 = ${r.activity.longPkm} 人公里。`] : []),
        `可核算足迹（按活动）= ${r.modules.map((m) => `${m.name} ${m.gha === null ? '待补' : fmt(m.gha, 3)}`).join(' + ')} = ${fmt(r.direct_gha, 3)} gha${r.six && !r.six.complete ? '（已知小计，待补项不当作 0）' : ''}。`,
        ...(r.six ? [`按教材六类 = ${r.six.lands.map((l) => `${l.name} ${l.gha === null ? '待补' : fmt(l.gha, 3)}`).join(' + ')}，合计仍是同一个 ${fmt(r.direct_gha, 3)} gha；这是同一批贡献换一种分法，不能与上一行相加。`] : []),
        `地球当量 = 可核算足迹 ÷ 世界人均生物承载力（${r.world_biocapacity_per_capita} gha）= ${fmt(r.planets, 2)}。只用于把数值换成直观尺度，不代表完整生态足迹。`,
        `全国人均消费足迹 ${fmt(r.national_reference.gha, 3)} gha（${fmt(r.national_reference.planets, 2)} 个地球当量）是全体居民平均的账户结果，只作背景参照，不参与上面的加法。`,
        '没有按全国平均补齐：日常消费、公共服务、学校道路等公共用地、木材纸品和住房占地没有个人可核实的数据，这里不估算；待补项不当作 0。'
      ];
    }
    function fillResults(target) {
      if (!view) { target.appendChild(U.notice('bad', '无法计算', computeError || '请检查设置。')); return; }
      const r = view.current, prev = anchor, ref = r.national_reference;
      const dVal = el('div', { class: 'ledger-value' }, [el('strong', { 'data-metric': 'direct', text: fmt(r.direct_gha, 3) }), el('span', { text: 'gha/年' }), prev ? deltaChip(r.direct_gha, prev.direct, 3) : null]);
      const pVal = el('div', { class: 'ledger-value' }, [el('strong', { 'data-metric': 'planets', text: fmt(r.planets, 2) }), el('span', { text: '个地球当量' }), prev ? deltaChip(r.planets, prev.planets, 2) : null]);
      target.append(
        U.card({ title: '我的可核算足迹', icon: 'globe', class: 'classroom-score' }, [el('div', { class: 'ledger-grid' }, [
          el('article', { class: 'ledger ledger-direct' }, [el('span', { class: 'ledger-kicker' }, [icon('target'), '我能自己算的账']), dVal, pVal, U.planetsGraphic(r.planets, { size: 30 }), el('p', { text: r.six && !r.six.complete ? `这是已知小计：只算页面设置和固定默认值中能按公式复算的项目；${pendingLands(r)}待补，不按全国平均补。` : '只算页面设置和固定默认值中能按公式复算的项目，不是完整生态足迹；公式在下面，可以自己复算。' }), el('span', { class: 'ledger-foot', text: '最大直接项：' + r.largest.name })]),
          el('article', { class: 'ledger ledger-model' }, [el('span', { class: 'ledger-kicker' }, [icon('globe'), '全国人均消费足迹（只作参照）']), el('div', { class: 'ledger-value' }, [el('strong', { 'data-metric': 'reference-total', text: fmt(ref.gha, 3) }), el('span', { text: 'gha/年' })]), el('p', { text: `约 ${fmt(ref.planets, 2)} 个地球当量。全体居民平均，不是你的结果，也不与你的足迹相加或补差。` }), el('span', { class: 'ledger-foot', text: `${ref.dataYear} 年数据 · 2026 版国家生态足迹账户` })])
        ]), el('p', { class: 'scope-note', text: 'gha（全球公顷）按全球平均生物生产力折算，不是实际占地面积。' })]),
        U.card({ title: '按活动看：足迹由哪些部分构成？', sub: `和下面“按教材六类看”是同一批贡献的两种分法，合计都是 ${fmt(r.direct_gha, 3)} gha，不能相加。条形长度按数值比例绘制。`, icon: 'layers', class: 'composition' }, [U.bars(r.modules.map((m) => ({ label: m.name, value: m.gha, share: m.share, cls: 'c-' + m.id + (m.gha === null ? ' is-pending' : ''), valueText: m.gha === null ? '待补' : fmt(m.gha, 3) + ' gha' + (m.status === 'missing' ? '（另有待补）' : '') })))]),
        sixCard(r)
      );
      if (prev && Math.abs(prev.direct - r.direct_gha) > 1e-9) U.flash(dVal);
      if (prev && Math.abs(prev.planets - r.planets) > 1e-9) U.flash(pVal);
      const cards = view.actions.map((a) => el('article', { class: 'action-card', 'data-card': a.id }, [el('h4', { text: a.label }), el('p', { text: a.detail }), metrics(a), applyBtn(a, '试一试')]));
      if (view.actions.length > 1) { const c = view.combined; cards.push(el('article', { class: 'action-card is-combined', 'data-card': 'combined' }, [el('h4', { text: c.label }), el('p', { text: c.detail }), metrics(c), applyBtn(c, '应用组合')])); }
      target.appendChild(U.card({ title: '试一试：有限行动', sub: '每张卡都有具体终点，达到后不再出现；应用后左侧设置会同步改变，可撤销。', icon: 'target', class: 'scenario-panel' }, [cards.length ? el('div', { class: 'action-grid' }, cards) : U.emptyState('当前设置没有可用的有限行动卡。可以继续调整左侧设置，或恢复默认。', 'check')]));
      if (view.actions.length) {
        const table = U.dataTable([{ label: '方案与有限目标' }, { label: '可核算足迹', num: true }, { label: '变化', num: true }], [view.current, ...view.actions, ...(view.actions.length > 1 ? [view.combined] : [])].map((it, idx) => { const res = it.result || it; return { cls: idx === 0 ? 'is-current' : null, cells: [el('div', null, [el('strong', { text: idx === 0 ? '当前设置' : it.label }), idx && it.detail ? el('span', { class: 'scenario-detail', text: it.detail }) : null]), fmt(res.direct_gha, 3), idx === 0 ? '—' : signed(-it.directSaved, 3)] }; }), { class: 'scenario-table', wrapClass: 'scenario-scroll', label: '方案情景对比' });
        target.appendChild(keyed(U.disclosure('方案对比表（当前、单项与组合）', 'layers', [table]), 'scenario'));
      }
      if (EF.footprintDiagram) target.appendChild(EF.footprintDiagram.make({ result: r }));
      target.append(
        U.card({ title: '没有算的部分（不估算）', sub: '没有你能直接核实的用量和系数，就不用全国平均替你补。', icon: 'globe', class: 'estimation' }, [el('ul', null, r.unaccounted.map((u) => el('li', null, [el('b', { text: u.name + '：' }), u.note]))), el('p', { class: 'mini', text: '这些不是 0，而是没有个人可核实的数据。' })]),
        keyed(U.disclosure('看懂计算过程（高中数学）', 'book', [el('ol', { class: 'formula-steps' }, formulaSteps(r).map((t) => el('li', { text: t })))]), 'formula'),
        keyed(U.disclosure(`数据来源与适用边界（${r.sources.length} 项）`, 'database', [el('p', { class: 'mini', text: '官方统计提供活动基线，研究资料提供换算参数，教学假设单独标注；三类来源不混称。' }), el('div', { class: 'source-list' }, r.sources.map((sc) => el('article', { class: 'source-card' }, [el('div', { class: 'source-card-head' }, [el('span', { class: 'source-kind source-' + (sc.kind === '官方统计' || sc.kind === '官方公告' ? 'official' : sc.kind === '教学假设' ? 'assumption' : 'research'), text: sc.kind }), el('span', { text: '数据期：' + sc.dataYear })]), el('h4', null, [sc.url ? el('a', { href: sc.url, target: '_blank', rel: 'noopener', text: sc.title }) : el('span', { text: sc.title })]), el('p', { text: `${sc.publisher} · ${sc.table}` }), el('p', { text: sc.scope }), el('small', { text: '核读日期：' + sc.accessedAt })])))]), 'sources')
      );
      if (r.missing.length) target.appendChild(U.notice('warn', '缺项提示', [r.missing.join('；') + '。缺项不填零，详见个人研究版。']));
    }
    /** 重绘右侧时保留滚动位置和已展开的折叠项 */
    function renderResult() {
      const top = pane.scrollTop, open = {};
      pane.querySelectorAll('details[data-key]').forEach((d) => { open[d.getAttribute('data-key')] = d.open; });
      U.clear(pane); fillResults(pane);
      pane.querySelectorAll('details[data-key]').forEach((d) => { const k = d.getAttribute('data-key'); if (k in open) d.open = open[k]; });
      pane.scrollTop = top;
    }

    compute(); renderForm(); renderResult(); persistNow(); publishNow();
    if (first.error) notify(first.error, { kind: 'warn' });
    return { publish: publishNow, getState: () => ({ input: { ...S.input } }), getResult: () => (view ? view.current : null) };
  }
  EF.classroomUI = { mount };
}(typeof window !== 'undefined' ? window : this));
