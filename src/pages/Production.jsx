import { useStore } from "../lib/store";
import { useState, useMemo, useEffect, useRef } from "react";
import { Calculator, CheckCircle, AlertTriangle, ArrowRight, User, Calendar, RotateCcw, Trash2, Package, XCircle, ClipboardCheck, ListPlus, Hammer, History, Info, Search, ChevronDown, Check, Trash, PlusCircle, Wrench, Loader2 } from "lucide-react";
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

    // Add context calculation
    const selectedProductStats = useMemo(() => {
        if (!selectedProduct) return null;
        let maxBuildable = Infinity;
        let bottleneck = null;

        let unitCost = 0;

        if (!selectedProduct.recipe || selectedProduct.recipe.length === 0) {
            maxBuildable = 0;
            bottleneck = "Không có BOM";
        } else {
            selectedProduct.recipe.forEach(r => {
                const mat = inventory.find(m => m.id === r.materialId);
                const stock = mat ? mat.stock : 0;
                if (mat) {
                    unitCost += (mat.price || 0) * r.quantity;
                }
                const canMake = Math.floor(stock / r.quantity);
                if (canMake < maxBuildable) {
                    maxBuildable = canMake;
                    bottleneck = mat ? mat.name : r.materialId;
                }
            });
        }

        if (maxBuildable === Infinity) maxBuildable = 0;

        return { maxBuildable, bottleneck, unitCost };
    }, [selectedProduct, inventory]);

    // Calculate logs stats today
    const todayLogs = useMemo(() => {
        const today = new Date().toLocaleDateString('vi-VN');
        return logs.filter(l =>
            (l.action === "PROD_BATCH" || l.type === 'PRODUCTION') &&
            new Date(l.timestamp).toLocaleDateString('vi-VN') === today
        );
    }, [logs]);

    const statsToday = useMemo(() => {
        const batches = todayLogs.length;
        const units = todayLogs.reduce((acc, curr) => acc + (Number(curr.quantity || curr.qty || 0)), 0);
        const rejects = todayLogs.reduce((acc, curr) => acc + (Number(curr.rejectQty || curr.defectQty || 0)), 0);
        const defectRate = (units + rejects) > 0 ? ((rejects / (units + rejects)) * 100).toFixed(1) : 0;
        return { batches, units, defectRate };
    }, [todayLogs]);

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
    }, [queue, selectedSku, quantity, defectQty, products, inventory, extraWaste, selectedProduct]);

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
        } catch (error) {
            console.error(error);
            alert("Failed to finish WIP");
        } finally {
            setIsSubmitting(false);
        }
    };


    return (
        <div className="space-y-6 h-full flex flex-col pt-2">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Trạm Sản Xuất</h1>
                    <p className="text-gray-500">Ghi nhận sản xuất theo lô & quản lý WIP</p>
                </div>
                <div className="bg-white px-4 py-2 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 shadow-sm flex flex-wrap gap-x-3 gap-y-1">
                    <span>Hôm nay: <strong className="text-gray-900">{statsToday.batches}</strong> lô hoàn thành</span> <span className="text-gray-300">•</span>
                    <span><strong className="text-gray-900">{statsToday.units}</strong> sản phẩm</span> <span className="text-gray-300">•</span>
                    <span>Tỷ lệ hỏng: <strong className={Number(statsToday.defectRate) > 5 ? "text-red-500" : "text-gray-900"}>{statsToday.defectRate}%</strong></span>
                </div>
            </div>

            {/* TAB NAV */}
            <div className="flex space-x-2 w-fit border-b border-gray-200 w-full mb-4">
                <button
                    onClick={() => setActiveTab('NEW')}
                    className={cn(
                        "px-6 py-3 text-sm font-bold transition-all flex items-center gap-2 border-b-2",
                        activeTab === 'NEW' ? "border-indigo-600 text-indigo-600" : "border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300"
                    )}
                >
                    <PlusCircle className="w-4 h-4" /> Tạo lô mới
                </button>
                <button
                    onClick={() => setActiveTab('WIP')}
                    className={cn(
                        "px-6 py-3 text-sm font-bold transition-all flex items-center gap-2 border-b-2 relative",
                        activeTab === 'WIP' ? "border-indigo-600 text-indigo-600" : "border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-300"
                    )}
                >
                    <Wrench className="w-4 h-4" /> Hoàn thành WIP
                    {wipLogs.length > 0 && (
                        <span className="bg-amber-500 text-white text-[10px] px-1.5 py-0.5 rounded-full absolute top-1.5 right-1">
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
                        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 space-y-5">
                            <h3 className="font-bold text-gray-900 text-base">Thêm sản phẩm vào lô</h3>

                            <div className="flex flex-col gap-5">
                                {/* Row 1: Product Select */}
                                <div>
                                    <ProductSelect
                                        products={products}
                                        value={selectedSku}
                                        onChange={setSelectedSku}
                                        placeholder="Chọn sản phẩm..."
                                    />

                                    {/* Mini Product Context Card */}
                                    {selectedProduct && selectedProductStats && (
                                        <div className="mt-3 bg-gray-50 rounded-lg p-3 flex gap-4 border border-gray-100 items-center">
                                            {selectedProduct.imageUrl ? (
                                                /* eslint-disable-next-line @next/next/no-img-element */
                                                <img src={selectedProduct.imageUrl} alt="" className="w-12 h-12 rounded-md object-cover bg-white border border-gray-200 shadow-sm" />
                                            ) : (
                                                <div className="w-12 h-12 bg-gray-200 rounded-md flex items-center justify-center shadow-sm">
                                                    <Package className="w-6 h-6 text-gray-400" />
                                                </div>
                                            )}
                                            <div className="flex-1 min-w-0 flex flex-col justify-center">
                                                <div className="font-bold text-sm text-gray-900 truncate">{selectedProduct.name}</div>
                                                <div className="text-xs text-gray-500 mt-0.5 truncate">
                                                    SKU: {selectedSku} • BOM: {selectedProduct.recipe?.length || 0} NL • Giá vốn: <span className="font-medium text-gray-700">{selectedProductStats.unitCost.toLocaleString('vi-VN')} đ</span>
                                                </div>
                                                <div className="mt-1 text-xs font-semibold">
                                                    {selectedProductStats.maxBuildable > 0 ? (
                                                        <span className="text-green-600">🟢 Có thể SX tối đa: {selectedProductStats.maxBuildable} sản phẩm</span>
                                                    ) : (
                                                        <span className="text-red-600">🔴 Không thể sản xuất — Thiếu: {selectedProductStats.bottleneck}</span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Row 2: Inputs */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    {/* Quantity */}
                                    <div>
                                        <label className="text-sm font-medium text-gray-700 block mb-1.5">Số lượng</label>
                                        <div className="relative">
                                            <input
                                                type="number"
                                                inputMode="numeric"
                                                className={cn(
                                                    "w-full px-3 py-2.5  border rounded-lg font-semibold outline-none focus:ring-2 focus:ring-indigo-500/20 text-base",
                                                    (selectedProductStats?.maxBuildable !== undefined && quantity > selectedProductStats.maxBuildable) ? "border-red-300 text-red-600 bg-red-50 focus:border-red-500" : "bg-white border-gray-300 focus:border-indigo-500"
                                                )}
                                                value={quantity || ""}
                                                onChange={e => setQuantity(Math.max(0, Number(e.target.value)))}
                                                placeholder={selectedProductStats?.maxBuildable ? `Tối đa: ${selectedProductStats.maxBuildable}` : "0"}
                                            />
                                        </div>
                                        {selectedProductStats?.maxBuildable !== undefined && quantity > selectedProductStats.maxBuildable && (
                                            <p className="text-red-500 text-xs mt-1 absolute font-medium">Vượt quá năng lực (max: {selectedProductStats.maxBuildable})</p>
                                        )}
                                        {/* Quick fill */}
                                        <div className="flex gap-1.5 mt-2">
                                            {[10, 25, 50].map(amt => (
                                                <button key={amt} type="button" onClick={() => setQuantity(amt)} className="flex-1 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium rounded-md transition-colors">
                                                    {amt}
                                                </button>
                                            ))}
                                            <button type="button" onClick={() => setQuantity(selectedProductStats?.maxBuildable || 0)} className="flex-1 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-medium rounded-md transition-colors">
                                                Max
                                            </button>
                                        </div>
                                    </div>

                                    {/* Defect */}
                                    <div>
                                        <label className="text-sm font-medium text-gray-700 block mb-1.5">Số hỏng</label>
                                        <input
                                            type="number"
                                            inputMode="numeric"
                                            className={cn(
                                                "w-full px-3 py-2.5 border rounded-lg font-semibold outline-none text-base",
                                                defectQty > 0 ? "border-red-300 bg-red-50 text-red-600 focus:border-red-500 focus:ring-2 focus:ring-red-500/20" : "bg-white border-gray-300 focus:border-indigo-500"
                                            )}
                                            value={defectQty || ""}
                                            onChange={e => setDefectQty(Math.min(quantity, Math.max(0, Number(e.target.value))))}
                                            placeholder="0"
                                        />
                                        {defectQty > 0 && <p className="text-red-500 text-xs mt-1 absolute font-medium">Hỏng {defectQty} sp</p>}
                                    </div>

                                    {/* Status */}
                                    <div>
                                        <label className="text-sm font-medium text-gray-700 block mb-1.5">Trạng thái</label>
                                        <div className="flex bg-gray-100/80 p-1 rounded-lg">
                                            <button
                                                onClick={() => setStatus('FINISHED')}
                                                className={cn("flex-1 text-sm font-semibold py-2 rounded-md transition-all", status === 'FINISHED' ? "bg-white text-green-600 shadow-sm" : "text-gray-500")}
                                            >Hoàn thành</button>
                                            <button
                                                onClick={() => setStatus('WIP')}
                                                className={cn("flex-1 text-sm font-semibold py-2 rounded-md transition-all", status === 'WIP' ? "bg-white text-amber-600 shadow-sm" : "text-gray-500")}
                                            >WIP</button>
                                        </div>
                                    </div>
                                </div>

                                {/* Padding for absolute errors */}
                                <div className="h-1"></div>

                                {/* Row 3: Add to Queue */}
                                <button
                                    onClick={handleAddToQueue}
                                    disabled={!selectedProduct || quantity <= 0 || (selectedProductStats && quantity > selectedProductStats.maxBuildable)}
                                    className="w-full py-3 bg-indigo-50 text-indigo-700 font-bold rounded-lg hover:bg-indigo-100 active:bg-indigo-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm flex items-center justify-center gap-2"
                                >
                                    <PlusCircle className="w-5 h-5" /> + Thêm vào lô
                                </button>
                            </div>
                        </div>

                        {/* ZONE B: QUEUE */}
                        <div className="bg-white rounded-xl shadow-sm border border-gray-200 flex-1 flex flex-col overflow-hidden">
                            <div className="p-4 border-b border-gray-100 bg-white flex justify-between items-center">
                                <h3 className="font-bold text-gray-900 flex items-center gap-2 text-base">
                                    Danh sách lô sản xuất
                                    <span className="bg-indigo-100 text-indigo-700 text-xs px-2.5 py-0.5 rounded-full font-bold">{queue.length}</span>
                                </h3>
                            </div>

                            <div className="overflow-x-auto overflow-y-auto flex-1 p-4 bg-gray-50/50">
                                {queue.length === 0 ? (
                                    <div className="h-40 flex flex-col items-center justify-center text-gray-400">
                                        <ClipboardCheck className="w-10 h-10 mb-2 text-gray-300" />
                                        <p className="text-sm">Chưa có sản phẩm nào trong lô.</p>
                                        <p className="text-xs mt-1">Chọn sản phẩm ở trên để bắt đầu.</p>
                                    </div>
                                ) : (
                                    <div className="flex flex-col gap-3">
                                        {queue.map(item => {
                                            const itemProduct = products.find(p => p.sku === item.sku);
                                            const netQty = item.qty - (item.defectQty || 0);
                                            const defectRate = item.qty > 0 ? ((item.defectQty || 0) / item.qty * 100).toFixed(1) : 0;

                                            return (
                                                <div key={item.id} className="bg-white border border-gray-200 p-4 rounded-xl shadow-sm relative group flex flex-col md:flex-row gap-4">
                                                    <button
                                                        onClick={() => handleRemoveFromQueue(item.id)}
                                                        className="absolute top-2 right-2 text-gray-400 hover:text-red-500 bg-white rounded-md p-1.5 hover:bg-red-50 transition-colors"
                                                    >
                                                        <XCircle className="w-5 h-5" />
                                                    </button>

                                                    {itemProduct?.imageUrl ? (
                                                        /* eslint-disable-next-line @next/next/no-img-element */
                                                        <img src={itemProduct.imageUrl} alt="" className="w-16 h-16 rounded-lg object-cover bg-gray-50 border border-gray-100" />
                                                    ) : (
                                                        <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center">
                                                            <Package className="w-8 h-8 text-gray-300" />
                                                        </div>
                                                    )}

                                                    <div className="flex-1 min-w-0 pr-6">
                                                        <div className="font-bold text-gray-900 mb-2 truncate">{item.name}</div>
                                                        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-gray-600">
                                                            <div className="flex gap-2 items-center">
                                                                <span className="text-gray-400 text-xs">SL:</span>
                                                                <span className="font-semibold text-gray-900 bg-gray-100 px-2 py-0.5 rounded text-sm">{item.qty}</span>
                                                            </div>
                                                            <div className="flex gap-2 items-center">
                                                                <span className="text-gray-400 text-xs">Hỏng:</span>
                                                                <span className={cn("font-semibold px-2 py-0.5 rounded text-sm", item.defectQty > 0 ? "bg-red-50 text-red-600" : "bg-gray-100 text-gray-900")}>
                                                                    {item.defectQty} <span className="text-[10px] font-normal opacity-70">({defectRate}%)</span>
                                                                </span>
                                                            </div>
                                                            <div className="flex gap-2 items-center">
                                                                <span className="text-gray-400 text-xs">Thực hiện:</span>
                                                                <span className="font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded text-sm">{netQty}</span>
                                                            </div>
                                                        </div>
                                                        <div className="mt-3 flex items-center gap-2">
                                                            <span className="text-xs text-gray-500">Trạng thái:</span>
                                                            <span className={cn(
                                                                "px-2 py-0.5 rounded-full text-xs font-bold flex items-center gap-1 w-fit",
                                                                item.status === 'FINISHED' ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
                                                            )}>
                                                                {item.status === 'FINISHED' ? '🟢 Hoàn thành' : '🟡 WIP'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* FOOTER ACTION */}
                            <div className="bg-white border-t border-gray-200">
                                {queue.length > 0 && (
                                    <div className="px-5 py-3 border-b border-gray-100 bg-gray-50 flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-600 justify-center m-1 rounded-lg">
                                        <span>Tổng: <strong className="text-gray-900 font-bold">{queue.length}</strong> sp</span>
                                        <span>Đơn vị: <strong className="text-gray-900 font-bold">{queue.reduce((acc, curr) => acc + curr.qty, 0)}</strong></span>
                                        <span>Hỏng: <strong className="text-red-500 font-bold">{queue.reduce((acc, curr) => acc + curr.defectQty, 0)} ({(queue.reduce((acc, curr) => acc + curr.defectQty, 0) / Math.max(1, queue.reduce((acc, curr) => acc + curr.qty, 0)) * 100).toFixed(1)}%)</strong></span>
                                        <span>Thực nhận: <strong className="text-green-600 font-bold">{queue.reduce((acc, curr) => acc + (curr.qty - curr.defectQty), 0)}</strong></span>
                                    </div>
                                )}
                                <div className="p-4">
                                    {successMsg && <div className="mb-3 text-green-600 text-sm font-bold text-center animate-pulse">{successMsg}</div>}
                                    <button
                                        onClick={handleConfirmBatch}
                                        disabled={(queue.length === 0 && Object.keys(extraWaste).length === 0) || !canProduceBatch || isSubmitting}
                                        className={cn(
                                            "w-full h-14 rounded-xl font-bold text-base md:text-lg transition-all flex items-center justify-center gap-2 outline-none",
                                            (queue.length === 0 && Object.keys(extraWaste).length === 0) || !canProduceBatch
                                                ? "bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200"
                                                : "bg-indigo-600 text-white hover:bg-indigo-700 shadow-md hover:shadow-lg active:scale-[0.99]"
                                        )}
                                    >
                                        {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle className="w-5 h-5" />}
                                        {isSubmitting ? "Đang xử lý..." : `✅ Xác nhận lô sản xuất`}
                                    </button>
                                    {!canProduceBatch && queue.length > 0 && (
                                        <p className="text-center text-red-500 text-xs mt-2 font-semibold">⚠️ Không đủ nguyên liệu sản xuất lô này!</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* RIGHT: Material Preview (1/3) & Recent */}
                    <div className="space-y-6">
                        <div className="bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col overflow-hidden max-h-[500px]">
                            <div className="p-4 border-b border-gray-100 bg-white">
                                <h3 className="font-bold text-gray-900 flex items-center gap-2 text-base">
                                    <ListPlus className="w-5 h-5 text-gray-500" /> Nguyên liệu cần dùng
                                </h3>
                                <p className="text-xs text-gray-500 mt-1">Tổng hợp cho lô hiện tại</p>
                            </div>
                            <div className="flex-1 overflow-y-auto p-4 bg-gray-50/30">
                                {aggregateMaterials.length === 0 ? (
                                    <div className="p-8 text-center text-gray-400 text-sm">Thêm sản phẩm vào lô để xem nguyên liệu cần dùng.</div>
                                ) : (
                                    <div className="flex flex-col gap-2">
                                        <div className="flex text-xs font-bold text-gray-500 uppercase px-2 mb-1">
                                            <div className="flex-1">Nguyên liệu</div>
                                            <div className="w-16 text-right">Cần</div>
                                            <div className="w-16 text-right">Tồn kho</div>
                                            <div className="w-24 text-right">Trạng thái</div>
                                        </div>
                                        {aggregateMaterials.map(mat => (
                                            <div key={mat.materialId} className={cn("flex items-center text-sm py-2 px-2 rounded-lg border", mat.isEnough ? "bg-white border-transparent" : "bg-red-50 border-red-100")}>
                                                <div className="flex-1 font-medium text-gray-900 truncate pr-2" title={mat.name}>{mat.name}</div>
                                                <div className="w-16 text-right font-bold text-gray-900">{mat.totalNeed}</div>
                                                <div className="w-16 text-right font-medium text-gray-500">{mat.stock}</div>
                                                <div className="w-24 text-right text-xs font-bold whitespace-nowrap">
                                                    {mat.isEnough ? (
                                                        <span className="text-green-600">🟢 Đủ</span>
                                                    ) : mat.stock > 0 ? (
                                                        <span className="text-amber-600">🟡 Thiếu {mat.missing}</span>
                                                    ) : (
                                                        <span className="text-red-600">🔴 Hết hàng</span>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            {aggregateMaterials.length > 0 && (
                                <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-between items-center">
                                    <span className="text-sm font-medium text-gray-600">Tổng giá vốn:</span>
                                    <span className="font-bold text-lg text-gray-900">
                                        {aggregateMaterials.reduce((acc, curr) => acc + (curr.totalNeed * (inventory.find(m => m.id === curr.materialId)?.price || 0)), 0).toLocaleString('vi-VN')} đ
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* Recent Production Widget */}
                        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hidden md:block">
                            <div className="p-4 border-b border-gray-100 bg-white flex justify-between items-center">
                                <h3 className="font-bold text-gray-900 flex items-center gap-2 text-base">
                                    <History className="w-5 h-5 text-gray-500" /> Sản xuất gần đây
                                </h3>
                            </div>
                            <div className="p-0">
                                {todayLogs.slice(0, 5).map(log => {
                                    const pName = products.find(p => p.sku === (log.productSku || log.targetId))?.name || log.productSku || log.targetId;
                                    const qty = log.quantity || log.qty || log.change || 0;
                                    const reject = log.rejectQty || log.defectQty || 0;
                                    const total = qty + reject;
                                    const dfRate = total > 0 ? ((reject / total) * 100).toFixed(0) : 0;
                                    const isWarning = dfRate > 5;

                                    return (
                                        <div key={log.id} className="p-3 border-b border-gray-100 flex items-center gap-3 hover:bg-gray-50 last:border-0">
                                            <div className="w-2 h-2 rounded-full bg-indigo-500"></div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-semibold text-sm text-gray-900 truncate">{pName}</span>
                                                    <span className="bg-gray-100 text-gray-600 text-[10px] px-1.5 py-0.5 rounded font-medium">{qty} sp</span>
                                                </div>
                                                <div className="text-xs text-gray-500 mt-0.5 flex items-center gap-2">
                                                    <span>Hôm nay, {new Date(log.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
                                                    <span>•</span>
                                                    <span className={isWarning ? "text-amber-600 font-medium flex items-center gap-1" : ""}>
                                                        Hỏng: {reject} ({dfRate}%) {isWarning && <AlertTriangle className="w-3 h-3 text-amber-500" />}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    )
                                })}
                                {todayLogs.length === 0 && (
                                    <div className="p-6 text-center text-sm text-gray-400">Chưa có lô nào hoàn thành hôm nay.</div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
                // --- TAB 2: FINISH WIP ---
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 h-full flex flex-col overflow-hidden min-h-[400px]">
                    <div className="p-5 border-b border-gray-100 bg-amber-50/50 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div>
                            <h3 className="font-bold text-amber-900 text-lg flex items-center gap-2">
                                <Hammer className="w-5 h-5" /> Sản Phẩm Dở Dang (WIP)
                            </h3>
                            <p className="text-amber-700 text-sm mt-1">Ghi nhận hoàn thành cho các sản phẩm đang sản xuất dở dang. (Hệ thống sẽ không trừ nguyên liệu nữa)</p>
                        </div>
                    </div>

                    <div className="flex-1 overflow-x-auto overflow-y-auto p-4 bg-gray-50/30">
                        {wipLogs.length === 0 ? (
                            <div className="h-60 flex flex-col items-center justify-center text-gray-400">
                                <CheckCircle className="w-16 h-16 mb-4 text-green-200" />
                                <p className="text-lg font-medium text-gray-500">Không có sản phẩm dở dang. 🎉</p>
                            </div>
                        ) : (
                            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-gray-50 text-gray-500 font-bold text-xs uppercase sticky top-0 border-b border-gray-200">
                                        <tr>
                                            <th className="px-5 py-4">Ngày tạo</th>
                                            <th className="px-5 py-4">Sản phẩm</th>
                                            <th className="px-5 py-4 text-center">Số lượng WIP</th>
                                            <th className="px-5 py-4">Nhân sự</th>
                                            <th className="px-5 py-4 text-right">Hành động</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {wipLogs.map(log => {
                                            const daysOld = Math.floor((new Date() - new Date(log.timestamp)) / (1000 * 60 * 60 * 24));

                                            return (
                                                <tr key={log.id} className="hover:bg-amber-50/30 transition-colors">
                                                    <td className="px-5 py-4">
                                                        <div className="font-medium text-gray-900">{new Date(log.timestamp).toLocaleDateString('vi-VN')}</div>
                                                        <div className="text-xs text-gray-500 mt-0.5">{new Date(log.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</div>
                                                    </td>
                                                    <td className="px-5 py-4">
                                                        <div className="font-bold text-gray-900 text-sm whitespace-nowrap">
                                                            {products.find(p => p.sku === log.targetId)?.name || log.targetId}
                                                        </div>
                                                        <div className="text-[10px] text-gray-400 mt-0.5">SKU: {log.targetId}</div>
                                                    </td>
                                                    <td className="px-5 py-4 text-center">
                                                        <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-amber-100 text-amber-700 font-bold text-base">
                                                            {log.change} sp
                                                        </span>
                                                        {daysOld > 0 && <div className="text-xs text-red-500 mt-1 font-medium">{daysOld} ngày trước</div>}
                                                    </td>
                                                    <td className="px-5 py-4 text-gray-600">
                                                        <div className="flex items-center gap-2 text-sm bg-gray-50 px-2 py-1 rounded w-fit">
                                                            <User className="w-3 h-3 text-gray-400" /> {log.user}
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-4 text-right">
                                                        <button
                                                            onClick={() => handleFinishWip(log)}
                                                            className="px-4 py-2 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 shadow-sm active:scale-95 transition-all text-sm flex items-center gap-2 ml-auto"
                                                        >
                                                            <CheckCircle className="w-4 h-4" /> Hoàn thành
                                                        </button>
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </div>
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
