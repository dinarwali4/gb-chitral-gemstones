# Gemstone prospectivity · Gilgit-Baltistan & Chitral

**Live site:** https://dinarwali4.github.io/gb-chitral-gemstones/

RegenX.eco screened six geological belts of northern Pakistan (Shigar–Braldu, Shengus–Stak–Haramosh, Hunza–Nagar,
Chitral–Garam Chashma, Sapat–Astore–Nanga Parbat and Yasin–Ishkoman–Gilgit) for ground that resembles the region's
known gem-bearing outcrops: granitic pegmatites (aquamarine, tourmaline, topaz), marble-hosted ruby and spinel,
ultramafic peridot and suture-zone emerald.

The model combines NASA EMIT hyperspectral data, Sentinel-2, Landsat 8/9, ASTER TIR, Sentinel-1 radar and Copernicus
GLO-30 terrain with nine digitised tectonic structures, trained as a positive-unlabelled model on 86 documented deposits.

## Results, with the tests they passed and failed

| Test | Result |
|---|---|
| Controls matched on elevation and road access | v4 global model AUC 0.842 vs 0.772 for Sentinel-2 alone (p = 0.007) |
| Exact mine locations only (24 deposits) | AUC 0.809 (p = 0.001) |
| Vegetation confound | **Did not hold:** controls were all bare rock, only 48.8% of deposits are; NDVI alone gives AUC 0.732 |
| Bare rock only (126 sites) | 0.714 vs 0.629 (p = 0.040), but the gain's interval crosses zero; strict refit 0.664 (p = 0.27) |
| 25 km spatial blocks | Red-team: 0.790 vs Sentinel-2, p = 0.248 (not significant); the v5 audit reports 0.823, p = 0.046 |
| v5 vs v4 overall | **Did not hold:** regional 0.818 vs 0.841, matched 0.825 vs 0.843 |
| Field and assay ground truth | **Not yet tested:** no sample collected |

The model ranks resemblance to known deposits. It does not detect gemstones, grade or tonnage, and every prospect needs
ground checking.

## What is in this repository

- `docs/`: the static web app served by GitHub Pages (Leaflet map, tables, figures).
- `docs/data/`: public data built by `scripts/build_public_data.py`:
  - 15 greenfield prospects and 32 sub-cores with positions **snapped to a 0.05° grid (about 5.5 km)**;
  - prospectivity aggregated to 0.05° cells;
  - the nine digitised structures;
  - deposit counts;
  - `facts.json`, where every figure names the project file it came from.
- `docs/img/plates/`: project figures made from open satellite data and the analysis.

## What is not public

Exact coordinates and GPS waypoints, GeoTIFF rasters, the Google Earth package, the 29-page atlas and the deck. The
very-high-resolution imagery (Google, Esri) used for visual checks is not reproduced, for licensing reasons, and neither
are the WDPA protected-area polygons or the deposit coordinates. Partners can request the full package from RegenX.eco.

## Credits

Contains modified Copernicus Sentinel data 2023–2026. NASA JPL EMIT, ASTER and Landsat data courtesy of NASA and USGS.
Copernicus GLO-30 DEM © DLR/Airbus, provided under COPERNICUS by the European Union and ESA. Base maps © OpenStreetMap
contributors and OpenTopoMap.

Analysis and annotation: Mr. Dinar Wali, RegenX.eco · https://regenx.eco
