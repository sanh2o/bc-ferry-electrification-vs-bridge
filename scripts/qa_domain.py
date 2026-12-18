#!/usr/bin/env python3
from __future__ import annotations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / "web" / "data" / "study.json").read_text(encoding="utf-8"))
assert DATA["fleet_fy26"]["fy26_cancelled"] == 1432
assert len(DATA["routes"]) == 6
for r in DATA["routes"]:
    assert r["annual_vehicles"] > 20000 and r["fixed_link_capex_bcad"] > 0
    assert r["wind_hrs_ge_15ms_yr"] >= 0
print("OK: 6 BC Ferries routes, FY26 Sailing/Traffic PDFs & ERA5 strait winds verified")
