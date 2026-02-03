import fs from 'fs';

const API_URL = "https://script.google.com/macros/s/AKfycbyTzWV3KcfAcKaljA3WlFIQaomYoNlFB32vJejl67m2HTkn01haNzJ3tGdl9wljOP6O/exec";

async function dumpData() {
    console.log("Fetching full data dump...");
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({ action: "GET_INIT_DATA" })
        });
        const result = await response.json();
        fs.writeFileSync('data_dump.json', JSON.stringify(result.data, null, 2));
        console.log("Data dumped to data_dump.json");
    } catch (err) {
        console.error("Dump failed:", err.message);
    }
}

dumpData();
