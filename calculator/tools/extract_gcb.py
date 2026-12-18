#!/usr/bin/env python3
"""Extract the two official GCB 2025 v1.0 national workbooks, offline."""
import argparse
import hashlib
import json
import math
import os
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

from extract_nefba import cell_value, column_index, qn, shared_strings, sheet_paths

OUTPUT = Path(__file__).resolve().parents[1] / "data/historical/gcb_china_world.json"
SOURCES = {
    "fossil": {
        "file": "National_Fossil_Carbon_Emissions_2025_v1.0.xlsx",
        "sha256": "968097cacb1a6a5bfa0cf74ee90763f74a90ef10499e060ab43d1a74c671d46b",
        "url": "https://meta.icos-cp.eu/objects/loCXyssaalv6DPdO6Qdj90qQ",
        "sheets": {"territorial": "Territorial Emissions", "consumption": "Consumption Emissions",
                   "transfer": "Emissions Transfers"},
    },
    "landUseChange": {
        "file": "National_LandUseChange_Carbon_Emissions_2025_v1.0.xlsx",
        "sha256": "9a29536d6925d06f8c4a97581b720121fcf219732c240e970bc24167d74e38d1",
        "url": "https://meta.icos-cp.eu/objects/milTbWkl0G-MSpdYG3IBIfzy",
        "sheets": {"BLUE": "BLUE", "OSCAR": "OSCAR", "LUCE": "LUCE"},
    },
}
FIELDS = ["area", "year", "emissionType", "model", "unit", "value", "flag", "sourceValue"]
AREAS = ("China", "World")


def sheet_series(archive, path, strings, series, land):
    first_year = 1990 if series in ("consumption", "transfer") else 1850
    header = 8 if land else (12 if series == "territorial" else 9)
    rows = ET.fromstring(archive.read(path)).find(qn("sheetData"))
    columns = {}
    values = {}
    for row in rows:
        row_number = int(row.get("r"))
        cells = {column_index(c.get("r")): c for c in row.findall(qn("c"))}
        if row_number == header:
            labels = {cell_value(c, strings): i for i, c in cells.items()}
            columns = {"China": labels["China"], "World": labels["Global" if land else "World"]}
        if row_number <= header or 0 not in cells:
            continue
        year = cell_value(cells[0], strings)
        if year is None:
            continue
        if type(year) is not int or year in values:
            raise ValueError(f"{series}: invalid or duplicate year {year}")
        values[year] = {}
        for area, index in columns.items():
            value = cell_value(cells[index], strings) if index in cells else None
            if value is not None and not math.isfinite(value):
                raise ValueError(f"{series}: non-finite value for {area} {year}")
            values[year][area] = value
    if list(values) != list(range(first_year, 2025)):
        raise ValueError(f"{series}: expected annual data {first_year}–2024")
    return values


def check_transfers(series):
    for area in AREAS:
        checked = 0
        for year, row in series["transfer"].items():
            territorial = series["territorial"][year][area]
            consumption = series["consumption"][year][area]
            if None in (territorial, consumption, row[area]):
                continue
            if abs(consumption - territorial - row[area]) > 1e-9:
                raise ValueError(f"Transfer mismatch: {area} {year}")
            checked += 1
        if checked != (34 if area == "China" else 35):
            raise ValueError(f"Incomplete transfer checks for {area}: {checked}")


def extract(directory):
    records = []
    series = {}
    for category, source in SOURCES.items():
        path = directory / source["file"]
        if hashlib.sha256(path.read_bytes()).hexdigest() != source["sha256"]:
            raise ValueError(f"GCB v1.0 checksum mismatch: {path.name}")
        land = category == "landUseChange"
        with zipfile.ZipFile(path) as archive:
            strings, paths = shared_strings(archive), sheet_paths(archive)
            for key, sheet in source["sheets"].items():
                values = sheet_series(archive, paths[sheet], strings, key, land)
                series[key] = values
                for year, row in values.items():
                    for area in AREAS:
                        raw = row[area]
                        # The workbook reports net exports; the dataset uses net imports.
                        if key == "transfer" and raw is not None:
                            row[area] = -raw
                        flag = "missing" if raw is None else "source-estimate"
                        records.append([area, year, category if land else key, key if land else None,
                                        "MtC/yr", row[area], flag, raw])
    check_transfers(series)
    return {
        "schemaVersion": "ef-historical-dataset/v1", "datasetId": "gcb-china-world",
        "meta": {
            "publisher": "Global Carbon Project", "datasetName": "Global Carbon Budget 2025",
            "version": "1.0", "url": "https://doi.org/10.18160/GCP-2025", "accessedAt": "2026-12-18",
            "license": "CC BY 4.0", "termsUrl": "https://creativecommons.org/licenses/by/4.0/",
            "sources": SOURCES,
            "citations": [
                "Global Carbon Project, 2025. Supplemental data of Global Carbon Budget 2025. https://doi.org/10.18160/GCP-2025",
                "Friedlingstein et al. (2026), Global Carbon Budget 2025. https://doi.org/10.5194/essd-18-3211-2026",
                "Territorial: Andrew & Peters (2025), GCP fossil CO2 emissions dataset 2025v15. https://zenodo.org/records/17417124",
                "Consumption and transfers: updated from Peters, Davis & Andrew (2012). https://doi.org/10.5194/bg-9-3247-2012",
                "BLUE: Hansis, Davis & Pongratz (2015). https://doi.org/10.1002/2014GB004997",
                "OSCAR: Gasser et al. (2020). https://doi.org/10.5194/bg-17-4075-2020",
                "LUCE: Qin et al. (2024). https://doi.org/10.1016/j.oneear.2024.04.002",
            ],
            "selection": "China and World (Global for land use), all listed years. No interpolation.",
            "unitNote": "MtC/yr = Tg C/year. Carbon, not CO2; no conversion applied.",
            "scope": "Fossil and cement; bunkers included in World only. No electricity added. Land-use models are separate alternatives, not additive.",
            "transferSign": "sourceValue = territorial - consumption; value = consumption - territorial. Other series unchanged.",
            "flagDefinitions": {"source-estimate": "GCB estimate, including reported zero", "missing": "Blank source cell"},
            "selectedRows": len(records), "firstYear": 1850, "lastYear": 2024, "yearCount": 175,
            "missingYears": [],
        },
        "fields": FIELDS, "records": records,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--research-dir", default=os.environ.get("EF_RESEARCH_DIR"))
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    if not args.research_dir:
        parser.error("Set EF_RESEARCH_DIR or pass --research-dir")
    data = extract(Path(args.research_dir) / "national-gcb")
    content = json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n"
    if args.check:
        if not OUTPUT.exists() or OUTPUT.read_bytes() != content.encode("utf-8"):
            raise SystemExit(f"{OUTPUT.name} is stale; run extract_gcb.py")
    else:
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT.write_bytes(content.encode("utf-8"))
    print(f"{OUTPUT.name}: {len(data['records'])} rows, 1850–2024, 69 transfer checks")


if __name__ == "__main__":
    main()
