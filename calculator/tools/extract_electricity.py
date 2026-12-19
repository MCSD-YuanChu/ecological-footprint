#!/usr/bin/env python3
"""Extract MEE/NBS electricity CO2 factors offline (Python 3 and Poppler pdftotext)."""
import argparse
import hashlib
import json
import os
import re
import subprocess
from html.parser import HTMLParser
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / 'data' / 'historical' / 'electricity_factors.json'
BASE = 'https://www.mee.gov.cn/xxgk2018/xxgk/xxgk01/'
UNIT = 'kgCO2/kWh'
RELEASES = {
    2021: ('2024-04-12', 12, 't20240412_1070565.html', 'W020240412827267102800.pdf'),
    2022: ('2024-12-26', 33, 't20241226_1099413.html', None),
    2023: ('2025-12-31', 47, 't20251231_1139517.html', 'W020251231726284332528.pdf'),
}
TABLES = {
    1: ('全国电力平均二氧化碳排放因子', 'average', 'national', 1),
    2: ('区域电力平均二氧化碳排放因子', 'average', 'regional', 7),
    3: ('省级电力平均二氧化碳排放因子', 'average', 'provincial', 30),
    4: ('全国电力平均二氧化碳排放因子（不包括市场化交易的非化石能源电量）',
        'average-excluding-traded-non-fossil', 'national', 1),
    5: ('全国化石能源电力二氧化碳排放因子', 'fossil', 'national', 1),
}


class AnnouncementParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.lines = []
        self.parts = None

    def handle_starttag(self, tag, attrs):
        if tag in ('b', 'tr'):
            self.parts = []

    def handle_data(self, text):
        if self.parts is not None:
            self.parts.append(text)

    def handle_endtag(self, tag):
        if tag in ('b', 'tr') and self.parts is not None:
            line = ''.join(self.parts).strip()
            if tag == 'tr' or line.startswith('表'):
                self.lines.append(line)
            self.parts = None


def table_lines(path):
    if path.suffix == '.html':
        parser = AnnouncementParser()
        parser.feed(path.read_text(encoding='utf-8'))
        parser.close()
        return parser.lines
    text = subprocess.check_output(
        ['pdftotext', '-layout', '-enc', 'UTF-8', str(path), '-'], encoding='utf-8')
    # Both PDFs continue table 3 across a page break, with different page number styles.
    return [line for line in text.splitlines() if not re.fullmatch(r'\s*—?\s*\d+\s*—?\s*', line)]


def extract_rows(path, year):
    lines = [''.join(line.split()) for line in table_lines(path) if line.strip()]
    starts = [i for i, line in enumerate(lines) if line.startswith('表')]
    if len(starts) != len(TABLES):
        raise ValueError(f'{year}: expected five tables')
    starts.append(len(lines))
    for number, (title, factor_type, level, count) in TABLES.items():
        heading, unit, *rows = lines[starts[number - 1]:starts[number]]
        if heading != f'表{number}{year}年{title}' or unit.replace(')', '）') != f'因子（{UNIT}）':
            raise ValueError(f'{year} table {number}: unexpected heading {heading} / {unit}')
        regions = set()
        for row in rows:
            match = re.fullmatch(r'([一-龥]+)(\d+\.\d{4})?', row)
            if not match or match[1] in regions or (match[1] == '全国') != (level == 'national'):
                raise ValueError(f'{year} table {number}: invalid or duplicate row {row}')
            region, raw = match.groups()
            regions.add(region)
            value = float(raw) if raw is not None else None
            yield [year, number, factor_type, level, region, UNIT, value]
        if len(regions) != count:
            raise ValueError(f'{year} table {number}: expected {count} regions, got {len(regions)}')


def extract(directory):
    records, sources = [], []
    for year, (date, issue, notice, attachment) in RELEASES.items():
        base = BASE + date[:7].replace('-', '') + '/'
        path = directory / (attachment or notice)
        notice_bytes = (directory / notice).read_bytes()
        if attachment and attachment.encode() not in notice_bytes:
            raise ValueError(f'{notice} does not link to {attachment}')
        rows = list(extract_rows(path, year))
        records.extend(rows)
        sources.append({
            'dataYear': year, 'sourceId': f'mee-electricity-{year}',
            'releaseId': f'mee-announcement-{date[:4]}-{issue}', 'publishedAt': date,
            'announcementUrl': base + notice, 'announcementSha256': hashlib.sha256(notice_bytes).hexdigest(),
            'url': base + path.name, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
            'tableRows': {str(n): sum(row[1] == n for row in rows) for n in TABLES},
        })
    return {
        'schemaVersion': 'ef-historical-dataset/v1', 'datasetId': 'mee-electricity-factors-china',
        'meta': {
            'datasetName': '中国电力二氧化碳排放因子', 'publisher': '生态环境部、国家统计局',
            'confidence': 'high', 'url': sources[-1]['announcementUrl'], 'sources': sources,
            'accessedAt': '2026-12-18', 'coverageBasis': 'official-announcements-tables-1-5',
            'license': '官方公告事实数据摘录；原文及附件不随库分发，转载遵循生态环境部网站声明。',
            'termsUrl': 'https://mee.gov.cn/home/wzsm',
            'selection': '按公告表 1—5 收录电力消费 CO2 因子，不含生命周期 CO2e。表内空值为 null，未列示地区不增行。',
            'tables': {str(n): table[0] for n, table in TABLES.items()},
            'firstYear': min(RELEASES), 'lastYear': max(RELEASES), 'yearCount': len(RELEASES),
            'missingYears': [], 'sourceRows': len(records), 'selectedRows': len(records),
            'zeroValues': sum(r[-1] == 0 for r in records), 'nullValues': sum(r[-1] is None for r in records),
        },
        'fields': ['year', 'table', 'factorType', 'level', 'region', 'unit', 'value'],
        'records': records,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--research-dir', default=os.environ.get('EF_RESEARCH_DIR'))
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    if not args.research_dir:
        parser.error('Set EF_RESEARCH_DIR or pass --research-dir')
    data = extract(Path(args.research_dir) / 'national-electricity')
    content = (json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n').encode('utf-8')
    if args.check:
        if not OUT.exists() or OUT.read_bytes() != content:
            raise SystemExit(f'{OUT.name} is stale; run extract_electricity.py')
    else:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_bytes(content)
    print(f'{OUT.name}: synchronized, {len(data["records"])} rows')


if __name__ == '__main__':
    main()
