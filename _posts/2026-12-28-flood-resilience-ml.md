---
layout: post
title: Geospatial Machine Learning for Flood Mapping and Hospital Accessibility
date: 2026-12-28 22:38:00 -0800
image: "/posts/flood-resilience-comparison.svg"
description: "A flood resilience research tool combining Sentinel-1 radar segmentation, live river monitoring, road-network scenarios, and population-weighted hospital access."
---

Flooding can disrupt more than buildings and roads. A flooded crossing may also prevent an entire neighborhood from reaching a hospital. This project explores how satellite imagery and network analysis can help identify those possible consequences, using the December 2025 flood in Washington's Nooksack River basin as a case study.

[Open the interactive flood resilience tool](/assets/flood-resilience/index.html) · [View the code on GitHub](https://github.com/asahad/flood-resilience-ml) · [Read the research brief (PDF)](/assets/flood-resilience/research-brief.pdf)

## Data and machine learning

I used [Sen1Floods11](https://github.com/cloudtostreet/Sen1Floods11), a georeferenced dataset of labeled Sentinel-1 radar imagery, to fit a random forest water-segmentation model. The inputs include VV and VH backscatter and local texture features. To test generalization, I held out entire flood events rather than randomly splitting nearby pixels. Spain was used for validation, and the US and Bolivia events for testing.

| Held-out event | Random forest IoU | VH threshold IoU | RF precision | RF recall |
|---|---:|---:|---:|---:|
| US | 0.568 | 0.447 | 0.766 | 0.687 |
| Bolivia | 0.421 | 0.454 | 0.937 | 0.433 |

The random forest improved on the simple threshold in the US event but underperformed in Bolivia. This illustrates the difficulty of transferring a flood model between locations. The model detects surface water; newly detected water is estimated by comparing separate acquisitions.

For the Washington event I compared a same-orbit Sentinel-1 pair with a [NASA OPERA water-gain map](https://gis.earthdata.nasa.gov/portal/home/item.html?id=fc6acb96ce7d4d8a918cb7188f0be970). Their spatial agreement was limited. The model detected 29.75 km² of water gain, overlapping about 40% of the comparable NASA-positive pixels. The dates and observations are not established as precisely coincident, and transparent pixels in NASA's rendered map cannot be treated as verified negatives.

## Modeling emergency access

The routing analysis uses a directed OpenStreetMap road network with modeled travel times, 2020 Census block population, and Washington Department of Health acute-care hospital locations. It compares access before and after closing road segments that intersect each estimated water-gain footprint.

The study area has 159,898 residents across 2,235 populated blocks. With bridges retained, the NASA-based closure scenario estimates that 64 additional residents would have no modeled route to an acute-care hospital. The experimental ML-based scenario estimates 562. These are **simulated scenarios, not confirmed road closures or observed loss of access**. The difference is important: uncertainty in the flood footprint propagates into the estimates of impact.

The tool also compares candidate road reopenings and shows how the results change when bridges are included in the closure scenario.

## River monitoring and historical validation

The interactive tool combines live USGS stream-gauge data with official NOAA river forecasts and station-specific flood-stage thresholds. It also includes the latest processed Sentinel-1 water-change comparison and a scheduled six-hour catalog check on GitHub Actions. Gauge measurements, forecasts, satellite observations, and historical road scenarios are displayed separately.

I compared affected locations in dated public road-closure and flood-impact reports against the modeled exposed roads. Eight of the fourteen selected reports could be located inside the study area. Only one was within 250 meters of a NASA-exposed road, and none were near an ML-exposed road. This was an exploratory check, not a complete validation dataset.

The timing of the imagery matters. Ferndale's river gauge was at 14.91 feet near the experimental ML image, below the 18-foot minor flood stage. It reached 22.42 feet approximately 52 hours later. Therefore the earlier radar snapshot should not be expected to capture the peak flood's footprint. NOAA's public experimental forecast-inundation domain does not currently cover this study area, so the tool does not convert river-stage forecasts into unsupported predictions of road closures.

## Interactive tool

<a href="/assets/flood-resilience/index.html" target="_blank" rel="noopener">Open the flood resilience simulator</a> to explore both historical flood masks, different road-closure assumptions, hospital access, current river forecasts, and dated road-impact reports.

## Tools and sources

Python, scikit-learn, NumPy, SciPy, Rasterio, OpenStreetMap, Sentinel-1, NASA OPERA, NOAA, USGS, Census, Leaflet and GitHub Actions.

The [repository](https://github.com/asahad/flood-resilience-ml) contains reproducible analysis code, a trained model, evaluation results, source descriptions, and tests. This is an independent research prototype for exploring decision-support methods, not an operational emergency warning or navigation system. All inputs are public data; no employer data are used.
