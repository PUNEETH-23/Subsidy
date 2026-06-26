# Demo User Profiles & Testing Credentials

This document provides credentials and seeded database parameters to simplify validation and testing of the Agricultural Subsidy Management system.

---

## 1. Administrative Credentials (Admin Portal)

Use these credentials to log in to the administrative panel at `/login` and access `/admin` for manual verification, risk scorecard auditing, and mock NPCI DBT payout execution.

- **Phone Number:** `9999999999`
- **Password:** `admin123`
- **Role:** Administrator (Access to all verification queues and system parameters)

---

## 2. Pre-Seeded Farmer Profile

Use these credentials to log in as a farmer to view the dashboard, update bank details, scan soil/land health cards, and submit subsidy applications.

- **Phone Number:** `9900000011`
- **Password:** `secret123`
- **Farmer Name:** Ramesh Kumar
- **State:** Maharashtra
- **District:** Pune
- **Taluka:** Haveli
- **Village:** Wagholi
- **Land ID:** `LND-E5D7F12A` (Synthetically derived based on Aadhaar Hash)
- **Primary Land Area:** 1.25 Hectares (Soil Type: Black Cotton; Irrigation: Borewell)
- **Crops Cultivated:** Wheat, Pulses

---

## 3. Simulated Aadhaar and Cadastral Registry Seeds

During the **Step 2 (KYC)** registration wizard, you can input a 12-digit Indian Aadhaar number. The platform's mock e-KYC service supports any valid Aadhaar string. For consistent tests and realistic mock database linkages, use the following pre-allocated Aadhaar ranges:

| Aadhaar Number | Simulated Farmer Name | Taluka / District / State | Land Area (Ha) | Primary Crop |
| :--- | :--- | :--- | :--- | :--- |
| **`111122223333`** | Rajesh Patel | Haveli / Pune / Maharashtra | 1.80 | Wheat |
| **`222233334444`** | Amit Sharma | Haveli / Pune / Maharashtra | 2.50 | Rice |
| **`333344445555`** | Karthik Gowda | Haveli / Pune / Maharashtra | 0.95 | Pulses |

### KYC Flow Instructions:
1. Register a new user at `/register` with a custom phone number, username, password, and one of the Aadhaar numbers above.
2. Log in and proceed to the **KYC Upload** page.
3. Upload any demo card or photo (the backend OCR uses a simulated parser that accepts all inputs and matches names).
4. Review the OCR-extracted fields, submit to simulated e-KYC, and verify that the account transitions to `verified`.
5. Navigate to the Subsidy Wizard to select the matched land registry polygon and apply.
