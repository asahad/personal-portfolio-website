---
layout: post
title: Visual Defect Detection for Automated Quality Inspection
image: "/posts/visual-defect-input.png"
description: "A one-class computer vision system for detecting and localizing circuit-board defects, with a held-out benchmark and a live browser demo."
---

In manufacturing, it is often easier to collect images of normal products than examples of every possible defect. I wanted to explore whether a model could learn what a normal circuit board looks like and then identify unfamiliar regions in new images.

[Try the interactive inspection demo](/assets/visual-inspection/index.html) · [View the code on GitHub](https://github.com/asahad/visual-defect-detection)

## Data and approach

The project uses the four printed circuit board categories in the [Visual Anomaly (VisA) dataset](https://github.com/amazon-science/spot-diff), released by Amazon Science. I used the authors' one-class train/test split, reserving 20% of the training images for calibration. All fitting and calibration images are normal boards; the 802 held-out test images include both normal and defective examples.

<figure><img src="/img/posts/visual-defect-input.png" alt="Normal and defective printed circuit boards with a human-annotated defect mask." loading="lazy"><figcaption>Examples from VisA, CC BY 4.0. The mask shows the annotated defect, not a prediction.</figcaption></figure>

The model uses a pre-trained ResNet18 to extract local image features at two spatial scales. A compact reference bank stores 2,048 normal patch embeddings for each board family. At inference time, each patch is compared with its closest reference patch. The larger the distance, the more unfamiliar that region looks. This produces an anomaly heatmap as well as an image-level score.

I compared the patch-based approach against a simpler global image representation and a smaller reference bank of 256 patches. The threshold was set using only the normal calibration images, before evaluating the official test set.

## Results

The 2,048-patch model reached a macro-average AUROC of **0.843**, compared with **0.728** for the global baseline. Average precision improved from 0.727 to 0.845. The local features performed especially well on PCB4, but the global baseline performed better on PCB2.

<figure><img src="/img/posts/visual-defect-benchmark.png" alt="Held-out AUROC and average precision for three model variants across four circuit board categories." loading="lazy"><figcaption>Comparison of the global and local feature models on the official test set.</figcaption></figure>

At the conservative calibration threshold, the model flagged 167 of 400 defective boards and 23 of 402 normal boards. This is a 41.8% recall and a 5.7% false-alarm rate. Although the ranking metrics are encouraging, the missed defects make it clear that the current system should assist a human inspector rather than automatically approve products. The next steps would be to improve the spatial resolution and validate performance across new manufacturing batches.

## Interactive demo

The demo runs the exported ONNX neural encoder and reference-bank comparisons in the browser. Select a board family and a held-out test example, or upload a similar board image. The tool produces the anomaly score, a predicted heatmap, and the inference time. The threshold explorer shows how the review decision and the test-set false-alarm and recall rates change when you adjust the threshold. Uploaded images stay on your device.

<p><a href="/assets/visual-inspection/index.html" target="_blank" rel="noopener">Open Visual Inspection Lab</a></p>

## Tools

Python, PyTorch, TorchVision, NumPy, scikit-learn, ONNX, ONNX Runtime Web, JavaScript, and GitHub Actions.

The [project repository](https://github.com/asahad/visual-defect-detection) includes the experiment scripts, reproduction instructions, model card, test-set predictions, and a notebook walkthrough. This is an independent research prototype, not an Amazon product or validated factory quality-control system.
