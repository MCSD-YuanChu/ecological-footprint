# 全国一手资料历史数据集

本目录保存许可允许公开分发的派生数据。原始工件先归档到本地忽略目录 `docs/research/`，记录官方 URL、数据年、发布日期、表名和 SHA-256；浏览器运行时不联网。完整历史指官方来源实际覆盖的全部可得年份，不用插值、邻年或 0 补造连续序列。

## 数据集与覆盖

| 数据集 | 文件 | 官方覆盖 | 记录数 | 许可 |
|---|---|---|---:|---|
| NEFBA 2026 中国与世界 | `../baselines_2026.json` | 1961—2025，65 年 | 130 个地区年 | CC BY-SA 4.0 |
| FAOSTAT 作物与畜牧生产/单产 | `faostat_qcl.json` | 1961—2024，64 年 | 80,643 | CC BY 4.0 及 FAO 补充条款 |
| FAOSTAT 林业生产与贸易 | `faostat_forestry.json` | 1961—2024，64 年 | 32,715 | 同上 |
| FAOSTAT 作物与畜牧贸易 | `faostat_trade.json` | 1961—2024，64 年 | 238,312 | 同上 |
| FishStat 中国渔业生产 | `fishstat_production_china.json` | 1950—2024，75 年 | 16,756 | 同上 |
| FishStat 中国水产贸易 | `fishstat_trade_china.json` | 1976—2024，49 年 | 22,407 | 同上 |
| 生态环境部电力 CO₂ 因子 | `electricity_factors.json` | 2021—2023，3 年 | 120 | 官方数值与链接引用；原件仅本地 |
| Global Carbon Budget 2025 中国与世界 | `gcb_china_world.json` | 1850—2024，175 年；消费/转移 1990 起 | 1,540 | CC BY 4.0 |

NEFBA 2024—2025 是来源估计年，只保留官方总量和空分项，不回填 2023。FAO 数据集包含 China 与 World；FishStat 使用 UN code 156 的中国记录。电力因子按公告实际列示的全国、区域和省级地区收录，未列地区不补造。GCB 使用 MtC/yr，不把碳当 CO₂；属地、消费、转移与 BLUE/OSCAR/LUCE 土地变化模型分列，官方空白保留为 `null`。

## Schema 与索引

FAO、FishStat 和电力数据采用 `ef-historical-dataset/v1`：`fields` 定义列名，`records` 为等宽数组，保留官方年份、单位、原始 flag/status、真实零值和空值。`meta` 保存来源 URL、版本、原始文件哈希、覆盖范围、原始行数与筛选行数。

`index.json` 是 `ef-historical-index/v1`，记录全部公开数据集的相对路径、记录数、来源、许可、覆盖和文件 SHA-256。FAO 大文件当前用于离线复算，不加入浏览器首屏；应用需要时按指标分片生成传统 UMD，核心只接收注入数据。

## 重建与校验

```bash
cd calculator
python3 tools/extract_nefba.py --check
node tools/build_accounts.js --check
export EF_RESEARCH_DIR=/path/to/docs/research
python3 tools/extract_faostat.py --check
python3 tools/extract_fishstat.py --check
python3 tools/extract_electricity.py --check
python3 tools/extract_gcb.py --check
node tools/verify_historical.js
node tools/build_historical.js --check
node --test tests/historical_data.test.js tests/electricity_data.test.js
```

本地原始文件缺席时，公开 JSON、索引及结构测试仍可运行；原始文件存在但哈希不符、重复键或覆盖不符时，提取和校验必须失败。

## 受限资料与地方源包

国家统计局和地方统计年鉴中未核明整表再分发许可的原件、完整观测表只保留在本地研究库，公开仓库仅保留许可允许的数值引用、URL 和覆盖登记。长汀 250 份官方原件、三明 45 份原件均已本地归档并校验；完整地方消费、能源或土地资料仍未取得的项目显式缺失，不能用全国平均或论文值冒充地方实测。

`nbs_public_china.json` 使用 `ef-historical-coverage/v1`，是 **coverage-only / partial** 登记而非数值数据集：含 175 个公开来源条目、147 个版次表；本地另有 624 条提取/转录值。人口、GDP、消费和能源跨版年份并集不表示同口径连续序列，早期 JS 提示页、许可受限和未核实年份不进入完整记录统计。该文件在 `index.json` 的 `coverageRegistries` 单列，不通过 `verifyDataset` 的数值完整性检查。

`nbs_recovered_china.json` 追加登记 98 份实际核到的官方表：80 份来自原拒收表的同版英文/图表替代，18 份来自 2000/2001 版。现价 GDP 新增 1952—1977 共 26 年；能源生产/消费补入多个早期和断档年份；综合、油、煤、电平衡表新增实际发布选年。仍有 24 份受限表未补，1991—1994 综合平衡等缺口继续保留。未标“年末”的人口对照和不同消费口径没有合并，未绕过注册、验证码或访问控制。

## 同口径复算派生数据

`changting_reconstruction.json` 使用 `ef-paper-reconstruction/v1`，登记长汀 250 份官方原件哈希、423 行现有历史序列、1999—2009 共 11 年生产代理分项复算，以及 2000—2005 与论文表 3 的六年差异。完整本地提取文件保存在忽略目录 `changting-primary/changting-history.json`；公开派生文件不复制受限原始表。完整人均 EF 始终为 `null`，索引在 `reconstructions` 单列。报告见 [长汀同口径复算与论文差异校验](../../../docs/长汀_同口径复算与论文差异校验.md)。

```bash
node tools/reconstruct_changting.js --archive /path/to/changting-primary --check
```
