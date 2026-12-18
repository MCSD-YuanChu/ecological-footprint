# AGENTS.md

本文件给在本仓库中工作的自动化编码 Agent 提供入口。人类贡献者请看 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 硬性规则

- 产品与界面的 UI 规则见 [README.md](README.md#ui-规则)，数据核查与估算边界见 [README.md](README.md#数据核查与估算边界)；历史需求冲突时以最新一轮最终规范为准，严禁静默违背。
- 估算对象不可变：估算方式、参数或公式可核改，估算对象不得改为留空（`null`）或删除。
- 不引入构建工具、npm 依赖、CDN 或运行时网络请求；保持 `window.EF`、UMD/传统 `<script>` 和 `file://` 可打开。
- 计算逻辑留在 `calculator/src/core/`、`calc.js`、`classroom.js` 等纯服务，不在页面复制公式。
- 缺失值返回 `null` 并进入缺项/覆盖率，不用 0 或旧值静默补缺；参数查不到标 `missing`。
- 修改参数时提供来源、数据年、可信度与链接；参数来源按 [README.md](README.md#数据来源分级与可信度) 分级：二手转引即使核到全文也不得升 high，`dataYear` 取来源数据年、不取发表年，跨年或未知时留空。不要手工编辑 `calculator/src/accounts_2026.js`，用 `tools/build_accounts.js` 生成。
- 拿到新的统计表、年鉴表、论文、标准或其他来源材料时，第一时间原样归档到本地忽略目录 `docs/research/`（保留原文件名和 SHA-256，同目录 MANIFEST 记来源、表名、覆盖年份）；先归档再引用或分析。`docs/research/` 只作本地归档，公开仓库只保留许可允许的引用与核查记录。
- 不写死本机路径；不提交凭据、备份、失败截图或浏览器 JSON 报告；不要把令牌、Cookie 或凭据写入仓库文件或临时文件，需要 GitHub 操作时使用已配置的登录状态；不要递归删除目录。
- 修改后运行 `cd calculator && node --test`；涉及 UI、状态、路由、无障碍或导出时再运行浏览器检查，并确认 `http://` 与 `file://` 均可加载。
- 除非用户明确要求，不要推送、创建远程仓库、发布 Release 或修改许可证。

## 文档入口

- [README.md](README.md)：项目入口、UI 规则与数据核查边界。
- [ARCHITECTURE.md](ARCHITECTURE.md)：模块边界、脚本加载、数据流与不可破坏约束。
- [CONTRIBUTING.md](CONTRIBUTING.md)：环境、常用命令、代码约定、参数数据与提交检查。
- [calculator/README.md](calculator/README.md)：使用说明、计算口径、界面与交互、自动测试。
- [calculator/算法_数据来源与原理说明.md](calculator/算法_数据来源与原理说明.md)：算法、参数、数据来源与可信度。
- [calculator/data/README.md](calculator/data/README.md)：数据文件、许可与哈希。
- [docs/README.md](docs/README.md)：研究报告目录、数据引用与来源核查。
