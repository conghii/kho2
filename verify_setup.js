const API_URL = "https://script.google.com/macros/s/AKfycbwZNG2ZTiAEUbWiqazc7ZAKwK-Wfvtvh4ZpxAZwSfn-wiNzYxYVEfx_JQyEb1U0zGEA/exec";

async function verify() {
    console.log("Verifying setup...");
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({ action: "GET_INIT_DATA" })
        });
        const result = await response.json();
        if (result.status === "success") {
            console.log(`Materials count: ${result.data.materials.length}`);
            console.log(`BOM count: ${result.data.bom.length}`);
            console.log(`Products count: ${result.data.products.length}`);

            if (result.data.materials.length > 0 && result.data.bom.length > 0) {
                console.log("Setup VERIFIED successfully.");
            } else {
                console.log("Setup failed: counts are zero.");
            }
        } else {
            console.error("Fetch failed:", result.message);
        }
    } catch (err) {
        console.error("Verify failed:", err.message);
    }
}

verify();
