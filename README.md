# 生态足迹：计算器与研究报告

简体中文 | [English](README.en.md)

高中课堂、个人与区域生态足迹计算器，附方法、数据来源与三篇福建论文的复核报告。计算器零构建、无 CDN、无第三方依赖，可直接在浏览器打开。

**在线使用**：[打开在线版](https://bin-bash-dev.github.io/ecological-footprint/)

[![CI](https://github.com/bin-bash-dev/ecological-footprint/actions/workflows/ci.yml/badge.svg)](https://github.com/bin-bash-dev/ecological-footprint/actions/workflows/ci.yml)
[![代码许可：MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)
[![文档许可：CC BY-SA 4.0](https://img.shields.io/badge/docs-CC%20BY--SA%204.0-lightgrey.svg)](LICENSE-CC-BY-SA-4.0)

![高中课堂版界面](calculator/screenshots/00-classroom-default.png)

## 项目内容

- **计算器**：分层纯函数核心与独立页面，覆盖高中课堂、个人研究、个人—城市—国家区域尺度、三篇论文算例、参数库和方法说明六个页面。
- **研究报告**：从原理、数据口径到三篇论文的逐步复算，以及 2026 版国家账户的纠错补充。
- **数据与验证**：257 个带来源的参数、200 项单元/属性/数据/样式/架构合同测试（含 33 项经济、强度、脱钩与情景测试、7 项生态足迹示意图合同测试），以及 Chromium 中的 31 条交互路径验证。

当前版本：界面 `2026.12.17.9`，参数 `2026.12.17.1`。

右上角可切换简略版与详细版，两种版本的个人、区域输入分别保存。简略个人只调整五类食堂食物、出行方式与家庭用电，其余按城镇参考和账户校准显式估算；简略区域固定城市年度视图，分列城市基础与个人可调部分并判断赤字/盈余。详细版保持 PR #24 的个人界面及完整区域研究功能，另含个人研究版、算例复现、参数库和说明；详细区域并列全市总量、城市人均、本人和中国账户，支持年度、年平均日与指定实测日。城市 GDP 来源绑定录入地区与数据年，改名或改年后须重新确认。水/空气、产业和现金流扩展保持独立口径。详细版缺项始终显式保留，简略版的自动估算均标注口径；碳供给为不适用，森林承载力只计一次。

## 六个页面

| 页面 | 主要能力 |
|---|---|
| 个人（高中课堂） | 简略版为食堂五类、出行、用电的紧凑设置与完整估算；详细版保留 9 种食品、距离、默认项、活动/六类、行动、方案、示意图和来源卡 |
| 个人研究版 | 快速问卷或详细清单；个人足迹、几个地球、超载日、分项拆分与碳排放清单 |
| 区域 | 简略版固定城市年度，城市基础与个人调整分列，输出赤字/盈余及三组竖向条形图；详细版保留六类供需、跨尺度、实测日、经济与独立扩展；快照导出与打印一致 |
| 算例复现 | 三明 2020、福建 2006—2010、长汀 2000—2005 的期刊原表与分步复算 |
| 参数库 | 257 项参数的值、单位、数据年、来源、链接、可信度与备注，可检索和筛选 |
| 说明 | 方法、参数版本、碳换算、个人分摊、区域口径、适用范围与主要来源 |

更细的交互说明、计算口径和已知限制见 [计算器手册](calculator/README.md)。

## 快速开始

本地使用只需要现代浏览器，不需要安装、构建或联网：

1. 克隆或下载本仓库。
2. 双击打开 [calculator/index.html](calculator/index.html)。
3. 使用 `file://` 直接打开和通过 `http://` 访问得到的内容一致；两种来源的本地存档互相独立。

需要本地 HTTP 服务时：

```bash
cd calculator
python3 -m http.server 8765 --bind 127.0.0.1
# 浏览器访问 http://127.0.0.1:8765/index.html
```

运行自动测试需要 Node.js 20+：

```bash
cd calculator
node --test
```

浏览器验证需要 Chromium，步骤见 [计算器手册](calculator/README.md#浏览器验证)。当前验证覆盖 HTTP 与 file:// 两种打开方式。

## 项目结构

```text
.
├─ calculator/                 零构建计算器；入口为 calculator/index.html
├─ docs/                       研究报告与 PDF / HTML 导出
├─ .github/workflows/ci.yml    测试与 Pages 部署
├─ README.md / README.en.md
├─ ARCHITECTURE.md             模块、数据流与约束
├─ CONTRIBUTING.md             开发、测试与提交约定
├─ AGENTS.md                   自动化编码 Agent 的项目约定
├─ LICENSE                     MIT（源代码）
└─ LICENSE-CC-BY-SA-4.0        CC BY-SA 4.0（文档、报告与 NEFBA 派生数据）
```

`calculator/` 保持为可独立打开的目录；根目录不是网页入口。`calculator/tests/` 与 `calculator/tools/` 分别放单元测试和浏览器验证脚本。

## 研究报告

| 文档 | 内容 |
|---|---|
| [生态足迹横纵分析报告](docs/生态足迹_横纵分析报告.md) | 概念史、纵向演进、横向方法对比与文献复核；附 [HTML](docs/生态足迹_横纵分析报告.html) / [PDF](docs/生态足迹_横纵分析报告.pdf) |
| [生态足迹原理计算与数据专题](docs/生态足迹_原理计算与数据专题.md) | 三系数、计算步骤、数据清单、个人与区域路线、常见错误；附 [HTML](docs/生态足迹_原理计算与数据专题.html) / [PDF](docs/生态足迹_原理计算与数据专题.pdf) |
| [三篇福建生态足迹论文的数据来源考证](docs/生态足迹_原始论文数据来源考证.md) | 郑淑娟、戚晓芳、马璇等论文的数据出处、口径与更正；附 [HTML](docs/生态足迹_原始论文数据来源考证.html) / [PDF](docs/生态足迹_原始论文数据来源考证.pdf) |
| [生态足迹纠错与扩充分析报告](docs/生态足迹_纠错与扩充分析报告.md) | 2026 版账户、逐篇复算、计算器实现、参数表与验证 |
| [经济协同扩展架构与执行计划](docs/经济协同扩展架构与执行计划.md) | A–E 阶段契约、证据门、独立 PR 与停止条件 |
| [经济协同扩展模型与数据来源报告](docs/经济协同扩展模型与数据来源报告.md) | 公式高中解释、核算依据、权威来源、引文矩阵与交叉验证 |
| [生态足迹计算公式（高中版）](docs/生态足迹计算公式_高中版.pdf) | 面向高中课堂的公式与换算说明（PDF） |

阅读顺序与导出方式见 [docs/README.md](docs/README.md)。计算器的算法、来源与限制另见 [算法、数据来源与原理说明](calculator/算法_数据来源与原理说明.md)。

## 数据、复现与第三方文件

- [NEFBA 2026 工作簿](calculator/data/NEFBA_2026_public.xlsx) 与 [基线 JSON](calculator/data/baselines_2026.json) 随仓库提供；NEFBA 数据及派生数据采用 CC BY-SA 4.0。
- [经济协同阶段 A 数据包](calculator/data/economic/README.md) 保存 GDP 发布记录、来源登记与校验器；生成的 `economic_accounts.js` 自阶段 B 起接入现有区域页。
- 生态环境部（其中一份与国家统计局联合发布）的两份原始 PDF 和指南全文提取文本因官方[网站声明](https://mee.gov.cn/home/wzsm)对转载有限制，**不纳入公开仓库**；计算器和测试不依赖它们。
- 官方链接、文件 SHA-256、NEFBA 引用方式与修改说明见 [数据文件说明](calculator/data/README.md)。
- [src/accounts_2026.js](calculator/src/accounts_2026.js) 由 [tools/build_accounts.js](calculator/tools/build_accounts.js) 从基线 JSON 生成；不要手工编辑。

## 开发与验证

- 自动测试：`cd calculator && node --test`，当前 200 项，覆盖核心计算、简略估算与界面、属性与不变量、经济数据、六类贡献、课堂、个人、指定实测日、环境指标、产业归属、现金流、样式和架构合同。
- 浏览器验证：`calculator/tools/browser_check.cjs`，当前 31 条路径，覆盖详细版 / 简略版切换、简略个人与区域完整交互、详细课堂左设置右结果与滑杆同步、生态足迹示意图、本地保存与旧存档迁移、跟随系统深色主题、两种版本 390px 布局、个人六类、国家尺度、经济强度、时间序列脱钩、国家总量情景、年平均日、参数检索与导出。
- 推送到 `main` 且单元测试通过后，工作流会自动把 `calculator/` 部署到 GitHub Pages：<https://bin-bash-dev.github.io/ecological-footprint/>。
- 模块边界、脚本加载顺序和状态约定见 [ARCHITECTURE.md](ARCHITECTURE.md)。
- 改动流程、测试要求与数据规则见 [CONTRIBUTING.md](CONTRIBUTING.md)。
- 使用自动化编码 Agent 时先读 [AGENTS.md](AGENTS.md)。

## 许可

本仓库按内容类型分别授权：

| 内容 | 许可 |
|---|---|
| 源代码（`.js`、`.cjs`、`.css`、HTML 中的脚本和样式）与配置文件 | [MIT](LICENSE) |
| 报告、README、AGENTS、架构/贡献文档及界面中的说明文字 | [CC BY-SA 4.0](LICENSE-CC-BY-SA-4.0) |
| NEFBA 2026 工作簿、基线 JSON 及其派生数据文件 | CC BY-SA 4.0（原许可，需署名并以相同方式共享） |
| 引用的论文、统计资料与生态环境部文件 | 归原权利人所有；本仓库不改变其许可 |

若某个文件同时包含原创代码与 NEFBA 派生数据，代码部分按 MIT，数据部分仍按 CC BY-SA 4.0。NEFBA 的署名要求与原始数据链接见 [数据文件说明](calculator/data/README.md)。GitHub 的自动许可证识别可能只显示根 LICENSE 的 MIT，或显示 “Other”；这不代表文档与数据也是 MIT，请以本节和两个许可证文件为准。

## 说明

本项目用于研究、教学与方法演示，结果不能替代官方账户。计算口径、参数数据年和已知限制均在计算器手册及算法说明中列出。
