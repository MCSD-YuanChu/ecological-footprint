'use strict';
// 浏览器验证：通过 Chromium DevTools 协议走完六个页面的关键路径，记录脚本异常与 console.error。
const fs = require('node:fs');
const assert = require('node:assert');
const nodePath = require('node:path');
const OUT = process.env.EF_OUT || nodePath.join(__dirname, '..', 'screenshots');
const REPORT = process.env.EF_REPORT || (OUT + '/browser-report.json');
const BASE = process.env.EF_BASE || 'http://127.0.0.1:8765/index.html';
const PARAMS_VERSION = '2026.12.15.2';
const APP_VERSION = '2026.12.16.8';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function connect() {
  let targets;
  for (let i = 0; i < 30; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${process.env.EF_DEBUG_PORT || 9222}/json`)).json(); break; }
    catch (e) { await sleep(100); }
  }
  assert.ok(targets, 'Chromium DevTools 未启动');
  const target = targets.find((t) => t.type === 'page');
  assert.ok(target, '没有可用的页面 target');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
  return ws;
}

const HELPERS = `window.__efTest = {
  label(node) { const l = node.querySelector(':scope > .field-label'); return l ? (l.childNodes[0] ? l.childNodes[0].textContent : l.textContent).trim() : ''; },
  fieldNode(label, scope) { const root = scope ? document.querySelector(scope) : document.querySelector('.page:not([hidden])'); const f = [...root.querySelectorAll('.field')].find((x) => this.label(x) === label && x.offsetParent !== null) || [...root.querySelectorAll('.field')].find((x) => this.label(x) === label); if (!f) throw new Error('找不到字段：' + label); return f; },
  field(label, scope) { const f = this.fieldNode(label, scope); const c = f.querySelector('input,select'); if (!c) throw new Error('字段没有输入框：' + label); return c; },
  set(label, value, scope) { const el = this.field(label, scope); el.value = String(value); el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); if (el.tagName !== 'SELECT') el.dispatchEvent(new Event('blur')); return el.value; },
  choose(label, value, scope) { const f = this.fieldNode(label, scope); const b = f.querySelector('[role=radio][data-value="' + value + '"]'); if (!b) throw new Error('找不到选项：' + label + ' = ' + value); b.click(); return b.getAttribute('aria-checked'); },
  chosen(label, scope) { const b = this.fieldNode(label, scope).querySelector('[role=radio][aria-checked=true]'); return b ? b.getAttribute('data-value') : null; },
  btn(text, scope) { const root = scope ? document.querySelector(scope) : document; const b = [...root.querySelectorAll('button')].find((x) => x.textContent.trim() === text && !x.closest('[hidden]')); if (!b) throw new Error('找不到按钮：' + text); return b; },
  click(text, scope) { this.btn(text, scope).click(); return true; },
  role(name) { const b = document.querySelector('[data-role="' + name + '"]'); if (!b) throw new Error('找不到控件：' + name); return b; },
  text(selector) { const n = document.querySelector(selector); if (!n) throw new Error('找不到：' + selector); return n.innerText; },
  metric(name) { const n = document.querySelector('#tab-classroom [data-metric="' + name + '"]'); return n ? parseFloat(n.textContent) : null; },
  kpi(selector) { return Number(document.querySelector(selector + ' .kpi-v').textContent); },
  closeToasts() { document.querySelectorAll('.toast').forEach((t) => t.remove()); return true; },
  overflow() { return { vw: window.innerWidth, sw: document.documentElement.scrollWidth }; },
  async download(trigger) {
    window.__download = null;
    const oldClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__download = { name: this.download, href: this.href }; } else { oldClick.call(this); } };
    try { trigger(); } finally { HTMLAnchorElement.prototype.click = oldClick; }
    if (!window.__download) return null;
    const data = await (await fetch(window.__download.href)).json();
    return { name: window.__download.name, data };
  }
}; true`;

async function main() {
  const ws = await connect();
  let seq = 0;
  const pending = new Map();
  const errors = [];
  const report = { url: BASE, checks: [], screenshots: [], errors };
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id) {
      const item = pending.get(msg.id);
      if (item) { pending.delete(msg.id); msg.error ? item.reject(new Error(JSON.stringify(msg.error))) : item.resolve(msg.result); }
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') { errors.push({ type: 'exception', text: msg.params.exceptionDetails.text, detail: msg.params.exceptionDetails.exception && msg.params.exceptionDetails.exception.description }); }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') { errors.push({ type: 'console.error', text: msg.params.args.map((a) => a.value || a.description).join(' ') }); }
  });
  function send(method, params) {
    return new Promise((resolve, reject) => { const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params: params || {} })); });
  }
  async function evaluate(expression) {
    const out = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (out.exceptionDetails) { throw new Error(out.exceptionDetails.exception ? out.exceptionDetails.exception.description : out.exceptionDetails.text); }
    return out.result.value;
  }
  async function shot(name) {
    await evaluate('window.__efTest ? __efTest.closeToasts() : true');
    await sleep(120);
    const image = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
    const path = OUT + '/' + name + '.png';
    fs.writeFileSync(path, Buffer.from(image.data, 'base64'));
    report.screenshots.push(path);
  }
  async function viewport(width, height, mobile) { await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: !!mobile }); await sleep(250); }
  async function load(hash, { clear } = {}) {
    if (clear) { await evaluate('try { localStorage.clear(); } catch (e) {} true'); }
    await send('Page.navigate', { url: 'about:blank' });
    await sleep(200);
    await send('Page.navigate', { url: BASE + (hash || '') });
    await sleep(900);
    await evaluate(HELPERS);
  }
  async function go(tab) { await evaluate('location.hash = "#/' + tab + '"; true'); await sleep(350); }
  function pass(name, evidence) { report.checks.push({ name, status: 'pass', evidence }); }

  try {
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Network.setCacheDisabled', { cacheDisabled: true });
    await viewport(1440, 1000);
    await send('Page.navigate', { url: BASE });
    await sleep(600);
    await load('#/classroom', { clear: true });

    // 1. 外壳：标签、键盘与 hash 路由
    const nav = await evaluate(`({ tabs: [...document.querySelectorAll('[role=tab]')].map((t) => t.textContent.trim()), selected: document.querySelector('[role=tab][aria-selected=true]').id, panels: document.querySelectorAll('[role=tabpanel]').length, hash: location.hash, appVersion: document.getElementById('app-version').textContent, paramsVersion: document.getElementById('version2').textContent, footer: document.querySelector('.app-footer').innerText, repo: document.querySelector('.app-footer a[href=\"https://github.com/bin-bash-dev/ecological-footprint\"]').href, author: document.querySelector('.app-footer a[href=\"https://github.com/bin-bash-dev\"]').href })`);
    assert.ok(nav.footer.includes('作者：bin-bash-dev') && nav.footer.includes('github.com/bin-bash-dev/ecological-footprint'));
    assert.strictEqual(nav.repo, 'https://github.com/bin-bash-dev/ecological-footprint');
    assert.strictEqual(nav.author, 'https://github.com/bin-bash-dev');
    assert.deepStrictEqual(nav.tabs, ['高中课堂版', '个人研究版', '区域', '算例复现', '参数库', '说明']);
    assert.strictEqual(nav.selected, 'tab-btn-classroom');
    assert.strictEqual(nav.panels, 6);
    assert.strictEqual(nav.hash, '#/classroom');
    assert.strictEqual(nav.appVersion, APP_VERSION);
    assert.strictEqual(nav.paramsVersion, PARAMS_VERSION);
    const keys = await evaluate(`(async () => {
      const k = (key) => { document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); return new Promise((r) => setTimeout(r, 120)); };
      document.getElementById('tab-btn-classroom').focus();
      await k('ArrowRight'); const a = [location.hash, document.activeElement.id, document.getElementById('tab-personal').hidden];
      await k('End'); const b = [location.hash, document.activeElement.id];
      await k('Home'); const c = [location.hash, document.activeElement.id, document.getElementById('tab-classroom').hidden];
      return { a, b, c };
    })()`);
    assert.deepStrictEqual(keys.a, ['#/personal', 'tab-btn-personal', false]);
    assert.deepStrictEqual(keys.b, ['#/about', 'tab-btn-about']);
    assert.deepStrictEqual(keys.c, ['#/classroom', 'tab-btn-classroom', false]);
    await go('params');
    assert.strictEqual(await evaluate(`document.querySelector('[role=tab][aria-selected=true]').id`), 'tab-btn-params');
    await go('classroom');
    pass('外壳：六个页面标签、方向键与 hash 路由', { tabs: nav.tabs.length, keyboard: keys });

    // 2. 学生向导：开场 → 四步 → 揭晓 → 结果；揭晓前不泄露结果
    await shot('00a-classroom-intro');
    const intro = await evaluate(`({ text: __efTest.text('#tab-classroom'), metrics: document.querySelectorAll('#tab-classroom [data-metric]').length })`);
    assert.ok(intro.text.includes('我的一天，需要多少生态空间？'));
    assert.strictEqual(intro.metrics, 0, '开场页不应出现结果数值');
    const earlyExport = await evaluate(`__efTest.download(() => document.getElementById('btn-export').click()).then((d) => ({ d, toast: document.querySelector('.toast') ? document.querySelector('.toast').innerText : '' }))`);
    assert.strictEqual(earlyExport.d, null, '揭晓前不应导出课堂结果');
    assert.ok(earlyExport.toast.includes('完成学生向导'));
    await evaluate(`__efTest.role('wizard-start').click(); true`); await sleep(300);
    assert.strictEqual(await evaluate(`document.querySelector('.step-card').dataset.step`), 'food');
    assert.strictEqual(await evaluate(`__efTest.chosen('畜肉（猪牛羊）多久吃一次？')`), '1');
    const foodRefText = await evaluate(`document.querySelector('.step-card').textContent`);
    assert.ok(foodRefText.includes('2024 年全国居民人均肉类 38.1 千克/年'), '食物选项应写明肉类全国人均参考量');
    assert.ok(foodRefText.includes('2024 年全国居民人均禽、鱼、蛋、奶合计 54.3 千克/年'), '禽鱼蛋奶应写明全国人均参考量');
    assert.ok(foodRefText.includes('2024 年全国居民人均主食、蔬果和油糖合计 305.4 千克/年'), '主食蔬果应写明全国人均参考量');
    await evaluate(`__efTest.set('食物默认参照人群', 'rural'); true`); await sleep(300);
    const ruralRefText = await evaluate(`document.querySelector('.step-card').textContent`);
    assert.ok(ruralRefText.includes('2024 年农村居民人均肉类 38.6 千克/年'), '切换参照人群后上方文案应改为农村居民量');
    assert.ok(ruralRefText.includes('0.4 倍，约 15.4 千克/年'), '切换参照人群后档位文案应按农村居民基线重算');
    assert.ok(ruralRefText.includes('2024 年农村居民人均禽、鱼、蛋、奶合计 48.1 千克/年'), '切换后禽鱼蛋奶提示应同步');
    assert.ok(!ruralRefText.includes('全国居民 38.1、城镇居民 37.9、农村居民 38.6 千克/年'), '切换后不应仍显示三地并列的旧文案');
    await evaluate(`__efTest.set('食物默认参照人群', 'national'); true`); await sleep(300);
    await shot('00b-classroom-step');
    await evaluate(`__efTest.role('wizard-next').click(); true`); await sleep(250);
    const commuteRefText = await evaluate(`document.querySelector('.step-card').textContent`);
    assert.ok(commuteRefText.includes('42.47 gCO₂/人公里'), '公交选项应写明单位排放量');
    assert.ok(commuteRefText.includes('30.48 gCO₂/人公里'), '轨道选项应写明单位排放量');
    assert.ok(commuteRefText.includes('173.7 gCO₂/公里'), '汽油车选项应写明单位排放量');
    assert.ok(commuteRefText.includes('84.9 gCO₂/公里'), '纯电车选项应写明单位排放量');
    await evaluate(`__efTest.set('单程距离', '500'); true`); await sleep(150);
    const invalid = await evaluate(`({ next: __efTest.role('wizard-next').disabled, msg: __efTest.fieldNode('单程距离').querySelector('.field-error').textContent, aria: __efTest.field('单程距离').getAttribute('aria-invalid') })`);
    assert.deepStrictEqual(invalid, { next: true, msg: '单程距离应在 0—100 公里之间', aria: 'true' });
    await evaluate(`__efTest.set('单程距离', '3'); true`); await sleep(150);
    assert.strictEqual(await evaluate(`__efTest.role('wizard-next').disabled`), false);
    await evaluate(`__efTest.choose('主要通勤方式', 'gasoline'); true`); await sleep(100);
    assert.strictEqual(await evaluate(`__efTest.fieldNode('小汽车同乘人数（含你）').hidden`), false, '小汽车通勤应显示同乘人数');
    await evaluate(`__efTest.choose('主要通勤方式', 'walk'); true`); await sleep(100);
    assert.strictEqual(await evaluate(`document.querySelector('[data-field=occupants]').hidden`), true);
    await evaluate(`__efTest.role('wizard-next').click(); true`); await sleep(250);
    const energyRefText = await evaluate(`document.querySelector('.step-card').textContent`);
    assert.ok(energyRefText.includes('2023 年全国居民人均生活用电 997 kWh/年'), '用电提示应写明全国人均参考量');
    assert.ok(energyRefText.includes('2023 年全国居民人均生活天然气 43.4 m³/年'), '天然气提示应写明全国人均参考量');
    assert.ok(energyRefText.includes('2023 年全国居民人均生活液化石油气 17.3 kg/年'), '液化石油气提示应写明全国人均参考量');
    assert.ok(energyRefText.includes('2023 年全国居民人均生活用煤 31 kg/年'), '煤炭提示应写明全国人均参考量');
    await evaluate(`__efTest.role('wizard-next').click(); true`); await sleep(250);
    assert.strictEqual(await evaluate(`document.querySelector('.step-card').dataset.step`), 'travel');
    const beforeReveal = await evaluate(`({ metrics: document.querySelectorAll('#tab-classroom [data-metric]').length, exportTitle: document.getElementById('btn-export').title })`);
    assert.strictEqual(beforeReveal.metrics, 0, '四步答完前不应渲染结果');
    assert.ok(beforeReveal.exportTitle.includes('完成向导'));
    await evaluate(`__efTest.role('wizard-skip').click(); true`); await sleep(1900);
    const reveal = await evaluate(`({ planets: __efTest.metric('planets'), direct: __efTest.metric('direct'), earths: document.querySelectorAll('.reveal .earth').length })`);
    assert.deepStrictEqual(reveal, { planets: 0.55, direct: 0.82, earths: 1 });
    await shot('00c-classroom-reveal');
    await evaluate(`__efTest.role('reveal-continue').click(); true`); await sleep(400);
    const results = await evaluate(`({ direct: __efTest.metric('direct'), planets: __efTest.metric('planets'), reference: __efTest.metric('reference-total'), chips: document.querySelectorAll('.answer-chips .chip').length, sources: document.querySelectorAll('#classroom-result .source-card').length, actions: [...document.querySelectorAll('#classroom-result .action-card')].map((x) => x.dataset.card) })`);
    assert.deepStrictEqual(results, { direct: 0.82, planets: 0.55, reference: 3.57, chips: 4, sources: 7, actions: ['meat'] });
    await shot('00-classroom-default');
    const lowPlanets = await evaluate(`(() => { const K = window.EF.classroom; const low = Object.assign({}, K.DEFAULTS, { meat: 0, animal: 0, plant: 0.6, distanceKm: 0, schoolDays: 0, monthlyKWh: 0, householdSize: 1, homeNights: 0, monthlyGasM3: 0, annualLpgKg: 0, annualCoalKg: 0, longTrips: 0 }); return K.calculate(low).planets; })()`);
    assert.ok(lowPlanets < 1, '全选最低应低于 1 个地球当量，实际 ' + lowPlanets);
    assert.ok((await evaluate(`__efTest.text('#classroom-result')`)).includes('没有算的部分（不估算）'));
    pass('学生向导：开场、校验、揭晓与结果（揭晓前不泄露数值）', { reveal, results, lowPlanets });

    // 3. 向导结果里应用有限行动并撤销，切换到教师面板后输入保持
    await evaluate(`document.querySelector('.action-card [data-action="meat"]').click(); true`); await sleep(400);
    const afterMeat = await evaluate(`({ direct: __efTest.metric('direct'), actions: [...document.querySelectorAll('#classroom-result .action-card')].map((x) => x.dataset.card), toast: document.querySelector('.toast:last-of-type').innerText })`);
    assert.ok(afterMeat.direct < 0.82);
    assert.deepStrictEqual(afterMeat.actions, [], '畜肉降档后不应再出现畜肉或节电行动');
    assert.ok(afterMeat.toast.includes('已应用'));
    await evaluate(`__efTest.click('撤销', '.toast:last-of-type'); true`); await sleep(400);
    assert.strictEqual(await evaluate(`__efTest.metric('direct')`), 0.82, '撤销后回到原值');
    await evaluate(`document.querySelector('.action-card [data-action="meat"]').click(); true`); await sleep(500);
    await load('#/classroom');
    const reloaded = await evaluate(`({ phase: document.getElementById('classroom-body').dataset.phase, direct: __efTest.metric('direct') })`);
    assert.strictEqual(reloaded.phase, 'results', '已揭晓的向导刷新后直接回到结果页');
    assert.ok(reloaded.direct < 0.82, '刷新后保留已应用的行动');
    await evaluate(`document.querySelector('.cr-bar [data-value=dashboard]').click(); true`); await sleep(400);
    assert.strictEqual(await evaluate(`__efTest.field('畜肉食用频率').value`), '0.4', '切换模式后输入保持');
    const dashRefText = await evaluate(`document.querySelector('#tab-classroom').textContent`);
    assert.ok(dashRefText.includes('2024 年全国居民人均禽、鱼、蛋、奶合计 54.3 千克/年'), '教师面板的禽鱼蛋奶提示应写明全国人均参考量');
    assert.ok(!dashRefText.includes('补充：'), '教师面板不应再有独立的“补充：”分区');
    const dashboardGroups = await evaluate(`(() => { const root = document.querySelector('#tab-classroom .split-form'); const top = [...root.querySelectorAll(':scope > details.section')]; return { titles: top.map((s) => s.querySelector(':scope > summary .section-title strong').textContent), ids: top.map((s) => s.dataset.section), extraDetails: root.querySelectorAll('details:not(.section)').length }; })()`);
    assert.deepStrictEqual(dashboardGroups.titles, ['饮食', '交通出行', '家庭能源', '统计边界']);
    assert.deepStrictEqual(dashboardGroups.ids, ['food', 'commute', 'energy', 'boundary']);
    assert.strictEqual(dashboardGroups.extraDetails, 0, '教师面板不应再有折叠区');
    const mergedLabels = ['禽、鱼、蛋、奶合计', '主食、蔬果和油糖合计', '食物默认参照人群', '假期主要交通方式', '每年长途往返次数', '每次往返距离', '每月管道天然气', '每年液化石油气', '每年生活用煤'];
    const mergedVisible = await evaluate(`${JSON.stringify(mergedLabels)}.every((k) => __efTest.fieldNode(k).offsetParent !== null)`);
    assert.ok(mergedVisible, '合并后的字段应直接可见，不需展开折叠');
    await evaluate(`__efTest.click('恢复全国参考示例'); true`); await sleep(300);
    assert.strictEqual(await evaluate(`__efTest.field('畜肉食用频率').value`), '1');
    // 4a. 教师面板逐项把可填项调到最低：全选最低不得超过 1 个地球
    await evaluate(`(() => {
      const t = __efTest;
      [['单程距离','0'],['每年上学天数','0'],['小汽车同乘人数（含你）','1'],['家庭月用电量','0'],['共同居住人数','1'],['每周在家住几晚','0'],['每月管道天然气','0'],['每年液化石油气','0'],['每年生活用煤','0'],['每年长途往返次数','0'],['每次往返距离','0'],['畜肉食用频率','0'],['禽、鱼、蛋、奶合计','0'],['主食、蔬果和油糖合计','0.6'],].forEach(([k,v]) => t.set(k,v));
      return true;
    })()`); await sleep(500);
    const lowUi = await evaluate(`__efTest.metric('planets')`);
    assert.ok(lowUi < 1, '教师面板逐项选最低应低于 1 个地球，实际 ' + lowUi);
    await evaluate(`__efTest.click('恢复全国参考示例'); true`); await sleep(300);
    pass('有限行动的应用、撤销与模式切换', { after_meat_direct: afterMeat.direct, remaining_actions: afterMeat.actions });

    // 4. 教师面板：双账、扩展数据、方案表与有限行动（原第 1 条路径）
    const planetsBefore = await evaluate(`__efTest.metric('planets')`);
    const directBefore = await evaluate(`__efTest.metric('direct')`);
    const scenarioRows = await evaluate(`[...document.querySelectorAll('#classroom-result .scenario-table tbody tr')].slice(1).map((row) => ({ direct: row.cells[1].textContent }))`);
    assert.ok(scenarioRows.length >= 1);
    scenarioRows.forEach((row, i) => { assert.ok(Number(row.direct) > 0, '方案行应显示可复算数值：' + i + ' ' + JSON.stringify(row)); });
    const fit = await evaluate(`(() => { const box = document.querySelector('#classroom-result .scenario-scroll'); return { client: box.clientWidth, scroll: box.scrollWidth }; })()`);
    assert.ok(fit.scroll <= fit.client + 1, '桌面端方案表不应横向截断：' + JSON.stringify(fit));
    await evaluate(`__efTest.set('每年长途往返次数', 2); __efTest.set('假期主要交通方式', 'air'); true`); await sleep(300);
    const directTravel = await evaluate(`__efTest.metric('direct')`);
    assert.ok(directTravel > directBefore, '假期长途出行应提高直接足迹');
    assert.ok((await evaluate(`__efTest.text('#classroom-result')`)).includes('长途出行在适合铁路时改乘高铁'));
    await evaluate(`__efTest.set('主要通勤方式', 'gasoline'); true`); await sleep(300);
    const planetsCar = await evaluate(`__efTest.metric('planets')`);
    assert.ok(planetsCar > planetsBefore, '小汽车通勤应提高地球数');
    assert.ok((await evaluate(`__efTest.text('#classroom-result')`)).includes('上学改乘公交'));
    const directCar = await evaluate(`__efTest.metric('direct')`);
    await evaluate(`document.querySelector('#classroom-result [data-action="commute"]').click(); true`); await sleep(400);
    assert.strictEqual(await evaluate(`__efTest.field('主要通勤方式').value`), 'bus');
    const directBus = await evaluate(`__efTest.metric('direct')`);
    assert.ok(directBus < directCar, '有限行动应用后直接足迹应下降');
    await evaluate(`__efTest.click('撤销', '.toast:last-of-type'); true`); await sleep(400);
    assert.strictEqual(await evaluate(`__efTest.field('主要通勤方式').value`), 'gasoline');
    await evaluate(`document.querySelectorAll('#classroom-result details').forEach((x) => { x.open = true; }); true`);
    assert.ok((await evaluate(`__efTest.text('#classroom-result')`)).includes('年往返距离 = 3 × 2 × 200 = 1200 公里'));
    await evaluate(`__efTest.set('单程距离', 'abc'); true`); await sleep(250);
    const stale = await evaluate(`({ banner: __efTest.text('#classroom-result').includes('结果未更新'), disabled: [...document.querySelectorAll('#classroom-result [data-action]')].every((b) => b.disabled), direct: __efTest.metric('direct') })`);
    assert.deepStrictEqual(stale, { banner: true, disabled: true, direct: directCar });
    await evaluate(`__efTest.set('单程距离', '3'); true`); await sleep(250);
    pass('教师面板：双账、扩展数据、方案对比、行动撤销与无效输入保护', { default_planets: planetsBefore, low_ui_planets: lowUi, car_planets: planetsCar, direct_travel_added: Number((directTravel - directBefore).toFixed(4)), action: 'gasoline → bus → 撤销', stale_keeps: directCar });
    await evaluate(`__efTest.click('恢复全国参考示例'); true`); await sleep(300);
    await evaluate(`document.querySelector('#classroom-result .scenario-panel').scrollIntoView({ block: 'start' }); window.scrollTo(0, 0); true`);
    await shot('00-classroom-scenarios');

    // 5a. 教师面板已有结果时切回未揭晓的学生向导：不得泄露、导出或打印课堂结果
    await evaluate(`document.querySelector('.cr-bar [data-value=wizard]').click(); true`); await sleep(300);
    const leakCheck = await evaluate(`__efTest.download(() => document.getElementById('btn-export').click()).then((d) => { window.__printed = 0; window.print = () => { window.__printed += 1; }; document.getElementById('print-area').textContent = ''; document.getElementById('btn-print').click(); return { phase: document.getElementById('classroom-body').dataset.phase, metrics: document.querySelectorAll('#tab-classroom [data-metric]').length, exported: d, printed: window.__printed, printText: document.getElementById('print-area').innerText }; })`);
    assert.deepStrictEqual(leakCheck, { phase: 'intro', metrics: 0, exported: null, printed: 0, printText: '' }, '未揭晓的向导不应泄露教师面板结果');
    await evaluate(`document.querySelector('.cr-bar [data-value=dashboard]').click(); true`); await sleep(300);
    pass('切回未揭晓的学生向导时不泄露、不导出、不打印课堂结果', leakCheck);

    // 5. 来源卡、导出与打印（原第 2 条路径）
    const sources = await evaluate(`[...document.querySelectorAll('#classroom-result .source-card')].map((x) => x.textContent)`);
    assert.strictEqual(sources.length, 7);
    assert.ok(sources.some((x) => x.includes('表 6-4') && x.includes('不含在外饮食')));
    assert.ok(sources.some((x) => x.includes('997 kWh') && x.includes('43.4') && x.includes('表 9-13')));
    assert.ok(sources.some((x) => x.includes('NEFBA') && x.includes('背景参照')));
    assert.ok(sources.some((x) => x.includes('不把日常消费')));
    const crExport = await evaluate(`__efTest.download(() => document.getElementById('btn-export').click()).then((d) => { window.print = () => {}; document.getElementById('btn-print').click(); return { name: d.name, keys: Object.keys(d.data), kind: d.data.kind, version: d.data.paramsVersion, appVersion: d.data.appVersion, sources: d.data.result.sources.length, direct: d.data.result.direct_gha, total: d.data.result.total_gha, reference: d.data.result.national_reference.gha, inputMeat: d.data.input.meat, printText: document.getElementById('print-area').innerText }; })`);
    assert.strictEqual(crExport.name, 'ecological-footprint-classroom.json');
    assert.deepStrictEqual(crExport.keys, ['kind', 'generatedAt', 'app', 'appVersion', 'paramsVersion', 'accountsSource', 'input', 'result']);
    assert.strictEqual(crExport.kind, 'classroom');
    assert.strictEqual(crExport.version, PARAMS_VERSION);
    assert.strictEqual(crExport.appVersion, APP_VERSION);
    assert.strictEqual(crExport.sources, 7);
    assert.ok(Math.abs(crExport.direct - 0.82) < 0.001, '导出可核算足迹应为默认 0.820：' + crExport.direct);
    assert.strictEqual(crExport.total, crExport.direct, '导出总结果不得回到全国人均 3.57');
    assert.strictEqual(crExport.reference, 3.57);
    assert.strictEqual(crExport.inputMeat, 1, '导出的输入与结果应来自同一次有效计算');
    assert.ok(crExport.printText.includes('国家统计局') && crExport.printText.includes('可核算足迹') && crExport.printText.includes('方案情景对比'));
    pass('课堂来源卡、JSON 导出与打印', { sources: crExport.sources, version: crExport.version, appVersion: crExport.appVersion });

    // 6. 本地保存：刷新后恢复模式与输入；清除后回到默认
    await evaluate(`__efTest.set('主要通勤方式', 'rail'); true`); await sleep(500);
    await load('#/classroom');
    const restored = await evaluate(`({ mode: document.getElementById('classroom-body').dataset.mode, commute: __efTest.field('主要通勤方式').value, saved: JSON.parse(localStorage.getItem('ef-calculator/v1')).schema })`);
    assert.deepStrictEqual(restored, { mode: 'dashboard', commute: 'rail', saved: 1 });
    await evaluate(`document.querySelector('.cr-bar [data-value=wizard]').click(); true`); await sleep(300);
    assert.strictEqual(await evaluate(`document.getElementById('classroom-body').dataset.phase`), 'intro', '教师面板恢复示例会同时重置学生向导进度');
    await evaluate(`document.querySelector('#data-menu summary').click(); true`); await sleep(150);
    assert.ok((await evaluate(`__efTest.text('#data-menu .menu-status')`)).includes('已'));
    await evaluate(`document.getElementById('btn-clear-data').click(); true`); await sleep(100);
    assert.ok((await evaluate(`document.getElementById('btn-clear-data').textContent`)).includes('再次点击'));
    await evaluate(`document.getElementById('btn-clear-data').click(); true`); await sleep(1100);
    await evaluate(HELPERS);
    const cleared = await evaluate(`({ mode: document.getElementById('classroom-body').dataset.mode, phase: document.getElementById('classroom-body').dataset.phase, stored: localStorage.getItem('ef-calculator/v1') })`);
    assert.strictEqual(cleared.mode, 'wizard');
    assert.strictEqual(cleared.phase, 'intro');
    assert.ok(cleared.stored === null || JSON.parse(cleared.stored).classroom === undefined, '清除后不应残留课堂存档');
    pass('本地自动保存：刷新恢复与二次确认清除', { restored, cleared: { mode: cleared.mode, phase: cleared.phase } });

    // 7. 主题与投屏大字
    await evaluate(`document.getElementById('btn-theme').click(); document.getElementById('btn-theme').click(); true`); await sleep(300);
    const dark = await evaluate(`(() => { const m = getComputedStyle(document.body).backgroundColor.match(/[0-9]+/g).map(Number); return { theme: document.documentElement.dataset.theme, lum: (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 }; })()`);
    assert.strictEqual(dark.theme, 'dark');
    assert.ok(dark.lum < 0.2, '深色主题背景应足够暗：' + dark.lum);
    await sleep(400);
    await load('#/classroom');
    assert.strictEqual(await evaluate(`document.documentElement.dataset.theme`), 'dark', '主题刷新后保持');
    await evaluate(`document.querySelector('.cr-bar [data-value=dashboard]').click(); true`); await sleep(300);
    await shot('07-classroom-dark');
    await evaluate(`document.getElementById('btn-theme').click(); true`); await sleep(200);
    assert.strictEqual(await evaluate(`document.documentElement.dataset.theme`), 'auto');
    await evaluate(`document.getElementById('btn-projection').click(); true`); await sleep(300);
    const proj = await evaluate(`({ fs: parseFloat(getComputedStyle(document.documentElement).fontSize), pressed: document.getElementById('btn-projection').getAttribute('aria-pressed'), ...__efTest.overflow() })`);
    assert.ok(proj.fs >= 16 * 1.2, '投屏模式应放大根字号：' + proj.fs);
    assert.strictEqual(proj.pressed, 'true');
    assert.ok(proj.sw <= proj.vw, '投屏模式桌面端不应横向溢出：' + JSON.stringify(proj));
    await shot('08-classroom-projection');
    await viewport(390, 844, true);
    const projMobile = await evaluate(`__efTest.overflow()`);
    assert.ok(projMobile.sw <= projMobile.vw, '投屏模式手机端不应横向溢出：' + JSON.stringify(projMobile));
    await viewport(1440, 1000);
    await evaluate(`document.getElementById('btn-projection').click(); true`); await sleep(200);
    assert.strictEqual(await evaluate(`document.documentElement.dataset.projection`), 'off');
    pass('深色主题与投屏大字模式', { dark, projection: proj, projection_mobile: projMobile });

    // 8. 手机 390px：六个页面都不横向溢出（含原课堂版手机布局）
    await evaluate(`document.querySelector('.cr-bar [data-value=wizard]').click(); true`); await sleep(300);
    await viewport(390, 844, true);
    const mobile = {};
    for (const tab of ['classroom', 'personal', 'regional', 'cases', 'params', 'about']) { await go(tab); mobile[tab] = await evaluate(`__efTest.overflow()`); assert.ok(mobile[tab].sw <= mobile[tab].vw, tab + ' 手机端不应横向溢出：' + JSON.stringify(mobile[tab])); }
    await go('classroom');
    await evaluate(`window.scrollTo(0, 0); true`);
    await shot('00-classroom-mobile');
    await evaluate(`__efTest.role('wizard-start').click(); true`); await sleep(300);
    await shot('00d-classroom-mobile-step');
    await viewport(1440, 1000);
    pass('手机 390px：六个页面无横向溢出', mobile);

    // 9. 个人研究版（原第 4—6 条路径）
    await go('personal');
    const pText = await evaluate(`__efTest.text('#personal-result')`);
    const pFormText = await evaluate(`document.querySelector('#personal-form').textContent`);
    assert.ok(pText.includes('人均生态足迹') && pText.includes('需要几个地球') && pText.includes('清单法覆盖率'));
    assert.ok(pFormText.includes('2024 年全国居民人均肉类 38.1 千克/年'), '个人研究版快速问卷应写明肉类参考量');
    assert.ok(pFormText.includes('2024 年全国居民人均禽、鱼、蛋、奶合计 54.3 千克/年'), '个人研究版快速问卷应写明禽鱼蛋奶参考量');
    assert.ok(pFormText.includes('2024 年全国居民人均主食、蔬果和油糖合计 305.4 千克/年'), '个人研究版快速问卷应写明主食蔬果参考量');
    assert.ok(pFormText.includes('997 kWh/人·年'), '个人研究版用电参考应给出具体量');
    assert.ok(pFormText.includes('42.47 gCO₂/人公里') && pFormText.includes('30.48 gCO₂/人公里'), '个人研究版交通提示应给出具体系数');
    assert.ok(pFormText.includes('约 12718 元/人·年') && pFormText.includes('约 6359 元/人·年'), '商品与私人服务档位应给出具体消费支出金额');
    const pTotal = await evaluate(`__efTest.kpi('#personal-result')`);
    assert.strictEqual(pTotal, 3.57, '全国平均应还原账户人均值');
    assert.ok((await evaluate(`__efTest.text('#personal-result')`)).includes('按全国人均用量估算'));
    await evaluate(`['管道天然气','液化石油气','生活用煤'].forEach(k => __efTest.set(k, 0)); true`); await sleep(300);
    assert.ok((await evaluate(`__efTest.kpi('#personal-result')`)) < pTotal, '填零不回填燃料');
    await evaluate(`__efTest.click('恢复默认输入'); true`); await sleep(300);
    assert.strictEqual(await evaluate(`__efTest.kpi('#personal-result')`), 3.57);
    await evaluate('__efTest.closeToasts()');
    await shot('01-personal-default');
    pass('个人默认快速问卷', { total_gha: pTotal });
    await evaluate(`__efTest.set('共同居住人数', '-1'); true`); await sleep(250);
    const pStale = await evaluate(`({ banner: __efTest.text('#personal-result').includes('结果未更新'), total: __efTest.kpi('#personal-result') })`);
    assert.deepStrictEqual(pStale, { banner: true, total: pTotal });
    await evaluate(`__efTest.set('共同居住人数', '2.52'); true`); await sleep(250);
    await evaluate(`__efTest.set('畜肉（猪牛羊）食用频率', 1.8); true`); await sleep(200);
    const pHigh = await evaluate(`__efTest.kpi('#personal-result')`);
    assert.ok(pHigh > pTotal, '提高肉类消费应提高足迹');
    await evaluate(`__efTest.choose('家庭用电口径', 'actual'); true`); await sleep(200);
    const emptyMeter = await evaluate(`__efTest.download(() => document.getElementById('btn-export').click()).then(({data:{result:r}}) => [r.by_module.housing.electricity_kWh, r.missing.includes('electricity'), r.by_module.housing.assumed_fuels.length])`);
    assert.deepStrictEqual(emptyMeter, [null, true, 3]);
    await evaluate(`__efTest.set('家庭年用电量', 6000); __efTest.choose('食物数据来源', 'detailed'); true`); await sleep(200);
    await evaluate(`(() => { ['粮食（原粮）', '肉类'].forEach((name, i) => { const row = document.querySelector('#personal-form tr[data-product="' + name + '"]'); if (!row) throw new Error('找不到食品：' + name); const el = row.querySelector('input'); el.value = String([100, 20][i]); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('blur')); }); return true; })()`); await sleep(300);
    const pDetailed = await evaluate(`({ text: __efTest.text('#personal-result'), total: __efTest.kpi('#personal-result') })`);
    assert.ok(pDetailed.text.includes('食物（清单法）') && pDetailed.text.includes('参数快照'));
    assert.ok(pDetailed.total > 0);
    pass('个人详细清单、实际能源与无效输入保护', { quick_high_total: pHigh, detailed_total: pDetailed.total, invalid_keeps: pStale.total });
    await shot('02-personal-detailed');
    const pExport = await evaluate(`__efTest.download(() => document.getElementById('btn-export').click()).then((d) => ({ name: d.name, kind: d.data.kind, version: d.data.paramsVersion, hasInput: !!d.data.input, hasParams: Array.isArray(d.data.result.params), missing: d.data.result.missing }))`);
    assert.deepStrictEqual(pExport, { name: 'ecological-footprint-personal.json', kind: 'personal', version: PARAMS_VERSION, hasInput: true, hasParams: true, missing: ['食物碳系数：sugar'] });
    const printed = await evaluate(`window.__printed = 0; window.print = () => { window.__printed += 1; }; document.getElementById('btn-print').click(); ({ printed: window.__printed, length: document.getElementById('print-area').innerText.length })`);
    assert.strictEqual(printed.printed, 1);
    assert.ok(printed.length > 100);
    for (const set of ['legacy-1990s', 'fao-2024']) {
      await evaluate(`__efTest.set('世界单产集', '${set}', '#personal-form'); true`);
      const sugar = await evaluate(`__efTest.download(() => document.getElementById('btn-export').click()).then(({data:{result:r}}) => [r.yieldSet, r.params.find(p => p.id === 'yield.' + r.yieldSet + '.sugar').value, r.by_module.food.items.find(i => i.product === 'sugar').yield])`);
      assert.strictEqual(sugar[0], set);
      assert.strictEqual(sugar[1], sugar[2]);
    }
    pass('个人 JSON 导出与打印', { exported: pExport, printed });

    // 10. 区域（原第 7—8 条路径）+ 预置撤销
    await go('regional');
    const blank = await evaluate(`__efTest.download(() => document.getElementById('btn-export').click()).then(({data:{result:r}}) => [r.bc.gha, r.deficit_per_capita_deducted, r.coverage.missing.includes('areas.forest')])`);
    assert.deepStrictEqual(blank, [null, null, true]);
    assert.ok(!(await evaluate(`__efTest.text('#regional-result')`)).includes('生态赤字'));
    await evaluate(`__efTest.click('载入三明 2023 土地底表'); true`); await sleep(300);
    assert.ok((await evaluate(`__efTest.text('#regional-result')`)).includes('缺少渔场/内陆水域面积'));
    const landPrint = await evaluate(`(() => { document.getElementById('btn-print').click(); return document.getElementById('print-area').innerText; })()`);
    assert.ok(landPrint.includes('已知地类小计') && landPrint.includes('暂不计算总承载力和赤字'));
    await evaluate(`__efTest.set('水域（渔场/内陆水域）', '0'); true`); await sleep(300);
    const supplied = await evaluate(`__efTest.download(() => document.getElementById('btn-export').click()).then(({data:{result:r}}) => [r.bc.per_capita, r.bc.missing, r.deficit_per_capita_deducted, r.ef_production.missing])`);
    assert.deepStrictEqual(supplied, [1.6386, [], null, ['electricity', 'bio']]);
    assert.ok((await evaluate(`__efTest.text('#regional-result')`)).includes('需求待补'));
    await evaluate('__efTest.closeToasts(); __efTest.click("清空"); true'); await sleep(300);
    await evaluate('__efTest.closeToasts(); __efTest.click("载入三明 2023 土地底表"); true'); await sleep(300);
    await evaluate(`__efTest.click('撤销', '.toast:last-of-type'); true`); await sleep(300);
    await evaluate(`__efTest.click('载入三明 2020 转录数据'); true`); await sleep(500);
    let rText = await evaluate(`__efTest.text('#regional-result')`);
    assert.ok(rText.includes('三明市') && rText.includes('2020 年'));
    assert.ok(rText.includes('未提供调入调出数据'));
    assert.ok(rText.includes('敏感性分析'));
    assert.ok(rText.includes('原煤、洗精煤、焦炭同时列入'));
    await evaluate(`__efTest.click('撤销', '.toast:last-of-type'); true`); await sleep(400);
    assert.strictEqual(await evaluate(`__efTest.field('区域名称').value`), '', '撤销预置后恢复原输入');
    await evaluate(`__efTest.click('载入三明 2020 转录数据'); true`); await sleep(500);
    await shot('03-regional-production');
    pass('区域生产口径（三明 2020 预置）与撤销', { has_sensitivity: true, has_duplicate_warning: true, undo: true });
    await evaluate(`document.querySelector('#regional-form [data-section=trade]').open = true; __efTest.click('添加调入行'); true`); await sleep(200);
    await evaluate(`__efTest.set('数量（kg 或 m³）', 0, '#regional-form [data-list=imports]'); true`); await sleep(300);
    const zeroTrade = await evaluate(`__efTest.download(() => document.getElementById('btn-export').click()).then(({data:{result:r}}) => r.ef_consumption?.gha === r.ef_production.gha)`);
    assert.ok(zeroTrade, '显式填 0 应保留消费口径');
    await evaluate(`__efTest.set('数量（kg 或 m³）', 100000000, '#regional-form [data-list=imports]'); true`); await sleep(300);
    rText = await evaluate(`__efTest.text('#regional-result')`);
    assert.ok(rText.includes('消费口径人均足迹'));
    assert.ok(rText.includes('只调整了生物资源项'));
    pass('区域消费口径与调入调出', { consumption_visible: true });
    await evaluate(`document.querySelector('#regional-form [data-section=trade]').scrollIntoView({ block: 'start' }); true`);
    await shot('04-regional-consumption');
    await evaluate(`window.scrollTo(0, 0); true`);

    // 11. 算例（原第 9—10 条路径）
    await go('cases');
    let caseText = await evaluate(`__efTest.text('#tab-cases')`);
    assert.ok(caseText.includes('三明市 2020 年') && caseText.includes('0.7138') && caseText.includes('已核对期刊原表') && caseText.includes('供给侧补乘均衡因子'));
    await evaluate(`document.querySelector('[data-case=fujian2006_2010]').click(); true`); await sleep(250);
    await evaluate(`__efTest.choose('年份', '2010'); true`); await sleep(250);
    caseText = await evaluate(`__efTest.text('#tab-cases')`);
    assert.ok(caseText.includes('完整对调修正') && caseText.includes('4.18%'));
    assert.ok(['足迹分项和', '5.0102', '5.0103', '0.47695', '0.47696', '4.59049'].every(s => caseText.includes(s)));
    pass('福建算例逐步修正与五年序列', { has_cagr: true, has_full_fix: true });
    await shot('05-cases-fujian');
    await evaluate(`document.querySelector('[data-case=changting2000_2005]').click(); true`); await sleep(250);
    caseText = await evaluate(`__efTest.text('#tab-cases')`);
    assert.ok(caseText.includes('2005 年差 0.035') && caseText.includes('残差自由度为零'));
    await evaluate(`__efTest.choose('年份', '2005'); true`);
    assert.ok((await evaluate(`__efTest.text('#case-result')`)).includes('2005 年可利用承载力为 0.693'));
    await evaluate(`document.querySelector('[data-case=sanming2023_landbase]').click(); true`);
    const casePrint = await evaluate(`(() => { document.getElementById('btn-print').click(); return document.getElementById('print-area').innerText; })()`);
    assert.ok(casePrint.includes('已知地类承载力小计') && casePrint.includes('缺水域面积'));
    pass('长汀算例内部一致性检查', { has_2005_difference: true, has_regression_caveat: true });

    // 12. 参数库（原第 11 条路径）：检索时焦点不丢失
    await go('params');
    const paramSearch = await evaluate(`(async () => { const el = __efTest.field('搜索'); el.focus(); el.value = 'carbon.S'; el.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 350)); return { focused: document.activeElement === el, text: __efTest.text('#tab-params') }; })()`);
    assert.ok(paramSearch.focused, '输入检索词后焦点应保留在搜索框');
    assert.ok(paramSearch.text.includes('carbon.S') && paramSearch.text.includes('Mancini'));
    await evaluate(`document.querySelector('[data-confidence=missing]').click(); true`); await sleep(200);
    const missingCount = await evaluate(`document.querySelectorAll('#tab-params tbody tr').length`);
    await evaluate(`document.querySelector('[data-confidence=all]').click(); __efTest.set('搜索', ''); true`); await sleep(300);
    pass('参数库检索、焦点保持与可信度筛选', { focused: true, missing_with_query: missingCount });
    await shot('06-params');

    // 13. 说明（原第 12 条路径）
    await go('about');
    const about = await evaluate(`({ text: __efTest.text('#tab-about'), toc: document.querySelectorAll('#about-toc a').length })`);
    assert.ok(about.text.includes('土壤侵蚀') && about.text.includes('不互相折算'));
    assert.ok(about.text.includes('作者与仓库') && about.text.includes('github.com/bin-bash-dev/ecological-footprint'), '说明页应有作者与仓库信息');
    assert.ok(about.toc >= 8);
    await shot('09-about');
    pass('方法说明、目录与局限', { has_scope_limits: true, toc: about.toc });

    // 14. 参数库与说明页导出最近一次计算结果（保持原语义）
    const lastExport = await evaluate(`__efTest.download(() => document.getElementById('btn-export').click()).then((d) => d.data.kind)`);
    assert.strictEqual(lastExport, 'case');
    pass('说明页导出最近一次计算结果', { kind: lastExport });

    assert.deepStrictEqual(errors, [], '浏览器应无脚本异常或 console.error');
    report.status = 'pass';
  } catch (e) {
    report.status = 'fail';
    report.failure = e.stack || String(e);
    try { report.context = await evaluate(`({ hash: location.hash, text: document.querySelector('.page:not([hidden])').innerText.slice(0, 4000) })`); } catch (_) {}
    try { await shot('failure'); } catch (_) {}
    process.exitCode = 1;
  } finally {
    fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));
    ws.close();
    console.log(JSON.stringify({ status: report.status, checks: report.checks.map((c) => c.name), errors: report.errors, failure: report.failure, context: report.context && report.context.hash }, null, 2));
  }
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
