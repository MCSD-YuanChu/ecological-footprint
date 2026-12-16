/* 应用组合根：只装配服务、页面和外壳，不保存页面业务公式。 */
(function () {
  'use strict';
  const EF = window.EF, P = EF.params, U = EF.ui, ST = EF.store;
  const APP_VERSION = EF.version.APP_VERSION;
  const KIND_LABEL = { classroom: '高中课堂版', personal: '个人研究版', regional: '区域', case: '算例复现' };
  const oneOf = (value, list, fallback) => list.includes(value) ? value : fallback;
  function safeStorage() {
    try { const storage = window.localStorage; storage.setItem('__ef_probe__', '1'); storage.removeItem('__ef_probe__'); return storage; }
    catch (error) { const fail = () => { throw error; }; return { getItem: fail, setItem: fail, removeItem: fail }; }
  }
  let shell = null;
  const store = ST.createStore({ storage: safeStorage(), onStatus: (status) => { if (shell) shell.setSaveStatus(status); } });
  const saved = store.load();
  const prefs = ST.mergeKnown({ theme: 'auto', projection: false, tab: 'classroom', caseId: 'sanming2020', caseYears: { fujian2006_2010: 2010, changting2000_2005: 2003 }, regionalScale: 'city', period: 'year' }, saved.prefs);
  prefs.theme = oneOf(prefs.theme, ['auto', 'light', 'dark'], 'auto');
  prefs.tab = oneOf(prefs.tab, ['classroom', 'personal', 'regional', 'cases', 'params', 'about'], 'classroom');
  prefs.regionalScale = oneOf(prefs.regionalScale, ['person', 'city', 'country'], 'city');
  prefs.period = oneOf(prefs.period, ['year', 'day'], 'year');
  const savePrefs = () => store.save('prefs', prefs);
  const resultCenter = EF.resultCenter.createResultCenter();
  const exporter = EF.exportService;
  const printer = EF.printService.create({ P, C: EF.calc, Cases: EF.cases, Classroom: EF.classroom, U, Scale: EF.core.scale });
  const publish = (kind, result, input) => { resultCenter.publish(kind, result, input); if (!result) printer.clear(); if (shell) shell.updateExportState(); };
  const pageDeps = { saved, store, publish, prefs, savePrefs };
  const pages = {
    personal: EF.pages.personal.create(pageDeps),
    regional: EF.pages.regional.create(pageDeps),
    cases: EF.pages.cases.create(pageDeps),
    params: EF.pages.params.create(pageDeps),
    about: EF.pages.about.create(pageDeps)
  };
  const classroom = EF.classroomUI.mount(document.getElementById('tab-classroom'), { store, saved: saved.classroom, onResult: (result, input) => publish('classroom', result, input), notify: (message, options) => U.toast(message, options) });
  function noResult(target, action) {
    U.toast(target.kind === 'classroom' ? `完成学生向导并揭晓结果后，才能${action}课堂结果；教师面板可直接${action}。` : `还没有可${action}的结果。`, { kind: 'warn' });
  }
  function onExport(target) {
    if (!target.entry) { noResult(target, '导出'); return; }
    const name = exporter.downloadJson(target, APP_VERSION);
    U.toast(`已导出${target.fromActive ? '' : '最近一次'}「${KIND_LABEL[target.kind]}」结果：${name}`, { kind: 'ok' });
  }
  function onPrint(target) {
    if (!target.entry) { printer.clear(); noResult(target, '打印'); return; }
    printer.print({ ...target, appVersion: APP_VERSION });
  }
  shell = EF.appShell.create({ P, U, ST, store, resultCenter, pages: { ...pages, classroom: { mount() {} } }, classroom, prefs, savePrefs, onExport, onPrint, appVersion: APP_VERSION });
  shell.init();
  window.EF.app = { version: APP_VERSION, store, go: shell.go, results: () => resultCenter.all() };
}());
