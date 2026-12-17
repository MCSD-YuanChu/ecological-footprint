/* 应用外壳：路由、偏好、工具栏和页面生命周期，不含页面公式。 */
(function (root) {
  'use strict';
  function create(deps) {
    const { P, U, ST, store, resultCenter, pages, classroom, prefs, savePrefs, onExport, onPrint, appVersion } = deps;
    const { el, icon } = U, html = document.documentElement;
    const TABS = [['classroom', '高中课堂版', 'school'], ['personal', '个人研究版', 'user'], ['regional', '区域', 'map'], ['cases', '算例复现', 'book'], ['params', '参数库', 'database'], ['about', '说明', 'info']].map(([id, label, ic]) => ({ id, label, icon: ic }));
    const TAB_IDS = TABS.map((tab) => tab.id), TAB_KIND = { classroom: 'classroom', personal: 'personal', regional: 'regional', cases: 'case' }, KIND_LABEL = { classroom: '高中课堂版', personal: '个人研究版', regional: '区域', case: '算例复现' }, THEMES = [['auto', '跟随系统', 'auto'], ['light', '浅色', 'sun'], ['dark', '深色', 'moon']];
    const state = { tab: null, rendered: { classroom: true } }, tabButtons = {}, tb = {};
    let saveStatus = { kind: 'idle', savedAt: null, persistent: true }, armed = null;
    const tabFromHash = () => { const match = /^#\/([a-z]+)$/.exec(window.location.hash || ''); return match && TAB_IDS.includes(match[1]) ? match[1] : null; };
    const exportTarget = () => {
      const kind = TAB_KIND[state.tab];
      if (kind) return { kind, entry: resultCenter.get(kind), fromActive: true };
      return resultCenter.target(null);
    };
    function updateExportState() {
      if (!tb.exp) return;
      const target = exportTarget(), label = target.entry ? (target.fromActive ? '当前页结果' : `最近一次结果（${KIND_LABEL[target.kind]}）`) : (target.kind === 'classroom' ? '完成向导并揭晓后可导出' : '暂无可导出的结果');
      tb.exp.setAttribute('title', '导出 JSON：' + label); tb.print.setAttribute('title', '打印：' + label);
      tb.exp.setAttribute('aria-disabled', target.entry ? 'false' : 'true'); tb.print.setAttribute('aria-disabled', target.entry ? 'false' : 'true');
    }
    function syncToolbar() {
      if (!tb.theme) return;
      const theme = THEMES.find((item) => item[0] === prefs.theme), old = tb.theme.querySelector('.icon'), text = tb.theme.querySelector('.btn-text');
      if (old) tb.theme.replaceChild(icon(theme[2]), old); if (text) text.textContent = theme[1];
      tb.theme.setAttribute('title', `主题：${theme[1]}（点击切换）`); tb.theme.setAttribute('aria-label', `主题：${theme[1]}，点击切换`);
      tb.projection.setAttribute('aria-pressed', prefs.projection ? 'true' : 'false'); tb.projection.setAttribute('title', prefs.projection ? '关闭投屏大字' : '开启投屏大字');
    }
    const applyTheme = () => { html.setAttribute('data-theme', prefs.theme); html.setAttribute('data-projection', prefs.projection ? 'on' : 'off'); syncToolbar(); };
    function renderSaveStatus() {
      if (!tb.status) return;
      tb.status.classList.toggle('is-memory', !saveStatus.persistent);
      tb.status.querySelector('.menu-status-text').textContent = !saveStatus.persistent ? '仅保存在内存中（浏览器禁止本地存储）' : saveStatus.kind === 'saved' && saveStatus.savedAt ? '已自动保存 · ' + new Date(saveStatus.savedAt).toLocaleTimeString('zh-CN', { hour12: false }) : store.savedAt ? '已载入本机保存的数据' : '尚未保存，正在使用默认值';
    }
    const updateHeaderHeight = () => { const header = document.getElementById('app-header'); if (header) html.style.setProperty('--header-h', header.offsetHeight + 'px'); };
    function activate(tab) {
      if (!TAB_IDS.includes(tab)) tab = 'classroom';
      const changed = state.tab !== tab; state.tab = tab;
      TABS.forEach((item) => { const on = item.id === tab; tabButtons[item.id].setAttribute('aria-selected', on ? 'true' : 'false'); tabButtons[item.id].tabIndex = on ? 0 : -1; document.getElementById('tab-' + item.id).hidden = !on; });
      if (!state.rendered[tab]) { state.rendered[tab] = true; pages[tab].mount(document.getElementById('tab-' + tab)); }
      else if (tab === 'classroom' && classroom) classroom.publish();
      else if (pages[tab] && pages[tab].refresh) pages[tab].refresh();
      if (prefs.tab !== tab) { prefs.tab = tab; savePrefs(); }
      if (changed && window.scrollY > 0) window.scrollTo(0, 0);
      updateExportState();
    }
    const go = (tab) => { if (tabFromHash() !== tab) window.location.hash = '#/' + tab; else activate(tab); };
    function init() {
      document.getElementById('brand-mark').appendChild(icon('leaf')); document.getElementById('app-version').textContent = appVersion; document.getElementById('version2').textContent = P.VERSION;
      const nav = document.getElementById('app-nav'), bar = document.getElementById('toolbar');
      TABS.forEach((tab, index) => { tabButtons[tab.id] = nav.appendChild(el('button', { type: 'button', class: 'nav-tab', role: 'tab', id: 'tab-btn-' + tab.id, 'aria-controls': 'tab-' + tab.id, 'aria-selected': 'false', tabindex: '-1', 'data-tab': tab.id, onclick: () => go(tab.id), onkeydown: (event) => { const next = event.key === 'ArrowRight' ? (index + 1) % TABS.length : event.key === 'ArrowLeft' ? (index - 1 + TABS.length) % TABS.length : event.key === 'Home' ? 0 : event.key === 'End' ? TABS.length - 1 : null; if (next !== null) { event.preventDefault(); go(TAB_IDS[next]); tabButtons[TAB_IDS[next]].focus(); } } }, [icon(tab.icon), el('span', { text: tab.label })])); });
      tb.theme = U.button({ icon: 'auto', text: '跟随系统', kind: 'ghost', class: 'tool-btn icon-only', attrs: { id: 'btn-theme' }, onClick: () => { const next = THEMES[(THEMES.findIndex((item) => item[0] === prefs.theme) + 1) % THEMES.length]; prefs.theme = next[0]; applyTheme(); savePrefs(); U.toast('主题：' + next[1], { id: 'theme' }); } });
      tb.projection = U.button({ icon: 'screen', text: '投屏大字', kind: 'ghost', class: 'tool-btn icon-only', attrs: { id: 'btn-projection', 'aria-pressed': 'false', 'aria-label': '投屏大字' }, onClick: () => { prefs.projection = !prefs.projection; applyTheme(); savePrefs(); updateHeaderHeight(); U.toast(prefs.projection ? '已开启投屏大字模式' : '已关闭投屏大字模式', { id: 'projection' }); } });
      tb.exp = U.button({ icon: 'download', text: '导出 JSON', kind: 'ghost', class: 'tool-btn', attrs: { id: 'btn-export' }, onClick: () => onExport(exportTarget()) });
      tb.print = U.button({ icon: 'printer', text: '打印', kind: 'ghost', class: 'tool-btn', attrs: { id: 'btn-print' }, onClick: () => onPrint(exportTarget()) });
      tb.status = el('div', { class: 'menu-status' }, [el('span', { class: 'dot' }), el('span', { class: 'menu-status-text' })]);
      tb.clear = U.button({ icon: 'trash', text: '清除本地数据并恢复默认', kind: 'danger', attrs: { id: 'btn-clear-data' }, onClick: () => { if (!armed) { tb.clear.querySelector('.btn-text').textContent = '再次点击确认清除'; tb.clear.setAttribute('data-armed', 'true'); armed = setTimeout(() => { armed = null; tb.clear.removeAttribute('data-armed'); tb.clear.querySelector('.btn-text').textContent = '清除本地数据并恢复默认'; }, 4000); return; } clearTimeout(armed); armed = null; store.clear(); window.location.reload(); } });
      tb.menu = el('details', { class: 'menu', id: 'data-menu' }, [el('summary', { class: 'btn btn-ghost tool-btn icon-only', 'aria-label': '本地数据', title: '本地数据' }, [icon('save'), el('span', { class: 'btn-text', text: '本地数据' })]), el('div', { class: 'menu-panel' }, [el('h4', { text: '本地自动保存' }), tb.status, el('p', { text: '输入、课堂进度、主题与投屏设置只保存在本机浏览器，不会上传。用 http:// 与直接打开文件（file://）属于不同来源，进度分别保存。' }), tb.clear])]);
      document.addEventListener('click', (event) => { if (tb.menu.open && !tb.menu.contains(event.target)) tb.menu.open = false; });
      tb.menu.addEventListener('keydown', (event) => { if (event.key === 'Escape' && tb.menu.open) { tb.menu.open = false; tb.menu.querySelector('summary').focus(); } });
      bar.append(tb.theme, tb.projection, tb.exp, tb.print, tb.menu); applyTheme(); renderSaveStatus();
      const skip = document.querySelector('.skip-link'); if (skip) skip.addEventListener('click', (event) => { event.preventDefault(); document.getElementById('main').focus(); });
      window.addEventListener('hashchange', () => { const tab = tabFromHash(); if (tab) activate(tab); });
      const initial = tabFromHash() || prefs.tab || 'classroom';
      if (!tabFromHash()) try { window.history.replaceState(null, '', '#/' + initial); } catch {}
      activate(initial); updateHeaderHeight(); window.addEventListener('resize', U.debounce(updateHeaderHeight, 100));
      const flushSave = () => { if (store.pending()) store.flush(); };
      window.addEventListener('pagehide', flushSave); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSave(); });
      store.notices.forEach((notice) => U.toast(notice, { kind: 'warn', timeout: 8000 }));
    }
    return { init, go, activate, updateExportState, setSaveStatus(status) { saveStatus = status; renderSaveStatus(); }, getTarget: exportTarget, getTab: () => state.tab };
  }
  root.EF = root.EF || {}; root.EF.appShell = { create };
}(typeof window !== 'undefined' ? window : this));
