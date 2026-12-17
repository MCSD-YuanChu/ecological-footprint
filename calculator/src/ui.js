/* 生态足迹计算器 · 共用界面组件（ui.js） */
(function (root) {
  'use strict';
  const EF = root.EF = root.EF || {}, doc = root.document;
  let uid = 0;
  const nextId = (p = 'ef') => `${p}-${++uid}`;
  const isNum = (x) => typeof x === 'number' && isFinite(x);
  const fmt = (x, n = 3) => (isNum(x) ? Number(x).toFixed(n) : '—');
  const pct = (x, n = 1) => (isNum(x) ? (x * 100).toFixed(n) + '%' : '—');
  const signed = (x, n) => (!isNum(x) ? '—' : (x > 0 ? '+' : x < 0 ? '−' : '±') + fmt(Math.abs(x), n));
  const clear = (n) => { n.textContent = ''; return n; };
  const reducedMotion = () => { try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch { return false; } };
  function append(node, kids) {
    for (const c of Array.isArray(kids) ? kids : [kids]) {
      if (c == null || c === false) continue;
      if (Array.isArray(c)) append(node, c);
      else node.appendChild(typeof c === 'string' || typeof c === 'number' ? doc.createTextNode(String(c)) : c);
    }
    return node;
  }
  function el(tag, attrs, kids) {
    const n = doc.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k]; if (v == null || v === false) continue;
      if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else if (k === 'value') n.value = v;
      else if (k === 'checked' || k === 'hidden' || k === 'disabled') n[k] = !!v;
      else if (k[0] === 'o' && k[1] === 'n' && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    return append(n, kids);
  }
  function debounce(fn, ms) {
    let t = null, a = null, s = null;
    const run = () => { t = null; const aa = a, ss = s; a = s = null; fn.apply(ss, aa || []); };
    function w() { a = arguments; s = this; if (t) clearTimeout(t); t = setTimeout(run, ms); }
    w.flush = () => { if (t) { clearTimeout(t); run(); } };
    w.cancel = () => { if (t) { clearTimeout(t); t = null; } a = s = null; };
    return w;
  }

  const ICONS = {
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
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', printer: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v5h5"/>', undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', down: '<path d="M6 9l6 6 6-6"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    alert: '<path d="M12 3.5l9.5 17h-19z"/><path d="M12 10v5M12 18v.01"/>',
    walk: '<circle cx="13" cy="4.5" r="2"/><path d="M9 21l2.5-7 2.5 2.5V21"/><path d="M7 12l2.5-4.5 4 1.5 2 3.5 2.5 1"/><path d="M11.5 14l-1-5"/>',
    bus: '<rect x="5" y="3" width="14" height="15" rx="2.5"/><path d="M5 11h14M8 21v-3M16 21v-3M8.5 14.5v.01M15.5 14.5v.01"/>',
    train: '<rect x="6" y="3" width="12" height="14" rx="3.5"/><path d="M6 10h12M9 21l1.5-4M15 21l-1.5-4M9.5 13.5v.01M14.5 13.5v.01"/>',
    car: '<path d="M3 16.5v-4l2.2-5.5h13.6l2.2 5.5v4z"/><path d="M3 12.5h18"/><circle cx="7.5" cy="16.5" r="1.8"/><circle cx="16.5" cy="16.5" r="1.8"/>',
    plug: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>', home: '<path d="M3 11l9-7 9 7"/><path d="M5.5 9.5V20h13V9.5"/>',
    flame: '<path d="M12 21a6 6 0 0 0 6-6c0-4-3-6.5-4.5-10-1.8 2-2.5 4-2.5 6-1-.8-1.8-1.8-2-3-2 2-3 4.3-3 7a6 6 0 0 0 6 6z"/>',
    sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    sparkle: '<path d="M12 3l1.8 5.6L19.5 10l-5.7 1.6L12 17l-1.8-5.4L4.5 10l5.7-1.4z"/><path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
    save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3"/><rect x="8" y="13" width="8" height="6"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'
  };
  const icon = (name, cls) => { const s = doc.createElement('span'); s.className = 'icon' + (cls ? ' ' + cls : ''); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.leaf}</svg>`; return s; };
  const button = (o = {}) => el('button', { type: 'button', class: `btn${o.kind ? ' btn-' + o.kind : ''}${o.size ? ' btn-' + o.size : ''}${o.class ? ' ' + o.class : ''}`, title: o.title || null, 'aria-label': o.ariaLabel || null, disabled: !!o.disabled, onclick: o.onClick || null, ...(o.attrs || {}) }, [o.icon ? icon(o.icon) : null, o.text ? el('span', { class: 'btn-text', text: o.text }) : null, o.iconAfter ? icon(o.iconAfter) : null]);

  function fieldShell(o, ctrl, cid) {
    const hintId = o.hint ? nextId('hint') : null, errId = nextId('err'), err = el('span', { class: 'field-error', id: errId, role: 'alert', hidden: true });
    return { node: el('div', { class: 'field' + (o.class ? ' ' + o.class : ''), 'data-field': o.key || null }, [el('label', { class: 'field-label', for: cid }, [o.label, o.optional ? el('span', { class: 'field-optional', text: '选填' }) : null]), ctrl, o.hint ? el('span', { class: 'field-hint', id: hintId, text: o.hint }) : null, err]), err, errId, hintId };
  }
  function setFieldError(sh, inp, msg) {
    sh.node.classList.toggle('has-error', !!msg); sh.err.hidden = !msg; sh.err.textContent = msg || ''; inp.setAttribute('aria-invalid', msg ? 'true' : 'false');
    const d = [sh.hintId, msg ? sh.errId : null].filter(Boolean).join(' '); if (d) inp.setAttribute('aria-describedby', d); else inp.removeAttribute('aria-describedby');
  }
  const numberValidator = (o) => (raw) => {
    const lb = o.label || '该项';
    if (raw === '' || raw == null || (typeof raw === 'string' && raw.trim() === '')) return o.optional ? { ok: true, value: null, message: '' } : { ok: false, value: null, message: '请填写' + lb };
    const x = (typeof raw === 'number' || typeof raw === 'string') ? Number(raw) : NaN;
    if (!isFinite(x)) return { ok: false, value: null, message: lb + '需要填写数字' };
    if (isNum(o.min) && x < o.min) return { ok: false, value: x, message: `${lb}不能小于 ${o.min}` };
    if (isNum(o.minExclusive) && x <= o.minExclusive) return { ok: false, value: x, message: `${lb}必须大于 ${o.minExclusive}` };
    if (isNum(o.max) && x > o.max) return { ok: false, value: x, message: `${lb}不能大于 ${o.max}` };
    if (o.integer && Math.floor(x) !== x) return { ok: false, value: x, message: lb + '应为整数' };
    return { ok: true, value: x, message: '' };
  };
  function numberField(o) {
    const id = nextId('f'), val = o.validate || numberValidator(o);
    const inp = el('input', { id, type: 'text', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', class: 'input', placeholder: o.placeholder || null, 'aria-required': o.optional ? null : 'true', disabled: !!o.disabled });
    const sh = fieldShell(o, o.unit ? el('div', { class: 'input-group' }, [inp, el('span', { class: 'input-unit', text: o.unit })]) : inp, id);
    let lastOk = true;
    const setValue = (v) => { inp.value = v == null ? '' : String(isNum(v) ? Math.round(v * 1000) / 1000 : v); setFieldError(sh, inp, ''); lastOk = true; };
    setValue(o.value);
    const notify = o.debounceMs ? debounce((res) => o.onChange(res), o.debounceMs) : (res) => o.onChange(res);
    inp.addEventListener('input', () => {
      const res = val(inp.value); setFieldError(sh, inp, res.ok ? '' : res.message);
      if (!res.ok) { if (notify.cancel) notify.cancel(); o.onChange(res); lastOk = false; } else if (!lastOk) { lastOk = true; o.onChange(res); } else notify(res);
    });
    inp.addEventListener('blur', () => { if (notify.flush) notify.flush(); });
    return { node: sh.node, input: inp, setValue, setError: (m) => setFieldError(sh, inp, m), validate: val };
  }
  const textField = (o) => { const id = nextId('f'), inp = el('input', { id, type: o.type || 'text', class: 'input', value: o.value || '', placeholder: o.placeholder || null, autocomplete: 'off', oninput: () => o.onChange(inp.value) }); return { node: fieldShell(o, o.leadingIcon ? el('div', { class: 'input-group input-search' }, [icon(o.leadingIcon), inp]) : inp, id).node, input: inp }; };
  const selectField = (o) => { const id = nextId('f'), s = el('select', { id, class: 'input select', onchange: () => o.onChange(s.value) }, (o.options || []).map((x) => { const opt = el('option', { value: String(x[0]), text: x[1] }); if (String(x[0]) === String(o.value)) opt.selected = true; return opt; })); return { node: fieldShell(o, s, id).node, select: s, setValue: (v) => { s.value = String(v); } }; };

  function radioGroup(box, items, value, onChange, cls) {
    const btns = [];
    const sync = (v) => { btns.forEach((b) => { const on = b.getAttribute('data-value') === String(v); b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; b.classList.toggle('is-selected', on); }); if (!btns.some((b) => b.tabIndex === 0) && btns[0]) btns[0].tabIndex = 0; };
    items.forEach((it) => {
      const b = it.node; b.setAttribute('role', 'radio'); b.setAttribute('data-value', String(it.value)); b.className = cls + (b.className ? ' ' + b.className : '');
      b.addEventListener('click', () => { if (!b.disabled) { sync(it.value); onChange(it.value); } });
      b.addEventListener('keydown', (e) => {
        const i = btns.indexOf(b), nx = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? btns[(i + 1) % btns.length] : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? btns[(i - 1 + btns.length) % btns.length] : e.key === 'Home' ? btns[0] : e.key === 'End' ? btns[btns.length - 1] : null;
        if (nx) { e.preventDefault(); nx.focus(); nx.click(); }
      });
      btns.push(b); box.appendChild(b);
    });
    sync(value); return { setValue: sync, buttons: btns };
  }
  function segmented(o) {
    const g = el('div', { class: 'segmented' + (o.size ? ' segmented-' + o.size : ''), role: 'radiogroup', 'aria-label': o.label || null, 'aria-labelledby': o.labelledby || null });
    const api = radioGroup(g, o.options.map((x) => ({ value: x[0], node: el('button', { type: 'button' }, [x[2] ? icon(x[2]) : null, el('span', { text: x[1] })]) })), o.value, o.onChange, 'segment');
    if (!o.field) return { node: g, setValue: api.setValue };
    const lid = nextId('lbl'); g.setAttribute('aria-labelledby', lid);
    return { node: el('div', { class: 'field' }, [el('span', { class: 'field-label', id: lid, text: o.field }), g, o.hint ? el('span', { class: 'field-hint', text: o.hint }) : null]), setValue: api.setValue };
  }
  const levelPips = (lv, mx) => el('span', { class: 'pips', 'aria-hidden': 'true' }, Array.from({ length: mx }, (_, i) => el('span', { class: 'pip' + (i < lv ? ' on' : '') })));
  function choiceCards(o) {
    const lid = o.labelId || nextId('lbl'), g = el('div', { class: 'choice-grid', role: 'radiogroup', 'aria-labelledby': lid, 'data-field': o.key || null });
    const api = radioGroup(g, o.options.map((x) => ({ value: x.value, node: el('button', { type: 'button' }, [x.icon ? el('span', { class: 'choice-icon' }, [icon(x.icon)]) : null, el('span', { class: 'choice-text' }, [el('strong', { text: x.title }), x.desc ? el('small', { text: x.desc }) : null]), isNum(x.level) ? levelPips(x.level, x.levelMax || 5) : null, el('span', { class: 'choice-check' }, [icon('check')])]) })), o.value, o.onChange, 'choice');
    return { node: el('div', { class: 'field choice-field' }, [o.label ? el('span', { class: 'field-label', id: lid, text: o.label }) : null, g, o.hint ? el('span', { class: 'field-hint', text: o.hint }) : null]), setValue: api.setValue };
  }
  function stepper(o) {
    const id = nextId('f'), val = o.validate || numberValidator({ label: o.label, min: o.min, max: o.max, integer: true });
    const inp = el('input', { id, type: 'text', inputmode: 'numeric', class: 'input stepper-input', autocomplete: 'off', 'aria-required': 'true' });
    const minus = button({ icon: 'minus', kind: 'ghost', class: 'stepper-btn', ariaLabel: '减少' + o.label }), plus = button({ icon: 'plus', kind: 'ghost', class: 'stepper-btn', ariaLabel: '增加' + o.label });
    const sh = fieldShell(o, el('div', { class: 'stepper' }, [minus, inp, plus, o.unit ? el('span', { class: 'input-unit', text: o.unit }) : null]), id);
    const cur = () => { const x = Number(inp.value); return isFinite(x) && inp.value !== '' ? x : null; };
    const syncB = () => { const x = cur(); minus.disabled = x === null || (isNum(o.min) && x <= o.min); plus.disabled = x === null || (isNum(o.max) && x >= o.max); };
    const commit = () => { const res = val(inp.value); setFieldError(sh, inp, res.ok ? '' : res.message); syncB(); o.onChange(res); };
    const bump = (d) => { let x = cur(); x = x === null ? (isNum(o.min) ? o.min : 0) : Math.round(x) + d; if (isNum(o.min)) x = Math.max(o.min, x); if (isNum(o.max)) x = Math.min(o.max, x); inp.value = String(x); commit(); };
    const setValue = (v) => { inp.value = v == null ? '' : String(v); setFieldError(sh, inp, ''); syncB(); };
    minus.addEventListener('click', () => bump(-1)); plus.addEventListener('click', () => bump(1)); inp.addEventListener('input', commit);
    inp.addEventListener('keydown', (e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); bump(e.key === 'ArrowUp' ? 1 : -1); } });
    setValue(o.value); return { node: sh.node, input: inp, setValue };
  }

  /** 滑杆：拖动时回调 onInput(值, false)，松开或键盘提交后回调 onInput(值, true)；format(值) 给出可读数值并写入 aria-valuetext。ticks 为 [值, 文案]，tickButtons 时可点刻度跳到该值 */
  function slider(o) {
    const id = nextId('f'), fmtV = o.format || ((v) => String(v)), min = Number(o.min), max = Number(o.max);
    const inp = el('input', { id, type: 'range', class: 'range', min, max, step: o.step || 1 });
    const out = el('output', { class: 'range-value', for: id, 'aria-hidden': 'true' });
    const ticks = o.ticks ? el('div', { class: 'range-ticks' + (o.tickButtons ? ' is-buttons' : ''), 'aria-hidden': o.tickButtons ? null : 'true' }, o.ticks.map(([v, label]) => (o.tickButtons
      ? el('button', { type: 'button', class: 'range-tick', tabindex: '-1', 'data-value': String(v), text: label, onclick: () => { set(v); emit(true); } })
      : el('span', { class: 'range-tick', text: label })))) : null;
    const sh = fieldShell({ ...o, class: 'range-field' + (o.class ? ' ' + o.class : '') }, el('div', { class: 'range-wrap' }, [inp, ticks]), id);
    sh.node.querySelector('.field-label').after(out);
    if (sh.hintId) inp.setAttribute('aria-describedby', sh.hintId);
    const sync = () => {
      const v = Number(inp.value), t = fmtV(v);
      out.textContent = t; inp.setAttribute('aria-valuetext', t);
      inp.style.setProperty('--fill', (max > min ? (v - min) / (max - min) * 100 : 0).toFixed(2) + '%');
      if (ticks && o.tickButtons) [...ticks.children].forEach((b) => b.classList.toggle('is-current', Number(b.getAttribute('data-value')) === v));
    };
    const emit = (final) => o.onInput(Number(inp.value), final);
    const set = (v) => { inp.value = String(v); sync(); };
    inp.addEventListener('input', () => { sync(); emit(false); });
    inp.addEventListener('change', () => { sync(); emit(true); });
    set(o.value);
    return { node: sh.node, input: inp, setValue: set, refresh: sync };
  }

  const section = (o, kids) => el('details', { class: 'section' + (o.class ? ' ' + o.class : ''), open: o.open || null, 'data-section': o.id || null }, [el('summary', { class: 'section-summary' }, [o.icon ? el('span', { class: 'section-icon' }, [icon(o.icon)]) : null, el('span', { class: 'section-title' }, [el('strong', { text: o.title }), o.sub ? el('small', { text: o.sub }) : null]), el('span', { class: 'section-chevron' }, [icon('down')])]), el('div', { class: 'section-body' }, kids)]);
  const disclosure = (title, ic, kids, open) => el('details', { class: 'disclosure', open: open || null }, [el('summary', null, [icon(ic || 'layers'), el('span', { text: title }), el('span', { class: 'section-chevron' }, [icon('down')])]), el('div', { class: 'disclosure-body' }, kids)]);
  const card = (o, kids) => el('section', { class: 'card' + (o && o.class ? ' ' + o.class : '') }, [o && o.title ? el('div', { class: 'card-head' }, [o.icon ? el('span', { class: 'card-icon' }, [icon(o.icon)]) : null, el('div', null, [el('h3', { text: o.title }), o.sub ? el('p', { class: 'card-sub', text: o.sub }) : null]), o.aside || null]) : null, ...(kids || [])]);
  const kpiGrid = (items) => el('div', { class: 'kpi-grid' }, items.map((it) => el('div', { class: 'kpi' + (it.tone ? ' tone-' + it.tone : '') }, [el('span', { class: 'kpi-k', text: it.k }), el('strong', { class: 'kpi-v', text: it.v }), it.u ? el('span', { class: 'kpi-u', text: it.u }) : null])));
  const dataTable = (headers, rows, o = {}) => el('div', { class: 'table-wrap' + (o.wrapClass ? ' ' + o.wrapClass : ''), tabindex: o.focusable === false ? null : '0', role: 'region', 'aria-label': o.caption || o.label || '数据表' }, [el('table', { class: 'table' + (o.class ? ' ' + o.class : '') }, [o.caption ? el('caption', { text: o.caption }) : null, el('thead', null, [el('tr', null, headers.map((h) => el('th', { class: h.num ? 'num' : null, scope: 'col', text: h.label })))]), el('tbody', null, rows.map((r) => el('tr', { class: r.cls || null }, (r.cells || r).map((c, i) => { const cl = headers[i] && headers[i].num ? 'num' : null; return c && c.nodeType ? el('td', { class: cl, 'data-label': headers[i] && headers[i].label }, [c]) : el('td', { class: cl, 'data-label': headers[i] && headers[i].label, text: c == null ? '—' : String(c) }); }))))])]);
  const BADGE = { high: '高', medium: '中', low: '低', missing: '未查到' };
  const badge = (c) => el('span', { class: 'badge badge-' + c, text: BADGE[c] || c });
  const notice = (kind, title, body) => { const items = Array.isArray(body) ? body : null; return items && !items.length ? null : el('div', { class: 'notice notice-' + kind, role: kind === 'bad' ? 'alert' : null }, [el('span', { class: 'notice-icon' }, [icon(kind === 'ok' ? 'check' : kind === 'info' ? 'info' : 'alert')]), el('div', { class: 'notice-body' }, [title ? el('strong', { text: title }) : null, items ? el('ul', null, items.map((t) => el('li', { text: t }))) : body ? el('p', { text: body }) : null])]); };
  const bars = (items, o = {}) => el('div', { class: 'bars' }, items.map((it) => { const w = Math.max(0, Math.min(100, (it.share || 0) * 100)), vt = it.valueText || fmt(it.value, 3); return el('div', { class: 'bar-row' }, [el('div', { class: 'bar-label' }, [el('span', { text: it.label }), el('strong', { text: vt })]), el('div', { class: 'bar-track', role: 'img', 'aria-label': `${it.label} ${vt}${o.showShare === false ? '' : '，占 ' + pct(it.share)}` }, [el('div', { class: 'bar-fill ' + (it.cls || ''), style: `width:${w.toFixed(2)}%` })]), o.showShare === false ? null : el('span', { class: 'bar-share', text: pct(it.share) })]); }));
  function stackedBar(items, label) {
    const tot = items.reduce((s, it) => s + Math.max(0, it.value || 0), 0), bar = el('div', { class: 'stack', role: 'img', 'aria-label': label || '构成' }), leg = el('ul', { class: 'stack-legend' });
    items.forEach((it) => { const sh = tot > 0 ? Math.max(0, it.value || 0) / tot : 0; bar.appendChild(el('span', { class: 'stack-seg ' + (it.cls || ''), style: `width:${(sh * 100).toFixed(2)}%`, title: `${it.label} ${fmt(it.value, 3)}（${pct(sh)}）` })); leg.appendChild(el('li', null, [el('span', { class: 'dot ' + (it.cls || '') }), el('span', { text: it.label }), el('strong', { text: pct(sh) })])); });
    return el('div', { class: 'stack-wrap' }, [bar, leg]);
  }
  /** getTarget：返回结果区节点的函数；按钮只在窄屏（结果排在长表单之后）显示 */
  const jumpButton = (getTarget) => button({ text: '查看结果', icon: 'down', kind: 'ghost', class: 'jump-result', attrs: { 'data-role': 'jump-result' }, onClick: () => { const t = getTarget(); if (!t) return; t.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' }); t.focus({ preventScroll: true }); } });
  const emptyState = (text, ic) => el('div', { class: 'empty' }, [icon(ic || 'info'), el('p', { text })]);

  const EARTH_LAND = '<path d="M14 9c3-2 7-2 9 1 1 2-1 3-3 3s-3 2-2 4-1 4-3 3-3-3-2-5-2-4 1-6z"/><path d="M26 22c2-1 5 0 5 2s-2 4-4 5-3-1-3-3 0-3 2-4z"/><path d="M9 21c1 0 3 1 3 3s-1 4-2 4-2-2-2-4 0-3 1-3z"/>';
  function earthSvg(frac, size) {
    const id = nextId('clip'), f = Math.max(0, Math.min(1, frac)), s = doc.createElement('span');
    s.className = 'earth' + (f < 1 ? ' earth-partial' : '');
    s.innerHTML = `<svg viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true"><defs><clipPath id="${id}"><rect x="0" y="0" width="${(40 * f).toFixed(2)}" height="40"/></clipPath></defs>${f < 1 ? '<circle cx="20" cy="20" r="17.5" class="earth-ghost"/>' : ''}<g clip-path="url(#${id})"><circle cx="20" cy="20" r="17.5" class="earth-ocean"/><g class="earth-land">${EARTH_LAND}</g><circle cx="20" cy="20" r="17.5" class="earth-rim"/></g></svg>`;
    return s;
  }
  function planetsGraphic(n, o = {}) {
    const sz = o.size || 40, cap = o.cap || 6, w = el('div', { class: 'planets' + (o.class ? ' ' + o.class : ''), role: 'img', 'aria-label': `约 ${fmt(n, 2)} 个地球` });
    if (!isNum(n) || n <= 0) return w;
    const whole = Math.floor(n), part = n - whole; let drawn = 0;
    for (let i = 0; i < whole && drawn < cap; i++, drawn++) w.appendChild(earthSvg(1, sz));
    if (drawn < cap && part > 0.005) w.appendChild(earthSvg(part, sz));
    if (n > cap) w.appendChild(el('span', { class: 'planets-more', text: '×' + fmt(n, 1) }));
    return w;
  }
  function countUp(node, to, digits, ms = 1200) {
    const fin = fmt(to, digits); if (!isNum(to) || reducedMotion() || !root.requestAnimationFrame) { node.textContent = fin; return; }
    let start = null; node.textContent = fmt(0, digits);
    const frame = (t) => { if (start === null) start = t; const k = Math.min(1, (t - start) / ms); node.textContent = k >= 1 ? fin : fmt(to * (1 - Math.pow(1 - k, 3)), digits); if (k < 1) root.requestAnimationFrame(frame); };
    root.requestAnimationFrame(frame); setTimeout(() => { node.textContent = fin; }, ms + 200);
  }
  const flash = (n) => { if (n && !reducedMotion()) { n.classList.remove('flash'); void n.offsetWidth; n.classList.add('flash'); } };
  function toast(msg, o = {}) {
    const reg = doc.getElementById('toast-region'); if (!reg) return null;
    if (o.id) { const old = reg.querySelector(`[data-toast-id="${o.id}"]`); if (old) old.remove(); }
    let timer = null;
    const node = el('div', { class: 'toast toast-' + (o.kind || 'info'), role: 'status', 'data-toast-id': o.id || null }, [el('span', { class: 'toast-icon' }, [icon(o.kind === 'warn' ? 'alert' : o.kind === 'ok' ? 'check' : 'info')]), el('span', { class: 'toast-text', text: msg })]);
    const close = () => { if (timer) clearTimeout(timer); node.remove(); };
    if (o.action) node.appendChild(button({ text: o.action.label, icon: o.action.icon || 'undo', kind: 'link', class: 'toast-action', onClick: () => { close(); o.action.run(); } }));
    node.appendChild(button({ icon: 'plus', kind: 'ghost', class: 'toast-close', ariaLabel: '关闭通知', onClick: close }));
    while (reg.children.length >= 3) reg.firstChild.remove();
    reg.appendChild(node); timer = setTimeout(close, o.timeout || (o.action ? 7000 : 4000)); return { close, node };
  }
  EF.ui = { el, append, clear, isNum, fmt, pct, signed, debounce, reducedMotion, nextId, icon, ICONS, button, numberValidator, numberField, textField, selectField, segmented, choiceCards, stepper, slider, levelPips, section, disclosure, card, kpiGrid, dataTable, badge, notice, bars, stackedBar, jumpButton, emptyState, planetsGraphic, countUp, flash, toast };
}(typeof window !== 'undefined' ? window : this));
