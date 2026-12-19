#!/usr/bin/env python3
"""Extract China records from official FAO FishStat bulk files."""
import argparse
import csv
import hashlib
import io
import json
import os
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / 'data' / 'historical'
BASE_URL = 'https://www.fao.org/fishery/static/Data/'
PRODUCTION_ZIP = 'GlobalProduction_2026.1.0.zip'
TRADE_ZIP = 'FI_Trade_2026.1.0.zip'

def sha256(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()

def rows(archive, name):
    with archive.open(name) as raw:
        yield from csv.DictReader(io.TextIOWrapper(raw, encoding='utf-8-sig', newline=''))

def code_list(archive, name, key, fields):
    return [{field: row.get(field) for field in fields} for row in rows(archive, name) if row.get(key)]

def number(text):
    if text is None or text == '':
        return None
    value = float(text)
    return int(value) if value.is_integer() else value

def common_meta(filename, path, dataset_name):
    return {
        'publisher': 'Food and Agriculture Organization of the United Nations',
        'datasetName': dataset_name, 'version': '2026.1.0',
        'url': BASE_URL + filename, 'accessedAt': '2026-12-18', 'sha256': sha256(path),
        'license': 'CC BY 4.0 with FAO supplemental terms',
        'termsUrl': 'https://www.fao.org/contact-us/terms/db-terms-of-use/en',
        'selection': 'All China (UN code 156) rows from the official bulk file; no interpolation',
        'coverageBasis': 'official-bulk-full-file'
    }

def production(research_dir):
    path = research_dir / 'national-fishstat' / PRODUCTION_ZIP
    records, years, seen = [], set(), set()
    source_rows = 0
    with zipfile.ZipFile(path) as archive:
        for row in rows(archive, 'Global_production_quantity.csv'):
            source_rows += 1
            if row['COUNTRY.UN_CODE'] != '156':
                continue
            year = int(row['PERIOD'])
            years.add(year)
            record = [row['COUNTRY.UN_CODE'], row['SPECIES.ALPHA_3_CODE'], row['AREA.CODE'], row['PRODUCTION_SOURCE_DET.CODE'], row['MEASURE'], year, number(row['VALUE']), row['STATUS']]
            identity = tuple(record[:6])
            if identity in seen:
                raise ValueError(f'Production duplicate: {identity}')
            seen.add(identity)
            records.append(record)
        sources = code_list(archive, 'CL_FI_PRODUCTION_SOURCE_DET.csv', 'Code', ['Code', 'Name_En'])
        waters = code_list(archive, 'CL_FI_WATERAREA_GROUPS.csv', 'Code', ['Code', 'Name_En', 'InlandMarine_Group_En'])
        units = code_list(archive, 'FSJ_UNIT.csv', 'Code', ['Code', 'Name_En'])
    if sorted(years) != list(range(1950, 2025)):
        raise ValueError(f'Production coverage mismatch: {min(years)}-{max(years)}, {len(years)} years')
    records.sort(key=lambda row: (row[1], row[2], row[3], row[4], row[5]))
    return {
        'schemaVersion': 'ef-historical-dataset/v1', 'datasetId': 'fishstat-production-china',
        'meta': {**common_meta(PRODUCTION_ZIP, path, 'Global fishery and aquaculture production quantity'), 'sourceRows': source_rows, 'selectedRows': len(records), 'firstYear': 1950, 'lastYear': 2024, 'yearCount': 75, 'missingYears': [], 'codeLists': {'productionSource': sources, 'waterArea': waters, 'unit': units}},
        'fields': ['countryUnCode', 'speciesAlpha3', 'waterAreaCode', 'productionSource', 'measure', 'year', 'value', 'status'], 'records': records
    }, OUT_DIR / 'fishstat_production_china.json'

def trade(research_dir):
    path = research_dir / 'national-fishstat' / TRADE_ZIP
    records, years, seen = [], set(), set()
    source_rows = 0
    with zipfile.ZipFile(path) as archive:
        for filename, value_type in (('TRADE_QUANTITY.csv', 'quantity'), ('TRADE_VALUE.csv', 'value')):
            for row in rows(archive, filename):
                source_rows += 1
                if row['COUNTRY_REPORTER.UN_CODE'] != '156':
                    continue
                year = int(row['PERIOD'])
                years.add(year)
                record = [row['TRADE_FLOW.ALPHA_CODE'], row['COUNTRY_REPORTER.UN_CODE'], row['COMMODITY.FAO_CODE'], row['MEASURE'], year, row['STATUS'], number(row['VALUE']), value_type]
                identity = (record[0], record[1], record[2], record[3], record[4], record[7])
                if identity in seen:
                    raise ValueError(f'Trade duplicate: {identity}')
                seen.add(identity)
                records.append(record)
        flows = code_list(archive, 'CL_FI_TRADEFLOW_DET.csv', 'Code', ['Code', 'Name_En'])
        units = code_list(archive, 'FSJ_UNIT.csv', 'Code', ['Code', 'Name_En'])
    if sorted(years) != list(range(1976, 2025)):
        raise ValueError(f'Trade coverage mismatch: {min(years)}-{max(years)}, {len(years)} years')
    records.sort(key=lambda row: (row[2], row[0], row[3], row[4], row[7]))
    return {
        'schemaVersion': 'ef-historical-dataset/v1', 'datasetId': 'fishstat-trade-china',
        'meta': {**common_meta(TRADE_ZIP, path, 'Trade of aquatic products quantity and value'), 'sourceRows': source_rows, 'selectedRows': len(records), 'firstYear': 1976, 'lastYear': 2024, 'yearCount': 49, 'missingYears': [], 'codeLists': {'tradeFlow': flows, 'unit': units}},
        'fields': ['tradeFlow', 'countryReporterUnCode', 'commodityFaoCode', 'measure', 'year', 'status', 'value', 'valueType'], 'records': records
    }, OUT_DIR / 'fishstat_trade_china.json'

def serialized(data):
    return json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n'

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--research-dir', default=os.environ.get('EF_RESEARCH_DIR'))
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    if not args.research_dir:
        raise SystemExit('Set EF_RESEARCH_DIR or pass --research-dir')
    research_dir = Path(args.research_dir)
    for data, output in (production(research_dir), trade(research_dir)):
        content = serialized(data)
        if args.check:
            if not output.exists() or output.read_text(encoding='utf-8') != content:
                raise SystemExit(f'{output.name} is stale; run extract_fishstat.py')
            print(f'{output.name}: synchronized, {len(data["records"])} rows')
        else:
            output.parent.mkdir(parents=True, exist_ok=True)
            output.write_text(content, encoding='utf-8')
            print(f'written {output}: {len(data["records"])} rows, {len(content)} characters')

if __name__ == '__main__':
    main()
