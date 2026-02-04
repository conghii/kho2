import { useStore } from "../lib/store";
import { useState, useMemo, useEffect, useRef } from "react";
import { Calculator, CheckCircle, AlertTriangle, ArrowRight, User, Calendar, RotateCcw, Trash2, Package, XCircle, ClipboardCheck, ListPlus, Hammer, History, Info, Search, ChevronDown, Check, Trash } from "lucide-react";
import { cn } from "../lib/utils";

export default function Production() {
    // Store Data
    const { products, inventory, logs = [], commitProductionBatch, finishWip } = useStore();

    // UI State
    const [activeTab, setActiveTab] = useState('NEW'); // 'NEW' (Queue) | 'WIP' (Finish)
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [successMsg, setSuccessMsg] = useState("");

    // --- TAB 1: NEW PRODUCTION (QUEUE) ---
    const [queue, setQueue] = useState([]);
    const [extraWaste, setExtraWaste] = useState({}); // { materialId: qty }

    // Form Input
    const [selectedSku, setSelectedSku] = useState("");
    const [quantity, setQuantity] = useState(0);
    const [defectQty, setDefectQty] = useState(0);
    const [status, setStatus] = useState('FINISHED'); // 'FINISHED' | 'WIP'

    // Helpers
    const selectedProduct = useMemo(() => products.find(p => p.sku === selectedSku), [products, selectedSku]);

    const handleAddToQueue = () => {
        if (!selectedProduct || quantity <= 0) return;

        const newItem = {
            id: Date.now(),
            sku: selectedSku,
            name: selectedProduct.name,
            qty: quantity,
            defectQty: defectQty,
            status: status
        };

        setQueue([...queue, newItem]);

        // Reset Form
        setQuantity(0);
        setDefectQty(0);
        setStatus('FINISHED');
    };

    const handleRemoveFromQueue = (id) => {
        setQueue(queue.filter(i => i.id !== id));
    };

    const handleConfirmBatch = async () => {
        if (queue.length === 0 && Object.keys(extraWaste).length === 0) return;

        setIsSubmitting(true);
        try {
            // Convert extraWaste to array
            const wasteArray = Object.keys(extraWaste).map(mid => ({
                materialId: mid,
                qty: extraWaste[mid]
            })).filter(w => w.qty > 0);

            const res = await commitProductionBatch(queue, wasteArray);

            if (res.status === 'success') {
                setSuccessMsg(`✅ Batch Confirmed: ${res.txnId}`);
                setQueue([]);
                setExtraWaste({});
                setTimeout(() => setSuccessMsg(""), 3000);
            } else {
                alert("Error: " + res.message);
            }
        } catch (err) {
            console.error(err);
            alert("Batch Failed");
        } finally {
            setIsSubmitting(false);
        }
    };

    // Aggregate Materials for Queue + Current Input
    const aggregateMaterials = useMemo(() => {
        const totals = {}; // {matId: {name, unit, required, stock, waste} }

        // Helper to add to totals
        const addToTotals = (sku, qty) => {
            const prod = products.find(p => p.sku === sku);
            if (!prod || !prod.recipe) return;

            prod.recipe.forEach(r => {
                if (!r.materialId) return; // Skip invalid recipe items

                const mat = inventory.find(m => m.id === r.materialId);
                const matName = mat ? mat.name : r.materialId;
                const matUnit = mat ? mat.unit : '';
                const stock = mat ? mat.stock : 0;

                if (!totals[r.materialId]) {
                    totals[r.materialId] = { name: matName, unit: matUnit, required: 0, stock: stock, waste: 0, materialId: r.materialId };
                }
                totals[r.materialId].required += (r.quantity * qty);
            });
        };

        // 1. Queue Items
        queue.forEach(item => addToTotals(item.sku, item.qty + (item.defectQty || 0)));

        // 2. Current Input
        if (selectedProduct && (quantity > 0 || defectQty > 0)) {
            addToTotals(selectedSku, quantity + defectQty);
        }

        // 3. Merge Waste & Ensure Waste-Only Items Appear
        Object.keys(extraWaste).forEach(matId => {
            if (!matId || matId === 'undefined' || matId === 'null') return; // Skip invalid keys

            if (!totals[matId]) {
                const mat = inventory.find(m => m.id === matId);
                if (mat) {
                    totals[matId] = { name: mat.name, unit: mat.unit, required: 0, stock: mat.stock, waste: 0, materialId: matId };
                } else {
                    // Filter out if really unknown/undefined
                    return;
                }
            }
            totals[matId].waste = extraWaste[matId] || 0;
        });

        return Object.values(totals).map(t => {
            const totalNeed = t.required + (t.waste || 0); // Need = BOM Required + Manual Waste
            return {
                ...t,
                totalNeed,
                missing: Math.max(0, totalNeed - t.stock),
                isEnough: t.stock >= totalNeed
            };
        });
    }, [queue, selectedSku, quantity, defectQty, products, inventory, extraWaste]);

    const canProduceBatch = aggregateMaterials.every(m => m.isEnough);


    // --- TAB 2: FINISH WIP ---
    const wipLogs = useMemo(() => {
        return logs.filter(l => l.action === "PROD_WIP" || (l.note && l.note.includes("WIP")));
    }, [logs]);

    const handleFinishWip = async (log) => {
        if (!confirm(`Confirm finishing ${log.change} units of ${log.targetId}? Stock will increase.`)) return;

        setIsSubmitting(true);
        try {
            const marker = logs[0]?.user || "Unknown"; // Basic user tracking
            const res = await finishWip(log.id, log.targetId, log.change, marker);
            if (res.status === 'success') {
                setSuccessMsg(`✅ Finished WIP: ${log.targetId}`);
                setTimeout(() => setSuccessMsg(""), 3000);
            }
        } catch (err) {
            alert("Failed to finish WIP");
        } finally {
            setIsSubmitting(false);
        }
    };


    return (
        <div className="space-y-6 h-full flex flex-col">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Smart Assembly Station</h1>
                <p className="text-gray-500">Advanced Batch Production & WIP Management</p>
            </div>

            {/* TAB NAV */}
            <div className="flex space-x-1 bg-gray-100 p-1 rounded-xl w-fit">
                <button
                    onClick={() => setActiveTab('NEW')}
                    className={cn(
                        "px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2",
                        activeTab === 'NEW' ? "bg-white text-blue-600 shadow-sm" : "text-gray-500 hover:text-gray-900"
                    )}
                >
                    <ListPlus className="w-4 h-4" /> New Production (Queue)
                </button>
                <button
                    onClick={() => setActiveTab('WIP')}
                    className={cn(
                        "px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 relative",
                        activeTab === 'WIP' ? "bg-white text-orange-600 shadow-sm" : "text-gray-500 hover:text-gray-900"
                    )}
                >
                    <Hammer className="w-4 h-4" /> Finish WIP
                    {wipLogs.length > 0 && (
                        <span className="bg-orange-500 text-white text-[10px] px-1.5 py-0.5 rounded-full absolute -top-1 -right-1">
                            {wipLogs.length}
                        </span>
                    )}
                </button>
            </div>

            {/* TAB CONTENT */}
            {activeTab === 'NEW' ? (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full auto-rows-min md:auto-rows-auto">
                    {/* LEFT: Input & Queue (2/3) */}
                    <div className="lg:col-span-2 space-y-6 flex flex-col h-full">

                        {/* ZONE A: INPUT */}
                        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 lg:p-5 space-y-4">
                            <h3 className="font-bold text-gray-800 border-b pb-2 text-sm lg:text-base">1. Add to Queue</h3>

                            <div className="flex flex-col md:flex-row gap-4 lg:gap-6">
                                {/* Left: Form Inputs */}
                                <div className="flex-1 space-y-4">
                                    <div className="flex flex-col gap-4">
                                        {/* Product Select (Searchable) */}
                                        <div className="relative z-20 w-full">
                                            <label className="text-xs font-bold text-gray-500 uppercase block mb-1">Product</label>
                                            <ProductSelect
                                                products={products}
                                                value={selectedSku}
                                                onChange={setSelectedSku}
                                            />
                                        </div>

                                        {/* Qty & Defect & Status */}
                                        <div className="flex gap-4">
                                            <div className="w-1/3">
                                                <label className="text-[10px] lg:text-xs font-bold text-gray-500 uppercase block mb-1">Quantity</label>
                                                <input
                                                    type="number"
                                                    className="w-full p-2 lg:p-2.5 bg-gray-50 border border-gray-200 rounded-lg font-bold outline-none focus:border-blue-500 text-center text-sm"
                                                    value={quantity}
                                                    onChange={e => setQuantity(Number(e.target.value))}
                                                />
                                            </div>
                                            <div className="w-1/3">
                                                <label className="text-[10px] lg:text-xs font-bold text-gray-500 uppercase block mb-1">Defect (Hỏng)</label>
                                                <input
                                                    type="number"
                                                    className="w-full p-2 lg:p-2.5 bg-red-50 border border-red-100 rounded-lg font-bold outline-none focus:border-red-500 text-center text-red-600 text-sm"
                                                    value={defectQty}
                                                    onChange={e => setDefectQty(Number(e.target.value))}
                                                />
                                            </div>
                                            <div className="w-1/3">
                                                <label className="text-[10px] lg:text-xs font-bold text-gray-500 uppercase block mb-1">Status</label>
                                                <div className="flex bg-gray-100 rounded-lg p-1">
                                                    <button
                                                        onClick={() => setStatus('FINISHED')}
                                                        className={cn("flex-1 text-[10px] lg:text-xs font-bold py-1.5 rounded-md transition-all", status === 'FINISHED' ? "bg-white text-green-700 shadow-sm" : "text-gray-500")}
                                                    >Fin</button>
                                                    <button
                                                        onClick={() => setStatus('WIP')}
                                                        className={cn("flex-1 text-[10px] lg:text-xs font-bold py-1.5 rounded-md transition-all", status === 'WIP' ? "bg-white text-orange-600 shadow-sm" : "text-gray-500")}
                                                    >WIP</button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <button
                                        onClick={handleAddToQueue}
                                        disabled={!selectedProduct || quantity <= 0}
                                        className="w-full py-2.5 lg:py-3 bg-blue-50 text-blue-600 font-bold rounded-lg hover:bg-blue-100 flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                                    >
                                        <ListPlus className="w-5 h-5" /> Add to Queue
                                    </button>
                                </div>

                                {/* Right: Image Preview */}
                                <div className="hidden md:flex w-48 flex-shrink-0 items-center justify-center bg-gray-50 rounded-lg border border-gray-100 min-h-[120px] p-2">
                                    {selectedProduct ? (
                                        <div className="flex flex-col items-center">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                                src={selectedProduct.imageUrl}
                                                alt={selectedProduct.name}
                                                className="max-w-full max-h-28 object-contain rounded-md mb-2"
                                                onError={(e) => { e.target.onerror = null; e.target.src = "https://via.placeholder.com/150?text=No+Image"; }}
                                            />
                                            <span className="text-[10px] text-gray-500 text-center font-medium line-clamp-2">{selectedProduct.name}</span>
                                        </div>
                                    ) : (
                                        <div className="text-center text-gray-300">
                                            <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-2">
                                                <Package className="w-5 h-5 text-gray-300" />
                                            </div>
                                            <span className="text-[10px]">Select Product</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* ZONE B: QUEUE TABLE */}
                        <div className="bg-white rounded-xl shadow-sm border border-gray-200 flex-1 flex flex-col overflow-hidden min-h-[300px]">
                            <div className="p-3 lg:p-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                                <h3 className="font-bold text-gray-800 flex items-center gap-2 text-sm">
                                    <ListPlus className="w-4 h-4" /> Production Queue
                                    <span className="bg-gray-200 text-gray-700 text-xs px-2 py-0.5 rounded-full">{queue.length}</span>
                                </h3>
                                {queue.length > 0 && (
                                    <button
                                        onClick={() => setQueue([])}
                                        className="text-[10px] lg:text-xs text-red-500 hover:text-red-700 font-medium"
                                    >Clear All</button>
                                )}
                            </div>

                            <div className="overflow-x-auto overflow-y-auto flex-1 p-0">
                                {queue.length === 0 ? (
                                    <div className="h-40 flex items-center justify-center text-gray-400 text-sm italic">
                                        Queue is empty. Add items above.
                                    </div>
                                ) : (
                                    <table className="w-full text-sm text-left table-dense min-w-[500px]">
                                        <thead className="bg-gray-50 text-gray-500 font-bold text-[10px] uppercase sticky top-0">
                                            <tr>
                                                <th className="px-4 py-2">Product</th>
                                                <th className="px-4 py-2 text-center">Qty</th>
                                                <th className="px-4 py-2 text-center">QC</th>
                                                <th className="px-2 py-2">Status</th>
                                                <th className="px-4 py-2 text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {queue.map(item => (
                                                <tr key={item.id} className="hover:bg-gray-50 group">
                                                    <td className="px-4 py-2 font-medium text-gray-900 truncate max-w-[150px] text-xs">{item.name}</td>
                                                    <td className="px-4 py-2 text-center font-bold text-xs">{item.qty}</td>
                                                    <td className="px-4 py-2 text-center font-bold text-red-500 text-xs">
                                                        {item.defectQty > 0 ? `${item.defectQty} ❌` : '-'}
                                                    </td>
                                                    <td className="px-2 py-2">
                                                        <span className={cn(
                                                            "px-2 py-1 rounded-full text-[10px] font-bold",
                                                            item.status === 'FINISHED' ? "bg-green-100 text-green-700" : "bg-orange-100 text-orange-700"
                                                        )}>
                                                            {item.status === 'FINISHED' ? 'Finished' : 'WIP'}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-2 text-right">
                                                        <button
                                                            onClick={() => handleRemoveFromQueue(item.id)}
                                                            className="text-gray-400 hover:text-red-500 p-1 opacity-100 lg:opacity-0 group-hover:opacity-100 transition-opacity"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>

                            {/* FOOTER ACTION */}
                            <div className="p-3 lg:p-4 border-t border-gray-100 bg-gray-50">
                                {successMsg && <div className="mb-2 text-green-600 text-sm font-bold text-center animate-pulse">{successMsg}</div>}
                                <button
                                    onClick={handleConfirmBatch}
                                    disabled={(queue.length === 0 && Object.keys(extraWaste).length === 0) || !canProduceBatch || isSubmitting}
                                    className={cn(
                                        "w-full py-2.5 lg:py-3 rounded-xl font-bold text-base lg:text-lg text-white shadow-lg transition-all flex items-center justify-center gap-2",
                                        (queue.length === 0 && Object.keys(extraWaste).length === 0) || !canProduceBatch
                                            ? "bg-gray-300 cursor-not-allowed shadow-none"
                                            : "bg-green-600 hover:bg-green-700 hover:scale-[1.01] active:scale-[0.99] shadow-green-200"
                                    )}
                                >
                                    {isSubmitting ? "Processing..." : `✅ Confirm Batch`}
                                </button>
                                {!canProduceBatch && (
                                    <p className="text-center text-red-500 text-[10px] mt-2 font-bold">Not enough materials for this batch!</p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* RIGHT: Material Preview (1/3) */}
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col h-full overflow-hidden min-h-[300px]">
                        <div className="p-3 lg:p-4 border-b border-gray-100 bg-gray-50">
                            <h3 className="font-bold text-gray-800 flex items-center gap-2 text-sm">
                                <Calculator className="w-5 h-5 text-gray-500" /> Material Receipt
                            </h3>
                            <p className="text-[10px] text-gray-500 mt-1">Total materials for Queue + Current Input</p>
                        </div>
                        <div className="flex-1 overflow-y-auto p-0">
                            {aggregateMaterials.length === 0 ? (
                                <div className="p-8 text-center text-gray-400 text-sm">Add items or select waste.</div>
                            ) : (
                                <table className="w-full text-sm text-left table-dense">
                                    <thead className="bg-gray-50 text-gray-500 font-bold text-[10px] uppercase sticky top-0">
                                        <tr>
                                            <th className="px-3 py-2">Material</th>
                                            <th className="px-2 py-2 text-right">Need</th>
                                            <th className="px-2 py-2 text-center text-red-500">Waste</th>
                                            <th className="px-2 py-2 text-right">Stock</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {aggregateMaterials.map(mat => (
                                            <tr key={mat.materialId} className={cn(mat.isEnough ? "" : "bg-red-50")}>
                                                <td className="px-3 py-2 font-medium text-gray-700 truncate max-w-[100px] text-xs" title={mat.name}>{mat.name}</td>
                                                <td className="px-2 py-2 text-right font-bold text-gray-900 text-xs">{mat.totalNeed}</td>
                                                <td className="px-2 py-2 text-center">
                                                    <input
                                                        type="number"
                                                        className="w-12 px-1 py-0.5 text-center text-red-600 bg-red-50 border border-red-200 rounded text-[10px] font-bold outline-none focus:ring-1 focus:ring-red-500"
                                                        placeholder="0"
                                                        min="0"
                                                        value={extraWaste[mat.materialId] || ""}
                                                        onChange={(e) => {
                                                            const val = Math.max(0, parseInt(e.target.value) || 0);
                                                            setExtraWaste(prev => ({
                                                                ...prev,
                                                                [mat.materialId]: val
                                                            }));
                                                        }}
                                                    />
                                                </td>
                                                <td className={cn("px-2 py-2 text-right font-medium text-xs", mat.isEnough ? "text-gray-500" : "text-red-600")}>
                                                    {mat.stock}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>
                </div>
            ) : (
                // --- TAB 2: FINISH WIP ---
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 h-full flex flex-col overflow-hidden min-h-[400px]">
                    <div className="p-4 lg:p-5 border-b border-gray-100 bg-orange-50 flex justify-between items-center">
                        <div>
                            <h3 className="font-bold text-orange-900 text-base lg:text-lg flex items-center gap-2">
                                <Hammer className="w-5 h-5" /> Work In Progress (WIP)
                            </h3>
                            <p className="text-orange-700 text-xs lg:text-sm">Resume finished items here. Stock will be added, materials NOT deducted.</p>
                        </div>
                    </div>

                    <div className="flex-1 overflow-x-auto overflow-y-auto p-0">
                        {wipLogs.length === 0 ? (
                            <div className="h-60 flex flex-col items-center justify-center text-gray-400">
                                <CheckCircle className="w-12 h-12 mb-2 text-gray-200" />
                                <p>No WIP items found.</p>
                            </div>
                        ) : (
                            <table className="w-full text-sm text-left table-dense min-w-[600px]">
                                <thead className="bg-gray-50 text-gray-500 font-bold text-[10px] uppercase sticky top-0">
                                    <tr>
                                        <th className="px-4 py-2">Date</th>
                                        <th className="px-4 py-2">Product (SKU)</th>
                                        <th className="px-4 py-2 text-center">Pending Qty</th>
                                        <th className="px-4 py-2">Worker</th>
                                        <th className="px-4 py-2 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {wipLogs.map(log => (
                                        <tr key={log.id} className="hover:bg-orange-50/50 transition-colors">
                                            <td className="px-4 py-2 text-gray-500 whitespace-nowrap text-xs">
                                                {new Date(log.timestamp).toLocaleString('vi-VN')}
                                            </td>
                                            <td className="px-4 py-2 font-bold text-gray-900">
                                                <div className="text-xs">{products.find(p => p.sku === log.targetId)?.name || log.targetId}</div>
                                                <div className="text-[10px] text-gray-400 font-normal">{log.targetId}</div>
                                            </td>
                                            <td className="px-4 py-2 text-center font-bold text-orange-600 text-base">
                                                {log.change}
                                            </td>
                                            <td className="px-4 py-2 text-gray-600 text-xs">
                                                <div className="flex items-center gap-2">
                                                    <User className="w-3 h-3 text-gray-400" /> {log.user}
                                                </div>
                                            </td>
                                            <td className="px-4 py-2 text-right">
                                                <button
                                                    onClick={() => handleFinishWip(log)}
                                                    className="px-3 py-1.5 bg-green-600 text-white font-bold rounded-lg hover:bg-green-700 shadow-sm active:scale-95 transition-all text-[10px] flex items-center gap-2 ml-auto"
                                                >
                                                    <CheckCircle className="w-3 h-3" /> Mark as Finished
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

// --- Helper Components ---

function ProductSelect({ products, value, onChange }) {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState("");
    const inputRef = useRef(null);

    // Filter products
    const filtered = useMemo(() => {
        if (!search) return products;
        const lower = search.toLowerCase();
        return products.filter(p =>
            p.name.toLowerCase().includes(lower) ||
            p.sku.toLowerCase().includes(lower)
        );
    }, [products, search]);

    const selectedProduct = useMemo(() => products.find(p => p.sku === value), [products, value]);

    // Focus input when opened
    useEffect(() => {
        if (isOpen && inputRef.current) {
            inputRef.current.focus();
        }
    }, [isOpen]);

    return (
        <div className="relative">
            {/* Trigger */}
            <div
                className={cn(
                    "w-full p-2 lg:p-2.5 bg-gray-50 border border-gray-200 rounded-lg font-medium cursor-pointer flex justify-between items-center transition-all text-sm",
                    isOpen ? "ring-2 ring-blue-500 border-transparent bg-white" : "hover:border-blue-300"
                )}
                onClick={() => setIsOpen(!isOpen)}
            >
                <div className="flex items-center gap-2 overflow-hidden">
                    {selectedProduct && selectedProduct.imageUrl && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                            src={selectedProduct.imageUrl}
                            alt=""
                            className="w-6 h-6 lg:w-8 lg:h-8 rounded bg-white border border-gray-100 object-cover flex-shrink-0"
                            onError={(e) => { e.target.style.display = 'none'; }}
                        />
                    )}
                    <span className="truncate" style={{ color: value ? "#111827" : "#9ca3af" }}>
                        {selectedProduct ? selectedProduct.name : "-- Select Product --"}
                    </span>
                </div>
                <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />
            </div>

            {/* Dropdown */}
            {isOpen && (
                <>
                    {/* Backdrop to close */}
                    <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />

                    {/* Menu */}
                    <div className="absolute top-full left-0 right-0 mt-1 z-20 bg-white border border-gray-200 rounded-xl shadow-xl max-h-80 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                        {/* Search Box */}
                        <div className="p-2 border-b border-gray-100 bg-gray-50/50">
                            <div className="relative">
                                <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
                                <input
                                    ref={inputRef}
                                    className="w-full pl-9 pr-3 py-2 bg-white border border-gray-200 rounded-lg text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                    placeholder="Type to search..."
                                    value={search}
                                    onChange={e => setSearch(e.target.value)}
                                />
                            </div>
                        </div>

                        {/* List */}
                        <div className="overflow-y-auto flex-1 p-1 max-h-[250px]">
                            {filtered.length === 0 ? (
                                <div className="p-4 text-center text-gray-400 text-xs italic">
                                    No products found for "{search}"
                                </div>
                            ) : (
                                filtered.map(p => (
                                    <div
                                        key={p.sku}
                                        className={cn(
                                            "px-3 py-2 rounded-lg cursor-pointer text-sm flex justify-between items-center transition-colors gap-3",
                                            value === p.sku ? "bg-blue-50 text-blue-700 font-bold" : "hover:bg-gray-50 text-gray-700"
                                        )}
                                        onClick={() => {
                                            onChange(p.sku);
                                            setIsOpen(false);
                                            setSearch("");
                                        }}
                                    >
                                        <div className="flex items-center gap-3 overflow-hidden flex-1">
                                            {p.imageUrl && (
                                                /* eslint-disable-next-line @next/next/no-img-element */
                                                <img
                                                    src={p.imageUrl}
                                                    alt=""
                                                    className="w-8 h-8 rounded bg-white border border-gray-100 object-cover flex-shrink-0"
                                                    onError={(e) => { e.target.style.display = 'none'; }}
                                                />
                                            )}
                                            <div className="flex flex-col truncate">
                                                <span className="truncate text-xs font-bold">{p.name}</span>
                                                <span className="text-[10px] text-gray-400 font-normal">{p.sku}</span>
                                            </div>
                                        </div>
                                        {value === p.sku && <Check className="w-4 h-4 flex-shrink-0" />}
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
