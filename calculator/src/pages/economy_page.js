/* 生态足迹计算器 · 经济页面（economy_page.js）：占比用 SVG 饼图、对比用多指标分组柱状图；简略版精简呈现，详细版含公式、完整数据与考证 */
(function (root) {
  'use strict';
  const EF = root.EF = root.EF || {};
  EF.pages = EF.pages || {};

  function create() {
    const U = EF.ui, E = EF.core.changtingEconomy;
    const { el, fmt, pct, icon } = U;
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const PIE_COLORS = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)', 'var(--series-5)', 'var(--series-6)'];
    const FACTOR_COLORS = { techEfficiency: 'var(--series-1)', tertiaryShift: 'var(--series-2)', cleanEnergy: 'var(--series-3)', ecoYield: 'var(--series-4)', gdpGrowthPct: 'var(--series-5)' };
    const paintRange = (input, def) => input.style.setProperty('--fill', ((Number(input.value) - def.min) / (def.max - def.min) * 100).toFixed(2) + '%');

    function svgEl(tag, attrs, kids) {
      const node = root.document.createElementNS(SVG_NS, tag);
      if (attrs) for (const [k, v] of Object.entries(attrs)) if (v != null) node.setAttribute(k, String(v));
      if (kids) for (const c of Array.isArray(kids) ? kids : [kids]) if (c) node.appendChild(typeof c === 'string' ? root.document.createTextNode(c) : c);
      return node;
    }

    /** 纯 SVG 饼图 + 图例（用于占比展示） */
    function svgPieChart(items, centerLabel, centerValue) {
      const total = items.reduce((s, x) => s + (x.value > 0 ? x.value : 0), 0);
      const cx = 90, cy = 90, r = 74, inner = 38;
      let angle = -Math.PI / 2;
      const slices = items.map((item, idx) => {
        const share = total > 0 ? item.value / total : 0;
        const sweep = share * Math.PI * 2;
        const x1 = cx + r * Math.cos(angle), y1 = cy + r * Math.sin(angle);
        const x2 = cx + r * Math.cos(angle + sweep), y2 = cy + r * Math.sin(angle + sweep);
        const ix1 = cx + inner * Math.cos(angle + sweep), iy1 = cy + inner * Math.sin(angle + sweep);
        const ix2 = cx + inner * Math.cos(angle), iy2 = cy + inner * Math.sin(angle);
        const large = sweep > Math.PI ? 1 : 0;
        const d = share >= 0.999
          ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
          : `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} L ${ix1.toFixed(2)} ${iy1.toFixed(2)} A ${inner} ${inner} 0 ${large} 0 ${ix2.toFixed(2)} ${iy2.toFixed(2)} Z`;
        angle += sweep;
        const color = item.color || PIE_COLORS[idx % PIE_COLORS.length];
        return { ...item, share, color, path: svgEl('path', { d, style: `fill:${color};stroke:var(--surface)`, 'stroke-width': 1.5 }, [svgEl('title', null, `${item.label}：${item.valueText}（${pct(share, 1)}）`)]) };
      });
      const svg = svgEl('svg', { class: 'econ-pie-svg', viewBox: '0 0 180 180', role: 'img', 'aria-label': items.map((x) => `${x.label} ${pct(total > 0 ? x.value / total : 0, 1)}`).join('，') }, [
        ...slices.map((s) => s.path),
        svgEl('text', { x: cx, y: cy - 4, 'text-anchor': 'middle', class: 'econ-pie-center-val' }, centerValue || ''),
        svgEl('text', { x: cx, y: cy + 14, 'text-anchor': 'middle', class: 'econ-pie-center-lbl' }, centerLabel || '')
      ]);
      const legend = el('ul', { class: 'econ-pie-legend' }, slices.map((s) => el('li', null, [
        el('span', { class: 'econ-swatch', style: `background:${s.color}` }),
        el('span', { class: 'econ-leg-name', text: s.label }),
        el('strong', { class: 'econ-leg-val', text: `${pct(s.share, 1)} · ${s.valueText}` })
      ])));
      return el('div', { class: 'econ-pie-wrap' }, [svg, legend]);
    }

    /** 纯 SVG 多指标分组柱状图（用于跨地区、跨年份多指标同图对比） */
    function svgGroupedBarChart({ groups, series, yUnit, maxVal, digits = 2 }) {
      const W = 540, H = 240, padL = 46, padR = 16, padT = 22, padB = 42;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const allVals = groups.flatMap((g) => series.map((s) => g.values[s.key]).filter((v) => typeof v === 'number' && isFinite(v)));
      const rawMax = maxVal || Math.max(1, ...allVals);
      const yMax = rawMax * 1.15;
      const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => yMax * t);
      const groupW = plotW / Math.max(1, groups.length);
      const barGap = 4;
      const innerW = Math.min(groupW * 0.72, series.length * 36);
      const barW = Math.max(10, (innerW - barGap * (series.length - 1)) / series.length);
      // 柱距小于数值标签宽度时缩小字号，并把相邻柱的标签错开一行，避免数字连成一串
      const dense = barW + barGap < 26;

      const gridNodes = ticks.flatMap((t) => {
        const y = padT + plotH - (t / yMax) * plotH;
        return [
          svgEl('line', { x1: padL, y1: y.toFixed(1), x2: W - padR, y2: y.toFixed(1), class: 'econ-bar-grid' }),
          svgEl('text', { x: padL - 6, y: (y + 4).toFixed(1), 'text-anchor': 'end', class: 'econ-bar-tick' }, t >= 10 ? String(Math.round(t)) : fmt(t, 1))
        ];
      });

      const barNodes = [];
      groups.forEach((g, gi) => {
        const gx = padL + gi * groupW + (groupW - innerW) / 2;
        series.forEach((s, si) => {
          const val = g.values[s.key];
          const x = gx + si * (barW + barGap);
          if (typeof val === 'number' && isFinite(val)) {
            const h = Math.max(2, (val / yMax) * plotH);
            const y = padT + plotH - h;
            barNodes.push(svgEl('rect', { x: x.toFixed(1), y: y.toFixed(1), width: barW.toFixed(1), height: h.toFixed(1), rx: 3, style: `fill:${s.color}` }, [svgEl('title', null, `${g.label} · ${s.label}：${fmt(val, digits)}${s.unit || ''}`)]));
            const labelY = y - 4 - (dense && si % 2 === 1 ? 10 : 0);
            barNodes.push(svgEl('text', { x: (x + barW / 2).toFixed(1), y: labelY.toFixed(1), 'text-anchor': 'middle', class: dense ? 'econ-bar-val is-dense' : 'econ-bar-val' }, fmt(val, digits)));
          } else {
            barNodes.push(svgEl('text', { x: (x + barW / 2).toFixed(1), y: (padT + plotH - 4).toFixed(1), 'text-anchor': 'middle', class: 'econ-bar-miss' }, '—'));
          }
        });
        barNodes.push(svgEl('text', { x: (padL + gi * groupW + groupW / 2).toFixed(1), y: (H - 14).toFixed(1), 'text-anchor': 'middle', class: 'econ-bar-cat' }, g.label));
      });

      const svg = svgEl('svg', { class: 'econ-bar-svg', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${groups.map((g) => g.label).join('、')}多指标柱状对比` }, [
        ...gridNodes,
        svgEl('line', { x1: padL, y1: padT + plotH, x2: W - padR, y2: padT + plotH, class: 'econ-bar-axis' }),
        yUnit ? svgEl('text', { x: padL, y: 12, class: 'econ-bar-unit' }, yUnit) : null,
        ...barNodes
      ]);
      const legend = el('div', { class: 'econ-bar-legend' }, series.map((s) => el('span', { class: 'econ-bar-leg-item' }, [
        el('span', { class: 'econ-swatch', style: `background:${s.color}` }),
        el('span', { text: s.label })
      ])));
      return el('div', { class: 'econ-bar-wrap' }, [legend, svg]);
    }

    function kpiGrid(items) {
      return el('div', { class: 'econ-kpis' }, items.map((item) => el('div', { class: 'kpi ' + (item.tone || 'tone-blue') }, [
        el('span', { class: 'kpi-k', text: item.label }),
        el('strong', { class: 'kpi-v', text: item.value }),
        el('span', { class: 'kpi-u', text: item.unit })
      ])));
    }

    /** 叙事章节标题：沿用经济页既有字号、色彩与卡片间距，不引入新的视觉体系 */
    function chapter(number, title, children) {
      return el('section', { class: 'econ-chapter', 'aria-label': title }, [
        el('div', { class: 'econ-chapter-head' }, [
          el('span', { class: 'econ-chapter-no', text: number }),
          el('h3', { class: 'econ-chapter-title', text: title })
        ]),
        ...children
      ]);
    }

    /** 2003 年长汀生态足迹构成饼图 */
    function efPieCard() {
      return U.card({
        title: '2003 年长汀生态足迹占比',
        icon: 'layers',
        class: 'econ-card'
      }, [
        svgPieChart(
          E.COMPOSITION_2003.map((r) => ({ label: r.label, value: r.value, valueText: `${fmt(r.value, 3)} gha` })),
          '人均总足迹',
          '1.318 gha'
        ),
        el('p', { class: 'econ-chart-takeaway', text: '耕地 + 牧草地占 72.9%，化石燃料仅 3.3% → 典型“靠山吃山”农林牧经济' })
      ]);
    }

    /** 2025 年长汀三次产业结构占比饼图 */
    function sectorPieCard() {
      const m25 = E.MODERN_STATS.year2025;
      const s25 = E.getModernSectorShares('year2025');
      return U.card({
        title: '2025 年长汀三次产业结构占比',
        icon: 'compass',
        class: 'econ-card'
      }, [
        svgPieChart(
          s25.map((sec, i) => ({ label: sec.label, value: sec.value_yi, valueText: `${sec.value_yi} 亿元`, color: ['var(--series-4)', 'var(--series-2)', 'var(--series-1)'][i] })),
          '2025 GDP',
          `${m25.gdp_yi} 亿`
        ),
        el('p', { class: 'econ-chart-takeaway', text: `地区生产总值 ${m25.gdp_yi} 亿元：三产占 48.9%、二产占 39.4%，一产降至 11.7%` })
      ]);
    }

    /** 从生态足迹组成反推区域经济类型 */
    function inferenceCard() {
      return U.card({
        title: '从生态足迹组成反推区域经济类型',
        icon: 'target',
        class: 'econ-card econ-inf-card'
      }, [
        el('div', { class: 'econ-inference' }, E.STRUCTURE_INFERENCE.map((step) => el('div', { class: 'econ-inf-step' }, [
          el('strong', { class: 'econ-inf-step-title', text: step.step }),
          el('p', { class: 'econ-inf-finding', text: step.finding }),
          el('p', { class: 'econ-inf-conclusion', text: '推断：' + step.meaning })
        ])))
      ]);
    }

    /** 2003 生态足迹占比与 2025 三次产业结构并排展示 */
    function structurePieSection() {
      return el('div', { class: 'econ-stack' }, [
        el('div', { class: 'econ-two-col' }, [efPieCard(), sectorPieCard()]),
        el('p', { class: 'field-hint', text: '口径提示：2003 年生态足迹的土地类型构成与 2025 年地区生产总值的三次产业结构，二者的统计对象与分母不同，不能直接比较或相减。' })
      ]);
    }

    /** 长汀生态足迹今昔演变：2003 四地横向对比与 2000—2005 逐年变化 */
    function footprintHistorySection() {
      const regionColors = ['var(--series-5)', 'var(--series-3)', 'var(--series-2)', 'var(--series-1)'];
      const regionSeries = E.COMPARE_2003.map((r, i) => ({ key: 'r' + i, label: r.name, color: regionColors[i % regionColors.length] }));
      const efVals = Object.fromEntries(E.COMPARE_2003.map((r, i) => ['r' + i, r.perCapitaEf]));
      const wyVals = Object.fromEntries(E.COMPARE_2003.map((r, i) => ['r' + i, r.wanYuan]));
      const regionCmpCard = U.card({
        title: '2003 年四地核心指标对比（同类指标并排）',
        icon: 'compass',
        class: 'econ-card'
      }, [
        svgGroupedBarChart({
          yUnit: '单位：gha/人 或 gha/万元',
          series: regionSeries,
          groups: [
            { label: '人均生态足迹 (gha/人)', values: efVals },
            { label: '万元 GDP 足迹 (gha/万元)', values: wyVals }
          ]
        }),
        el('p', { class: 'econ-chart-takeaway', text: '长汀人均足迹最低（1.32 gha/人），但万元 GDP 足迹高达 2.58 gha/万元（全省 2.30 倍）' })
      ]);

      const histSeries = E.getHistorySeries();
      const wyMap = { 2001: 2.85, 2003: 2.58, 2005: 2.25 };
      const yearColors = ['var(--seq-1)', 'var(--seq-2)', 'var(--seq-3)', 'var(--seq-4)', 'var(--seq-5)', 'var(--seq-6)'];
      const yearSeries = histSeries.map((r, i) => ({ key: 'y' + r.year, label: `${r.year}年`, color: yearColors[i % yearColors.length] }));
      const timelineCard = U.card({
        title: '长汀 2000—2005 同类指标逐年演变',
        icon: 'target',
        class: 'econ-card'
      }, [
        svgGroupedBarChart({
          yUnit: '单位：gha/人 或 gha/万元',
          series: yearSeries,
          groups: [
            { label: '人均足迹 EF (gha/人)', values: Object.fromEntries(histSeries.map((r) => ['y' + r.year, r.total_published])) },
            { label: '人均承载力 BC (gha/人)', values: Object.fromEntries(histSeries.map((r) => ['y' + r.year, r.bc_deducted])) },
            { label: '万元 GDP 足迹 (gha/万元)', values: Object.fromEntries(histSeries.map((r) => ['y' + r.year, wyMap[r.year] || null])) }
          ]
        }),
        el('p', { class: 'econ-chart-takeaway', text: '承载力平稳在 0.69 gha/人，人均足迹升至 1.47，万元 GDP 足迹从 2.85 降至 2.25（效率改善）' })
      ]);

      return el('div', { class: 'econ-stack' }, [
        el('div', { class: 'econ-two-col' }, [regionCmpCard, timelineCard])
      ]);
    }

    /** 保持生态的同时发展经济：治理成效与人均 GDP 跨越 */
    function developmentBalanceSection() {
      const m24 = E.MODERN_STATS.year2024, m25 = E.MODERN_STATS.year2025;
      const pastNowEcoCard = U.card({
        title: '今昔生态治理对比（1985 过去 vs 2025 现在）',
        icon: 'globe',
        class: 'econ-card'
      }, [
        svgGroupedBarChart({
          yUnit: '单位：%',
          maxVal: 100,
          digits: 1,
          series: [
            { key: 'past', label: '过去（1985 年）', color: 'var(--series-5)', unit: '%' },
            { key: 'now', label: '现在（2025 年）', color: 'var(--series-1)', unit: '%' }
          ],
          groups: [
            { label: '水土流失率', values: { past: 31.5, now: m25.soil_erosion_pct } },
            { label: '水土保持率', values: { past: 68.5, now: m25.soil_conservation_pct } },
            { label: '森林覆盖率', values: { past: null, now: m25.forest_coverage_pct } }
          ]
        }),
        el('p', { class: 'econ-chart-takeaway', text: `水土流失率从 31.5% 骤降至 ${m25.soil_erosion_pct}%，水土保持率跃升至 ${m25.soil_conservation_pct}%，森林覆盖率达 ${m25.forest_coverage_pct}%` })
      ]);

      const pastNowGdpCard = U.card({
        title: '今昔经济发展对比（人均 GDP 跨越）',
        icon: 'sparkle',
        class: 'econ-card'
      }, [
        svgGroupedBarChart({
          yUnit: '单位：万元/人',
          digits: 2,
          series: [
            { key: 'y2003', label: '2003年（反推）', color: 'var(--chart-base)' },
            { key: 'y2024', label: '2024年（公报）', color: 'var(--series-2)' },
            { key: 'y2025', label: '2025年（公报）', color: 'var(--series-1)' }
          ],
          groups: [
            { label: '人均 GDP (万元/人)', values: { y2003: 0.51, y2024: m24.gdp_per_capita_yuan / 10000, y2025: m25.gdp_per_capita_yuan / 10000 } }
          ]
        }),
        el('p', { class: 'econ-chart-takeaway', text: '人均 GDP 从 2003 年约 0.51 万元跃升至 2025 年 9.58 万元，增长约 18.7 倍' })
      ]);

      return el('div', { class: 'econ-stack' }, [
        el('div', { class: 'econ-two-col' }, [pastNowEcoCard, pastNowGdpCard])
      ]);
    }

    function pastNowTable(compact) {
      const rows = compact ? E.PAST_VS_NOW.slice(0, 5) : E.PAST_VS_NOW;
      return U.card({
        title: '长汀“过去 vs. 现在”方式与效率对比',
        icon: 'globe',
        class: 'econ-card econ-highlight-card econ-pastnow-card'
      }, [
        el('div', { class: 'table-wrap' }, [
          el('table', { class: 'data-table econ-table' }, [
            el('thead', null, [el('tr', null, [
              el('th', { text: '维度' }),
              el('th', { text: '过去（1985 / 2000—2005）' }),
              el('th', { text: '现在（2024—2025）' }),
              compact ? null : el('th', { text: '生态与效率变化' })
            ])]),
            el('tbody', null, rows.map((row) => el('tr', null, [
              el('th', { scope: 'row', text: row.dimension }),
              el('td', { text: row.past }),
              el('td', { text: row.now }),
              compact ? null : el('td', { text: row.impact })
            ])))
          ])
        ])
      ]);
    }

    function recommendationsCard(detailed) {
      return U.card({
        title: '平衡经济与生态：提升利用效率的发展建议',
        icon: 'sparkle',
        class: 'econ-card econ-highlight-card econ-rec-card'
      }, [
        el('div', { class: 'econ-rec-grid' }, E.RECOMMENDATIONS.map((rec) => el('article', { class: 'econ-rec' }, [
          el('div', { class: 'econ-rec-head' }, [el('span', { class: 'econ-tag', text: rec.tag }), el('strong', { text: rec.title })]),
          el('p', { text: detailed ? rec.detail : rec.simple })
        ])))
      ]);
    }

    function formulasCard() {
      return U.card({
        title: '核心核算公式',
        sub: '加入经济维度后，用效率与脱钩弹性弥补单纯比较生态赤字总量的局限。',
        icon: 'book',
        class: 'econ-card'
      }, [
        el('div', { class: 'econ-formulas' }, E.FORMULAS.map((f) => el('div', { class: 'econ-formula' }, [
          el('strong', { text: f.name }),
          el('code', { text: f.expr }),
          el('p', { text: f.desc })
        ])))
      ]);
    }

    function historyTableCard() {
      const series = E.getHistorySeries();
      return U.card({
        title: '2000—2005 年长汀人均生态足迹与承载力明细（马璇等 2007 表 3）',
        sub: '单位：gha/人·年；保留原文刊载合计与分项复算和以便核验。',
        icon: 'database',
        class: 'econ-card'
      }, [
        el('div', { class: 'table-wrap' }, [
          el('table', { class: 'data-table econ-table' }, [
            el('thead', null, [el('tr', null, [
              el('th', { text: '年份' }), el('th', { text: '耕地' }), el('th', { text: '林地' }), el('th', { text: '牧草地' }),
              el('th', { text: '水域' }), el('th', { text: '建设' }), el('th', { text: '化石燃料' }),
              el('th', { text: '分项和' }), el('th', { text: '刊载合计' }), el('th', { text: '承载力(扣12%)' }), el('th', { text: '生态赤字' })
            ])]),
            el('tbody', null, series.map((r) => el('tr', null, [
              el('th', { scope: 'row', text: String(r.year) }),
              el('td', { text: fmt(r.crop, 3) }), el('td', { text: fmt(r.forest, 3) }), el('td', { text: fmt(r.grazing, 3) }),
              el('td', { text: fmt(r.fishing, 3) }), el('td', { text: fmt(r.built, 3) }), el('td', { text: fmt(r.carbon, 3) }),
              el('td', { text: fmt(r.total_sum, 3) }), el('td', { text: fmt(r.total_published, 3) }),
              el('td', { text: fmt(r.bc_deducted, 3) }), el('td', { text: fmt(r.deficit, 3) })
            ])))
          ])
        ]),
        el('p', { class: 'field-hint', text: '注：2005 年分项相加 1.502 与刊载合计 1.467 相差 0.035 gha/人，超出四舍五入误差上限，保留原值不静默改写。' })
      ]);
    }

    function auditCard() {
      return U.card({
        title: '学术复核、缺项边界与主要来源',
        sub: '严格区分历史论文数据、现代官方公报与缺失指标（null）。',
        icon: 'alert',
        class: 'econ-card'
      }, [
        el('ul', { class: 'sp-estimates' }, E.AUDIT_NOTES.map((n) => el('li', { text: n }))),
        el('h4', { class: 'econ-subhead', text: '数据与文献来源' }),
        el('ul', { class: 'econ-sources' }, E.SOURCES.map((src) => el('li', null, [
          src.url
            ? el('a', { href: src.url, target: '_blank', rel: 'noopener', text: src.title })
            : el('span', { text: src.title }),
          el('span', { class: 'econ-src-meta', text: `（${src.type} · ${src.year}）` })
        ])))
      ]);
    }


    /** 万元 GDP 生态足迹影响因素探究模拟器（滑杆常驻不销毁，顺滑拖动 + 生态赤字超限警示） */
    function factorExplorerCard(detailed) {
      const state = { baseline: 'changting2003', techEfficiency: 0, tertiaryShift: 0, cleanEnergy: 0, ecoYield: 0, gdpGrowthPct: 0 };
      const sliderRefs = {};
      const baseBtns = {};
      const resultSlot = el('div', { class: 'econ-sim-results' });

      const allSliderDefs = [
        ...E.FACTOR_DEFS,
        { id: 'gdpGrowthPct', label: 'GDP 规模扩张', unit: '%', min: 0, max: 100, step: 5, color: FACTOR_COLORS.gdpGrowthPct, desc: '模拟经济总量扩张速度，检验是否因扩张过快导致生态赤字过大' }
      ];

      function syncControls() {
        for (const [id, btn] of Object.entries(baseBtns)) {
          btn.className = 'btn btn-sm ' + (state.baseline === id ? 'btn-primary' : 'btn-ghost');
        }
        for (const def of allSliderDefs) {
          const ref = sliderRefs[def.id];
          if (!ref) continue;
          const v = state[def.id];
          ref.input.value = String(v);
          paintRange(ref.input, def);
          ref.badge.textContent = `${v > 0 ? '+' : ''}${v} ${def.unit}`;
        }
      }

      const baseSwitch = el('div', { class: 'econ-sim-toolbar' }, [
        el('div', { class: 'econ-sim-bases' }, Object.values(E.FACTOR_BASELINES).map((b) => {
          const btn = el('button', {
            type: 'button',
            class: 'btn btn-sm ' + (state.baseline === b.id ? 'btn-primary' : 'btn-ghost'),
            onclick: () => { state.baseline = b.id; syncControls(); updateResults(); },
            text: b.id === 'changting2003' ? '基准：2003 长汀（2.58）' : '基准：2025 现代结构（模拟 1.00）'
          });
          baseBtns[b.id] = btn;
          return btn;
        })),
        el('div', { class: 'econ-sim-presets' }, E.FACTOR_PRESETS.map((pr) => el('button', {
          type: 'button',
          class: 'btn btn-sm btn-ghost',
          onclick: () => { Object.assign(state, pr.params, { gdpGrowthPct: 0 }); syncControls(); updateResults(); },
          text: pr.label
        })))
      ]);

      const slidersRow = el('div', { class: 'econ-sim-sliders' }, allSliderDefs.map((def) => {
        const badge = el('strong', { class: 'econ-sim-val', text: `${state[def.id] > 0 ? '+' : ''}${state[def.id]} ${def.unit}` });
        const inp = el('input', {
          type: 'range',
          class: 'range',
          min: String(def.min),
          max: String(def.max),
          step: String(def.step),
          value: String(state[def.id]),
          'aria-label': def.label,
          oninput: (ev) => {
            state[def.id] = Number(ev.target.value);
            paintRange(ev.target, def);
            badge.textContent = `${state[def.id] > 0 ? '+' : ''}${state[def.id]} ${def.unit}`;
            updateResults();
          }
        });
        paintRange(inp, def);
        sliderRefs[def.id] = { input: inp, badge };
        return el('label', { class: 'econ-sim-slider' }, [
          el('span', { class: 'econ-sim-s-head' }, [el('span', { text: def.label }), badge]),
          inp
        ]);
      }));

      function renderTornado(sim) {
        const W = 460, rowH = 36, padL = 118, padR = 96, padT = 10, padB = 10;
        const H = padT + sim.sensitivity.length * rowH + padB;
        const plotW = W - padL - padR;
        const maxVal = Math.max(0.1, ...sim.sensitivity.map((s) => Math.abs(s.reductionGha)));
        return svgEl('svg', { class: 'econ-bar-svg econ-tornado-svg', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': '单因素敏感性排行图' }, [
          ...sim.sensitivity.flatMap((item, idx) => {
            const y = padT + idx * rowH;
            const w = Math.max(3, (Math.max(0, item.reductionGha) / maxVal) * plotW);
            const isTop = idx === 0;
            return [
              svgEl('text', { x: padL - 8, y: y + 19, 'text-anchor': 'end', class: isTop ? 'econ-tornado-top-lbl' : 'econ-bar-cat' }, `${idx + 1}. ${item.label}`),
              svgEl('rect', { x: padL, y: y + 6, width: w.toFixed(1), height: 20, rx: 4, style: `fill:${FACTOR_COLORS[item.id] || item.color}`, opacity: isTop ? '1' : '0.82' }),
              svgEl('text', { x: (padL + w + 6).toFixed(1), y: y + 20, class: isTop ? 'econ-tornado-top-val' : 'econ-bar-val' }, `-${fmt(item.reductionGha, 3)} (${pct(item.reductionPct, 1)})`)
            ];
          })
        ]);
      }

      function updateResults() {
        U.clear(resultSlot);
        const sim = E.simulateWanYuanFactors(state);
        const top = sim.topFactor;

        const isExcess = sim.deficitStatus === 'excessive_deficit';
        const isDeficit = sim.deficitStatus === 'deficit';
        const deficitText = sim.simBalance > 0
          ? `生态赤字 ${fmt(sim.simBalance, 3)} gha/人（EF ${fmt(sim.simEfPerCapita, 3)} vs BC ${fmt(sim.simBcPerCapita, 3)}）`
          : `生态盈余 ${fmt(Math.abs(sim.simBalance), 3)} gha/人（EF ${fmt(sim.simEfPerCapita, 3)} ≤ BC ${fmt(sim.simBcPerCapita, 3)}）`;

        const deficitBanner = el('div', { class: 'econ-deficit-bar is-' + sim.deficitStatus, 'data-deficit-status': sim.deficitStatus }, [
          el('span', { class: 'econ-deficit-pill', text: isExcess ? '⚠ 生态赤字过大' : isDeficit ? '存在生态赤字' : '✓ 实现生态盈余' }),
          el('strong', { text: deficitText }),
          isExcess ? el('span', { class: 'econ-deficit-tip', text: `已超过警戒阈值（${fmt(sim.deficitThreshold, 2)} gha/人），需加快节能降耗或清洁能源替代！` }) : null
        ]);

        const verdict = el('div', { class: 'econ-sim-verdict' }, [
          el('div', { class: 'econ-sim-verdict-main' }, [
            el('span', { class: 'econ-tag', text: '当前主要影响因素' }),
            el('strong', { text: `${top.label}` }),
            el('span', { text: `（单因素提升 +${top.step} ${top.unit}，可压低万元 GDP 足迹 ${fmt(top.reductionGha, 3)} gha/万元，降幅 ${pct(top.reductionPct, 1)}）` })
          ]),
          el('div', { class: 'econ-sim-score' }, [
            el('span', { text: `基准 ${fmt(sim.baseWanYuanEf, 2)}` }),
            el('strong', { text: `→ 模拟 ${fmt(sim.wanYuanEf, 2)} gha/万元` }),
            el('small', { text: `（${sim.deltaGha <= 0 ? '' : '+'}${fmt(sim.deltaGha, 2)}，${sim.deltaPct <= 0 ? '' : '+'}${pct(sim.deltaPct, 1)}）` })
          ])
        ]);

        const compareBar = svgGroupedBarChart({
          groups: [
            { label: '万元 GDP 足迹 (gha/万元)', values: { base: sim.baseWanYuanEf, cur: sim.wanYuanEf } },
            { label: '人均足迹 EF (gha/人)', values: { base: sim.baseline.efPerCapita, cur: sim.simEfPerCapita } },
            { label: '人均承载力 BC (gha/人)', values: { base: sim.baseline.bcPerCapita, cur: sim.simBcPerCapita } }
          ],
          series: [
            { key: 'base', label: '基准情景', color: 'var(--chart-base)' },
            { key: 'cur', label: '当前模拟', color: isExcess ? 'var(--series-5)' : 'var(--series-1)' }
          ],
          yUnit: '同类指标对比',
          digits: 2
        });

        const visualRow = el('div', { class: 'econ-two-col econ-sim-charts' }, [
          el('div', { class: 'econ-sim-panel' }, [
            el('h4', { class: 'econ-subhead', text: '控制变量敏感性排行（各因子单独 +20 降幅）' }),
            renderTornado(sim)
          ]),
          el('div', { class: 'econ-sim-panel' }, [
            el('h4', { class: 'econ-subhead', text: '基准 vs 当前模拟（同类指标并排）' }),
            compareBar
          ])
        ]);

        resultSlot.append(deficitBanner, verdict, visualRow);
        if (detailed) {
          resultSlot.appendChild(el('div', { class: 'econ-sim-detail' }, [
            el('h4', { class: 'econ-subhead', text: '详细版 · 因素分解公式与弹性系数表' }),
            el('p', { class: 'field-hint', text: '分解公式：EF₁₀₄(模拟) = EF₁₀₄(基准) × 产业结构因子 × 技术效率因子 × (生物权重×生态单产因子 + 能源权重×清洁能源因子)。' }),
            el('div', { class: 'table-wrap' }, [
              el('table', { class: 'data-table econ-table' }, [
                el('thead', null, [el('tr', null, ['排序', '影响因素', '当前设定', '单因素 +20 降幅 (gha/万元)', '单因素降幅占比', '局部弹性 (%/单位)'].map((h) => el('th', { text: h })))]),
                el('tbody', null, sim.sensitivity.map((s, i) => el('tr', null, [
                  el('td', { text: String(i + 1) }),
                  el('td', { text: s.label }),
                  el('td', { text: `${state[s.id] > 0 ? '+' : ''}${state[s.id]} ${s.unit}` }),
                  el('td', { text: `-${fmt(s.reductionGha, 3)}` }),
                  el('td', { text: pct(s.reductionPct, 1) }),
                  el('td', { text: `${fmt(s.elasticity, 2)}%` })
                ])))
              ])
            ])
          ]));
        }
      }

      updateResults();
      return U.card({
        title: '万元 GDP 生态足迹主要影响因素探究',
        sub: '2003 年为论文报告基准；2025 年为按当年三次产业结构设置的教学模拟参考基准（1.00 gha/万元，非官方公布值）。',
        icon: 'sparkle',
        class: 'econ-card econ-sim-card'
      }, [el('div', { class: 'econ-sim-body' }, [baseSwitch, slidersRow, resultSlot])]);
    }

    function buildSimple() {
      const m25 = E.MODERN_STATS.year2025;
      return el('div', { class: 'econ-page', 'data-edition-view': 'simple' }, [
        el('div', { class: 'cr-bar' }, [
          el('div', { class: 'cr-bar-title' }, [el('span', { class: 'card-icon' }, [icon('compass')]), el('div', null, [
            el('h2', { text: '经济（长汀案例）' }),
            el('p', { text: '今昔足迹 → 生态与经济 → 万元 GDP 生态足迹 → 未来建议' })
          ])])
        ]),
        kpiGrid([
          { label: '2003 万元 GDP 足迹', value: '2.58', unit: 'gha/万元（省均 2.30 倍）', tone: 'tone-warn' },
          { label: '2025 人均 GDP', value: fmt(m25.gdp_per_capita_yuan / 10000, 2), unit: '万元/人', tone: 'tone-blue' },
          { label: '水土流失率变化', value: '31.5% → 6.18%', unit: '1985 年至 2025 年', tone: 'tone-ok' },
          { label: '最新森林覆盖率', value: `${m25.forest_coverage_pct}%`, unit: '水土保持率 93.69%', tone: 'tone-ok' }
        ]),
        chapter('01', '长汀生态足迹今昔对比', [
          structurePieSection(),
          inferenceCard(),
          pastNowTable(true),
          footprintHistorySection()
        ]),
        chapter('02', '长汀如何在保持生态的同时发展经济', [
          developmentBalanceSection()
        ]),
        chapter('03', '长汀如何保持生态并降低万元 GDP 生态足迹', [
          factorExplorerCard(false)
        ]),
        chapter('04', '未来发展计划与建议', [
          recommendationsCard(false)
        ])
      ]);
    }

    function buildDetailed() {
      const m25 = E.MODERN_STATS.year2025;
      return el('div', { class: 'econ-page', 'data-edition-view': 'detailed' }, [
        el('div', { class: 'cr-bar' }, [
          el('div', { class: 'cr-bar-title' }, [el('span', { class: 'card-icon' }, [icon('compass')]), el('div', null, [
            el('h2', { text: '经济与生态协同分析（长汀县专题）' }),
            el('p', { text: '今昔足迹 → 生态与经济 → 万元 GDP 生态足迹 → 未来建议 · 含核算与考证' })
          ])])
        ]),
        kpiGrid([
          { label: '2003 万元 GDP 足迹', value: '2.58', unit: 'gha/万元（效率 0.388 万元/gha）', tone: 'tone-warn' },
          { label: '2025 地区生产总值', value: `${m25.gdp_yi} 亿`, unit: `人均 ${m25.gdp_per_capita_yuan.toLocaleString('zh-CN')} 元`, tone: 'tone-blue' },
          { label: '水土流失率（1985→2025）', value: '31.5% → 6.18%', unit: '水土保持率 93.69%', tone: 'tone-ok' },
          { label: '近年县域 EF / 万元GDP足迹', value: 'null（缺项）', unit: '无同口径县级公开账户', tone: 'tone-blue' }
        ]),
        chapter('01', '长汀生态足迹今昔对比', [
          structurePieSection(),
          inferenceCard(),
          pastNowTable(false),
          footprintHistorySection(),
          historyTableCard()
        ]),
        chapter('02', '长汀如何在保持生态的同时发展经济', [
          developmentBalanceSection()
        ]),
        chapter('03', '长汀如何保持生态并降低万元 GDP 生态足迹', [
          formulasCard(),
          factorExplorerCard(true)
        ]),
        chapter('04', '未来发展计划与建议', [
          recommendationsCard(true)
        ]),
        auditCard()
      ]);
    }

    return {
      mount(container) {
        U.clear(container);
        container.append(buildSimple(), buildDetailed());
      },
      refresh() {}
    };
  }

  EF.pages.economy = { create };
}(typeof window !== 'undefined' ? window : this));
