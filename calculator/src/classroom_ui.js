/* 生态足迹计算器 · 高中课堂版界面（classroom_ui.js）：详细版选项式三步问卷，保留全部 9 类食物、参照人群、单程距离、有限行动、六类与公式来源 */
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
  const FOOD_CHOICE_PRESETS = {
    grain: [[0, '几乎不吃', '0 碗/天'], [0.5, '每天约 1 碗', '0.5 倍'], [1, '每天约 2 碗', '1.0 倍（参照均值）'], [1.5, '每天约 3 碗', '1.5 倍'], [2, '每天 4 碗及以上', '2.0 倍']],
    vegetables: [[0, '几乎不吃', '0 份/天'], [0.5, '每天约半份', '0.5 倍'], [1, '每天约 1 份', '1.0 倍（参照均值）'], [1.5, '每天约 1.5—2 份', '1.5 倍'], [2, '每天 2 份以上', '2.0 倍']],
    fruit: [[0, '几乎不吃', '0 个/天'], [0.5, '每天约半个', '0.5 倍'], [1, '每天约 1 个', '1.0 倍（参照均值）'], [1.5, '每天约 2 个', '1.5 倍'], [2, '每天 3 个及以上', '2.0 倍']],
    meat: [[0, '基本不吃', '0 份/天'], [0.5, '少量（约半份）', '0.5 倍'], [1, '每天约 1 份', '1.0 倍（参照均值）'], [1.5, '每天约 1.5 份', '1.5 倍'], [2, '每天 2 份及以上', '2.0 倍']],
    poultry: [[0, '基本不吃', '0 次/周'], [0.5, '每周 1—2 次', '0.5 倍'], [1, '每周 3—4 次', '1.0 倍（参照均值）'], [1.5, '每周 5—6 次', '1.5 倍'], [2, '几乎每天吃', '2.0 倍']],
    eggs: [[0, '几乎不吃', '0 个/天'], [0.5, '2 天约 1 个', '0.5 倍'], [1, '每天约 1 个', '1.0 倍（参照均值）'], [1.5, '每天约 1.5—2 个', '1.5 倍'], [2, '每天 2 个以上', '2.0 倍']],
    milk: [[0, '几乎不喝', '0 杯/天'], [0.5, '偶尔半杯', '0.5 倍'], [1, '每天约 1 杯', '1.0 倍（参照均值）'], [1.5, '每天约 1.5—2 杯', '1.5 倍'], [2, '每天 2 杯以上', '2.0 倍']],
    fish: [[0, '基本不吃', '0 次/周'], [0.5, '每周约 1 次', '0.5 倍'], [1, '每周 2—3 次', '1.0 倍（参照均值）'], [1.5, '每周 4—5 次', '1.5 倍'], [2, '几乎每天吃', '2.0 倍']],
    oilSugar: [[0, '极清淡少油糖', '0.3 倍'], [0.5, '偏清淡', '0.5 倍'], [1, '正常食堂口味', '1.0 倍（参照均值）'], [1.5, '偏重油或常喝甜饮', '1.5 倍'], [2, '重油重糖', '2.0 倍']]
  };
  const DIST_CHOICES = [
    { value: 1, title: '1 公里以内', desc: '紧邻学校/步行可达' },
    { value: 3, title: '约 3 公里', desc: '城区常见上学距离（默认）' },
    { value: 6, title: '约 6 公里', desc: '跨街道/公交约 20 分钟' },
    { value: 10, title: '约 10 公里', desc: '跨区通勤' },
    { value: 15, title: '约 15 公里', desc: '较远郊区通勤' },
    { value: 25, title: '25 公里及以上', desc: '超远距离通勤' }
  ];
  const FOOD_HINT = '1 倍 = 参照人群 2024 年人均消费量（《中国统计年鉴2025》，不含在外饮食，也不是高中生专属均值）。';
  const BOUNDARY = '统计边界：只算页面设置和固定默认值中能按公式复算的项目；日常消费、公共服务和学校道路等公共用地没有个人数据，不估算，也不按全国平均补。木材纸品和住房占地课堂版不询问，标为待补，不当作 0。';
  const snap = (x, step, max) => Math.min(max, Math.max(0, Math.round(x / step) * step));
  const tagLand = (node, k) => { const lb = node.querySelector('.field-label, .sp-opt-label'); if (lb) lb.appendChild(el('span', { class: 'land-tag', text: K.landHint(k) })); return node; };

  function restore(saved) {
    if (!saved || typeof saved !== 'object' || !saved.input || typeof saved.input !== 'object') return { input: K.normalize(K.DEFAULTS), hasSaved: false };
    const raw = K.migrateInput(saved.input), keep = {};
    for (const k of EDITABLE) if (Object.prototype.hasOwnProperty.call(raw, k)) keep[k] = raw[k];
    if (saved.v !== SAVE_VERSION) delete keep.area;
    try {
      const s = K.normalize({ ...K.DEFAULTS, ...keep });
      for (const f of K.FOOD_ITEMS) s[f.key] = Number(snap(s[f.key], FOOD_STEP, FOOD_MAX).toFixed(1));
      s.distanceKm = snap(s.distanceKm, DIST_STEP, DIST_MAX); s.monthlyKWh = K.electricityLevel(s.monthlyKWh).monthlyKWh;
      return { input: s, hasSaved: true };
    } catch (e) { return { input: K.normalize(K.DEFAULTS), hasSaved: false, error: `本地保存的课堂输入无效（${e.message}），已恢复默认值。` }; }
  }

  function mount(container, hooks = {}) {
    const first = restore(hooks.saved);
    let S = { input: first.input }, view = null, computeError = null, anchor = null;
    let mode = 'intro'; // 'intro' | 'quiz' | 'report'
    let stepIndex = 0;
    let hasSavedReport = first.hasSaved;
    const compute = () => { try { view = K.scenarios(S.input); computeError = null; } catch (e) { computeError = e.message; } };
    const persistNow = () => { if (view && hooks.store) { hooks.store.save('classroom', { v: SAVE_VERSION, input: view.current.input }); hasSavedReport = true; } };
    const publishNow = () => { if (hooks.onResult) hooks.onResult(view ? view.current : null, view ? view.current.input : null); };
    const notify = (msg, o) => (hooks.notify ? hooks.notify(msg, o) : U.toast(msg, o));
    const live = el('p', { class: 'sr-only', 'aria-live': 'polite', 'data-role': 'classroom-live' });

    const bar = el('div', { class: 'cr-bar' }, [
      el('div', { class: 'cr-bar-title' }, [el('span', { class: 'card-icon' }, [icon('school')]), el('div', null, [el('h2', { text: '个人（详细版）' }), el('p', { text: '高中课堂详细问卷 · 保留 9 类食品、参照人群、单程距离、教材六类、有限行动与完整公式' })])]),
      el('div', { class: 'page-actions', 'data-role': 'cr-header-actions' })
    ]);
    const body = el('div', { class: 'sp-quiz-shell cr-quiz-shell', id: 'classroom-body' });
    U.clear(container); container.append(bar, body, live);

    function begin() { if (view) anchor = { direct: view.current.direct_gha, planets: view.current.planets }; }
    function setValue(k, v) {
      if (S.input[k] === v) return false;
      try { S.input = K.normalize({ ...S.input, [k]: v }); return true; } catch (e) { notify(e.message, { kind: 'warn' }); return false; }
    }

    function optionGroup(key, label, options, isNumeric = false) {
      const current = S.input[key];
      const buttons = options.map((opt) => {
        const selected = isNumeric ? Math.abs(Number(current) - Number(opt.value)) < 1e-6 : current === opt.value;
        return el('button', {
          type: 'button',
          class: 'sp-opt-btn' + (selected ? ' is-selected' : ''),
          'aria-pressed': selected ? 'true' : 'false',
          onclick: () => {
            if (setValue(key, isNumeric ? Number(opt.value) : opt.value)) render();
          }
        }, [
          opt.icon ? icon(opt.icon) : null,
          el('span', { class: 'sp-opt-main' }, [
            el('strong', { text: opt.title }),
            opt.desc ? el('small', { text: opt.desc }) : null
          ])
        ]);
      });
      return tagLand(el('div', { class: 'sp-opt-group', 'data-field': key }, [
        el('div', { class: 'sp-opt-label' }, [el('strong', { text: label })]),
        el('div', { class: 'sp-opt-grid' }, buttons)
      ]), key);
    }

    function updateHeaderActions() {
      const actions = bar.querySelector('[data-role="cr-header-actions"]');
      U.clear(actions);
      if (mode === 'report') {
        actions.append(
          U.button({ text: '修改问卷答案', icon: 'edit', kind: 'primary', onClick: () => { mode = 'quiz'; stepIndex = 0; render(); } }),
          U.button({ text: '恢复默认', icon: 'reset', kind: 'ghost', onClick: resetAll, attrs: { 'data-role': 'classroom-reset' } })
        );
      } else if (mode === 'quiz') {
        actions.append(
          U.button({ text: '返回首页', icon: 'left', kind: 'ghost', onClick: () => { mode = 'intro'; render(); } }),
          U.button({ text: '恢复默认', icon: 'reset', kind: 'ghost', onClick: resetAll, attrs: { 'data-role': 'classroom-reset' } })
        );
      }
    }

    function renderIntro() {
      body.appendChild(el('section', { class: 'card sp-intro', 'data-role': 'classroom-intro' }, [
        el('div', { class: 'sp-intro-icon' }, [icon('school')]),
        el('h3', { text: '高中课堂详细版生态足迹问卷' }),
        el('p', { class: 'sp-intro-lead', text: '完整保留 9 类食物、城镇/全国/农村参照人群、通勤方式与单程距离、家庭用电档位，提交后输出可核算足迹、教材六类、有限行动方案、示意图与可复算公式。' }),
        el('div', { class: 'sp-intro-meta' }, [
          el('span', { text: '1. 参照人群与 9 类饮食' }),
          el('span', { text: '2. 上学出行方式与距离' }),
          el('span', { text: '3. 家庭用电档位与口径' })
        ]),
        el('div', { class: 'sp-intro-actions' }, [
          el('button', { type: 'button', class: 'btn btn-primary sp-start-btn', 'data-role': 'classroom-start', onclick: () => { mode = 'quiz'; stepIndex = 0; render(); } }, [icon('sparkle'), el('span', { text: '进入详细问卷' })]),
          hasSavedReport ? U.button({ text: '直接查看报告', icon: 'check', kind: 'ghost', onClick: () => { mode = 'report'; render(); } }) : null
        ])
      ]));
    }

    function foodFields() {
      const area = U.segmented({ field: '参照人群', hint: '决定每种食品“1 倍”对应哪类人群的人均消费量；默认城镇居民。', value: S.input.area, options: K.OPTIONS.area.map(([v, t]) => [v, t.replace('参考', '')]), onChange: (v) => { if (setValue('area', v)) render(); } });
      area.node.setAttribute('data-field', 'area');
      const groups = K.FOOD_ITEMS.map((f) => {
        const opts = (FOOD_CHOICE_PRESETS[f.key] || [[0, '不吃', '0 倍'], [1, '正常', '1 倍'], [2, '较多', '2 倍']]).map(([val, title, sub]) => ({
          value: val,
          title,
          desc: `${sub} · 约 ${Math.round(K.foodAmount(f.key, val, S.input.area) * 1000 / 365)} 克/天`
        }));
        return optionGroup(f.key, f.label, opts, true);
      });
      return [area.node, ...groups, el('p', { class: 'field-hint', text: FOOD_HINT })];
    }

    function commuteFields() {
      const modeCtrl = optionGroup('commute', '上学最常用的出行方式', K.OPTIONS.commute.map(([v, t]) => ({ value: v, title: t, desc: COMMUTE_META[v][1], icon: COMMUTE_META[v][0] })), false);
      const distCtrl = optionGroup('distanceKm', '单程距离（步行/骑行按 0 排放计）', DIST_CHOICES, true);
      return [modeCtrl, distCtrl];
    }

    const POWER_SCENE_TEXT = {
      low: '很少开空调或电暖器，大功率电器用得少',
      light: '偶尔开空调或电暖器，日常家电使用适中',
      medium: '夏冬两季常开空调，正常使用热水器与家电',
      high: '空调、电暖器或电热水器经常长时间开启',
      very_high: '多台空调或电暖器长时间开，大功率电器多'
    };
    function energyFields() {
      const powerCtrl = optionGroup('monthlyKWh', '家庭用电档位（3 人户参考）', LEVELS.map((l) => ({
        value: l.monthlyKWh,
        title: POWER_SCENE_TEXT[l.id] || l.desc,
        desc: `${l.label} · 约 ${Math.round(l.monthlyKWh)} 度/月（×${l.factor} 倍）`,
        icon: 'bolt'
      })), true);
      const fixedCard = el('div', { class: 'cr-fixed-inline' }, [
        el('strong', { text: '按默认值计入（不用调整）' }),
        el('ul', { class: 'cr-fixed-list' }, K.FIXED_NOTES.map((n) => el('li', null, [el('b', { text: n.title + '：' }), n.text]))),
        el('p', { class: 'field-hint', text: BOUNDARY })
      ]);
      return [powerCtrl, fixedCard];
    }

    function renderQuiz() {
      const step = K.STEPS[stepIndex];
      const stepper = el('ol', { class: 'sp-stepper', 'aria-label': '详细问卷进度' }, K.STEPS.map((st, i) => el('li', { class: 'sp-step' + (i === stepIndex ? ' is-active' : i < stepIndex ? ' is-done' : '') }, [
        el('span', { class: 'sp-step-num', text: i < stepIndex ? '✓' : String(i + 1) }),
        el('span', { class: 'sp-step-label', text: st.title })
      ])));
      const build = { food: foodFields, commute: commuteFields, energy: energyFields };
      const card = el('section', { class: 'card sp-card sp-quiz-card cr-step', id: 'cr-step-' + step.id, 'data-step': step.id }, [
        el('div', { class: 'card-head' }, [el('span', { class: 'card-icon' }, [icon(STEP_ICONS[step.id])]), el('div', null, [el('span', { class: 'step-kicker', text: `第 ${stepIndex + 1} 步` }), el('h3', { text: step.title }), el('p', { class: 'card-sub', text: step.lead })])]),
        el('div', { class: 'cr-step-body' }, build[step.id]())
      ]);
      const isFirst = stepIndex === 0, isLast = stepIndex === K.STEPS.length - 1;
      const nav = el('div', { class: 'sp-quiz-nav' }, [
        U.button({ text: isFirst ? '返回' : '上一步', icon: 'left', kind: 'ghost', onClick: () => { if (isFirst) mode = 'intro'; else stepIndex -= 1; render(); } }),
        el('span', { class: 'sp-quiz-counter', text: `第 ${stepIndex + 1} / ${K.STEPS.length} 步` }),
        isLast
          ? U.button({ text: '提交并生成详细报告', icon: 'check', kind: 'primary', onClick: () => { begin(); mode = 'report'; render(); } })
          : U.button({ text: '下一步', iconAfter: 'right', kind: 'primary', onClick: () => { stepIndex += 1; render(); } })
      ]);
      body.append(stepper, card, nav);
    }

    function editField(key) {
      const idx = K.STEPS.findIndex((st) => st.fields.includes(key));
      stepIndex = idx >= 0 ? idx : 0;
      mode = 'quiz';
      render();
    }
    function replaceInput(next) { S.input = next; compute(); persistNow(); publishNow(); render(); }
    function resetAll() { const bef = view ? view.current.input : K.normalize(K.DEFAULTS); begin(); replaceInput(K.normalize(K.DEFAULTS)); notify('已恢复默认设置（城镇居民参照）。', { action: { label: '撤销', run: () => { begin(); replaceInput(bef); } } }); }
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
          EDITABLE.has(a.field) ? U.button({ text: '去调整', icon: 'edit', kind: 'link', size: 'sm', class: 'six-edit', ariaLabel: `回到问卷调整${a.label}（${l.name}）`, attrs: { 'data-edit-field': a.field }, onClick: () => editField(a.field) })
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
      return U.card({ title: '按教材六类看', sub: '每一类都能回到对应问卷步骤和简单公式。数值按 gha 计算，条形长度按数值比例绘制。', icon: 'map', class: 'six-classes' }, [head, el('ul', { class: 'six-list' }, rows), keyed(U.disclosure('六类逐项怎么算（可复算）', 'book', [el('ol', { class: 'formula-steps' }, detail)]), 'six-detail')]);
    }

    function formulaSteps(r) {
      const s = r.input, lv = K.electricityLevel(s.monthlyKWh);
      return [
        s.commute === 'walk' ? '步行 / 骑行：本模型直接排放按 0 计；不含车辆制造和额外食物能耗。' : `年往返距离 = ${s.distanceKm} × 2 × ${s.schoolDays} 天 = ${r.activity.annualRoundTripKm} 公里${r.activity.allocatedCarKm !== null ? `；小汽车按 ${s.occupants} 人同乘分摊 = ${fmt(r.activity.allocatedCarKm, 1)} 公里。` : '。'}`,
        `家庭用电「${lv.label}」档 = 全国居民人均 997 kWh/年 × ${lv.factor} × ${s.householdSize} 人 ÷ 12 ≈ ${fmt(s.monthlyKWh, 1)} kWh/月；人均年用电 = ${fmt(s.monthlyKWh, 2)} × 12 × ${s.homeNights} ÷ 7 ÷ ${s.householdSize} = ${fmt(r.activity.personalKWh, 1)} kWh。天然气、液化石油气和煤炭按全国居民人均默认用量计入。`,
        `用电和燃料足迹 = 能源排放量 × 碳换算系数 K；电力排放因子为 ${EF.params.ELECTRICITY.national.value} kgCO₂/kWh。`,
        '食物足迹 = 参照人群人均消费量 × 选项倍数 ÷ 世界平均单产 × 均衡因子；水产品计入渔业用地。',
        ...(r.activity.longPkm > 0 ? [`假期长途年人公里 = ${s.longTrips} 次 × ${s.longRoundTripKm} 公里 = ${r.activity.longPkm} 人公里。`] : []),
        `可核算足迹（按活动）= ${r.modules.map((m) => `${m.name} ${m.gha === null ? '待补' : fmt(m.gha, 3)}`).join(' + ')} = ${fmt(r.direct_gha, 3)} gha${r.six && !r.six.complete ? '（已知小计，待补项不当作 0）' : ''}。`,
        ...(r.six ? [`按教材六类 = ${r.six.lands.map((l) => `${l.name} ${l.gha === null ? '待补' : fmt(l.gha, 3)}`).join(' + ')}，合计仍是同一个 ${fmt(r.direct_gha, 3)} gha；这是同一批贡献换一种分法，不能与上一行相加。`] : []),
        `地球当量 = 可核算足迹 ÷ 世界人均生物承载力（${r.world_biocapacity_per_capita} gha）= ${fmt(r.planets, 2)}。`,
        `全国人均消费足迹 ${fmt(r.national_reference.gha, 3)} gha（${fmt(r.national_reference.planets, 2)} 个地球当量）是全体居民平均的账户结果，只作背景参照。`,
        '没有按全国平均补齐：日常消费、公共服务、学校道路等公共用地、木材纸品和住房占地没有个人可核实的数据，这里不估算；待补项不当作 0。'
      ];
    }

    function renderReport() {
      compute();
      if (!computeError) { persistNow(); publishNow(); live.textContent = `可核算足迹 ${fmt(view.current.direct_gha, 3)} gha/年，${fmt(view.current.planets, 2)} 个地球当量。`; }
      const target = el('div', { class: 'sp-report-grid cr-result', id: 'classroom-result', tabindex: '-1', 'aria-label': '课堂详细结果' });
      if (computeError || !view) { target.appendChild(U.notice('bad', '无法计算', computeError || '请检查设置。')); body.appendChild(target); return; }
      const r = view.current, prev = anchor, ref = r.national_reference;
      const dVal = el('div', { class: 'ledger-value' }, [el('strong', { 'data-metric': 'direct', text: fmt(r.direct_gha, 3) }), el('span', { text: 'gha/年' }), prev ? deltaChip(r.direct_gha, prev.direct, 3) : null]);
      const pVal = el('div', { class: 'ledger-value' }, [el('strong', { 'data-metric': 'planets', text: fmt(r.planets, 2) }), el('span', { text: '个地球当量' }), prev ? deltaChip(r.planets, prev.planets, 2) : null]);
      target.append(
        U.card({ title: '我的可核算足迹', icon: 'globe', class: 'classroom-score' }, [el('div', { class: 'ledger-grid' }, [
          el('article', { class: 'ledger ledger-direct' }, [el('span', { class: 'ledger-kicker' }, [icon('target'), '我能自己算的账']), dVal, pVal, U.planetsGraphic(r.planets, { size: 30 }), el('p', { text: r.six && !r.six.complete ? `这是已知小计：只算问卷设置和固定默认值中能按公式复算的项目；${pendingLands(r)}待补，不按全国平均补。` : '只算问卷设置和固定默认值中能按公式复算的项目，不是完整生态足迹；公式在下面，可以自己复算。' }), el('span', { class: 'ledger-foot', text: '最大直接项：' + r.largest.name })]),
          el('article', { class: 'ledger ledger-model' }, [el('span', { class: 'ledger-kicker' }, [icon('globe'), '全国人均消费足迹（只作参照）']), el('div', { class: 'ledger-value' }, [el('strong', { 'data-metric': 'reference-total', text: fmt(ref.gha, 3) }), el('span', { text: 'gha/年' })]), el('p', { text: `约 ${fmt(ref.planets, 2)} 个地球当量。全体居民平均，不是你的结果，也不与你的足迹相加或补差。` }), el('span', { class: 'ledger-foot', text: `${ref.dataYear} 年数据 · 2026 版国家生态足迹账户` })])
        ]), el('p', { class: 'scope-note', text: 'gha（全球公顷）按全球平均生物生产力折算，不是实际占地面积。' })]),
        U.card({ title: '按活动看：足迹由哪些部分构成？', sub: `和下面“按教材六类看”是同一批贡献的两种分法，合计都是 ${fmt(r.direct_gha, 3)} gha，不能相加。`, icon: 'layers', class: 'composition' }, [U.bars(r.modules.map((m) => ({ label: m.name, value: m.gha, share: m.share, cls: 'c-' + m.id + (m.gha === null ? ' is-pending' : ''), valueText: m.gha === null ? '待补' : fmt(m.gha, 3) + ' gha' + (m.status === 'missing' ? '（另有待补）' : '') })))]),
        sixCard(r)
      );
      const cards = view.actions.map((a) => el('article', { class: 'action-card', 'data-card': a.id }, [el('h4', { text: a.label }), el('p', { text: a.detail }), metrics(a), applyBtn(a, '试一试')]));
      if (view.actions.length > 1) { const c = view.combined; cards.push(el('article', { class: 'action-card is-combined', 'data-card': 'combined' }, [el('h4', { text: c.label }), el('p', { text: c.detail }), metrics(c), applyBtn(c, '应用组合')])); }
      target.appendChild(U.card({ title: '试一试：有限行动', sub: '每张卡都有具体终点，应用后可实时对比并支持撤销。', icon: 'target', class: 'scenario-panel' }, [cards.length ? el('div', { class: 'action-grid' }, cards) : U.emptyState('当前设置没有可用的有限行动卡。可以修改问卷答案或恢复默认。', 'check')]));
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
      body.appendChild(target);
    }

    function render() {
      updateHeaderActions();
      U.clear(body);
      if (mode === 'intro') renderIntro();
      else if (mode === 'quiz') renderQuiz();
      else renderReport();
    }

    compute(); render(); publishNow();
    if (first.error) notify(first.error, { kind: 'warn' });
    return { publish: publishNow, getState: () => ({ input: { ...S.input }, mode, stepIndex }), getResult: () => (view ? view.current : null) };
  }
  EF.classroomUI = { mount };
}(typeof window !== 'undefined' ? window : this));
