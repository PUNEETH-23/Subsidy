# AI Agricultural Subsidy Verification — Backend Engine 🌾

The backend is built with **FastAPI**, **Celery**, **MongoDB**, **Redis**, and **MinIO**. It automates agricultural subsidy verification by combining Sentinel-2 satellite imagery (via Copernicus CDSE), state cadastral record matching, an explainable machine learning risk scorecard (XGBoost + SHAP), and automated HMAC-signed Direct Benefit Transfer (DBT) payouts.

---

## 🏗️ Architecture & System Data Flow

The following Mermaid diagram visualizes the backend components, databases, and third-party integrations:

```mermaid
graph TD
    %% Client Layer
    ReactUI[React Web Frontend]

    %% Backend Services
    FastAPI[FastAPI Gateway: app.main]
    Celery[Celery Orchestrator: workers.tasks]
    Redis[Redis: Broker + Pub/Sub]
    Mongo[MongoDB: main & mocks DB]
    Minio[MinIO: S3 Object Store]
    
    %% Mock External Services
    LandMock[Mock Cadastral Registry]
    BankMock[Mock NPCI Bank Server]

    %% Inputs & Integrations
    CDSE[Sentinel Hub L2A API on CDSE]
    Groq[Groq Llama-3.3-70b Engine]

    %% Flow Connections
    ReactUI -->|HTTPS Request| FastAPI
    ReactUI <-->|WebSockets Status| FastAPI
    FastAPI -->|Write Application & Audit| Mongo
    FastAPI -->|Push Task| Redis
    Redis -->|Poll Tasks| Celery
    
    %% Celery Workflow Steps
    Celery -->|1. Fetch GeoTIFF| CDSE
    Celery -->|2. Save Image Preview| Minio
    Celery -->|3. Query Parcel Owners| LandMock
    Celery -->|4. Compute Scorecard| XGBoost[XGBoost Classifier]
    Celery -->|5. Run Fraud Rules| IsolationForest[Isolation Forest Anomaly]
    Celery -->|6. Cryptographic Sign & Payout| BankMock
    Celery -->|7. Emit WS State Update| Redis
    Redis -->|Push WS Frame| FastAPI
    FastAPI -->|Fetch RAG Context| Groq
```

---

## ⚡ Core Workflows

The system follows a strict deterministic workflow for KYC, land registration, application verification, and disbursal.

### 1. Phased KYC Registration Flow
```
[Sign Up] Step 1 ➔ Input Phone, Password, Aadhaar
                 ➔ Save to farmers collection (kyc_status = "pending")
[KYC Card] Step 2 ➔ Farmer Card Image Upload ➔ OCR Service Extracted Fields
                 ➔ Confirm Fields & Input Last 4 Digits of Aadhaar
                 ➔ Verify Match (Name check mismatch defaults to "manual_review")
                 ➔ Seed Farmer Gov Profile (personal, financial, land records)
```

### 2. Soil/Land Card OCR Scanner
- **Endpoint:** `POST /api/auth/land-card/ocr`
- **Methodology:** Accepts card photograph ➔ Extracts text with EasyOCR ➔ Structured JSON cleanup via Groq LLM API ➔ Automatically pre-fills ID, Owner Name, Survey Number, Hectares, and NPK nutrient/pH values.

### 3. Application Pre-fill & Map Focus
- **Flow:** Farmer selects a registered land card ID ➔ Autofills crop type, declared land size, and annual income ➔ Map centers around the GeoJSON boundary polygon retrieved from the land card.

### 4. RAG-Based Eligibility Verification
- **Endpoint:** `POST /api/applications/verify-rag`
- **Logic:** Performs a semantic similarity search over indexed scheme guidelines (circulars) using embedded vectors ➔ Passes retrieved context to the LLM ➔ Renders compliance badges, confidence scores, and soil nutrient/pH warning alerts.

### 5. Farm-Visit Verification (At Application Time)
- **Logic:** Captures a live camera photo ➔ Records high-accuracy browser coordinates.
- **Centroid Geofence:** Calculates Haversine distance and containment checks inside [geofence.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/geofence.py).
- **EXIF Cross-Check:** Extracts EXIF metadata from the photo and compares it to the browser-reported location.
- **HSV Crop Presence:** Evaluates crop vegetation density inside [crop_vision.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/crop_vision.py) using HSV color thresholding.

### 6. Multi-Factor Risk Scorecard
Updates the application risk score dynamically out of a maximum score of `270`:

| Check | Penalty | Trigger |
| :--- | :--- | :--- |
| **OCR Name Mismatch** | `+20` | OCR name $\neq$ user's registered name |
| **Ownership Mismatch** | `+40` | Cadastral owner $\neq$ farmer's full name |
| **Duplicate Farm ID** | `+50` | Land parcel is already bound to an active application |
| **Low Cultivation (NDVI)**| `+30` | Mean NDVI of the parcel is $< 0.15$ |
| **Previous Rejection** | `+40` | Farmer has past rejected applications on file |
| **GPS Location Mismatch** | `+30` | Farm-visit coordinate is outside geofence boundary |
| **Crop Mismatch** | `+25` | Declared crop does not match satellite or photo analysis |
| **EXIF Tamper Signal** | `+35` | EXIF GPS mismatch or stripped tags with location anomaly |

- **Bands:** `0-30` (Low Risk - Auto-Approve), `31-65` (Review Required - Flagged), `66-270` (High Risk - Flagged).

### 7. Custom Bank Details & Synced DBT Payouts
- **Endpoint:** `POST /api/auth/bank-details`
- **Validation:** Enforces standard bank name, 10-18 digit account number validation, and 11-digit alphanumeric IFSC format.
- **Database Sync:** Updates the user's `bank_details` document in MongoDB and synchronizes it with the mock banking server collection (`mocks.bank_accounts`) using a SHA-256 account number hash. This guarantees subsequent Direct Benefit Transfer (DBT) payouts disburse directly to the user's custom bank settings rather than random fallbacks.

---

## 📂 Backend Directory Structure

Below is the directory map of the backend services:

*   [app/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/) - Core FastAPI backend application.
    *   [main.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/main.py) - API Entrypoint & Router configurations.
    *   [config.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/config.py) - Environment bindings using Pydantic Settings.
    *   [db.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/db.py) - MongoDB connections & Index creations.
    *   [models.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/models.py) - Pydantic Request/Response validation schemas.
    *   [routers/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/routers/) - HTTP endpoint routers:
        *   [auth.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/routers/auth.py) - Sign Up, Login, KYC verification, and Bank Details settings.
        *   [applications.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/routers/applications.py) - Subsidy application handling & RAG verification.
        *   [admin.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/routers/admin.py) - Review Queue, Override, and Audit Log logs.
    *   [services/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/) - Core business modules:
        *   [risk_scorecard.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/risk_scorecard.py) - Dynamic risk evaluation scorecard.
        *   [copernicus.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/copernicus.py) - CDSE Sentinel Hub Client using python SDK.
        *   [geofence.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/geofence.py) - Centroid & Point-in-Polygon Haversine coordinates check.
        *   [crop_vision.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/crop_vision.py) - HSV green vegetation analysis.
        *   [dbt.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/services/dbt.py) - Signed HMAC payouts with transaction reply protection.
    *   [workers/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/workers/) - Celery Task Workers:
        *   [tasks.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/app/workers/tasks.py) - Asynchronous verification worker.
*   [mocks/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/mocks/) - Simulated external government APIs:
    *   [land_records_server.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/mocks/land_records_server.py) - Mock state cadastral server (Port 9100).
    *   [bank_server.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/mocks/bank_server.py) - Mock NPCI/UPI payout server (Port 9000).
    *   [seed_demo.py](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/mocks/seed_demo.py) - Pre-seeded demo parcels & bank details.
*   [tests/](file:///c:/Users/Puneeth%20Kumar/OneDrive/Desktop/Make/Agriculturesubsidymanagment/backend/tests/) - Backend test suite.

---

## ⚙️ Environment Variables Reference

Create/edit `backend/.env`. Key parameters:

```ini
# Database & Broker
MONGO_URI=mongodb://localhost:27017/subsidy
CELERY_BROKER=redis://localhost:6379/0
CELERY_BACKEND=redis://localhost:6379/1

# Sentinel Hub & Copernicus
MOCK_MODE=true                # Set to false to use active satellite images
CDSE_CLIENT_ID=               # Your CDSE/SentinelHub Client ID
CDSE_CLIENT_SECRET=           # Your CDSE/SentinelHub Client Secret

# Groq (Grok Advisory AI & RAG)
GROQ_API_KEY=gsk_...          # Required for OCR scanning and RAG chat

# API Microservices
BANK_API_URL=http://localhost:9000/payouts
BANK_HMAC_KEY=dev-bank-hmac-key

LAND_RECORDS_API=http://localhost:9100/parcels
LAND_RECORDS_TOKEN=dev-land-token
```

---

## 🛠️ Local Development & Operations

### 1. Run Backend Locally (Outside Docker)
Ensure you have Python 3.10+ installed.

```bash
cd backend
python -m venv venv
venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Start external services via Docker
docker compose up -d mongo redis minio bank-mock land-mock

# Train the model and seed databases
python scripts/train_model.py
python scripts/seed.py

# Start FastAPI API
uvicorn app.main:app --reload --port 8000

# Start Celery Worker
celery -A app.workers.celery_app.celery worker --loglevel=info
```

### 2. Run Tests
Ensure you have the virtual environment activated:

```bash
pytest -v
```

### 3. Check Database Logs
```bash
docker compose exec mongo mongosh
> use subsidy
> db.farmers.find({ "bank_details": { "$exists": true } })
```
