# 本地账户原始数据适配层（ef-local-accounts/v1）

本目录是“四地可核原始地方数据”的只读适配层，不计算完整生态足迹、消费账户或生态赤字。每条记录只列逐项可核原值及缺口，缺失值用 `null` 或空数组并在 `missing` 中登记，绝不用 0 或旧值填。

## 文件与运行

| 文件 | 作用 |
|---|---|
| `calculator/data/local/accounts.json` | 4 条记录与来源登记册（手工维护的输入） |
| `calculator/tools/build_local_accounts.js` | 校验 accounts.json 并生成离线 UMD，支持 `--check` |
| `calculator/src/local_accounts.js` | 自动生成的 UMD（请勿手改） |
| `calculator/tests/local_accounts.test.js` | 数据边界、UMD、get 与来源哈希测试 |

在 `calculator/` 下运行：

```bash
node tools/build_local_accounts.js
node tools/build_local_accounts.js --check
node --test tests/local_accounts.test.js
```

## 导出接口

```js
const api = require('./src/local_accounts.js'); // 浏览器：window.EF.localAccounts
api.SCHEMA_VERSION; // 'ef-local-accounts/v1'
api.records;        // 4 条记录
api.get('sanming', 2020); // record；也接受 '三明市'、'sanming-2020'；无记录返回 null
```

UMD 同时支持 CommonJS 与浏览器传统 `<script>`，无依赖、无运行时网络，`file://` 可加载。生成文件不携带 `docs/research/` 本地路径。

## 记录形状

| 字段 | 说明 |
|---|---|
| `id`, `city`, `name`, `year` | `sanming-2020`、`sanming-2023`、`fujian-2010`、`changting-2003` |
| `population` | `{value,source,url,dataYear,confidence,note}`；三明 2020 另有 `timePoint` 记七普 2486450 的标准时点 |
| `areas` | 六类面积（ha）：crop/orchard/forest/grazing/fishing/built，未知为 `null` |
| `areaProvenance` | 每个面积键的来源标签：`official`、`paper`、`derived`、`included-in-crop`、`unknown`、`true-zero` 分开；`included-in-crop` 只能并入耕地一次；未知 `null` 不得写 0 |
| `unmodelledAreas` | 不进入上述模型的面积，逐项含 value/unit/provenance；三明 2023 的湿地 480.07 与未分配水域 2332.89 在此 |
| `production` | `{bio,energy,builtUp_ha,missing,scope}`；bio 是官方产量，不是消费量 |
| `householdConsumption` | `{bio,energy,missing,scope}`；食品人均实物量；缺失项保持在 missing |
| `industrialEnergy` | `{input,missing,scope}`；只列规模以上工业原值，非全社会 |
| `trade` | 固定 `{status:'missing',missing}`，不构造贸易量或隐含排放 |
| `opts` | 沿用区域页参数选项（eqfSet/yfSet/yieldSet/oceanMode） |
| `sources` | 本记录引用的来源 id 数组，指向顶层 `sources` |

## 四地边界速览

| 记录 | 已核要点 | 禁止的补法 |
|---|---|---|
| 三明 2020 | 年末常住人口 2490000；七普 2486450 只标时点；食品年鉴 13/13 项；土地为论文 transcript | 不把七普当时年末人口；不用论文总量补年鉴冲突 |
| 三明 2023 | areas official；园地 63285.33 标 included-in-crop；食品仅 8/13 项；湿地/未分配水域另列 | 非官方 fishing 是 derived 小计；缺项不补 0 |
| 福建 2010 | areas 全部 derived（论文承载力反推重建，非原表）；人口 36930000 official | 食品未归档，`householdConsumption.bio` 必须空，不拿论文回填 |
| 长汀 2003 | 人口 492370；生产 7 项；论文表2土地全部 paper | 不用 493000 论文推算人口；生产量不是消费量 |

更多来源见 `docs/research/local-accounts/MANIFEST.md` 与 `accounts.json` 的 `sources`。
