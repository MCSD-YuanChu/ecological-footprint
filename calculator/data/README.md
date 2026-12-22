# 数据文件与来源

本目录随公开仓库提供 NEFBA 工作簿、派生基线和 `economic/` 阶段 A 研究数据包；生态环境部的两份 PDF 与一份指南全文提取文本仅在本地保留，不纳入公开仓库。

## 随仓库提供

| 文件 | 内容 | 许可 |
|---|---|---|
| `NEFBA_2026_public.xlsx` | 2026 版国家生态足迹与生物承载力账户公开工作簿，约 4.4 MB | CC BY-SA 4.0 |
| `baselines_2026.json` | 从工作簿完整提取的世界与中国 1961—2025 全历史基线，含来源 flag、估计年和同年综合承载力系数 | CC BY-SA 4.0 |

`baselines_2026.json` 由 [extract_nefba.py](../tools/extract_nefba.py) 使用 Python 标准库从官方 XLSX 完整提取，再通过 [build_accounts.js](../tools/build_accounts.js) 生成 [accounts_2026.js](../src/accounts_2026.js)；不要手工修改生成文件。两个命令均支持 `--check`。

## 经济协同阶段 A–C

[`economic/`](economic/README.md) 保存 2018–2024 年 GDP 与三次产业、统一修订截止日、2019–2022 官方增速链、NEFBA 对照与来源登记册。[build_economic.js](../tools/build_economic.js) 生成 [economic_accounts.js](../src/economic_accounts.js)，[verify_economic.js](../tools/verify_economic.js) 校验官方产业合计、增速链与缺口、NEFBA 恒等式、缺失、许可和文件哈希。阶段 A 不加载页面；阶段 B/C 起由区域页使用，不改变既有生态足迹公式。

## 地方账户派生数据

[`local/`](local/README.md) 保存三明 2020/2023、福建 2010、长汀 2003 的生产、居民直接消费、规上工业、人口、土地及来源记录。`accounts.json` 由 [build_local_accounts.js](../tools/build_local_accounts.js) 生成 [local_accounts.js](../src/local_accounts.js)，`--check` 校验同步、来源结构、地方覆盖和归档哈希。各范围不合并为当地完整消费，不从全国值下推。

原始统计表和论文仅在本地 `docs/research/` 归档；公开文件保留许可允许的派生数值、来源表、URL、数据年、可信度和 SHA-256，不包含受限原件。代码按 MIT，NEFBA 派生内容按 CC BY-SA 4.0，其他统计/论文数据按各自来源许可与引用规则处理。

## NEFBA 2026

本轮架构与国家视图核验了 [York EFI 数据页](https://footprint.info.yorku.ca/data) 和 [2026 版 Release Notes](https://footprint.info.yorku.ca/files/2026/04/NEFBA_ReleaseNotes.pdf)：需求六类为耕地、草地、建设用地、渔场、林产品和森林碳吸收；承载力不把碳吸收地另列为供给。国家结果保留公布总量与完整分项和的舍入差异，不用 0 或旧值填充分项。

这些官方方法文档只通过链接引用，不复制全文入库；公开工作簿按 CC BY-SA 4.0 收录。全历史提取保留原始数值和空分项，不用 0 或旧年值补齐。

来源：York University & University of Iceland for Footprint Data Foundation (2026). *National Ecological Footprint and Biocapacity Accounts, Edition 2026 (1961-2025)*. Results and metadata version 1.0.

- 官方工作簿：[NEFBA 2026](https://footprint.info.yorku.ca/files/2026/04/NEFBA_Data_global_national_ecological_footprint_biocapacity.xlsx)
- 数据主页：<https://fodafo.org/data/>
- 许可：[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)；法律文本见 [LICENSE-CC-BY-SA-4.0](../../LICENSE-CC-BY-SA-4.0)
- 建议引用：Lo, K., Basnet, N., Miller, E., Srikanthalingam, B., Foley, B., Van Berkum, J. L., Long, A.H., Toneva, P., Ermina, M., Klinkenberg, C. 2026. National Ecological Footprint and Biocapacity Accounts, Edition 2026 (1961-2025). Results and metadata version 1.0. Produced for Footprint Data Foundation by researchers at York University and the University of Iceland. <https://fodafo.org/data/>
- 修改说明：从官方工作簿提取并整理为 `baselines_2026.json`，再由 `build_accounts.js` 转换为 `accounts_2026.js`；未改变原始数值。标准库提取脚本已纳入仓库，原始文件 SHA-256、65 年覆盖和重复年份均自动校验。

## 仅本地保留的生态环境部文件

以下文件不随公开仓库分发。生态环境部[网站声明](https://mee.gov.cn/home/wzsm)对转载有限制；需要核对时请从官方链接下载，并用下表 SHA-256 校验。计算器代码与测试不读取这些文件。

| 本地文件 | 来源 | SHA-256 |
|---|---|---|
| `MEE_2023_electricity_factors.pdf` | [2023 年电力二氧化碳排放因子公告](https://www.mee.gov.cn/xxgk2018/xxgk/xxgk01/202512/t20251231_1139517.html)附件 | `d43b60a3eaad9f3fe59ca37c204d3d0e1b6ea52742a092f0d856971a3f018e5a` |
| `MEE_provincial_GHG_guide_2025.pdf` | [省级温室气体清单编制指南（2025 年版）通知](https://www.mee.gov.cn/xxgk2018/xxgk/xxgk05/202601/t20260104_1139798.html)附件 | `baeb709fa101a1066a8bbaf382b504b4f04e8ad71f3c7f0754838f5c37f7dd2c` |
| `ghg_guide_2025.txt` | 2025 年版指南全文提取，供本地检索燃料系数 | `cf1f36bf4490fc7feaa7082eb68e9584761df0b8397564c6f8a432770570cbc6` |

官方附件：[2023 年电力排放因子 PDF](https://www.mee.gov.cn/xxgk2018/xxgk/xxgk01/202512/W020251231726284332528.pdf)、[2025 年版清单指南 PDF](https://www.mee.gov.cn/xxgk2018/xxgk/xxgk05/202601/W020260104720924663816.pdf)。

## 哈希与复现

| 随仓库文件 | SHA-256 |
|---|---|
| `baselines_2026.json` | `ab61723438296dd999ce2aaa5dbf37429aa075ccfda3904c3c6b6c070261d667` |
| `NEFBA_2026_public.xlsx` | `26e4f5c78d9fe20cb5cd51c073815157566711b53278a1f9118d7726ab60ad1b` |

重新生成账户基线：

```bash
cd calculator
python3 tools/extract_nefba.py
python3 tools/extract_nefba.py --check
node tools/build_accounts.js
node tools/build_accounts.js --check
node tools/build_economic.js
node tools/verify_economic.js
node tools/build_local_accounts.js --check
# 仅本地保留 docs/research/ 归档时，严格要求 18 份全部存在并匹配哈希
node tools/build_local_accounts.js --check --verify-archives
node --test
```
