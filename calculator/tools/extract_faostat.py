#!/usr/bin/env python3
"""Extract China and World records from official FAOSTAT bulk CSV files."""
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
DATASETS = {
    'QCL': ('Production_Crops_Livestock_E_All_Data_(Normalized).zip', 'faostat_qcl.json'),
    'FO': ('Forestry_E_All_Data_(Normalized).zip', 'faostat_forestry.json'),
    'TCL': ('Trade_CropsLivestock_E_All_Data_(Normalized).zip', 'faostat_trade.json')
}
FIELDS = ['areaCode', 'areaM49', 'area', 'itemCode', 'itemCpc', 'item', 'elementCode', 'element', 'year', 'unit', 'value', 'flag', 'note']

def sha256(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()

def flags(archive, stem):
    name = f'{stem}_Flags.csv'
    if name not in archive.namelist():
        return {}
    with archive.open(name) as raw:
        rows = csv.DictReader(io.TextIOWrapper(raw, encoding='utf-8-sig', newline=''))
        return {row['Flag']: row.get('Description') or row.get('Flag Description') or '' for row in rows}

def number(text):
    if text is None or text == '':
        return None
    value = float(text)
    return int(value) if value.is_integer() else value

def extract(code, research_dir, index):
    filename, output_name = DATASETS[code]
    path = research_dir / 'national-faostat' / filename
    if not path.exists():
        raise FileNotFoundError(path)
    metadata = next(row for row in index if row['DatasetCode'] == code)
    records = []
    seen = set()
    source_rows = 0
    years = set()
    with zipfile.ZipFile(path) as archive:
        stem = filename.removesuffix('.zip')
        csv_name = stem + '.csv'
        flag_definitions = flags(archive, stem)
        with archive.open(csv_name) as raw:
            reader = csv.DictReader(io.TextIOWrapper(raw, encoding='utf-8-sig', newline=''))
            for row in reader:
                source_rows += 1
                if row['Area'] not in ('China', 'World'):
                    continue
                year = int(row['Year'])
                years.add(year)
                record = [
                    row['Area Code'], row['Area Code (M49)'], row['Area'], row['Item Code'],
                    row.get('Item Code (CPC)'), row['Item'], row['Element Code'], row['Element'],
                    year, row['Unit'], number(row['Value']), row['Flag'], row.get('Note') or ''
                ]
                identity = (row['Area Code'], row['Item Code'], row['Element Code'], year, row['Unit'])
                if identity in seen:
                    raise ValueError(f'{code}: duplicate record {identity}')
                seen.add(identity)
                records.append(record)
    records.sort(key=lambda row: (row[2], int(row[3]), int(row[6]), row[8], row[9]))
    selected_years = sorted(years)
    if selected_years != list(range(1961, 2025)):
        raise ValueError(f'{code}: expected official bulk coverage 1961-2024, got {selected_years}')
    return {
        'schemaVersion': 'ef-historical-dataset/v1',
        'datasetId': f'faostat-{code.lower()}-china-world',
        'meta': {
            'publisher': 'Food and Agriculture Organization of the United Nations',
            'datasetCode': code, 'datasetName': metadata['DatasetName'],
            'url': metadata['FileLocation'], 'updatedAt': metadata['DateUpdate'],
            'accessedAt': '2026-12-18', 'sha256': sha256(path), 'license': 'CC BY 4.0 with FAO supplemental terms',
            'termsUrl': 'https://www.fao.org/contact-us/terms/db-terms-of-use/en',
            'selection': 'All China and World rows from the official normalized bulk file; no interpolation',
            'coverageBasis': 'official-bulk-full-file', 'sourceRows': source_rows,
            'selectedRows': len(records), 'firstYear': 1961, 'lastYear': 2024, 'yearCount': 64,
            'missingYears': [], 'flagDefinitions': flag_definitions
        },
        'fields': FIELDS, 'records': records
    }, OUT_DIR / output_name

def serialized(data):
    return json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n'

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--research-dir', default=os.environ.get('EF_RESEARCH_DIR'))
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--dataset', choices=['QCL', 'FO', 'TCL', 'all'], default='all')
    args = parser.parse_args()
    if not args.research_dir:
        raise SystemExit('Set EF_RESEARCH_DIR or pass --research-dir')
    research_dir = Path(args.research_dir)
    index_path = research_dir / 'national-faostat' / 'datasets_E.json'
    index = json.loads(index_path.read_text(encoding='utf-8'))['Datasets']['Dataset']
    codes = list(DATASETS) if args.dataset == 'all' else [args.dataset]
    for code in codes:
        data, output = extract(code, research_dir, index)
        content = serialized(data)
        if args.check:
            if not output.exists() or output.read_text(encoding='utf-8') != content:
                raise SystemExit(f'{output.name} is stale; run extract_faostat.py')
            print(f'{output.name}: synchronized, {len(data["records"])} rows, 1961-2024')
        else:
            output.parent.mkdir(parents=True, exist_ok=True)
            output.write_text(content, encoding='utf-8')
            print(f'written {output}: {len(data["records"])} rows, {len(content)} characters')

if __name__ == '__main__':
    main()
