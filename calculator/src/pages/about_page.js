/* about 页面：mount 接收明确依赖，不读取其他页面 DOM。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../params.js'), require('../calc.js'), require('../cases.js'), require('../ui.js'), require('../store.js'), require('./helpers.js'));
  else { root.EF = root.EF || {}; root.EF.pages = root.EF.pages || {}; root.EF.pages.about = factory(root.EF.params, root.EF.calc, root.EF.cases, root.EF.ui, root.EF.store, root.EF.pageHelpers); }
}(typeof self !== 'undefined' ? self : this, function (P, C, K, U, ST, H) {
  'use strict';
  const { el, fmt, pct, icon } = U, clone = ST.clone;
  const { pageHead, EQF_OPTS, YF_OPTS, YIELD_OPTS, GRID_OPTS, OCEAN_OPTS, validOpt, snapshotTable, staleBanner, errSet, oneOf } = H;
  function create(deps = {}) {
    const saved = deps.saved || {}, store = deps.store, publish = deps.publish || (() => {}), prefs = deps.prefs || {}, savePrefs = deps.savePrefs || (() => {});

  function renderAbout() {
    const art = document.getElementById('about-article'), toc = document.getElementById('about-toc'); if (!art || !toc) return;
    U.clear(toc); toc.appendChild(el('strong', { text: '目录' }));
    art.querySelectorAll('h2').forEach((h, i) => { h.id = 'about-' + (i + 1); toc.appendChild(el('a', { href: '#/about', 'data-target': h.id, text: h.textContent, onclick: (e) => { e.preventDefault(); h.scrollIntoView({ block: 'start', behavior: U.reducedMotion() ? 'auto' : 'smooth' }); } })); });
  }

    return { mount: renderAbout };
  }
  return { create };
}));