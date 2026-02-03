const API_URL = "https://script.google.com/macros/s/AKfycbyvMfTOsqwdky-IcAithzS1f35a5w3OYlN2sUoVNvw_zOIo57QYbPVxJMkWtF5dCgdu/exec";

async function testMiddle() {
    console.log("Testing ADD_SUPPLIER...");
    try {
        const payload = {
            action: "ADD_SUPPLIER",
            name: "Test Supplier " + Date.now(),
            contact: "0123456789"
        };

        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload)
        });

        const text = await response.text();
        console.log("Response Raw:", text);
        try {
            console.log("Response JSON:", JSON.parse(text));
        } catch (e) { }

    } catch (e) { console.error(e); }
}
testMiddle();
