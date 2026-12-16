/* 生态足迹计算器 · 生态足迹示意图图解卡（footprint_diagram.js）：六类组成示意、逐类讲解与当前结果动画；只格式化 ClassroomResult，不参与计算 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(null);
  else { root.EF = root.EF || {}; root.EF.footprintDiagram = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  const SCOPE_NOTE = '完整生态足迹的六类组成示意，不是你的可核算足迹；图中区域大小只作示意，不代表比例。';
  const IMAGE = Object.freeze({ src: 'assets/ecological-footprint-diagram.png', width: 1536, height: 1024, alt: '生态足迹示意图：六类组成，面积不按比例。图中依次标注建设用地、碳足迹、林地、草地、耕地和渔业用地及其释义，文字版见下方“六类图解”。' });
  const FILM_NOTE = '播放时结果直接叠在冻结的六类地类示意图上：右下角是你的可核算足迹，食物、家庭能源和出行分别标在农田、住宅楼和道路旁，只为便于对应，不表示归入某一地类；结果不是完整生态足迹，也不能与六类地类概念示意相加。';
  const FILM_VIEW = Object.freeze({ width: 960, height: 640 });
  const FILM_BAR_W = 90;
  const FILM_HUD = Object.freeze([720, 480, 232, 152]);
  const FILM_HUD_START = 120, FILM_CALLOUT_START = 500, FILM_CALLOUT_GAP = 300, FILM_CARD_LAG = 250;
  // 动画结果层在 960×640 画面中的锚点：card [x, y, 宽, 高] 放在原图留白处且避开六个标签框，pin 指向画中对应物体，lead 是引线连到卡片的端点
  const FILM_CALLOUTS = Object.freeze({
    food: Object.freeze({ card: [555, 14, 114, 116], pin: [585, 292], lead: [612, 130], anchor: '农田' }),
    housing: Object.freeze({ card: [6, 208, 114, 116], pin: [274, 356], lead: [120, 266], anchor: '住宅楼' }),
    transport: Object.freeze({ card: [6, 576, 188, 58], pin: [214, 366], lead: [40, 576], anchor: '道路', wide: true })
  });
  // box：该类标签框在原图中的位置 [左, 上, 宽, 高]，单位是图宽或图高的百分比
  const ITEMS = Object.freeze([
    { id: 'built', name: '建设用地', desc: '表示交通设施、住房、工业建筑物、水电库区等人类基础设施所占用的土地面积。', box: [2.9, 10.5, 23.6, 21.4] },
    { id: 'carbon', name: '碳足迹', desc: '表示扣除海洋对碳的吸收量之后，吸收化石燃料排放的二氧化碳等所需的森林面积。', box: [30, 4.1, 26.9, 18.3] },
    { id: 'forest', name: '林地', desc: '表示生产木材、纸浆、薪柴等林木产品所需的林地面积。', box: [70.3, 1.8, 25.6, 17.6] },
    { id: 'grazing', name: '草地', desc: '表示生产肉、奶、毛、皮等畜牧产品所需的草地面积。', box: [71.5, 60, 25, 13.6] },
    { id: 'crop', name: '耕地', desc: '表示用来种植人类消费的作物、油料、橡胶以及生产牲畜饲料等农产品所需的农田面积。', box: [49.6, 75.4, 24.4, 19.8] },
    { id: 'fishing', name: '渔业用地', desc: '表示支持水产品生产所需的水域面积。', box: [20.8, 85.4, 24.6, 13.2] }
  ].map((it) => Object.freeze({ ...it, box: Object.freeze(it.box) })));
  const STEP_MS = 4500;
  const SPOT_PAD = [1, 1.6];
  const GLYPHS = { play: '<path d="M8 5.5v13l10.5-6.5z"/>', pause: '<path d="M9 5.5v13M15 5.5v13"/>' };
  const MOTION_NOTE = '系统已开启“减少动态效果”：图解不自动播放，可点上一类、下一类或任一类逐项查看。';
  const RESULT_SCOPE = '只含你填写的食物、家庭能源和出行，不是完整生态足迹；不能与六类地类的概念示意相加。';
  const RESULT_LIVE = '随你的输入重新计算';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const active = new Set();

  const isNum = (x) => typeof x === 'number' && isFinite(x);
  const PLAIN_FORMAT = { fmt: (x, n) => (isNum(x) ? x.toFixed(n) : '—'), pct: (x, n) => (isNum(x) ? (x * 100).toFixed(n) + '%' : '—') };
  const clampPct = (x) => Math.max(0, Math.min(100, x));
  function spotStyle(box) {
    const [l, t, w, h] = box, [px, py] = SPOT_PAD, left = clampPct(l - px), top = clampPct(t - py);
    return `left:${left}%;top:${top}%;width:${clampPct(l + w + px) - left}%;height:${clampPct(t + h + py) - top}%`;
  }

  /** result：classroom.js 的 ClassroomResult；浏览器中沿用 EF.ui 的 fmt/pct，Node 中用同样规则的纯函数。没有结果时返回 null */
  function summarize(result) {
    if (!result || !Array.isArray(result.modules)) return null;
    const { fmt, pct } = (root && root.EF && root.EF.ui) || PLAIN_FORMAT;
    const direct = fmt(result.direct_gha, 3), planets = fmt(result.planets, 2);
    return {
      direct, planets, largest: result.largest ? result.largest.name : '—',
      headline: `可核算足迹 ${direct} gha/年 · ${planets} 个地球当量`,
      directValue: isNum(result.direct_gha) ? result.direct_gha : null,
      planetsValue: isNum(result.planets) ? result.planets : null,
      modules: result.modules.map((m) => ({
        id: m.id, name: m.name, gha: fmt(m.gha, 3), share: pct(m.share, 1), ratio: isNum(m.share) ? Math.max(0, Math.min(1, m.share)) : 0,
        ghaValue: isNum(m.gha) ? m.gha : null, shareValue: isNum(m.share) ? m.share : null
      }))
    };
  }

  /** opts.stepMs：自动播放时每类停留的毫秒数，默认 STEP_MS；opts.result：当前 ClassroomResult，提供时把结果画进示意图与动画 */
  function make(opts = {}) {
    const doc = root && root.document, U = root && root.EF && root.EF.ui;
    if (!doc || !U) throw new Error('footprintDiagram.make() 需要浏览器 DOM 和 EF.ui');
    const { el, icon } = U, last = ITEMS.length - 1, stepMs = opts.stepMs > 0 ? opts.stepMs : STEP_MS;
    const glyph = (name) => { const s = el('span', { class: 'icon', 'aria-hidden': 'true' }); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[name]}</svg>`; return s; };
    const S = (tag, attrs, kids) => {
      const n = doc.createElementNS(SVG_NS, tag);
      if (attrs) for (const k in attrs) {
        const v = attrs[k]; if (v == null || v === false) continue;
        if (k === 'text') n.textContent = v;
        else n.setAttribute(k, v === true ? '' : String(v));
      }
      const append = (c) => {
        if (c == null || c === false) return;
        if (Array.isArray(c)) c.forEach(append);
        else n.appendChild(typeof c === 'string' || typeof c === 'number' ? doc.createTextNode(String(c)) : c);
      };
      append(kids);
      return n;
    };
    let index = 0, timer = null, filmAnim = null;
    const player = { stop: () => stop() };
    const summary = summarize(opts.result);
    const counters = [];

    const resultDescription = () => {
      const modules = summary.modules.map((m) => `${m.name} ${m.gha} gha，占 ${m.share}`).join('；');
      return `${IMAGE.alt} 当前可核算足迹 ${summary.direct} gha/年，${summary.planets} 个地球当量，最大直接项 ${summary.largest}。${modules}。${RESULT_SCOPE}`;
    };
    const filmDescription = () => {
      const modules = summary.modules.map((m) => `${m.name} ${m.gha} gha，占 ${m.share}`).join('；');
      const anchors = summary.modules.filter((m) => FILM_CALLOUTS[m.id]).map((m) => `${m.name}标在${FILM_CALLOUTS[m.id].anchor}旁`).join('，');
      return `${IMAGE.alt} 播放时结果直接叠在图上：右下角显示当前可核算足迹 ${summary.direct} gha/年、${summary.planets} 个地球当量、最大直接项 ${summary.largest}；${anchors}，三项构成为：${modules}。${RESULT_SCOPE}`;
    };

    function makeResultSvg() {
      const titleId = U.nextId('fd-result-title'), descId = U.nextId('fd-result-desc');
      if (!summary) return S('svg', {
        class: 'fd-svg fd-result-svg', 'data-role': 'fd-result-svg', viewBox: '0 0 1024 682.67', role: 'img',
        'aria-labelledby': `${titleId} ${descId}`, preserveAspectRatio: 'xMidYMid meet'
      }, [
        S('title', { id: titleId, text: '生态足迹示意图：六类组成，面积不按比例' }),
        S('desc', { id: descId, text: `${IMAGE.alt} ${SCOPE_NOTE}` }),
        S('rect', { x: 0, y: 0, width: 1024, height: 682.67, fill: '#f7f5ed' }),
        S('image', { href: IMAGE.src, x: 0, y: 0, width: 1024, height: 682.67, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' })
      ]);

      const rail = S('g', { 'data-role': 'fd-result-data' }, [
        S('rect', { x: 0, y: 682.67, width: 1024, height: 317.33, fill: '#f7f5ed' }),
        S('rect', { x: 0, y: 682.67, width: 1024, height: 38, fill: '#145c3c' }),
        S('text', { x: 512, y: 708, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: '#f4fff8', 'letter-spacing': .5, text: '你的当前结果 · 独立于六类地类示意' }),
        S('text', { x: 40, y: 752, 'font-size': 22, 'font-weight': 700, fill: '#52665b', 'letter-spacing': 1, text: '你的可核算足迹' }),
        S('text', { x: 484, y: 752, 'text-anchor': 'end', 'font-size': 18, fill: '#6b7b71', text: RESULT_LIVE }),
        S('text', { x: 40, y: 812, class: 'fd-num' }, [
          S('tspan', { 'data-role': 'fd-result-total', 'font-size': 72, 'font-weight': 800, fill: '#145c3c', text: summary.direct }),
          S('tspan', { dx: 10, 'font-size': 24, 'font-weight': 600, fill: '#42574c', text: 'gha/年' })
        ]),
        S('text', { x: 40, y: 852, class: 'fd-num', fill: '#233b30' }, [
          S('tspan', { 'data-role': 'fd-result-planets', 'font-size': 32, 'font-weight': 800, text: summary.planets }),
          S('tspan', { 'font-size': 24, text: ' 个地球当量' })
        ]),
        S('text', { x: 40, y: 892, fill: '#52665b' }, [
          S('tspan', { 'font-size': 20, text: '最大直接项  ' }),
          S('tspan', { 'data-role': 'fd-result-largest', 'font-size': 28, 'font-weight': 800, fill: '#145c3c', text: summary.largest })
        ]),
        S('text', { x: 530, y: 752, 'font-size': 22, 'font-weight': 700, fill: '#52665b', text: '三项构成' }),
        S('text', { x: 984, y: 752, 'text-anchor': 'end', 'font-size': 18, fill: '#6b7b71', text: 'gha/年 · 占比' }),
        ...summary.modules.map((m, i) => {
          const y = 790 + i * 58;
          return S('g', { 'data-role': `fd-result-module-${m.id}`, 'data-module': m.id }, [
            S('text', { x: 530, y, 'font-size': 24, 'font-weight': 700, fill: '#233b30', text: m.name }),
            S('text', { x: 984, y, 'text-anchor': 'end', class: 'fd-num', fill: '#233b30' }, [
              S('tspan', { 'data-role': `fd-result-gha-${m.id}`, 'font-size': 22, text: `${m.gha} gha` }),
              S('tspan', { 'font-size': 18, fill: '#7a8a80', text: '  ·  ' }),
              S('tspan', { 'data-role': `fd-result-share-${m.id}`, 'font-size': 22, 'font-weight': 700, text: m.share })
            ]),
            S('rect', { x: 530, y: y + 12, width: 454, height: 10, rx: 5, fill: '#dfe7dd' }),
            S('rect', {
              class: `fd-bar-${m.id}`, 'data-role': `fd-result-bar-${m.id}`,
              'data-share': `${(m.ratio * 100).toFixed(1)}%`, x: 530, y: y + 12,
              width: (m.ratio * 454).toFixed(2), height: 10, rx: 5
            })
          ]);
        }),
        S('line', { x1: 40, y1: 940, x2: 984, y2: 940, stroke: '#d3ddd2', 'stroke-width': 1.5, 'stroke-dasharray': '4 6' }),
        S('text', { x: 40, y: 968, 'font-size': 22, fill: '#52665b', text: '只含你填写的食物、家庭能源和出行，不是完整生态足迹；' }),
        S('text', { x: 40, y: 994, 'font-size': 22, fill: '#52665b', text: '不能与六类地类的概念示意相加。' })
      ]);

      return S('svg', {
        class: 'fd-svg fd-result-svg', 'data-role': 'fd-result-svg', viewBox: '0 0 1024 1000', role: 'img',
        'aria-labelledby': `${titleId} ${descId}`, preserveAspectRatio: 'xMidYMid meet'
      }, [
        S('title', { id: titleId, text: `生态足迹示意图：你的可核算足迹 ${summary.direct} gha/年，${summary.planets} 个地球当量` }),
        S('desc', { id: descId, text: resultDescription() }),
        S('rect', { x: 0, y: 0, width: 1024, height: 1000, fill: '#f7f5ed' }),
        S('image', { href: IMAGE.src, x: 0, y: 0, width: 1024, height: 682.67, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' }),
        rail
      ]);
    }

    function makeFilmSvg() {
      const titleId = U.nextId('fd-film-title'), descId = U.nextId('fd-film-desc'), shadowId = U.nextId('fd-film-shadow');
      const shadow = `url(#${shadowId})`;
      const counter = (attrs, finalText, value, decimals, suffix, delay) => {
        const node = S('tspan', attrs, finalText);
        if (isNum(value)) counters.push({ node, value, decimals, suffix, delay, finalText });
        return node;
      };
      const callouts = summary.modules.map((m, i) => {
        const spot = FILM_CALLOUTS[m.id];
        if (!spot) return null;
        const [x, y, w, h] = spot.card, [px, py] = spot.pin, [lx, ly] = spot.lead;
        const delay = FILM_CALLOUT_START + i * FILM_CALLOUT_GAP, countDelay = delay + FILM_CARD_LAG;
        const share = (attrs) => counter({ 'data-role': `fd-film-share-${m.id}`, 'data-value': m.share, 'font-weight': 800, ...attrs }, m.share, isNum(m.shareValue) ? m.shareValue * 100 : null, 1, '%', countDelay);
        const gha = (attrs) => counter({ 'data-role': `fd-film-gha-${m.id}`, 'data-value': m.gha, ...attrs }, `${m.gha} gha`, m.ghaValue, 3, ' gha', countDelay);
        const barX = spot.wide ? x + w - 12 - FILM_BAR_W : x + 12, barY = spot.wide ? y + 42 : y + 97, barH = spot.wide ? 8 : 9;
        const body = spot.wide ? [
          S('text', { x: x + w - 12, y: y + 30, 'text-anchor': 'end', class: 'fd-num', fill: '#1f3a2c' }, [share({ 'font-size': 24 })]),
          S('text', { x: x + 12, y: y + 50, class: 'fd-num', fill: '#4b5f54' }, [gha({ 'font-size': 14 })])
        ] : [
          S('text', { x: x + 12, y: y + 64, class: 'fd-num', fill: '#1f3a2c' }, [share({ 'font-size': m.share.length > 5 ? 24 : 28 })]),
          S('text', { x: x + 12, y: y + 87, class: 'fd-num', fill: '#4b5f54' }, [gha({ 'font-size': 15 })])
        ];
        return S('g', {
          class: `fd-film-callout fd-film-${m.id}`, 'data-film-step': `module-${m.id}`, 'data-role': `fd-film-module-${m.id}`,
          'data-module': m.id, 'data-anchor': spot.anchor, style: `--fd-delay:${delay}ms`
        }, [
          S('g', { class: 'fd-film-leader', 'aria-hidden': 'true' }, [
            S('path', { class: 'fd-film-leader-halo', d: `M${px} ${py}L${lx} ${ly}`, pathLength: 1 }),
            S('path', { class: 'fd-film-leader-line', d: `M${px} ${py}L${lx} ${ly}`, pathLength: 1 })
          ]),
          S('g', { class: 'fd-film-pin', transform: `translate(${px} ${py})` }, [
            S('circle', { class: 'fd-film-pulse', r: 9 }),
            S('circle', { class: 'fd-film-pin-dot', r: 7 })
          ]),
          S('g', { class: 'fd-film-card' }, [
            S('rect', { class: 'fd-film-card-bg', x, y, width: w, height: h, rx: 10, filter: shadow }),
            S('circle', { class: 'fd-film-dot', cx: x + 14, cy: y + 23, r: 5 }),
            S('text', { x: x + 25, y: y + 29, 'font-size': 18, 'font-weight': 700, fill: '#233b30', text: m.name }),
            ...body,
            S('rect', { x: barX, y: barY, width: FILM_BAR_W, height: barH, rx: barH / 2, fill: '#dfe7dd' }),
            S('rect', {
              class: `fd-film-bar-fill fd-bar-${m.id}`, 'data-role': `fd-film-bar-${m.id}`, 'data-module': m.id,
              'data-share': `${(m.ratio * 100).toFixed(1)}%`, x: barX, y: barY, width: (m.ratio * FILM_BAR_W).toFixed(2),
              height: barH, rx: barH / 2, style: `--fd-delay:${countDelay}ms`
            })
          ])
        ]);
      });
      const [hx, hy, hw, hh] = FILM_HUD;

      return S('svg', {
        class: 'fd-film fd-film-svg', 'data-footprint-film': true, 'data-role': 'fd-film-svg', 'data-film-state': 'paused',
        viewBox: `0 0 ${FILM_VIEW.width} ${FILM_VIEW.height}`, role: 'img', 'aria-labelledby': `${titleId} ${descId}`, preserveAspectRatio: 'xMidYMid meet'
      }, [
        S('title', { id: titleId, text: `生态足迹示意图动态图：你的可核算足迹 ${summary.direct} gha/年，${summary.planets} 个地球当量` }),
        S('desc', { id: descId, text: filmDescription() }),
        S('defs', null, [
          S('filter', { id: shadowId, x: '-15%', y: '-15%', width: '130%', height: '140%', 'color-interpolation-filters': 'sRGB' }, [
            S('feDropShadow', { dx: 0, dy: 2, stdDeviation: 3, 'flood-color': '#0b2a1c', 'flood-opacity': .28 })
          ])
        ]),
        S('rect', { x: 0, y: 0, width: FILM_VIEW.width, height: FILM_VIEW.height, fill: '#f7f5ed' }),
        S('image', { href: IMAGE.src, 'data-role': 'fd-film-illustration', x: 0, y: 0, width: FILM_VIEW.width, height: FILM_VIEW.height, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' }),
        S('g', { class: 'fd-film-overlay', 'data-role': 'fd-film-overlay' }, [
          S('g', { class: 'fd-film-reveal', 'data-film-step': 'scope', 'data-role': 'fd-film-scope', style: '--fd-delay:0ms' }, [
            S('rect', { x: 6, y: 6, width: 274, height: 54, rx: 12, fill: '#145c3c', 'fill-opacity': .94, filter: shadow }),
            S('text', { x: 18, y: 28, 'font-size': 15, 'font-weight': 700, fill: '#f4fff8', text: `你的当前结果 · ${RESULT_LIVE}` }),
            S('text', { x: 18, y: 49, 'font-size': 12.5, fill: '#d6eee0', text: '只含食物、家庭能源和出行，不与六类相加' })
          ]),
          ...callouts,
          S('g', { class: 'fd-film-hud fd-film-reveal', 'data-role': 'fd-film-hud', style: `--fd-delay:${FILM_HUD_START}ms` }, [
            S('rect', { class: 'fd-film-panel', x: hx, y: hy, width: hw, height: hh, rx: 14, filter: shadow }),
            S('text', { x: hx + 16, y: hy + 25, 'font-size': 14.5, 'font-weight': 700, fill: '#52665b', text: '你的可核算足迹 · gha/年' }),
            S('text', { x: hx + 14, y: hy + 78, class: 'fd-num', 'data-film-step': 'total', fill: '#145c3c' }, [
              counter({ 'data-role': 'fd-film-total', 'data-value': summary.direct, 'font-size': 52, 'font-weight': 800 }, summary.direct, summary.directValue, 3, '', FILM_HUD_START)
            ]),
            S('text', { x: hx + 16, y: hy + 110, class: 'fd-num', 'data-film-step': 'planets', fill: '#233b30' }, [
              counter({ 'data-role': 'fd-film-planets', 'data-value': summary.planets, 'font-size': 24, 'font-weight': 800 }, summary.planets, summary.planetsValue, 2, '', FILM_HUD_START + 90),
              S('tspan', { 'font-size': 16, text: ' 个地球当量' })
            ]),
            S('g', { class: 'fd-film-reveal', 'data-film-step': 'largest', style: `--fd-delay:${FILM_HUD_START + 180}ms` }, [
              S('text', { x: hx + 16, y: hy + 138, fill: '#52665b' }, [
                S('tspan', { 'font-size': 15, text: '最大直接项  ' }),
                S('tspan', { 'data-role': 'fd-film-largest', 'font-size': 19, 'font-weight': 800, fill: '#145c3c', text: summary.largest })
              ])
            ])
          ])
        ])
      ]);
    }

    const resultSvg = makeResultSvg();
    const spots = ITEMS.map((it, i) => el('span', { class: 'fd-spot', 'data-role': 'fd-spot-' + i, 'aria-hidden': 'true', style: spotStyle(it.box) }));
    const mobileResult = summary ? el('p', { class: 'fd-mobile-result' }, [
      '图中数据：', el('strong', { text: `${summary.direct} gha/年` }), ' · ', el('strong', { text: `${summary.planets} 个地球当量` }),
      ' · 最大直接项 ', el('strong', { text: summary.largest }), '。',
      summary.modules.map((m) => `${m.name} ${m.gha} gha（${m.share}）`).join('；'),
      '。只含食物、家庭能源和出行，不能与六类地类示意相加。'
    ]) : null;
    const figure = el('figure', { class: 'fd-figure' }, [
      el('figcaption', { class: 'fd-caption', 'data-role': 'fd-caption' }, [icon('info'), el('span', { text: SCOPE_NOTE })]),
      el('div', { class: 'fd-stage' }, [resultSvg, el('div', { class: 'fd-spots', 'aria-hidden': 'true' }, spots)]),
      mobileResult,
      el('p', { class: 'fd-figure-foot' }, [el('a', { href: IMAGE.src, target: '_blank', rel: 'noopener', text: '在新标签页查看六类地类原图' }), '；图中下方为本次输入实时生成的结果，手机上可直接阅读。'])
    ]);

    const stepBtns = ITEMS.map((it, i) => el('button', { type: 'button', class: 'fd-step', 'data-role': 'fd-step-' + i, 'data-land': it.id, onclick: () => go(i) }, [el('span', { class: 'fd-step-num', 'aria-hidden': 'true', text: String(i + 1) }), el('span', { class: 'fd-step-name', text: it.name })]));
    const stepList = el('ol', { class: 'fd-steps', 'aria-label': '六类组成（按图中顺序）' }, stepBtns.map((b) => el('li', null, [b])));
    stepList.addEventListener('keydown', (e) => {
      const to = e.key === 'ArrowRight' ? index + 1 : e.key === 'ArrowLeft' ? index - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? last : null;
      if (to === null) return; e.preventDefault(); go(to); stepBtns[index].focus();
    });
    const nameNode = el('strong', { class: 'fd-text-name' }), descNode = el('p', { class: 'fd-text-desc' }), progress = el('span', { class: 'fd-progress', 'aria-hidden': 'true' });
    const textBox = el('div', { class: 'fd-text-box' }, [el('div', { class: 'fd-step-text', 'data-role': 'fd-step-text', 'aria-live': 'polite', 'aria-atomic': 'true' }, [nameNode, descNode]), progress]);

    const prev = U.button({ text: '上一类', icon: 'left', attrs: { 'data-role': 'fd-prev' }, onClick: () => go(index - 1) });
    const next = U.button({ text: '下一类', iconAfter: 'right', attrs: { 'data-role': 'fd-next' }, onClick: () => go(index + 1) });
    const count = el('span', { class: 'fd-count', 'data-role': 'fd-count' });
    const play = U.button({ text: '播放六类图解', kind: 'primary', attrs: { 'data-role': 'fd-play' }, onClick: togglePlay });
    play.prepend(glyph('play'));
    const replay = U.button({ text: '重播', icon: 'reset', attrs: { 'data-role': 'fd-replay' }, onClick: replayAll });
    const motionNote = el('p', { class: 'fd-motion-note', 'data-role': 'fd-motion-note', hidden: true, text: MOTION_NOTE });
    const explorer = el('div', { class: 'fd-explorer', role: 'group', 'aria-label': '六类图解' }, [el('h4', { class: 'fd-subhead', text: '六类图解' }), stepList, textBox, el('div', { class: 'fd-controls' }, [prev, count, next, el('div', { class: 'fd-playback' }, [play, replay])]), motionNote]);

    const filmSvg = summary ? makeFilmSvg() : null;
    const filmMobile = summary ? el('p', { class: 'fd-film-mobile', 'data-role': 'fd-film-mobile' }, [
      '画中数据：', el('strong', { text: `${summary.direct} gha/年` }), ' · ', el('strong', { text: `${summary.planets} 个地球当量` }),
      ' · 最大直接项 ', el('strong', { text: summary.largest }), '。',
      summary.modules.map((m) => `${m.name} ${m.gha} gha（${m.share}）`).join('；'), '。'
    ]) : null;
    const filmBox = U.disclosure('动画短片（随当前结果生成）', 'sparkle', filmSvg ? [
      el('p', { class: 'mini', text: FILM_NOTE }), filmSvg, filmMobile
    ] : [
      el('p', { class: 'mini', text: FILM_NOTE }),
      el('p', { class: 'fd-film-fallback', 'data-role': 'fd-film-fallback', text: '当前没有可展示的结果。' })
    ]);
    filmBox.classList.add('fd-film-box'); filmBox.setAttribute('data-role', 'fd-film-box');
    if (filmSvg) filmBox.addEventListener('toggle', syncFilmState);

    const node = U.card({ title: '生态足迹示意图', sub: '六类地类概念示意与你的当前结果同图展示，但二者不能相加；点任一类看释义，或播放逐类讲解。', icon: 'map', class: 'footprint-diagram' }, [el('div', { class: 'fd-body' }, [figure, explorer, filmBox])]);
    const title = node.querySelector('h3'); title.id = U.nextId('fd-title');
    node.setAttribute('aria-labelledby', title.id); node.setAttribute('data-footprint-diagram', ''); node.style.setProperty('--fd-step-ms', stepMs + 'ms');

    function show(i) {
      index = Math.max(0, Math.min(last, i));
      const it = ITEMS[index];
      stepBtns.forEach((b, k) => { if (k === index) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
      spots.forEach((s, k) => s.classList.toggle('is-current', k === index));
      nameNode.textContent = it.name + '：'; descNode.textContent = it.desc;
      count.textContent = `${index + 1} / ${ITEMS.length}`;
      prev.disabled = index === 0; next.disabled = index === last;
      node.setAttribute('data-current', it.id);
    }
    function setPlaying(on) {
      node.classList.toggle('is-playing', on);
      play.querySelector('.btn-text').textContent = on ? '暂停' : '播放六类图解';
      play.querySelector('.icon').replaceWith(glyph(on ? 'pause' : 'play'));
    }
    function schedule() {
      timer = root.setTimeout(tick, stepMs); active.add(player);
      progress.classList.remove('is-running'); void progress.offsetWidth; progress.classList.add('is-running');
    }
    function stop() {
      if (timer !== null) root.clearTimeout(timer);
      timer = null; active.delete(player); progress.classList.remove('is-running');
      if (node.classList.contains('is-playing')) setPlaying(false);
    }
    function tick() {
      timer = null;
      if (!node.isConnected) { stop(); return; }
      show(index + 1);
      if (index < last) schedule(); else stop();
    }
    const syncMotion = () => { const calm = U.reducedMotion(); play.disabled = calm; motionNote.hidden = !calm; return calm; };
    function start(from) { show(from); if (syncMotion()) return; setPlaying(true); schedule(); }
    function togglePlay() { if (timer !== null) stop(); else start(index >= last ? 0 : index); }
    function replayAll() { stop(); start(0); }
    function go(i) { stop(); show(i); }

    function setFilmState(state) { if (filmSvg) filmSvg.setAttribute('data-film-state', state); }
    function stopFilmAnimation(reset) {
      if (filmAnim !== null) { root.cancelAnimationFrame(filmAnim); filmAnim = null; }
      if (reset) counters.forEach((c) => { c.node.textContent = c.finalText; });
    }
    function startFilmAnimation() {
      if (!filmSvg || !filmBox.open) return;
      stopFilmAnimation(true);
      if (U.reducedMotion() || typeof root.requestAnimationFrame !== 'function') { setFilmState(U.reducedMotion() ? 'static' : 'complete'); return; }
      let startedAt = null;
      setFilmState('playing');
      const step = (now) => {
        if (!filmSvg.isConnected || !filmBox.open || U.reducedMotion()) {
          filmAnim = null; stopFilmAnimation(true);
          setFilmState(U.reducedMotion() ? 'static' : 'paused');
          return;
        }
        if (startedAt === null) startedAt = now;
        const elapsed = now - startedAt;
        let done = true;
        counters.forEach((c) => {
          const p = Math.max(0, Math.min(1, (elapsed - c.delay) / 900));
          if (p < 1) done = false;
          const eased = 1 - Math.pow(1 - p, 3);
          c.node.textContent = (c.value * eased).toFixed(c.decimals) + c.suffix;
        });
        if (done) {
          filmAnim = null;
          counters.forEach((c) => { c.node.textContent = c.finalText; });
          setFilmState('complete');
        } else filmAnim = root.requestAnimationFrame(step);
      };
      filmAnim = root.requestAnimationFrame(step);
    }
    function syncFilmState() {
      if (!filmSvg) return;
      if (!filmBox.open) { stopFilmAnimation(true); setFilmState('paused'); return; }
      if (U.reducedMotion()) { stopFilmAnimation(true); setFilmState('static'); return; }
      startFilmAnimation();
    }

    syncMotion(); show(0);
    if (filmSvg) { setFilmState(U.reducedMotion() ? 'static' : 'paused'); if (filmBox.open) syncFilmState(); }
    return node;
  }
  const mount = (container, opts) => { const node = make(opts); container.appendChild(node); return node; };

  return { SCOPE_NOTE, RESULT_SCOPE, IMAGE, ITEMS, STEP_MS, summarize, make, mount, running: () => active.size };
}));
