/* 生态足迹计算器 · 高中课堂版界面（classroom_ui.js） */
(function (root) {
  'use strict';
  const EF = root.EF, K = EF.classroom, U = EF.ui, { el, fmt, icon, signed } = U, clone = EF.store.clone;
  const STEP_ICONS = { food: 'food', commute: 'school', energy: 'bolt', travel: 'plane' };
  const STEP_SHORT = { food: '饮食', commute: '上学', energy: '家庭能源', travel: '假期出行' };
  const COMMUTE_META = {
    walk: ['walk', '直接排放 0 gCO₂/人公里（不含车辆制造）'],
    bus: ['bus', '42.47 gCO₂/人公里（柴油公交，样本年份未查到）'],
    rail: ['train', '30.48 gCO₂/人公里（采用高铁系数）'],
    gasoline: ['car', '7.5 L/100km、0.775 kg/L、2.92 kgCO₂/kg，单车约 173.7 gCO₂/公里；按同乘人数分摊'],
    ev: ['plug', '0.16 kWh/公里 × 0.5306 kgCO₂/kWh，单车约 84.9 gCO₂/公里；按同乘人数分摊']
  };
  const LONG_META = { hsr: ['train', '30.48 gCO₂/人公里'], air: ['plane', '95.3 gCO₂/人公里，不含高空效应'], bus: ['bus', '42.47 gCO₂/人公里'] };
  const MODES = ['wizard', 'dashboard'], PHASES = ['intro', 'steps', 'reveal', 'results'], LAST = K.STEPS.length - 1;
  const ENERGY_HINT = '电取暖已含在家庭总电量中，不要重复填；集中供暖没有直接用量时暂不计入，不虚构系数。';
  const ELEC_REF_HINT = '参考《中国统计年鉴2025》表 9-13：2023 年全国居民人均生活用电 997 kWh/年；同住 3 人按人均年用量折算约 249.3 kWh/月（示例，非实测）。';
  const GAS_REF_HINT = '参考《中国统计年鉴2025》表 9-13：2023 年全国居民人均生活天然气 43.4 m³/年；同住 3 人按人均年用量折算约 10.9 m³/月（示例，非实测）。';
  const LPG_REF_HINT = '参考《中国统计年鉴2025》表 9-13：2023 年全国居民人均生活液化石油气 17.3 kg/年；同住 3 人按人均年用量折算约 51.9 kg/年（示例，非实测）。';
  const COAL_REF_HINT = '参考《中国统计年鉴2025》表 9-13：2023 年全国居民人均生活用煤 31 kg/年；同住 3 人按人均年用量折算约 93 kg/年（示例，非实测）。';
  const isCar = (c) => c === 'gasoline' || c === 'ev', isInt = (x, lo, hi) => typeof x === 'number' && Math.floor(x) === x && x >= lo && x <= hi;
  const splitLabel = (lb) => { const m = /^(.*?)（(.+)）$/.exec(lb); return m ? { title: m[1], desc: m[2] } : { title: lb, desc: '' }; };
  const freshState = (mode = 'wizard') => ({ input: K.normalize(K.DEFAULTS), mode, phase: 'intro', step: 0, maxStep: 0, revealed: false });

  function mount(container, hooks = {}) {
    let S = freshState('wizard'), restoreError = null, errors = {}, view = null, computeError = null, shown = null, live = [], wantFocus = false;
    const saved = hooks.saved;
    if (saved && typeof saved === 'object') {
      try { S.input = K.normalize(EF.store.mergeKnown(K.DEFAULTS, saved.input)); }
      catch (e) { restoreError = `本地保存的课堂输入无效（${e.message}），已恢复全国参考示例。`; }
      if (MODES.includes(saved.mode)) S.mode = saved.mode;
      if (!restoreError) {
        if (PHASES.includes(saved.phase)) S.phase = saved.phase === 'reveal' ? 'results' : saved.phase;
        if (isInt(saved.step, 0, LAST)) S.step = saved.step;
        if (isInt(saved.maxStep, 0, LAST)) S.maxStep = Math.max(saved.maxStep, S.step);
        S.revealed = saved.revealed === true;
        if (S.phase === 'results' && !S.revealed) S.phase = 'steps';
      }
    }
    const errCount = () => Object.keys(errors).length, visible = () => S.mode === 'dashboard' || S.revealed;
    const compute = () => { try { view = K.scenarios(S.input); computeError = null; } catch (e) { computeError = e.message; } };
    const persist = () => { if (hooks.store) hooks.store.save('classroom', { input: S.input, mode: S.mode, phase: S.phase, step: S.step, maxStep: S.maxStep, revealed: S.revealed }); };
    const publish = () => { if (hooks.onResult) hooks.onResult(visible() && view ? view.current : null, visible() && view ? { ...S.input } : null); };
    const notify = (msg, o) => (hooks.notify ? hooks.notify(msg, o) : U.toast(msg, o));
    const syncAll = () => { compute(); persist(); publish(); render(); };
    const afterChange = () => { if (!errCount()) { compute(); persist(); publish(); } live.forEach((fn) => fn()); };
    const setValue = (k, v) => { delete errors[k]; try { S.input = K.normalize({ ...S.input, [k]: v }); } catch (e) { errors[k] = e.message; } afterChange(); };
    const onOpt = (k) => (v) => setValue(k, typeof K.DEFAULTS[k] === 'number' ? Number(v) : v);
    const onNum = (k) => (res) => { if (!res.ok) { errors[k] = res.message; afterChange(); return; } setValue(k, res.value); };
    const valOf = (k) => (raw) => K.validateField(k, raw);

    const optCards = (k, label, hint, meta) => { const opts = K.OPTIONS[k], z = Number(opts[0][0]) === 0; return U.choiceCards({ key: k, label, hint, value: S.input[k], onChange: onOpt(k), options: opts.map((o, i) => { const p = splitLabel(o[1]), m = meta && meta[o[0]]; return { value: o[0], title: p.title, desc: m ? (p.desc ? p.desc + ' · ' : '') + m[1] : p.desc, icon: m ? m[0] : null, level: meta ? null : (z ? i : i + 1), levelMax: z ? opts.length - 1 : opts.length }; }) }).node; };
    const optSel = (k, label, hint) => U.selectField({ key: k, label, hint, options: K.OPTIONS[k], value: S.input[k], onChange: onOpt(k) }).node;
    const numInp = (k, label, unit, hint, debounceMs = 0) => { const l = K.LIMITS[k]; return U.numberField({ key: k, label: label || l.label, unit: unit || l.unit, hint, value: S.input[k], validate: valOf(k), onChange: onNum(k), debounceMs }).node; };
    const stepInp = (k, label, unit, hint) => { const l = K.LIMITS[k]; return U.stepper({ key: k, label: label || l.label, unit: unit || l.unit, hint, value: S.input[k], min: l.min, max: l.max, validate: valOf(k), onChange: onNum(k) }).node; };
    const occField = () => { const n = stepInp('occupants', '小汽车同乘人数（含你）', '人', '仅小汽车通勤使用；车辆里程按人数分摊。'); const s = () => { n.hidden = !isCar(S.input.commute); }; s(); live.push(s); return n; };
    const more = (t, open, kids, id) => el('details', { class: 'step-more', open: open || null, 'data-section': id || null }, [el('summary', null, [icon('plus'), el('span', { text: t }), el('span', { class: 'section-chevron' }, [icon('down')])]), el('div', null, kids)]);

    const modeSwitch = U.segmented({ label: '课堂模式', size: 'lg', value: S.mode, options: [['wizard', '学生向导', 'compass'], ['dashboard', '教师面板', 'sliders']], onChange: switchMode });
    const bar = el('div', { class: 'cr-bar' }, [el('div', { class: 'cr-bar-title' }, [el('span', { class: 'card-icon' }, [icon('school')]), el('div', null, [el('h2', { text: '高中课堂版' }), el('p', { text: '地理 × 数学 × 综合实践 · 可核算足迹与有限行动' })])]), el('div', { class: 'page-actions' }, [modeSwitch.node, U.button({ text: '恢复全国参考示例', icon: 'reset', kind: 'ghost', onClick: resetAll, attrs: { 'data-role': 'classroom-reset' } })])]);
    const body = el('div', { class: 'cr-body', id: 'classroom-body' });
    U.clear(container); container.append(bar, body);

    function render() {
      live = []; U.clear(body); modeSwitch.setValue(S.mode); body.setAttribute('data-mode', S.mode); body.setAttribute('data-phase', S.mode === 'wizard' ? S.phase : 'dashboard');
      if (S.mode === 'dashboard') renderDashboard(); else renderWizard();
      if (wantFocus) { wantFocus = false; const h = body.querySelector('[data-focus]'); if (h) h.focus({ preventScroll: true }); if (root.scrollY > body.getBoundingClientRect().top + root.scrollY - 80) body.scrollIntoView({ block: 'start', behavior: U.reducedMotion() ? 'auto' : 'smooth' }); }
    }
    function switchMode(mode) { if (mode === S.mode) return; S.mode = mode; errors = {}; shown = null; if (S.phase === 'reveal') S.phase = 'results'; syncAll(); }
    function resetAll() { const snap = clone(S); S = freshState(S.mode); errors = {}; shown = null; syncAll(); notify(S.mode === 'wizard' ? '已恢复全国参考示例，向导回到开场。' : '已恢复全国参考示例。', { action: { label: '撤销', run: () => { S = snap; errors = {}; syncAll(); } } }); }
    function applyScenario(it) { const bef = { ...S.input }; S.input = K.normalize(it.input); errors = {}; syncAll(); notify('已应用：' + it.label, { kind: 'ok', action: { label: '撤销', run: () => { S.input = bef; errors = {}; syncAll(); } } }); }
    const goStep = (i) => { errors = {}; S.step = Math.max(0, Math.min(LAST, i)); S.maxStep = Math.max(S.maxStep, S.step); S.phase = 'steps'; wantFocus = true; persist(); render(); };
    const goPhase = (p) => { errors = {}; S.phase = p; wantFocus = true; persist(); publish(); render(); };
    const next = () => { if (errCount()) return; if (S.step < LAST) { goStep(S.step + 1); return; } S.maxStep = LAST; if (!S.revealed) { S.revealed = true; goPhase('reveal'); } else goPhase('results'); };

    function renderWizard() { const w = el('div', { class: 'wizard' }); body.appendChild(w); if (S.phase === 'intro') renderIntro(w); else if (S.phase === 'steps') renderStep(w); else if (S.phase === 'reveal') renderReveal(w); else renderResults(w); }
    function renderIntro(w) {
      const res = S.maxStep > 0 && !S.revealed;
      w.append(el('section', { class: 'hero', 'aria-labelledby': 'cr-hero-title' }, [el('div', { style: 'position:relative;z-index:1' }, [el('p', { class: 'eyebrow' }, [icon('leaf'), '高中课堂版 · 地理 × 数学 × 综合实践']), el('h2', { id: 'cr-hero-title', tabindex: '-1', 'data-focus': '', text: '我的一天，需要多少生态空间？' }), el('p', { text: '用 4 组贴近校园生活的问题，算算你能自己复算的足迹；再试试哪些改变最有效。' }), el('div', { class: 'hero-facts' }, [el('span', { class: 'hero-fact' }, [icon('layers'), K.STEPS.length + ' 步']), el('span', { class: 'hero-fact' }, [icon('sparkle'), '约 5 分钟']), el('span', { class: 'hero-fact' }, [icon('target'), '只算自己能复算的账'])]), el('div', { class: 'hero-actions' }, [U.button({ text: res ? `继续第 ${S.step + 1} 步` : '开始', iconAfter: 'right', kind: 'primary', size: 'lg', attrs: { 'data-role': 'wizard-start' }, onClick: () => goStep(res ? S.step : 0) }), res ? U.button({ text: '从第一步看起', kind: 'ghost', size: 'lg', onClick: () => goStep(0) }) : null])]), el('div', { class: 'hero-art' }, [el('div', { class: 'hero-globe' }, [U.planetsGraphic(1, { size: 136 })])])]), el('div', { class: 'intro-steps' }, K.STEPS.map((s, i) => el('div', { class: 'intro-step' }, [el('span', { class: 'card-icon' }, [icon(STEP_ICONS[s.id])]), el('strong', { text: `${i + 1}. ${STEP_SHORT[s.id]}${s.optional ? '（可跳过）' : ''}` }), el('small', { text: s.title })]))), el('p', { class: 'intro-note', text: '答案只保存在本机浏览器。老师演示时可切换到“教师面板”实时调参。' }));
    }
    function stepFields(id) {
      const s = S.input;
      if (id === 'food') return [optCards('meat', '畜肉（猪牛羊）多久吃一次？', '频率档位是教学量表，不代表高中生统计均值；1 倍按当前参照人群的 2024 年人均消费量计：' + K.foodReferenceAll('meat') + '。'), more('更多食物分组与默认参照人群（选填）', s.animal !== 1 || s.plant !== 1 || s.area !== 'national', [el('div', { class: 'row2' }, [optSel('animal', '禽、鱼、蛋、奶合计', '1 倍按当前参照人群的 2024 年人均消费量计：' + K.foodReferenceAll('animal') + '。'), optSel('plant', '主食、蔬果和油糖合计', '1 倍按当前参照人群的 2024 年人均消费量计：' + K.foodReferenceAll('plant') + '。')]), optSel('area', '食物默认参照人群', '只决定未细填食物的默认数量；1 倍按所选人群的 2024 年人均消费量计，不确定时选全国居民参考。')])];
      if (id === 'commute') return [optCards('commute', '主要通勤方式', null, COMMUTE_META), el('div', { class: 'row2' }, [numInp('distanceKm', '单程距离'), numInp('schoolDays', '每年上学天数')]), occField()];
      if (id === 'energy') { const gOpen = Math.abs(s.monthlyGasM3 - K.DEFAULTS.monthlyGasM3) > 1e-6 || Math.abs(s.annualLpgKg - K.DEFAULTS.annualLpgKg) > 1e-6 || Math.abs(s.annualCoalKg - K.DEFAULTS.annualCoalKg) > 1e-6; return [el('div', { class: 'row2' }, [numInp('monthlyKWh', '家庭月用电量', 'kWh/月', ELEC_REF_HINT), stepInp('householdSize', '共同居住人数', '人', '电、燃气和煤炭都按同住人数平分。')]), stepInp('homeNights', '每周在家住几晚', '晚', '住校生按实际填；走读通常填 7 晚。家庭能源只按你在家的时间折算，学校宿舍能耗未计入。'), more('燃气与取暖（选填）', gOpen, [el('div', { class: 'row3' }, [numInp('monthlyGasM3', '每月管道天然气', 'm³', GAS_REF_HINT), numInp('annualLpgKg', '每年液化石油气', 'kg', LPG_REF_HINT), numInp('annualCoalKg', '每年生活用煤', 'kg', COAL_REF_HINT)]), U.notice('info', null, ENERGY_HINT)])]; }
      if (id === 'travel') return [stepInp('longTrips', '每年长途往返次数', '次', '0 表示没有长途出行，这一项不计入。'), optCards('longMode', '主要交通方式', null, LONG_META), numInp('longRoundTripKm', '每次往返距离', '公里', '只支持高铁、飞机和长途公交；不适合铁路的行程不要硬改。')];
      return [];
    }
    function renderStep(w) {
      const step = K.STEPS[S.step];
      w.appendChild(el('div', { class: 'progress' }, [el('div', { class: 'progress-meta' }, [el('span', { text: `第 ${S.step + 1} / ${K.STEPS.length} 步 · ${STEP_SHORT[step.id]}` }), el('span', { text: S.revealed ? '修改后结果会立即更新' : '答完后揭晓结果' })]), el('div', { class: 'progress-track' }, K.STEPS.map((s, i) => el('button', { type: 'button', class: `progress-seg${i < S.step ? ' is-done' : ''}${i === S.step ? ' is-current' : ''}`, 'aria-label': `第 ${i + 1} 步：${STEP_SHORT[s.id]}`, 'aria-current': i === S.step ? 'step' : null, disabled: !(S.revealed || i <= S.maxStep) || i === S.step, onclick: () => goStep(i) })))]));
      const prev = U.button({ text: S.step === 0 ? '返回开场' : '上一步', icon: 'left', kind: 'ghost', attrs: { 'data-role': 'wizard-prev' }, onClick: () => (S.step === 0 ? goPhase('intro') : goStep(S.step - 1)) });
      const skip = step.optional ? U.button({ text: '跳过此步', kind: 'ghost', attrs: { 'data-role': 'wizard-skip' }, onClick: () => { errors = {}; next(); } }) : null;
      const back = S.revealed ? U.button({ text: '返回结果', icon: 'target', kind: 'ghost', attrs: { 'data-role': 'wizard-results' }, onClick: () => goPhase('results') }) : null;
      const nextBtn = U.button({ text: S.step < LAST ? '下一步' : S.revealed ? '查看更新后的结果' : '揭晓结果', iconAfter: S.step < LAST ? 'right' : 'sparkle', kind: 'primary', size: 'lg', attrs: { 'data-role': 'wizard-next' }, onClick: next });
      const errNote = el('p', { class: 'field-error', role: 'status', hidden: true });
      const syncFoot = () => { const n = errCount(); nextBtn.disabled = n > 0; if (back) back.disabled = n > 0; errNote.hidden = !n; errNote.textContent = n ? `请先修正 ${n} 处标红的输入。` : ''; };
      live.push(syncFoot);
      const card = el('section', { class: 'step-card', 'data-step': step.id, 'aria-labelledby': 'cr-step-title' }, [el('div', { class: 'step-head' }, [el('span', { class: 'card-icon' }, [icon(STEP_ICONS[step.id])]), el('div', null, [el('span', { class: 'step-kicker', text: `第 ${S.step + 1} 步${step.optional ? ' · 可跳过' : ''}` }), el('h3', { id: 'cr-step-title', tabindex: '-1', 'data-focus': '', text: step.title }), el('p', { text: step.lead })])]), el('div', { class: 'step-body' }, stepFields(step.id)), errNote, el('div', { class: 'step-foot' }, [prev, el('div', { class: 'step-foot-right' }, [skip, back, nextBtn])])]);
      card.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT' && !nextBtn.disabled) { e.preventDefault(); next(); } });
      w.appendChild(card); syncFoot();
    }
    function renderReveal(w) {
      if (!view) compute();
      const r = view.current, num = el('strong', { 'data-metric': 'planets', text: fmt(r.planets, 2) });
      w.appendChild(el('section', { class: 'reveal', 'aria-labelledby': 'cr-reveal-title' }, [el('p', { class: 'eyebrow', id: 'cr-reveal-title', tabindex: '-1', 'data-focus': '' }, [icon('globe'), '你填写的这一部分，有多大？']), el('div', { class: 'reveal-number', 'aria-live': 'polite' }, [num, el('span', { text: '个地球当量' })]), U.planetsGraphic(r.planets, { size: 56 }), el('p', { text: `这个数 = 可核算足迹 ${fmt(r.direct_gha, 3)} gha ÷ 世界人均生物承载力 ${r.world_biocapacity_per_capita} gha。只算你填写的食物、家庭能源和出行，没有用全国平均补未知的消费；它不是你的完整生态足迹。` }), el('div', { class: 'reveal-pair' }, [el('div', null, ['可核算足迹', el('strong', { 'data-metric': 'direct', text: fmt(r.direct_gha, 3) + ' gha' })]), el('div', null, ['最大直接项', el('strong', { text: r.largest.name })])]), el('p', { class: 'scope-note', text: `全国人均消费足迹 ${fmt(r.national_reference.gha, 3)} gha（${fmt(r.national_reference.planets, 2)} 个地球当量）是全体居民平均，只作背景参照，不是你的结果。` }), el('div', { class: 'hero-actions' }, [U.button({ text: '看看可以怎么改', iconAfter: 'right', kind: 'primary', size: 'lg', attrs: { 'data-role': 'reveal-continue' }, onClick: () => goPhase('results') }), U.button({ text: '修改答案', icon: 'edit', kind: 'ghost', size: 'lg', onClick: () => goStep(0) })])]));
      U.countUp(num, r.planets, 2, 1400);
    }
    function renderResults(w) {
      if (!view) compute();
      const stack = el('div', { class: 'results', id: 'classroom-result' });
      w.append(el('section', { class: 'card', 'aria-labelledby': 'cr-answers' }, [el('div', { class: 'card-head' }, [el('div', null, [el('h3', { id: 'cr-answers', tabindex: '-1', 'data-focus': '', text: '我的回答' }), el('p', { class: 'card-sub', text: '点任一项回到对应步骤修改，结果会同步更新。' })])]), el('div', { class: 'answer-chips' }, K.answerSummary(S.input).map((a, i) => el('button', { type: 'button', class: 'chip', 'data-step': a.step, onclick: () => goStep(i) }, [icon(STEP_ICONS[a.step]), el('span', null, [el('b', { text: a.title + '：' }), a.text]), icon('edit', 'chip-edit')])))]), stack, el('div', { class: 'page-actions', style: 'justify-content:center' }, [U.button({ text: '重新作答', icon: 'reset', kind: 'ghost', onClick: () => goStep(0) }), U.button({ text: '切换到教师面板', icon: 'sliders', kind: 'ghost', onClick: () => switchMode('dashboard') })]));
      fillResults(stack, { cards: true });
    }
    function renderDashboard() {
      const D = 120;
      const foodMore = more('更多食物分组与参照人群（选填）', S.input.animal !== 1 || S.input.plant !== 1 || S.input.area !== 'national', [
        optSel('animal', '禽、鱼、蛋、奶合计', '1 倍按当前参照人群的 2024 年人均消费量计：' + K.foodReferenceAll('animal') + '。'),
        optSel('plant', '主食、蔬果和油糖合计', '1 倍按当前参照人群的 2024 年人均消费量计：' + K.foodReferenceAll('plant') + '。'),
        optSel('area', '食物默认参照人群', '只决定未细填食物的默认数量。')
      ], 'food-more');
      const travelMore = more('假期长途出行（选填）', S.input.longTrips > 0 || S.input.longRoundTripKm !== K.DEFAULTS.longRoundTripKm || S.input.longMode !== 'hsr', [
        optSel('longMode', '假期主要交通方式'),
        el('div', { class: 'row2' }, [stepInp('longTrips', '每年长途往返次数', '次'), numInp('longRoundTripKm', '每次往返距离', '公里', null, D)])
      ], 'travel');
      const fuelMore = more('燃气与取暖（选填）', Math.abs(S.input.monthlyGasM3 - K.DEFAULTS.monthlyGasM3) > 1e-6 || Math.abs(S.input.annualLpgKg - K.DEFAULTS.annualLpgKg) > 1e-6 || Math.abs(S.input.annualCoalKg - K.DEFAULTS.annualCoalKg) > 1e-6, [
        numInp('monthlyGasM3', '每月管道天然气', 'm³', GAS_REF_HINT, D),
        el('div', { class: 'row2' }, [numInp('annualLpgKg', '每年液化石油气', 'kg', LPG_REF_HINT, D), numInp('annualCoalKg', '每年生活用煤', 'kg', COAL_REF_HINT, D)]),
        el('p', { class: 'field-hint', text: ENERGY_HINT })
      ], 'fuel');
      const secs = [
        [{ id: 'food', title: '饮食', sub: '畜肉、禽鱼蛋奶、主食蔬果与参照人群', icon: 'food', open: true }, [optSel('meat', '畜肉食用频率', '频率档位是教学量表，不代表高中生统计均值；1 倍按当前参照人群的 2024 年人均消费量计：' + K.foodReferenceAll('meat') + '。'), foodMore]],
        [{ id: 'commute', title: '交通出行', sub: '上学通勤、假期长途出行', icon: 'school', open: true }, [optSel('commute', '主要通勤方式'), el('div', { class: 'row2' }, [numInp('distanceKm', '单程距离', null, null, D), numInp('schoolDays', '每年上学天数', null, null, D)]), occField(), travelMore]],
        [{ id: 'energy', title: '家庭能源', sub: '用电、燃气与取暖', icon: 'bolt', open: true }, [el('div', { class: 'row2' }, [numInp('monthlyKWh', '家庭月用电量', 'kWh/月', ELEC_REF_HINT, D), stepInp('householdSize', '共同居住人数', '人')]), stepInp('homeNights', '每周在家住几晚', '晚', '住校生按实际填；走读通常填 7 晚。家庭能源只按你在家的时间折算，学校宿舍能耗未计入。'), fuelMore]],
        [{ id: 'boundary', title: '统计边界', sub: '没有算的部分不按全国平均补', icon: 'globe' }, [el('p', { class: 'field-hint', text: '这份结果只算你填的食物、家庭能源和出行；日常消费、公共服务、木材纸品、住房与道路用地没有个人数据，不估算。全国人均 3.570 gha 只作背景参照。' })]]
      ];
      const pane = el('div', { class: 'split-result', id: 'classroom-result', 'aria-live': 'polite' });
      body.appendChild(el('div', { class: 'split dash' }, [el('div', { class: 'split-form', role: 'form', 'aria-label': '课堂输入' }, secs.map(([o, k]) => U.section(o, k))), pane]));
      const refresh = () => { U.clear(pane); fillResults(pane, { table: true }); };
      live.push(refresh); refresh();
    }

    const deltaChip = (now, bef, d) => (bef == null || Math.abs(now - bef) < Math.pow(10, -d) / 2 ? null : el('span', { class: 'delta ' + (now < bef ? 'down' : 'up'), text: (now < bef ? '▼ ' : '▲ ') + fmt(Math.abs(now - bef), d) }));
    const applyBtn = (it, dis, text) => U.button({ text, icon: it.id === 'combined' ? 'layers' : 'sparkle', kind: 'primary', size: 'sm', disabled: dis, class: 'inline-action', attrs: { 'data-action': it.id }, onClick: () => applyScenario(it) });
    const metrics = (it) => el('div', { class: 'metric-row' }, [el('div', { class: 'metric' }, [el('small', { text: '可核算足迹' }), el('strong', { text: fmt(it.result.direct_gha, 3) })]), el('div', { class: 'metric' + (it.directSaved > 0 ? ' is-good' : '') }, [el('small', { text: '变化' }), el('strong', { text: signed(-it.directSaved, 3) })])]);
    function fillResults(target, opts) {
      if (!view) { target.appendChild(U.notice('bad', '无法计算', computeError || '请检查输入。')); return; }
      const n = errCount(), r = view.current, dis = n > 0, prev = S.mode === 'dashboard' ? shown : null;
      if (n) target.appendChild(el('div', { class: 'stale-banner' }, [U.notice('warn', '结果未更新', `请先修正 ${n} 处标红的输入；下方仍是上一次有效输入的结果，行动按钮暂不可用。`)]));
      const dVal = el('div', { class: 'ledger-value' }, [el('strong', { 'data-metric': 'direct', text: fmt(r.direct_gha, 3) }), el('span', { text: 'gha/年' }), prev ? deltaChip(r.direct_gha, prev.direct, 3) : null]);
      const pVal = el('div', { class: 'ledger-value' }, [el('strong', { 'data-metric': 'planets', text: fmt(r.planets, 2) }), el('span', { text: '个地球当量' }), prev ? deltaChip(r.planets, prev.planets, 2) : null]);
      const ref = r.national_reference;
      target.append(
        U.card({ title: '我的可核算足迹', icon: 'globe', class: 'classroom-score' }, [el('div', { class: 'ledger-grid' }, [el('article', { class: 'ledger ledger-direct' }, [el('span', { class: 'ledger-kicker' }, [icon('target'), '我能自己算的账']), dVal, pVal, el('p', { text: '只算你填的食物、家庭能源和出行，公式在下面，可以自己复算。' }), el('span', { class: 'ledger-foot', text: '最大直接项：' + r.largest.name })]), el('article', { class: 'ledger ledger-model' }, [el('span', { class: 'ledger-kicker' }, [icon('globe'), '全国人均消费足迹（只作参照）']), el('div', { class: 'ledger-value' }, [el('strong', { 'data-metric': 'reference-total', text: fmt(ref.gha, 3) }), el('span', { text: 'gha/年' })]), el('p', null, [`全国人均消费足迹是 ${fmt(ref.planets, 2)} 个地球当量。全体居民平均，不是你的结果，也不拿来给你补差。`]), el('span', { class: 'ledger-foot', text: '第二栏只作背景，不是你的账单。' })])]), el('p', { class: 'scope-note', text: r.note + ' gha 是全球公顷，不是实际占地面积。' })]),
        U.card({ title: '自己算的足迹由哪些部分构成？', icon: 'layers', class: 'composition' }, [U.bars(r.modules.map((m) => ({ label: m.name, value: m.gha, share: m.share, cls: 'c-' + m.id, valueText: fmt(m.gha, 3) + ' gha' })))]),
        U.card({ title: '没有算的部分（不估算）', sub: '没有你能直接核实的用量和系数，就不用全国平均替你补。', icon: 'globe', class: 'estimation' }, [el('ul', null, r.unaccounted.map((u) => el('li', null, [el('b', { text: u.name + '：' }), u.note]))), el('p', { class: 'mini', text: '这些不是 0，而是没有个人可核实的数据。全国人均消费足迹 3.570 gha 只作背景参照，不与上面的可核算足迹相加。' })])
      );
      if (prev && Math.abs(prev.direct - r.direct_gha) > 1e-9) U.flash(dVal);
      if (prev && Math.abs(prev.planets - r.planets) > 1e-9) U.flash(pVal);
      if (S.mode === 'dashboard') shown = { direct: r.direct_gha, planets: r.planets };
      const noAct = view.actions.length ? null : U.emptyState('当前方案没有可用的有限行动卡。可以调整输入，或恢复全国参考示例。', 'check');
      const scTable = () => U.dataTable([{ label: '方案与有限目标' }, { label: '可核算足迹', num: true }, { label: '变化', num: true }, { label: '选择' }], [view.current, ...view.actions, ...(view.actions.length > 1 ? [view.combined] : [])].map((it, idx) => { const cur = idx === 0, res = it.result || it; return { cls: cur ? 'is-current' : null, cells: [el('div', null, [el('strong', { text: cur ? '当前方案' : it.label }), !cur && it.detail ? el('span', { class: 'scenario-detail', text: it.detail }) : null]), fmt(res.direct_gha, 3), cur ? '—' : signed(-it.directSaved, 3), cur ? el('span', { class: 'mini', text: '当前' }) : applyBtn(it, dis, it.id === 'combined' ? '应用组合' : '应用')] }; }), { class: 'scenario-table', wrapClass: 'scenario-scroll', label: '方案情景对比' });
      if (opts.cards) {
        const cards = view.actions.map((a) => el('article', { class: 'action-card', 'data-card': a.id }, [el('h4', { text: a.label }), el('p', { text: a.detail }), metrics(a), applyBtn(a, dis, '试一试')]));
        if (view.actions.length > 1) { const c = view.combined; cards.push(el('article', { class: 'action-card is-combined', 'data-card': 'combined' }, [el('h4', { text: c.label }), el('p', { text: c.detail }), metrics(c), applyBtn(c, dis, '应用组合')])); }
        target.appendChild(U.card({ title: '试一试：有限行动', sub: '每张卡都有具体终点，达到后不再出现。每项变化都只来自你能复算的活动。', icon: 'target', class: 'scenario-panel' }, [noAct || el('div', { class: 'action-grid' }, cards)]));
        if (view.actions.length) target.appendChild(U.disclosure('方案对比表（当前、单项与组合）', 'layers', [scTable()]));
      } else target.appendChild(U.card({ title: '可选行动与方案情景对比', sub: '行动卡都有具体终点，达到后不再出现。每项变化都能按上面公式复算。', icon: 'target', class: 'scenario-panel' }, [noAct || scTable()]));
      const s = r.input;
      const steps = [s.commute === 'walk' ? '步行 / 骑行：本模型直接排放按 0 计；不含车辆制造和额外食物能耗。' : `年往返距离 = ${s.distanceKm} × 2 × ${s.schoolDays} = ${r.activity.annualRoundTripKm} 公里${r.activity.allocatedCarKm !== null ? `；个人分摊里程 = ${r.activity.annualRoundTripKm} ÷ ${s.occupants} = ${fmt(r.activity.allocatedCarKm, 1)} 公里。` : '。'}`, `人均年用电 = ${fmt(s.monthlyKWh, 2)} × 12 × ${s.homeNights} ÷ 7 ÷ ${s.householdSize} = ${fmt(r.activity.personalKWh, 1)} kWh；燃气和煤炭同样先乘年度用量，再乘每周在家晚数 ÷ 7，最后除以共同居住人数。`, `用电和燃料足迹 = 能源排放量 × 碳换算系数 K；电力排放因子为 ${EF.params.ELECTRICITY.national.value} kgCO₂/kWh。`, '食物足迹 = 组内基线消费量 × 组倍数 ÷ 世界平均单产 × 均衡因子；分组倍数不是个人实测数量。', ...(r.activity.longPkm > 0 ? [`假期长途年人公里 = ${s.longTrips} 次 × ${s.longRoundTripKm} 公里 = ${r.activity.longPkm} 人公里。`] : []), `可核算足迹 = 食物 ${fmt(r.modules[0].gha, 3)} + 家庭能源 ${fmt(r.modules[1].gha, 3)} + 出行 ${fmt(r.modules[2].gha, 3)} = ${fmt(r.direct_gha, 3)} gha。`, `地球当量 = 可核算足迹 ÷ 世界人均生物承载力（${r.world_biocapacity_per_capita} gha）= ${fmt(r.planets, 2)}。只用于把数值换成直观尺度，不代表完整生态足迹。`, `全国人均消费足迹 ${fmt(r.national_reference.gha, 3)} gha（${fmt(r.national_reference.planets, 2)} 个地球当量）是全体居民平均的账户结果，只作背景参照，不参与上面的加法。`, '没有按全国平均补齐：日常消费、公共服务、木材纸品和住房与道路用地没有个人可核实的数据，这里不估算。'];
      target.append(U.disclosure('看懂计算过程（高中数学）', 'book', [el('ol', { class: 'formula-steps' }, steps.map((t) => el('li', { text: t })))]), U.disclosure(`数据来源与适用边界（${r.sources.length} 项）`, 'database', [el('p', { class: 'mini', text: '官方统计提供活动基线，研究资料提供换算参数，教学假设单独标注；三类来源不混称。' }), el('div', { class: 'source-list' }, r.sources.map((sc) => el('article', { class: 'source-card' }, [el('div', { class: 'source-card-head' }, [el('span', { class: 'source-kind source-' + (sc.kind === '官方统计' || sc.kind === '官方公告' ? 'official' : sc.kind === '教学假设' ? 'assumption' : 'research'), text: sc.kind }), el('span', { text: '数据期：' + sc.dataYear })]), el('h4', null, [sc.url ? el('a', { href: sc.url, target: '_blank', rel: 'noopener', text: sc.title }) : el('span', { text: sc.title })]), el('p', { text: `${sc.publisher} · ${sc.table}` }), el('p', { text: sc.scope }), el('small', { text: '核读日期：' + sc.accessedAt })])))]));
      if (r.missing.length) target.appendChild(U.notice('warn', '缺项提示', [r.missing.join('；') + '。缺项不填零，详见个人研究版。']));
    }
    compute(); render(); publish(); if (restoreError) notify(restoreError, { kind: 'warn' });
    return { publish, getState: () => clone(S), getResult: () => (view ? view.current : null), isRevealed: visible };
  }
  EF.classroomUI = { mount };
}(typeof window !== 'undefined' ? window : this));
