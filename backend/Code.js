// -----------------------------------------------------------------------
// GOOGLE APPS SCRIPT CODE FOR POSITIVE DATA SYNC
// -----------------------------------------------------------------------

const SHEETS = {
    MATERIALS: "MATERIALS",
    PRODUCTS: "PRODUCTS",
    BOM: "BOM",
    LOGS: "LOGS",
    PURCHASE_ORDERS: "PURCHASE_ORDERS",
    FBA_SHIPMENTS: "FBA_SHIPMENTS",
    SUPPLIERS: "SUPPLIERS",
    SUPPLIERS: "SUPPLIERS",
    SUPPLIERS: "SUPPLIERS",
    SALES_HISTORY: "SALES_HISTORY",
    UPLOAD_LOGS: "UPLOAD_LOGS",
    AMAZON_SALES_HISTORY: "AMAZON_SALES_HISTORY",
    MARKETING_SPEND: "MARKETING_SPEND"
};

const HEADERS = {
    MATERIALS: ["ID", "Tên", "Loại", "Ảnh", "Đơn_vị", "Tồn_Thực", "Đang_Về", "Giá_TB", "NCC_ID", "Định_Mức_Min", "Link_Thiết_Kế"],
    PRODUCTS: ["SKU", "ASIN", "Tên", "Ảnh", "Tồn_Kho", "Tồn_FBA", "Bán_7_Ngày", "Loại", "Cập_Nhật_Sales", "Chi_Phí_Nhân_Công", "Chi_Phí_Đóng_Gói", "Chi_Phí_Vận_Chuyển"],
    BOM: ["SKU_SP", "ID_Vật_Tư", "SL_Cần"],
    LOGS: ["Thời_Gian", "Mã_GD", "Loại_Hành_Động", "Người_Dùng", "ID_Đối_Tượng", "Thay_Đổi", "Ghi_Chú"],
    PURCHASE_ORDERS: ["Mã_PO", "NCC_ID", "Ngày_Tạo", "Trạng_Thái", "Tổng_Tiền", "Chi_Tiết_JSON"],
    FBA_SHIPMENTS: ["Mã_Lô", "Kho_Đích", "Trạng_Thái", "Tổng_Sl", "Tracking", "Chi_Tiết_JSON"],
    SUPPLIERS: ["ID", "Tên", "Liên_Hệ"],
    SALES_HISTORY: ["Ngày", "ASIN", "SKU", "Số_Lượng", "Ghi_Chú", "Batch_ID"],
    UPLOAD_LOGS: ["Batch_ID", "File_Name", "Time", "Total_Rows", "Status"],
    AMAZON_SALES_HISTORY: ["Date", "ASIN", "SKU", "Units_Sold", "Gross_Revenue", "Upload_Timestamp"],
    MARKETING_SPEND: ["Date", "Amount", "Campaign_Type", "Note", "Timestamp"]
};

// Internal Key -> Sheet Header Mapping
const FIELD_MAPS = {
    MATERIALS: {
        id: "ID",
        name: "Tên",
        type: "Loại",
        imageUrl: "Ảnh",
        unit: "Đơn_vị",
        stock: "Tồn_Thực",
        incoming: "Đang_Về",
        cost: "Giá_TB",
        supplierId: "NCC_ID",
        minStock: "Định_Mức_Min",
        designLink: "Link_Thiết_Kế"
    },
    PRODUCTS: {
        sku: "SKU",
        asin: "ASIN",
        name: "Tên",
        imageUrl: "Ảnh",
        localStock: "Tồn_Kho",
        fbaStock: "Tồn_FBA",
        velocity: "Bán_7_Ngày",
        lastSalesUpdate: "Cập_Nhật_Sales",
        category: "Loại",
        costLabor: "Chi_Phí_Nhân_Công",
        costPackaging: "Chi_Phí_Đóng_Gói",
        costInbound: "Chi_Phí_Vận_Chuyển"
    },
    BOM: {
        productSku: "SKU_SP",
        materialId: "ID_Vật_Tư",
        quantity: "SL_Cần"
    },
    SUPPLIERS: {
        id: "ID",
        name: "Tên",
        contact: "Liên_Hệ"
    },
    SALES_HISTORY: {
        date: "Ngày",
        asin: "ASIN",
        sku: "SKU",
        qty: "Số_Lượng",
        note: "Ghi_Chú"
    },
    AMAZON_SALES_HISTORY: {
        date: "Date",
        asin: "ASIN",
        sku: "SKU",
        units: "Units_Sold",
        revenue: "Gross_Revenue",
        timestamp: "Upload_Timestamp"
    },
    MARKETING_SPEND: {
        date: "Date",
        amount: "Amount",
        type: "Campaign_Type",
        note: "Note",
        timestamp: "Timestamp"
    }
};

function setupDatabase() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    Object.keys(SHEETS).forEach(key => {
        const sheetName = SHEETS[key];
        let sheet = ss.getSheetByName(sheetName);
        if (!sheet) {
            sheet = ss.insertSheet(sheetName);
            sheet.appendRow(HEADERS[key]);
            // Format Header
            sheet.getRange(1, 1, 1, HEADERS[key].length).setFontWeight("bold").setBackground("#f3f4f6");
        } else {
            // Better Header Sync
            const lastCol = sheet.getLastColumn();
            const currentHeaders = lastCol > 0 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0] : [];
            const targetHeaders = HEADERS[key];

            targetHeaders.forEach(target => {
                if (currentHeaders.indexOf(target) === -1) {
                    sheet.getRange(1, sheet.getLastColumn() + 1).setValue(target)
                        .setFontWeight("bold").setBackground("#f3f4f6");
                }
            });

            if (sheet.getLastRow() === 0) {
                sheet.appendRow(targetHeaders);
            }
        }
    });
    return { status: "success", message: "Database schema synchronized" };
}

function doGet(e) {
    return handleRequest(e);
}

function doPost(e) {
    return handleRequest(e);
}

function handleRequest(e) {
    const lock = LockService.getScriptLock();
    // Wait for up to 30 seconds for other processes to finish.
    if (lock.tryLock(30000)) {
        try {
            let params = {};

            // Handle GET params
            if (e.parameter && e.parameter.action) {
                params = e.parameter;
            }
            // Handle POST body
            else if (e.postData && e.postData.contents) {
                try {
                    params = JSON.parse(e.postData.contents);
                } catch (err) {
                    // Fallback for simple content if not JSON
                    params = e.parameter;
                }
            }

            // Normalize 'action' from either source
            const action = params.action || e.parameter.action;

            let result = {};

            switch (action) {
                case "GET_INIT_DATA":
                    result = getInitData();
                    break;
                case "SETUP_DATABASE":
                    result = setupDatabase();
                    break;
                case "GET_HISTORY":
                    result = getHistory(params.limit);
                    break;
                case "GET_UPLOAD_HISTORY":
                    result = getUploadHistory();
                    break;
                case "REVERT_UPLOAD":
                    result = revertUpload(params);
                    break;
                case "SUBMIT_PRODUCTION":
                    result = submitProduction(params);
                    break;
                case "CREATE_PO":
                    result = createPurchaseOrder(params);
                    break;
                case "RECEIVE_PO":
                    result = receivePurchaseOrder(params);
                    break;
                case "BATCH_PRODUCE":
                    result = batchProduce(params);
                    break;
                case "FINISH_WIP":
                    result = finishWip(params);
                    break;
                case "CREATE_SHIPMENT":
                    result = createFBAShipment(params);
                    break;
                case "ADD_SUPPLIER":
                    result = addSupplier(params);
                    break;
                case "UPLOAD_IMAGE":
                    result = uploadImageToDrive(params);
                    break;
                case "UPDATE_BOM":
                    result = updateProductBOM(params);
                    break;
                case "RECORD_SALES":
                    result = recordSales(params);
                    break;
                case "ADD_PRODUCT":
                    result = addProduct(params);
                    break;
                case "UPDATE_PRODUCT":
                    result = updateProduct(params);
                    break;
                case "DELETE_PRODUCT":
                    result = deleteProduct(params);
                    break;
                case "BULK_ADD_PRODUCTS":
                    result = bulkAddProducts(params);
                    break;
                case "BULK_UPDATE_PRODUCTS":
                    result = bulkUpdateProducts(params);
                    break;
                case "BULK_ADD_MATERIALS":
                    result = bulkAddMaterials(params);
                    break;
                case "BULK_UPDATE_BOM":
                    result = bulkUpdateBOM(params);
                    break;
                case "ADD_MATERIAL":
                    result = addMaterial(params);
                    break;
                case "UPDATE_MATERIAL":
                    result = updateMaterial(params);
                    break;
                case "DELETE_MATERIAL":
                    result = deleteMaterial(params);
                    break;
                case "CLEANUP_JLPP_DATA":
                    result = cleanupJlppData();
                    break;
                case "UPLOAD_AMAZON_CSV":
                    result = uploadAmazonCsv(params);
                    break;
                case "GET_FINANCIAL_REPORT":
                    result = getFinancialReport(params);
                    break;
                case "RECORD_MARKETING_SPEND":
                    result = recordMarketingSpend(params);
                    break;
                default:
                    result = {
                        status: "error",
                        message: "Invalid Action: " + action + " (Params: " + JSON.stringify(params).substring(0, 50) + "...)",
                        received: params
                    };
            }

            return ContentService
                .createTextOutput(JSON.stringify(result))
                .setMimeType(ContentService.MimeType.JSON);

        } catch (e) {
            return ContentService
                .createTextOutput(JSON.stringify({
                    status: "error",
                    message: e.toString(),
                    stack: e.stack
                }))
                .setMimeType(ContentService.MimeType.JSON);
        } finally {
            lock.releaseLock();
        }
    } else {
        return ContentService
            .createTextOutput(JSON.stringify({
                status: "error",
                message: "Server busy, try again later"
            }))
            .setMimeType(ContentService.MimeType.JSON);
    }
}

// --- READ OPERATIONS ---

function getInitData() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    return {
        status: "success",
        data: {
            materials: getSheetData(ss.getSheetByName(SHEETS.MATERIALS), FIELD_MAPS.MATERIALS),
            products: getSheetData(ss.getSheetByName(SHEETS.PRODUCTS), FIELD_MAPS.PRODUCTS),
            bom: getSheetData(ss.getSheetByName(SHEETS.BOM), FIELD_MAPS.BOM),
            suppliers: getSheetData(ss.getSheetByName(SHEETS.SUPPLIERS), FIELD_MAPS.SUPPLIERS),
            purchaseOrders: getSheetData(ss.getSheetByName(SHEETS.PURCHASE_ORDERS)),
            fbaShipments: getSheetData(ss.getSheetByName(SHEETS.FBA_SHIPMENTS)),
            salesHistory: getSheetData(ss.getSheetByName(SHEETS.SALES_HISTORY), FIELD_MAPS.SALES_HISTORY),
            amazonSalesHistory: getSheetData(ss.getSheetByName(SHEETS.AMAZON_SALES_HISTORY), FIELD_MAPS.AMAZON_SALES_HISTORY),
            logs: getSheetData(ss.getSheetByName(SHEETS.LOGS)) // Return all logs for now
        }
    };
}

function getHistory(limit = 50) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEETS.LOGS);
    const data = getSheetData(sheet); // No map for logs yet, keep raw headers or add map
    // Sort descending by time (assuming logs are appended chronologically)
    return {
        status: "success",
        data: data.slice(-limit).reverse()
    };
}

// --- WRITE OPERATIONS ---

function submitProduction(payload) {
    // Input: { product_sku, qty_produced, worker_name, defect_qty }
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    const matSheet = ss.getSheetByName(SHEETS.MATERIALS);
    const prodSheet = ss.getSheetByName(SHEETS.PRODUCTS);
    const bomSheet = ss.getSheetByName(SHEETS.BOM);
    const logSheet = ss.getSheetByName(SHEETS.LOGS);

    const sku = payload.product_sku;
    const qty = Number(payload.qty_produced || 0);
    const defect = Number(payload.defect_qty || 0);
    const totalRun = qty + defect;
    const worker = payload.worker_name || "Unknown";

    if (totalRun <= 0) return { status: "error", message: "Quantity must be > 0" };

    // 1. Get BOM
    const bomData = getSheetData(bomSheet, FIELD_MAPS.BOM);
    const recipe = bomData.filter(r => r.productSku === sku);

    if (recipe.length === 0) return { status: "error", message: "BOM not found for " + sku };

    // 2. Check Stocks & Prepare Deductions
    const matData = getSheetData(matSheet, FIELD_MAPS.MATERIALS); // To check stock
    // To efficiently update, we need direct range access. 
    // Let's create a map of ID -> RowIndex
    const matIdMap = getRowMap(matSheet, FIELD_MAPS.MATERIALS.id);

    // Check constraints
    for (let item of recipe) {
        const matId = item.materialId;
        const requiredPerUnit = Number(item.quantity);
        const totalRequired = requiredPerUnit * totalRun;

        const rowIdx = matIdMap[matId];
        if (!rowIdx) return { status: "error", message: "Material not found: " + matId };

        // Read current stock directly from cell to be safe within lock
        const stockRange = matSheet.getRange(rowIdx, getColIndex(matSheet, FIELD_MAPS.MATERIALS.stock));
        const currentStock = Number(stockRange.getValue());

        if (currentStock < totalRequired) {
            return {
                status: "error",
                message: `Not enough stock for ${matId}. Need ${totalRequired}, have ${currentStock}`
            };
        }
    }

    // 3. Deduct Materials
    recipe.forEach(item => {
        const matId = item.materialId;
        const requiredPerUnit = Number(item.quantity);
        const totalDeduct = requiredPerUnit * totalRun;

        const rowIdx = matIdMap[matId];
        const stockRange = matSheet.getRange(rowIdx, getColIndex(matSheet, FIELD_MAPS.MATERIALS.stock));
        const currentStock = Number(stockRange.getValue());
        stockRange.setValue(currentStock - totalDeduct);
    });

    // 4. Add Finished Good Stock
    const prodIdMap = getRowMap(prodSheet, FIELD_MAPS.PRODUCTS.sku);
    const prodRow = prodIdMap[sku];
    if (prodRow) {
        const prodStockRange = prodSheet.getRange(prodRow, getColIndex(prodSheet, FIELD_MAPS.PRODUCTS.localStock));
        const currentProdStock = Number(prodStockRange.getValue());
        prodStockRange.setValue(currentProdStock + qty);
    } else {
        // If product doesn't exist in sheet, maybe append? For now, error or skip.
        // Better to skip or log warning.
    }

    // 5. Log Transaction
    const timestamp = new Date().toISOString();
    const txnId = "PROD-" + Date.now();

    // Log Header: ["Thời_Gian", "Mã_GD", "Loại_Hành_Động", "Người_Dùng", "ID_Đối_Tượng", "Thay_Đổi", "Ghi_Chú"]
    logSheet.appendRow([
        timestamp,
        txnId,
        "PRODUCTION",
        worker,
        sku,
        qty,
        `Produced ${qty} Good, ${defect} Defect`
    ]);

    return { status: "success", message: "Production recorded successfully", txnId: txnId };
}

/**
 * Process Amazon Sales Report items
 * Deducts from FBA stock, updates last update timestamp, records in Sales History
 */
function recordSales(payload) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const prodSheet = ss.getSheetByName(SHEETS.PRODUCTS);
    const salesSheet = ss.getSheetByName(SHEETS.SALES_HISTORY);

    // Initial state check
    if (!prodSheet || !salesSheet) return { status: "error", message: "Sheets not initialized" };

    const products = getSheetData(prodSheet, FIELD_MAPS.PRODUCTS);
    const asinMap = {};
    products.forEach((p, idx) => {
        if (p.asin) {
            const cleanAsin = String(p.asin).trim().toUpperCase();
            asinMap[cleanAsin] = idx + 2;
        }
    });

    const orders = payload.orders || [];
    let processedCount = 0;
    let errors = [];
    const now = new Date().toISOString();
    const batchId = payload.batchId || ("BATCH_" + Date.now());

    // START UPLOAD LOG
    if (payload.fileName) {
        const logSheet = ss.getSheetByName(SHEETS.UPLOAD_LOGS);
        if (logSheet) {
            logSheet.appendRow([batchId, payload.fileName, now, orders.length, "SUCCESS"]);
        }
    }

    const stockCol = getColIndex(prodSheet, FIELD_MAPS.PRODUCTS.fbaStock);
    const updateCol = getColIndex(prodSheet, FIELD_MAPS.PRODUCTS.lastSalesUpdate);

    orders.forEach(order => {
        const orderAsin = order.asin ? String(order.asin).trim().toUpperCase() : "";
        const rowIdx = asinMap[orderAsin];
        if (rowIdx) {
            // Update FBA Stock
            const range = prodSheet.getRange(rowIdx, stockCol);
            const currentStock = Number(range.getValue() || 0);
            range.setValue(currentStock - Number(order.qty));

            // Update Last Update Time
            if (updateCol !== -1) {
                prodSheet.getRange(rowIdx, updateCol).setValue(now);
            }

            // Record in sales history
            salesSheet.appendRow([
                order.date || now,
                order.asin,
                products[rowIdx - 2].sku,
                order.qty,
                "Amazon Upload",
                payload.batchId || "LEGACY"
            ]);
            processedCount++;
        } else {
            errors.push("Unknown ASIN: " + order.asin);
        }
    });

    return {
        status: "success",
        processed: processedCount,
        batchId: batchId,
        errors: errors.length > 0 ? errors : null
    };
}

/**
 * Add a new product to the PRODUCTS sheet
 */
function addProduct(payload) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEETS.PRODUCTS);
    const data = payload.product;

    // Check if SKU already exists
    const skuMap = getRowMap(sheet, FIELD_MAPS.PRODUCTS.sku);
    if (skuMap[data.sku]) {
        return { status: "error", message: "SKU already exists" };
    }

    const row = HEADERS.PRODUCTS.map(header => {
        const key = Object.keys(FIELD_MAPS.PRODUCTS).find(k => FIELD_MAPS.PRODUCTS[k] === header);
        return data[key] !== undefined ? data[key] : "";
    });

    sheet.appendRow(row);
    return { status: "success", message: "Product added successfully" };
}

/**
 * Update an existing product
 */
function updateProduct(payload) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEETS.PRODUCTS);
    const sku = payload.sku;
    const updates = payload.updates;

    const skuMap = getRowMap(sheet, FIELD_MAPS.PRODUCTS.sku);
    const rowIdx = skuMap[sku];
    if (!rowIdx) return { status: "error", message: "Product not found" };

    Object.keys(updates).forEach(key => {
        const colName = FIELD_MAPS.PRODUCTS[key];
        if (colName) {
            const colIdx = getColIndex(sheet, colName);
            if (colIdx !== -1) {
                sheet.getRange(rowIdx, colIdx).setValue(updates[key]);
            }
        }
    });

    return { status: "success", message: "Product updated successfully" };
}

/**
 * Delete a product and its related BOM
 */
function deleteProduct(payload) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const prodSheet = ss.getSheetByName(SHEETS.PRODUCTS);
    const bomSheet = ss.getSheetByName(SHEETS.BOM);
    const sku = payload.sku;

    // Delete from Products
    const skuMap = getRowMap(prodSheet, FIELD_MAPS.PRODUCTS.sku);
    const rowIdx = skuMap[sku];
    if (rowIdx) {
        prodSheet.deleteRow(rowIdx);
    }

    // Delete from BOM
    const data = bomSheet.getDataRange().getValues();
    const headers = data[0];
    const skuIdx = headers.indexOf(FIELD_MAPS.BOM.productSku);

    if (skuIdx !== -1) {
        for (let i = data.length - 1; i >= 1; i--) {
            if (data[i][skuIdx] === sku) {
                bomSheet.deleteRow(i + 1);
            }
        }
    }

    return { status: "success", message: "Product and its BOM deleted" };
}

/**
 * Bulk add products to the PRODUCTS sheet
 */
function bulkAddProducts(payload) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEETS.PRODUCTS);
    const products = payload.products;

    if (!products || !Array.isArray(products)) {
        return { status: "error", message: "Invalid product list" };
    }

    const skuMap = getRowMap(sheet, FIELD_MAPS.PRODUCTS.sku);
    const success = [];
    const skipped = [];

    products.forEach(p => {
        if (skuMap[p.sku]) {
            skipped.push(p.sku);
            return;
        }

        const row = HEADERS.PRODUCTS.map(header => {
            const key = Object.keys(FIELD_MAPS.PRODUCTS).find(k => FIELD_MAPS.PRODUCTS[k] === header);
            return p[key] !== undefined ? p[key] : "";
        });

        sheet.appendRow(row);
        success.push(p.sku);
        // Update local map to prevent duplicates within the same bulk batch
        skuMap[p.sku] = true;
    });

    return {
        status: "success",
        message: `Successfully added ${success.length} products. Skipped ${skipped.length} duplicates.`,
        added: success,
        skipped: skipped
    };
}

/**
 * Bulk update products (specifically for FBA stock updates to avoid timeout)
 */
function bulkUpdateProducts(payload) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEETS.PRODUCTS);
    const arrUpdates = payload.updates;

    if (!arrUpdates || !Array.isArray(arrUpdates)) {
        return { status: "error", message: "Invalid updates list" };
    }

    const skuMap = getRowMap(sheet, FIELD_MAPS.PRODUCTS.sku);
    let successCount = 0;

    arrUpdates.forEach(updateItem => {
        const sku = updateItem.sku;
        const rowIdx = skuMap[sku];

        if (rowIdx) {
            Object.keys(updateItem).forEach(key => {
                if (key === 'sku') return;
                const colName = FIELD_MAPS.PRODUCTS[key];
                if (colName) {
                    const colIdx = getColIndex(sheet, colName);
                    if (colIdx !== -1) {
                        sheet.getRange(rowIdx, colIdx).setValue(updateItem[key]);
                    }
                }
            });
            successCount++;
        }
    });

    return { status: "success", message: `Bulk updated ${successCount} products` };
}

function createPurchaseOrder(payload) {
    // Input: { po_id, supplier_id, total_cost, items: [{id, qty, cost}] }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const poSheet = ss.getSheetByName(SHEETS.PURCHASE_ORDERS);
    const matSheet = ss.getSheetByName(SHEETS.MATERIALS);
    const logSheet = ss.getSheetByName(SHEETS.LOGS);

    // 1. Create PO Row
    poSheet.appendRow([
        payload.po_id,
        payload.supplier_id,
        new Date().toISOString(),
        "ORDERED",
        payload.total_cost,
        JSON.stringify(payload.items)
    ]);

    // 2. Increase 'Stock_Incoming' (Đang_Về)
    const matIdMap = getRowMap(matSheet, FIELD_MAPS.MATERIALS.id);
    const incomingCol = getColIndex(matSheet, FIELD_MAPS.MATERIALS.incoming);

    payload.items.forEach(item => {
        const row = matIdMap[item.id];
        if (row) {
            const range = matSheet.getRange(row, incomingCol);
            const current = Number(range.getValue()) || 0;
            range.setValue(current + Number(item.qty));
        }
    });

    return { status: "success", message: "PO Created" };
}

function receivePurchaseOrder(payload) {
    // Input: { po_id }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const poSheet = ss.getSheetByName(SHEETS.PURCHASE_ORDERS);
    const matSheet = ss.getSheetByName(SHEETS.MATERIALS);

    // 1. Find PO
    const poMap = getRowMap(poSheet, "Mã_PO");
    const poRow = poMap[payload.po_id];

    if (!poRow) return { status: "error", message: "PO Not Found" };

    const statusCol = getColIndex(poSheet, "Trạng_Thái");
    const statusRange = poSheet.getRange(poRow, statusCol);

    if (statusRange.getValue() === "RECEIVED") {
        return { status: "error", message: "PO already received" };
    }

    // 2. Parse Items
    const jsonCol = getColIndex(poSheet, "Chi_Tiết_JSON");
    const jsonStr = poSheet.getRange(poRow, jsonCol).getValue();
    const items = JSON.parse(jsonStr);

    // 3. Move Stock (Incoming -> OnHand)
    const matIdMap = getRowMap(matSheet, FIELD_MAPS.MATERIALS.id);
    const incomingCol = getColIndex(matSheet, FIELD_MAPS.MATERIALS.incoming);
    const onHandCol = getColIndex(matSheet, FIELD_MAPS.MATERIALS.stock);

    items.forEach(item => {
        const row = matIdMap[item.id];
        if (row) {
            const incRange = matSheet.getRange(row, incomingCol);
            const onHandRange = matSheet.getRange(row, onHandCol);

            const incVal = Number(incRange.getValue()) || 0;
            const onHandVal = Number(onHandRange.getValue()) || 0;
            const qty = Number(item.qty);

            // Deduct Incoming
            incRange.setValue(Math.max(0, incVal - qty));
            // Add OnHand
            onHandRange.setValue(onHandVal + qty);
        }
    });

    // 4. Update Status
    statusRange.setValue("RECEIVED");

    return { status: "success", message: "PO Received and Stock Updated" };
}

function createFBAShipment(payload) {
    // Input: { shipment_id, destination, items: [{sku, qty}] }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const shipSheet = ss.getSheetByName(SHEETS.FBA_SHIPMENTS);
    const prodSheet = ss.getSheetByName(SHEETS.PRODUCTS);

    const items = payload.items;
    const totalUnits = items.reduce((sum, i) => sum + i.qty, 0);

    // 1. Create Shipment Record
    shipSheet.appendRow([
        payload.shipment_id,
        payload.destination,
        "WORKING",
        totalUnits,
        "", // Tracking empty initially
        JSON.stringify(items)
    ]);

    // 2. Deduct Local Stock (Move to Virtual Inbound or just deduct?)
    // User requirement: "Deduct Stock_Local from PRODUCTS"
    const prodIdMap = getRowMap(prodSheet, FIELD_MAPS.PRODUCTS.sku);
    const stockCol = getColIndex(prodSheet, FIELD_MAPS.PRODUCTS.localStock);

    items.forEach(item => {
        const row = prodIdMap[item.sku];
        if (row) {
            const range = prodSheet.getRange(row, stockCol);
            const current = Number(range.getValue()) || 0;
            range.setValue(Math.max(0, current - item.qty));
        }
    });

    return { status: "success", message: "Shipment Created" };
}

function uploadImageToDrive(payload) {
    // Input: { data: "base64...", name: "filename", type: "mime/type", folderId? }
    try {
        let folder;
        if (payload.folderId) {
            try {
                folder = DriveApp.getFolderById(payload.folderId);
            } catch (err) {
                // Fallback if ID is invalid or inaccessible
            }
        }

        if (!folder) {
            const folderName = "POSITIVE_WMS_IMAGES";
            const folders = DriveApp.getFoldersByName(folderName);
            if (folders.hasNext()) {
                folder = folders.next();
            } else {
                folder = DriveApp.createFolder(folderName);
                folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
            }
        }

        const blob = Utilities.newBlob(Utilities.base64Decode(payload.data), payload.type, payload.name);
        const file = folder.createFile(blob);
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

        // Generate a direct viewable link (Thumbnail trick usually works best for embedding)
        // Format: https://drive.google.com/uc?export=view&id=FILE_ID
        const fileId = file.getId();
        const url = `https://drive.google.com/uc?export=view&id=${fileId}`;

        return { status: "success", url: url, id: fileId };
    } catch (e) {
        return { status: "error", message: e.toString() };
    }
}

function updateProductBOM(payload) {
    // Input: { sku, recipe: [{materialId, quantity}] }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const bomSheet = ss.getSheetByName(SHEETS.BOM);

    // 1. Remove existing BOM for this SKU
    const data = bomSheet.getDataRange().getValues();
    const headers = data[0];
    const skuIdx = headers.indexOf(FIELD_MAPS.BOM.productSku);

    // Start from end to avoid index shifting when deleting
    for (let i = data.length - 1; i >= 1; i--) {
        if (data[i][skuIdx] === payload.sku) {
            bomSheet.deleteRow(i + 1);
        }
    }

    // 2. Add new recipe items
    payload.recipe.forEach(item => {
        bomSheet.appendRow([payload.sku, item.materialId, item.quantity]);
    });

    return { status: "success", message: "BOM Updated for " + payload.sku };
}

/**
 * Handle persistent Amazon CSV Upload
 * Dedups by Date Range and Appends new data
 */
function uploadAmazonCsv(payload) {
    // payload: { data: [{ date, asin, sku, units, sales }] }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const historySheet = ss.getSheetByName(SHEETS.AMAZON_SALES_HISTORY);

    // Check initialization
    if (!historySheet) return { status: "error", message: "History Sheet not found. Run setupDatabase." };

    const incData = payload.data;
    if (!incData || incData.length === 0) return { status: "error", message: "No data provided" };

    // 1. Determine Date Range of Upload
    // Assumes input date format is ISO YYYY-MM-DD or standard parseable string
    const dates = incData.map(d => new Date(d.date).getTime());
    const minDate = Math.min(...dates);
    const maxDate = Math.max(...dates);

    // 2. Read Existing Data
    const range = historySheet.getDataRange();
    const values = range.getValues();
    const headers = values[0];
    const dateIdx = headers.indexOf(FIELD_MAPS.AMAZON_SALES_HISTORY.date);

    // 3. Filter Logic (Keep rows OUTSIDE the upload range)
    // Using simple timestamp comparison assuming YYYY-MM-DD strings in sheet can be parsed
    let keptRows = [];

    // Skip header row 0
    for (let i = 1; i < values.length; i++) {
        const rowDate = new Date(values[i][dateIdx]).getTime();
        // If rowDate is valid and OUTSIDE the range [min, max], keep it
        // Buffer: strictly less than min or strictly greater than max
        if (rowDate < minDate || rowDate > maxDate) {
            keptRows.push(values[i]);
        }
    }

    // 4. Prepare New Rows
    const now = new Date().toISOString();
    const newRows = incData.map(item => [
        item.date,
        item.asin,
        item.sku,
        item.units,
        item.sales,
        now
    ]);

    // 5. Write Back (Atomic Update)
    // Clear everything after header
    if (historySheet.getLastRow() > 1) {
        historySheet.getRange(2, 1, historySheet.getLastRow() - 1, historySheet.getLastColumn()).clearContent();
    }

    // Combine Kept + New
    const finalData = [...keptRows, ...newRows];

    // Sort by Date (Optional but good for reading)
    finalData.sort((a, b) => new Date(a[0]) - new Date(b[0]));

    if (finalData.length > 0) {
        historySheet.getRange(2, 1, finalData.length, headers.length).setValues(finalData);
    }

    return {
        status: "success",
        message: `Synced ${newRows.length} rows. Range: ${new Date(minDate).toDateString()} - ${new Date(maxDate).toDateString()}`
    };
}

/**
 * Generate Financial Report from History + Product Costs
 */
function getFinancialReport(payload) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const historySheet = ss.getSheetByName(SHEETS.AMAZON_SALES_HISTORY);
    const productSheet = ss.getSheetByName(SHEETS.PRODUCTS);
    const marketSheet = ss.getSheetByName(SHEETS.MARKETING_SPEND);

    const start = new Date(payload.startDate).getTime();
    const end = new Date(payload.endDate).getTime();

    // 1. Get Product Costs (ASIN -> Cost)
    const prodData = getSheetData(productSheet, FIELD_MAPS.PRODUCTS);
    const productMap = {};
    prodData.forEach(p => {
        if (p.asin) productMap[String(p.asin).trim()] = { cost: p.unitCost || 0, name: p.name };
    });

    // 2. Get Sales History
    const salesData = getSheetData(historySheet, FIELD_MAPS.AMAZON_SALES_HISTORY);

    // 3. Get Marketing Spend
    const marketData = getSheetData(marketSheet, FIELD_MAPS.MARKETING_SPEND);

    // 4. Aggregate
    let aggregated = {};

    // Helper: Ensure YYYY-MM-DD key
    const getDateKey = (d) => {
        const date = new Date(d);
        return date.toISOString().split('T')[0];
    };

    // Process Sales
    salesData.forEach(row => {
        const d = new Date(row.date);
        const t = d.getTime();

        if (t >= start && t <= end) {
            const dateKey = getDateKey(row.date);
            if (!aggregated[dateKey]) {
                aggregated[dateKey] = { date: dateKey, sales: 0, units: 0, cogs: 0, profit: 0, fees: 0, adSpend: 0 };
            }

            const sales = Number(row.revenue) || 0;
            const units = Number(row.units) || 0;
            const asin = String(row.asin).trim();
            const costPerUnit = productMap[asin] ? productMap[asin].cost : 0;

            // Fees
            const referralFee = sales * 0.15;
            const unitPrice = units > 0 ? (sales / units) : 0;
            const fbaFee = units * (unitPrice < 10 ? 3.22 : 5.40);

            const cogs = units * costPerUnit;
            const grossProfit = sales - cogs - referralFee - fbaFee;

            aggregated[dateKey].sales += sales;
            aggregated[dateKey].units += units;
            aggregated[dateKey].cogs += cogs;
            aggregated[dateKey].fees += (referralFee + fbaFee);
            aggregated[dateKey].profit += grossProfit;
        }
    });

    // Process Marketing Spend
    marketData.forEach(m => {
        const d = new Date(m.date);
        const t = d.getTime();
        if (t >= start && t <= end) {
            const dateKey = getDateKey(m.date);
            const amount = Number(m.amount) || 0;

            if (!aggregated[dateKey]) {
                aggregated[dateKey] = { date: dateKey, sales: 0, units: 0, cogs: 0, profit: 0, fees: 0, adSpend: 0 };
            }

            aggregated[dateKey].adSpend += amount;
            aggregated[dateKey].profit -= amount;
        }
    });

    return {
        status: "success",
        data: Object.values(aggregated).sort((a, b) => new Date(a.date) - new Date(b.date))
    };
}


// --- UTILS ---

function getSheetData(sheet, fieldMap = null) {
    if (!sheet) return [];

    // Always get the full data range
    const range = sheet.getDataRange();
    const values = range.getValues();

    if (values.length < 2) return [];

    const headers = values[0]; // First row is header

    // Create reverse map if fieldMap provided: Sheet Header -> Internal Key
    let reverseMap = {};
    if (fieldMap) {
        Object.keys(fieldMap).forEach(key => {
            reverseMap[fieldMap[key]] = key;
        });
    }

    const data = [];

    for (let i = 1; i < values.length; i++) {
        const row = values[i];
        let obj = {};
        // Basic check to skip completely empty rows
        if (row.join("").trim() === "") continue;

        headers.forEach((header, index) => {
            const internalKey = reverseMap[header] || header;
            obj[internalKey] = row[index];
        });
        data.push(obj);
    }
    return data;
}

// Helper to map a Key Column (like ID) to Row Index (1-based)
// Returns { "KEY_VALUE": ROW_INDEX }
function getRowMap(sheet, keyColumnName) {
    const data = sheet.getDataRange().getValues();
    const headers = data[0];
    const keyIdx = headers.indexOf(keyColumnName);

    if (keyIdx === -1) return {};

    let map = {};
    // Start loop from 1 (skip header)
    for (let i = 1; i < data.length; i++) {
        const key = data[i][keyIdx];
        if (key) {
            map[key] = i + 1; // 1-based index for getRange
        }
    }
    return map;
}

function getColIndex(sheet, colName) {
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const idx = headers.indexOf(colName);
    return idx === -1 ? -1 : idx + 1; // 1-based
}
/**
 * Bulk add materials to the MATERIALS sheet
 */
function bulkAddMaterials(payload) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEETS.MATERIALS);
    const materials = payload.materials;

    if (!materials || !Array.isArray(materials)) {
        return { status: "error", message: "Invalid materials list" };
    }

    const idMap = getRowMap(sheet, FIELD_MAPS.MATERIALS.id);
    const success = [];
    const skipped = [];

    materials.forEach(m => {
        if (idMap[m.id]) {
            skipped.push(m.id);
            return;
        }

        const row = HEADERS.MATERIALS.map(header => {
            const key = Object.keys(FIELD_MAPS.MATERIALS).find(k => FIELD_MAPS.MATERIALS[k] === header);
            return m[key] !== undefined ? m[key] : "";
        });

        sheet.appendRow(row);
        success.push(m.id);
        idMap[m.id] = true;
    });

    return {
        status: "success",
        message: `Successfully added ${success.length} materials. Skipped ${skipped.length} duplicates.`
    };
}

/**
 * Bulk update BOM for multiple products efficiently
 */
function bulkUpdateBOM(payload) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const bomSheet = ss.getSheetByName(SHEETS.BOM);
    const updates = payload.updates; // Array of { sku, recipe: [{materialId, quantity}] }

    if (!updates || !Array.isArray(updates)) {
        return { status: "error", message: "Invalid updates list" };
    }

    const skusToUpdate = updates.map(u => u.sku);

    // 1. Filter out existing rows for these SKUs
    const data = bomSheet.getDataRange().getValues();
    const headers = data[0];
    const skuIdx = headers.indexOf(FIELD_MAPS.BOM.productSku);

    const remainingRows = [headers];
    for (let i = 1; i < data.length; i++) {
        if (!skusToUpdate.includes(data[i][skuIdx])) {
            remainingRows.push(data[i]);
        }
    }

    // Clear and rewrite if needed, but safer to just delete and append if dataset is large.
    // However, for BOM it's usually manageable to rewrite.
    bomSheet.clearContents();
    bomSheet.getRange(1, 1, remainingRows.length, headers.length).setValues(remainingRows);

    // 2. Append new rows
    updates.forEach(update => {
        update.recipe.forEach(item => {
            bomSheet.appendRow([update.sku, item.materialId, item.quantity]);
        });
    });

    return { status: "success", message: `Updated BOM for ${updates.length} products.` };
}
/**
 * Add a single material
 */
function addMaterial(payload) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEETS.MATERIALS);
    const data = payload.material;

    const idMap = getRowMap(sheet, FIELD_MAPS.MATERIALS.id);
    if (idMap[data.id]) {
        return { status: "error", message: "Material ID already exists" };
    }

    const row = HEADERS.MATERIALS.map(header => {
        const key = Object.keys(FIELD_MAPS.MATERIALS).find(k => FIELD_MAPS.MATERIALS[k] === header);
        return data[key] !== undefined ? data[key] : "";
    });

    sheet.appendRow(row);
    return { status: "success", message: "Material added successfully" };
}

/**
 * Update a single material
 */
function updateMaterial(payload) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEETS.MATERIALS);
    const id = payload.id;
    const updates = payload.updates;

    const idMap = getRowMap(sheet, FIELD_MAPS.MATERIALS.id);
    const rowIdx = idMap[id];
    if (!rowIdx) return { status: "error", message: "Material not found" };

    Object.keys(updates).forEach(key => {
        const colName = FIELD_MAPS.MATERIALS[key];
        if (colName) {
            const colIdx = getColIndex(sheet, colName);
            if (colIdx !== -1) {
                sheet.getRange(rowIdx, colIdx).setValue(updates[key]);
            }
        }
    });

    return { status: "success", message: "Material updated successfully" };
}

/**
 * Delete a single material and clean up BOM
 */
function deleteMaterial(payload) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const matSheet = ss.getSheetByName(SHEETS.MATERIALS);
    const bomSheet = ss.getSheetByName(SHEETS.BOM);
    const id = payload.id;

    // 1. Delete from Materials
    const idMap = getRowMap(matSheet, FIELD_MAPS.MATERIALS.id);
    const rowIdx = idMap[id];
    if (rowIdx) {
        matSheet.deleteRow(rowIdx);
    }

    // 2. Delete from BOM
    const data = bomSheet.getDataRange().getValues();
    const headers = data[0];
    const matIdIdx = headers.indexOf(FIELD_MAPS.BOM.materialId);

    if (matIdIdx !== -1) {
        for (let i = data.length - 1; i >= 1; i--) {
            if (data[i][matIdIdx] === id) {
                bomSheet.deleteRow(i + 1);
            }
        }
    }

    return { status: "success", message: "Material and associated BOM entries deleted" };
}

// --- UPLOAD HISTORY MANAGEMENT ---

function getUploadHistory() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEETS.UPLOAD_LOGS);
    if (!sheet) return { status: "success", data: [] };

    // Check if sheet has data
    if (sheet.getLastRow() < 2) return { status: "success", data: [] };

    const range = sheet.getDataRange();
    const values = range.getValues();
    const data = [];

    // Map headers to keys: Batch_ID, File_Name, Time, Total_Rows, Status
    // Our HEADERS.UPLOAD_LOGS = ["Batch_ID", "File_Name", "Time", "Total_Rows", "Status"]

    for (let i = 1; i < values.length; i++) {
        const row = values[i];
        if (row.join("").trim() === "") continue;
        data.push({
            batchId: row[0],
            fileName: row[1],
            timestamp: row[2],
            totalRows: row[3],
            status: row[4]
        });
    }

    // Sort descending by Time
    return {
        status: "success",
        data: data.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    };
}

function revertUpload(payload) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const salesSheet = ss.getSheetByName(SHEETS.SALES_HISTORY);
    const prodSheet = ss.getSheetByName(SHEETS.PRODUCTS);
    const logSheet = ss.getSheetByName(SHEETS.UPLOAD_LOGS);
    const batchId = payload.batchId;

    if (!batchId) return { status: "error", message: "No Batch ID provided" };

    // 1. Mark Log as REVERTED
    const logValues = logSheet.getDataRange().getValues();
    let logRowIndex = -1;
    // Assuming col 0 is Batch_ID
    for (let i = 1; i < logValues.length; i++) {
        if (logValues[i][0] == batchId) {
            logRowIndex = i + 1;
            break;
        }
    }

    if (logRowIndex !== -1) {
        logSheet.getRange(logRowIndex, 5).setValue("REVERTED");
    } else {
        return { status: "error", message: "Batch ID not found in logs" };
    }

    // 2. Find Sales Rows and Revert Stock
    const salesValues = salesSheet.getDataRange().getValues();
    const salesHeaders = salesValues[0];
    const batchIdx = salesHeaders.indexOf("Batch_ID");
    const asinIdx = salesHeaders.indexOf("ASIN");
    const qtyIdx = salesHeaders.indexOf("Số_Lượng");

    if (batchIdx === -1) return { status: "error", message: "Batch_ID column missing in Sales History" };

    const rowsToRevert = [];
    const revertMap = {}; // ASIN -> TotalQty to add back

    // Scan sales history
    for (let i = 1; i < salesValues.length; i++) {
        const row = salesValues[i];
        if (row[batchIdx] === batchId) {
            const currentQty = Number(row[qtyIdx]);
            if (currentQty > 0) { // Only revert if positive quantity
                rowsToRevert.push(i + 1); // 1-based index
                const asin = String(row[asinIdx]).trim().toUpperCase();
                revertMap[asin] = (revertMap[asin] || 0) + currentQty;
            }
        }
    }

    if (rowsToRevert.length === 0) return { status: "error", message: "No active sales records found for this batch (already reverted?)" };

    // 3. Add Back Stock to Products
    const prodValues = prodSheet.getDataRange().getValues();
    const prodHeaders = prodValues[0];
    const pAsinIdx = prodHeaders.indexOf("ASIN");
    const pStockIdx = prodHeaders.indexOf("Tồn_FBA");

    if (pAsinIdx === -1 || pStockIdx === -1) return { status: "error", message: "Product columns not found. Check Headers." };

    const prodAsinMap = {};
    for (let i = 1; i < prodValues.length; i++) {
        const asin = String(prodValues[i][pAsinIdx]).trim().toUpperCase();
        if (asin) prodAsinMap[asin] = i + 1;
    }

    Object.keys(revertMap).forEach(asin => {
        const rowIdx = prodAsinMap[asin];
        const qtyToAdd = revertMap[asin];
        if (rowIdx) {
            const range = prodSheet.getRange(rowIdx, pStockIdx + 1); // 1-based
            const current = Number(range.getValue()) || 0;
            range.setValue(current + qtyToAdd);
        }
    });

    // 4. "Delete" Sales Rows (Set Qty to 0 and Mark Reverted)
    rowsToRevert.forEach(rowIdx => {
        salesSheet.getRange(rowIdx, qtyIdx + 1).setValue(0); // Qty -> 0
        salesSheet.getRange(rowIdx, batchIdx + 1).setValue(batchId + "_REVERTED");

        const noteCol = getColIndex(salesSheet, "Ghi_Chú");
        if (noteCol !== -1) {
            salesSheet.getRange(rowIdx, noteCol).setValue("REVERTED");
        }
    });

    return {
        status: "success",
        message: `Reverted batch ${batchId}. Restored stock for ${Object.keys(revertMap).length} items.`
    };
}
function cleanupJlppData() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    // 1. PRODUCTS
    const pSheet = ss.getSheetByName(SHEETS.PRODUCTS);
    const pData = pSheet.getDataRange().getValues();
    const pHeaders = pData[0];
    const pSkuIdx = pHeaders.indexOf("SKU");

    // Find rows to delete (reverse order)
    for (let i = pData.length - 1; i >= 1; i--) {
        const sku = String(pData[i][pSkuIdx]);
        if (sku.startsWith("JAR_PO_")) {
            pSheet.deleteRow(i + 1);
        }
    }

    // 2. BOM
    const bSheet = ss.getSheetByName(SHEETS.BOM);
    const bData = bSheet.getDataRange().getValues();
    const bHeaders = bData[0];
    const bSkuIdx = bHeaders.indexOf("SKU_SP");

    for (let i = bData.length - 1; i >= 1; i--) {
        const sku = String(bData[i][bSkuIdx]);
        if (sku.startsWith("JAR_PO_")) {
            bSheet.deleteRow(i + 1);
        }
    }

    return { status: "success", message: "Cleaned up old JAR_PO_ data." };
}

/**
 * Add a new supplier
 */
function addSupplier(payload) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEETS.SUPPLIERS);

    // Auto-generate ID if not provided (simple fallback)
    const id = payload.id || `SUP_${new Date().getTime().toString(36).toUpperCase()}`;
    const name = payload.name;
    const contact = payload.contact || "";
    if (!name) return { status: "error", message: "Supplier Name is required" };

    sheet.appendRow([id, name, contact]);

    return {
        status: "success",
        message: "Supplier added successfully",
        supplier: { id, name, contact }
    };
}

/**
 * Batch Produce Items (Finished & WIP)
 */
function batchProduce(payload) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const items = payload.items || []; // [{ sku, qty, status, worker, defectQty, note }]
    const wasteItems = payload.waste || []; // [{ materialId, qty }]

    if ((!items || !items.length) && (!wasteItems || !wasteItems.length)) {
        return { status: "error", message: "No items or waste to produce" };
    }

    const matSheet = ss.getSheetByName(SHEETS.MATERIALS);
    const prodSheet = ss.getSheetByName(SHEETS.PRODUCTS);
    const bomSheet = ss.getSheetByName(SHEETS.BOM);
    const logSheet = ss.getSheetByName(SHEETS.LOGS);

    // 1. Prepare Data Maps
    const bomData = getSheetData(bomSheet, FIELD_MAPS.BOM);
    const matIdMap = getRowMap(matSheet, FIELD_MAPS.MATERIALS.id);
    const prodIdMap = getRowMap(prodSheet, FIELD_MAPS.PRODUCTS.sku);

    // 2. Calculate Total Material Needs
    const totalNeeds = {}; // { matId: totalQty }

    for (let item of items) {
        const recipe = bomData.filter(r => r.productSku === item.sku);
        if (recipe.length === 0) return { status: "error", message: `BOM not found for ${item.sku}` };

        const totalRun = Number(item.qty) + (Number(item.defectQty) || 0);

        recipe.forEach(r => {
            const required = Number(r.quantity) * totalRun;
            totalNeeds[r.materialId] = (totalNeeds[r.materialId] || 0) + required;
        });
    }

    // 3. Validate Stock Availability
    for (let matId in totalNeeds) {
        const rowIdx = matIdMap[matId];
        if (!rowIdx) return { status: "error", message: `Material ${matId} not found in database.` };

        const stockRange = matSheet.getRange(rowIdx, getColIndex(matSheet, FIELD_MAPS.MATERIALS.stock));
        const currentStock = Number(stockRange.getValue());

        if (currentStock < totalNeeds[matId]) {
            return {
                status: "error",
                message: `Not enough ${matId}. Need ${totalNeeds[matId]}, Have ${currentStock}`
            };
        }
    }

    // 4. EXECUTE: Deduct Materials
    for (let matId in totalNeeds) {
        const rowIdx = matIdMap[matId];
        const stockRange = matSheet.getRange(rowIdx, getColIndex(matSheet, FIELD_MAPS.MATERIALS.stock));
        const currentStock = Number(stockRange.getValue());
        stockRange.setValue(currentStock - totalNeeds[matId]);
    }

    // 5. EXECUTE: Add Product Stock (ONLY for FINISHED) & Update Labor Cost
    let processedCount = 0;
    const timestamp = new Date().toISOString();
    const txnId = "BATCH-" + Date.now();

    items.forEach(item => {
        // Log Header: [Time, TxnId, Action, User, Target, Change, Note]
        // Status: 'FINISHED' or 'WIP'
        const isFinished = item.status === 'FINISHED';
        const qty = Number(item.qty);
        const laborCost = Number(item.laborCost || 0);

        // Update Product Stock if Finished
        if (isFinished) {
            const prodRow = prodIdMap[item.sku];
            if (prodRow) {
                // Stock Update
                const prodStockRange = prodSheet.getRange(prodRow, getColIndex(prodSheet, FIELD_MAPS.PRODUCTS.localStock));
                const currentProd = Number(prodStockRange.getValue());
                prodStockRange.setValue(currentProd + qty);

                // Labor Cost Update (Unit Cost)
                if (laborCost > 0 && qty > 0) {
                    const unitLabor = laborCost / qty;
                    const laborCol = getColIndex(prodSheet, FIELD_MAPS.PRODUCTS.costLabor);
                    if (laborCol !== -1) {
                        // We update the Master Data with the latest batch's labor cost
                        // Or should we average it? Usually simple rewrite is accepted for tracking latest cost.
                        prodSheet.getRange(prodRow, laborCol).setValue(unitLabor);
                    }
                }
            }
        }

        // Add Log
        logSheet.appendRow([
            timestamp,
            txnId,
            isFinished ? "PROD_FINISH" : "PROD_WIP",
            item.worker || "Unknown",
            item.sku,
            qty,
            `${isFinished ? 'Finished' : 'WIP (Materials Deducted)'}. Defect: ${item.defectQty || 0}. Labor: ${laborCost}`
        ]);
        processedCount++;
    });

    // Log Waste Items (if any)
    wasteItems.forEach(w => {
        if (w.qty > 0) {
            logSheet.appendRow([
                timestamp,
                txnId,
                "MATERIAL_WASTE",
                items[0]?.worker || "Unknown", // Use worker from first item or default
                w.materialId,
                w.qty,
                "Extra Material Defect/Waste reported during batch"
            ]);
        }
    });

    return {
        status: "success",
        message: `Processed batch of ${processedCount} items. Inventory & Labor Cost updated.`,
        txnId
    };
}

/**
 * Finish WIP Item (Convert WIP -> Finished)
 * Does NOT deduct materials. DOES add stock.
 */
function finishWip(payload) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const prodSheet = ss.getSheetByName(SHEETS.PRODUCTS);
    const logSheet = ss.getSheetByName(SHEETS.LOGS);

    // Payload: { originalTxnId, sku, qty, worker }
    // OR just simple input if we trust the frontend: { sku, qty, worker }

    const sku = payload.sku;
    const qty = Number(payload.qty);
    const worker = payload.worker || "Unknown";

    if (!sku || qty <= 0) return { status: "error", message: "Invalid parameters" };

    // 1. Add Stock
    const prodIdMap = getRowMap(prodSheet, FIELD_MAPS.PRODUCTS.sku);
    const prodRow = prodIdMap[sku];

    if (!prodRow) return { status: "error", message: "Product not found: " + sku };

    const prodStockRange = prodSheet.getRange(prodRow, getColIndex(prodSheet, FIELD_MAPS.PRODUCTS.localStock));
    const currentProd = Number(prodStockRange.getValue());
    prodStockRange.setValue(currentProd + qty);

    // 2. Log Transaction
    const timestamp = new Date().toISOString();
    const txnId = "FINISH-" + Date.now();

    logSheet.appendRow([
        timestamp,
        txnId,
        "PROD_FINISH_WIP",
        worker,
        sku,
        qty,
        "Converted WIP to Finished (Materials already deducted)"
    ]);

    return {
        status: "success",
        message: `Finished ${qty} units of ${sku}. Stock updated.`
    };
}

/**
 * Record Marketing Spend (Ad Cost)
 * Upsert by Date (if date exists, update amount).
 */
function recordMarketingSpend(payload) {
    // payload: { date: "YYYY-MM-DD", amount: 123.45, type: "SP/SB", note: "" }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEETS.MARKETING_SPEND);

    if (!sheet) return { status: "error", message: "Initial Setup Required (Run setupDatabase)" };

    const dateStr = payload.date;
    const amount = Number(payload.amount);

    if (!dateStr || isNaN(amount)) return { status: "error", message: "Invalid Data" };

    // 1. Check if date already exists
    const data = sheet.getDataRange().getValues(); // Header + Data
    const dateCol = getColIndex(sheet, "Date");

    let rowToUpdate = -1;

    // Iterate from row 1 (exclude header)
    for (let i = 1; i < data.length; i++) {
        const rowDate = new Date(data[i][dateCol - 1]); // index in array is col-1
        // Simple string comparison for standard YYYY-MM-DD
        const inputDate = new Date(dateStr);

        if (rowDate.toISOString().split("T")[0] === inputDate.toISOString().split("T")[0]) {
            rowToUpdate = i + 1; // 1-based index
            break;
        }
    }

    const now = new Date().toISOString();

    if (rowToUpdate !== -1) {
        // UPDATE existing
        const amountCol = getColIndex(sheet, "Amount");
        const noteCol = getColIndex(sheet, "Note");
        const tsCol = getColIndex(sheet, "Timestamp");

        sheet.getRange(rowToUpdate, amountCol).setValue(amount);
        sheet.getRange(rowToUpdate, noteCol).setValue(payload.note || "");
        sheet.getRange(rowToUpdate, tsCol).setValue(now);

        return { status: "success", message: `Updated ad spend for ${dateStr}` };

    } else {
        // APPEND new
        sheet.appendRow([
            dateStr,
            amount,
            payload.type || "General",
            payload.note || "",
            now
        ]);
        return { status: "success", message: `Recorded ad spend for ${dateStr}` };
    }
}
