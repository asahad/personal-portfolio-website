---
layout: post
title: Mapping Land Cover Around Lake Sammamish with Satellite Imagery
image: "/posts/lake-sammamish-prediction.png"
description: "A small land-cover mapping project using Sentinel-2, ESA WorldCover, and a random forest, with geographic validation and an interactive polygon map."
---

I wanted to put together a small, reproducible example of geospatial machine learning using satellite imagery near Lake Sammamish in Washington. The goal was to identify four land-cover classes: trees, other vegetation, built-up land, and water. I used public data and a random forest as a starting point.

## Data and preparation

I selected a nearly cloud-free Sentinel-2 Level-2A scene from September 24, 2021, through the [Earth Search STAC catalog](https://earth-search.aws.element84.com/v1/). For reference labels, I used the [ESA WorldCover 2021 map](https://esa-worldcover.org/en). Both datasets were aligned to a 512 by 512 pixel grid at 15-meter resolution in UTM Zone 10N (EPSG:32610).

The model uses five features for each pixel: red, green, blue, near-infrared reflectance, and NDVI. I masked cloudy and invalid pixels and combined the land-cover reference codes into the four classes.

## Training and spatial validation

A random split of pixels would place neighboring observations in both the training and test sets. Since those observations are likely to be similar, this could give an overly optimistic result. Instead, I sampled 50,000 training pixels from the western part of the study area and held out 100,672 valid pixels from the eastern part, leaving a 225-meter gap between the two areas.

<figure><img src="/img/posts/lake-sammamish-split.png" alt="Map of the western training region, separation buffer, and eastern test region." loading="lazy"><figcaption>Geographic training and test split.</figcaption></figure>

I trained a random forest with 60 trees, a maximum depth of 16, and balanced class weights. The model reached **91.41% agreement with ESA WorldCover** on the eastern holdout. Trees were classified particularly well; the other-vegetation class was more difficult to distinguish.

<figure><img src="/img/posts/lake-sammamish-confusion.png" alt="Normalized confusion matrix comparing predictions and WorldCover classes on the eastern holdout." loading="lazy"><figcaption>Class-level performance on the spatial holdout.</figcaption></figure>

WorldCover is itself a satellite-derived land-cover product, so this result measures agreement with the reference map, not accuracy against independent field observations. A larger study would need validation at additional locations and with independent labels.

## Vectorizing the results

After applying the model across the full study area, I converted the classified raster into polygons with Rasterio and GeoPandas. The resulting shapefile contained 7,090 polygons, covering approximately 5,897.77 hectares. The total polygon area matched the classified raster area to two decimal places.

<figure><img src="/img/posts/lake-sammamish-polygons.png" alt="Vectorized land-cover polygons around Lake Sammamish, colored by predicted class." loading="lazy"><figcaption>Land-cover polygons with class labels and area attributes.</figcaption></figure>

I also made an interactive Folium map with the original satellite image as the background, using separate toggleable layers for each predicted class. The notebook exports the prediction and reference rasters as GeoTIFFs, the trained model, and the vector results as a shapefile.

## Tools
Python, Rasterio, NumPy, scikit-learn, GeoPandas, Matplotlib, and Folium.
