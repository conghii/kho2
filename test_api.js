const API_URL = "https://script.google.com/macros/s/AKfycbzQGxYv6m7E18AAJEiJY5edRuLgV445HDL1hif15vOAGYXnUqYUBWdPyzIN2P7oLhy3/exec";

async function testConnectivity() {
    console.log("Testing GET_INIT_DATA...");
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({ action: "GET_INIT_DATA" })
        });
        const result = await response.json();
        console.log("Result status:", result.status);
        if (result.status === "success") {
            console.log("Keys returned:", Object.keys(result.data));
        } else {
            console.log("Error result:", result);
        }
    } catch (err) {
        console.error("Fetch failed:", err.message);
    }
}

testConnectivity();
