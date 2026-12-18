'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const FILES = ['faostat_qcl.json', 'faostat_forestry.json', 'faostat_trade.json', 'fishstat_production_china.json', 'fishstat_trade_china.json', 'electricity_factors.json', 'gcb_china_world.json'];
function verifyDataset(data) {
  const errors = [];
  if (data.schemaVersion !== 'ef-historical-dataset/v1') errors.push(`${data.datasetId}: schemaVersion`);
  if (!Array.isArray(data.fields) || !Array.isArray(data.records)) return [...errors, `${data.datasetId}: fields/records`];
  if (data.meta.selectedRows !== data.records.length) errors.push(`${data.datasetId}: selectedRows != records.length`);
  const yearIndex = data.fields.indexOf('year'), valueIndex = data.fields.indexOf('value');
  if (yearIndex < 0 || valueIndex < 0) errors.push(`${data.datasetId}: year/value fields`);
  const years = new Set(); let zeroValues = 0, nullValues = 0;
  for (let index = 0; index < data.records.length; index++) {
    const row = data.records[index];
    if (!Array.isArray(row) || row.length !== data.fields.length) { errors.push(`${data.datasetId}: row ${index} width`); break; }
    if (!Number.isInteger(row[yearIndex])) { errors.push(`${data.datasetId}: row ${index} year`); break; }
    if (row[valueIndex] !== null && (typeof row[valueIndex] !== 'number' || !Number.isFinite(row[valueIndex]))) { errors.push(`${data.datasetId}: row ${index} value`); break; }
    years.add(row[yearIndex]); if (row[valueIndex] === 0) zeroValues++; if (row[valueIndex] === null) nullValues++;
  }
  if (years.size !== data.meta.yearCount) errors.push(`${data.datasetId}: yearCount ${years.size} != ${data.meta.yearCount}`);
  if (Math.min(...years) !== data.meta.firstYear || Math.max(...years) !== data.meta.lastYear) errors.push(`${data.datasetId}: year range`);
  const serialized = JSON.stringify(data);
  if (serialized.includes('/opt/') || serialized.includes('docs/research')) errors.push(`${data.datasetId}: local path leaked`);
  return { errors, years: years.size, zeroValues, nullValues, records: data.records.length };
}
function verifyAll() {
  return FILES.map(file => {
    const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'historical', file), 'utf8'));
    return { file, datasetId: data.datasetId, ...verifyDataset(data) };
  });
}
if (require.main === module) {
  const results = verifyAll(); let failed = false;
  for (const result of results) {
    if (result.errors.length) failed = true;
    console.log(JSON.stringify(result));
  }
  if (failed) process.exitCode = 1;
}
module.exports = { FILES, verifyDataset, verifyAll };
