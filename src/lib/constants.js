export const MOCK_INVENTORY = [
    {
        id: "MAT_JAR_250",
        name: "Lọ Nhựa 250ml",
        type: "common",
        stock: 1200,
        allocated: 200,
        incoming: 500,
        unit: "cái",
        cost: 2000,
        imageUrl: "https://placehold.co/50",
        supplier: "Công ty Nhựa ABC",
        designLink: null,
        minStock: 200,
        binLocation: "A1-05",
        leadTime: 3
    },
    {
        id: "MAT_CARD_PICKLE",
        name: "Thẻ Pickle (Positive)",
        type: "specific",
        stock: 5000,
        allocated: 0,
        incoming: 0,
        unit: "cái",
        cost: 500,
        imageUrl: "https://placehold.co/50",
        supplier: "In Ấn XYZ",
        designLink: "https://drive.google.com/drive/u/0/folders/example",
        minStock: 1000,
        binLocation: "B2-01",
        leadTime: 5
    },
    {
        id: "MAT_BOX_PICKLE",
        name: "Hộp Pickle",
        type: "specific",
        stock: 50,
        allocated: 10,
        incoming: 100,
        unit: "cái",
        cost: 3000,
        imageUrl: "https://placehold.co/50",
        supplier: "Bao Bì 123",
        designLink: "https://dropbox.com/example",
        minStock: 100,
        binLocation: "C1-12",
        leadTime: 7
    },
    {
        id: "MAT_STICKER_LID_PICKLE",
        name: "Tem Nắp Pickle",
        type: "specific",
        stock: 600,
        allocated: 0,
        incoming: 2000,
        unit: "cái",
        cost: 200,
        imageUrl: "https://placehold.co/50",
        supplier: "In Tem Nhanh",
        designLink: null,
        minStock: 100,
        binLocation: "S-05",
        leadTime: 2
    },
    {
        id: "MAT_CARD_CAT",
        name: "Thẻ Mèo (Cat Jar)",
        type: "specific",
        stock: 2000,
        allocated: 0,
        incoming: 0,
        unit: "cái",
        cost: 500,
        imageUrl: "https://placehold.co/50",
        supplier: "In Ấn XYZ",
        designLink: "https://drive.google.com/drive/u/0/folders/cat",
        minStock: 500,
        binLocation: "B2-02",
        leadTime: 5
    },
];

export const MOCK_PRODUCTS = [
    {
        sku: "PJ_PICKLE",
        name: "Lọ Positive Pickle",
        asin: "B0CLS7Q9L2",
        retailPrice: 19.99,
        imageUrl: "https://placehold.co/100",
        recipe: [
            { materialId: "MAT_JAR_250", quantity: 1 },
            { materialId: "MAT_CARD_PICKLE", quantity: 60 },
            { materialId: "MAT_BOX_PICKLE", quantity: 1 },
            { materialId: "MAT_STICKER_LID_PICKLE", quantity: 1 },
        ]
    },
    {
        sku: "PJ_CAT",
        name: "Lọ Positive Cat",
        asin: "B0D123ABC",
        retailPrice: 24.99,
        imageUrl: "https://placehold.co/100",
        recipe: [
            { materialId: "MAT_JAR_250", quantity: 1 },
            { materialId: "MAT_CARD_CAT", quantity: 50 },
        ]
    }
];

export const MOCK_SUPPLIERS = [
    {
        id: "SUP_ABC",
        name: "Công ty Nhựa ABC",
        contact: "0901234567 - Anh A",
        email: "sales@nhuaabc.com",
        mainMaterial: "Lọ Nhựa",
        category: "Packaging",
        rating: 4.5,
        paymentTerms: "Net 30",
        taxId: "0101234567"
    },
    {
        id: "SUP_XYZ",
        name: "In Ấn XYZ",
        contact: "0987654321 - Chị B",
        email: "sales@printxyz.com",
        mainMaterial: "Thẻ in",
        category: "Printing",
        rating: 3.8,
        paymentTerms: "COD",
        taxId: "0209876543"
    },
    {
        id: "SUP_BAOBI",
        name: "Bao Bì 123",
        contact: "0243999888",
        email: "contact@box123.vn",
        mainMaterial: "Hộp Carton",
        category: "Packaging",
        rating: 5.0,
        paymentTerms: "Net 45",
        taxId: "0305556667"
    }
];
