/* 参数服务兼容 facade；注册表实现位于 params_registry.js。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./params_registry.js'));
  else { root.EF = root.EF || {}; root.EF.params = factory(root.EF.paramsRegistry); }
}(typeof self !== 'undefined' ? self : this, function (registry) {
  'use strict';
  return registry;
}));