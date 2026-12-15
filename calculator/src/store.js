/* 生态足迹计算器 · 本地保存（store.js）
 * 只在本机浏览器保存输入与偏好；读写失败时退回内存，页面照常工作。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.EF = root.EF || {}; root.EF.store = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SCHEMA = 1;
  var DEFAULT_KEY = 'ef-calculator/v1';
  var SECTIONS = ['prefs', 'classroom', 'personal', 'regional'];

  function isPlainObject(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function isFiniteNumber(x) { return typeof x === 'number' && isFinite(x); }
  function clone(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }

  // 只接受默认值里出现过、且类型一致的键；默认值为 null 的键允许有限数字；空对象视为“名称 → 数字”的字典。
  // templates 按键名给出数组元素模板，例如 { bio: { product: 'grain', amount: null } }。
  function mergeKnown(defaults, saved, templates) {
    templates = templates || {};
    if (!isPlainObject(defaults)) { return clone(defaults); }
    var out = clone(defaults);
    if (!isPlainObject(saved)) { return out; }
    var keys = Object.keys(defaults);
    if (!keys.length) {
      Object.keys(saved).forEach(function (k) { if (isFiniteNumber(saved[k])) { out[k] = saved[k]; } });
      return out;
    }
    keys.forEach(function (k) {
      if (!Object.prototype.hasOwnProperty.call(saved, k)) { return; }
      var d = defaults[k], v = saved[k];
      if (Array.isArray(d)) {
        if (!Array.isArray(v)) { return; }
        var tpl = templates[k] || (d.length && isPlainObject(d[0]) ? d[0] : null);
        if (tpl) { out[k] = v.filter(isPlainObject).map(function (item) { return mergeKnown(tpl, item, templates); }); }
        else { out[k] = v.filter(function (item) { return typeof item === 'string' || isFiniteNumber(item); }); }
        return;
      }
      if (isPlainObject(d)) { out[k] = mergeKnown(d, v, templates); return; }
      if (d === null) { if (v === null || isFiniteNumber(v)) { out[k] = v; } return; }
      if (typeof d === 'number') { if (isFiniteNumber(v)) { out[k] = v; } return; }
      if (typeof d === typeof v) { out[k] = v; }
    });
    return out;
  }

  function memoryStorage() {
    var m = {};
    return { getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; } };
  }

  function createStore(opts) {
    opts = opts || {};
    var key = opts.key || DEFAULT_KEY;
    var storage = opts.storage || null;
    var debounceMs = isFiniteNumber(opts.debounceMs) ? opts.debounceMs : 300;
    var setT = opts.setTimeout || (typeof setTimeout === 'function' ? setTimeout : null);
    var clearT = opts.clearTimeout || (typeof clearTimeout === 'function' ? clearTimeout : null);
    var onStatus = typeof opts.onStatus === 'function' ? opts.onStatus : null;
    var data = {};
    var timer = null;
    var api = { key: key, available: !!storage, persistent: !!storage, savedAt: null, notices: [] };

    function status(kind, message) {
      if (message) { api.notices.push(message); }
      if (onStatus) { onStatus({ kind: kind, message: message || '', savedAt: api.savedAt, persistent: api.persistent }); }
    }
    function degrade(message) {
      if (api.persistent) { api.persistent = false; api.available = false; storage = memoryStorage(); status('memory', message); }
    }
    if (!storage) { storage = memoryStorage(); }

    api.load = function () {
      var raw = null;
      try { raw = storage.getItem(key); }
      catch (e) { degrade('浏览器拒绝读取本地存储，本次只在内存中保存，关闭页面后不会保留。'); return {}; }
      if (raw === null || raw === undefined || raw === '') { return {}; }
      var parsed;
      try { parsed = JSON.parse(raw); }
      catch (e2) { status('reset', '本地保存的数据已损坏，已改用默认值；下次保存会覆盖它。'); return {}; }
      if (!isPlainObject(parsed) || parsed.schema !== SCHEMA) { status('reset', '本地保存的数据版本不兼容，已改用默认值。'); return {}; }
      data = {};
      SECTIONS.forEach(function (s) { if (isPlainObject(parsed[s])) { data[s] = parsed[s]; } });
      api.savedAt = typeof parsed.savedAt === 'string' ? parsed.savedAt : null;
      return clone(data);
    };

    api.flush = function () {
      if (timer !== null && clearT) { clearT(timer); }
      timer = null;
      var payload = { schema: SCHEMA, savedAt: new Date().toISOString() };
      SECTIONS.forEach(function (s) { if (data[s] !== undefined) { payload[s] = data[s]; } });
      try { storage.setItem(key, JSON.stringify(payload)); api.savedAt = payload.savedAt; status(api.persistent ? 'saved' : 'memory'); return true; }
      catch (e) { degrade('本地存储已满或被浏览器禁止写入，本次只在内存中保存。'); try { storage.setItem(key, JSON.stringify(payload)); } catch (e3) { /* 内存存储不会失败 */ } return false; }
    };

    api.save = function (section, value) {
      if (SECTIONS.indexOf(section) < 0) { throw new Error('未知的保存分区：' + section); }
      data[section] = clone(value);
      if (!setT || debounceMs <= 0) { return api.flush(); }
      if (timer !== null && clearT) { clearT(timer); }
      timer = setT(function () { timer = null; api.flush(); }, debounceMs);
      return true;
    };

    api.get = function (section) { return clone(data[section]); };
    api.pending = function () { return timer !== null; };

    api.clear = function () {
      if (timer !== null && clearT) { clearT(timer); }
      timer = null; data = {}; api.savedAt = null;
      try { storage.removeItem(key); } catch (e) { degrade('浏览器拒绝清除本地存储。'); }
      status('cleared');
    };

    return api;
  }

  return { SCHEMA: SCHEMA, DEFAULT_KEY: DEFAULT_KEY, SECTIONS: SECTIONS.slice(), mergeKnown: mergeKnown, createStore: createStore, memoryStorage: memoryStorage };
}));
