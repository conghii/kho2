# Backend Setup Instructions (Google Apps Script)

1. **Create a Google Sheet**
   - Create a new Google Sheet.
   - Rename it to `Positive Jar WMS Database`.
   - Create 4 Tabs: `MATERIALS`, `PRODUCTS`, `RECIPES`, `LOGS`.

2. **Setup Columns** in each tab (Row 1):
   - **MATERIALS**: `ID`, `Name`, `Type`, `Stock`, `Unit`, `DesignLink`, `MinStock`, `Notes`.
   - **PRODUCTS**: `SKU`, `Name`, `ImageURL`.
   - **RECIPES**: `ProductSKU`, `MaterialID`, `QuantityRequired`.
   - **LOGS**: `Timestamp`, `Type`, `TargetID`, `Quantity`.

3. **Add Sample Data**:
   - Add the data from `src/lib/constants.js` into these sheets to test.

4. **Create Script**:
   - In the Spreadsheet, go to `Extensions` > `Apps Script`.
   - Copy the content of `backend/Code.js` into the script editor.
   - Save the project.

5. **Deploy**:
   - Click `Deploy` > `New deployment`.
   - Select type: `Web app`.
   - Description: `v1`.
   - Execute as: `Me`.
   - Who has access: `Anyone` (or `Anyone with Google account` if you want auth, but 'Anyone' is easiest for testing).
   - Click `Deploy`.
   - Copy the **Web App URL**.

6. **Connect Frontend**:
   - Currently, the frontend uses Mock Data (`src/lib/constants.js`) and Local State (`src/lib/store.js`).
   - To connect to real data, you will need to update `src/lib/store.js` to `fetch()` from this URL.
