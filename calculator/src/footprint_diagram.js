/* 生态足迹计算器 · 生态足迹示意图图解卡（footprint_diagram.js）：六类组成的静态图、逐类讲解、动画短片入口与本次计算结果摘要；只格式化 ClassroomResult，不参与计算 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(null);
  else { root.EF = root.EF || {}; root.EF.footprintDiagram = factory(root); }
}(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  const SCOPE_NOTE = '完整生态足迹的六类组成示意，不是你的可核算足迹；图中区域大小只作示意，不代表比例。';
  const IMAGE = Object.freeze({ src: 'assets/ecological-footprint-diagram.png', width: 1536, height: 1024, alt: '生态足迹示意图：六类组成，面积不按比例。图中依次标注建设用地、碳足迹、林地、草地、耕地和渔业用地及其释义，文字版见下方“六类图解”。' });
  const FILM = Object.freeze({ src: 'assets/ecological-footprint-diagram-animation.webp', alt: '生态足迹示意图动画短片：由同一张示意图生成，依次突出建设用地、碳足迹、林地、草地、耕地和渔业用地，面积不按比例。' });
  const FILM_NOTE = '自动循环播放的无声课堂短片，由上面同一张示意图生成，按图解顺序逐类突出；面积同样只作示意、不按比例。文字版六类图解保留在上方，可随时逐类讲解。';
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
  const RESULT_LINE_SCOPE = '只含食物、家庭能源和出行，不能与六类示意相加。';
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
      modules: result.modules.map((m) => ({ id: m.id, name: m.name, gha: fmt(m.gha, 3), share: pct(m.share, 1), ratio: isNum(m.share) ? Math.max(0, Math.min(1, m.share)) : 0 }))
    };
  }

  /** opts.stepMs：自动播放时每类停留的毫秒数，默认 STEP_MS；opts.result：当前 ClassroomResult，提供时在卡内显示本次计算结果 */
  function make(opts = {}) {
    const doc = root && root.document, U = root && root.EF && root.EF.ui;
    if (!doc || !U) throw new Error('footprintDiagram.make() 需要浏览器 DOM 和 EF.ui');
    const { el, icon } = U, last = ITEMS.length - 1, stepMs = opts.stepMs > 0 ? opts.stepMs : STEP_MS;
    const glyph = (name) => { const s = el('span', { class: 'icon', 'aria-hidden': 'true' }); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[name]}</svg>`; return s; };
    let index = 0, timer = null;
    const player = { stop: () => stop() };
    const summary = summarize(opts.result);
    const resultLine = (role) => (summary ? el('p', { class: 'fd-result-line', 'data-role': role }, ['当前你的结果：', el('strong', { text: summary.headline }), '。' + RESULT_LINE_SCOPE]) : null);
    const resultData = summary ? (() => {
      const headId = U.nextId('fd-result');
      const moduleItem = (m) => el('li', { class: 'fd-result-module', 'data-role': 'fd-result-module-' + m.id, 'data-module': m.id }, [el('span', { class: 'dot c-' + m.id, 'aria-hidden': 'true' }), el('span', { class: 'fd-result-name', text: m.name }), el('span', { class: 'fd-result-value' }, [el('strong', { class: 'fd-result-gha', text: m.gha + ' gha' }), el('span', { class: 'fd-result-sep', 'aria-hidden': 'true', text: ' · ' }), el('span', { class: 'fd-result-share', text: m.share })])]);
      return el('section', { class: 'fd-result', 'data-role': 'fd-result-data', 'aria-labelledby': headId }, [
        el('div', { class: 'fd-result-head' }, [el('h4', { class: 'fd-subhead', id: headId, text: '你的计算结果' }), el('span', { class: 'fd-result-live', text: RESULT_LIVE })]),
        el('p', { class: 'fd-result-main' }, ['你的可核算足迹 ', el('span', { class: 'fd-result-pair' }, [el('strong', { 'data-role': 'fd-result-direct', text: summary.direct }), ' gha/年', el('span', { class: 'fd-result-sep', 'aria-hidden': 'true', text: ' ·' })]), ' ', el('span', { class: 'fd-result-pair' }, [el('strong', { 'data-role': 'fd-result-planets', text: summary.planets }), ' 个地球当量'])]),
        el('p', { class: 'fd-result-largest' }, ['最大直接项：', el('strong', { 'data-role': 'fd-result-largest', text: summary.largest })]),
        el('div', { class: 'stack fd-result-stack', 'aria-hidden': 'true' }, summary.modules.map((m) => el('span', { class: 'stack-seg c-' + m.id, 'data-module': m.id, style: `width:${(m.ratio * 100).toFixed(2)}%` }))),
        el('ul', { class: 'fd-result-modules', 'aria-label': '三项构成' }, summary.modules.map(moduleItem)),
        el('p', { class: 'fd-result-note', text: RESULT_SCOPE })
      ]);
    })() : null;

    const spots = ITEMS.map((it, i) => el('span', { class: 'fd-spot', 'data-role': 'fd-spot-' + i, 'aria-hidden': 'true', style: spotStyle(it.box) }));
    const image = el('img', { class: 'fd-image', src: IMAGE.src, width: String(IMAGE.width), height: String(IMAGE.height), loading: 'lazy', decoding: 'async', alt: IMAGE.alt });
    const figure = el('figure', { class: 'fd-figure' }, [
      el('figcaption', { class: 'fd-caption', 'data-role': 'fd-caption' }, [icon('info'), el('span', { text: SCOPE_NOTE })]),
      el('div', { class: 'fd-stage' }, [image, ...spots]),
      el('p', { class: 'fd-figure-foot' }, [el('a', { href: IMAGE.src, target: '_blank', rel: 'noopener', text: '在新标签页查看大图' }), '，手机上可放大看清图中文字。'])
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
    const explorer = el('div', { class: 'fd-explorer', role: 'group', 'aria-label': '六类图解' }, [el('h4', { class: 'fd-subhead', text: '六类图解' }), resultLine('fd-explorer-result'), stepList, textBox, el('div', { class: 'fd-controls' }, [prev, count, next, el('div', { class: 'fd-playback' }, [play, replay])]), motionNote]);

    const film = el('img', { class: 'fd-film', src: FILM.src, alt: FILM.alt, loading: 'lazy', decoding: 'async', 'data-footprint-film': true });
    const filmFallback = el('p', { class: 'fd-film-fallback', 'data-role': 'fd-film-fallback', hidden: true, text: '短片暂时无法加载，请用上方文字版“六类图解”逐类讲解。' });
    film.addEventListener('error', () => { film.hidden = true; filmFallback.hidden = false; });
    const filmBox = U.disclosure('动画短片（由这张图生成）', 'sparkle', [el('p', { class: 'mini', text: FILM_NOTE }), resultLine('fd-film-result'), film, filmFallback]);
    filmBox.classList.add('fd-film-box'); filmBox.setAttribute('data-role', 'fd-film-box');

    const node = U.card({ title: '生态足迹示意图', sub: '认识完整生态足迹的六类组成：点任一类看释义，或播放图解逐类讲解。', icon: 'map', class: 'footprint-diagram' }, [el('div', { class: 'fd-body' }, [resultData, figure, explorer, filmBox])]);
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

    syncMotion(); show(0);
    return node;
  }
  const mount = (container, opts) => { const node = make(opts); container.appendChild(node); return node; };

  return { SCOPE_NOTE, RESULT_SCOPE, IMAGE, FILM, ITEMS, STEP_MS, summarize, make, mount, running: () => active.size };
}));
