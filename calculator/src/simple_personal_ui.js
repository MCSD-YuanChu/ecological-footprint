/* 生态足迹计算器 · 简略版个人界面（simple_personal_ui.js）：选项式三步问卷（重新填写清空）→ 建议置顶的紧凑单屏报告；数值全部来自 EF.core.simple */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(null, require('./core/simple.js'), require('./classroom.js'));
  else { root.EF = root.EF || {}; root.EF.simplePersonalUI = factory(root, null, null); }
}(typeof self !== 'undefined' ? self : this, function (root, SimpleLib, ClassroomLib) {
  'use strict';
  const libs = () => ({ Simple: SimpleLib || root.EF.core.simple, K: ClassroomLib || root.EF.classroom });
  const FOOD_LABELS = Object.freeze({ grain: '主食', vegetables: '素菜', fruit: '水果', meat: '畜肉', fish: '海鲜' });
  const FOOD_INDICATORS = Object.freeze({ grain: '粮食（原粮，含谷物、薯类、豆类）', vegetables: '蔬菜及食用菌', fruit: '鲜瓜果', meat: '肉类（猪牛羊等，不含禽类）', fish: '水产品（含淡水产品）' });
  const FOOD_INDICATOR_NOTE = `注：${Object.keys(FOOD_LABELS).map((k) => `${FOOD_LABELS[k]}＝${FOOD_INDICATORS[k]}`).join('；')}。各项中间档（如主食“每天约 2 碗”）对应《中国统计年鉴2025》2024 年城镇居民人均在家消费量。`;
  const COMMUTE_ICONS = Object.freeze({ walk: 'walk', bus: 'bus', rail: 'train', gasoline: 'car', ev: 'plug' });
  const MODULE_CLASS = Object.freeze({ food: 'c-food', housing: 'c-housing', transport: 'c-transport', 'estimated-other': 'c-scaled' });
  const QUIZ_STEPS = Object.freeze(['food', 'commute', 'energy']);
  const STEP_TITLES = Object.freeze({ food: '饮食习惯', commute: '出行方式', energy: '家庭能源' });
  const PRIORITY_LABELS = Object.freeze({ high: '优先调整', medium: '建议优化', low: '继续保持' });
  const FOOD_STEP = 0.1, FOOD_MAX = 3, SAVE_KEY = 'simplePersonal';
  const ADVICE_TOAST_ID = 'simple-personal-advice';

  /** 食物生活量选项（映射到城镇均值倍数，仅保留直观主文案） */
  const FOOD_OPTIONS = Object.freeze({
    grain: [
      { value: 0, title: '几乎不吃' },
      { value: 0.5, title: '每天约 1 碗' },
      { value: 1, title: '每天约 2 碗' },
      { value: 1.5, title: '每天约 3 碗' },
      { value: 2, title: '每天 4 碗及以上' }
    ],
    vegetables: [
      { value: 0, title: '几乎不吃' },
      { value: 0.5, title: '每天约半份' },
      { value: 1, title: '每天约 1 份' },
      { value: 1.5, title: '每天约 1.5—2 份' },
      { value: 2, title: '每天 2 份以上' }
    ],
    fruit: [
      { value: 0, title: '几乎不吃' },
      { value: 0.5, title: '每天约半个' },
      { value: 1, title: '每天约 1 个' },
      { value: 1.5, title: '每天约 2 个' },
      { value: 2, title: '每天 3 个及以上' }
    ],
    meat: [
      { value: 0, title: '基本不吃' },
      { value: 0.5, title: '少量（约半份/天）' },
      { value: 1, title: '每天约 1 份' },
      { value: 1.5, title: '每天约 1.5 份' },
      { value: 2, title: '每天 2 份及以上' }
    ],
    fish: [
      { value: 0, title: '基本不吃' },
      { value: 0.5, title: '每周约 1 次' },
      { value: 1, title: '每周 2—3 次' },
      { value: 1.5, title: '每周 4—5 次' },
      { value: 2, title: '几乎每天吃' }
    ]
  });

  /** 家庭用电生活场景主文案（避免用“接近全国平均”） */
  const POWER_SCENE_TEXT = Object.freeze({
    light: '很少开空调或电暖器，大功率电器用得少',
    low: '偶尔开空调或电暖器，日常家电使用适中',
    medium: '夏冬两季常开空调，正常使用热水器与家电',
    high: '空调、电暖器或电热水器经常长时间开启',
    heavy: '多台空调或电暖器长时间开，大功率电器多'
  });

  const snap = (x, step, max) => Math.min(max, Math.max(0, Math.round(x / step) * step));
  const visibleInput = (s, Simple) => Object.fromEntries(Simple.PERSONAL_INPUT_KEYS.map((k) => [k, s[k]]));
  const emptyDraft = (Simple) => Object.fromEntries(Simple.PERSONAL_INPUT_KEYS.map((k) => [k, null]));

  /** 恢复简略版可见键，对齐刻度与档位；saved 可以是输入本身或 { input } */
  function restore(saved) {
    const { Simple, K } = libs();
    const defaults = () => restoreFrom(Simple.normalizePersonal({}), Simple, K);
    const raw = saved && typeof saved === 'object' ? (saved.input && typeof saved.input === 'object' ? saved.input : saved) : null;
    if (!raw || !Object.keys(raw).length || raw.schema === 2) return { input: defaults(), hasSaved: false };
    try { return { input: restoreFrom(Simple.normalizePersonal(raw), Simple, K), hasSaved: true }; }
    catch (e) { return { input: defaults(), hasSaved: false, error: `本地保存的简略版个人设置无效（${e.message}），已恢复默认值。` }; }
  }
  function restoreFrom(s, Simple, K) {
    for (const k of Simple.PERSONAL_FOOD_KEYS) s[k] = Number(snap(s[k], FOOD_STEP, FOOD_MAX).toFixed(1));
    s.monthlyKWh = K.electricityLevel(s.monthlyKWh).monthlyKWh;
    s.longMode = Simple.normalizeLongMode(s.longMode);
    s.monthlyWaterM3 = Simple.waterLevel(s.monthlyWaterM3).monthlyWaterM3;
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
    const { Simple, K } = libs(), { el, fmt, icon } = U, LEVELS = K.ELECTRICITY_LEVELS, WATER_LEVELS = Simple.WATER_LEVELS;
    const first = restore(hooks.saved);
    let input = first.input, draft = emptyDraft(Simple), result = null, computeError = null, saveWarned = false;
    let hasSavedReport = first.hasSaved;
    let mode = 'intro'; // 'intro' | 'quiz' | 'report'
    let stepIndex = 0;
    let committedInput = null;
    let adviceRevision = 0;
    let adviceToast = null;
    const notify = (msg, o) => (hooks.notify ? hooks.notify(msg, o) : U.toast(msg, o));

    const compute = () => {
      try { result = Simple.personal(input); committedInput = { ...input }; computeError = null; }
      catch (e) { computeError = e.message; }
    };
    const persistNow = () => {
      if (!committedInput || !hooks.store) return;
      try { hooks.store.save(SAVE_KEY, committedInput); hasSavedReport = true; }
      catch (e) { if (!saveWarned) { saveWarned = true; notify(`简略版个人设置未能保存到本机（${e.message}），本次结果不受影响。`, { kind: 'warn' }); } }
    };
    const publishNow = () => { if (hooks.onResult) hooks.onResult(result, committedInput); };
    const live = el('p', { class: 'sr-only', 'aria-live': 'polite', 'data-role': 'simple-personal-live' });

    const bar = el('div', { class: 'cr-bar sp-bar' }, [
      el('div', { class: 'cr-bar-title' }, [el('span', { class: 'card-icon' }, [icon('school')]), el('div', null, [el('h2', { text: '个人' }), el('p', { text: '简略版 · 选项式三步问卷（饮食、日常与远程出行、家庭能源）' })])]),
      el('div', { class: 'page-actions', 'data-role': 'sp-header-actions' })
    ]);
    const body = el('div', { class: 'sp-quiz-shell', id: 'simple-personal-body' });
    U.clear(container); container.append(bar, body, live);

    const STEP_KEYS = {
      food: Simple.PERSONAL_FOOD_KEYS,
      commute: ['commute', 'longMode'],
      energy: ['monthlyKWh', 'monthlyWaterM3']
    };
    const KEY_NAMES = {
      ...FOOD_LABELS,
      commute: '日常代步工具',
      longMode: '远距离出行代步方式',
      monthlyKWh: '家庭用电档位',
      monthlyWaterM3: '家庭用水档位'
    };

    function missingInStep(stepKey) {
      return STEP_KEYS[stepKey].filter((k) => draft[k] === null || draft[k] === undefined);
    }

    function optionGroup(key, label, options, isNumeric = false) {
      const current = draft[key];
      const buttons = options.map((opt) => {
        const selected = current !== null && current !== undefined && (isNumeric ? Number(current) === Number(opt.value) : current === opt.value);
        return el('button', {
          type: 'button',
          class: 'sp-opt-btn' + (selected ? ' is-selected' : ''),
          'aria-pressed': selected ? 'true' : 'false',
          'data-option-key': key,
          'data-option-value': String(opt.value),
          onclick: () => {
            draft[key] = isNumeric ? Number(opt.value) : opt.value;
            render();
          }
        }, [
          opt.icon ? icon(opt.icon) : null,
          el('span', { class: 'sp-opt-main' }, [
            el('strong', { text: opt.title }),
            opt.desc ? el('small', { text: opt.desc }) : null
          ])
        ]);
      });
      return el('div', { class: 'sp-opt-group', 'data-field': key }, [
        el('div', { class: 'sp-opt-label' }, [
          el('strong', { text: label }),
          current === null || current === undefined ? el('span', { class: 'sp-opt-req', text: '请选择' }) : el('span', { class: 'sp-opt-ok', text: '已选' })
        ]),
        el('div', { class: 'sp-opt-grid' }, buttons)
      ]);
    }

    function updateHeaderActions() {
      const actions = bar.querySelector('[data-role="sp-header-actions"]');
      U.clear(actions);
      if (mode === 'report') {
        actions.append(
          U.button({ text: '重新填写问卷', icon: 'reset', kind: 'primary', onClick: startFreshQuiz, attrs: { 'data-role': 'simple-personal-retake' } })
        );
      } else if (mode === 'quiz') {
        actions.append(
          U.button({ text: '清空本页选项', icon: 'reset', kind: 'ghost', onClick: clearCurrentStep }),
          U.button({ text: '返回首页', icon: 'left', kind: 'ghost', onClick: () => { mode = 'intro'; render(); }, attrs: { 'data-role': 'simple-personal-back-intro' } })
        );
      }
    }

    function clearCurrentStep() {
      for (const k of STEP_KEYS[QUIZ_STEPS[stepIndex]]) draft[k] = null;
      render();
    }

    function renderIntro() {
      const introCard = el('section', { class: 'card sp-intro', 'data-role': 'simple-personal-intro' }, [
        el('div', { class: 'sp-intro-icon' }, [icon('globe')]),
        el('h3', { text: '测测你的年度生态足迹' }),
        el('p', { class: 'sp-intro-lead', text: '通过 3 步直观选择题（饮食习惯、日常与远程出行、家庭水电能源），快速生成个人估算生态足迹报告、活动构成与改进意见。' }),
        el('div', { class: 'sp-intro-meta' }, [
          el('span', { text: '1. 饮食习惯（5 项生活量选项）' }),
          el('span', { text: '2. 出行方式（日常 + 远程）' }),
          el('span', { text: '3. 家庭能源（用电 + 用水档位）' })
        ]),
        el('div', { class: 'sp-intro-actions' }, [
          el('button', { type: 'button', class: 'btn btn-primary sp-start-btn', 'data-role': 'simple-personal-start', onclick: startFreshQuiz }, [icon('sparkle'), el('span', { text: '进入问卷' })]),
          hasSavedReport ? U.button({ text: '查看上次报告', icon: 'check', kind: 'ghost', onClick: showReport, attrs: { 'data-role': 'simple-personal-view-last' } }) : null
        ])
      ]);
      body.appendChild(introCard);
    }

    function settingCard(step, title, kids) {
      const tid = U.nextId('sp-title');
      return el('section', { class: 'card sp-card sp-quiz-card', 'data-step': step, 'aria-labelledby': tid }, [
        el('div', { class: 'card-head sp-quiz-head' }, [el('h3', { id: tid, text: title })]),
        el('div', { class: 'sp-card-body' }, kids)
      ]);
    }
    function foodCard() {
      const groups = Simple.PERSONAL_FOOD_KEYS.map((key) => optionGroup(key, FOOD_LABELS[key], FOOD_OPTIONS[key], true));
      return settingCard('food', '第 1 步：饮食习惯', [...groups, el('p', { class: 'sp-food-note', 'data-role': 'simple-personal-food-note', text: FOOD_INDICATOR_NOTE })]);
    }
    function commuteCard() {
      const daily = optionGroup('commute', '日常代步工具', K.OPTIONS.commute.map(([v, t]) => ({ value: v, title: t, icon: COMMUTE_ICONS[v] })), false);
      const longCtrl = optionGroup('longMode', '远距离出行代步方式', Simple.LONG_MODE_OPTIONS.map((o) => ({ value: o.value, title: o.label, icon: o.icon })), false);
      return settingCard('commute', '第 2 步：出行方式', [daily, longCtrl]);
    }
    function energyCard() {
      const power = optionGroup('monthlyKWh', '家庭用电档位', LEVELS.map((l) => ({
        value: l.monthlyKWh,
        title: POWER_SCENE_TEXT[l.id] || l.desc,
        desc: `${l.label} · 约 ${Math.round(l.monthlyKWh)} 度/月`,
        icon: 'bolt'
      })), true);
      const water = optionGroup('monthlyWaterM3', '家庭用水档位', WATER_LEVELS.map((l) => ({
        value: l.monthlyWaterM3,
        title: l.desc,
        desc: `${l.label} · 约 ${l.monthlyWaterM3} 吨/月`,
        icon: 'globe'
      })), true);
      return settingCard('energy', '第 3 步：家庭能源', [power, water]);
    }

    function handleNextOrSubmit() {
      const stepKey = QUIZ_STEPS[stepIndex];
      const miss = missingInStep(stepKey);
      if (miss.length) {
        notify(`请先完成本页选项：${miss.map((k) => KEY_NAMES[k]).join('、')}`, { kind: 'warn' });
        return;
      }
      if (stepIndex < QUIZ_STEPS.length - 1) {
        stepIndex += 1;
        render();
      } else {
        input = restoreFrom(Simple.normalizePersonal(draft), Simple, K);
        showReport();
      }
    }

    function renderQuiz() {
      const stepKey = QUIZ_STEPS[stepIndex];
      const stepper = el('ol', { class: 'sp-stepper', 'aria-label': '问卷进度' }, QUIZ_STEPS.map((key, i) => el('li', { class: 'sp-step' + (i === stepIndex ? ' is-active' : i < stepIndex ? ' is-done' : '') }, [
        el('span', { class: 'sp-step-num', text: i < stepIndex ? '✓' : String(i + 1) }),
        el('span', { class: 'sp-step-label', text: STEP_TITLES[key] })
      ])));
      const card = stepKey === 'food' ? foodCard() : stepKey === 'commute' ? commuteCard() : energyCard();
      const isFirst = stepIndex === 0, isLast = stepIndex === QUIZ_STEPS.length - 1;
      const nav = el('div', { class: 'sp-quiz-nav' }, [
        U.button({ text: isFirst ? '返回' : '上一步', icon: 'left', kind: 'ghost', onClick: () => { if (isFirst) mode = 'intro'; else stepIndex -= 1; render(); }, attrs: { 'data-role': 'simple-personal-prev' } }),
        el('span', { class: 'sp-quiz-counter', text: `第 ${stepIndex + 1} / ${QUIZ_STEPS.length} 步` }),
        isLast
          ? U.button({ text: '提交并查看报告', icon: 'check', kind: 'primary', onClick: handleNextOrSubmit, attrs: { 'data-role': 'simple-personal-submit' } })
          : U.button({ text: '下一步', iconAfter: 'right', kind: 'primary', onClick: handleNextOrSubmit, attrs: { 'data-role': 'simple-personal-next' } })
      ]);
      body.append(stepper, card, nav);
    }

    function applyAdvice(tip) {
      const changes = tip && tip.changes;
      if (mode !== 'report' || !changes || !Object.keys(changes).length) return;
      const previous = { ...input };
      const beforeTotal = result ? result.total_gha : null;
      const next = restoreFrom(Simple.normalizePersonal({ ...input, ...changes }), Simple, K);
      if (Simple.PERSONAL_INPUT_KEYS.every((key) => next[key] === input[key])) return;
      const revision = ++adviceRevision;
      input = next;
      render();
      const saved = beforeTotal !== null && result ? beforeTotal - result.total_gha : 0;
      const message = saved > 0.0005
        ? `已应用「${tip.title}」，估算足迹减少 ${fmt(saved, 3)} gha/年。`
        : `已应用「${tip.title}」，估算足迹已更新。`;
      live.textContent = message;
      const control = body.querySelector(`[data-advice-id="${tip.id}"] button`);
      const pane = body.querySelector('#simple-personal-result');
      if (control) control.focus(); else if (pane) pane.focus();
      adviceToast = notify(message, {
        id: ADVICE_TOAST_ID,
        kind: 'ok',
        action: {
          label: '撤销',
          run: () => {
            if (mode !== 'report' || adviceRevision !== revision) return;
            adviceRevision += 1;
            input = restoreFrom(Simple.normalizePersonal(previous), Simple, K);
            render();
            const restored = body.querySelector(`[data-advice-id="${tip.id}"] button`) || body.querySelector('#simple-personal-result');
            if (restored) restored.focus();
            adviceToast = notify(`已撤销「${tip.title}」。`, { id: ADVICE_TOAST_ID, kind: 'ok' });
          }
        }
      });
    }

    function renderReport() {
      compute();
      if (!computeError) { persistNow(); publishNow(); live.textContent = `估算生态足迹 ${fmt(result.total_gha, 3)} gha/年，${fmt(result.planets, 2)} 个地球当量。`; }
      const pane = el('div', { class: 'sp-report-compact', id: 'simple-personal-result', tabindex: '-1', 'aria-label': '简略版个人结果' });
      if (computeError || !result) { pane.appendChild(U.notice('bad', '无法估算', computeError || '请检查设置。')); body.appendChild(pane); return; }
      const r = result, ref = r.national_reference;

      // 1. 改进建议置顶（紧凑横向卡片；可执行建议整卡点击直接应用）
      const tips = Simple.personalAdvice ? Simple.personalAdvice(r) : [];
      const adviceBody = (tip, actionable) => [
        el('div', { class: 'sp-advice-head' }, [el('strong', { text: tip.title }), el('span', { class: 'sp-advice-badge', text: PRIORITY_LABELS[tip.priority] || '建议' })]),
        el('p', { text: tip.detail }),
        actionable ? el('span', { class: 'sp-advice-cta' }, [el('span', { text: tip.id === 'ref' ? '点击应用全部建议' : '点击直接应用' }), icon('right')]) : null
      ];
      const adviceCard = U.card({ title: '个性化改进建议', icon: 'sparkle', class: 'sp-advice-card sp-advice-top' }, [
        el('ul', { class: 'sp-advice-list sp-advice-grid', 'data-role': 'simple-personal-advice' }, tips.map((tip) => {
          const actionable = !!(tip.changes && Object.keys(tip.changes).length);
          return el('li', { class: 'sp-advice-item is-' + tip.priority + (actionable ? ' is-actionable' : ''), 'data-advice-id': tip.id }, [
            actionable
              ? el('button', { type: 'button', class: 'sp-advice-action', onclick: () => applyAdvice(tip) }, adviceBody(tip, true))
              : el('div', { class: 'sp-advice-action' }, adviceBody(tip, false))
          ]);
        }))
      ]);

      // 2. 下方单屏双栏：左侧总足迹 + 活动构成，右侧紧凑示意图
      const totalValue = el('div', { class: 'ledger-value' }, [el('strong', { 'data-metric': 'total', text: fmt(r.total_gha, 3) }), el('span', { text: 'gha/年' })]);
      const planetsValue = el('div', { class: 'ledger-value' }, [el('strong', { 'data-metric': 'planets', text: fmt(r.planets, 2) }), el('span', { text: '个地球当量' })]);
      const scoreCard = U.card({ title: '我的估算生态足迹', icon: 'globe', class: 'classroom-score sp-score sp-score-compact' }, [
        el('div', { class: 'ledger-grid' }, [
          el('article', { class: 'ledger ledger-direct' }, [el('span', { class: 'ledger-kicker' }, [icon('target'), '总估算足迹']), totalValue, planetsValue, U.planetsGraphic(r.planets, { size: 24 }), el('span', { class: 'ledger-foot', text: overshootText(r.overshoot_day_of_year) })]),
          el('article', { class: 'ledger ledger-model' }, [el('span', { class: 'ledger-kicker' }, [icon('globe'), '全国人均参照']), el('div', { class: 'ledger-value' }, [el('strong', { 'data-metric': 'reference-total', text: fmt(ref.per_capita, 3) }), el('span', { text: 'gha/年' })]), el('span', { class: 'ledger-foot', text: `${ref.year} 年国家消费账户（仅作对照）` })])
        ])
      ]);
      const compCard = U.card({ title: '活动构成', sub: `合计 ${fmt(r.total_gha, 3)} gha`, icon: 'layers', class: 'composition sp-composition' }, [
        U.bars(r.modules.map((m) => ({ label: m.label, value: m.gha, share: m.share, cls: MODULE_CLASS[m.id] || 'c-scaled', valueText: fmt(m.gha, 3) + ' gha' })))
      ]);
      const leftCol = el('div', { class: 'sp-report-left' }, [scoreCard, compCard]);
      const rightCol = el('div', { class: 'sp-report-right' }, [
        EF.footprintDiagram ? EF.footprintDiagram.make({ result: r, variant: 'compact' }) : null
      ]);
      pane.append(adviceCard, el('div', { class: 'sp-report-main' }, [leftCol, rightCol]));
      body.appendChild(pane);
    }

    /** 重新填写不保留原答案，全部清空 */
    function startFreshQuiz() {
      adviceRevision += 1;
      if (adviceToast && typeof adviceToast.close === 'function') adviceToast.close();
      adviceToast = null;
      draft = emptyDraft(Simple);
      mode = 'quiz';
      stepIndex = 0;
      render();
    }
    function showReport() {
      mode = 'report';
      render();
    }
    function render() {
      updateHeaderActions();
      U.clear(body);
      if (mode === 'intro') renderIntro();
      else if (mode === 'quiz') renderQuiz();
      else renderReport();
    }
    function refresh() { render(); publishNow(); }

    compute(); render(); publishNow();
    if (first.error) notify(first.error, { kind: 'warn' });
    return { publish: publishNow, refresh, getState: () => ({ input: { ...input }, draft: { ...draft }, mode, stepIndex }), getResult: () => result };
  }

  return { FOOD_LABELS, FOOD_INDICATORS, FOOD_INDICATOR_NOTE, FOOD_OPTIONS, COMMUTE_ICONS, SAVE_KEY, restore, foodText, overshootText, mount };
}));
