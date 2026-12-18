# 贡献指南

这个项目优先保持“打开即用”：浏览器端零构建、零第三方依赖，Node 只负责测试。修改前请先阅读 [README.md](README.md)、[ARCHITECTURE.md](ARCHITECTURE.md) 和 [calculator/README.md](calculator/README.md)。

## 环境

- 现代浏览器；直接使用不需要 Node。
- Node.js 20+，用于单元测试和生成基线文件。
- Python 3（可选），用于本地 HTTP 服务。
- Chromium（可选），用于浏览器交互验证。

不需要 `npm install`。

## 本地运行与测试

```bash
# 直接打开
xdg-open calculator/index.html

# 或本地服务
cd calculator
python3 -m http.server 8765 --bind 127.0.0.1

# 单元测试
cd calculator
node --test
```

浏览器检查步骤见 [calculator/README.md](calculator/README.md#浏览器验证)。检查脚本默认把截图写到 `calculator/screenshots/`，报告写到 `calculator/screenshots/browser-report.json`；可用 `EF_BASE`、`EF_OUT`、`EF_REPORT` 设置。

常用维护命令：

```bash
cd calculator
node --test                        # 单元、属性、数据、样式与架构合同测试
node tools/build_accounts.js       # 由基线 JSON 重新生成 accounts_2026.js
node tools/build_economic.js       # 可选：重新生成阶段 A 经济数据，页面打开不依赖它
node tools/verify_economic.js      # 校验经济来源、版本、哈希和 NEFBA 对照
node tools/browser_check.cjs       # 需本地服务与 Chromium，见 README
```

没有 `npm install` 步骤，也没有应用构建步骤；`build_economic.js` 只是离线数据再生成工具。

推送到 `main` 且单元测试通过后，工作流会自动将 `calculator/` 部署到 GitHub Pages：<https://bin-bash-dev.github.io/ecological-footprint/>。

## 代码约定

- 不新增构建步骤、第三方依赖、CDN 或运行时网络请求。
- 保持传统 `<script>` 与 `window.EF` 命名空间；不要改成必须经过打包的 ES module。
- `calc.js`、`classroom.js` 保持无 DOM 的纯函数，并通过现有 Node 测试；浏览器与测试共用同一套公式。
- 缺失值使用 `null` + 缺项/覆盖率，不用 0 或旧值冒充。
- 新增/修改参数时，提供 `source`、`dataYear`、`confidence`、`url` 等字段；查不到就标 `missing`。来源分级遵守 [README.md](README.md#数据来源分级与可信度)：二手转引不得因核到转引全文升 high，`dataYear` 不取发表年，跨年或未知时留空。
- 页面不复制核心公式；展示组件放在 `ui.js`。
- 保持键盘导航、减少动效、390px 小屏不横向溢出等已有行为。
- 不写死 `/opt/...` 等本机路径；使用相对路径、`__dirname` 或环境变量。
- 运行文件在 Linux 上保持至少 `644` 权限；`600` 会导致非 root 浏览器/预览器读不到脚本。

## 参数与数据

- 参数库版本在 `calculator/src/params.js` 的 `VERSION`；修改参数后同步更新 README、算法说明和 `tools/browser_check.cjs` 中的版本常量。
- 2026 版账户基线来自 NEFBA 工作簿；更新时先改 `data/baselines_2026.json`，再运行 `node tools/build_accounts.js` 生成 `src/accounts_2026.js`，不要手改生成文件。
- NEFBA 数据及其派生数据按 CC BY-SA 4.0 使用；保留署名和相同方式共享要求，具体见 [calculator/data/README.md](calculator/data/README.md)。
- 不要在公开仓库中加入生态环境部原始 PDF 或整本提取文本、`*.tar.gz` 备份、原稿备份目录、`screenshots/before/`、`screenshots/browser-report*.json`。相关路径已写入 `.gitignore`。
- 更新数据文件时，同步更新 [calculator/data/README.md](calculator/data/README.md) 与 [算法说明](calculator/算法_数据来源与原理说明.md) 中的来源、许可和 SHA-256。
- 拿到新的统计表、年鉴表、论文、标准或其他来源材料时，第一时间原样归档到本地忽略目录 `docs/research/`（保留原文件名和 SHA-256，同目录 MANIFEST 记来源、表名、覆盖年份）；先归档再引用或分析。`docs/research/` 只作本地归档，公开仓库只保留许可允许的引用与核查记录。

## 文档与报告

- 根 README 是项目入口；详细使用说明在 `calculator/README.md`，方法/数据说明在 `calculator/算法_数据来源与原理说明.md`，研究报告在 `docs/`。
- 移动文件或重命名目录时，同步修改所有相对链接；提交前用本地链接检查或逐项确认。
- 报告正文、方法、数据来源和结论的变化应写入相应文档；不要只改代码不改来源说明。
- UI 改动若影响截图中的可见状态，更新 `calculator/screenshots/` 中的当前版本截图；不要把旧版 `before/` 截图提交。

## 版本更新

界面版本同时出现在 `calculator/package.json`、`calculator/src/app.js`、`calculator/tools/browser_check.cjs` 以及 README/算法说明中；参数版本同时出现在 `calculator/src/params.js`、`calculator/tools/browser_check.cjs` 以及 README/算法说明中。升级时一并修改，并运行测试。

## 提交前检查

1. 运行 `cd calculator && node --test`，全部通过。
2. 涉及 UI 时运行浏览器检查，并确认 `http://` 与 `file://` 都能加载。
3. 用 `git status` 和 `git diff --cached --stat` 检查暂存清单；确认没有备份、第三方全文、本机截图报告或凭据。
4. 确认相对链接、文件权限和许可标注。
5. 提交信息保持聚焦；不要在一次提交里混入无关的数据或备份。

## 清理

不要对可能含符号链接或未知内容的目录做递归删除。按具体文件名删除，或使用所属工具的清空命令；清理前先列出将要移除的路径。

## 许可

提交贡献即表示你同意按对应内容的许可证发布：源代码按 MIT，文档/报告按 CC BY-SA 4.0，第三方数据保留原许可。详见 [README.md#许可](README.md#许可) 与 [LICENSE-CC-BY-SA-4.0](LICENSE-CC-BY-SA-4.0)。
