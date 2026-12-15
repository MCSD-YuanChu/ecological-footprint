/* 生态足迹计算器 · 界面组件（ui.js）
 * 六个页面共用的 DOM 组件：字段、选择卡片、分段选择、步进器、表格、提示、通知与动画。无第三方依赖。 */
(function (root) {
  'use strict';
  var EF = root.EF = root.EF || {};
  var doc = root.document;
  var uid = 0;
  function nextId(prefix) { uid += 1; return (prefix || 'ef') + '-' + uid; }

  // ---------- 基础 ----------
  function el(tag, attrs, kids) {
    var node = doc.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) { return; }
      if (k === 'class') { node.className = v; }
      else if (k === 'text') { node.textContent = v; }
      else if (k === 'value') { node.value = v; }
      else if (k === 'checked') { node.checked = !!v; }
      else if (k === 'hidden') { node.hidden = !!v; }
      else if (k === 'disabled') { node.disabled = !!v; }
      else if (k.indexOf('on') === 0 && typeof v === 'function') { node.addEventListener(k.slice(2), v); }
      else { node.setAttribute(k, v === true ? '' : v); }
    });
    append(node, kids);
    return node;
  }
  function append(node, kids) {
    (Array.isArray(kids) ? kids : [kids]).forEach(function (c) {
      if (c === null || c === undefined || c === false) { return; }
      if (Array.isArray(c)) { append(node, c); return; }
      node.appendChild(typeof c === 'string' || typeof c === 'number' ? doc.createTextNode(String(c)) : c);
    });
    return node;
  }
  function clear(node) { while (node.firstChild) { node.removeChild(node.firstChild); } return node; }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function num(v) { if (v === '' || v === null || v === undefined) { return null; } var x = Number(v); return isFinite(x) ? x : NaN; }
  function fmt(x, n) { return isNum(x) ? Number(x).toFixed(n === undefined ? 3 : n) : '—'; }
  function pct(x, n) { return isNum(x) ? (x * 100).toFixed(n === undefined ? 1 : n) + '%' : '—'; }
  function signed(x, n) { if (!isNum(x)) { return '—'; } var s = fmt(Math.abs(x), n); return (x > 0 ? '+' : x < 0 ? '−' : '±') + s; }
  function debounce(fn, ms) {
    var t = null, lastArgs = null, lastThis = null;
    function run() { t = null; var a = lastArgs, s = lastThis; lastArgs = lastThis = null; fn.apply(s, a || []); }
    function wrapped() { lastArgs = arguments; lastThis = this; if (t) { clearTimeout(t); } t = setTimeout(run, ms); }
    wrapped.flush = function () { if (t) { clearTimeout(t); run(); } };
    wrapped.cancel = function () { if (t) { clearTimeout(t); t = null; } lastArgs = lastThis = null; };
    return wrapped;
  }
  function reducedMotion() { try { return root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }

  // ---------- 图标（内联 SVG，描边随文字颜色） ----------
  var ICONS = {
    leaf: '<path d="M5 19c0-8 6-14 15-14 0 9-6 15-14 15"/><path d="M5 19l7-7"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c3.2 3 3.2 15 0 18-3.2-3-3.2-15 0-18z"/>',
    food: '<path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M8 7.5c0-1.6 1-1.9 1-3.5M12 7.5c0-1.6 1-1.9 1-3.5M16 7.5c0-1.6 1-1.9 1-3.5"/>',
    school: '<path d="M2 9.5l10-5 10 5-10 5z"/><path d="M6 11.5v4.5c3.5 2.5 8.5 2.5 12 0v-4.5"/><path d="M22 9.5v5"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    plane: '<path d="M10.5 13.5L3 11l1.5-1.5 8 1 4.5-5c1-1 2.6-1.4 3.4-.6.8.8.4 2.4-.6 3.4l-5 4.5 1 8L14.5 22 12 14.5z"/>',
    bag: '<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    map: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
    book: '<path d="M3 4.5h6a3 3 0 0 1 3 3V20a2.5 2.5 0 0 0-2.5-2.5H3z"/><path d="M21 4.5h-6a3 3 0 0 0-3 3V20a2.5 2.5 0 0 1 2.5-2.5H21z"/>',
    database: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    auto: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
    screen: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/><path d="M8.5 14l3.5-7 3.5 7M9.8 11.5h4.4"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    printer: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v5h5"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    alert: '<path d="M12 3.5l9.5 17h-19z"/><path d="M12 10v5M12 18v.01"/>',
    walk: '<circle cx="13" cy="4.5" r="2"/><path d="M9 21l2.5-7 2.5 2.5V21"/><path d="M7 12l2.5-4.5 4 1.5 2 3.5 2.5 1"/><path d="M11.5 14l-1-5"/>',
    bus: '<rect x="5" y="3" width="14" height="15" rx="2.5"/><path d="M5 11h14M8 21v-3M16 21v-3M8.5 14.5v.01M15.5 14.5v.01"/>',
    train: '<rect x="6" y="3" width="12" height="14" rx="3.5"/><path d="M6 10h12M9 21l1.5-4M15 21l-1.5-4M9.5 13.5v.01M14.5 13.5v.01"/>',
    car: '<path d="M3 16.5v-4l2.2-5.5h13.6l2.2 5.5v4z"/><path d="M3 12.5h18"/><circle cx="7.5" cy="16.5" r="1.8"/><circle cx="16.5" cy="16.5" r="1.8"/>',
    plug: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>',
    home: '<path d="M3 11l9-7 9 7"/><path d="M5.5 9.5V20h13V9.5"/>',
    flame: '<path d="M12 21a6 6 0 0 0 6-6c0-4-3-6.5-4.5-10-1.8 2-2.5 4-2.5 6-1-.8-1.8-1.8-2-3-2 2-3 4.3-3 7a6 6 0 0 0 6 6z"/>',
    sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    sparkle: '<path d="M12 3l1.8 5.6L19.5 10l-5.7 1.6L12 17l-1.8-5.4L4.5 10l5.7-1.4z"/><path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
    save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3"/><rect x="8" y="13" width="8" height="6"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>'
  };
  function icon(name, cls) {
    var span = doc.createElement('span');
    span.className = 'icon' + (cls ? ' ' + cls : '');
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || ICONS.leaf) + '</svg>';
    return span;
  }

  // ---------- 按钮 ----------
  function button(opts) {
    opts = opts || {};
    var attrs = Object.assign({ type: 'button', class: 'btn' + (opts.kind ? ' btn-' + opts.kind : '') + (opts.size ? ' btn-' + opts.size : '') + (opts.class ? ' ' + opts.class : ''), title: opts.title || null, 'aria-label': opts.ariaLabel || null, disabled: !!opts.disabled }, opts.attrs || {});
    var b = el('button', attrs, [opts.icon ? icon(opts.icon) : null, opts.text ? el('span', { class: 'btn-text', text: opts.text }) : null, opts.iconAfter ? icon(opts.iconAfter) : null]);
    if (opts.onClick) { b.addEventListener('click', opts.onClick); }
    return b;
  }

  // ---------- 字段 ----------
  function fieldShell(opts, control, controlId) {
    var hintId = opts.hint ? nextId('hint') : null;
    var errId = nextId('err');
    var err = el('span', { class: 'field-error', id: errId, role: 'alert', hidden: true });
    var label = el('label', { class: 'field-label', for: controlId }, [opts.label, opts.optional ? el('span', { class: 'field-optional', text: '选填' }) : null]);
    var wrap = el('div', { class: 'field' + (opts.class ? ' ' + opts.class : ''), 'data-field': opts.key || null }, [label, control, opts.hint ? el('span', { class: 'field-hint', id: hintId, text: opts.hint }) : null, err]);
    return { node: wrap, err: err, errId: errId, hintId: hintId };
  }
  function setFieldError(shell, input, message) {
    shell.node.classList.toggle('has-error', !!message);
    shell.err.hidden = !message;
    shell.err.textContent = message || '';
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    var describe = [shell.hintId, message ? shell.errId : null].filter(Boolean).join(' ');
    if (describe) { input.setAttribute('aria-describedby', describe); } else { input.removeAttribute('aria-describedby'); }
  }

  // 通用数值校验：optional 为真时空值合法（返回 null）。
  function numberValidator(opts) {
    return function (raw) {
      var label = opts.label || '该项';
      if (raw === '' || raw === null || raw === undefined || String(raw).trim() === '') {
        return opts.optional ? { ok: true, value: null, message: '' } : { ok: false, value: null, message: '请填写' + label };
      }
      var x = Number(raw);
      if (!isFinite(x)) { return { ok: false, value: null, message: label + '需要填写数字' }; }
      if (isNum(opts.min) && x < opts.min) { return { ok: false, value: x, message: label + '不能小于 ' + opts.min }; }
      if (isNum(opts.minExclusive) && x <= opts.minExclusive) { return { ok: false, value: x, message: label + '必须大于 ' + opts.minExclusive }; }
      if (isNum(opts.max) && x > opts.max) { return { ok: false, value: x, message: label + '不能大于 ' + opts.max }; }
      if (opts.integer && Math.floor(x) !== x) { return { ok: false, value: x, message: label + '应为整数' }; }
      return { ok: true, value: x, message: '' };
    };
  }

  // numberField：onChange(result) 在每次输入时调用，result = { ok, value, message }；debounceMs > 0 时合法值延迟回调。
  function numberField(opts) {
    var id = nextId('f');
    var validate = opts.validate || numberValidator(opts);
    var input = el('input', { id: id, type: 'text', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', class: 'input', placeholder: opts.placeholder || null, 'aria-required': opts.optional ? null : 'true' });
    var control = opts.unit ? el('div', { class: 'input-group' }, [input, el('span', { class: 'input-unit', text: opts.unit })]) : input;
    var shell = fieldShell(opts, control, id);
    var lastOk = true;
    function setValue(v) { input.value = v === null || v === undefined ? '' : String(roundForInput(v)); setFieldError(shell, input, ''); lastOk = true; }
    setValue(opts.value);
    var notify = opts.debounceMs ? debounce(function (res) { opts.onChange(res); }, opts.debounceMs) : function (res) { opts.onChange(res); };
    input.addEventListener('input', function () {
      var res = validate(input.value);
      setFieldError(shell, input, res.ok ? '' : res.message);
      if (!res.ok) { if (notify.cancel) { notify.cancel(); } opts.onChange(res); lastOk = false; return; }
      if (!lastOk) { lastOk = true; opts.onChange(res); return; }
      notify(res);
    });
    input.addEventListener('blur', function () { if (notify.flush) { notify.flush(); } });
    if (opts.disabled) { input.disabled = true; }
    return { node: shell.node, input: input, setValue: setValue, setError: function (m) { setFieldError(shell, input, m); }, validate: validate };
  }
  function roundForInput(v) { return isNum(v) ? Math.round(v * 1000) / 1000 : v; }

  function textField(opts) {
    var id = nextId('f');
    var input = el('input', { id: id, type: opts.type || 'text', class: 'input', value: opts.value || '', placeholder: opts.placeholder || null, autocomplete: 'off' });
    input.addEventListener('input', function () { opts.onChange(input.value); });
    var shell = fieldShell(opts, opts.leadingIcon ? el('div', { class: 'input-group input-search' }, [icon(opts.leadingIcon), input]) : input, id);
    return { node: shell.node, input: input };
  }

  function selectField(opts) {
    var id = nextId('f');
    var s = el('select', { id: id, class: 'input select' });
    (opts.options || []).forEach(function (o) { var opt = el('option', { value: String(o[0]), text: o[1] }); if (String(o[0]) === String(opts.value)) { opt.selected = true; } s.appendChild(opt); });
    s.addEventListener('change', function () { opts.onChange(s.value); });
    var shell = fieldShell(opts, s, id);
    return { node: shell.node, select: s, setValue: function (v) { s.value = String(v); } };
  }

  // ---------- 单选组：分段按钮与卡片 ----------
  function radioGroup(container, items, value, onChange, cls) {
    var buttons = [];
    function sync(v) { buttons.forEach(function (b) { var on = b.getAttribute('data-value') === String(v); b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; b.classList.toggle('is-selected', on); }); if (!buttons.some(function (b) { return b.tabIndex === 0; }) && buttons[0]) { buttons[0].tabIndex = 0; } }
    items.forEach(function (it) {
      var b = it.node;
      b.setAttribute('role', 'radio');
      b.setAttribute('data-value', String(it.value));
      b.className = cls + (b.className ? ' ' + b.className : '');
      b.addEventListener('click', function () { if (b.disabled) { return; } sync(it.value); onChange(it.value); });
      b.addEventListener('keydown', function (e) {
        var idx = buttons.indexOf(b), next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { next = buttons[(idx + 1) % buttons.length]; }
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { next = buttons[(idx - 1 + buttons.length) % buttons.length]; }
        else if (e.key === 'Home') { next = buttons[0]; } else if (e.key === 'End') { next = buttons[buttons.length - 1]; }
        if (next) { e.preventDefault(); next.focus(); next.click(); }
      });
      buttons.push(b);
      container.appendChild(b);
    });
    sync(value);
    return { setValue: sync, buttons: buttons };
  }
  function segmented(opts) {
    var group = el('div', { class: 'segmented' + (opts.size ? ' segmented-' + opts.size : ''), role: 'radiogroup', 'aria-label': opts.label || null, 'aria-labelledby': opts.labelledby || null });
    var api = radioGroup(group, opts.options.map(function (o) { return { value: o[0], node: el('button', { type: 'button' }, [o[2] ? icon(o[2]) : null, el('span', { text: o[1] })]) }; }), opts.value, opts.onChange, 'segment');
    if (!opts.field) { return { node: group, setValue: api.setValue }; }
    var labelId = nextId('lbl');
    group.setAttribute('aria-labelledby', labelId);
    var wrap = el('div', { class: 'field' }, [el('span', { class: 'field-label', id: labelId, text: opts.field }), group, opts.hint ? el('span', { class: 'field-hint', text: opts.hint }) : null]);
    return { node: wrap, setValue: api.setValue };
  }
  function levelPips(level, max) {
    var wrap = el('span', { class: 'pips', 'aria-hidden': 'true' });
    for (var i = 0; i < max; i++) { wrap.appendChild(el('span', { class: 'pip' + (i < level ? ' on' : '') })); }
    return wrap;
  }
  // choiceCards：options = [{ value, title, desc, icon, level, levelMax }]
  function choiceCards(opts) {
    var labelId = opts.labelId || nextId('lbl');
    var group = el('div', { class: 'choice-grid' + (opts.compact ? ' choice-compact' : ''), role: 'radiogroup', 'aria-labelledby': labelId, 'data-field': opts.key || null });
    var api = radioGroup(group, opts.options.map(function (o) {
      return { value: o.value, node: el('button', { type: 'button' }, [
        o.icon ? el('span', { class: 'choice-icon' }, [icon(o.icon)]) : null,
        el('span', { class: 'choice-text' }, [el('strong', { text: o.title }), o.desc ? el('small', { text: o.desc }) : null]),
        isNum(o.level) ? levelPips(o.level, o.levelMax || 5) : null,
        el('span', { class: 'choice-check' }, [icon('check')])
      ]) };
    }), opts.value, opts.onChange, 'choice');
    var wrap = el('div', { class: 'field choice-field' }, [opts.label ? el('span', { class: 'field-label', id: labelId, text: opts.label }) : null, group, opts.hint ? el('span', { class: 'field-hint', text: opts.hint }) : null]);
    return { node: wrap, setValue: api.setValue };
  }

  // ---------- 步进器（整数） ----------
  function stepper(opts) {
    var id = nextId('f');
    var validate = opts.validate || numberValidator({ label: opts.label, min: opts.min, max: opts.max, integer: true });
    var input = el('input', { id: id, type: 'text', inputmode: 'numeric', class: 'input stepper-input', autocomplete: 'off', 'aria-required': 'true' });
    var minus = button({ icon: 'minus', kind: 'ghost', class: 'stepper-btn', ariaLabel: '减少' + opts.label });
    var plus = button({ icon: 'plus', kind: 'ghost', class: 'stepper-btn', ariaLabel: '增加' + opts.label });
    var box = el('div', { class: 'stepper' }, [minus, input, plus, opts.unit ? el('span', { class: 'input-unit', text: opts.unit }) : null]);
    var shell = fieldShell(opts, box, id);
    function setValue(v) { input.value = v === null || v === undefined ? '' : String(v); setFieldError(shell, input, ''); syncButtons(); }
    function current() { var x = Number(input.value); return isFinite(x) && input.value !== '' ? x : null; }
    function syncButtons() { var x = current(); minus.disabled = x === null || (isNum(opts.min) && x <= opts.min); plus.disabled = x === null || (isNum(opts.max) && x >= opts.max); }
    function commit() { var res = validate(input.value); setFieldError(shell, input, res.ok ? '' : res.message); syncButtons(); opts.onChange(res); }
    function bump(d) { var x = current(); if (x === null) { x = isNum(opts.min) ? opts.min : 0; } else { x = Math.round(x) + d; } if (isNum(opts.min)) { x = Math.max(opts.min, x); } if (isNum(opts.max)) { x = Math.min(opts.max, x); } input.value = String(x); commit(); }
    minus.addEventListener('click', function () { bump(-1); });
    plus.addEventListener('click', function () { bump(1); });
    input.addEventListener('input', commit);
    input.addEventListener('keydown', function (e) { if (e.key === 'ArrowUp') { e.preventDefault(); bump(1); } if (e.key === 'ArrowDown') { e.preventDefault(); bump(-1); } });
    setValue(opts.value);
    return { node: shell.node, input: input, setValue: setValue };
  }

  // ---------- 分区（手风琴） ----------
  function section(opts, kids) {
    var d = el('details', { class: 'section' + (opts.class ? ' ' + opts.class : ''), open: opts.open ? true : null, 'data-section': opts.id || null });
    d.appendChild(el('summary', { class: 'section-summary' }, [
      opts.icon ? el('span', { class: 'section-icon' }, [icon(opts.icon)]) : null,
      el('span', { class: 'section-title' }, [el('strong', { text: opts.title }), opts.sub ? el('small', { text: opts.sub }) : null]),
      opts.badge ? el('span', { class: 'section-badge', text: opts.badge }) : null,
      el('span', { class: 'section-chevron' }, [icon('down')])
    ]));
    d.appendChild(el('div', { class: 'section-body' }, kids));
    return d;
  }
  function card(opts, kids) {
    return el('section', { class: 'card' + (opts && opts.class ? ' ' + opts.class : ''), 'aria-labelledby': null }, [
      opts && opts.title ? el('div', { class: 'card-head' }, [opts.icon ? el('span', { class: 'card-icon' }, [icon(opts.icon)]) : null, el('div', null, [el('h3', { text: opts.title }), opts.sub ? el('p', { class: 'card-sub', text: opts.sub }) : null]), opts.aside || null]) : null
    ].concat(kids || []));
  }
  function grid(cls, kids) { return el('div', { class: cls }, kids); }

  // ---------- 结果展示 ----------
  function kpiGrid(items) {
    return el('div', { class: 'kpi-grid' }, items.map(function (it) {
      return el('div', { class: 'kpi' + (it.tone ? ' tone-' + it.tone : '') }, [el('span', { class: 'kpi-k', text: it.k }), el('strong', { class: 'kpi-v', text: it.v }), it.u ? el('span', { class: 'kpi-u', text: it.u }) : null]);
    }));
  }
  function dataTable(headers, rows, opts) {
    opts = opts || {};
    var thead = el('thead', null, [el('tr', null, headers.map(function (h) { return el('th', { class: h.num ? 'num' : null, scope: 'col', text: h.label }); }))]);
    var tbody = el('tbody', null, rows.map(function (r) {
      var cells = r.cells || r;
      return el('tr', { class: r.cls || null }, cells.map(function (c, i) {
        var isNumCol = headers[i] && headers[i].num;
        if (c && c.nodeType) { return el('td', { class: isNumCol ? 'num' : null }, [c]); }
        return el('td', { class: isNumCol ? 'num' : null, text: c === null || c === undefined ? '—' : String(c) });
      }));
    }));
    var table = el('table', { class: 'table' + (opts.class ? ' ' + opts.class : '') }, [opts.caption ? el('caption', { text: opts.caption }) : null, thead, tbody]);
    return el('div', { class: 'table-wrap' + (opts.wrapClass ? ' ' + opts.wrapClass : ''), tabindex: opts.focusable === false ? null : '0', role: 'region', 'aria-label': opts.caption || opts.label || '数据表' }, [table]);
  }
  function badge(c) { return el('span', { class: 'badge badge-' + c, text: { high: '高', medium: '中', low: '低', missing: '未查到' }[c] || c }); }
  function notice(kind, title, body) {
    var items = Array.isArray(body) ? body : null;
    if (items && !items.length) { return null; }
    return el('div', { class: 'notice notice-' + kind, role: kind === 'bad' ? 'alert' : null }, [
      el('span', { class: 'notice-icon' }, [icon(kind === 'ok' ? 'check' : kind === 'info' ? 'info' : 'alert')]),
      el('div', { class: 'notice-body' }, [title ? el('strong', { text: title }) : null, items ? el('ul', null, items.map(function (t) { return el('li', { text: t }); })) : body ? el('p', { text: body }) : null])
    ]);
  }
  // bars：items = [{ label, value, share(0-1), cls, valueText }]
  function bars(items, opts) {
    opts = opts || {};
    return el('div', { class: 'bars' }, items.map(function (it) {
      var w = Math.max(0, Math.min(100, (it.share || 0) * 100));
      return el('div', { class: 'bar-row' }, [
        el('div', { class: 'bar-label' }, [el('span', { text: it.label }), el('strong', { text: it.valueText || fmt(it.value, 3) })]),
        el('div', { class: 'bar-track', role: 'img', 'aria-label': it.label + ' ' + (it.valueText || fmt(it.value, 3)) + (opts.showShare === false ? '' : '，占 ' + pct(it.share)) }, [el('div', { class: 'bar-fill ' + (it.cls || ''), style: 'width:' + w.toFixed(2) + '%' })]),
        opts.showShare === false ? null : el('span', { class: 'bar-share', text: pct(it.share) })
      ]);
    }));
  }
  function stackedBar(items, label) {
    var total = items.reduce(function (s, it) { return s + Math.max(0, it.value || 0); }, 0);
    var bar = el('div', { class: 'stack', role: 'img', 'aria-label': label || '构成' });
    var legend = el('ul', { class: 'stack-legend' });
    items.forEach(function (it) {
      var share = total > 0 ? Math.max(0, it.value || 0) / total : 0;
      bar.appendChild(el('span', { class: 'stack-seg ' + (it.cls || ''), style: 'width:' + (share * 100).toFixed(2) + '%', title: it.label + ' ' + fmt(it.value, 3) + '（' + pct(share) + '）' }));
      legend.appendChild(el('li', null, [el('span', { class: 'dot ' + (it.cls || '') }), el('span', { text: it.label }), el('strong', { text: pct(share) })]));
    });
    return el('div', { class: 'stack-wrap' }, [bar, legend]);
  }
  function emptyState(text, iconName) { return el('div', { class: 'empty' }, [icon(iconName || 'info'), el('p', { text: text })]); }

  // ---------- 地球图形 ----------
  var EARTH_LAND = '<path d="M14 9c3-2 7-2 9 1 1 2-1 3-3 3s-3 2-2 4-1 4-3 3-3-3-2-5-2-4 1-6z"/><path d="M26 22c2-1 5 0 5 2s-2 4-4 5-3-1-3-3 0-3 2-4z"/><path d="M9 21c1 0 3 1 3 3s-1 4-2 4-2-2-2-4 0-3 1-3z"/>';
  function earthSvg(fraction, size) {
    var id = nextId('clip');
    var f = Math.max(0, Math.min(1, fraction));
    var s = '<svg viewBox="0 0 40 40" width="' + size + '" height="' + size + '" aria-hidden="true">' +
      '<defs><clipPath id="' + id + '"><rect x="0" y="0" width="' + (40 * f).toFixed(2) + '" height="40"/></clipPath></defs>' +
      (f < 1 ? '<circle cx="20" cy="20" r="17.5" class="earth-ghost"/>' : '') +
      '<g clip-path="url(#' + id + ')"><circle cx="20" cy="20" r="17.5" class="earth-ocean"/><g class="earth-land">' + EARTH_LAND + '</g><circle cx="20" cy="20" r="17.5" class="earth-rim"/></g>' +
      '</svg>';
    var span = doc.createElement('span');
    span.className = 'earth' + (f < 1 ? ' earth-partial' : '');
    span.innerHTML = s;
    return span;
  }
  function planetsGraphic(n, opts) {
    opts = opts || {};
    var size = opts.size || 40, cap = opts.cap || 6;
    var wrap = el('div', { class: 'planets' + (opts.class ? ' ' + opts.class : ''), role: 'img', 'aria-label': '约 ' + fmt(n, 2) + ' 个地球' });
    if (!isNum(n) || n <= 0) { return wrap; }
    var whole = Math.floor(n), part = n - whole;
    var drawn = 0;
    for (var i = 0; i < whole && drawn < cap; i++) { wrap.appendChild(earthSvg(1, size)); drawn++; }
    if (drawn < cap && part > 0.005) { wrap.appendChild(earthSvg(part, size)); drawn++; }
    if (n > cap) { wrap.appendChild(el('span', { class: 'planets-more', text: '×' + fmt(n, 1) })); }
    return wrap;
  }

  // ---------- 数字递增动画 ----------
  function countUp(node, to, digits, ms) {
    var final = fmt(to, digits);
    if (!isNum(to) || reducedMotion() || !root.requestAnimationFrame) { node.textContent = final; return; }
    var start = null, dur = ms || 1200;
    node.textContent = fmt(0, digits);
    function frame(t) {
      if (start === null) { start = t; }
      var k = Math.min(1, (t - start) / dur), eased = 1 - Math.pow(1 - k, 3);
      node.textContent = k >= 1 ? final : fmt(to * eased, digits);
      if (k < 1) { root.requestAnimationFrame(frame); }
    }
    root.requestAnimationFrame(frame);
    setTimeout(function () { node.textContent = final; }, dur + 200);
  }
  function flash(node) { if (!node || reducedMotion()) { return; } node.classList.remove('flash'); void node.offsetWidth; node.classList.add('flash'); }

  // ---------- 通知（toast） ----------
  function toast(message, opts) {
    opts = opts || {};
    var region = doc.getElementById('toast-region');
    if (!region) { return null; }
    var timer = null;
    if (opts.id) { var old = region.querySelector('[data-toast-id="' + opts.id + '"]'); if (old && old.parentNode) { old.parentNode.removeChild(old); } }
    var node = el('div', { class: 'toast toast-' + (opts.kind || 'info'), role: 'status', 'data-toast-id': opts.id || null }, [el('span', { class: 'toast-icon' }, [icon(opts.kind === 'warn' ? 'alert' : opts.kind === 'ok' ? 'check' : 'info')]), el('span', { class: 'toast-text', text: message })]);
    function close() { if (timer) { clearTimeout(timer); } if (node.parentNode) { node.parentNode.removeChild(node); } }
    if (opts.action) {
      node.appendChild(button({ text: opts.action.label, icon: opts.action.icon || 'undo', kind: 'link', class: 'toast-action', onClick: function () { close(); opts.action.run(); } }));
    }
    node.appendChild(button({ icon: 'plus', kind: 'ghost', class: 'toast-close', ariaLabel: '关闭通知', onClick: close }));
    while (region.children.length >= 3) { region.removeChild(region.firstChild); }
    region.appendChild(node);
    timer = setTimeout(close, opts.timeout || (opts.action ? 7000 : 4000));
    return { close: close, node: node };
  }

  EF.ui = {
    el: el, append: append, clear: clear, isNum: isNum, num: num, fmt: fmt, pct: pct, signed: signed, debounce: debounce, reducedMotion: reducedMotion, nextId: nextId,
    icon: icon, ICONS: ICONS, button: button,
    numberValidator: numberValidator, numberField: numberField, textField: textField, selectField: selectField, segmented: segmented, choiceCards: choiceCards, stepper: stepper, levelPips: levelPips,
    section: section, card: card, grid: grid, kpiGrid: kpiGrid, dataTable: dataTable, badge: badge, notice: notice, bars: bars, stackedBar: stackedBar, emptyState: emptyState,
    planetsGraphic: planetsGraphic, countUp: countUp, flash: flash, toast: toast
  };
}(typeof window !== 'undefined' ? window : this));
