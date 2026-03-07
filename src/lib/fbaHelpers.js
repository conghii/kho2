// src/lib/fbaHelpers.js

export function getFbaDaysOfSupply(product) {
    const { fbaStock = 0, dailySales7d = 0 } = product;

    // Case 1: Out of stock, not selling
    if (dailySales7d === 0 && fbaStock === 0) {
        return { display: "Hết hàng", color: "red", sortPriority: 0 };
    }

    // Case 2: In stock, but not selling yet (e.g., new product just arrived)
    if (dailySales7d === 0 && fbaStock > 0) {
        return { display: fbaStock + " cái", color: "blue", sublabel: "Chờ bán", sortPriority: 3 };
    }

    // Case 3: Normal calculations
    const days = Math.floor(fbaStock / dailySales7d);

    if (days < 7) {
        return { display: days + " ngày", color: "red", sortPriority: 1 };
    }
    if (days < 30) {
        return { display: days + " ngày", color: "amber", sortPriority: 2 };
    }

    return { display: days + " ngày", color: "green", sortPriority: 4 };
}

export function calculateShipSuggestion(product, seasonMultiplier = 1.0, targetDays = 60) {
    const { fbaStock = 0, localStock = 0, dailySales7d = 0 } = product;

    // Rule 1: Can't recommend if we don't have local stock
    if (localStock <= 0) {
        return { qty: 0, reason: "Kho local trống", actionable: false };
    }

    // Rule 2: Cannot accurately calculate without sales data
    if (dailySales7d === 0) {
        // Fallback: if FBA is empty but we have local stock, suggest sending a starter batch
        if (fbaStock === 0 && localStock > 0) {
            const defaultShipQty = Math.min(localStock, 50); // Send up to 50 to prime the pump
            return {
                qty: defaultShipQty,
                reason: "Gửi lô đầu tiên để bắt đầu bán",
                actionable: true,
                isEstimate: true
            };
        }
        return { qty: 0, reason: "Chờ dữ liệu bán hàng", actionable: false };
    }

    // Rule 3: Normal Calculation
    const adjustedDailySales = dailySales7d * seasonMultiplier;
    const targetQty = Math.ceil(adjustedDailySales * targetDays);
    const neededQty = targetQty - fbaStock;

    // Only ship what we have available
    const finalSuggestedQty = Math.min(Math.max(0, neededQty), localStock);

    return {
        qty: finalSuggestedQty,
        reason: finalSuggestedQty > 0 ? `Bổ sung cho ${targetDays} ngày` : "FBA đủ hàng",
        actionable: finalSuggestedQty > 0,
        isEstimate: false
    };
}
