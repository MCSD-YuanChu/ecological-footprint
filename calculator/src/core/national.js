/* 国家账户适配：使用账户分项，不把城市公式或因子重复套用。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../params.js'), require('./land.js'));
  else { root.EF = root.EF || {}; root.EF.core = root.EF.core || {}; root.EF.core.national = factory(root.EF.params, root.EF.core.land); }
}(typeof self !== 'undefined' ? self : this, function (P, L) {
  'use strict';
  const OFFICIAL_REFERENCES = [
    { title: 'York University Ecological Footprint Initiative：数据与六类定义', url: 'https://footprint.info.yorku.ca/data' },
    { title: 'NEFBA 2026 Release Notes：口径、版本与许可', url: 'https://footprint.info.yorku.ca/files/2026/04/NEFBA_ReleaseNotes.pdf' },
    { title: 'FoDaFo：National Ecological Footprint and Biocapacity Accounts', url: 'https://fodafo.org/data/' }
  ];
  const nullLands = () => Object.fromEntries(L.LANDS.map((land) => [land, null]));
  const complete = (value, lands) => value && lands.every((land) => L.isNum(value[land]) && value[land] >= 0);
  function side(account, prefix, population, requiredLands = L.LANDS) {
    const components = account[prefix + '_components_percapita'], published = account[prefix + '_percapita'];
    if (!complete(components, requiredLands)) {
      const negative = components ? requiredLands.filter((land) => L.isNum(components[land]) && components[land] < 0).map((land) => `${prefix}.negative.${land}`) : [];
      return { missing: [prefix + '.components', ...negative], gha_by_land: nullLands(), percapita_by_land: nullLands(), gha: null, per_capita: null, total_gha: null, published_per_capita: L.isNum(published) ? published : null };
    }
    const total = L.sumLands(components);
    const totalByLand = Object.fromEntries(L.LANDS.map((land) => [land, L.isNum(components[land]) ? components[land] * population : null]));
    const perCapitaByLand = Object.fromEntries(L.LANDS.map((land) => [land, L.isNum(components[land]) ? components[land] : null]));
    return { missing: [], gha_by_land: L.roundLands(totalByLand), percapita_by_land: perCapitaByLand, gha: L.round(total * population), per_capita: L.round(total), total_gha: L.round(total * population), published_per_capita: L.isNum(published) ? published : null, component_sum_per_capita: L.round(total, 8) };
  }
  function nationalAccount(options = {}) {
    const country = options.country || 'china', year = String(options.year === undefined ? 2023 : options.year), account = P.ACCOUNTS[country] && P.ACCOUNTS[country][year];
    if (!account) throw new Error(`未找到 ${country} ${year} 年国家账户`);
    const population = L.reqPos(account.pop, 'account.pop'), production = side(account, 'efp', population), consumption = side(account, 'efc', population), tradeLands = ['crop', 'forest', 'grazing', 'fishing', 'carbon'], imports = side(account, 'efi', population, tradeLands), exports = side(account, 'efe', population, tradeLands);
    const bcComponents = account.biocap_components_percapita, bcMissing = complete(bcComponents, L.LAND5) ? [] : ['biocap.components'], bcByLand = nullLands();
    if (!bcMissing.length) for (const land of L.LAND5) bcByLand[land] = bcComponents[land] * population;
    const bcSupply = { ...bcComponents, carbon: null }, bcTotal = bcMissing.length ? null : L.sumLands(bcSupply), bcPerCapita = bcTotal === null ? null : bcTotal;
    const consumptionDeficit = consumption.per_capita === null || bcPerCapita === null ? null : consumption.per_capita - bcPerCapita;
    const result = {
      kind: 'regional', scale: 'country', country, year: Number(year), name: country === 'china' ? '中国' : country, population, boundary: consumption.missing.length ? 'production' : 'production+consumption', pressure_basis: consumption.missing.length ? 'production' : 'consumption',
      ef_production: production, ef_consumption: consumption.missing.length ? null : consumption, ef_imports: imports, ef_exports: exports,
      bc: { known_gha: L.round(bcTotal === null ? null : bcTotal * population), missing: bcMissing, gha_by_land: L.roundLands(bcByLand), percapita_by_land: bcMissing.length ? nullLands() : L.roundLands(bcSupply), gha: L.round(bcTotal === null ? null : bcTotal * population), per_capita: L.round(bcPerCapita), per_capita_deducted: L.round(bcPerCapita === null ? null : bcPerCapita * 0.88), factor_by_land: null, carbon_supply: 'not_applicable' },
      deficit_per_capita: production.per_capita === null || bcPerCapita === null ? null : L.round(production.per_capita - bcPerCapita), deficit_per_capita_deducted: production.per_capita === null || bcPerCapita === null ? null : L.round(production.per_capita - bcPerCapita * 0.88), deficit_consumption_per_capita: L.round(consumptionDeficit),
      carbon_share: production.percapita_by_land && production.percapita_by_land.carbon !== null && production.per_capita > 0 ? L.round(production.percapita_by_land.carbon / production.per_capita) : null,
      carbon: { co2_t: null, K: null, K_low: null, K_high: null, gha: production.gha_by_land.carbon, gha_low: null, gha_high: null },
      bio_items: [], energy_detail: null, coverage: { bio_items: null, fuels: null, missing: [...production.missing, ...consumption.missing, ...imports.missing, ...exports.missing, ...bcMissing] },
      warnings: ['国家视图直接采用 NEFBA 2026 账户分项；国家压力默认使用消费口径，生产口径仅作对照。', '国家账户的公布总量经过舍入；六类计算使用完整分项和，公布值保留用于校验。', '碳吸收地没有独立的生物承载力供给，林地承载力只计一次。'],
      eqfSet: 'account-published', yfSet: 'account-published', yieldSet: 'account-published', params: P.snapshot(country === 'china' && year === '2023' ? ['acct.china.2023.efc_percapita', 'acct.china.2023.biocap_percapita'] : []),
      account: { source: P.ACCOUNTS.meta.source, url: P.ACCOUNTS.meta.url, documents: OFFICIAL_REFERENCES.map((item) => ({ ...item })), flag: account.flag, published: { production_per_capita: account.efp_percapita, consumption_per_capita: account.efc_percapita, biocap_per_capita: account.biocap_percapita }, componentSums: { production_per_capita: production.component_sum_per_capita ?? null, consumption_per_capita: consumption.component_sum_per_capita ?? null, biocap_per_capita: L.round(bcPerCapita, 8) } },
      presentation: { period: 'year' }
    };
    return result;
  }
  return { nationalAccount, OFFICIAL_REFERENCES };
}));
