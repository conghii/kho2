export const API_URL = "https://script.google.com/macros/s/AKfycbwqcy1RX5e4jnDAblhIMyC-3qj0KSk_IUkt11viKsZEHkG0SqbH_J21uytQA9NakbY0/exec";

/**
 * Helper to post data to Google Apps Script Web App
 * IMPORTANT: Uses 'text/plain' to avoid CORS Preflight (OPTIONS) requests
 */
const postToSheet = async (action, payload = {}) => {
    try {
        const body = JSON.stringify({ action, ...payload });

        const response = await fetch(API_URL, {
            method: 'POST',
            // Use text/plain to force a "Simple Request" and bypass CORS preflight
            headers: {
                'Content-Type': 'text/plain;charset=utf-8',
            },
            body: body
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        return data;

    } catch (error) {
        console.error(`API Error (${action}):`, error);
        return { status: "error", message: error.message };
    }
};

/**
 * Fire-and-forget POST — uses no-cors mode to bypass CORS issues.
 * Data IS sent to the server, but we cannot read the response.
 * Use for batch writes where we don't need confirmation.
 */
const postToSheetNoCorsFallback = async (action, payload = {}) => {
    try {
        const body = JSON.stringify({ action, ...payload });
        // First try normal mode
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: body
        });
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        return await response.json();
    } catch (error) {
        console.warn(`Normal request failed for ${action}, trying no-cors fallback...`, error.message);
        try {
            // Fallback: no-cors mode — data is sent but response is opaque
            await fetch(API_URL, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({ action, ...payload })
            });
            console.log(`✅ ${action}: Data sent via no-cors fallback`);
            return { status: "success", message: "Sent via no-cors (unconfirmed)" };
        } catch (fallbackErr) {
            console.error(`❌ ${action}: Both normal and no-cors failed`, fallbackErr);
            return { status: "error", message: fallbackErr.message };
        }
    }
};

// --- API FUNCTIONS ---

/**
 * Load all initial data: Materials, Products, BOM, Suppliers, History
 */
export const loadInitialData = async () => {
    return await postToSheet("GET_INIT_DATA");
};

export const triggerSetupDatabase = async () => {
    return await postToSheet("SETUP_DATABASE");
};

/**
 * Get Logs History
 */
export const getHistory = async (limit = 50) => {
    return await postToSheet("GET_HISTORY", { limit });
};

/**
 * Submit Production run
 * @param {Object} data { product_sku, qty_produced, worker_name, defect_qty }
 */
export const submitProduction = async (data) => {
    return await postToSheet("SUBMIT_PRODUCTION", data);
};

/**
 * Create Purchase Order
 * @param {Object} poData { po_id, supplier_id, total_cost, items: [{id, qty, cost}] }
 */
export const createPurchaseOrder = async (poData) => {
    return await postToSheet("CREATE_PO", poData);
};

/**
 * Receive Purchase Order
 * @param {string} poId
 */
export const receivePurchaseOrder = async (poId) => {
    return await postToSheet("RECEIVE_PO", { po_id: poId });
};

/**
 * Upload Image to Google Drive
 * @param {File} file The file object from input type='file'
 */
export const uploadImage = async (file, folderId = null) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = async () => {
            try {
                const base64Content = reader.result.split(',')[1];
                const result = await postToSheet("UPLOAD_IMAGE", {
                    data: base64Content,
                    name: file.name,
                    type: file.type,
                    folderId: folderId
                });
                resolve(result);
            } catch (err) {
                reject(err);
            }
        };
        reader.onerror = error => reject(error);
    });
};

/**
 * Create FBA Shipment
 * @param {Object} shipmentData { shipment_id, destination, items: [{sku, qty}] }
 */
export const createFBAShipment = (shipment) => postToSheet("CREATE_SHIPMENT", { shipment });
export const createMaterial = (material) => postToSheet("ADD_MATERIAL", { material });
export const syncInventoryUpdate = (id, updates) => postToSheet("UPDATE_MATERIAL", { id, updates });
export const deleteMaterialApi = (id) => postToSheet("DELETE_MATERIAL", { id });
export const syncBOM = (sku, recipe) => postToSheet("UPDATE_BOM", { sku, recipe });

/**
 * Record Amazon Sales
 */
export const recordAmazonSales = (orders, fileName) => postToSheetNoCorsFallback("RECORD_SALES", { orders, fileName });

/**
 * Product CRUD
 */
export const createProduct = (product) => postToSheet("ADD_PRODUCT", { product });
export const syncProductUpdate = (sku, updates) => postToSheet("UPDATE_PRODUCT", { sku, updates });
export const deleteProduct = (sku) => postToSheet("DELETE_PRODUCT", { sku });
export const bulkAddProducts = (products) => postToSheet("BULK_ADD_PRODUCTS", { products });
export const bulkAddMaterials = (materials) => postToSheet("BULK_ADD_MATERIALS", { materials });
export const bulkUpdateBOM = (updates) => postToSheet("BULK_UPDATE_BOM", { updates });

// UPLOAD HISTORY
export const getUploadHistory = () => postToSheet("GET_UPLOAD_HISTORY");
export const revertUpload = (batchId) => postToSheet("REVERT_UPLOAD", { batchId });
export const addSupplier = (supplier) => postToSheet("ADD_SUPPLIER", supplier);
export const batchProduce = (items, waste) => postToSheet("BATCH_PRODUCE", { items, waste });
export const finishWip = (logId, sku, qty, worker) => postToSheet("FINISH_WIP", { logId, sku, qty, worker });

// AMAZON SALES HISTORY & BI
export const uploadAmazonCsv = (data) => postToSheet("UPLOAD_AMAZON_CSV", { data });
export const getFinancialReport = (startDate, endDate) => postToSheet("GET_FINANCIAL_REPORT", { startDate, endDate });
export const recordMarketingSpend = (date, amount) => postToSheet("RECORD_MARKETING_SPEND", { date, amount });

// Bulk update FBA inventory — single batch request with no-cors fallback
export const updateFbaInventory = (updates) => postToSheetNoCorsFallback("BULK_UPDATE_PRODUCTS", { updates });

