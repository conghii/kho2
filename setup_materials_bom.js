// import fs from 'fs'; // Removed dependency

const API_URL = "https://script.google.com/macros/s/AKfycbzQS4K7uo5YnJ7yEX2T-vHjXKfQOFhMKK1IUVAgYoXZsjcz7Ygu20oDVDl8BS6pkheP/exec";

const productsData = [
    { "Name": "Pickle Positive Jar", "ASIN": "B0DTQ34TKQ" },
    { "Name": "Dumpster Fire Jar", "ASIN": "B0F8VVLWR7" },
    { "Name": "Coffee Jar", "ASIN": "B0F6SGJJKC" },
    { "Name": "Frog Positive Jar", "ASIN": "B0FG82664Z" },
    { "Name": "Highland Cow Jar", "ASIN": "B0FNDB47ZT" },
    { "Name": "Pickle Daughter", "ASIN": "B0F7R4J6YV" },
    { "Name": "Poo Jar", "ASIN": "B0F2SX1Z1S" },
    { "Name": "Dad Jokes Jar", "ASIN": "B0F9DZJMCP" },
    { "Name": "Pumpkin Jar", "ASIN": "B0FNWXD5L7" },
    { "Name": "Chick Jar", "ASIN": "B0FF142B6P" },
    { "Name": "Elephant for Women Jar", "ASIN": "B0FBRH62DK" },
    { "Name": "Elephant Cards Jar For Mom Jar", "ASIN": "B0FH1NM5MD" },
    { "Name": "Turtle Cards Jar", "ASIN": "B0F9XVNNHS" },
    { "Name": "Bible Verse Jar", "ASIN": "B0FCR6W6SB" },
    { "Name": "Penguin Cards Jar", "ASIN": "B0FG1DPTNV" },
    { "Name": "Ice Cream Jar", "ASIN": "B0F9P96MYN" },
    { "Name": "Unicorn Jar", "ASIN": "B0FNDB77XS" },
    { "Name": "Goose Jar", "ASIN": "B0FNMFBFSR" },
    { "Name": "Basketball Jar", "ASIN": "B0FNN5CZCB" },
    { "Name": "Duck Cards Jar", "ASIN": "B0F8Q9V99K" },
    { "Name": "Donut Cards Jar", "ASIN": "B0FD9J6CH5" },
    { "Name": "Taco Cards Jar", "ASIN": "B0FD9JVBL2" },
    { "Name": "Mushroom Jar", "ASIN": "B0FNWHP547" },
    { "Name": "Bee Cards Jar", "ASIN": "B0F8Q9RG5B" },
    { "Name": "Dinosaur Jar", "ASIN": "B0FNMFP4HG" },
    { "Name": "Penguin Couple Jar", "ASIN": "B0F8Q9BKD2" },
    { "Name": "Nuggest Card Jar", "ASIN": "B0FF18YN95" },
    { "Name": "Pickle Cards For Mom", "ASIN": "B0F3N1FCW8" },
    { "Name": "Pickle Positive for Dog Lover", "ASIN": "B0F8VZV5TL" },
    { "Name": "Potato Cards Jar", "ASIN": "B0DTTV5YBM" },
    { "Name": "Sunflower Cards Jar", "ASIN": "B0FBG95Z1Z" },
    { "Name": "Axolotl Cards Jar", "ASIN": "B0FFN2X94Q" },
    { "Name": "Elephent Woman", "ASIN": "B0FC6PJX62" },
    { "Name": "Avocado Jar", "ASIN": "B0FQVGPNDC" },
    { "Name": "Flamingo Jar", "ASIN": "B0FQV1LDXH" },
    { "Name": "Cat Jar", "ASIN": "B0FQTQ3JYH" },
    { "Name": "Sloth Jar", "ASIN": "B0FQTQ1SZB" },
    { "Name": "Latte Jar", "ASIN": "B0FQMRMB8J" },
    { "Name": "Panda Jar", "ASIN": "B0FQMP7FPT" },
    { "Name": "Bat Jar", "ASIN": "B0FQMDKWM4" },
    { "Name": "Ghost Jar", "ASIN": "B0FQB9XNW1" },
    { "Name": "Gnome Jar", "ASIN": "B0FP7SSFQ6" },
    { "Name": "Elephant Blue Jar", "ASIN": "B0FNWZLD21" },
    { "Name": "Dumpling Jar", "ASIN": "B0FNRHNDYN" },
    { "Name": "Octopus Jar", "ASIN": "B0FNN6VX6S" },
    { "Name": "Cactus Jar", "ASIN": "B0FMRBGD7K" },
    { "Name": "Pickle Crochet Jar", "ASIN": "B0FKY3P58B" },
    { "Name": "Pickle Dad", "ASIN": "B0F898TCNJ" },
    { "Name": "Sunflower Cards Jar 2", "ASIN": "B0DZ1NXRJ8" },
    { "Name": "Game Controller Jar", "ASIN": "B0FRN161YM" },
    { "Name": "Owl Jar", "ASIN": "B0FRRTCVQW" },
    { "Name": "Tulip Jar", "ASIN": "B0FRMXWGM2" },
    { "Name": "Dragon Jar", "ASIN": "B0FRLVQZPR" },
    { "Name": "Giraffe Jar", "ASIN": "B0FQTPGT2L" },
    { "Name": "Volleyball Jar", "ASIN": "B0FQB8V8CF" },
    { "Name": "Lion Cards Jar", "ASIN": "B0F9XWPJ2B" },
    { "Name": "Otter Jar", "ASIN": "B0FNRJM9B2" },
    { "Name": "Dragonfly Jar", "ASIN": "B0FV8M2RY2" },
    { "Name": "Butterfly Jar", "ASIN": "B0FV79L9KT" },
    { "Name": "Llama Jar", "ASIN": "B0FTSLP4VX" },
    { "Name": "Seal Jar", "ASIN": "B0FTSM276C" },
    { "Name": "Baseball Jar", "ASIN": "B0FTSCDWY4" },
    { "Name": "Football Jar", "ASIN": "B0FTMCP2HF" },
    { "Name": "Tennis Jar", "ASIN": "B0FTM8B77W" },
    { "Name": "Apple Jar", "ASIN": "B0FNWZH8VV" },
    { "Name": "Capybara Jar", "ASIN": "B0FG813DY1" },
    { "Name": "Sunshine Jar", "ASIN": "B0FQMYS76N" },
    { "Name": "Messages For Cancer Jar", "ASIN": "B0FC6NT2M6" },
    { "Name": "Long Distance Relationship Gift", "ASIN": "B0FNX14WLT" },
    { "Name": "Pickle For Teen Boy Jar", "ASIN": "B0F8VVJCK7" },
    { "Name": "Raccoon Jar", "ASIN": "B0FP4QW58L" },
    { "Name": "Horse Jar", "ASIN": "B0FWZCW6JQ" },
    { "Name": "Santa Jar", "ASIN": "B0FWZ6S6VW" },
    { "Name": "Snowman Jar", "ASIN": "B0FWZD8QMP" },
    { "Name": "Gingerbread Jar", "ASIN": "B0FWZ6T251" },
    { "Name": "Stocking Jar", "ASIN": "B0FWZ9YZGC" },
    { "Name": "Sunflower for Mom Jar", "ASIN": "B0FWZ8GD4M" },
    { "Name": "Cat for Christmas Jar", "ASIN": "B0FX43TS6D" },
    { "Name": "Dachshund Jar", "ASIN": "B0FWZCLKW1" },
    { "Name": "Soccer Jar", "ASIN": "B0FX4PKDZF" },
    { "Name": "Softbal Jar", "ASIN": "B0FX472PKD" },
    { "Name": "Pickleball Jar", "ASIN": "B0FX46KY2N" },
    { "Name": "Bigfoot Jar", "ASIN": "B0FQMF3JRS" },
    { "Name": "Donkey Jar", "ASIN": "B0FY6H51NH" },
    { "Name": "Highland Cow for Christmas Jar", "ASIN": "B0FY67RNKT" },
    { "Name": "Gnome for Christmas Jar", "ASIN": "B0FY643JP9" },
    { "Name": "Moose Jar", "ASIN": "B0FY5PLF9F" },
    { "Name": "Goat Jar", "ASIN": "B0FY68Z9Z3" },
    { "Name": "Pups Jar", "ASIN": "B0FY64SVPN" },
    { "Name": "Squirrel Jar", "ASIN": "B0FXWV4WTX" }
];

function slugify(name) {
    return name
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '_')
        .replace(/^-+|-+$/g, '');
}

async function setup() {
    console.log("Preparing data...");

    // Generate Products List with new SKU
    const products = productsData.map(p => ({
        name: p.Name,
        sku: slugify(p.Name),
        asin: p.ASIN
    }));

    console.log(`Processing ${products.length} products.`);

    // 1. Define Common Materials
    const commonMaterials = [
        { id: "LO_JAR_250ML", name: "Lọ nhựa 250ml (Chung)", type: "Bao bì", unit: "Cái", stock: 0, incoming: 0, minStock: 100 },
        { id: "BOX_COMMON", name: "Hộp giấy chung", type: "Bao bì", unit: "Cái", stock: 0, incoming: 0, minStock: 100 },
        { id: "THIEP_COMMON", name: "Thiệp cảm ơn chung", type: "Phụ kiện", unit: "Tấm", stock: 0, incoming: 0, minStock: 100 }
    ];

    const allMaterials = [...commonMaterials];
    const bomUpdates = [];

    // 2. Generate Specific Materials for each product
    products.forEach(p => {
        // No more prefix stripping needed as SKU is already clean
        const productPrefix = p.sku;

        const specificMaterials = [
            { id: `CARD_60_${productPrefix}`, name: `Bộ 60 Card: ${p.name}`, type: "Bộ card", unit: "Bộ", stock: 0, incoming: 0, minStock: 20 },
            { id: `DAN_NAP_${productPrefix}`, name: `Tem dán nắp: ${p.name}`, type: "Tem nhãn", unit: "Cái", stock: 0, incoming: 0, minStock: 50 },
            { id: `DAN_THAN_${productPrefix}`, name: `Tem dán lọ: ${p.name}`, type: "Tem nhãn", unit: "Cái", stock: 0, incoming: 0, minStock: 50 }
        ];

        allMaterials.push(...specificMaterials);

        // 3. Define BOM for this product
        bomUpdates.push({
            sku: p.sku,
            recipe: [
                { materialId: "LO_JAR_250ML", quantity: 1 },
                { materialId: "BOX_COMMON", quantity: 1 },
                { materialId: "THIEP_COMMON", quantity: 1 }, // Corrected ID
                { materialId: `CARD_60_${productPrefix}`, quantity: 1 },
                { materialId: `DAN_NAP_${productPrefix}`, quantity: 1 },
                { materialId: `DAN_THAN_${productPrefix}`, quantity: 1 }
            ]
        });
    });

    console.log(`Prepared ${allMaterials.length} materials total.`);
    console.log(`Prepared BOM for ${bomUpdates.length} products.`);

    // 4. Push Materials
    console.log("Pushing Materials...");
    const matRes = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: "BULK_ADD_MATERIALS", materials: allMaterials })
    });
    const matText = await matRes.text();
    console.log("Materials Response status:", matRes.status);
    console.log("Materials Result (first 100 chars):", matText.slice(0, 100));

    // 5. Push BOM Updates
    console.log("Pushing BOM Updates...");
    const bomRes = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: "BULK_UPDATE_BOM", updates: bomUpdates })
    });
    const bomText = await bomRes.text();
    console.log("BOM Response status:", bomRes.status);
    console.log("BOM Result (first 100 chars):", bomText.slice(0, 100));
}

setup();
