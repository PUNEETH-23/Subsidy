# Demo User Details — Satellite Verification & DBT Subsidy Demo

Use these credentials to log in, test the platform, apply for a subsidy scheme, check the automated satellite (NDVI) verification, and monitor the mock bank transaction processing.

---

## 👤 Farmer Identity Credentials

- **Mobile Phone / Username:** `9876543210`
- **Password:** `Password@123`
- **Aadhaar Number:** `998765432109` (Verification Mask: `XXXX-XXXX-2109`)
- **Annual Income:** `₹1,20,000` (Eligible as a small farmer)
- **Farmer Category:** `Small`

---

## 🏦 Mock Bank Account Details

Linked for Direct Benefit Transfers (DBT):
- **Bank Name:** `State Bank of India`
- **IFSC Code:** `SBIN0001234`
- **Account Number:** `31298765432`
- **Account Holder:** `Rajesh Kumar Aranya`
- **Initial Balance:** `₹10,000.00`
- **NPCI Mapper Status:** `Seeded & Active` (Mapped to Aadhaar)

---

## 🗺️ Land Card & Soil Health Details

This land is registered in the state registry and will match the fuzzy lookup engine:
- **Land ID:** `LND-FOREST-01`
- **Survey Number:** `777/F`
- **State:** `uttarakhand`
- **District:** `nainital`
- **Taluka:** `ramnagar`
- **Village:** `sundarkhal`
- **Total Area:** `2.50 Hectares`
- **Owner Name:** `Rajesh Kumar Aranya`
- **Soil Composition:** `Loamy`
- **Soil Nutrients:** Nitrogen: `Good` | Phosphorus: `Good` | Potassium: `Medium`
- **pH Level:** `6.8`

### 🛰️ Satellite Imagery Verification (Dense Forest GPS Location)
The coordinates represent the buffer zone of the **Jim Corbett National Park** in Nainital, Uttarakhand.
Because this is a dense forest, it has very high vegetation vigor, returning an **NDVI > 0.40** to pass the satellite verification checks.

**GeoJSON Polygon Coordinates (Copy and paste in forms if needed):**
```json
{
  "type": "Polygon",
  "coordinates": [
    [
      [78.9490, 29.5290],
      [78.9505, 29.5290],
      [78.9505, 29.5305],
      [78.9490, 29.5305],
      [78.9490, 29.5290]
    ]
  ]
}
```

---

## 📜 Eligible Subsidy Matches

Applying with the above crop type and area matches the following active government schemes:
1. **PM-KISAN Samman Nidhi (`S-PM-KISAN`)**:
   - *Requirement:* Landholding < 100.0 hectares, Crop: Any.
   - *Benefit:* `₹6,000` (flat rate)
2. **Urea Fertilizer Subsidy (`S-FERTILIZER-SUBSIDY`)**:
   - *Requirement:* Land area between 0.25 and 10.0 hectares, Crop: Any.
   - *Benefit:* `₹2,500` per hectare (Total: `₹6,250` for 2.5 ha)

---

## ⚡ How to Run the Demo Flow

1. **Log in:** Go to `/login` and enter `9876543210` and `Password@123`.
2. **View Profile:** Go to `/profile` (the newly added page) to verify the farmer's personal information, soil health cards, initial bank balance of `₹10,000`, and transaction history.
3. **Submit Application:**
   - Go to `/apply` to start a new application.
   - Select **PM-KISAN Samman Nidhi** or **Urea Fertilizer Subsidy**.
   - Input **2.50 ha** as declared land and **wheat** as the crop.
   - Submit the application.
4. **Automated Verification:**
   - The backend runs a verification pipeline checking matching owner details against the Gov Land Registry, checking 11 fraud rules + IsolationForest anomaly detection, and calculating NDVI index using Sentinel-2/Copernicus satellite imagery of the Corbett forest coordinates.
   - Since the location has dense vegetation, the NDVI mean will be high, and the hectares verification will pass.
5. **DBT Payout:**
   - Once approved, a payment is initiated to the mock bank account (`31298765432`).
   - Go back to `/profile` to see the balance increase by the subsidy amount and the new transaction listed in the **Recent DBT Disbursements** table.
