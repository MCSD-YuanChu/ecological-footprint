/* 自动生成：calculator/tools/build_local_accounts.js；请勿手改。数据来源见 calculator/data/local/。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.EF = root.EF || {}; root.EF.localAccounts = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var DATA =   {
    "schemaVersion": "ef-local-accounts/v1",
    "dataCutoffAt": "2026-12-22",
    "description": "四地可核原始地方数据适配层。只汇总逐项来源与缺口，不计算完整生态足迹或消费账户；缺失用 null 或空数组并在 missing 登记，绝不用 0 或旧值补。",
    "missingPolicy": "numeral missing => null or []; a 0 is only a source-reported true zero and its areaProvenance is true-zero",
    "provenanceLegend": {
      "official": "官方统计原表或官方公告原值",
      "paper": "论文原表转录（非官方调查原表）",
      "derived": "由已核数值按明示口径反推或相加，不是原表独立观测",
      "included-in-crop": "该园地原值单列，核算时只可并入耕地一次，不得与耕地重复相加",
      "unknown": "未取得，值为 null，不得写 0",
      "true-zero": "原表明确写 0，才可为 0；与 unknown 分开"
    },
    "records": [
      {
        "id": "sanming-2020",
        "city": "sanming",
        "name": "三明市",
        "year": 2020,
        "boundary": "三明市全市行政域",
        "population": {
          "value": 2490000,
          "source": "三明统计年鉴2024 表3-2 历年常住人口",
          "url": "http://tjj.sm.gov.cn/xxgk/tjnj/2024tjnj/cn/0302.html",
          "dataYear": 2020,
          "confidence": "high",
          "note": "2020 年末常住人口 249.00 万人，换算为 2490000。三明市第七次全国人口普查标准时点 2020-11-01 零时 2486450 人另记于 timePoint，不是年末人口，不作为 population.value。论文需求侧 2878600 人经年鉴核对为 2020 年末户籍人口，不能当常住人口。",
          "timePoint": {
            "value": 2486450,
            "asOf": "2020-11-01T00:00:00",
            "label": "三明市第七次全国人口普查标准时点",
            "source": "三明市第七次全国人口普查公报（第一号）",
            "url": "https://www.sm.gov.cn/zw/tjxx/tjgb/202106/t20210601_1669889.htm",
            "dataYear": 2020,
            "note": "2020-11-01 零时标准时点常住人口；非年末存量，不作为 population.value。"
          }
        },
        "areas": {
          "crop": 188725.5,
          "orchard": 47475.6,
          "forest": 1866458.4,
          "grazing": 142.7,
          "fishing": 18104,
          "built": 54952.7
        },
        "areaProvenance": {
          "crop": "paper",
          "orchard": "paper",
          "forest": "paper",
          "grazing": "paper",
          "fishing": "derived",
          "built": "paper",
          "otherAgri": "paper",
          "unused": "paper"
        },
        "areaNotes": {
          "crop": "戚晓芳论文表1转录：188725.5 公顷。",
          "orchard": "论文表1转录：47475.6 公顷；表4供给未单列，是否并入耕地不明。",
          "forest": "论文表1转录：1866458.4 公顷。",
          "grazing": "论文表1转录：142.7 公顷。",
          "built": "论文表1转录：54952.7 公顷。",
          "fishing": "表4供给侧水域人均 0.0073 hm²/人无表1对应地类，按论文供给侧隐含人口 248 万反推 18104 公顷，标 derived；不是实测水面，且与表1总面积不可同时相加。",
          "otherAgri": "论文表1转录：62677.4 公顷，未并入六类。",
          "unused": "论文表1转录：72446.4 公顷，未并入六类。"
        },
        "reportedTotalArea": 2292878.7,
        "unmodelledAreas": [
          {
            "id": "otherAgri",
            "name": "其他农用地",
            "value": 62677.4,
            "unit": "ha",
            "provenance": "paper",
            "sourceId": "sanming-paper-qi-2022",
            "note": "论文表1原列；不纳入六类供给，不能忽略或当零。"
          },
          {
            "id": "unused",
            "name": "未利用地",
            "value": 72446.4,
            "unit": "ha",
            "provenance": "paper",
            "sourceId": "sanming-paper-qi-2022",
            "note": "论文表1原列；不纳入六类供给。"
          },
          {
            "id": "wetland",
            "name": "湿地",
            "value": null,
            "unit": "ha",
            "provenance": "unknown",
            "sourceId": null,
            "note": "2020 年末全市同口径国土变更调查未核到；留空不补 0。"
          }
        ],
        "production": {
          "bio": [],
          "energy": [],
          "builtUp_ha": 54952.7,
          "missing": [
            "production.bio",
            "production.energy"
          ],
          "scope": "三明市 2020 年；production 只登记已核生产量。无已核全市农业产量原表，bio 留空；builtUp_ha 取论文表1建设用地转录 54952.7 公顷；不冒充消费量。"
        },
        "householdConsumption": {
          "bio": [
            {
              "item": "粮食",
              "value": 166.03,
              "unit": "公斤/人"
            },
            {
              "item": "油脂类",
              "value": 10.31,
              "unit": "公斤/人"
            },
            {
              "item": "肉类",
              "value": 24.32,
              "unit": "公斤/人"
            },
            {
              "item": "蛋类及蛋制品",
              "value": 11.99,
              "unit": "公斤/人"
            },
            {
              "item": "奶和奶制品",
              "value": 10.64,
              "unit": "公斤/人"
            },
            {
              "item": "禽类",
              "value": 24.35,
              "unit": "公斤/人"
            },
            {
              "item": "蔬菜及菜制品",
              "value": 103.09,
              "unit": "公斤/人"
            },
            {
              "item": "水产品",
              "value": 15.64,
              "unit": "公斤/人"
            },
            {
              "item": "糖果糕点类",
              "value": 5.15,
              "unit": "公斤/人"
            },
            {
              "item": "干鲜瓜果类",
              "value": 47.85,
              "unit": "公斤/人"
            },
            {
              "item": "茶叶",
              "value": 0.26,
              "unit": "公斤/人"
            },
            {
              "item": "烟叶",
              "value": 36.81,
              "unit": "公斤/人"
            },
            {
              "item": "酒",
              "value": 12.2,
              "unit": "公斤/人"
            }
          ],
          "energy": [],
          "missing": [
            "householdConsumption.energy"
          ],
          "itemCount": 13,
          "presentCount": 13,
          "scope": "《三明统计年鉴2021》表5-15 全体居民人均食品消费量（实物量），13/13 项均有原值。是人均消费，不是总量；能源消费未取得。",
          "missingBioCount": 0
        },
        "industrialEnergy": {
          "input": [
            {
              "id": "electricity",
              "name": "电力",
              "value": 1044539,
              "unit": "万千瓦时"
            },
            {
              "id": "naturalGas",
              "name": "天然气",
              "value": 2100,
              "unit": "万立方米"
            }
          ],
          "missing": [
            "industrialEnergy.totalEnergy",
            "industrialEnergy.allFuels",
            "industrialEnergy.fullBoundary"
          ],
          "scope": "《三明统计年鉴2021》表9-9 规模以上工业企业生产消费原值，仅摘录电力、天然气两项；≠全社会能源消费，且不是终端消费；全市能源平衡表未取得。"
        },
        "trade": {
          "status": "missing",
          "missing": [
            "trade.imports",
            "trade.exports",
            "trade.balance",
            "trade.embodiedLand"
          ],
          "note": "没有可核的进出口贸易量、隐含排放或贸易调整资料，不构造。"
        },
        "opts": {
          "eqfSet": "legacy-1999",
          "yfSet": "italy-1999",
          "yieldSet": "legacy-1990s",
          "oceanMode": "account"
        },
        "notes": [
          "三明 2020 的 year 是数据年；人口采用 24-0302 的年末常住人口 249.00 万，不沿用七普时点值。",
          "论文表2的蛋类 70093.91 吨、禽类 34514.41 吨与 2021 年鉴 5-15 禽类 24.35、蛋类及蛋制品 11.99 的对应次序相反，不用论文总量回填。",
          "土地为论文表1转录，非国土调查原表；只有 fishing 由表4供给侧人均 0.0073 hm²/人 × 论文隐含人口 248 万反推 18104 公顷，标 derived。",
          "表1七类合计（含其他农用地、未利用地）为 2292878.7 公顷，不含水域；加入派生水域后为 2310982.7 公顷，高于全市 2296500 公顷，故水域仅作派生估算，不能视为官方土地合计内面积。"
        ],
        "sources": [
          "sanming-yearbook-2024-0302",
          "sanming-yearbook-2024-0303",
          "sanming-census-7-2020",
          "sanming-yearbook-2021-0515",
          "sanming-yearbook-2021-0909",
          "sanming-paper-qi-2022"
        ]
      },
      {
        "id": "sanming-2023",
        "city": "sanming",
        "name": "三明市",
        "year": 2023,
        "boundary": "三明市全市行政域",
        "population": {
          "value": 2429000,
          "source": "三明统计年鉴2024 表3-5 分县（市、区）常住人口情况",
          "url": "http://tjj.sm.gov.cn/xxgk/tjnj/2024tjnj/cn/0305.html",
          "dataYear": 2023,
          "confidence": "high",
          "note": "2023 年末常住人口 242.9 万人，换算为 2429000；与 2023 年市统计公报同值。原表为四舍五入到 0.1 万的公布值，不代表个位计数。"
        },
        "areas": {
          "crop": 164322.42,
          "orchard": 63285.33,
          "forest": 1891818.75,
          "grazing": 11474.41,
          "fishing": 40663.71,
          "built": 92844.77
        },
        "areaProvenance": {
          "crop": "official",
          "orchard": "included-in-crop",
          "forest": "official",
          "grazing": "official",
          "fishing": "derived",
          "built": "derived",
          "wetland": "official",
          "waterUnallocated": "derived"
        },
        "areaNotes": {
          "crop": "2023 年度国土变更调查（统一时点 2023-12-31）耕地 164322.42 公顷原值。",
          "orchard": "公告（二）园地 63285.33 公顷原值，单列；核算时并入耕地一次，不得与耕地重复相加，故标 included-in-crop。",
          "forest": "公告（三）林地 1891818.75 公顷原值；碳吸收无单独供给。",
          "grazing": "公告（四）草地 11474.41 公顷（其中人工牧草地 8.32）；全部草地作牧场的适用性待核。",
          "built": "公告（六）城镇村及工矿 61289.21 +（七）交通运输 31555.56 = 92844.77 公顷（含农村道路 11779.36）；derived 为两个 official 原值之和。",
          "fishing": "公告（八）水域及水利设施中的河流水面 23353.41 + 水库水面 13373.72 + 坑塘水面 3936.58 = 40663.71 公顷；是 derived 水面小计，不是官方渔业面积，不含沟渠 1758.41 与水工建筑用地 574.48。"
        },
        "unmodelledAreas": [
          {
            "id": "wetland",
            "name": "湿地（均为内陆滩涂）",
            "value": 480.07,
            "unit": "ha",
            "provenance": "official",
            "sourceId": "sanming-land-change-2023",
            "note": "公告（五）原值；不能误称已包括在（八）水域及水利设施内；未纳入 modelled areas。"
          },
          {
            "id": "waterUnallocated",
            "name": "未分配水域（沟渠+水工建筑用地）",
            "value": 2332.89,
            "unit": "ha",
            "provenance": "derived",
            "sourceId": "sanming-land-change-2023",
            "note": "（八）42996.60 − fishing 40663.71 = 2332.89；等于沟渠 1758.41 + 水工建筑用地 574.48，未分配、不能计入渔业用水。"
          }
        ],
        "production": {
          "bio": [
            {
              "item": "粮食",
              "value": 95.88,
              "unit": "万吨"
            },
            {
              "item": "猪牛羊肉",
              "value": 175447,
              "unit": "吨"
            },
            {
              "item": "水产品",
              "value": 119187,
              "unit": "吨"
            }
          ],
          "energy": [],
          "builtUp_ha": 92844.77,
          "missing": [
            "production.energy",
            "production.bio.complete-coverage"
          ],
          "scope": "《2023年三明市国民经济和社会发展统计公报》的粮食、猪牛羊肉、水产品产量（生产量，不是消费量），仅这三项；不把产量当消费。builtUp_ha 为公告（六）+（七）的建设用地合计。"
        },
        "householdConsumption": {
          "bio": [
            {
              "item": "粮食",
              "value": 170.95,
              "unit": "公斤/人"
            },
            {
              "item": "油脂类",
              "value": 12.22,
              "unit": "公斤/人"
            },
            {
              "item": "肉类",
              "value": 48.84,
              "unit": "公斤/人"
            },
            {
              "item": "蛋类及蛋制品",
              "value": 15.69,
              "unit": "公斤/人"
            },
            {
              "item": "奶和奶制品",
              "value": 14.62,
              "unit": "公斤/人"
            },
            {
              "item": "禽类",
              "value": 22.65,
              "unit": "公斤/人"
            },
            {
              "item": "蔬菜及菜制品",
              "value": 126.47,
              "unit": "公斤/人"
            },
            {
              "item": "水产品",
              "value": 18.32,
              "unit": "公斤/人"
            }
          ],
          "energy": [],
          "missing": [
            "householdConsumption.bio.糖果糕点类",
            "householdConsumption.bio.干鲜瓜果类",
            "householdConsumption.bio.茶叶",
            "householdConsumption.bio.烟叶",
            "householdConsumption.bio.酒",
            "householdConsumption.energy"
          ],
          "itemCount": 13,
          "presentCount": 8,
          "scope": "《三明统计年鉴2024》表5-15 全体居民人均食品消费量（实物量）：13 项中仅 8 项有原值，5 项原表空白或符号，留空不得补 0。2022 年起取消干鲜瓜果类等指标；糖果糕点不是食糖。能源消费未取得。",
          "missingBioCount": 5
        },
        "industrialEnergy": {
          "input": [
            {
              "id": "electricity",
              "name": "电力",
              "value": 1110471,
              "unit": "万千瓦时"
            },
            {
              "id": "naturalGas",
              "name": "天然气",
              "value": 4008,
              "unit": "万立方米"
            }
          ],
          "missing": [
            "industrialEnergy.totalEnergy",
            "industrialEnergy.allFuels",
            "industrialEnergy.fullBoundary"
          ],
          "scope": "《三明统计年鉴2024》表9-9 规模以上工业企业生产消费原值，仅摘录电力、天然气两项；是全表里的规上工业口径，不是全社会终端消费；不能把 1110471 万千瓦时当全社会用电量。"
        },
        "trade": {
          "status": "missing",
          "missing": [
            "trade.imports",
            "trade.exports",
            "trade.balance",
            "trade.embodiedLand"
          ],
          "note": "没有可核贸易量或隐含排放；不从全国值推补。"
        },
        "opts": {
          "eqfSet": "nfa-2026-derived",
          "yfSet": "china-2026-derived",
          "yieldSet": "fao-2024",
          "oceanMode": "account"
        },
        "notes": [
          "三明 2023 仅土地底表与人口可用，无能源平衡表、无完整消费，不能计算总足迹。",
          "园地 63285.33 在 areaProvenance 标 included-in-crop：只可在承载力折算时并入耕地一次，不得再次加总。",
          "湿地 480.07 与未分配水域 2332.89 放在 unmodelledAreas，不混进 fisheries 或 areas。"
        ],
        "sources": [
          "sanming-yearbook-2024-0305",
          "sanming-yearbook-2024-0515",
          "sanming-yearbook-2024-0909",
          "sanming-land-change-2023",
          "sanming-stat-bulletin-2023"
        ]
      },
      {
        "id": "fujian-2010",
        "city": "fujian",
        "name": "福建省",
        "year": 2010,
        "boundary": "福建省全省行政域",
        "population": {
          "value": 36930000,
          "source": "福建统计年鉴2011 表3-1 主要年份年末总人口及人口变动",
          "url": "https://tjj.fujian.gov.cn/tongjinianjian/dz2011/cn/html/0301.htm",
          "dataYear": 2010,
          "confidence": "high",
          "note": "2010 年末常住人口 3693 万人，换算为 36930000。是官方统计原值；不是七普口径，也不是户籍人口。"
        },
        "areas": {
          "crop": 2024941.25,
          "orchard": null,
          "forest": 6256412.9,
          "grazing": 1026.12,
          "fishing": 107560.09,
          "built": 415724.55
        },
        "areaProvenance": {
          "crop": "derived",
          "orchard": "unknown",
          "forest": "derived",
          "grazing": "derived",
          "fishing": "derived",
          "built": "derived"
        },
        "areaNotes": {
          "crop": "由论文表1/表2承载力人均值按 36930000 人口反推的现有重建输入（估算）；非土地调查原表，标 derived。",
          "forest": "由论文承载力人均值反推的现有重建输入（估算）；非土地调查原表，标 derived。",
          "grazing": "由论文承载力人均值反推的现有重建输入（估算）；数值为四舍五入重建，标 derived。",
          "fishing": "由论文承载力人均值反推的现有重建输入（估算）；不是水域调查面积，标 derived。",
          "built": "由论文承载力人均值反推的现有重建输入（估算）；与现有 regional 重建输入 builtUp_ha=408470 不同，分别原样保留。",
          "orchard": "论文未给园地面积，无原表；留 null，不得写 0。"
        },
        "unmodelledAreas": [
          {
            "id": "orchard",
            "name": "园地",
            "value": null,
            "unit": "ha",
            "provenance": "unknown",
            "sourceId": null,
            "note": "无原表、无论文数值；未知留空，不以 0 代。"
          }
        ],
        "production": {
          "bio": [],
          "energy": [],
          "builtUp_ha": 408470,
          "missing": [
            "production.bio",
            "production.energy"
          ],
          "scope": "福建 2010 重建输入（估算）：bio、energy 未使用反推消费量；builtUp_ha=408470 为现有重建输入的估算，非原表。土地面积均为按论文承载力反推的 derived，不是土地调查原表。"
        },
        "householdConsumption": {
          "bio": [],
          "energy": [],
          "missing": [
            "householdConsumption.bio",
            "householdConsumption.energy"
          ],
          "itemCount": null,
          "presentCount": 0,
          "scope": "食品原表未归档，不得使用；不拿论文人均足迹或重建估算回填。2010 年福建没有可核的食品实物消费原表。",
          "missingBioCount": null
        },
        "industrialEnergy": {
          "input": [
            {
              "id": "rawcoal_terminal",
              "name": "原煤终端消费量",
              "value": 31631900,
              "unit": "吨"
            },
            {
              "id": "coke_terminal",
              "name": "焦炭终端消费量",
              "value": 6845400,
              "unit": "吨"
            },
            {
              "id": "electricity_terminal",
              "name": "电力终端消费量",
              "value": 123309000000,
              "unit": "千瓦时"
            }
          ],
          "missing": [
            "industrialEnergy.allFuels",
            "industrialEnergy.fullBoundary"
          ],
          "scope": "《福建统计年鉴2011》表6-13 福建能源平衡表（实物量）2010 四.终端消费量：仅摘录原煤、焦炭、电力三项官方原值；其余燃料未列，不得当全量。"
        },
        "trade": {
          "status": "missing",
          "missing": [
            "trade.imports",
            "trade.exports",
            "trade.balance",
            "trade.embodiedLand"
          ],
          "note": "未取得可核贸易量或隐含排放；不从论文人均足迹反推。"
        },
        "opts": {
          "eqfSet": "nfa-2026-derived",
          "yfSet": "china-2026-derived",
          "yieldSet": "legacy-1990s",
          "oceanMode": "account"
        },
        "notes": [
          "福建 2010 的 areas 全部为 derived：按论文表1/表2承载力人均值反推的现有重建输入（估算），不得称 official 或原表。",
          "食品相关原表未归档，householdConsumption.bio 必须留空并登记 missing，不得用论文人均足迹或反推量代替。",
          "人口采用官方《福建统计年鉴2011》3-1 的 3693 万，不能沿用 2006—2010 中间年份其他值。"
        ],
        "sources": [
          "fujian-yearbook-2011-0301",
          "fujian-energy-balance-2010",
          "fujian-paper-zheng-2012"
        ]
      },
      {
        "id": "changting-2003",
        "city": "changting",
        "name": "长汀县",
        "year": 2003,
        "boundary": "长汀县全县行政域",
        "population": {
          "value": 492370,
          "source": "福建统计年鉴2004 表17-6 年末户籍统计人口数（2003年）",
          "url": "https://tjj.fujian.gov.cn/tongjinianjian/dz04/xls/1706.xls",
          "dataYear": 2003,
          "confidence": "high",
          "note": "2003 年末户籍统计人口 49.237 万人，换算为 492370；是户籍人口，不是常住人口或人口普查值。论文表 2 推算的 493000 不采用。"
        },
        "areas": {
          "crop": 28846.78,
          "orchard": null,
          "forest": 254536.65,
          "grazing": 99.69,
          "fishing": 5143.85,
          "built": 5536.71
        },
        "areaProvenance": {
          "crop": "paper",
          "orchard": "unknown",
          "forest": "paper",
          "grazing": "paper",
          "fishing": "paper",
          "built": "paper"
        },
        "areaNotes": {
          "crop": "马璇等论文表2原列：28846.78 公顷；论文内部来源《长汀县国土资源局土地利用与变化分析报告》网上查不到，标 paper。",
          "forest": "论文表2原列：254536.65 公顷。",
          "grazing": "论文表2原列：99.69 公顷；表1与表2牧草地均衡因子冲突（表1 0.47，表2列1.35）。",
          "fishing": "论文表2原列：5143.85 公顷。",
          "built": "论文表2原列：5536.71 公顷。",
          "orchard": "论文表2无园地面积，留 null，不得写 0。"
        },
        "unmodelledAreas": [
          {
            "id": "orchard",
            "name": "园地",
            "value": null,
            "unit": "ha",
            "provenance": "unknown",
            "sourceId": null,
            "note": "论文表2无此项；未知留空，不以 0 代。"
          }
        ],
        "production": {
          "bio": [
            {
              "item": "粮食",
              "value": 149875,
              "unit": "吨"
            },
            {
              "item": "油料",
              "value": 5954,
              "unit": "吨"
            },
            {
              "item": "甘蔗",
              "value": 6707,
              "unit": "吨"
            },
            {
              "item": "茶叶",
              "value": 1036,
              "unit": "吨"
            },
            {
              "item": "水果",
              "value": 38273,
              "unit": "吨"
            },
            {
              "item": "肉类",
              "value": 46825,
              "unit": "吨"
            },
            {
              "item": "水产品",
              "value": 6741,
              "unit": "吨"
            }
          ],
          "energy": [],
          "builtUp_ha": 446.96,
          "missing": [
            "production.energy",
            "production.bio.complete-coverage"
          ],
          "scope": "《福建统计年鉴2004》表17-20 主要农产品产量（2003年）7 项：粮食、油料、甘蔗、茶叶、水果、肉类、水产品；是生产量，不是消费量。builtUp_ha=446.96 为现有重建输入估算，与论文表2 built 5536.71 分米不同口径，原样保留。"
        },
        "householdConsumption": {
          "bio": [],
          "energy": [],
          "missing": [
            "householdConsumption.bio",
            "householdConsumption.energy"
          ],
          "itemCount": null,
          "presentCount": 0,
          "scope": "2003 年长汀未取得城乡食品实物消费量、分能源消费；不得用产量、播种面积、消费金额或论文人均足迹补位。",
          "missingBioCount": null
        },
        "industrialEnergy": {
          "input": [],
          "missing": [
            "industrialEnergy.input",
            "industrialEnergy.totalEnergy"
          ],
          "scope": "2003 年长汀未取得分品种能源消费或全社会用电量，留空；不得用论文碳足迹折算的 160456430 千瓦时冒充实测。"
        },
        "trade": {
          "status": "missing",
          "missing": [
            "trade.imports",
            "trade.exports",
            "trade.balance",
            "trade.embodiedLand"
          ],
          "note": "未取得贸易量或隐含排放；不用上级均值或全国值填补。"
        },
        "opts": {
          "eqfSet": "nfa-2026-derived",
          "yfSet": "china-2026-derived",
          "yieldSet": "legacy-1990s",
          "oceanMode": "account"
        },
        "notes": [
          "长汀 2003 人口取《福建统计年鉴2004》17-6 户籍人口 492370，不采用论文表2反推的约 49.3 万；不得把 493000 当实测。",
          "长汀 2003 的 areas 是论文表2的 paper 土地，非官方国土调查；不能标 official。",
          "生产 7 项为统计年鉴 17-20 原表产量，只作 production，不等于消费量；消费、能源、贸易全部缺失。"
        ],
        "sources": [
          "changting-yearbook-2004-1706",
          "changting-yearbook-2004-1720",
          "changting-paper-ma-2007"
        ]
      }
    ],
    "sources": [
      {
        "id": "sanming-yearbook-2024-0302",
        "title": "三明统计年鉴2024 表3-2 历年常住人口",
        "publisher": "三明市统计局",
        "url": "http://tjj.sm.gov.cn/xxgk/tjnj/2024tjnj/cn/0302.html",
        "dataYears": [
          2020,
          2023
        ],
        "publishedAt": "2025-02-21",
        "sourceType": "official-yearbook",
        "sha256": "3b67d3fe0c707c9e7755fcf051c2db9beac25aad62ec42781dbdfb000b8c9427"
      },
      {
        "id": "sanming-yearbook-2024-0303",
        "title": "三明统计年鉴2024 表3-3 主要年份常住人口城镇化率",
        "publisher": "三明市统计局",
        "url": "http://tjj.sm.gov.cn/xxgk/tjnj/2024tjnj/cn/0303.html",
        "dataYears": [
          2020,
          2023
        ],
        "publishedAt": "2025-02-21",
        "sourceType": "official-yearbook",
        "sha256": "307fd942f5b0d8d1bdfc1787d3f76c2a746e3724707eac25039d2d4e67ca59ba"
      },
      {
        "id": "sanming-yearbook-2024-0305",
        "title": "三明统计年鉴2024 表3-5 分县（市、区）常住人口情况",
        "publisher": "三明市统计局",
        "url": "http://tjj.sm.gov.cn/xxgk/tjnj/2024tjnj/cn/0305.html",
        "dataYears": [
          2023
        ],
        "publishedAt": "2025-02-21",
        "sourceType": "official-yearbook",
        "sha256": "e68fef7ea7d1589c0c75c213ef4d3ed1fc99129f72ea255eb31c99d99de6018a"
      },
      {
        "id": "sanming-yearbook-2024-0515",
        "title": "三明统计年鉴2024 表5-15 全体居民人均食品消费情况",
        "publisher": "三明市统计局",
        "url": "http://tjj.sm.gov.cn/xxgk/tjnj/2024tjnj/cn/0515.html",
        "dataYears": [
          2013,
          2023
        ],
        "publishedAt": "2025-02-21",
        "sourceType": "official-yearbook",
        "sha256": "b8ff0a7c94b485332b30435905f40d8a2f199c4919b431605e877caf1b8d4be9"
      },
      {
        "id": "sanming-yearbook-2024-0909",
        "title": "三明统计年鉴2024 表9-9 规模以上工业企业能源购进、消费及库存",
        "publisher": "三明市统计局",
        "url": "http://tjj.sm.gov.cn/xxgk/tjnj/2024tjnj/cn/0909.htm",
        "dataYears": [
          2023
        ],
        "publishedAt": "2025-02-21",
        "sourceType": "official-yearbook",
        "sha256": "277eef274089174f8c13202f32d551d0af29b97fa0fd766969226cc5bfea692a"
      },
      {
        "id": "sanming-yearbook-2024-0301",
        "title": "三明统计年鉴2024 表3-1 主要年份户籍统计人口构成",
        "publisher": "三明市统计局",
        "url": "http://tjj.sm.gov.cn/xxgk/tjnj/2024tjnj/cn/0301.html",
        "dataYears": [
          2020,
          2023
        ],
        "publishedAt": "2025-02-21",
        "sourceType": "official-yearbook",
        "sha256": "98cae411c7f55345a04028d481b147717160f284e6dd2da4efb8e20c8026974a"
      },
      {
        "id": "sanming-yearbook-2021-0515",
        "title": "三明统计年鉴2021 表5-15 全体居民人均食品消费情况",
        "publisher": "三明市统计局",
        "url": "http://tjj.sm.gov.cn/xxgk/tjnj/2021tjnj/cn/html/0515.html",
        "dataYears": [
          2020
        ],
        "publishedAt": "2021-11-25",
        "sourceType": "official-yearbook",
        "sha256": "265c13fd420893e759d241bb116b2615a837c2e07279b96328b268cacab49d83"
      },
      {
        "id": "sanming-yearbook-2021-0909",
        "title": "三明统计年鉴2021 表9-9 规模以上工业企业能源购进、消费及库存",
        "publisher": "三明市统计局",
        "url": "http://tjj.sm.gov.cn/xxgk/tjnj/2021tjnj/cn/html/0909.html",
        "dataYears": [
          2020
        ],
        "publishedAt": "2021-11-25",
        "sourceType": "official-yearbook",
        "sha256": "7127d6be356f3173250c5fa5e81ebf63878b474a0d88d18b176908ab109e2238"
      },
      {
        "id": "sanming-yearbook-2021-0303",
        "title": "三明统计年鉴2021 表3-3 分县（市、区）常住人口情况",
        "publisher": "三明市统计局",
        "url": "http://tjj.sm.gov.cn/xxgk/tjnj/2021tjnj/cn/html/0303.html",
        "dataYears": [
          2020
        ],
        "publishedAt": "2021-11-25",
        "sourceType": "official-yearbook",
        "sha256": "2212b9e5deba296cf4eb1b950990e1a583d2b12da96c84d6bfc43c6fb9493220"
      },
      {
        "id": "sanming-land-change-2023",
        "title": "三明市2023年度国土变更调查主要数据正式公布",
        "publisher": "三明市自然资源局",
        "url": "http://zrzyj.sm.gov.cn/xxgk/xzsp/202412/t20241209_2084861.htm",
        "dataYears": [
          2023
        ],
        "publishedAt": "2024-12-09",
        "sourceType": "official-web",
        "sha256": "f4832fad96abd0cc84d01adb8dfeba0dcefaa5f161e623151275977a8e7a582a"
      },
      {
        "id": "sanming-stat-bulletin-2023",
        "title": "2023年三明市国民经济和社会发展统计公报",
        "publisher": "三明市统计局",
        "url": "https://www.sm.gov.cn/zw/tjxx/tjgb/202404/t20240408_2015986.htm",
        "dataYears": [
          2023
        ],
        "publishedAt": "2024-04-08",
        "sourceType": "official-bulletin",
        "sha256": "18a29a5ee58cda2edc6d37d103214740874896f50558ab8eaeff3c47427db3ab"
      },
      {
        "id": "sanming-census-7-2020",
        "title": "三明市第七次全国人口普查公报（第一号）",
        "publisher": "三明市统计局",
        "url": "https://www.sm.gov.cn/zw/tjxx/tjgb/202106/t20210601_1669889.htm",
        "dataYears": [
          2020
        ],
        "publishedAt": "2021-06-01",
        "sourceType": "official-bulletin",
        "sha256": "f85188492fda00dca5cfa9ca72ea94521e60445dd306aa26dfedd186f7ed8740"
      },
      {
        "id": "sanming-paper-qi-2022",
        "title": "戚晓芳《三明市生态足迹计算与分析》（《科学咨询》2022年第23期，8–10页）",
        "publisher": "科学咨询",
        "url": "https://journal.yuanpingjia.com.cn/Journal/ArticleDetails/969689",
        "dataYears": [
          2020
        ],
        "publishedAt": null,
        "sourceType": "paper",
        "sha256": "b6481918fbaf0d93764d6627b28f9a467e82bd6c12c2ccd235f32775ac4eef59"
      },
      {
        "id": "fujian-yearbook-2011-0301",
        "title": "福建统计年鉴2011 表3-1 主要年份年末总人口及人口变动",
        "publisher": "福建省统计局",
        "url": "https://tjj.fujian.gov.cn/tongjinianjian/dz2011/cn/html/0301.htm",
        "dataYears": [
          2010
        ],
        "publishedAt": null,
        "sourceType": "official-yearbook",
        "sha256": null
      },
      {
        "id": "fujian-energy-balance-2010",
        "title": "福建统计年鉴2011 表6-13 福建能源平衡表（实物量）2010 终端消费量",
        "publisher": "福建省统计局",
        "url": "https://tjj.fujian.gov.cn/tongjinianjian/dz2011/",
        "dataYears": [
          2010
        ],
        "publishedAt": null,
        "sourceType": "official-yearbook",
        "sha256": "50520ef63b7436aec0896c6845ea322e099db0f7252e9845adf06880b83cc1fb"
      },
      {
        "id": "fujian-paper-zheng-2012",
        "title": "郑淑娟《福建省2006—2010年生态足迹计算与分析》（《安徽农学通报》2012,18(09):32–34）",
        "publisher": "安徽农学通报",
        "url": "https://doi.org/10.16377/j.cnki.issn1007-7731.2012.09.011",
        "dataYears": [
          2006,
          2007,
          2008,
          2009,
          2010
        ],
        "publishedAt": null,
        "sourceType": "paper",
        "sha256": "a492b3f3f6dd60aebd0df029cc2ecc2ea8f66d4bea9a9ac4e1c22490e7a916ab"
      },
      {
        "id": "changting-yearbook-2004-1706",
        "title": "福建统计年鉴2004 表17-6 年末户籍统计人口数（2003年）",
        "publisher": "福建省统计局",
        "url": "https://tjj.fujian.gov.cn/tongjinianjian/dz04/xls/1706.xls",
        "dataYears": [
          2003
        ],
        "publishedAt": "2005-12-15",
        "sourceType": "official-yearbook",
        "sha256": "49afceed03efcac7a6b9fa2871e9b0c81b82a3d1a99f581a1319d7a32bb6d5af"
      },
      {
        "id": "changting-yearbook-2004-1720",
        "title": "福建统计年鉴2004 表17-20 主要农产品产量（2003年）",
        "publisher": "福建省统计局",
        "url": "https://tjj.fujian.gov.cn/tongjinianjian/dz04/xls/1720.xls",
        "dataYears": [
          2003
        ],
        "publishedAt": "2005-12-15",
        "sourceType": "official-yearbook",
        "sha256": "bc8eb7dc77f50ffccf1c1cd5f1e2e9e1291c29b5dbf04786f84ecdfb92a3b004"
      },
      {
        "id": "changting-paper-ma-2007",
        "title": "马璇等《从GDP和生态足迹关联角度研究生态足迹结构——以福建长汀县为例》（《安徽农业科学》2007,35(24):7540–7542）",
        "publisher": "安徽农业科学",
        "url": "https://www.cnki.com.cn/Article/CJFDTOTAL-AHNY200724080.htm",
        "dataYears": [
          2000,
          2001,
          2002,
          2003,
          2004,
          2005
        ],
        "publishedAt": null,
        "sourceType": "paper",
        "sha256": "a4c466ce91cf77acd849766b09520be2e485701badbd983b10dfa7d0d24f27ef"
      }
    ]
  };
  var ALIAS = { sanming: 'sanming', '三明': 'sanming', '三明市': 'sanming', fujian: 'fujian', '福建': 'fujian', '福建省': 'fujian', changting: 'changting', '长汀': 'changting', '长汀县': 'changting' };
  function normalize(value) { return String(value == null ? '' : value).trim().toLowerCase().replace(/\s+/g, ''); }
  function get(city, year) {
    if (year === undefined || year === null || year === '') {
      var idMatch = /^(.+)-(\d{4})$/.exec(normalize(city));
      if (!idMatch) return null;
      city = idMatch[1]; year = Number(idMatch[2]);
    }
    var key = normalize(city); key = ALIAS[key] || key;
    var wanted = typeof year === 'string' ? Number(year) : year;
    if (!Number.isInteger(wanted)) return null;
    for (var i = 0; i < DATA.records.length; i++) {
      if (DATA.records[i].city === key && DATA.records[i].year === wanted) return DATA.records[i];
    }
    return null;
  }
  return Object.freeze({ SCHEMA_VERSION: DATA.schemaVersion, schemaVersion: DATA.schemaVersion, dataCutoffAt: DATA.dataCutoffAt, provenanceLegend: DATA.provenanceLegend, records: DATA.records, sources: DATA.sources, get: get });
}));
