---
draft: true
title: Classifying Brain Hemorrhages in CT Scans
category: research
date: 2024-04-24
summary: A team machine learning project that segments and classifies intracranial hemorrhages from head CT images.
skills: python, machine-learning, ml-frameworks, statistics, data-visualization
tags: machine-learning, computer-vision, medical-imaging, classification, team-project
role: Machine learning (team project)
tools: Python, scikit-learn, TensorFlow/Keras, NumPy, pandas, Jupyter
cover: linear-gradient(135deg,#0b1d2a,#1f4e5f 55%,#9fd8cb)
label: CT scans
repo: https://github.com/mdford02/XN_CT_Segmentation
---

## Background

An intracranial hemorrhage is bleeding inside the skull, and the type of bleed affects how urgently and how it's treated. Radiologists identify the type from head CT scans. We wanted to see how well machine learning models could do the same job.

We worked with about 114,000 labeled CT images in seven classes: epidural, intraparenchymal, intraventricular, subarachnoid, subdural, multiple types and normal. Each scan came in four CT "windows", contrast settings that highlight bone, brain tissue or blood differently. We compared three approaches:

- **Logistic regression** on raw pixels, as a baseline.
- **Fully connected neural networks**, trained separately on each window.
- **A segmentation model** that draws a pixel mask of where the bleed is. We also tested whether feeding those masks into the classifier helps.

## What I did

I owned the baseline models.

- **Logistic regression.** I built the logistic regression classifier and ran it on each CT window, with labeled confusion matrices to show which hemorrhage types got confused with each other.
- **SVM.** I tried a support vector machine with a kernel as another baseline.
- **Cleanup.** At the end, I consolidated the experiments into one clean notebook for the final repo.

The logistic regression baseline reached about 29% accuracy on raw pixels. Adding the segmentation masks raised it to about 34%. The neural networks reached about 36% on held-out data.

## Takeaways

- **Check accuracy against the class balance.** The two largest classes each made up about 28% of the data. That means a model that always guessed one of them would score about as well as our raw-pixel baseline. Measuring against this made it clear the problem was much harder than the headline numbers suggested.
- **Confusion matrices tell you more than one score.** They showed which hemorrhage types the models mixed up, which was more useful for deciding what to try next than overall accuracy.
- **Telling the model where to look helps.** Adding the segmentation masks improved the simple classifier more than any setting we changed on it. Focusing on the bleed mattered more than processing the whole image.
- **Baselines are worth building first.** The simple models were quick to run and gave the team a reference point. Every later model was judged against them.
