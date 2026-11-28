"""Build the public data files for the web app from the private project folder.

    python scripts/build_public_data.py "/path/to/GB_Chitral_Gemstone_Mapping"

What is published, and what is not:
  - Greenfield prospects and scored sub-cores: positions SNAPPED to a 0.05 degree grid (about 5.5 km),
    never the exact point. Exact coordinates, GPX waypoints and GeoTIFFs stay private.
  - Prospectivity: the 0.025 degree wall-to-wall grid AGGREGATED to 0.05 degree cells (mean and maximum
    probability of the bare-rock cells), so no single 2.5 km cell is shown.
  - Tectonic structures: the nine literature-digitised sutures and contacts, as digitised for the project.
  - Known deposits: counts by belt and deposit type only (no coordinates; source terms vary).
Every number copied here comes straight from the project's own data files; nothing is recomputed except
the snapping and the 0.05 degree aggregation, which are labelled as such in the output.
"""

import csv
import json
import math
import sys
from collections import Counter, defaultdict
from pathlib import Path

SNAP = 0.05
OUT = Path(__file__).resolve().parent.parent / "docs" / "data"


def snap(v: float) -> float:
    return round(round(float(v) / SNAP) * SNAP, 2)


def num(v, nd=1):
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(x) else round(x, nd)


def belt_name(code: str) -> str:
    return {"01_Shigar_Braldu": "Shigar–Braldu", "02_Shengus_Stak_Haramosh": "Shengus–Stak–Haramosh",
            "03_Hunza_Nagar_Ruby": "Hunza–Nagar", "04_Chitral_Garam_Chashma": "Chitral–Garam Chashma",
            "05_Sapat_Astore_NangaParbat": "Sapat–Astore–Nanga Parbat",
            "06_Yasin_Ishkoman_Gilgit": "Yasin–Ishkoman–Gilgit"}.get(code, code)


def main(src: Path) -> None:
    d = src / "data"
    OUT.mkdir(parents=True, exist_ok=True)

    gf = []
    for r in csv.DictReader(open(d / "v5_greenfield_top15_full_audit.csv")):
        gf.append({
            "id": r["greenfield_id"], "rank": int(r["greenfield_rank"]), "belt": belt_name(r["belt"]),
            "archetype": r["dominant_archetype"], "pu_pct": num(r["global_pu_prob_pct"]),
            "ci95_pct": [num(r["ci95_low_pct"]), num(r["ci95_high_pct"])], "std_pct": num(r["epistemic_std_pct"]),
            "confidence": r["confidence_tier"], "regulatory": r["regulatory_status"],
            "pa_km": num(r["dist_to_protected_area_km"]), "road_km": num(r["dist_to_road_km"], 2),
            "mine_km": num(r["dist_nearest_mine_km"]), "snow_window": r["optimal_field_window"],
            "snow_free_months": num(r["snow_free_months_count"], 0),
            "elev_m": num(r["elev_30m"], 0), "slope_deg": num(r["slope_deg_30m"]),
            "lat_approx": snap(r["lat"]), "lon_approx": snap(r["lon"]),
        })
    sc = []
    for r in csv.DictReader(open(d / "v5_compliance_hazard_32_subcores.csv")):
        sc.append({
            "id": r["subcore_id"], "rank": int(float(r["v4_prospectivity_rank"])), "target": r["parent_target"],
            "belt": belt_name(r["belt"]), "region": r["region"], "pu_pct": num(r["v4_pu_prob_pct"]),
            "archetype": r["v4_dominant_archetype"], "bedrock": r["bedrock_status"],
            "regulatory": r["regulatory_status"], "glof": r["glof_risk_level"],
            "avalanche": r["avalanche_rockfall_risk"], "verdict": r["overall_compliance_safety_verdict"],
            "snow_window": r["optimal_field_window"], "elev_m": num(r["elevation_m"], 0),
            "lat_approx": snap(r["lat"]), "lon_approx": snap(r["lon"]),
        })

    bins = defaultdict(list)
    extent = defaultdict(lambda: [999, 999, -999, -999])
    for r in csv.DictReader(open(d / "v5_wall_to_wall_grid_scored.csv")):
        lat, lon = float(r["lat"]), float(r["lon"])
        e = extent[belt_name(r["belt"])]
        e[0], e[1], e[2], e[3] = min(e[0], lon), min(e[1], lat), max(e[2], lon), max(e[3], lat)
        if r.get("is_bare_rock") in ("True", "1", "true") and r.get("global_pu_prob_pct") not in ("", None):
            bins[(snap(lat), snap(lon))].append(float(r["global_pu_prob_pct"]))
    heat = [{"lat": k[0], "lon": k[1], "mean_pct": round(sum(v) / len(v), 1), "max_pct": round(max(v), 1),
             "cells": len(v)} for k, v in sorted(bins.items())]
    belts = [{"name": k, "bbox": [round(v[0] - 0.0125, 3), round(v[1] - 0.0125, 3),
                                  round(v[2] + 0.0125, 3), round(v[3] + 0.0125, 3)]} for k, v in extent.items()]

    sut = json.load(open(d / "gb_chitral_tectonic_structures_v5.geojson"))
    for f in sut["features"]:
        f["properties"] = {k: f["properties"].get(k) for k in
                           ("name", "short_name", "structure_type", "age_ma", "gemstone_controls",
                            "literature_refs", "length_km")}

    dep = json.load(open(d / "gb_chitral_documented_deposits_v3.json"))
    def g(x, *keys):
        return next((x[k] for k in keys if k in x and x[k] not in (None, "")), "unknown")
    by_belt = Counter(belt_name(str(g(x, "belt", "belt_id"))) for x in dep)
    by_type = Counter(str(g(x, "deposit_type", "type", "archetype")) for x in dep)

    files = {
        "greenfield.json": {"note": f"Positions snapped to a {SNAP} degree grid (about 5.5 km); exact points are private.",
                            "source": "data/v5_greenfield_top15_full_audit.csv", "items": gf},
        "subcores.json": {"note": f"Positions snapped to a {SNAP} degree grid (about 5.5 km); exact points are private.",
                          "source": "data/v5_compliance_hazard_32_subcores.csv", "items": sc},
        "prospectivity.json": {"note": f"Wall-to-wall Global PU probability (%), bare-rock cells only, aggregated from the "
                                       f"0.025 degree grid to {SNAP} degree cells (mean and maximum).",
                               "source": "data/v5_wall_to_wall_grid_scored.csv", "items": heat, "belts": belts},
        "sutures.geojson": sut,
        "deposits_summary.json": {"note": "Counts only; no coordinates are published.",
                                  "source": "data/gb_chitral_documented_deposits_v3.json", "total": len(dep),
                                  "by_belt": dict(by_belt.most_common()), "by_type": dict(by_type.most_common())},
    }
    for name, obj in files.items():
        (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")))
        print(f"wrote docs/data/{name} ({(OUT / name).stat().st_size / 1024:.0f} kB)")


if __name__ == "__main__":
    main(Path(sys.argv[1]).expanduser())
