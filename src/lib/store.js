import { create } from 'zustand';
import { MOCK_INVENTORY, MOCK_PRODUCTS, MOCK_SUPPLIERS } from './constants';
import * as api from '../services/api';
import { getDriveDirectLink } from './utils';

export const useStore = create((set, get) => ({
    inventory: MOCK_INVENTORY,
    products: MOCK_PRODUCTS.map(p => ({
        ...p,
        localStock: 0,
        fbaStock: 0,
        velocity: 0,
        inbound: 0,
        wip: 0
    })),
    suppliers: MOCK_SUPPLIERS,
    logs: [],
    purchaseOrders: [],
    productionPlans: [],
    fbaShipments: [],
    salesHistory: [],
    uploadHistory: [],

    isLoading: false,
    lastSync: null,

    // --- UI Settings ---
    fontSize: localStorage.getItem("SETTINGS_FONT_SIZE") || "16px",
    setFontSize: (size) => {
        localStorage.setItem("SETTINGS_FONT_SIZE", size);
        set({ fontSize: size });
    },

    // --- Production (BATCH) ---
    commitProductionBatch: async (items) => {
        set({ isLoading: true });
        try {
            // Optimistic update (deduct materials immediately for preview?)
            // For safety, let's wait for server response then reload data or manually adjust

            const res = await api.batchProduce(items);
            if (res.status === 'success') {
                // Refresh Data to ensure sync
                await get().loadInitialData();
                return res;
            } else {
                throw new Error(res.message);
            }
        } catch (err) {
            console.error("Batch Production Failed:", err);
            throw err;
        } finally {
            set({ isLoading: false });
        }
    },

    // --- Actions ---
    loadInitialData: async () => {
        set({ isLoading: true, error: null });
        try {
            const result = await api.loadInitialData();
            if (result.status === 'success') {
                const { materials, products, bom, suppliers, purchaseOrders, fbaShipments, salesHistory, amazonSalesHistory, logs } = result.data;
                console.log(`[Store] Loaded Data: Products=${products?.length}, BOM=${bom?.length}, Materials=${materials?.length}, AmazonSales=${amazonSalesHistory?.length}`);

                // Merge BOM into products
                const enrichedProducts = products.map(p => ({
                    ...p,
                    recipe: bom.filter(b => b.productSku === p.sku)
                }));

                // Merge amazonSalesHistory into salesHistory (normalize 'units' -> 'qty')
                const normalizedAmazonSales = (amazonSalesHistory || []).map(r => ({
                    date: r.date,
                    asin: r.asin,
                    sku: r.sku,
                    qty: r.units || 0,
                    note: 'Amazon CSV'
                }));
                const mergedSalesHistory = [...(salesHistory || []), ...normalizedAmazonSales];

                set({
                    inventory: materials.map(m => ({ ...m, imageUrl: getDriveDirectLink(m.imageUrl) })),
                    products: enrichedProducts.map(p => ({ ...p, imageUrl: getDriveDirectLink(p.imageUrl) })),
                    suppliers,
                    purchaseOrders,
                    fbaShipments,
                    salesHistory: mergedSalesHistory,
                    logs: logs || [],
                    lastSync: new Date().toISOString()
                });
            } else {
                throw new Error(result.message || "Failed to load initial data");
            }
        } catch (err) {
            console.error("Load Initial Data Failed:", err);
            set({ error: err.message, lastSync: null });
        } finally {
            set({ isLoading: false });
        }
    },

    // NEW: Sync with GAS
    syncData: async () => {
        set({ isLoading: true });
        try {
            const response = await api.loadInitialData();
            if (response.status === "success") {
                const { materials, products, bom, suppliers, purchaseOrders, fbaShipments, salesHistory, amazonSalesHistory } = response.data;

                // Merge BOM into products
                const enrichedProducts = products.map(p => ({
                    ...p,
                    recipe: bom.filter(b => b.productSku === p.sku)
                }));

                // Merge amazonSalesHistory into salesHistory
                const normalizedAmazonSales = (amazonSalesHistory || []).map(r => ({
                    date: r.date,
                    asin: r.asin,
                    sku: r.sku,
                    qty: r.units || 0,
                    note: 'Amazon CSV'
                }));
                const mergedSalesHistory = [...(salesHistory || []), ...normalizedAmazonSales];

                set({
                    inventory: materials.map(m => ({ ...m, imageUrl: getDriveDirectLink(m.imageUrl) })),
                    products: enrichedProducts.map(p => ({ ...p, imageUrl: getDriveDirectLink(p.imageUrl) })),
                    suppliers,
                    purchaseOrders,
                    fbaShipments,
                    salesHistory: mergedSalesHistory,
                    lastSync: new Date().toISOString()
                });
            }
        } catch (err) {
            console.error("Sync Failed:", err);
        } finally {
            set({ isLoading: false });
        }
    },

    // Actions
    createPO: async (po) => {
        set({ isLoading: true });
        try {
            // Map PO data for backend API
            const poData = {
                po_id: po.id,
                supplier_id: po.supplier,
                total_cost: po.items.reduce((sum, item) => sum + (Number(item.price || 0) * Number(item.orderedQty || 0)), 0),
                items: po.items.map(item => ({
                    id: item.materialId,
                    qty: item.orderedQty,
                    cost: item.price
                }))
            };

            const res = await api.createPurchaseOrder(poData);
            if (res.status === "success") {
                set(state => ({ purchaseOrders: [po, ...state.purchaseOrders] }));
            }
            return res;
        } catch (err) {
            console.error("Create PO Failed:", err);
            throw err;
        } finally {
            set({ isLoading: false });
        }
    },

    updatePO: (id, updates) => {
        set(state => ({
            purchaseOrders: state.purchaseOrders.map(po =>
                po.id === id ? { ...po, ...updates } : po
            )
        }));
    },

    updatePOStatus: (id, status, receivedData = null) => {
        set(state => {
            const po = state.purchaseOrders.find(p => p.id === id);
            if (!po) return state;

            let newInventory = state.inventory;

            // Logic: If Completed, update actual stock
            if (status === 'COMPLETED' && receivedData) {
                // receivedData: { items: [{ materialId, receivedQty }], date }
                const receivedItems = receivedData.items;

                newInventory = state.inventory.map(invItem => {
                    const incomingItem = receivedItems.find(i => i.materialId === invItem.id);
                    if (incomingItem && incomingItem.receivedQty > 0) {
                        return { ...invItem, stock: invItem.stock + Number(incomingItem.receivedQty) };
                    }
                    return invItem;
                });

                // Also log the transaction
                const newLog = {
                    id: Date.now(),
                    timestamp: receivedData.date || new Date().toISOString(),
                    type: 'IMPORT',
                    items: receivedItems.map(i => ({ materialId: i.materialId, qty: i.receivedQty, note: `PO: ${id}` })),
                    reason: `PO Received: ${id}`,
                    staff: 'Staff User',
                };
                console.log("Saving PO Receipt to Log...", newLog);
            }

            const updatedPO = {
                ...po,
                status: status,
                // If received data provided, update items with receivedQty
                items: receivedData ? po.items.map(item => {
                    const recItem = receivedData.items.find(ri => ri.materialId === item.materialId);
                    return recItem ? { ...item, receivedQty: recItem.receivedQty } : item;
                }) : po.items,
                receivedDate: receivedData ? receivedData.date : po.receivedDate
            };

            return {
                purchaseOrders: state.purchaseOrders.map(p => p.id === id ? updatedPO : p),
                inventory: newInventory
            };
        });
    },

    // NEW: Unified Receive PO Items Action
    receivePOItems: async (poId, receivedItems, markAsComplete) => {
        set({ isLoading: true });
        try {
            // For real backend: const res = await api.receivePOItems(poId, receivedItems, markAsComplete);

            set(state => {
                const po = state.purchaseOrders.find(p => p.id === poId);
                if (!po) return state;

                // 1. Update Inventory for received items
                const newInventory = state.inventory.map(invItem => {
                    const incoming = receivedItems.find(i => i.materialId === invItem.id);
                    if (incoming && incoming.receivedQty > 0) {
                        return { ...invItem, stock: invItem.stock + incoming.receivedQty };
                    }
                    return invItem;
                });

                // 2. Update PO items with newly received quantities cumulatively
                const updatedItems = po.items.map(item => {
                    const incoming = receivedItems.find(i => i.materialId === item.materialId);
                    if (incoming) {
                        return {
                            ...item,
                            receivedQty: (item.receivedQty || 0) + incoming.receivedQty
                        };
                    }
                    return item;
                });

                // 3. Determine if ALL items are fully received
                const allReceived = updatedItems.every(i => i.receivedQty >= i.orderedQty);
                const newStatus = (allReceived || markAsComplete) ? 'COMPLETED' : 'ORDERED'; // Could use 'PARTIAL' if you prefer, but sticking with ORDERED for now or PARTIAL if we design it.
                // We'll use 'COMPLETED' or 'PARTIAL' (but 'PARTIAL' is not strictly in STATUS_Styles, we'll map ORDERED as active, but we can just leave it as ORDERED, or change it). Let's use ORDERED if not complete. Wait, the spec says "Đang nhận: amber badge (partial delivery)". Let's use 'PARTIAL' and add it to STATUS_Styles later!
                const finalStatus = (allReceived || markAsComplete) ? 'COMPLETED' : (updatedItems.some(i => i.receivedQty > 0) ? 'PARTIAL' : 'ORDERED');

                // 4. Log transaction
                const newLog = {
                    id: Date.now(),
                    timestamp: new Date().toISOString(),
                    type: 'IMPORT',
                    items: receivedItems.map(i => ({ materialId: i.materialId, qty: i.receivedQty, note: `PO Receipt: ${poId}` })),
                    reason: `PO Received: ${poId}`,
                    staff: 'Staff User',
                    totalQty: receivedItems.reduce((acc, curr) => acc + curr.receivedQty, 0)
                };

                return {
                    inventory: newInventory,
                    purchaseOrders: state.purchaseOrders.map(p =>
                        p.id === poId ? {
                            ...p,
                            status: finalStatus,
                            items: updatedItems,
                            receivedDate: (allReceived || markAsComplete) ? new Date().toISOString().split('T')[0] : p.receivedDate
                        } : p
                    ),
                    logs: [newLog, ...state.logs]
                };
            });

            return { status: "success" };
        } catch (err) {
            console.error("Receive PO Failed:", err);
            throw err;
        } finally {
            set({ isLoading: false });
        }
    },

    addProductionLog: (logEntry) => {
        // logEntry: { date, productSku, quantity, rejectQty, planId (optional) }
        const { productSku, quantity, rejectQty = 0, planId } = logEntry;
        const totalConsumed = Number(quantity) + Number(rejectQty);

        const product = get().products.find(p => p.sku === productSku);

        if (!product) return;

        set(state => {
            // 1. Deduct Materials (Good + Reject)
            const newInventory = state.inventory.map(item => {
                const recipeItem = product.recipe.find(r => r.materialId === item.id);
                if (recipeItem) {
                    return { ...item, stock: item.stock - (recipeItem.quantity * totalConsumed) };
                }
                return item;
            });

            // 2. Increase Finished Goods Stock (Good Only)
            const newProducts = state.products.map(p => {
                if (p.sku === productSku) {
                    return { ...p, localStock: (p.localStock || 0) + quantity };
                }
                return p;
            });

            // 3. Update Plan Progress if logged against a Plan
            let newProductionPlans = state.productionPlans;
            if (planId) {
                newProductionPlans = state.productionPlans.map(p => {
                    if (p.id === planId) {
                        const newProduced = (p.producedQty || 0) + quantity;
                        const newStatus = newProduced >= p.targetQty ? 'COMPLETED' : 'IN_PROGRESS';
                        // WIP is remaining target
                        return { ...p, producedQty: newProduced, status: newStatus };
                    }
                    return p;
                });
            }

            const newLog = {
                id: Date.now(),
                timestamp: new Date().toISOString(),
                type: 'PRODUCTION',
                ...logEntry,
                rejectQty: Number(rejectQty)
            };

            console.log("Saving to Google Sheets...", newLog);

            return {
                inventory: newInventory,
                products: newProducts,
                productionPlans: newProductionPlans,
                logs: [newLog, ...state.logs]
            };
        });
    },

    addInventoryItem: async (material) => {
        set({ isLoading: true });
        try {
            const res = await api.createMaterial(material);
            if (res.status === "success") {
                set(state => ({ inventory: [...state.inventory, material] }));
            }
            return res;
        } catch (err) {
            console.error("Add Material Failed:", err);
            return { status: "error", message: err.message };
        } finally {
            set({ isLoading: false });
        }
    },

    updateInventoryItem: async (id, updates) => {
        set({ isLoading: true });
        try {
            const res = await api.syncInventoryUpdate(id, updates);
            if (res.status === "success") {
                set(state => ({
                    inventory: state.inventory.map(item =>
                        item.id === id ? { ...item, ...updates } : item
                    )
                }));
            }
            return res;
        } catch (err) {
            console.error("Update Material Failed:", err);
            return { status: "error", message: err.message };
        } finally {
            set({ isLoading: false });
        }
    },

    deleteInventoryItem: async (id) => {
        set({ isLoading: true });
        try {
            const res = await api.deleteMaterialApi(id);
            if (res.status === "success") {
                set(state => ({
                    inventory: state.inventory.filter(item => item.id !== id),
                    // Also clean up recipes in products
                    products: state.products.map(p => ({
                        ...p,
                        recipe: p.recipe ? p.recipe.filter(r => r.materialId !== id) : []
                    }))
                }));
            }
            return res;
        } catch (err) {
            console.error("Delete Material Failed:", err);
            return { status: "error", message: err.message };
        } finally {
            set({ isLoading: false });
        }
    },

    updateStock: async (materialId, newStock) => {
        return await get().updateInventoryItem(materialId, { stock: newStock });
    },

    addProduct: async (product) => {
        set({ isLoading: true });
        try {
            await api.createProduct(product);
            set(state => ({ products: [...state.products, { ...product, imageUrl: getDriveDirectLink(product.imageUrl), recipe: [] }] }));
        } catch (err) {
            console.error("Add Product Failed:", err);
        } finally {
            set({ isLoading: false });
        }
    },

    updateProduct: async (sku, updates) => {
        // Optimistic UI Update
        set(state => ({
            products: state.products.map(p => p.sku === sku ? { ...p, ...updates, imageUrl: updates.imageUrl ? getDriveDirectLink(updates.imageUrl) : p.imageUrl } : p)
        }));

        // Backend Sync
        try {
            await api.syncProductUpdate(sku, updates);
        } catch (err) {
            console.error("Sync Failed:", err);
            // Revert on fail? For now just log
        }
    },

    deleteProduct: async (sku) => {
        set({ isLoading: true });
        try {
            await api.deleteProduct(sku);
            set(state => ({
                products: state.products.filter(p => p.sku !== sku),
                fbaShipments: state.fbaShipments.map(s => ({
                    ...s,
                    items: s.items ? s.items.filter(i => i.sku !== sku) : []
                }))
            }));
        } catch (err) {
            console.error("Delete Failed:", err);
        } finally {
            set({ isLoading: false });
        }
    },

    updateProductBOM: async (sku, recipe) => {
        set({ isLoading: true });
        try {
            const res = await api.syncBOM(sku, recipe);
            if (res.status === "success") {
                set(state => ({
                    products: state.products.map(p => p.sku === sku ? { ...p, recipe } : p)
                }));
            }
            return res;
        } catch (err) {
            console.error("Update BOM Failed:", err);
            return { status: "error", message: err.message };
        } finally {
            set({ isLoading: false });
        }
    },

    addSupplier: async (supplier) => {
        set({ isLoading: true });
        try {
            const res = await api.addSupplier(supplier);
            if (res.status === 'success') {
                set(state => ({ suppliers: [...state.suppliers, res.supplier] }));
                return res;
            } else {
                throw new Error(res.message);
            }
        } catch (err) {
            console.error("Add Supplier Failed:", err);
            throw err;
        } finally {
            set({ isLoading: false });
        }
    },

    adjustStock: (adjustment) => {
        // adjustment: { type: 'IMPORT' | 'EXPORT', items: [{ materialId, qty, note }], reason, date, staff }
        set(state => {
            const { type, items, reason, date, staff } = adjustment;

            // 1. Update Inventory Stock
            const newInventory = state.inventory.map(invItem => {
                const incomingItem = items.find(i => i.materialId === invItem.id);
                if (incomingItem) {
                    const change = type === 'IMPORT' ? Number(incomingItem.qty) : -Number(incomingItem.qty);
                    return { ...invItem, stock: invItem.stock + change };
                }
                return invItem;
            });

            // 2. Create Transaction Log
            const newLog = {
                id: Date.now(),
                timestamp: date || new Date().toISOString(),
                type: type, // 'IMPORT' or 'EXPORT'
                items: items, // [{ materialId, qty, note }]
                reason: reason || '',
                staff: staff || 'Unknown',
                totalItems: items.length,
                totalQty: items.reduce((acc, curr) => acc + Number(curr.qty), 0)
            };

            console.log("Saving Adjustment to Google Sheets...", newLog);

            return {
                inventory: newInventory,
                logs: [newLog, ...state.logs]
            };
        });
    },

    // --- FBA Shipments ---
    fbaShipments: [],

    createFBAShipment: (shipment) => {
        set(state => ({ fbaShipments: [shipment, ...state.fbaShipments] }));
    },

    updateFBAShipment: (id, updates) => {
        set(state => ({
            fbaShipments: state.fbaShipments.map(s => s.id === id ? { ...s, ...updates } : s)
        }));
    },

    // Move stock from Local -> Inbound
    shipFBAShipment: (id) => {
        set(state => {
            const shipment = state.fbaShipments.find(s => s.id === id);
            if (!shipment) return state;

            // 1. Deduct from Local 'localStock' and add to 'inbound'
            const newProducts = state.products.map(p => {
                const itemInShipment = shipment.items.find(i => i.sku === p.sku || i.productId === p.id); // Check sku or productId
                if (itemInShipment) {
                    return {
                        ...p,
                        localStock: Math.max(0, (p.localStock || 0) - itemInShipment.qty),
                        inbound: (p.inbound || 0) + itemInShipment.qty
                    };
                }
                return p;
            });

            // 2. We should also log this transaction
            const newLog = {
                id: Date.now(),
                timestamp: new Date().toISOString(),
                type: 'FBA_OUTBOUND',
                items: shipment.items,
                reason: `Shipped FBA: ${shipment.name || shipment.id}`,
                staff: 'Staff User', // Placeholder for actual user session
                totalQty: shipment.items.reduce((acc, curr) => acc + curr.qty, 0)
            };

            return {
                products: newProducts,
                fbaShipments: state.fbaShipments.map(s =>
                    s.id === id ? { ...s, status: 'shipped', shippedDate: new Date().toISOString() } : s
                ),
                logs: [newLog, ...state.logs]
            };
        });
    },

    // Move stock from Inbound -> FBAStock (Receiving)
    receiveFBAShipment: (id, receivedItems) => {
        set(state => {
            const shipment = state.fbaShipments.find(s => s.id === id);
            if (!shipment) return state;

            // 1. Deduct from 'inbound' and add to 'fbaStock'
            const newProducts = state.products.map(p => {
                const itemRec = receivedItems.find(i => i.sku === p.sku || i.productId === p.id);
                if (itemRec) {
                    return {
                        ...p,
                        inbound: Math.max(0, (p.inbound || 0) - itemRec.qty), // Assuming full receipt removes from inbound
                        fbaStock: (p.fbaStock || 0) + (itemRec.receivedQty || itemRec.qty)
                    };
                }
                return p;
            });

            return {
                products: newProducts,
                fbaShipments: state.fbaShipments.map(s =>
                    s.id === id ? { ...s, status: 'closed', items: receivedItems } : s
                )
            };
        });
    },

    finishWip: async (logId, sku, qty, worker) => {
        set({ isLoading: true });
        try {
            const res = await api.finishWip(logId, sku, qty, worker);
            if (res.status === 'success') {
                await get().loadInitialData(); // Refresh logs and stock
                return res;
            } else {
                throw new Error(res.message);
            }
        } catch (err) {
            console.error("Finish WIP Failed:", err);
            throw err;
        } finally {
            set({ isLoading: false });
        }
    },

    // --- Production Planning ---
    createPlan: (plan) => {
        set(state => ({ productionPlans: [plan, ...state.productionPlans] }));
    },

    updatePlan: (id, updates) => {
        set(state => ({
            productionPlans: state.productionPlans.map(p => p.id === id ? { ...p, ...updates } : p)
        }));
    },

    // Process Amazon Sales Upload
    processAmazonSales: async (orders, fileName = "Unknown File") => {
        set({ isLoading: true });
        const result = {
            totalOrders: orders.length,
            updatedSKUs: [],
            errors: []
        };

        try {
            // Send to Backend
            const res = await api.recordAmazonSales(orders, fileName);

            if (res.status === "success") {
                const now = new Date().toISOString();

                // Refresh History after upload
                try {
                    const historyRes = await api.getUploadHistory();
                    if (historyRes.status === "success") {
                        set({ uploadHistory: historyRes.data });
                    }
                } catch (e) { console.warn("Failed to refresh history after upload", e); }

                set(state => {
                    const newProducts = state.products.map(p => {
                        const cleanProductAsin = String(p.asin || "").trim().toUpperCase();
                        // Match by ASIN if present in report, otherwise fallback to SKU if present
                        const order = orders.find(o =>
                            (o.asin && String(o.asin || "").trim().toUpperCase() === cleanProductAsin) ||
                            (o.sku && String(o.sku || "").trim() === p.sku)
                        );
                        if (order) {
                            result.updatedSKUs.push(p.sku);
                            return {
                                ...p,
                                fbaStock: (p.fbaStock || 0) - Number(order.qty),
                                lastSalesUpdate: now
                            };
                        }
                        return p;
                    });

                    const newSalesHistory = [
                        ...orders.map(o => ({
                            date: o.date || now,
                            asin: o.asin,
                            sku: o.sku,
                            qty: o.qty,
                            revenue: o.revenue || 0,
                            note: "Amazon Upload"
                        })),
                        ...state.salesHistory
                    ];

                    return {
                        products: newProducts,
                        salesHistory: newSalesHistory
                    };
                });
                return { status: "success", result };
            }
            return res;
        } catch (err) {
            console.error("Sales Process Failed:", err);
            return { status: "error", message: err.message };
        } finally {
            set({ isLoading: false });
        }
    },

    fetchUploadHistory: async () => {
        set({ isLoading: true });
        try {
            const res = await api.getUploadHistory();
            if (res.status === "success") {
                set({ uploadHistory: res.data });
            }
            return res;
        } catch (err) {
            console.error("Fetch History Failed:", err);
            return { status: "error", message: err.message };
        } finally {
            set({ isLoading: false });
        }
    },

    // Update FBA Inventory from uploaded file (overwrite fbaStock by ASIN match)
    updateFbaInventory: async (inventoryData) => {
        // inventoryData: [{ asin, qty }]
        const result = { matched: 0, unmatched: [], total: inventoryData.length, synced: false };

        // 1. Optimistic local update first
        const matchedProducts = [];
        set(state => {
            const newProducts = state.products.map(p => {
                const cleanAsin = String(p.asin || "").trim().toUpperCase();
                if (!cleanAsin) return p;

                const match = inventoryData.find(d =>
                    String(d.asin || "").trim().toUpperCase() === cleanAsin
                );
                if (match) {
                    result.matched++;
                    matchedProducts.push({ sku: p.sku, fbaStock: Number(match.qty) || 0 });
                    return { ...p, fbaStock: Number(match.qty) || 0 };
                }
                return p;
            });

            // Find unmatched ASINs from the upload
            const knownAsins = new Set(state.products.map(p => String(p.asin || "").trim().toUpperCase()).filter(Boolean));
            inventoryData.forEach(d => {
                const a = String(d.asin || "").trim().toUpperCase();
                if (a && !knownAsins.has(a)) {
                    result.unmatched.push(a);
                }
            });

            return { products: newProducts };
        });

        // 2. Sync to Google Sheets — ONE single batch request (not 120 individual calls)
        if (matchedProducts.length > 0) {
            console.log(`🔄 Syncing ${matchedProducts.length} FBA stock updates in ONE batch request...`);
            try {
                const res = await api.updateFbaInventory(matchedProducts);
                result.synced = res.status === 'success';
                console.log(`✅ FBA batch sync result:`, res.status, res.message || '');
            } catch (err) {
                console.error('❌ FBA batch sync failed:', err.message);
            }
        }

        return result;
    },

    revertSalesBatch: async (batchId) => {
        set({ isLoading: true });
        try {
            const res = await api.revertUpload(batchId);
            if (res.status === "success") {
                await get().fetchUploadHistory();
                get().syncData();
            }
            return res;
        } catch (err) {
            console.error("Revert Failed:", err);
            return { status: "error", message: err.message };
        } finally {
            set({ isLoading: false });
        }
    }
}));
