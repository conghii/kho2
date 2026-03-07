/**
 * poHelpers.js
 * Contains business logic for generating Purchase Order suggestions based on current inventory,
 * bill of materials (BOM), and already open POs.
 */

/**
 * Generates an array of suggested material purchases.
 * 
 * @param {Array} inventory - The current list of materials with `stock` and optionally `reorderPoint`.
 * @param {Array} purchaseOrders - The list of all purchase orders.
 * @param {Array} products - The list of products (to calculate affected BOMs).
 * @param {Array} logs - History logs to estimate consumption.
 * @returns {Array} Array of suggestions sorted by severity.
 */
export function getPurchaseSuggestions(inventory, purchaseOrders, products, logs = []) {
    // 1. Find Open POs (DRAFT, ORDERED, PARTIAL)
    const openPOs = purchaseOrders.filter(po => po.status !== 'COMPLETED' && po.status !== 'CANCELLED');

    // Default reorder point logic if not explicitly set
    const getReorderPoint = (mat) => mat.reorderPoint || mat.safetyStock || 50;

    // Helper: Find how many products use this material
    const getAffectedProductCount = (materialId) => {
        return products.filter(p => p.recipe && p.recipe.some(r => r.materialId === materialId)).length;
    };

    // Process materials
    return inventory
        .filter(m => m.stock <= getReorderPoint(m)) // Only those below their threshold
        .map(m => {
            // Find if there is an existing PO for this material
            let existingPO = null;
            let onOrder = 0;

            for (const po of openPOs) {
                const itemInPO = po.items.find(item => item.materialId === m.id);
                if (itemInPO) {
                    existingPO = po;
                    // Count remaining quantity to be received
                    onOrder += (itemInPO.orderedQty - (itemInPO.receivedQty || 0));
                }
            }

            // Estimate Consumption (simplified: normally would read from last 30d logs)
            // For now, default to 30 days supply logic if we lack strict historical logs.
            // Let's assume an arbitrary burn rate if we have no logs, or calculate.
            // Here we use a safe default target.
            const targetStock = getReorderPoint(m) * 2; // e.g. target is 2x the safety stock
            const suggestedQty = Math.max(0, Math.ceil(targetStock - m.stock - onOrder));

            // Determine Severity
            let severity = 'warning';
            if (m.stock <= 0) {
                if (existingPO) {
                    severity = 'ordered'; // Critical but handled
                } else {
                    severity = 'critical'; // Emergency
                }
            }

            return {
                ...m,
                existingPO, // Full PO object reference
                onOrder,
                suggestedQty: suggestedQty || 500, // Fallback non-zero suggestion
                affectedProducts: getAffectedProductCount(m.id),
                severity
            };
        })
        .sort((a, b) => {
            // Sort: Critical -> Warning -> Ordered
            const order = { critical: 0, warning: 1, ordered: 2 };
            if (a.severity !== b.severity) {
                return order[a.severity] - order[b.severity];
            }
            // Secondary sort: Max affected products
            return b.affectedProducts - a.affectedProducts;
        });
}
