import fs from 'fs';

const API_URL = "https://script.google.com/macros/s/AKfycbzQGxYv6m7E18AAJEiJY5edRuLgV445HDL1hif15vOAGYXnUqYUBWdPyzIN2P7oLhy3/exec";

// 1. Load Data
const rawData = fs.readFileSync('./amazon_inventory.json', 'utf8');
const amazonData = JSON.parse(rawData); // [{ sku, asin, qty }]

// Helper
async function postToSheet(action, payload = {}) {
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({ action, ...payload })
        });
        return await response.json();
    } catch (err) {
        return { status: "error", message: err.message };
    }
}

async function sync() {
    console.log("1. Fetching current products...");
    const initRes = await postToSheet("GET_INIT_DATA");
    if (initRes.status !== "success") {
        console.error("Failed to get init data:", initRes);
        return;
    }

    const currentProducts = initRes.data.products; // [{ sku, fbaStock, ... }]
    const currentSkuMap = new Map(currentProducts.map(p => [String(p.sku).trim(), p]));

    const newProducts = [];
    const stockUpdates = [];

    console.log(`2. Comparing ${amazonData.length} Amazon items with ${currentProducts.length} existing products...`);

    amazonData.forEach(item => {
        const sku = String(item.sku).trim();
        const qty = parseInt(item.qty) || 0;

        if (!sku) return;

        if (currentSkuMap.has(sku)) {
            // Check if update needed
            const existing = currentSkuMap.get(sku);
            const currentStock = parseInt(existing.fbaStock) || 0;
            if (currentStock !== qty) {
                stockUpdates.push({ sku, qty });
            }
        } else {
            // New Product
            newProducts.push({
                sku: sku,
                name: sku, // Use SKU as name since name is missing
                asin: item.asin,
                fbaStock: qty,
                imageUrl: "",
                category: "Amazon Import",
                price: 0,
                cost: 0,
                localStock: 0,
                inbound: 0
            });
        }
    });

    console.log(`--- Analysis ---`);
    console.log(`New Products to Add: ${newProducts.length}`);
    console.log(`Products to Update Stock: ${stockUpdates.length}`);

    // 3. Execute Additions
    if (newProducts.length > 0) {
        console.log("3. Adding new products...");
        // Split into chunks of 50 to avoid payload limits
        const chunkSize = 50;
        for (let i = 0; i < newProducts.length; i += chunkSize) {
            const chunk = newProducts.slice(i, i + chunkSize);
            console.log(`   Adding chunk ${i / chunkSize + 1}... (${chunk.length} items)`);
            const res = await postToSheet("BULK_ADD_PRODUCTS", { products: chunk });
            console.log(`   Result: ${res.status} - ${res.message || ''}`);
        }
    }

    // 4. Execute Updates
    if (stockUpdates.length > 0) {
        console.log("4. Updating stock levels...");
        // Sequential updates to avoid rate limiting
        for (let i = 0; i < stockUpdates.length; i++) {
            const up = stockUpdates[i];
            console.log(`   [${i + 1}/${stockUpdates.length}] Updating ${up.sku} to ${up.qty}...`);
            const res = await postToSheet("UPDATE_PRODUCT", {
                sku: up.sku,
                updates: { fbaStock: up.qty }
            });
            if (res.status !== 'success') {
                console.warn(`   Failed to update ${up.sku}: ${res.message}`);
            }
            // Small delay
            await new Promise(r => setTimeout(r, 200));
        }
    }

    console.log("Done!");
}

sync();
