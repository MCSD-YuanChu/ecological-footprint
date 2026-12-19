#!/usr/bin/env python3
"""Build a coverage-only NBS registry from the ignored national-nbs archive.

Each original lives beside MANIFEST.json (url, file, title, sha256). The local
review.json lists the source keys for catalogs/notes and reviewed tables. Each
reviewed table has source, digest, indicator, editionYear (null for census),
and either explicit year labels or [year, value] pairs from local transcription.
Bind manual readings to the exact originals; never publish their observations.
"""
import argparse
import hashlib
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'data/historical/nbs_public_china.json'
INDICATORS = {
    'pop': ('年末总人口', '万人', '按各版脚注分辨户籍统计、普查推算和抽样调查推算，不等同于普查时点登记数。'),
    'census': ('人口普查表 1-1 短表全国或合计栏人口数', '人', '普查登记时点，使用分地区表汇总栏，不替代年末常住人口，不替代经调整的公报总人口。'),
    'gdp': ('国内生产总值', '亿元', '当年价格，不是国民总收入；保留各版核算修订。'),
    'realgdp': ('不变价国内生产总值', '亿元', '不同价格基期不能直接连成一个序列，换基年份可能重复。仅登记表内年份。'),
    'cons': ('全体居民消费水平', '元', '国民核算，当年价绝对数；不是住户调查支出。'),
    'expense': ('全国居民人均消费支出', '元', '当年价绝对数，1978—2012 为可比口径推算，2013 年起为一体化住户调查。'),
    'production': ('一次能源生产总量', '万吨标准煤', '年鉴能源篇全国总量，不以规上工业产量代替。'),
    'energyuse': ('能源消费总量', '万吨标准煤', '年鉴能源篇全国总量，不以规上工业能耗代替。'),
    'balance': ('综合能源平衡表', '万吨标准煤', '按表头列年，空格不代表零。'),
    'oil': ('石油平衡表', '万吨', '实物量，按表头列年。'),
    'coal': ('煤炭平衡表', '万吨', '实物量，按表头列年。'),
    'electric': ('电力平衡表', '亿千瓦时', '实物量，按表头列年。'),
}


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))


def source_info(root, key):
    if not re.fullmatch(r'[a-z0-9_-]+', key):
        raise ValueError(key)
    manifest = load(root / key / 'MANIFEST.json')
    if manifest.get('status') == 'rejected':
        raise ValueError(f'Rejected source: {key}')
    url, name = manifest['url'], manifest['file']
    if not re.fullmatch(r'https://www\.stats\.gov\.cn/[A-Za-z0-9_./-]+', url) or '/' in name or '\\' in name:
        raise ValueError(f'Invalid source: {key}')
    raw = (root / key / name).read_bytes()
    if not raw or hashlib.sha256(raw).hexdigest() != manifest['sha256']:
        raise ValueError(f'SHA-256 mismatch: {key}')
    if b'enable javascript' in raw.lower() or '请开启JavaScript'.encode() in raw:
        raise ValueError(f'Not a data source: {key}')
    return {k: manifest[k] for k in ('url', 'title', 'sha256')}


def table_coverage(table, sources):
    key, indicator = table['source'], table['indicator']
    if sources[key]['sha256'] != table['digest'] or indicator not in INDICATORS:
        raise ValueError(f'Unverified source: {key}')
    edition = table['editionYear']
    if (indicator == 'census') != (edition is None):
        raise ValueError(f'Invalid edition: {key}')
    rows = table.get('rows')
    years = [year for year, _ in rows] if rows is not None else table['years']
    if not years or any(type(y) is not int or y < 1949 or (edition and y >= edition) for y in years):
        raise ValueError(f'Invalid years: {key}')
    if sorted(set(years)) != years:
        raise ValueError(f'Repeated or unsorted year: {key}')
    result = {k: table[k] for k in ('source', 'indicator', 'editionYear', 'locator')}
    result['dataYears'] = years
    if rows is not None:
        if any(v is not None and (type(v) not in (float, int) or not math.isfinite(v)) for _, v in rows):
            raise ValueError(f'Invalid measurement: {key}')
        result['localObservations'] = sum(v is not None for _, v in rows)
        result['missingYears'] = [y for y, v in rows if v is None]
    return result


def build(root):
    review = load(root / 'review.json')
    keys = set(review['references']) | {t['source'] for t in review['tables']}
    sources = {k: source_info(root, k) for k in sorted(keys)}
    tables = [table_coverage(t, sources) for t in review['tables']]
    tables.sort(key=lambda t: (t['indicator'], t['dataYears'][0] if t['editionYear'] is None else t['editionYear']))
    identifiers = {(t['source'], t['indicator']) for t in tables}
    if len(identifiers) != len(tables) or not tables:
        raise ValueError('Duplicate or missing NBS table')
    return {
        'schemaVersion': 'ef-historical-coverage/v1',
        'datasetId': 'nbs-public-china',
        'kind': 'coverage-only',
        'license': '未核明整表再分发许可；原件与数值仅本地归档。',
        'coverage': 'partial',
        'scope': '国家统计局年鉴目录 1999—2025 版及五、六、七普。仅列核过年份的表；目录收录不等于数据已提取。',
        'interpretation': 'dataYears 是原表行列标签，不保证每格有值。localObservations 只计本地已转录指定列的非空值，含真实零；未列该字段表示仅核年份。不跨版回填或合并。',
        'notes': {
            'pop-2025': '不含港澳台。1981 年及以前为户籍统计；1982、1990、2000、2010、2020 年为普查推算，其余为年度抽样推算，部分年份有修订。',
            'pop-1999': '按该版脚注，1985—1989 年按普查调整，1990 年以后为抽样调查调整数，其余为户籍统计数。',
            'intro03-2025': '五经普及核算方法改革后修订序列，2024 年为非最终数。',
            'intro09-2025': '能源篇统计范围为全社会，不是规模以上工业。',
        },
        'indicators': {k: dict(name=n, unit=u, basis=b) for k, (n, u, b) in INDICATORS.items()},
        'sources': sources,
        'tables': tables,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive', type=Path, default=ROOT.parent / 'docs/research/national-nbs')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    text = json.dumps(build(args.archive), ensure_ascii=False, indent=2) + '\n'
    if args.check:
        if OUTPUT.read_text(encoding='utf-8') != text:
            raise SystemExit('NBS coverage registry differs from the reviewed archive')
    else:
        OUTPUT.write_text(text, encoding='utf-8')
    print('NBS coverage registry verified' if args.check else 'NBS coverage registry written')


if __name__ == '__main__':
    main()
