# 架构

本文说明计算器的模块边界、脚本加载顺序、数据流、状态与版本约定。面向日常使用和交互细节见 [calculator/README.md](calculator/README.md)。

## 1. 设计目标与约束

- **零构建**：不使用打包器、转译器或包管理器；`calculator/` 目录可直接打开。
- **零第三方依赖**：浏览器端没有第三方脚本、样式或 CDN；Node 端只使用内置模块。
- **`file://` 可用**：所有脚本都是传统 `<script>`，不依赖 ES module、`fetch` 或本地 HTTP。
- **运行时离线**：参数和基线数据随页面加载，不发起网络请求。
- **单一计算核心**：`calc.js` 与 `classroom.js` 为纯函数模块，浏览器和 Node 测试共用，不读写 DOM。
- **缺失数据显式化**：缺少输入或参数时返回 `null` 并记录缺项，不用 0 或旧值冒充。

## 2. 入口与脚本加载顺序

[calculator/index.html](calculator/index.html) 先设置主题与投屏偏好，再加载 [styles.css](calculator/styles.css) 和以下脚本：

| 顺序 | 文件 | 模块形式 | 职责 |
|---|---|---|---|
| 1 | [accounts_2026.js](calculator/src/accounts_2026.js) | UMD | 2026 版世界与中国基线；由 `tools/build_accounts.js` 生成 |
| 2 | [params.js](calculator/src/params.js) | UMD | 参数注册表、版本、查询与结构校验；依赖 accounts |
| 3 | [calc.js](calculator/src/calc.js) | UMD | 碳、能源、生物资源、承载力、个人与区域核算；依赖 params |
| 4 | [cases.js](calculator/src/cases.js) | UMD | 三篇论文算例与逐步修正；依赖 params 和 calc |
| 5 | [classroom.js](calculator/src/classroom.js) | UMD | 课堂输入归一化、可核算足迹、行动与方案；依赖 params 和 calc，无 DOM |
| 6 | [store.js](calculator/src/store.js) | UMD | `localStorage` 分区读写、过滤、降级与清除；可在 Node 中测试 |
| 7 | [ui.js](calculator/src/ui.js) | 浏览器全局 | 共用 DOM 组件、图标、通知与动画；挂到 `EF.ui` |
| 8 | [footprint_diagram.js](calculator/src/footprint_diagram.js) | 浏览器全局 | 高中课堂版结果页的生态足迹示意图动画：一张 SVG，总量常显，先逐类高亮六类组成，再把三项构成标到图上；依赖 `EF.ui`，挂到 `EF.footprintDiagram` |
| 9 | [classroom_ui.js](calculator/src/classroom_ui.js) | 浏览器全局 | 课堂学生向导与教师面板；依赖 `EF.classroom`、`EF.ui` 与 `EF.footprintDiagram`，挂到 `EF.classroomUI` |
| 10 | [app.js](calculator/src/app.js) | 浏览器全局 | 外壳、路由、主题/投屏、导出打印、本地保存，以及其余五个页面 |

浏览器端共用 `window.EF` 命名空间。`app.js` 在 `tab-classroom` 中调用 `EF.classroomUI.mount(...)`；其余页面由 `app.js` 渲染。

## 3. 依赖方向

```text
index.html
  └─ accounts_2026 → params → calc → cases
                         ├──────────→ classroom → classroom_ui
                         └─────────────────────→ app
  store, ui ────────────────────────────────────→ classroom_ui, app
  ui ─────────→ footprint_diagram ─────────────→ classroom_ui
```

`ui.js`、`footprint_diagram.js`、`classroom_ui.js` 和 `app.js` 只在浏览器运行；`calc.js`、`classroom.js`、`store.js`、`cases.js`、`params.js` 可在 Node 中 `require`。修改依赖顺序前先检查这条链，避免初始化时读取未定义的全局。

## 4. 数据流

```text
用户输入 → 页面归一化/校验 → calc / classroom 纯函数 → 结果模型 → 渲染
                                            ├─ 导出 JSON / 打印
                                            └─ store 自动保存（防抖）
```

- 课堂版先经过字段范围与逐字段校验；无效草稿不进入计算。结果始终对应最后一次有效输入，界面提示“结果未更新”。
- 个人与区域页面由 `app.js` 组织输入、调用 `calc.js`，再渲染结果与缺项覆盖率。
- 导出使用同一次有效计算的输入和结果；课堂版在“揭晓”前不渲染结果、也不能导出或打印。
- 图表、数字递增、通知等纯展示逻辑放在 `ui.js`；生态足迹示意图动画的图文数据、幕序与播放控制放在 `footprint_diagram.js`；页面不重复实现核心公式。

## 5. 路由、页面与状态

六个 hash 路由：`#/classroom`、`#/personal`、`#/regional`、`#/cases`、`#/params`、`#/about`。标签支持方向键、Home、End，路由变化会切换页面并保存当前页偏好。

本地保存使用 `localStorage` 键 `ef-calculator/v1`，存档带 `schema: 1`，分区为 `prefs`、`classroom`、`personal`、`regional`。`prefs` 存主题与投屏；主题/投屏还会在首屏绘制前读取，避免闪烁。

- 浏览器禁用或写满 `localStorage` 时退回内存保存，页面继续工作并提示。
- 存档损坏、未知版本或字段不合法时用默认值或按已知键过滤，不把非法值送入计算。
- `file://` 与 `http://` 属于不同来源，本地存档互相独立。
- “本地数据”清除需要二次确认；清除后页面以默认值重新载入。

## 6. 版本与生成文件

- 界面版本：`calculator/package.json` 的 `version`、`src/app.js` 的 `APP_VERSION`、`tools/browser_check.cjs` 的 `APP_VERSION`。
- 参数版本：`src/params.js` 的 `VERSION`、`tools/browser_check.cjs` 的 `PARAMS_VERSION`、README 与算法说明。
- [src/accounts_2026.js](calculator/src/accounts_2026.js) 由 [tools/build_accounts.js](calculator/tools/build_accounts.js) 从 [data/baselines_2026.json](calculator/data/baselines_2026.json) 生成，不要手改。
- 更改参数或界面版本时，同步更新本节列出的所有位置，并运行单元测试和浏览器检查。

## 7. 验证

- 单元测试：`cd calculator && node --test`，覆盖 `calc.js`、`classroom.js`、`store.js`、参数结构、样式表完整性及属性与不变量测试；当前 67 项。
- 浏览器检查：[calculator/tools/browser_check.cjs](calculator/tools/browser_check.cjs) 通过 Chromium DevTools 协议运行，当前 20 条路径，并记录脚本异常与 `console.error`。
- 浏览器检查默认把截图写到 `calculator/screenshots/`，JSON 报告写到 `calculator/screenshots/browser-report.json`；可用 `EF_BASE`、`EF_OUT`、`EF_REPORT` 覆盖。
- HTTP 与 `file://` 两种方式都要保持可用；`file://` 下不要依赖 `history.replaceState` 一定成功。

## 8. 不可破坏的边界

1. 不引入构建步骤、npm 依赖、CDN 或运行时网络请求。
2. 不把计算逻辑散落到页面渲染代码中；公共公式留在 `calc.js`，课堂专属公式留在 `classroom.js`。
3. 缺失分支保持 `null` 与缺项/覆盖率语义，不填 0，不用旧值静默补缺。
4. 不破坏 `window.EF` 的加载顺序与 UMD/全局兼容方式。
5. 不在源码中写死本机路径；测试产物与截图路径通过 `__dirname` 或环境变量确定。
6. 不把仅本地的第三方文件、备份或测试产物加入仓库；边界见 [CONTRIBUTING.md](CONTRIBUTING.md) 与 [数据说明](calculator/data/README.md)。
