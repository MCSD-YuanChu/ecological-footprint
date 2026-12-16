/* JSON 导出：纯 payload 构造与浏览器副作用分离。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./params.js'), require('./core/land.js'));
  else { root.EF = root.EF || {}; root.EF.exportService = factory(root.EF.params, root.EF.core.land); }
}(typeof self !== 'undefined' ? self : this, function (P, L) {
  'use strict';
  function buildPayload(target, appVersion) {
    return { kind: target.kind, generatedAt: new Date().toISOString(), app: '生态足迹计算器', appVersion, paramsVersion: P.VERSION, accountsSource: P.ACCOUNTS.meta, input: L.clone(target.entry.input), result: L.clone(target.entry.result) };
  }
  function downloadJson(target, appVersion) {
    const name = `ecological-footprint-${target.kind}.json`, blob = new Blob([JSON.stringify(buildPayload(target, appVersion), null, 2)], { type: 'application/json' }), url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = name; document.body.appendChild(link); link.click(); link.remove();
    if (URL.revokeObjectURL) setTimeout(() => URL.revokeObjectURL(url), 0);
    return name;
  }
  return { buildPayload, downloadJson };
}));
