/* 生态足迹计算器 · 高中课堂版界面（classroom_ui.js）
 * 两种模式共享同一份输入：学生向导（开场 → 五步 → 揭晓 → 结果）与教师面板（左侧填写、右侧实时结果）。
 * 计算只用 classroom.js 的纯函数；无效草稿不进入计算，结果始终对应最后一次有效输入。 */
(function (root) {
  'use strict';
  var EF = root.EF, K = EF.classroom, U = EF.ui;
  var el = U.el, fmt = U.fmt, icon = U.icon, signed = U.signed;

  var STEP_ICONS = { food: 'food', commute: 'school', energy: 'bolt', travel: 'plane', goods: 'bag' };
  var STEP_SHORT = { food: '饮食', commute: '上学', energy: '家庭能源', travel: '假期出行', goods: '日常消费' };
  var COMMUTE_META = { walk: ['walk', '直接排放按 0 计'], bus: ['bus', '按公交人公里系数'], rail: ['train', '按轨道 / 高铁系数'], gasoline: ['car', '里程按同乘人数分摊'], ev: ['plug', '耗电按电网因子计'] };
  var LONG_META = { hsr: ['train', '30.48 gCO₂/人公里'], air: ['plane', '95.3 gCO₂/人公里，不含高空效应'], bus: ['bus', '42.47 gCO₂/人公里'] };
  var MODES = ['wizard', 'dashboard'];
  var PHASES = ['intro', 'steps', 'reveal', 'results'];
  var LAST = K.STEPS.length - 1;

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function isCar(c) { return c === 'gasoline' || c === 'ev'; }
  function isInt(x, lo, hi) { return typeof x === 'number' && Math.floor(x) === x && x >= lo && x <= hi; }
  function splitLabel(label) { var m = /^(.*?)（(.+)）$/.exec(label); return m ? { title: m[1], desc: m[2] } : { title: label, desc: '' }; }
  function freshState(mode) { return { input: K.normalize(K.DEFAULTS), mode: mode || 'wizard', phase: 'intro', step: 0, maxStep: 0, revealed: false }; }

  function mount(container, hooks) {
    hooks = hooks || {};
    var S = freshState('wizard');
    var restoreError = null;
    var saved = hooks.saved;
    if (saved && typeof saved === 'object') {
      try { S.input = K.normalize(EF.store.mergeKnown(K.DEFAULTS, saved.input)); }
      catch (e) { restoreError = '本地保存的课堂输入无效（' + e.message + '），已恢复全国参考示例。'; }
      if (MODES.indexOf(saved.mode) >= 0) { S.mode = saved.mode; }
      if (!restoreError) {
        if (PHASES.indexOf(saved.phase) >= 0) { S.phase = saved.phase === 'reveal' ? 'results' : saved.phase; }
        if (isInt(saved.step, 0, LAST)) { S.step = saved.step; }
        if (isInt(saved.maxStep, 0, LAST)) { S.maxStep = Math.max(saved.maxStep, S.step); }
        S.revealed = saved.revealed === true;
        if (S.phase === 'results' && !S.revealed) { S.phase = 'steps'; }
      }
    }
    var errors = {};
    var view = null, computeError = null;
    var shown = null;            // 教师面板上一次显示的数值，用于变化提示
    var live = [];               // 当前视图注册的局部刷新函数
    var wantFocus = false;

    function errorCount() { return Object.keys(errors).length; }
    function compute() {
      try { view = K.scenarios(S.input); computeError = null; }
      catch (e) { computeError = e.message; }
    }
    function persist() {
      if (hooks.store) { hooks.store.save('classroom', { input: S.input, mode: S.mode, phase: S.phase, step: S.step, maxStep: S.maxStep, revealed: S.revealed }); }
    }
    function visible() { return S.mode === 'dashboard' || S.revealed; }
    function publish() {
      if (!hooks.onResult) { return; }
      if (visible() && view) { hooks.onResult(view.current, clone(S.input)); } else { hooks.onResult(null, null); }
    }
    function notify(msg, opts) { if (hooks.notify) { hooks.notify(msg, opts); } else { U.toast(msg, opts); } }

    // ---------- 输入变化 ----------
    function afterChange() {
      if (!errorCount()) { compute(); persist(); publish(); }
      live.forEach(function (fn) { fn(); });
    }
    function setValue(key, value) {
      delete errors[key];
      var next = clone(S.input);
      next[key] = value;
      try { S.input = K.normalize(next); } catch (e) { errors[key] = e.message; }
      afterChange();
    }
    function onOption(key) {
      return function (v) { setValue(key, typeof K.DEFAULTS[key] === 'number' ? Number(v) : v); };
    }
    function onNumeric(key) {
      return function (res) {
        if (!res.ok) { errors[key] = res.message; afterChange(); return; }
        setValue(key, res.value);
      };
    }
    function validator(key) { return function (raw) { return K.validateField(key, raw); }; }

    // ---------- 控件工厂 ----------
    function optionCards(key, label, hint, metaMap) {
      var opts = K.OPTIONS[key];
      var zeroBased = Number(opts[0][0]) === 0;
      return U.choiceCards({
        key: key, label: label, hint: hint, value: S.input[key], onChange: onOption(key),
        options: opts.map(function (o, i) {
          var parts = splitLabel(o[1]);
          var meta = metaMap ? metaMap[o[0]] : null;
          return { value: o[0], title: parts.title, desc: meta ? (parts.desc ? parts.desc + ' · ' : '') + meta[1] : parts.desc, icon: meta ? meta[0] : null, level: metaMap ? null : (zeroBased ? i : i + 1), levelMax: zeroBased ? opts.length - 1 : opts.length };
        })
      }).node;
    }
    function optionSelect(key, label, hint) {
      var f = U.selectField({ key: key, label: label, hint: hint, options: K.OPTIONS[key], value: S.input[key], onChange: onOption(key) });
      return f.node;
    }
    function numberInput(key, label, unit, hint, debounceMs) {
      var l = K.LIMITS[key];
      return U.numberField({ key: key, label: label || l.label, unit: unit || l.unit, hint: hint, value: S.input[key], validate: validator(key), onChange: onNumeric(key), debounceMs: debounceMs || 0 }).node;
    }
    function stepperInput(key, label, unit, hint) {
      var l = K.LIMITS[key];
      return U.stepper({ key: key, label: label || l.label, unit: unit || l.unit, hint: hint, value: S.input[key], min: l.min, max: l.max, validate: validator(key), onChange: onNumeric(key) }).node;
    }
    function occupantsField() {
      var node = stepperInput('occupants', '小汽车同乘人数（含你）', '人', '仅小汽车通勤使用；车辆里程按人数分摊。');
      function sync() { node.hidden = !isCar(S.input.commute); }
      sync();
      live.push(sync);
      return node;
    }
    function more(title, open, kids) {
      return el('details', { class: 'step-more', open: open ? true : null }, [el('summary', null, [icon('plus'), el('span', { text: title }), el('span', { class: 'section-chevron' }, [icon('down')])]), el('div', null, kids)]);
    }
    var ENERGY_HINT = '电取暖已含在家庭总电量中，不要重复填；集中供暖没有直接用量时暂不计入，不虚构系数。';

    // ---------- 外壳 ----------
    var modeSwitch = U.segmented({ label: '课堂模式', size: 'lg', value: S.mode, options: [['wizard', '学生向导', 'compass'], ['dashboard', '教师面板', 'sliders']], onChange: switchMode });
    var resetBtn = U.button({ text: '恢复全国参考示例', icon: 'reset', kind: 'ghost', onClick: resetAll, attrs: { 'data-role': 'classroom-reset' } });
    var bar = el('div', { class: 'cr-bar' }, [
      el('div', { class: 'cr-bar-title' }, [el('span', { class: 'card-icon' }, [icon('school')]), el('div', null, [el('h2', { text: '高中课堂版' }), el('p', { text: '地理 × 数学 × 综合实践 · 两本账与有限行动' })])]),
      el('div', { class: 'page-actions' }, [modeSwitch.node, resetBtn])
    ]);
    var body = el('div', { class: 'cr-body', id: 'classroom-body' });
    U.clear(container);
    container.appendChild(bar);
    container.appendChild(body);

    function render() {
      live = [];
      U.clear(body);
      modeSwitch.setValue(S.mode);
      body.setAttribute('data-mode', S.mode);
      body.setAttribute('data-phase', S.mode === 'wizard' ? S.phase : 'dashboard');
      if (S.mode === 'dashboard') { renderDashboard(); } else { renderWizard(); }
      if (wantFocus) {
        wantFocus = false;
        var h = body.querySelector('[data-focus]');
        if (h) { h.focus({ preventScroll: true }); }
        if (root.scrollY > body.getBoundingClientRect().top + root.scrollY - 80) { body.scrollIntoView({ block: 'start', behavior: U.reducedMotion() ? 'auto' : 'smooth' }); }
      }
    }

    function switchMode(mode) {
      if (mode === S.mode) { return; }
      S.mode = mode; errors = {}; shown = null;
      if (S.phase === 'reveal') { S.phase = 'results'; }
      compute(); persist(); publish(); render();
    }
    function resetAll() {
      var snap = clone(S);
      S = freshState(S.mode); errors = {}; shown = null;
      compute(); persist(); publish(); render();
      notify(S.mode === 'wizard' ? '已恢复全国参考示例，向导回到开场。' : '已恢复全国参考示例。', { action: { label: '撤销', run: function () { S = snap; errors = {}; compute(); persist(); publish(); render(); } } });
    }
    function applyScenario(item) {
      var before = clone(S.input);
      S.input = K.normalize(item.input); errors = {};
      compute(); persist(); publish(); render();
      notify('已应用：' + item.label, { kind: 'ok', action: { label: '撤销', run: function () { S.input = before; errors = {}; compute(); persist(); publish(); render(); } } });
    }

    // ---------- 学生向导 ----------
    function renderWizard() {
      var wrap = el('div', { class: 'wizard' });
      body.appendChild(wrap);
      if (S.phase === 'intro') { renderIntro(wrap); }
      else if (S.phase === 'steps') { renderStep(wrap); }
      else if (S.phase === 'reveal') { renderReveal(wrap); }
      else { renderResults(wrap); }
    }
    function goStep(i) {
      errors = {};
      S.step = Math.max(0, Math.min(LAST, i)); S.maxStep = Math.max(S.maxStep, S.step); S.phase = 'steps';
      wantFocus = true; persist(); render();
    }
    function goPhase(phase) { errors = {}; S.phase = phase; wantFocus = true; persist(); publish(); render(); }

    function renderIntro(wrap) {
      var resume = S.maxStep > 0 && !S.revealed;
      var globe = el('div', { class: 'hero-globe' }, [U.planetsGraphic(1, { size: 136 })]);
      wrap.appendChild(el('section', { class: 'hero', 'aria-labelledby': 'cr-hero-title' }, [
        el('div', { style: 'position:relative;z-index:1' }, [
          el('p', { class: 'eyebrow' }, [icon('leaf'), '高中课堂版 · 地理 × 数学 × 综合实践']),
          el('h2', { id: 'cr-hero-title', tabindex: '-1', 'data-focus': '', text: '我的一天，需要多少生态空间？' }),
          el('p', { text: '用 5 组贴近校园生活的问题，算算如果大家都这样生活需要几个地球；再试试哪些改变最有效。' }),
          el('div', { class: 'hero-facts' }, [el('span', { class: 'hero-fact' }, [icon('layers'), K.STEPS.length + ' 步']), el('span', { class: 'hero-fact' }, [icon('sparkle'), '约 5 分钟']), el('span', { class: 'hero-fact' }, [icon('target'), '两本账：自己算 + 平均补齐'])]),
          el('div', { class: 'hero-actions' }, [
            U.button({ text: resume ? '继续第 ' + (S.step + 1) + ' 步' : '开始', iconAfter: 'right', kind: 'primary', size: 'lg', attrs: { 'data-role': 'wizard-start' }, onClick: function () { goStep(resume ? S.step : 0); } }),
            resume ? U.button({ text: '从第一步看起', kind: 'ghost', size: 'lg', onClick: function () { goStep(0); } }) : null
          ])
        ]),
        el('div', { class: 'hero-art' }, [globe])
      ]));
      wrap.appendChild(el('div', { class: 'intro-steps' }, K.STEPS.map(function (s, i) {
        return el('div', { class: 'intro-step' }, [el('span', { class: 'card-icon' }, [icon(STEP_ICONS[s.id])]), el('strong', { text: (i + 1) + '. ' + STEP_SHORT[s.id] + (s.optional ? '（可跳过）' : '') }), el('small', { text: s.title })]);
      })));
      wrap.appendChild(el('p', { class: 'intro-note', text: '答案只保存在本机浏览器。老师演示时可切换到“教师面板”实时调参。' }));
    }

    function stepFields(id) {
      var s = S.input;
      if (id === 'food') {
        var foodMoreOpen = s.animal !== 1 || s.plant !== 1 || s.area !== 'national';
        return [
          optionCards('meat', '畜肉（猪牛羊）多久吃一次？', '频率档位是教学量表，不代表高中生统计均值。'),
          more('更多食物分组与默认参照人群（选填）', foodMoreOpen, [
            el('div', { class: 'row2' }, [optionSelect('animal', '禽、鱼、蛋、奶合计', '相对同组全国平均参考。'), optionSelect('plant', '主食、蔬果和油糖合计')]),
            optionSelect('area', '食物默认参照人群', '只决定未细填食物的默认数量；不确定时选全国居民参考。')
          ])
        ];
      }
      if (id === 'commute') {
        return [
          optionCards('commute', '主要通勤方式', null, COMMUTE_META),
          el('div', { class: 'row2' }, [numberInput('distanceKm', '单程距离'), numberInput('schoolDays', '每年上学天数')]),
          occupantsField()
        ];
      }
      if (id === 'energy') {
        var gasOpen = Math.abs(s.monthlyGasM3 - K.DEFAULTS.monthlyGasM3) > 1e-6 || Math.abs(s.annualLpgKg - K.DEFAULTS.annualLpgKg) > 1e-6 || Math.abs(s.annualCoalKg - K.DEFAULTS.annualCoalKg) > 1e-6;
        return [
          el('div', { class: 'row2' }, [numberInput('monthlyKWh', '家庭月用电量', 'kWh/月', '电费单或用电 App 上的月电量；默认为全国人均参考 × 3 人。'), stepperInput('householdSize', '共同居住人数', '人', '电、燃气和煤炭都按同住人数平分。')]),
          stepperInput('homeNights', '每周在家住几晚', '晚', '住校生按实际填；走读通常填 7 晚。家庭能源只按你在家的时间折算，学校宿舍能耗未计入。'),
          more('燃气与取暖（选填）', gasOpen, [
            el('div', { class: 'row3' }, [numberInput('monthlyGasM3', '每月管道天然气', 'm³'), numberInput('annualLpgKg', '每年液化石油气', 'kg'), numberInput('annualCoalKg', '每年生活用煤', 'kg')]),
            U.notice('info', null, ENERGY_HINT)
          ])
        ];
      }
      if (id === 'travel') {
        return [
          stepperInput('longTrips', '每年长途往返次数', '次', '0 表示没有长途出行，这一项不计入。'),
          optionCards('longMode', '主要交通方式', null, LONG_META),
          numberInput('longRoundTripKm', '每次往返距离', '公里', '只支持高铁、飞机和长途公交；不适合铁路的行程不要硬改。')
        ];
      }
      return [
        el('p', { class: 'field-hint', text: '凭印象选，不用算钱。六类只影响“按全国平均补齐”的估算，不进入能自己算的足迹。' })
      ].concat(K.SPEND_GROUPS.map(function (g) { return optionCards(g.id, g.name, g.hint); }));
    }

    function renderStep(wrap) {
      var step = K.STEPS[S.step];
      var segs = K.STEPS.map(function (s, i) {
        var reachable = S.revealed || i <= S.maxStep;
        return el('button', { type: 'button', class: 'progress-seg' + (i < S.step ? ' is-done' : '') + (i === S.step ? ' is-current' : ''), 'aria-label': '第 ' + (i + 1) + ' 步：' + STEP_SHORT[s.id], 'aria-current': i === S.step ? 'step' : null, disabled: !reachable || i === S.step, onclick: function () { goStep(i); } });
      });
      wrap.appendChild(el('div', { class: 'progress' }, [
        el('div', { class: 'progress-meta' }, [el('span', { text: '第 ' + (S.step + 1) + ' / ' + K.STEPS.length + ' 步 · ' + STEP_SHORT[step.id] }), el('span', { text: S.revealed ? '修改后结果会立即更新' : '答完后揭晓结果' })]),
        el('div', { class: 'progress-track' }, segs)
      ]));
      var prev = U.button({ text: S.step === 0 ? '返回开场' : '上一步', icon: 'left', kind: 'ghost', attrs: { 'data-role': 'wizard-prev' }, onClick: function () { if (S.step === 0) { goPhase('intro'); } else { goStep(S.step - 1); } } });
      var skip = step.optional ? U.button({ text: '跳过此步', kind: 'ghost', attrs: { 'data-role': 'wizard-skip' }, onClick: function () { errors = {}; next(); } }) : null;
      var back = S.revealed ? U.button({ text: '返回结果', icon: 'target', kind: 'ghost', attrs: { 'data-role': 'wizard-results' }, onClick: function () { goPhase('results'); } }) : null;
      var nextBtn = U.button({ text: S.step < LAST ? '下一步' : S.revealed ? '查看更新后的结果' : '揭晓结果', iconAfter: S.step < LAST ? 'right' : 'sparkle', kind: 'primary', size: 'lg', attrs: { 'data-role': 'wizard-next' }, onClick: next });
      var errNote = el('p', { class: 'field-error', role: 'status', hidden: true });
      function syncFoot() {
        var n = errorCount();
        nextBtn.disabled = n > 0;
        if (back) { back.disabled = n > 0; }
        errNote.hidden = n === 0;
        errNote.textContent = n ? '请先修正 ' + n + ' 处标红的输入。' : '';
      }
      live.push(syncFoot);
      var cardNode = el('section', { class: 'step-card', 'data-step': step.id, 'aria-labelledby': 'cr-step-title' }, [
        el('div', { class: 'step-head' }, [
          el('span', { class: 'card-icon' }, [icon(STEP_ICONS[step.id])]),
          el('div', null, [el('span', { class: 'step-kicker', text: '第 ' + (S.step + 1) + ' 步' + (step.optional ? ' · 可跳过' : '') }), el('h3', { id: 'cr-step-title', tabindex: '-1', 'data-focus': '', text: step.title }), el('p', { text: step.lead })])
        ]),
        el('div', { class: 'step-body' }, stepFields(step.id)),
        errNote,
        el('div', { class: 'step-foot' }, [prev, el('div', { class: 'step-foot-right' }, [skip, back, nextBtn])])
      ]);
      cardNode.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT' && !nextBtn.disabled) { e.preventDefault(); next(); }
      });
      wrap.appendChild(cardNode);
      syncFoot();
    }

    function next() {
      if (errorCount()) { return; }
      if (S.step < LAST) { goStep(S.step + 1); return; }
      S.maxStep = LAST;
      if (!S.revealed) { S.revealed = true; goPhase('reveal'); } else { goPhase('results'); }
    }

    function renderReveal(wrap) {
      if (!view) { compute(); }
      var r = view.current;
      var numberNode = el('strong', { 'data-metric': 'planets', text: fmt(r.planets, 2) });
      wrap.appendChild(el('section', { class: 'reveal', 'aria-labelledby': 'cr-reveal-title' }, [
        el('p', { class: 'eyebrow', id: 'cr-reveal-title', tabindex: '-1', 'data-focus': '' }, [icon('globe'), '如果每个人都像你这样生活']),
        el('div', { class: 'reveal-number', 'aria-live': 'polite' }, [numberNode, el('span', { text: '个地球' })]),
        U.planetsGraphic(r.planets, { size: 56 }),
        el('p', { text: '这个数 = 完整教学估算 ' + fmt(r.total_gha, 3) + ' gha ÷ 世界人均生物承载力 ' + r.personal.world_biocapacity_per_capita + ' gha。完整教学估算 = 你能自己算的直接足迹 + 按全国平均补上的部分；用来感受规模，不是精确测量。' }),
        el('div', { class: 'reveal-pair' }, [el('div', null, ['你能自己算的直接足迹', el('strong', { 'data-metric': 'direct', text: fmt(r.direct_gha, 3) + ' gha' })]), el('div', null, ['最大直接项', el('strong', { text: r.largest.name })])]),
        el('div', { class: 'hero-actions' }, [
          U.button({ text: '看看可以怎么改', iconAfter: 'right', kind: 'primary', size: 'lg', attrs: { 'data-role': 'reveal-continue' }, onClick: function () { goPhase('results'); } }),
          U.button({ text: '修改答案', icon: 'edit', kind: 'ghost', size: 'lg', onClick: function () { goStep(0); } })
        ])
      ]));
      U.countUp(numberNode, r.planets, 2, 1400);
    }

    function renderResults(wrap) {
      if (!view) { compute(); }
      var summary = K.answerSummary(S.input);
      wrap.appendChild(el('section', { class: 'card', 'aria-labelledby': 'cr-answers' }, [
        el('div', { class: 'card-head' }, [el('div', null, [el('h3', { id: 'cr-answers', tabindex: '-1', 'data-focus': '', text: '我的回答' }), el('p', { class: 'card-sub', text: '点任一项回到对应步骤修改，结果会同步更新。' })])]),
        el('div', { class: 'answer-chips' }, summary.map(function (a, i) {
          return el('button', { type: 'button', class: 'chip', 'data-step': a.step, onclick: function () { goStep(i); } }, [icon(STEP_ICONS[a.step]), el('span', null, [el('b', { text: a.title + '：' }), a.text]), icon('edit', 'chip-edit')]);
        }))
      ]));
      var stack = el('div', { class: 'results', id: 'classroom-result' });
      wrap.appendChild(stack);
      fillResults(stack, { cards: true });
      wrap.appendChild(el('div', { class: 'page-actions', style: 'justify-content:center' }, [
        U.button({ text: '重新作答', icon: 'reset', kind: 'ghost', onClick: function () { goStep(0); } }),
        U.button({ text: '切换到教师面板', icon: 'sliders', kind: 'ghost', onClick: function () { switchMode('dashboard'); } })
      ]));
    }

    // ---------- 教师面板 ----------
    function renderDashboard() {
      var D = 120;
      var form = el('div', { class: 'split-form', role: 'form', 'aria-label': '课堂输入' }, [
        U.section({ id: 'food', title: '饮食', sub: '畜肉频率', icon: 'food', open: true }, [optionSelect('meat', '畜肉食用频率', '频率档位是教学量表，不代表高中生统计均值。')]),
        U.section({ id: 'commute', title: '上学通勤', sub: '方式、距离与天数', icon: 'school', open: true }, [optionSelect('commute', '主要通勤方式'), el('div', { class: 'row2' }, [numberInput('distanceKm', '单程距离', null, null, D), numberInput('schoolDays', '每年上学天数', null, null, D)]), occupantsField()]),
        U.section({ id: 'energy', title: '家庭用电', sub: '月电量、同住人数与在家晚数', icon: 'bolt', open: true }, [el('div', { class: 'row2' }, [numberInput('monthlyKWh', '家庭月用电量', 'kWh/月', null, D), stepperInput('householdSize', '共同居住人数', '人')]), stepperInput('homeNights', '每周在家住几晚', '晚', '住校生按实际填；走读通常填 7 晚。家庭能源只按你在家的时间折算，学校宿舍能耗未计入。')]),
        U.section({ id: 'goods', title: '日常消费', sub: '六类，只影响按全国平均补齐的估算', icon: 'bag', open: true }, K.SPEND_GROUPS.map(function (g) { return optionSelect(g.id, g.name, g.hint); })),
        U.section({ id: 'food-more', title: '补充：更多食物分组', sub: '禽鱼蛋奶、主食蔬果、参照人群', icon: 'leaf', badge: '选填' }, [optionSelect('animal', '禽、鱼、蛋、奶合计'), optionSelect('plant', '主食、蔬果和油糖合计'), optionSelect('area', '食物默认参照人群', '只决定未细填食物的默认数量。')]),
        U.section({ id: 'travel', title: '补充：假期长途出行', sub: '次数、方式与距离', icon: 'plane', badge: '选填' }, [optionSelect('longMode', '假期主要交通方式'), el('div', { class: 'row2' }, [stepperInput('longTrips', '每年长途往返次数', '次'), numberInput('longRoundTripKm', '每次往返距离', '公里', null, D)])]),
        U.section({ id: 'fuel', title: '补充：燃气与取暖', sub: '天然气、液化石油气、煤炭', icon: 'flame', badge: '选填' }, [numberInput('monthlyGasM3', '每月管道天然气', 'm³', null, D), el('div', { class: 'row2' }, [numberInput('annualLpgKg', '每年液化石油气', 'kg', null, D), numberInput('annualCoalKg', '每年生活用煤', 'kg', null, D)]), el('p', { class: 'field-hint', text: ENERGY_HINT })])
      ]);
      var pane = el('div', { class: 'split-result', id: 'classroom-result', 'aria-live': 'polite' });
      body.appendChild(el('div', { class: 'split dash' }, [form, pane]));
      function refreshPane() { U.clear(pane); fillResults(pane, { table: true }); }
      live.push(refreshPane);
      refreshPane();
    }

    // ---------- 结果（两种模式共用） ----------
    function fillResults(target, opts) {
      if (!view) { target.appendChild(U.notice('bad', '无法计算', computeError || '请检查输入。')); return; }
      var n = errorCount();
      if (n) { target.appendChild(el('div', { class: 'stale-banner' }, [U.notice('warn', '结果未更新', '请先修正 ' + n + ' 处标红的输入；下方仍是上一次有效输入的结果，行动按钮暂不可用。')])); }
      var r = view.current;
      target.appendChild(ledgers(r));
      target.appendChild(U.card({ title: '自己算的足迹由哪些部分构成？', icon: 'layers', class: 'composition' }, [
        U.bars(r.modules.map(function (m) { return { label: m.name, value: m.gha, share: m.share, cls: 'c-' + m.id, valueText: fmt(m.gha, 3) + ' gha' }; }))
      ]));
      target.appendChild(U.card({ title: '“完整教学估算”还差在哪？', sub: '这四类不用你逐项填，按全国平均或你的日常消费档位补上。', icon: 'globe', class: 'estimation' }, [
        U.bars(r.estimates.map(function (e) { return { label: e.name, value: e.gha, share: r.other_gha > 0 ? e.gha / r.other_gha : 0, valueText: fmt(e.gha, 3) + ' gha' }; })),
        el('p', { class: 'mini', text: '你的回答加上按答案调整的日常消费，能说明完整估算的 ' + (r.coverage_with_survey * 100).toFixed(1) + '%；其余是公共服务、木材纸品和住房道路用地的全国平均。分项四舍五入到 3 位，相加可能与合计差 0.001。' })
      ]));
      var disabled = n > 0;
      var actionsBody = view.actions.length ? null : U.emptyState('当前方案没有可用的有限行动卡。可以调整输入，或恢复全国参考示例。', 'check');
      if (opts.cards) {
        target.appendChild(U.card({ title: '试一试：有限行动', sub: '每张卡都有具体终点，达到后不再出现。直接变化可以自己算；“连带估算”来自全国平均补齐。', icon: 'target', class: 'scenario-panel' }, [actionsBody || actionCards(disabled)]));
        if (view.actions.length) { target.appendChild(disclosure('方案对比表（当前、单项与组合）', 'layers', [scenarioTable(disabled)])); }
      } else {
        target.appendChild(U.card({ title: '可选行动与方案情景对比', sub: '行动卡都有具体终点，达到后不再出现。组合的直接变化等于单项相加，完整教学估算不一定相加。', icon: 'target', class: 'scenario-panel' }, [actionsBody || scenarioTable(disabled)]));
      }
      target.appendChild(disclosure('看懂计算过程（高中数学）', 'book', [formulaList(r)]));
      target.appendChild(disclosure('数据来源与适用边界（' + r.sources.length + ' 项）', 'database', [el('p', { class: 'mini', text: '官方统计提供活动基线，研究资料提供换算参数，教学假设单独标注；三类来源不混称。' }), sourceCards(r)]));
      if (r.missing.length) { target.appendChild(U.notice('warn', '缺项提示', [r.missing.join('；') + '。缺项不填零，详见个人研究版。'])); }
    }
    function disclosure(title, iconName, kids) {
      return el('details', { class: 'disclosure' }, [el('summary', null, [icon(iconName), el('span', { text: title }), el('span', { class: 'section-chevron' }, [icon('down')])]), el('div', { class: 'disclosure-body' }, kids)]);
    }
    function deltaChip(now, before, digits) {
      if (before === null || before === undefined || Math.abs(now - before) < Math.pow(10, -digits) / 2) { return null; }
      var d = now - before;
      return el('span', { class: 'delta ' + (d < 0 ? 'down' : 'up'), text: (d < 0 ? '▼ ' : '▲ ') + fmt(Math.abs(d), digits) });
    }
    function ledgers(r) {
      var prev = S.mode === 'dashboard' ? shown : null;
      var directVal = el('div', { class: 'ledger-value' }, [el('strong', { 'data-metric': 'direct', text: fmt(r.direct_gha, 3) }), el('span', { text: 'gha/年' }), prev ? deltaChip(r.direct_gha, prev.direct, 3) : null]);
      var planetVal = el('div', { class: 'ledger-value' }, [el('strong', { 'data-metric': 'planets', text: fmt(r.planets, 2) }), el('span', { text: '个地球' }), prev ? deltaChip(r.planets, prev.planets, 2) : null]);
      var node = U.card({ title: '我的两本账', icon: 'globe', class: 'classroom-score' }, [
        el('div', { class: 'ledger-grid' }, [
          el('article', { class: 'ledger ledger-direct' }, [el('span', { class: 'ledger-kicker' }, [icon('target'), '自己填的账（直接足迹）']), directVal, el('p', { text: '只算你填的食物、家庭能源和出行，公式在下面，可以自己复算。' }), el('span', { class: 'ledger-foot', text: '最大直接项：' + r.largest.name })]),
          el('article', { class: 'ledger ledger-model' }, [el('span', { class: 'ledger-kicker' }, [icon('globe'), '按全国平均补齐的估算']), planetVal, U.planetsGraphic(r.planets, { size: 22 }), el('p', null, ['合计 ', el('b', { 'data-metric': 'total', text: fmt(r.total_gha, 3) }), ' gha：你填的直接足迹 ' + fmt(r.direct_gha, 3) + ' gha，加上按全国平均补上的 ' + fmt(r.other_gha, 3) + ' gha（日常消费、公共服务、木材纸品、住房与道路用地）。']), el('span', { class: 'ledger-foot', text: '第二本是参考值，不是你的实测账单。' })])
        ]),
        el('p', { class: 'scope-note', text: r.note + ' gha 是全球公顷，不是实际占地面积。' })
      ]);
      if (prev && (Math.abs(prev.direct - r.direct_gha) > 1e-9)) { U.flash(directVal); }
      if (prev && (Math.abs(prev.planets - r.planets) > 1e-9)) { U.flash(planetVal); }
      if (S.mode === 'dashboard') { shown = { direct: r.direct_gha, planets: r.planets }; }
      return node;
    }
    function applyButton(item, disabled, text) {
      return U.button({ text: text, icon: item.id === 'combined' ? 'layers' : 'sparkle', kind: 'primary', size: 'sm', disabled: disabled, class: 'inline-action', attrs: { 'data-action': item.id }, onClick: function () { applyScenario(item); } });
    }
    function metrics(item) {
      return el('div', { class: 'metric-row' }, [
        el('div', { class: 'metric' }, [el('small', { text: '直接足迹' }), el('strong', { text: fmt(item.result.direct_gha, 3) })]),
        el('div', { class: 'metric' + (item.directSaved > 0 ? ' is-good' : '') }, [el('small', { text: '直接变化' }), el('strong', { text: signed(-item.directSaved, 3) })]),
        el('div', { class: 'metric' }, [el('small', { text: '连带估算' }), el('strong', { text: signed(-item.modelLinkedSaved, 3) })])
      ]);
    }
    function actionCards(disabled) {
      var cards = view.actions.map(function (a) {
        return el('article', { class: 'action-card' + (a.modelOnly ? ' is-model-only' : ''), 'data-card': a.id }, [
          el('h4', { text: a.label }), a.modelOnly ? el('span', { class: 'tag' }, [icon('alert'), '只改按全国平均补齐的估算，不影响可自己算的足迹']) : null,
          el('p', { text: a.detail }), metrics(a), applyButton(a, disabled, '试一试')
        ]);
      });
      if (view.actions.length > 1) {
        var c = view.combined;
        cards.push(el('article', { class: 'action-card is-combined', 'data-card': 'combined' }, [el('h4', { text: c.label }), el('p', { text: c.detail }), metrics(c), applyButton(c, disabled, '应用组合')]));
      }
      return el('div', { class: 'action-grid' }, cards);
    }
    function scenarioTable(disabled) {
      var rows = [];
      function row(item, isCurrent) {
        var res = item.result || item;
        rows.push({ cls: isCurrent ? 'is-current' : null, cells: [
          el('div', null, [el('strong', { text: isCurrent ? '当前方案' : item.label }), !isCurrent && item.detail ? el('span', { class: 'scenario-detail', text: item.detail }) : null, item.modelOnly ? el('span', { class: 'scenario-detail model-only', text: '只改按全国平均补齐的估算，不影响可自己算的足迹。' }) : null]),
          fmt(res.direct_gha, 3), fmt(res.total_gha, 3),
          isCurrent ? '—' : signed(-item.directSaved, 3), isCurrent ? '—' : signed(-item.modelLinkedSaved, 3),
          isCurrent ? el('span', { class: 'mini', text: '当前' }) : applyButton(item, disabled, item.id === 'combined' ? '应用组合' : '应用')
        ] });
      }
      row(view.current, true);
      view.actions.forEach(function (a) { row(a, false); });
      if (view.actions.length > 1) { row(view.combined, false); }
      return U.dataTable([{ label: '方案与有限目标' }, { label: '直接足迹', num: true }, { label: '完整估算', num: true }, { label: '直接变化', num: true }, { label: '连带估算', num: true }, { label: '选择' }], rows, { class: 'scenario-table', wrapClass: 'scenario-scroll', label: '方案情景对比' });
    }
    function formulaList(r) {
      var s = r.input;
      var items = [
        s.commute === 'walk' ? '步行 / 骑行：本模型直接排放按 0 计；不含车辆制造和额外食物能耗。' : '年往返距离 = ' + s.distanceKm + ' × 2 × ' + s.schoolDays + ' = ' + r.activity.annualRoundTripKm + ' 公里' + (r.activity.allocatedCarKm !== null ? '；个人分摊里程 = ' + r.activity.annualRoundTripKm + ' ÷ ' + s.occupants + ' = ' + fmt(r.activity.allocatedCarKm, 1) + ' 公里。' : '。'),
        '人均年用电 = ' + fmt(s.monthlyKWh, 2) + ' × 12 × ' + s.homeNights + ' ÷ 7 ÷ ' + s.householdSize + ' = ' + fmt(r.activity.personalKWh, 1) + ' kWh；燃气和煤炭同样先乘年度用量，再乘每周在家晚数 ÷ 7，最后除以共同居住人数。',
        '用电和燃料足迹 = 能源排放量 × 碳换算系数 K；电力排放因子为 ' + EF.params.ELECTRICITY.national.value + ' kgCO₂/kWh。',
        '食物足迹 = 组内基线消费量 × 组倍数 ÷ 世界平均单产 × 均衡因子；分组倍数不是个人实测数量。'
      ];
      if (r.activity.longPkm > 0) { items.push('假期长途年人公里 = ' + s.longTrips + ' 次 × ' + s.longRoundTripKm + ' 公里 = ' + r.activity.longPkm + ' 人公里。'); }
      items.push('六类日常消费的加权平均档位 = ' + K.lifeConsumptionIndex(s) + '（权重取 2023 年全国居民消费支出中六类的占比，只用于完整估算）。');
      items.push('可随个人消费调整的估算份额 = 居民消费支出 ÷ 最终消费支出 = 70.3%（2023 年，国家统计局）；其余 29.7% 按公共服务固定。');
      items.push('完整教学估算 = 直接足迹 + 日常消费 + 公共服务 + 木材与纸品 + 住房与道路用地 = ' + fmt(r.total_gha, 3) + ' gha。');
      items.push('地球数 = 完整教学估算 ÷ 世界人均生物承载力（' + r.personal.world_biocapacity_per_capita + ' gha）。');
      return el('ol', { class: 'formula-steps' }, items.map(function (t) { return el('li', { text: t }); }));
    }
    function sourceCards(r) {
      return el('div', { class: 'source-list' }, r.sources.map(function (s) {
        var title = s.url ? el('a', { href: s.url, target: '_blank', rel: 'noopener', text: s.title }) : el('span', { text: s.title });
        var kind = s.kind === '官方统计' || s.kind === '官方公告' ? 'official' : s.kind === '教学假设' ? 'assumption' : 'research';
        return el('article', { class: 'source-card' }, [el('div', { class: 'source-card-head' }, [el('span', { class: 'source-kind source-' + kind, text: s.kind }), el('span', { text: '数据期：' + s.dataYear })]), el('h4', null, [title]), el('p', { text: s.publisher + ' · ' + s.table }), el('p', { text: s.scope }), el('small', { text: '核读日期：' + s.accessedAt })]);
      }));
    }

    compute();
    render();
    publish();
    if (restoreError) { notify(restoreError, { kind: 'warn' }); }

    return {
      publish: publish,
      getState: function () { return clone(S); },
      getResult: function () { return view ? view.current : null; },
      isRevealed: function () { return visible(); }
    };
  }

  EF.classroomUI = { mount: mount };
}(typeof window !== 'undefined' ? window : this));
