const API_URL = "https://script.google.com/macros/s/AKfycbzQS4K7uo5YnJ7yEX2T-vHjXKfQOFhMKK1IUVAgYoXZsjcz7Ygu20oDVDl8BS6pkheP/exec";

async function testRecordSales() {
    console.log("Testing RECORD_SALES...");
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({ action: "RECORD_SALES", orders: [] })
        });
        const result = await response.json();
        console.log("Result:", result);
    } catch (err) {
        console.error("Fetch failed:", err.message);
    }
}

testRecordSales();
