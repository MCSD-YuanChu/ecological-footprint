'use strict';
const fs = require('node:fs');
const path = require('node:path');
const Cases = require('../src/cases.js');

const REPORT_PATH = path.join(__dirname, '..', '..', 'docs', '论文算例_全量重算校验.md');
const STATUS = { match: '一致', 'rounding-consistent': '舍入相容', discrepancy: '不一致' };
function num(value) {
  if (value === null || value === undefined) return '—';
  return Number(value).toFixed(8).replace(/\.?0+$/, '');
}
function checkCells(check) {
  return [num(check.recalculated), num(check.published), num(check.delta), STATUS[check.status]];
}
function render(audit) {
  const out = [
    '# 三篇内置论文算例全量重算校验',
    '',
    '> 本报告由 `cd calculator && node tools/audit_cases.js` 生成。审计对象是原表转录及表内算术；替代参数、现代碳口径和人口调整均单列为情景，不覆盖论文原值。',
    '',
    '## 范围与判定边界',
    '',
    '- 覆盖三明 2020、福建 2006—2010、长汀 2000—2005，共 **12 个论文年份**。三明 2023 只有土地底表，没有对应论文刊载 EF，明确排除在论文年份统计之外。',
    '- 差值统一定义为“复算值 − 刊载值”。分项和舍入界采用 `(分项数 + 1) × 0.5 × 末位单位`，同时列出未舍入复算值和差值。',
    '- `一致` 表示复算值按刊载精度舍入后与刊载值相同；`舍入相容` 表示差值未超过已印数字的合成舍入界；`不一致` 只说明表内或正文数字冲突，不自动定位作者底稿中的错误。',
    '- 三篇论文都缺部分原始消费、能源或未舍入底稿，因此 **完整底层复现年份为 0**。表内算术通过不等于数据来源、能源边界或历史真实性已经验证。',
    '',
    '## 汇总',
    '',
    '| 论文年份 | 自动检查 | 一致 | 舍入相容 | 不一致 | 完整底层复现 |',
    '| ---: | ---: | ---: | ---: | ---: | ---: |',
    `| ${audit.summary.paperYears} | ${audit.summary.checks} | ${audit.summary.match} | ${audit.summary.roundingConsistent} | ${audit.summary.discrepancy} | ${audit.summary.fullyReproducibleYears} |`,
    '',
    '汇总中的两项“不一致”是长汀 2005 年 EF 分项和与刊载合计、长汀 2003 年建设用地正文占比。正文增长率、表头、人口约束和跨表比较等独立发现另列于各案，不混入这个计数。',
    ''
  ];
  for (const item of audit.cases) {
    out.push(`## ${item.title}`, '', item.source, '', item.sourceVerification, '',
      '| 年份 | 检查 | 复算 | 刊载 | 差值 | 判定 |', '| ---: | --- | ---: | ---: | ---: | --- |');
    for (const row of item.rows) for (const check of row.checks) out.push(`| ${row.year} | ${check.id} | ${checkCells(check).join(' | ')} |`);
    out.push('', '### 独立发现与不可复现边界', '');
    for (const finding of item.findings) out.push(`- **${finding.severity} / ${finding.id}**：${finding.text}`);
    if (item.derived2003) out.push('', '长汀 2003 表 2 推导量（不是独立人口证据）：', '',
      '```json', JSON.stringify(item.derived2003, null, 2), '```');
    out.push('');
  }
  const sm = Cases.reproduce('sanming2020').steps;
  out.push('## 替代参数与修正情景对照', '',
    '以下结果用于检验假设和误差方向，不能替换上表的论文原值，也不能据此宣称唯一正确的历史值。', '',
    '### 三明逐步情景', '',
    '| 步骤 | EF | BC | 扣后 BC | EF−BC | EF−扣后 BC |', '| --- | ---: | ---: | ---: | ---: | ---: |');
  for (const step of sm) out.push(`| ${step.id} ${step.label} | ${num(step.ef_per_capita)} | ${num(step.bc_per_capita)} | ${num(step.bc_deducted)} | ${num(step.deficit)} | ${num(step.deficit_deducted)} |`);
  out.push('', '三明 s7、s8 均保留 `otheroil（缺 ncv）`，能源覆盖为 9/10；结果是已知项小计，不是全量现代足迹。', '',
    '### 福建替代因子与扣减情景', '',
    '| 年份 | 只改化石 EF | 双项对调 EF | 双项对调 BC | 双项对调且扣后赤字 |', '| ---: | ---: | ---: | ---: | ---: |');
  for (const row of Cases.fujianSeries()) out.push(`| ${row.year} | ${num(row.ef_fossil_fix)} | ${num(row.ef_full_fix)} | ${num(row.bc_full_fix)} | ${num(row.deficit_full_fix_available)} |`);
  const ct = Cases.reproduce('changting2000_2005', { year: 2003 }).steps[2];
  out.push('', '### 长汀 2003 牧草因子替换情景', '',
    `按表 1 将牧草 EQF 从表 2 的 1.35 改为 0.47：EF ${num(ct.ef_per_capita)}，毛 BC ${num(ct.bc_per_capita)}，扣后 BC ${num(ct.bc_deducted)}，扣后赤字 ${num(ct.deficit_deducted)}。这是敏感性情景，不是对作者底稿的恢复。`, '',
    '## 排除项与复现命令', '');
  for (const item of audit.excluded) out.push(`- ${item.id}：${item.reason}`);
  out.push('', '```sh', 'cd calculator', 'node --test', 'node tools/audit_cases.js --check', '```', '',
    '原始论文仅保存在本地忽略目录 `docs/research/`；公开报告记录核查结论，不复制受限全文。', '');
  return out.join('\n');
}
if (require.main === module) {
  const content = render(Cases.auditAll());
  if (process.argv.includes('--check')) {
    const actual = fs.readFileSync(REPORT_PATH, 'utf8');
    if (actual !== content) throw new Error('论文审计报告已过期，请运行 node tools/audit_cases.js');
    console.log('论文审计报告与 12 个论文年份的 66 项检查一致。');
  } else {
    fs.writeFileSync(REPORT_PATH, content);
    console.log(`已生成 ${REPORT_PATH}`);
  }
}
module.exports = { render };
