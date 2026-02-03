import { useState, useMemo } from "react";
import { useStore } from "../../lib/store";
import { Plus, Trash2, CheckCircle, ArrowUpRight, History, RotateCcw, PackageMinus } from "lucide-react";
import { cn } from "../../lib/utils";

const EXPORT_REASONS = [
    { id: "DAMAGED", label: "🗑️ Hư hỏng / Lỗi (Damaged)" },
    { id: "COUNT", label: "📊 Kiểm kê kho (Inventory Count)" },
    { id: "RETURN", label: "↩️ Trả hàng NCC (Return)" },
    { id: "SAMPLE", label: "🎁 Xuất mẫu / Marketing" },
    { id: "FBA_PREP", label: "📦 FBA Prep Transfer" },
    { id: "OTHER", label: "❓ Khác" }
];

export default function ExportTab() {
    const { inventory, adjustStock, logs } = useStore();

    // Form State
    const [reason, setReason] = useState("");
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [note, setNote] = useState("");

    // Lines
    const [lines, setLines] = useState([{ id: Date.now(), materialId: "", qty: 1, note: "" }]);
    const [successMsg, setSuccessMsg] = useState("");
    const [errorMsg, setErrorMsg] = useState("");

    // Recent History (Local Filter)
    const recentExports = useMemo(() =>
        logs.filter(l => l.type === 'EXPORT').slice(0, 10),
        [logs]);

    const handleAddLine = () => {
        setLines([...lines, { id: Date.now(), materialId: "", qty: 1, note: "" }]);
    };

    const handleRemoveLine = (id) => {
        if (lines.length === 1) return;
        setLines(lines.filter(l => l.id !== id));
    };

    const handleLineChange = (id, field, value) => {
        setLines(lines.map(l => l.id === id ? { ...l, [field]: value } : l));
    };

    // Validation Logic
    const getStockStatus = (materialId, qty) => {
        if (!materialId) return { valid: true };
        const item = inventory.find(m => m.id === materialId);
        if (!item) return { valid: false, msg: "Invalid Item" };
        if (item.stock < qty) return { valid: false, msg: `Vượt quá tồn: ${item.stock}`, stock: item.stock };
        return { valid: true, stock: item.stock };
    };

    const canSubmit = reason && lines.every(l => {
        const status = getStockStatus(l.materialId, l.qty);
        return l.materialId && l.qty > 0 && status.valid;
    });

    const handleSubmit = () => {
        if (!canSubmit) return;

        // Additional Check
        if (reason === "OTHER" && !note) {
            setErrorMsg("Vui lòng nhập ghi chú chi tiết cho lý do 'Khác'");
            return;
        }

        // Submit Action
        adjustStock({
            type: 'EXPORT',
            items: lines,
            reason: `${reason} ${note ? `(${note})` : ''}`,
            date: date,
            staff: 'Staff User'
        });

        setSuccessMsg("⚠️ Đã xuất kho / điều chỉnh thành công!");
        setErrorMsg("");
        setTimeout(() => setSuccessMsg(""), 3000);

        // Reset
        setLines([{ id: Date.now(), materialId: "", qty: 1, note: "" }]);
        setReason("");
        setNote("");
    };

    const handleUndo = (logId) => {
        // In a real app, this would be complex. For now, alert.
        alert(`Undo feature for Transaction #${logId} is coming soon!`);
    };

    return (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 relative">

            {successMsg && (
                <div className="fixed top-4 right-4 bg-orange-100 border border-orange-200 text-orange-800 px-4 py-3 rounded-lg flex items-center gap-2 shadow-lg z-50">
                    <CheckCircle className="w-5 h-5" /> {successMsg}
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

                {/* LEFT: FORM (7 Cols) */}
                <div className="lg:col-span-7 space-y-6">

                    {errorMsg && (
                        <div className="p-3 bg-red-100 text-red-700 border border-red-200 rounded-lg text-sm font-medium">
                            {errorMsg}
                        </div>
                    )}

                    {/* Header Form */}
                    <div className="bg-white p-6 rounded-xl border border-red-100 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-6 relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-1 h-full bg-red-500"></div>

                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-700">Lý do Xuất / Điều chỉnh <span className="text-red-500">*</span></label>
                            <select
                                className="w-full p-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-red-500 text-base"
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                            >
                                <option value="">-- Chọn Lý do --</option>
                                {EXPORT_REASONS.map(r => <option key={r.id} value={r.label}>{r.label}</option>)}
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-700">Ngày thực hiện</label>
                            <input
                                type="date"
                                className="w-full p-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-red-500 bg-gray-50"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                            />
                        </div>
                        {/* Note if needed */}
                        <div className="md:col-span-2 space-y-2">
                            <label className="text-sm font-bold text-gray-700">Ghi chú thêm (Optional)</label>
                            <input
                                type="text"
                                className="w-full p-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-red-500"
                                placeholder="Chi tiết hư hỏng hoặc nguyên nhân..."
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Dynamic Lines */}
                    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                        <div className="p-4 bg-gray-50 border-b border-gray-200 flex justify-between items-center">
                            <h3 className="font-bold text-gray-700 flex items-center gap-2"><PackageMinus className="w-4 h-4 text-red-500" /> Items to Adjust</h3>
                        </div>

                        <div className="p-4 space-y-6">
                            {lines.map((line, idx) => {
                                const status = getStockStatus(line.materialId, line.qty);

                                return (
                                    <div key={line.id} className="flex flex-col md:flex-row gap-4 items-start border-b border-gray-100 pb-4 last:border-0 last:pb-0 relative group">
                                        {/* Number Badge */}
                                        <div className="absolute -left-2 top-2 w-6 h-6 bg-gray-100 rounded-full flex items-center justify-center text-[10px] font-bold text-gray-400 group-hover:bg-red-50 group-hover:text-red-500 transition-colors">
                                            {idx + 1}
                                        </div>

                                        <div className="flex-1 w-full space-y-1 pl-6">
                                            <label className="text-[10px] font-bold text-gray-400 uppercase">Item</label>
                                            <select
                                                className="w-full p-2 border border-gray-200 rounded focus:ring-2 focus:ring-red-500 font-medium text-sm"
                                                value={line.materialId}
                                                onChange={(e) => handleLineChange(line.id, 'materialId', e.target.value)}
                                            >
                                                <option value="">Select Item...</option>
                                                {inventory.map(m => (
                                                    <option key={m.id} value={m.id}>{m.name}</option>
                                                ))}
                                            </select>
                                            {/* Stock Hint */}
                                            {line.materialId && (
                                                <div className="text-xs text-gray-400 pl-1">
                                                    Current Stock: <span className={cn("font-bold", status.stock < 10 ? "text-red-500" : "text-gray-700")}>{status.stock}</span>
                                                </div>
                                            )}
                                        </div>

                                        <div className="w-24 md:w-32 space-y-1">
                                            <label className="text-[10px] font-bold text-gray-400 uppercase">Qty</label>
                                            <input
                                                type="number"
                                                min="1"
                                                className={cn(
                                                    "w-full p-2 border rounded font-bold transition-colors text-center text-lg",
                                                    !status.valid ? "border-red-500 bg-red-50 text-red-600 focus:ring-red-500" : "border-gray-200 text-gray-900"
                                                )}
                                                value={line.qty}
                                                onChange={(e) => handleLineChange(line.id, 'qty', e.target.value)}
                                            />
                                        </div>

                                        <div className="mt-6">
                                            <button
                                                onClick={() => handleRemoveLine(line.id)}
                                                className="p-2 text-gray-300 hover:text-red-500 rounded hover:bg-red-50 transition-colors"
                                            >
                                                <Trash2 className="w-5 h-5" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}

                            {!canSubmit && lines.some(l => !getStockStatus(l.materialId, l.qty).valid) && (
                                <p className="text-xs text-red-500 font-bold text-right pt-2">⚠️ Cannot submit: Quantity exceeds current stock.</p>
                            )}
                        </div>

                        <div className="p-4 bg-gray-50 border-t border-gray-200">
                            <button
                                onClick={handleAddLine}
                                className="flex items-center gap-2 text-sm font-bold text-gray-600 hover:text-gray-900"
                            >
                                <Plus className="w-4 h-4" /> Add Item
                            </button>
                        </div>
                    </div>

                    {/* Submit Footer */}
                    <div className="flex justify-end pt-2">
                        <button
                            onClick={handleSubmit}
                            disabled={!canSubmit}
                            className={cn(
                                "flex items-center gap-2 px-8 py-3 text-white rounded-xl font-bold shadow-lg transition-all w-full md:w-auto justify-center",
                                canSubmit
                                    ? "bg-red-500 hover:bg-red-600 hover:scale-[1.02] shadow-red-200"
                                    : "bg-gray-300 cursor-not-allowed shadow-none"
                            )}
                        >
                            <ArrowUpRight className="w-5 h-5" /> Confirm Adjustment
                        </button>
                    </div>
                </div>

                {/* RIGHT: HISTORY (5 Cols) */}
                <div className="lg:col-span-5 space-y-6">
                    <div className="bg-gray-50 rounded-xl p-6 border border-gray-200 h-full">
                        <h3 className="font-bold text-gray-900 flex items-center gap-2 mb-6">
                            <History className="w-5 h-5 text-gray-500" /> Recent Adjustments
                        </h3>

                        <div className="space-y-4">
                            {recentExports.length === 0 ? (
                                <div className="text-center py-10 text-gray-400 text-sm">
                                    No recent adjustments.
                                </div>
                            ) : (
                                recentExports.map(log => (
                                    <div key={log.id} className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm flex flex-col gap-2 group hover:border-blue-200 transition-colors">

                                        <div className="flex justify-between items-start">
                                            <div>
                                                <p className="font-bold text-gray-800 text-sm">{log.reason || "Export"}</p>
                                                <p className="text-xs text-gray-400">{new Date(log.timestamp).toLocaleString('vi-VN')}</p>
                                            </div>
                                            <span className="text-xs font-mono font-bold text-gray-500">{log.staff}</span>
                                        </div>

                                        <div className="border-t border-gray-50 pt-2 mt-1 space-y-1">
                                            {log.items && log.items.map((item, idx) => (
                                                <div key={idx} className="flex justify-between text-xs text-gray-600">
                                                    <span>{inventory.find(i => i.id === item.materialId)?.name || item.materialId}</span>
                                                    <span className="font-bold text-red-600">-{item.qty}</span>
                                                </div>
                                            ))}
                                        </div>

                                        <button
                                            onClick={() => handleUndo(log.id)}
                                            className="mt-2 w-full flex items-center justify-center gap-1.5 py-1.5 text-xs font-bold text-gray-400 bg-gray-50 rounded hover:bg-gray-100 hover:text-gray-700 transition-colors opacity-0 group-hover:opacity-100"
                                        >
                                            <RotateCcw className="w-3 h-3" /> Undo This
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
