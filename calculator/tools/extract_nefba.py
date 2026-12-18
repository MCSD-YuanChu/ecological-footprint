#!/usr/bin/env python3
"""Extract the official NEFBA workbook into the public China/world baseline."""
import argparse
import hashlib
import json
import re
import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORKBOOK = ROOT / 'data' / 'NEFBA_2026_public.xlsx'
OUTPUT = ROOT / 'data' / 'baselines_2026.json'
EXPECTED_SHA256 = '26e4f5c78d9fe20cb5cd51c073815157566711b53278a1f9118d7726ab60ad1b'
FIRST_YEAR = 1961
LAST_YEAR = 2025
LAND5 = ('crop', 'grazing', 'forest', 'fishing', 'built')
LAND6 = LAND5 + ('carbon',)
NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
PACKAGE_REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships'

def qn(tag):
    return f'{{{NS}}}{tag}'

def column_index(reference):
    match = re.match(r'([A-Z]+)', reference)
    if not match:
        raise ValueError(f'Invalid cell reference: {reference}')
    value = 0
    for char in match.group(1):
        value = value * 26 + ord(char) - ord('A') + 1
    return value - 1

def shared_strings(archive):
    if 'xl/sharedStrings.xml' not in archive.namelist():
        return []
    root = ET.fromstring(archive.read('xl/sharedStrings.xml'))
    return [''.join(node.text or '' for node in item.iter(qn('t'))) for item in root.findall(qn('si'))]

def sheet_paths(archive):
    workbook = ET.fromstring(archive.read('xl/workbook.xml'))
    relationships = ET.fromstring(archive.read('xl/_rels/workbook.xml.rels'))
    targets = {rel.attrib['Id']: rel.attrib['Target'] for rel in relationships.findall(f'{{{PACKAGE_REL_NS}}}Relationship')}
    paths = {}
    for sheet in workbook.find(qn('sheets')):
        target = targets[sheet.attrib[f'{{{REL_NS}}}id']].lstrip('/')
        paths[sheet.attrib['name']] = target if target.startswith('xl/') else 'xl/' + target
    return paths

def cell_value(cell, strings):
    kind = cell.attrib.get('t')
    if kind == 'inlineStr':
        item = cell.find(qn('is'))
        return ''.join(node.text or '' for node in item.iter(qn('t'))) if item is not None else None
    value = cell.find(qn('v'))
    if value is None or value.text is None:
        return None
    text = value.text
    if kind == 's':
        return strings[int(text)]
    if kind == 'str':
        return text
    if kind == 'b':
        return text == '1'
    number = float(text)
    return int(number) if number.is_integer() else number

def worksheet_records(archive, sheet_name):
    strings = shared_strings(archive)
    path = sheet_paths(archive)[sheet_name]
    with archive.open(path) as stream:
        rows = []
        for event, element in ET.iterparse(stream, events=('end',)):
            if event != 'end' or element.tag != qn('row'):
                continue
            values = {}
            for cell in element.findall(qn('c')):
                values[column_index(cell.attrib['r'])] = cell_value(cell, strings)
            rows.append(values)
            element.clear()
    if not rows:
        raise ValueError(f'{sheet_name}: empty worksheet')
    width = max(rows[0]) + 1
    header = [rows[0].get(index) for index in range(width)]
    if any(not isinstance(name, str) or not name for name in header):
        raise ValueError(f'{sheet_name}: invalid header')
    records = []
    for row in rows[1:]:
        record = {name: row.get(index) for index, name in enumerate(header)}
        if any(value is not None for value in record.values()):
            records.append(record)
    return records

def per_capita(total, population):
    return None if total is None else total / population

def components(row, prefix, population):
    values = {land: per_capita(row.get(f'{prefix}_{land}_gha'), population) for land in LAND6 if f'{prefix}_{land}_gha' in row}
    return {land: value for land, value in values.items() if value is not None}

def biocap_components(row, population):
    return {land: value for land in LAND5 if (value := per_capita(row.get(f'biocap_{land}_gha'), population)) is not None}

def areas(row):
    return {land: value for land in LAND5 if (value := row.get(f'area_{land}_ha')) is not None}

def ratios(row):
    result = {}
    for land in LAND5:
        total = row.get(f'biocap_{land}_gha')
        area = row.get(f'area_{land}_ha')
        if total is not None and area:
            result[land] = total / area
    return result

def convert_national(row):
    population = int(row['pop_1000_persons'] * 1000)
    result = {
        'flag': row['flag'], 'pop': population,
        'efp_percapita': row.get('efp_total_percapita'), 'efi_percapita': row.get('efi_total_percapita'),
        'efe_percapita': row.get('efe_total_percapita'), 'efc_percapita': row.get('efc_total_percapita'),
        'biocap_percapita': row.get('biocap_total_percapita'),
        'efp_components_percapita': components(row, 'efp', population),
        'efi_components_percapita': components(row, 'efi', population),
        'efe_components_percapita': components(row, 'efe', population),
        'efc_components_percapita': components(row, 'efc', population),
        'biocap_components_percapita': biocap_components(row, population),
        'area_ha': areas(row), 'eqf_times_yf': ratios(row),
        'efp_total_gha': row.get('efp_total_gha'), 'biocap_total_gha': row.get('biocap_total_gha')
    }
    return {key: value for key, value in result.items() if value is not None}

def convert_world(row):
    population = int(row['pop_1000_persons'] * 1000)
    result = {
        'flag': row['flag'], 'pop': population, 'efp_percapita': row.get('efp_total_percapita'),
        'biocap_percapita': row.get('biocap_total_percapita'),
        'efp_over_biocap': row.get('efp_total_gha/biocap_total_gha'),
        'efp_components_percapita': components(row, 'efp', population),
        'biocap_components_percapita': biocap_components(row, population),
        'area_ha': areas(row), 'eqf_derived': ratios(row),
        'efp_total_gha': row.get('efp_total_gha'), 'biocap_total_gha': row.get('biocap_total_gha')
    }
    return {key: value for key, value in result.items() if value is not None}

def by_year(records, name, converter):
    selected = [row for row in records if row.get('country_name') == name]
    result = {}
    for row in selected:
        year = int(row['year'])
        if year in result:
            raise ValueError(f'{name}: duplicate year {year}')
        result[str(year)] = converter(row)
    return dict(sorted(result.items(), key=lambda item: int(item[0])))

def extract():
    digest = hashlib.sha256(WORKBOOK.read_bytes()).hexdigest()
    if digest != EXPECTED_SHA256:
        raise ValueError(f'Workbook SHA-256 mismatch: {digest}')
    with zipfile.ZipFile(WORKBOOK) as archive:
        national = worksheet_records(archive, 'national_data')
        world_rows = worksheet_records(archive, 'world_data')
    china = by_year(national, 'China', convert_national)
    world = by_year(world_rows, 'World', convert_world)
    expected = [str(year) for year in range(FIRST_YEAR, LAST_YEAR + 1)]
    for name, values in (('China', china), ('World', world)):
        missing = [year for year in expected if year not in values]
        extra = [year for year in values if year not in expected]
        if missing or extra:
            raise ValueError(f'{name}: coverage mismatch; missing={missing}, extra={extra}')
    estimated = sorted({int(year) for values in (china, world) for year, row in values.items() if row['flag'] == 'E'})
    return {
        'schemaVersion': 'ef-historical-dataset/v1',
        'datasetId': 'nefba-2026-china-world',
        'meta': {
            'source': 'York University & University of Iceland for Footprint Data Foundation (2026). National Ecological Footprint and Biocapacity Accounts, Edition 2026 (1961-2025). Results and metadata version 1.0.',
            'url': 'https://footprint.info.yorku.ca/files/2026/04/NEFBA_Data_global_national_ecological_footprint_biocapacity.xlsx',
            'retrieved': '2026-12-18', 'sha256': EXPECTED_SHA256, 'license': 'CC BY-SA 4.0',
            'note': 'eqf_derived = biocap_component_gha / area_component_ha on the world sheet (world yield factor is 1 by definition); eqf_times_yf for China is the same ratio on the national sheet. Components are omitted where the workbook leaves them blank (estimated years).',
            'coverage': {'status': 'complete-for-source', 'firstYear': FIRST_YEAR, 'lastYear': LAST_YEAR, 'expectedYears': len(expected), 'chinaYears': len(china), 'worldYears': len(world), 'estimatedYears': estimated, 'missingYears': []}
        },
        'world': world, 'china': china
    }

def serialized(data):
    return json.dumps(data, ensure_ascii=False, indent=1, allow_nan=False) + '\n'

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    data = extract()
    content = serialized(data)
    if args.check:
        if not OUTPUT.exists() or OUTPUT.read_text(encoding='utf-8') != content:
            raise SystemExit('baselines_2026.json is stale; run python3 tools/extract_nefba.py')
        print('NEFBA baseline matches the official workbook: China/world 1961-2025.')
        return
    OUTPUT.write_text(content, encoding='utf-8')
    print(f'written {OUTPUT}: China/world {FIRST_YEAR}-{LAST_YEAR}, {len(content)} characters')

if __name__ == '__main__':
    main()
