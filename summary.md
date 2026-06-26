# Project Summary: AI Agricultural Subsidy Verification Platform

An end-to-end, high-performance web platform designed to automate and verify farmer subsidy applications in a secure, transparent, and tamper-evident manner. By combining Sentinel-2 satellite imagery, cadastral registry records, and an explainable Machine Learning pipeline (XGBoost + SHAP), the platform eliminates manual inspection delays and detects fraudulent claims. Approved subsidies are disbursed via an HMAC-signed Direct Benefit Transfer (DBT) mock registry, with all status changes tracked live via WebSockets and logged in an immutable, cryptographic audit trail.

---

## 📂 Project Directory Structure

Below is the directory map of the project, including clickable links to key modules and configurations:

*   **Root Documentation & Configuration**
    *   [README.md](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/README.md) - Project setup, quick start, and demo walkthrough.
    *   [explain.md](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/explain.md) - Core system design, architecture, and complete data flow.
    *   [CLAUDE.md](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/CLAUDE.md) - Quick guide and common commands for Claude Code developer reference.
    *   [FEATURE_CHECKLIST.md](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/FEATURE_CHECKLIST.md) - Feature implementation checklist and enhancement notes.
    *   [DATA_STORAGE_SCHEMA.md](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/DATA_STORAGE_SCHEMA.md) - MongoDB, mock registry, and object storage schema details.
    *   [LOCAL_RUN.md](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/LOCAL_RUN.md) - Guide for running the stack locally outside Docker.
    *   [WORKFLOW_VERIFICATION.md](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/WORKFLOW_VERIFICATION.md) - End-to-end testing scenarios and verification steps.
    *   [doc.md](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/doc.md) - Comprehensive project overview.
    *   [docker-compose.yml](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/docker-compose.yml) - Configuration for the 8-container local environment.

*   **[backend/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend)** - FastAPI + Celery core backend
    *   **[app/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app)**
        *   [main.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/main.py) - API entry point and router wiring.
        *   [config.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/config.py) - Pydantic settings environment binding.
        *   [db.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/db.py) - MongoDB database initialization and index creation.
        *   [models.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/models.py) - Pydantic request/response validation schemas.
        *   [security.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/security.py) - bcrypt password hashing and JWT authentication dependencies.
        *   **[routers/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/routers)**
            *   [auth.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/routers/auth.py) - User registration, login, and profile retrieval.
            *   [schemes.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/routers/schemes.py) - Scheme metadata and recommendation endpoints.
            *   [applications.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/routers/applications.py) - Subsidy application CRUD operations.
            *   [admin.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/routers/admin.py) - Admin queue, override controls, and audit trails.
            *   [demo.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/routers/demo.py) - Gateway proxy endpoint communicating with mock servers.
            *   [ws.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/routers/ws.py) - Live progress pushes via WebSocket.
            *   [health.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/routers/health.py) - API liveness and ML model-loaded state validation.
        *   **[services/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services)**
            *   [audit.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/audit.py) - Cryptographic, append-only SHA-256 state change logger.
            *   [satellite.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/satellite.py) - Main service orchestrating NDVI computation and bucket uploads.
            *   [copernicus.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/copernicus.py) - CDSE Copernicus Sentinel-2 client (real satellite pipeline).
            *   [gee_satellite.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/gee_satellite.py) - Google Earth Engine client alternative.
            *   [cadastral.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/cadastral.py) - Cadastral registry client for geo-boundary matching.
            *   [ml.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/ml.py) - Lazy-loaded XGBoost eligibility predictions and SHAP interpretations.
            *   [fraud.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/fraud.py) - Fraud rules engine checking overclaims, anomalies, and history mismatches.
            *   [dbt.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/dbt.py) - HMAC-SHA256 signed DBT payout execution client.
            *   [events.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/events.py) - Redis Pub/Sub async queue for application progress events.
            *   [storage.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/storage.py) - MinIO/S3 wrapper for NDVI preview images.
            *   [recommender.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/recommender.py) - Ranks schemes based on historical regional approval rates.
            *   [income.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/income.py) - Income verification logic and Aadhaar hashing helper.
            *   [government_data.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/government_data.py) - Mock profile generation for government land registries.
            *   [crop_data.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/crop_data.py) - Fetches mandi crop prices and market benchmarks for regional analysis.
        *   **[workers/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/workers)**
            *   [celery_app.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/workers/celery_app.py) - Celery worker settings.
            *   [tasks.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/workers/tasks.py) - Verification and DBT payout task implementations.
        *   **[utils/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/utils)**
            *   [ids.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/utils/ids.py) - Human-readable ID formats (e.g. `A-YYYY-ID`).
            *   [hashing.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/utils/hashing.py) - Canonical JSON serialization and SHA-256 utilities.
            *   [geo.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/utils/geo.py) - Polygon validation and bbox utilities.
    *   **[mocks/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/mocks)**
        *   [land_records_server.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/mocks/land_records_server.py) - MongoDB-backed mock cadastral server.
        *   [bank_server.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/mocks/bank_server.py) - HMAC-verifying bank simulation server.
        *   [seed_demo.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/mocks/seed_demo.py) - Generates 30 land parcels and 20 bank accounts.
    *   **[scripts/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/scripts)**
        *   [seed.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/scripts/seed.py) - Seeds default schemes and admin profile.
        *   [train_model.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/scripts/train_model.py) - Fits XGBoost and IsolationForest models.

*   **[frontend/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend)** - React Vite Client
    *   **[src/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src)**
        *   [main.tsx](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/main.tsx) - React mounting.
        *   [App.tsx](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/App.tsx) - Router containing Protected Route bindings.
        *   [index.css](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/index.css) - Styling, variables, animations, and typography.
        *   **[api/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/api)**
            *   [client.ts](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/api/client.ts) - Axios HTTP configurations and JWT token insertion interceptor.
        *   **[context/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/context)**
            *   [AuthContext.tsx](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/context/AuthContext.tsx) - Session/Login context.
        *   **[pages/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/pages)**
            *   [Landing.tsx](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/pages/Landing.tsx) - Public homepage.
            *   [Login.tsx](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/pages/Login.tsx) - Farmer/Admin login interface.
            *   [Register.tsx](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/pages/Register.tsx) - Farmer onboarding wizard.
            *   [Dashboard.tsx](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/pages/Dashboard.tsx) - Farmer homepage list of applications.
            *   [ApplyWizard.tsx](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/pages/ApplyWizard.tsx) - Multi-step application workflow with Leaflet maps.
            *   [ApplicationStatus.tsx](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/pages/ApplicationStatus.tsx) - Real-time websocket-powered process monitor.
            *   **[admin/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/pages/admin)**
                *   [Queue.tsx](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/pages/admin/Queue.tsx) - Admin review, override, and resolution queue.
                *   [Analytics.tsx](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/pages/admin/Analytics.tsx) - Core KPIs, approval metrics, and status distributions.
                *   [AuditTimeline.tsx](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/pages/admin/AuditTimeline.tsx) - Formatted verification history with hash verification options.
                *   [DemoData.tsx](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/frontend/src/pages/admin/DemoData.tsx) - Global bank transaction log and map of seeded parcels.

---

## ⚙️ Architecture & Technical Stack

The application runs in a multi-container environment configured via Docker Compose. The components interact as follows:

```
                  ┌────────────────────────────────────────┐
                  │            React UI Client             │
                  │   Vite + TS + Leaflet Maps (Port 5173) │
                  └──────────┬──────────────────┬──────────┘
                             │                  │
                    HTTP/JWT │                  │ WebSocket
                             ▼                  ▼
                  ┌────────────────────────────────────────┐
                  │            FastAPI Backend             │
                  │        REST & WebSocket (Port 8000)    │
                  └────┬──────────┬──────────┬──────────┬──┘
                       │          │          │          │
                       ▼          ▼          ▼          ▼
                  ┌─────────┐┌─────────┐┌─────────┐┌─────────┐
                  │ MongoDB ││  Redis  ││ Celery  ││MinIO/S3 │
                  │ Port    ││ Port    ││ Workers ││ Port    │
                  │ 27017   ││ 6379    ││ (Async) ││ 9011    │
                  └─────────┘└─────────┘└────┬────┘└─────────┘
                                             │
                       ┌─────────────────────┼─────────────────────┐
                       ▼                     ▼                     ▼
             ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
             │ Sentinel-2 CDSE  │  │  Land Record Mock│  │  Bank Ledger Mock│
             │ Satellite API    │  │  Port 9100 (Geo) │  │  Port 9000 (HMAC)│
             └──────────────────┘  └──────────────────┘  └──────────────────┘
```

1.  **FastAPI API Server (`api`)**: Handles all synchronous client interactions (registration, login, submission, admin dashboard) and anchors WebSocket state channels from Celery worker updates to active browsers.
2.  **Celery Worker (`worker`)**: Evaluates submitted application polygons asynchronously. Pulls NDVI satellite matrices, queries mock land registries, executes ML evaluations, and submits payments to the mock bank registry.
3.  **Redis Cache & Message Broker**: Services Celery task exchanges and fans out websocket events via Pub/Sub topics.
4.  **MongoDB Database**: Separated into two distinct database schemes:
    *   `subsidy`: Stores production states: `farmers`, `schemes`, `applications`, and `audit_logs`.
    *   `mocks`: Houses simulation schemas: `parcels` and `bank_accounts` / `bank_txns`.
5.  **MinIO S3 Object Storage**: Hosts calculated/fetched NDVI heatmaps (`.png` files) for display in verification reports.
6.  **Sentinel-2 Satellite Imagery**: Uses Copernicus Data Space Ecosystem (CDSE) client endpoints in production. Falls back to a deterministic, polygon-coordinates-seeded synthetic algorithm in mock mode.
7.  **Land Record Registry Mock (`land-mock`)**: Microservice hosting geospatial boundaries (`2dsphere` indexes) and historical cropping logs.
8.  **UPI Payout Bank Mock (`bank-mock`)**: Microservice parsing transfer payloads signed with a shared cryptographic HMAC. Simulates standard network latency and bank KYC failures.

---

## 🔄 Lifecycle of an Application

```
   SUBMITTED (API Gateway)
        │
        ▼ (Celery task queued)
   VERIFYING (Progress events sent over WebSocket)
        ├─► [1] Fetch NDVI Matrix (real Sentinel-2 or coordinates-hashed mock)
        ├─► [2] Query Cadastral Boundary (Mongo $geoIntersects on survey mock)
        ├─► [3] Fetch Regional Mandi Prices (data.gov.in JSON dataset)
        ├─► [4] Infer Eligibility Prob (lazy-loaded XGBoost model)
        ├─► [5] Run Explainability Pipeline (SHAP TreeExplainer feature coefficients)
        └─► [6] Evaluate Fraud Rules Engine (pure validation functions)
        │
        ▼ (Condition evaluation)
   APPROVED | REJECTED | FLAGGED (Rules flag check)
        │
        ├─► APPROVED ──► [7] Direct Benefit Transfer (Celery task retry queue) ──► DISBURSED
        ├─► REJECTED ──► Terminate
        └─► FLAGGED  ──► Queue for Admin Review / Manual Override
```

1.  **Submission**: A farmer selects a scheme and identifies their farm on a Leaflet map. The React frontend posts the polygon coordinate set and declarations to `/api/applications/`.
2.  **State Guard (SUBMITTED → VERIFYING)**: An entry is appended to the tamper-evident audit ledger, and a Celery worker grabs the verification request.
3.  **Satellite Evaluation**: The worker queries the Sentinel Hub APIs using Copernicus credentials, clips the raster frame to the farmer's boundary, masks cloud covers, calculates NDVI coefficients (`(NIR - RED) / (NIR + RED)`), and estimates agricultural density. A `.png` preview is saved to MinIO.
4.  **Cadastral Matching**: The application coordinates are validated against the mock government land database. A `$geoIntersects` query confirms ownership details, dispute statuses, and historical crop categories.
5.  **Market Price Verification**: Mandi price benchmarks are fetched using regional district mappings to determine estimated production yield values.
6.  **ML Inference**: Normalized features (`declared_ha`, `verified_ha`, `cadastral_ha`, `mean_ndvi`, `annual_income`, `crop_vigor`, `overclaim_ratio`) are evaluated by the XGBoost classifier. SHAP values calculate the top 3 prediction coefficients, returning a text summary.
7.  **Fraud Check**: The system screens the results using a rule engine and anomaly detector (IsolationForest).
8.  **Automated DBT Payout**: If no fraud flags are triggered and ML probability is $\ge 0.6$, the system marks the application `APPROVED` and queues a Celery payment task. It sends an HMAC-SHA256 authenticated API call containing the transaction body to the mock bank. Once disbursed, the bank transaction reference and final account balances are saved to the application.
9.  **Admin Reviews**: If any fraud flag is raised, the application status transitions to `FLAGGED`. An administrator can log in to override, approve, or reject the application via the queue.

---

## 🧠 Machine Learning & Fraud Verification Rules

### ML Model Features

| Name | Feature Name | Description |
| :--- | :--- | :--- |
| **Declared Land** | `declared_land_ha` | Land size self-declared by the farmer in hectares. |
| **Verified Land** | `verified_land_ha` | Hectares computed by satellite crop presence (NDVI $\ge 0.3$). |
| **Cadastral Land** | `cadastral_land_ha` | Authoritative acreage registered under the matched parcel. |
| **Mean NDVI** | `mean_ndvi` | Average density index calculated over the polygon boundary. |
| **Annual Income** | `annual_income` | Means-test self-declaration provided by the applicant. |
| **Crop Vigor** | `crop_is_high_vigor` | Flag indicating if crop yields high index signatures (e.g. wheat, sugarcane). |
| **Overclaim Ratio** | `overclaim_ratio` | Calculated as `declared_land_ha / verified_land_ha` (Primary Fraud Indicator). |

### Fraud Rules Engine

The platform flags applications for administrator review if any of the following conditions evaluate to true in [fraud.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/fraud.py):

*   **`HIGH_OVERCLAIM`**: The satellite-measured hectares are less than 70% of the declared size (`verified < 0.7 * declared`).
*   **`NON_CROPPED_LAND`**: The mean NDVI value is $< 0.15$ for crops expecting high vegetation density.
*   **`CADASTRAL_MISMATCH`**: The farmer claims more than 110% of the cadastral registry size (`declared > 1.10 * cadastral`).
*   **`CADASTRAL_UNVERIFIED`**: The drawn polygon coordinates fail to match any pre-registered parcel in the land registry.
*   **`DUPLICATE_PARCEL`**: The same polygon boundary has been submitted on another active application.
*   **`ANOMALY`**: The IsolationForest anomaly detection model flags the feature vector as an outlier (returns `-1`).
*   **`CROP_HISTORY_MISMATCH`**: The claimed crop type is missing from the historical crop lists on the cadastral registry.
*   **`CADASTRAL_DISPUTE_OPEN`**: The matched parcel has an unresolved dispute flag in the land registry.
*   **`LAND_NOT_AGRICULTURAL`**: The land classification on the matched parcel is not agricultural/horticultural.
*   **`NO_MANDI_ACTIVITY`**: The declared crop has zero mandi price records in the farmer's state.
*   **`UNREALISTIC_PRODUCTION_VALUE`**: The estimated crop production value exceeds ₹5,00,000 per hectare.

---

## 🔒 Security & Data Integrity Controls

*   **Session Management**: Role-based access controls enforced at the router layer via [security.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/security.py) (JWT token expiration: 2 hours). Passwords are encrypted using `bcrypt`.
*   **Cryptographic Audit Trail**: The [audit.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/audit.py) logging wrapper captures state transitions. Every log stores the SHA-256 payload hash of the application data, making modifications tamper-evident.
*   **HMAC Payout Verification**: The DBT microservice validates transaction integrity by signing the JSON payout payload with an HMAC-SHA256 key, matching signatures on the mock bank server before crediting accounts.
*   **Idempotency Protection**: The mock bank enforces transaction idempotency using a database constraint on the `application_id`. Duplicate transaction requests are rejected.
*   **PII Hashing**: Aadhaar numbers are hashed using SHA-256 before storage or querying to prevent identity theft.

---

## 🚥 Local Port Reference & Services

When the Docker Compose environment is running, the services can be accessed at the following endpoints:

| Service Name | Local Port | URL / Endpoint | Purpose |
| :--- | :---: | :--- | :--- |
| **React UI client** | `5173` | [http://localhost:5173](http://localhost:5173) | Frontend console for farmers and admins. |
| **FastAPI Backend** | `8000` | [http://localhost:8000/docs](http://localhost:8000/docs) | REST API Swagger UI. |
| **API Health Check** | `8000` | [http://localhost:8000/api/health](http://localhost:8000/api/health) | System health and ML validation check. |
| **Mock UPI Bank Server**| `9000` | [http://localhost:9000/health](http://localhost:9000/health) | Simulated bank payment APIs. |
| **Mock Land Records** | `9100` | [http://localhost:9100/health](http://localhost:9100/health) | Simulated government cadastral API. |
| **MinIO Web Console** | `9011` | [http://localhost:9011](http://localhost:9011) | Object storage administration interface. |
| **MongoDB Database** | `27017` | `localhost:27017` | Direct data store access. |
| **Redis Cache** | `6379` | `localhost:6379` | Message broker and pub/sub engine. |

---

## 🛣️ API Routes & Request/Response Reference

The FastAPI backend exposes the following REST and WebSocket endpoints. Private endpoints require authentication via a JWT token passed in the `Authorization` header as `Bearer <JWT_TOKEN>`.

### 1. Authentication Router (`/api/auth`)

*   **`POST /api/auth/aadhaar/start`**
    *   **Description**: Initiate Aadhaar e-KYC validation. Triggers verification and returns a mock session token.
    *   **Request Body**:
        ```json
        {
          "aadhaar_number": "111122223333",
          "full_name": "Rajendra Vithal Patil"
        }
        ```

*   **`POST /api/auth/aadhaar/verify`**
    *   **Description**: Verify the generated OTP (default demo OTP: `123456`) and fetch the corresponding seed government profile.
    *   **Request Body**:
        ```json
        {
          "session_id": "OTP-6d1a9b83c5e24a87b9231f24d9876543",
          "otp": "123456"
        }
        ```

*   **`POST /api/auth/register`**
    *   **Description**: Onboard a new farmer using the token retrieved from e-KYC.
    *   **Request Body**:
        ```json
        {
          "full_name": "Rajendra Vithal Patil",
          "phone": "9876543210",
          "password": "secretpassword123",
          "state": "Maharashtra",
          "district": "Pune",
          "aadhaar_number": "111122223333",
          "aadhaar_otp_token": "AV-9a2b3c4d5e6f7g8h9i0j",
          "land_id": "LND-MH-PUN-001",
          "consent_to_tax_fetch": true,
          "annual_income": 372000.0
        }
        ```

*   **`POST /api/auth/login`**
    *   **Description**: Authenticate client and return a JWT access token.
    *   **Request Body** (Form-Data / `application/x-www-form-urlencoded`):
        - `username`: `9876543210` (phone number)
        - `password`: `secretpassword123`

*   **`GET /api/auth/me`**
    *   **Description**: Retrieve the current authenticated farmer's profile, including linked land and crop history.
    *   **Access**: Private (Farmer/Admin)

---

### 2. Subsidy Schemes Router (`/api/schemes`)

*   **`GET /api/schemes/`**
    *   **Description**: Query available subsidy schemes based on state, type, category, or crop.
    *   **Query Parameters**:
        - `state` (optional): Filter by eligible state (e.g. `Maharashtra`).
        - `scheme_type` (optional): `central` or `state`.
        - `category` (optional): e.g. `income_support`, `insurance`, `irrigation`.
        - `crop` (optional): e.g. `wheat`, `rice`.

*   **`GET /api/schemes/categories`**
    *   **Description**: List all unique categories, scheme types, and ministries registered in the database.

*   **`GET /api/schemes/recommend`**
    *   **Description**: Suggest matching schemes based on the farmer's land holdings and state.
    *   **Access**: Private (Farmer/Admin)
    *   **Query Parameters**:
        - `declared_land_ha` (required): Hectares of land (e.g., `2.48`).
        - `crop_type` (optional): e.g. `wheat`.

*   **`GET /api/schemes/{scheme_id}`**
    *   **Description**: Get metadata details of a specific scheme.

---

### 3. Applications Router (`/api/applications`)

*   **`POST /api/applications/`**
    *   **Description**: Submit a new subsidy application. Automatically triggers the background verification tasks.
    *   **Access**: Private (Farmer/Admin)
    *   **Request Body**:
        ```json
        {
          "scheme_id": "S-PM-KISAN",
          "declared_land_ha": 2.48,
          "crop_type": "wheat",
          "crop_season": "rabi-2026",
          "irrigation_method": "borewell",
          "fertilizer_usage": "Urea 50kg, DAP 25kg",
          "estimated_production": 8.9,
          "annual_income": 372000.0,
          "parcel_polygon": {
            "type": "Polygon",
            "coordinates": [
              [
                [73.8567, 18.5204],
                [73.8588, 18.5204],
                [73.8588, 18.5221],
                [73.8567, 18.5221],
                [73.8567, 18.5204]
              ]
            ]
          }
        }
        ```

*   **`GET /api/applications/`**
    *   **Description**: Retrieve a list of all applications submitted by the authenticated farmer.
    *   **Access**: Private (Farmer)

*   **`GET /api/applications/{application_id}`**
    *   **Description**: Get complete status, calculated NDVI, ML probability outputs, SHAP explanations, triggered flags, and audit timelines for a single application.
    *   **Access**: Private (Farmer/Admin)

---

### 4. Admin Queue & Review Router (`/api/admin`)

*   **`GET /api/admin/queue`**
    *   **Description**: Get paginated list of pending, flagged, or decided applications for review.
    *   **Access**: Admin Only
    *   **Query Parameters**:
        - `status` (optional): Filter queue by status (e.g. `FLAGGED`, `APPROVED`).
        - `limit` (optional): Max records to return (default `50`).

*   **`GET /api/admin/audit/{application_id}`**
    *   **Description**: Retrieve the tamper-evident state transition timeline for an application.
    *   **Access**: Admin Only

*   **`PATCH /api/admin/applications/{application_id}`**
    *   **Description**: Manually override verification status (e.g., promote a flagged application).
    *   **Access**: Admin Only
    *   **Request Body**:
        ```json
        {
          "decision": "APPROVED",
          "note": "Manual boundary verification matches local survey documents.",
          "priority": "high",
          "clear_flags": true
        }
        ```

*   **`POST /api/admin/applications/{application_id}/reverify`**
    *   **Description**: Clear previous outputs, reset status to `SUBMITTED`, and re-trigger background verification.
    *   **Access**: Admin Only

*   **`POST /api/admin/applications/{application_id}/clear-flags`**
    *   **Description**: Clear raised fraud flags and promote status to `APPROVED`.
    *   **Access**: Admin Only

*   **`GET /api/admin/analytics/summary`**
    *   **Description**: Retrieve KPIs (total applications, approval rates, crop distribution, flag frequencies).
    *   **Access**: Admin Only

*   **`GET /api/admin/farmers`**
    *   **Description**: Retrieve all registered farmers with denormalized counts of their active applications.
    *   **Access**: Admin Only

---

### 5. Demo Gateway Router (`/api/demo`)

*   **`GET /api/demo/parcels`**
    *   **Description**: Get all registered cadastral parcels in the mock database (used to suggest boundaries).
    *   **Access**: Private (Farmer/Admin)

*   **`GET /api/demo/admin/ledger`**
    *   **Description**: Fetch the complete, global bank transaction ledger from the mock bank service.
    *   **Access**: Admin Only

*   **`GET /api/demo/admin/accounts/{farmer_id}`**
    *   **Description**: Fetch masked bank details (bank name, masked account number, balance) for a farmer.
    *   **Access**: Admin Only

*   **`GET /api/demo/admin/transactions/{farmer_id}`**
    *   **Description**: Fetch bank transactions matching a specific farmer.
    *   **Access**: Admin Only

---

### 6. WebSocket Connection (`/api/ws`)

*   **`WS /api/ws/applications/{application_id}`**
    *   **Description**: Persistent state stream pushing verification progress events in real-time.
    *   **Pushed Messages**:
        ```json
        {
          "type": "progress",
          "application_id": "APP-YYYY-XXXXXX",
          "step": "ndvi_fetch_done",
          "hectares": 2.42,
          "mean_ndvi": 0.65,
          "preview_url": "http://localhost:9010/previews/preview.png"
        }
        ```

---

### 7. Diagnostics (`/api/health`)

*   **`GET /api/health`**
    *   **Description**: Retrieve database and machine learning pipeline diagnostic state.
    *   **Response Payload**:
        ```json
        {
          "status": "ok",
          "mongo": true,
          "model_loaded": true,
          "mock_mode": true
        }
        ```

---

## 🛠️ Common Operations Quick Reference

### Command Checklist

```bash
# Copy template environment file and spin up all Docker containers
cp backend/.env.example backend/.env
docker compose up -d --build

# Initial setup: train XGBoost models and seed database schemes
docker compose exec api python scripts/train_model.py
docker compose exec api python scripts/seed.py

# Re-seed the land parcels and bank account registries
docker compose exec land-mock python -m mocks.seed_demo

# Run the test suite via pytest
docker compose exec api pytest -v

# Re-train models after parameter adjustments
docker compose exec api python scripts/train_model.py
docker compose restart worker

# View logs for a specific service
docker compose logs -f api          # backend API logs
docker compose logs -f worker       # Celery worker logs
docker compose logs -f land-mock    # land server mock logs
docker compose logs -f bank-mock    # bank server mock logs
```
