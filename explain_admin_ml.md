# Kisan Seva Portal — Admin Routes & Machine Learning Architecture

This document summarizes the admin-side routes, their actions, and how and where Machine Learning is used in the codebase.

---

## 1. Admin-Side Routes Summary
All admin routes are defined in [admin.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/routers/admin.py) and gated behind the `require_admin` dependency.

| Route | Method | Action Description |
|---|---|---|
| `/api/admin/queue` | `GET` | Retrieves the list of applications, with optional filtering by status (e.g., `FLAGGED`, `manual_review`). Enriches each row with the farmer's name, state, district, and phone number from their profile. |
| `/api/admin/audit/{application_id}` | `GET` | Retrieves the audit trail entries (representing state changes and transactions) from the hash-chained audit ledger for a given application ID. |
| `/api/admin/applications/{application_id}` | `PATCH` | **Manual Override Tool**: Allows an authorized admin/officer to modify status (e.g., `APPROVED`, `REJECTED`, `FLAGGED`, `UNDER_REVIEW`, `DISBURSED`), set priorities, write review notes, and optionally wipe fraud flags. Approvals queue background tasks to execute DBT payouts. |
| `/api/admin/applications/{application_id}/reverify` | `POST` | Resets the application status to `SUBMITTED`, deletes previous calculations (NDVI, cadastral matches, fraud flags, ML scores), and re-dispatches the inline Sentinel/ML verification pipeline task. |
| `/api/admin/applications/{application_id}/clear-flags` | `POST` | Clears all fraud flags and promotes `FLAGGED` or `UNDER_REVIEW` applications directly to `APPROVED`, triggering DBT payout. |
| `/api/admin/analytics/summary` | `GET` | Computes aggregate dashboard summary statistics: application counts, approval rates, crop types, scheme metrics, state rankings, average eligibility probability, and fraud flag frequencies. |
| `/api/admin/farmers` | `GET` | Lists all registered farmers (excluding admin accounts) showing their profile details, location, and application count. |

---

## 2. Where & How Machine Learning is Used

Machine learning is used during the **asynchronous verification pipeline** to score farmer eligibility and explain decision factors.

### A. The Core Model (XGBoost Classifier)
- **Location**: Defined in [ml.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/ml.py).
- **Execution**: Triggered inside the verification worker task `verify_application` in [tasks.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/workers/tasks.py).
- **Inputs**: The model accepts 7 features compiled from the application and remote sensing:
  1. `declared_land_ha` — The land area size claimed by the farmer.
  2. `verified_land_ha` — The actual land size verified using Sentinel-2 imagery.
  3. `cadastral_land_ha` — The parcel size found in the land registry.
  4. `mean_ndvi` — The average Normalized Difference Vegetation Index (crop health indicator).
  5. `annual_income` — The farmer's verified annual income.
  6. `crop_is_high_vigor` — A boolean (1.0/0.0) checking if the crop falls under high-vigor vegetation (e.g., wheat, rice, sugarcane, maize, cotton).
  7. `overclaim_ratio` — The ratio of declared land area over satellite-verified land area.
- **Inference**: The model evaluates this input to output an **Eligibility Probability** `prob` (ranging from 0.0 to 1.0). If `prob >= 0.6` (and no fraud flags are raised), the application is auto-approved.

### B. SHAP (Shapley Additive exPlanations)
- **Location**: Executed inside `predict_and_explain` in [ml.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/ml.py).
- **Action**: Generates SHAP values for the model predictions to explain the top-3 feature contributions directionally (e.g., `"mean_ndvi 45% for eligibility | overclaim_ratio 35% against eligibility"`). These are stored in MongoDB under `shap_explanation` and displayed to the farmer on the Status page.

### C. Dynamic Heuristic Fallback
- **Location**: `predict_and_explain` and `_heuristic_explain` in [ml.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/ml.py).
- **Action**: If the compiled model file (`eligibility.pkl`) is missing or the SHAP library is not loaded, it falls back to a mathematical sigmoid formula and heuristic calculations based on weights. This ensures the backend remains functional and returns realistic, dynamic eligibility metrics without using static placeholder strings.
