const API_URL = "https://script.google.com/macros/s/AKfycbyTR-yelwyberNWU1MBJC6NOXlpQlS6029Prc_b71ryl8LLm8rULO46HstT14sP2sJO/exec";

async function test() {
    console.log("Testing RECORD_SALES with 1 item...");
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: "RECORD_SALES",
                orders: [{ asin: "B0DTQ34TKQ", sku: "pickle_positive_jar", qty: 5, date: "2026-03-01", revenue: 50 }],
                fileName: "test_manual.csv"
            })
        });
        const text = await response.text();
        console.log("Response text:", text);
    } catch(e) { console.error(e); }
}
test();
