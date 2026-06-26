# 🧠 AI & Machine Learning Verification Inventory

This document details all the Machine Learning (ML) models, Artificial Intelligence (AI) components, and heuristic models used for verification, risk scoring, and text extraction throughout the **Kisan Seva Portal** ecosystem.

---

## 📋 Overview of AI & Model Architecture

The portal leverages a hybrid AI pipeline combining **Deep Learning (OCR)**, **Large Language Models (LLMs)**, **Tabular Machine Learning (XGBoost)**, **Anomaly Detection (Isolation Forest)**, and **Explainable AI (SHAP)** to verify farmer applications.

```mermaid
graph TD
    A[Farmer Application] --> B[KYC & Soil Card OCR]
    B -->|EasyOCR + Grok LLM| C[Structured Profile Data]
    C --> D[Verification Pipeline]
    
    D --> E[Satellite NDVI Verification]
    D --> F[RAG Compliance Check]
    D --> G[Risk & Eligibility Scorecard]
    
    F -->|langchain + Llama-3.3-70B| H[Regulatory Review]
    G -->|XGBoost + SHAP| I[Eligibility & Explanations]
    G -->|Isolation Forest| J[Anomaly Flagging]
    
    H & I & J --> K[Auto-Decision: Approved / Flagged / Rejected]
```

---

## 1. Document Extraction & Cleaning AI (KYC & Soil Cards)

Used during **Stage 2 (KYC Card upload)** and **Stage 4 (Soil Health Card upload)** to automate data entry and prevent identity or details mismatch.

| Component | Technology | Role & Actions | Implementation Location |
| :--- | :--- | :--- | :--- |
| **OCR Text Extraction** | **EasyOCR** (PyTorch-based) | Extract raw, noisy text lines from uploaded images of government ID cards and Soil Health Cards. | [ocr_service.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/ocr_service.py) |
| **Noisy Text Correction** | **Grok / Llama-3.3-70B-Versatile** (via Groq API) | Correct typos, casing, formatting, and alignment issues in raw text extracted by OCR. | [ocr_service.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/ocr_service.py#L24-L45) |
| **Structured Field Extraction** | **Grok / Llama-3.3-70B-Versatile** (via Groq API) | Parse corrected text into a structured JSON schema including key-value confidence scores for each extracted field (name, DOB, ID, district, pH, NPK ratings). | [ocr_service.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/ocr_service.py#L48-L270) |

---

## 2. Retrieval-Augmented Generation (RAG) Compliance AI

Used in **Stage 5 (Application Wizard)** to check if the farmer's profile satisfies the complex legal rules outlined in official scheme guidelines.

*   **Vector Search & Indexing**: Uses **ChromaDB** with **HuggingFace Embeddings (`all-MiniLM-L6-v2`)** to query and retrieve context from the `/DOCS` library containing official subsidy scheme circulars.
*   **Semantic Verification Officer**: The retrieved circular text is passed along with the farmer's profile (location, income, land area, soil indices) to a **Llama-3.3-70B** LLM model.
*   **Result**: Outputs a compliance status (`eligible: true/false`), compliance confidence score, warning lists (such as incorrect pH values or crop mismatch), and a detailed plain-English eligibility explanation.
*   *File Link*: [rag_verifier.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/rag_verifier.py)

---

## 3. Eligibility Classification & Explainability Model

The core evaluation engine running asynchronously inside verification workers (`verify_application`) to decide whether a geofenced application is eligible.

### A. Classifier: XGBoost (`XGBClassifier`)
*   **Role**: Computes the overall mathematical probability of eligibility (0.0 to 1.0) using 7 features compiled from cross-verifications.
*   **Threshold**: Applications with score $\ge 0.6$ (and zero critical fraud flags) are auto-approved.
*   **Training dataset**: Seeded with a synthetic dataset of 6,000 samples mapping farmer profiles, Sentinel-2 NDVI inputs, and land registry records.
*   **Fallback Model**: A scikit-learn `GradientBoostingClassifier` is loaded if XGBoost is missing.
*   *Feature Inputs*:
    1. `declared_land_ha`: Hectares declared by the farmer.
    2. `verified_land_ha`: Hectares calculated from Sentinel-2 pixel analysis.
    3. `cadastral_land_ha`: Hectares listed in the official Land Registry.
    4. `mean_ndvi`: Average Sentinel-2 Normalized Difference Vegetation Index.
    5. `annual_income`: Farmer's income verified through tax profiles.
    6. `crop_is_high_vigor`: Categorical crop vigor metric (1.0/0.0) mapping wheat, rice, sugarcane, maize, and cotton.
    7. `overclaim_ratio`: Ratio of declared land over satellite-verified land.
*   *File Link*: [ml.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/ml.py) / [train_model.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/scripts/train_model.py)

### B. Explainer: SHAP (`TreeExplainer`)
*   **Role**: Computes Shapley Additive exPlanations for the classification model to prevent "black box" decisions.
*   **Action**: Extracts the top-3 feature contributions directionally contributing for or against eligibility (e.g., `mean_ndvi 45% for eligibility | overclaim_ratio 35% against eligibility`). This is displayed to farmers directly on their dashboard status tab.
*   *File Link*: [ml.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/ml.py#L77-L89)

---

## 4. Statistical Anomaly & Fraud Detection Engine

Used during background checks to flag anomalous, outlying, or fraudulent behavior patterns.

| AI/Model Component | Technology | Description | File Location |
| :--- | :--- | :--- | :--- |
| **Statistical Outlier Detection** | **Isolation Forest** (`IsolationForest`) | Unsupervised model trained alongside the classifier. Learns standard vector patterns of legitimate applications and flags statistical outliers (contamination rate = 8%). Triggers the `ANOMALY` fraud flag. | [fraud.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/fraud.py#L174-L185) |
| **Deterministic Fraud Rules** | **Heuristic Rule Engine** | 11 custom rules assessing geospatial discrepancies (satellite vs. declaration bounds), crop history mismatches, duplicate polygon mapping, open land disputes, and income limit anomalies. | [fraud.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/fraud.py#L54-L123) |

---

## 5. Dynamic Fallback Heuristics (Resilience Engine)

> [!NOTE]
> To ensure high system availability, the backend includes fallback heuristic math structures if external APIs (like Groq) are down or pickle model artifacts (`eligibility.pkl`) are missing.

*   **Eligibility Math Fallback**: Computes a sigmoid-based score:
    $$Score = 2.8 \times (NDVI - 0.3) + 0.35 \times Area_{sat} + 0.15 \times Area_{cad} - 1.6 \times (Overclaim - 1) - \dots$$
    $$Probability = \frac{1}{1 + e^{-Score}}$$
*   **Explanation Fallback**: Generates pseudo-SHAP values based on hardcoded coefficients to simulate model explanation trends.
*   *File Link*: [ml.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/ml.py#L91-L128)

---

## 6. Sentinel-2 Satellite NDVI Visual Reference

The platform uses Normalized Difference Vegetation Index (NDVI) calculations to verify vegetation health and calculate actual cultivated area in hectares.

### A. The NDVI Formula
NDVI compares the reflectance of Red light (absorbed by chlorophyll) and Near-Infrared (NIR) light (reflected by healthy leaf structures):

$$NDVI = \frac{\text{Band 8 (NIR)} - \text{Band 4 (Red)}}{\text{Band 8 (NIR)} + \text{Band 4 (Red)}}$$

### B. NDVI Processing Flow
```mermaid
flowchart TD
    subgraph Sentinel-2 Data
        R[Band 4: RED Band]
        N[Band 8: NIR Band]
    end

    subgraph Server-Side Processing
        F[NDVI Pixel Math] --> P[Raw NDVI Grid]
        P -->|Filter: NDVI > 0.3| H[Hectare Counting]
        P -->|RGB Color Mapper| C[Heatmap Renderer]
    end

    subgraph Outputs
        H -->|Hectares value| DB[(MongoDB)]
        C -->|PNG file upload| S3[(MinIO / S3 Store)]
    end

    R --> F
    N --> F
    S3 -->|Render preview| UI[Farmer & Admin UI Map]
```

### C. NDVI Values & Color Mapping System
The system maps float values in the range $[-1.0, 1.0]$ to a visual RGB heatmap using the color bins defined in [satellite.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/satellite.py#L76-L91). Below is the visual representation of these classifications:

| NDVI Range | Visual Color | Color Name | RGB / HEX | Soil & Vegetation Classification | Hectare Count Status |
| :---: | :---: | :--- | :--- | :--- | :---: |
| $\le -1.0$ | <div style="width: 25px; height: 25px; background-color: #8B5A2B; border-radius: 4px; display: inline-block;"></div> | Brown | `rgb(139, 90, 43)`<br>`#8B5A2B` | Extremely dry / Barren rock / Deep water | ❌ Excluded |
| $(-1.0, 0.15]$ | <div style="width: 25px; height: 25px; background-color: #D6B464; border-radius: 4px; display: inline-block;"></div> | Sand / Khaki | `rgb(214, 180, 100)`<br>`#D6B464` | Dry sandy soil / Sparse weeds / Inactive ground | ❌ Excluded |
| $(0.15, 0.30]$ | <div style="width: 25px; height: 25px; background-color: #FFE682; border-radius: 4px; display: inline-block;"></div> | Yellow | `rgb(255, 230, 130)`<br>`#FFE682` | Very low vegetation / Early sprout stage | ❌ Excluded |
| $(0.30, 0.45]$ | <div style="width: 25px; height: 25px; background-color: #AAD264; border-radius: 4px; display: inline-block;"></div> | Light Green | `rgb(170, 210, 100)`<br>`#AAD264` | Moderate vegetation / Growing crops / Pasture | ✅ Included |
| $(0.45, 0.60]$ | <div style="width: 25px; height: 25px; background-color: #5AB45A; border-radius: 4px; display: inline-block;"></div> | Green | `rgb(90, 180, 90)`<br>`#5AB45A` | Healthy active vegetation / Peak crops | ✅ Included |
| $(0.60, 0.75]$ | <div style="width: 25px; height: 25px; background-color: #288C3C; border-radius: 4px; display: inline-block;"></div> | Medium Dark Green | `rgb(40, 140, 60)`<br>`#288C3C` | Very healthy crop canopy / Dense agriculture | ✅ Included |
| $> 0.75$ | <div style="width: 25px; height: 25px; background-color: #145F28; border-radius: 4px; display: inline-block;"></div> | Dark Green | `rgb(20, 95, 40)`<br>`#145F28` | Extremely dense crop canopy / Forest / Orchards | ✅ Included |

> [!TIP]
> **Hectare Counting Logic**: Any pixel within the farm's spatial boundary polygon with an **NDVI value > 0.3** is considered to contain active green vegetation. The system sums these pixels and uses the Sentinel-2 image resolution transform matrices to compute the total green hectares (`verified_land_ha`).

