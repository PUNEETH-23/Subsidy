# Farmer Subsidy Application Procedure 🌾

This document details the step-by-step procedure to apply for agricultural subsidies through the platform. Follow each stage to ensure your application passes automated satellite geofencing, RAG compliance, and machine learning fraud validation for automated disbursement.

---

## 📋 Table of Stages
1. [Stage 1: Registration](#stage-1-registration)
2. [Stage 2: Two-Step KYC Verification](#stage-2-two-step-kyc-verification)
3. [Stage 3: Register Bank Details (NEW)](#stage-3-register-bank-details)
4. [Stage 4: Register Soil / Land Health Card](#stage-4-register-soil--land-health-card)
5. [Stage 5: Submit Subsidy Application Wizard](#stage-5-submit-subsidy-application-wizard)
6. [Stage 6: Farm-Visit Verification](#stage-6-farm-visit-verification)
7. [Stage 7: Live Status Tracking & DBT Payout](#stage-7-live-status-tracking--dbt-payout)

---

## 🔐 Stage 1: Registration

Create your farmer account:
1. Open the portal at `http://localhost:5173`.
2. Click **Register** on the landing page or navigation bar.
3. Fill in the following registration details:
   - **Full Name**: Your official name (as printed on your Aadhaar/Farmer Card).
   - **Phone Number**: Your 10-digit Aadhaar-linked mobile number.
   - **Password**: Minimum 6 characters.
   - **Aadhaar Number**: Your 12-digit UIDAI Aadhaar number.
   - **State & District**: Select your state (e.g. *Maharashtra*) and district.
4. Click **Create Account**. You will be redirected to the Login page.

---

## 🆔 Stage 2: Two-Step KYC Verification

Before you can apply for a subsidy, you must verify your identity to change your status from `pending` to `verified`:
1. Log into your account using your **Phone Number** and **Password**.
2. If your KYC is incomplete, you will be redirected to the `/kyc` verification panel.
3. **Step 1: OCR Upload**
   - Click **Choose Card Photo** and select an image of your **Farmer ID Card**.
   - Click **Scan & Upload**. The AI will extract the card information (Name, Farmer ID, Address, District, DoB) and compute OCR field confidences.
   - Verify the fields. Correct any fields highlighted in red (confidence $< 70\%$).
4. **Step 2: e-KYC Verification**
   - Input the **last 4 digits of your Aadhaar** number to verify identity matches.
   - Click **Submit for Verification**.
   - If the name matches perfectly, your account moves to `verified`.
   - *Note:* If a name mismatch is detected, your KYC status becomes `manual_review`, and your account requires manual admin approval.

---

## 🏦 Stage 3: Register Bank Details

Ensure that Direct Benefit Transfer (DBT) funds are disbursed directly to your preferred bank account:
1. On your Dashboard, click the **🏦 Bank Details** button.
2. Fill in the required fields:
   - **Bank Name**: e.g., *State Bank of India*, *HDFC Bank*.
   - **Account Holder Name**: Must match your registered name to prevent DBT payment failure.
   - **Account Number**: Your 10 to 18-digit bank account number.
   - **IFSC Code**: Your bank branch's 11-digit alphanumeric IFSC code (e.g., *SBIN0001234*).
3. Click **Save Bank Details**.
4. The system will save the details to your profile and automatically sync/upsert your bank credentials to the mock NPCI Bank Database. Subsequent approved payouts will route directly here.

---

## 🌱 Stage 4: Register Soil / Land Health Card

Your plots must be registered in the soil registry to enable satellite tracking:
1. From the Dashboard, click **Add Soil/Land Card**.
2. **AI OCR Scan (Recommended)**:
   - Click **Choose Card Photo** and select a photo of your state-issued Soil Health Card.
   - Click **Scan & Autofill**. The AI extracts Soil IDs, cadastral area, survey/gut numbers, and soil chemistry indices.
3. Check and confirm the autofilled ratings:
   - **Soil ID & Survey Number**: Land identifier details.
   - **Land Area (Hectares)**: Total size of the plot.
   - **Nutrient Ratings**: Nitrogen (N), Phosphorus (P), and Potassium (K) levels (High/Medium/Low).
   - **Soil pH Value**: Numeric pH between 0 and 14 (e.g., *6.5*).
4. **Real-time GPS Location Anchoring**:
   - When you click register, the portal queries the browser's high-accuracy GPS Geolocation API.
   - It captures your current coordinates to anchor the plot centroid, centering your registered plot's boundary polygon directly around your physical position.
   - If location services are disabled, it defaults to pre-configured regional coordinates.
5. Click **Register Soil/Land Card**. The card will appear under your Unified Farmer Profile.

---

## 📝 Stage 5: Submit Subsidy Application Wizard

The application process is handled through a three-step dynamic wizard designed to simplify data entry, verify eligibility, and validate soil quality checks before submission.

### Step 1: Farm Declaration & Plot Mapping
1. Click the **+ New Application** button on the Farmer Dashboard.
2. The wizard checks for registered **Soil/Land Health Cards** in your profile:
   - **Gating Check**: If no land cards are registered, you will be blocked and directed to add one first.
3. Select your desired **Land Card / Plot ID** (e.g. `LND-9011`) from the dropdown selector.
4. **Instant Map Centering**: The Leaflet map instantly focus-flies to center on your parcel’s coordinates, highlighting the exact boundary polygon overlay on the satellite view.
5. The system automatically pre-fills:
   - **Declared Land Size (Hectares)**: Retrieved directly from the land card's verified cadastral registry bounds.
   - **Annual Income**: Retrieved from your authenticated government tax profile.
   - **Default Crop Type**: Set based on the land card's OCR-extracted data or crop history.
6. Configure the cultivation parameters:
   - **Crop Season**: Choose the current season (e.g., *Rabi-2026*, *Kharif-2026*, *Zaid-2026*, *Annual-2026*).
   - **Irrigation Method**: Select irrigation source (e.g., *Rainfed*, *Borewell*, *Canal*, *Drip*, *Sprinkler*).
   - **Estimated Production (Optional)**: Declare expected harvest in tonnes.
   - **Fertilizer Usage (Optional)**: Input current NPK compound usage profiles (in kg/ha).
7. Click **Proceed to Schemes**.

### Step 2: Eligible Scheme Recommendation
1. The wizard calls the `/schemes/recommend` API, passing your declared land size and crop type.
2. The backend filters the central and state database rules to display matching options, ranked dynamically by regional approval rates.
3. Review the available scheme cards:
   - Each card displays the **Ministry name**, **Subsidy type** (Income support, crop insurance, equipment, etc.), **Benefit amount** (e.g. ₹6,000 flat, or a per-hectare rate), and **Land limit requirements**.
4. Select the scheme you wish to apply for and click **Proceed to Review**.

### Step 3: Vector RAG Verification & Review
1. The wizard initiates a background call to the `/applications/verify-rag` endpoint.
2. **Semantic Compliance Audit**:
   - The backend retrieves the legal PDF circulars and guidelines for the selected scheme from the ChromaDB vector index.
   - A Llama-3.3-70B model parses your application profile (income, land area, crop, soil ratings) against these guidelines.
3. The review screen renders the **RAG Verification Box**:
   - **Status Badge**: Displays a green *Eligible* or red *Ineligible* status based on the regulatory documents.
   - **Confidence Score**: A percentage indicator of the semantic match.
   - **Match Explanation**: Detailed text explaining *why* you qualify (e.g. *"The farmer's land size of 1.5 ha satisfies the PM-KISAN limit of < 2.0 ha, and the annual income is within bounds..."*).
   - **Soil Nutrient & pH Alerts**: Generates warning banners if chemical ratings are mismatched (e.g. *"Warning: Highly acidic soil (pH: 5.2) detected. Optimal pH for wheat is 6.0-7.0. Applying for green cultivation benefits may trigger verification reviews."*).
4. Review the details, and click **Confirm & Submit** to register the draft application in the system.

---

## 🛰️ Stage 6: Farm-Visit Verification

To finalize eligibility and protect against location spoofing, you must capture a live photo from the field:
1. Navigate to your application status page (`/applications/{id}`).
2. Under the **Farm-Visit Verification** prompt:
   - Allow browser permission to access location services (requires GPS active on mobile/desktop).
   - Click the camera button to capture a **live photo** showing active cultivation on your farm.
3. Click **Submit Farm-Visit Proof**.
4. The backend automatically runs:
   - **Geofencing Containment**: Haversine/Shapely distance calculations to verify you are standing inside the registered parcel.
   - **EXIF Metadata Check**: Cross-references embedded image GPS metadata against browser coordinates to identify location spoofing.
   - **HSV Crop Density Check**: Scans pixels to ensure green crop density corresponds to the declared crop type.

---

## 💸 Stage 7: Live Status Tracking & DBT Payout

1. Once farm-visit proof is submitted, watch the live status updates powered by WebSockets:
   - `Fetch Sentinel-2 satellite imagery`
   - `NDVI calculated`
   - `State cadastral registry crosscheck`
   - `Machine Learning XGBoost evaluation & SHAP explanation`
2. **Review decision**:
   - If the application is **Approved** (Risk Score $\le 30$): The backend generates a signed HMAC payload and executes an instant Direct Benefit Transfer.
   - If **Disbursed**: A DBT receipt is rendered showing the transaction reference, NPCI reference, and updated bank ledger balance.
   - If **Flagged** / Under Manual Review (Risk Score $> 30$): The admin must verify the flagged anomalies on the admin queue and click override to manually trigger or reject the disburals.
