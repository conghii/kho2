import { useState, useMemo } from "react";
import { useStore } from "../../lib/store";
import { Plus, Trash2, CheckCircle, ArrowUpRight, History, RotateCcw, PackageMinus, PackagePlus, AlertTriangle, FileBarChart, Calculator } from "lucide-react";
import { cn } from "../../lib/utils";
import BulkCountModal from "./BulkCountModal";

const REASONS = {
    subtract: [
        { id: "S_DAMAGED", label: "Xuất hủy (hư hỏng)" },
        { id: "S_SAMPLE", label: "Xuất mẫu" },
        { id: "S_LOSS", label: "Mất mát / thất thoát" },
        { id: "S_COUNT", label: "Kiểm kê thiếu" },
        { id: "S_INTERNAL", label: "Sử dụng nội bộ" },
        { id: "S_OTHER", label: "Khác (nhập tay)" }
    ],
    add: [
        { id: "A_COUNT", label: "Kiểm kê thừa" },
        { id: "A_RETURN", label: "Nhận trả hàng" },
        { id: "A_FIX", label: "Sửa sai nhập liệu" },
        { id: "A_OTHER", label: "Khác (nhập tay)" }
    ]
};

export default function ExportTab() {
    const { inventory, adjustStock, logs } = useStore();

    // Form State
    const [direction, setDirection] = useState('subtract'); // 'subtract' or 'add'
    const [reasonId, setReasonId] = useState("");
    const [customReason, setCustomReason] = useState("");
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [note, setNote] = useState("");

    // Lines
    const [lines, setLines] = useState([{ id: Date.now(), materialId: "", qty: "" }]);
    const [successMsg, setSuccessMsg] = useState("");
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [showBulkModal, setShowBulkModal] = useState(false);

    // Recent History (Local Filter)
    const recentAdjustments = useMemo(() =>
        logs.filter(l => l.type === 'EXPORT' || l.type === 'IMPORT' || l.type === 'ADJUST_ADD' || l.type === 'ADJUST_SUB').slice(0, 10),
        [logs]);

    const handleAddLine = () => {
        setLines([...lines, { id: Date.now(), materialId: "", qty: "" }]);
    };

    const handleRemoveLine = (id) => {
        if (lines.length === 1) return;
        setLines(lines.filter(l => l.id !== id));
    };

    const handleLineChange = (id, field, value) => {
        setLines(lines.map(l => l.id === id ? { ...l, [field]: value } : l));
    };

    // Validation Logic
    const validateForm = () => {
        const errors = [];
        
        for (let i = 0; i < lines.length; i++) {
            const item = lines[i];
            const rowNum = i + 1;
            
            if (!item.materialId) {
                // Ignore empty rows if there are other valid rows, or flag it?
                // Actually, let's just rigorously check. If it's empty, and qty is empty, it's an untouched row.
                if (item.qty !== "") {
                     errors.push({ row: rowNum, message: "Chưa chọn vật tư" });
                }
                continue;
            }
            
            const qtyNum = Number(item.qty);
            if (qtyNum <= 0 || isNaN(qtyNum)) {
                errors.push({ row: rowNum, message: "Số lượng phải > 0" });
                continue;
            }
            
            const material = inventory.find(m => m.id === item.materialId);
            
            if (direction === 'subtract' && qtyNum > material.stock) {
                errors.push({ 
                    row: rowNum, 
                    message: `Vượt quá tồn kho (có ${material.stock}, muốn trừ ${qtyNum})`,
                });
            }
        }

        const validLines = lines.filter(l => l.materialId && Number(l.qty) > 0);
        
        // Check duplicate items
        const materialIds = validLines.map(i => i.materialId);
        const duplicates = materialIds.filter((id, idx) => materialIds.indexOf(id) !== idx);
        if (duplicates.length > 0) {
            errors.push({ row: 'All', message: "Có vật tư bị trùng lặp. Hãy gộp vào 1 dòng." });
        }

        const needsCustomReason = (reasonId === "S_OTHER" || reasonId === "A_OTHER");
        if (needsCustomReason && !customReason.trim()) {
            errors.push({ row: 'Header', message: "Vui lòng nhập lý do cụ thể" });
        }
        if (!reasonId) {
             errors.push({ row: 'Header', message: "Vui lòng chọn lý do" });
        }
        
        return {
            isValid: errors.length === 0 && validLines.length > 0,
            errors,
            validLines
        };
    };

    const validation = validateForm();
    const isFormValid = validation.isValid;

    const getFinalReasonString = () => {
        if (reasonId === 'S_OTHER' || reasonId === 'A_OTHER') return customReason;
        const allReasons = [...REASONS.subtract, ...REASONS.add];
        return allReasons.find(r => r.id === reasonId)?.label || "Điều chỉnh";
    };

    const confirmSubmit = () => {
        const finalReason = getFinalReasonString();
        const adjustedNote = note ? `Ghi chú: ${note}` : '';
        const combinedReason = `${finalReason} ${adjustedNote}`.trim();

        // Standardize type
        const type = direction === 'subtract' ? 'ADJUST_SUB' : 'ADJUST_ADD';

        adjustStock({
            type: type,
            items: validation.validLines.map(l => ({ materialId: l.materialId, qty: Number(l.qty) })),
            reason: combinedReason,
            date: date,
            staff: 'Staff User'
        });

        setSuccessMsg(`Đã ${direction === 'subtract' ? 'trừ kho' : 'cộng kho'} thành công!`);
        setTimeout(() => setSuccessMsg(""), 3000);
        setShowConfirmModal(false);

        // Reset
        setLines([{ id: Date.now(), materialId: "", qty: "" }]);
        setReasonId("");
        setCustomReason("");
        setNote("");
    };

    // --- Render Helpers ---
    const isRedMode = direction === 'subtract';
    const activeColor = isRedMode ? 'red' : 'green';

    return (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 relative">

            {successMsg && (
                <div className="fixed top-4 right-4 bg-green-100 border border-green-200 text-green-800 px-4 py-3 rounded-lg flex items-center gap-2 shadow-lg z-50">
                    <CheckCircle className="w-5 h-5" /> {successMsg}
                </div>
            )}

            {/* Bulk Modal Overlay */}
            {showBulkModal && <BulkCountModal onClose={() => setShowBulkModal(false)} />}

            {/* Header Ext */}
            <div className="flex justify-end mb-4">
                 <button 
                    onClick={() => setShowBulkModal(true)}
                    className="bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 transition-colors shadow-sm"
                 >
                    <Calculator className="w-4 h-4"/> 📊 Kiểm kê kho hàng loạt
                 </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

                {/* LEFT: FORM (7 Cols) */}
                <div className="lg:col-span-8 space-y-6">

                    {/* Header Form */}
                    <div className={cn(
                        "bg-white p-6 rounded-xl border shadow-sm grid grid-cols-1 md:grid-cols-3 gap-6 relative overflow-hidden transition-colors duration-300",
                        isRedMode ? "border-red-200" : "border-green-200"
                    )}>
                        <div className={cn("absolute top-0 left-0 w-1.5 h-full", isRedMode ? "bg-red-500" : "bg-green-500")}></div>
                        
                        {/* Dynamic Banner */}
                        <div className={cn(
                            "md:col-span-3 p-3 rounded-lg flex items-center gap-2 text-sm font-bold",
                            isRedMode ? "bg-red-50 text-red-800 border-red-100 border" : "bg-green-50 text-green-800 border-green-100 border"
                        )}>
                            {isRedMode ? <PackageMinus className="w-5 h-5"/> : <PackagePlus className="w-5 h-5"/>}
                            {isRedMode ? "Tồn kho sẽ bị TRỪ ĐI" : "Tồn kho sẽ được CỘNG THÊM"}
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Hướng điều chỉnh <span className="text-red-500">*</span></label>
                            <select
                                className={cn(
                                    "w-full p-2.5 border rounded-lg focus:ring-2 focus:outline-none font-bold text-base transition-colors",
                                    isRedMode ? "border-red-200 focus:ring-red-500 bg-red-50/30 text-red-900" : "border-green-200 focus:ring-green-500 bg-green-50/30 text-green-900"
                                )}
                                value={direction}
                                onChange={(e) => {
                                    setDirection(e.target.value);
                                    setReasonId(""); // reset reason on swap
                                }}
                            >
                                <option value="subtract">🔻 Trừ kho</option>
                                <option value="add">🔺 Cộng kho</option>
                            </select>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Lý do <span className="text-red-500">*</span></label>
                            <select
                                className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm font-medium outline-none"
                                value={reasonId}
                                onChange={(e) => setReasonId(e.target.value)}
                            >
                                <option value="">-- Chọn Lý do --</option>
                                {REASONS[direction].map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
                            </select>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Ngày thực hiện</label>
                            <input
                                type="date"
                                className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-gray-50 text-sm font-medium text-gray-700"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                            />
                        </div>

                        {/* Note & Custom Reason */}
                        <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-6">
                            {(reasonId === 'S_OTHER' || reasonId === 'A_OTHER') && (
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Nhập lý do cụ thể <span className="text-red-500">*</span></label>
                                    <input
                                        type="text"
                                        className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                                        placeholder="Nhập lý do..."
                                        value={customReason}
                                        onChange={(e) => setCustomReason(e.target.value)}
                                    />
                                </div>
                            )}
                            <div className={cn("space-y-2", (!reasonId || (!reasonId.includes('OTHER'))) ? "md:col-span-2" : "")}>
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Ghi chú (không bắt buộc)</label>
                                <input
                                    type="text"
                                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                                    placeholder="Chi tiết hoàn cảnh..."
                                    value={note}
                                    onChange={(e) => setNote(e.target.value)}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Dynamic Lines Table */}
                    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                        <div className="p-4 bg-gray-50 border-b border-gray-200 flex justify-between items-center">
                            <h3 className="font-bold text-gray-900 flex items-center gap-2">DANH SÁCH ĐIỀU CHỈNH</h3>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-white text-xs text-gray-400 uppercase font-bold border-b border-gray-100">
                                    <tr>
                                        <th className="p-4 w-10">#</th>
                                        <th className="p-4 min-w-[250px]">VẬT TƯ</th>
                                        <th className="p-4 whitespace-nowrap text-center">TỒN HIỆN TẠI</th>
                                        <th className="p-4 w-32 text-center">SỐ LƯỢNG</th>
                                        <th className="p-4 whitespace-nowrap text-right">SAU ĐIỀU CHỈNH</th>
                                        <th className="p-4 w-12 text-center"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {lines.map((line, idx) => {
                                        const material = inventory.find(m => m.id === line.materialId);
                                        const currentStock = material ? material.stock : null;
                                        const qtyValue = Number(line.qty) || 0;
                                        
                                        let afterStock = null;
                                        let stockClass = "text-gray-900";
                                        let showWarning = false;
                                        
                                        // "Tồn kho sẽ âm (-20)" logic
                                        if (material && qtyValue > 0) {
                                            afterStock = direction === 'subtract' ? currentStock - qtyValue : currentStock + qtyValue;
                                            
                                            if (afterStock < 0) {
                                                stockClass = "text-red-600 bg-red-50";
                                                showWarning = true;
                                            } else if (afterStock === 0) {
                                                stockClass = "text-orange-500 bg-orange-50";
                                            } else if (direction === 'add') {
                                                stockClass = "text-green-600 bg-green-50";
                                            }
                                        }

                                        return (
                                            <tr key={line.id} className="group hover:bg-gray-50/50">
                                                <td className="p-4 text-center text-gray-400 font-bold">{idx + 1}</td>
                                                <td className="p-4">
                                                    <select
                                                        className={cn(
                                                            "w-full p-2.5 border rounded-lg focus:ring-2 font-medium text-sm outline-none transition-colors",
                                                            isRedMode ? "focus:ring-red-400" : "focus:ring-green-400",
                                                            !line.materialId ? "border-gray-300 text-gray-500" : "border-gray-200 text-gray-900 bg-white shadow-sm"
                                                        )}
                                                        value={line.materialId}
                                                        onChange={(e) => handleLineChange(line.id, 'materialId', e.target.value)}
                                                    >
                                                        <option value="">Chọn vật tư...</option>
                                                        {inventory.map(m => (
                                                            <option key={m.id} value={m.id}>
                                                                {m.stock === 0 ? '🔴' : '🟢'} {m.name} — Tồn: {m.stock} {m.unit}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </td>
                                                <td className="p-4 text-center">
                                                    {currentStock !== null ? (
                                                        <span className="font-bold text-gray-600 tabular-nums">
                                                            {currentStock} <span className="text-xs font-normal text-gray-400">{material.unit}</span>
                                                        </span>
                                                    ) : <span className="text-gray-300">—</span>}
                                                </td>
                                                <td className="p-4">
                                                    <div className="relative">
                                                        {line.qty && (
                                                            <span className={cn(
                                                                "absolute left-3 top-1/2 -translate-y-1/2 font-black pointer-events-none",
                                                                isRedMode ? "text-red-400" : "text-green-500"
                                                            )}>
                                                                {isRedMode ? "-" : "+"}
                                                            </span>
                                                        )}
                                                        <input
                                                            type="number"
                                                            min="1"
                                                            placeholder="0"
                                                            className={cn(
                                                                "w-full p-2.5 pl-6 border rounded-lg font-black text-center text-lg outline-none transition-all shadow-inner",
                                                                isRedMode ? "focus:ring-red-200 focus:border-red-400 border-gray-300" : "focus:ring-green-200 focus:border-green-400 border-gray-300",
                                                                showWarning && isRedMode ? "border-red-500 bg-red-50 text-red-600" : "text-gray-900 bg-gray-50"
                                                            )}
                                                            value={line.qty}
                                                            onChange={(e) => handleLineChange(line.id, 'qty', e.target.value)}
                                                        />
                                                    </div>
                                                </td>
                                                <td className="p-4 text-right">
                                                    {afterStock !== null ? (
                                                        <div className="flex flex-col items-end">
                                                            <span className={cn("px-3 py-1 rounded inline-block font-black tabular-nums transition-colors", stockClass)}>
                                                                {afterStock} <span className="text-xs font-normal opacity-70">{material.unit}</span>
                                                                {direction === 'add' && qtyValue > 0 && <span className="ml-1 opacity-80">↑</span>}
                                                                {direction === 'subtract' && qtyValue > 0 && afterStock > 0 && <span className="ml-1 opacity-80">↓</span>}
                                                            </span>
                                                            {showWarning && (
                                                                <span className="text-[10px] text-red-600 font-bold mt-1 flex items-center gap-1">
                                                                    <AlertTriangle className="w-3 h-3"/> Tồn kho sẽ âm
                                                                </span>
                                                            )}
                                                            {afterStock === 0 && qtyValue > 0 && (
                                                                <span className="text-[10px] text-orange-600 font-bold mt-1">Sẽ hết hàng</span>
                                                            )}
                                                        </div>
                                                    ) : <span className="text-gray-300">—</span>}
                                                </td>
                                                <td className="p-4 text-center">
                                                    <button
                                                        onClick={() => handleRemoveLine(line.id)}
                                                        className="p-2 text-gray-300 hover:text-red-500 rounded-lg hover:bg-red-50 transition-colors"
                                                    >
                                                        <Trash2 className="w-5 h-5" />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <div className="p-4 bg-gray-50 border-t border-gray-200">
                            <button
                                onClick={handleAddLine}
                                className="flex items-center gap-2 text-sm font-bold text-gray-600 hover:text-black hover:bg-gray-200/50 px-4 py-2 rounded-lg transition-colors border border-gray-200 bg-white"
                            >
                                <Plus className="w-4 h-4" /> + Thêm dòng
                            </button>
                        </div>
                    </div>

                    {/* Submit Footer */}
                    <div className="flex flex-col justify-end pt-2">
                        <button
                            onClick={() => setShowConfirmModal(true)}
                            disabled={!isFormValid}
                            className={cn(
                                "flex items-center justify-center gap-2 px-8 py-3.5 text-white rounded-xl font-bold transition-all w-full md:w-auto self-end text-lg shadow-lg",
                                isFormValid
                                    ? isRedMode ? "bg-red-600 hover:bg-red-700 shadow-red-200" : "bg-green-600 hover:bg-green-700 shadow-green-200"
                                    : "bg-gray-200 text-gray-400 cursor-not-allowed shadow-none"
                            )}
                        >
                            {isRedMode ? '⚠️ Xác nhận trừ kho' : '✅ Xác nhận cộng kho'}
                        </button>
                        
                        {!isFormValid && (
                            <div className="text-xs text-red-500 text-right mt-3 font-medium flex flex-col items-end gap-1">
                                {validation.errors.map((e, idx) => (
                                    <span key={idx}>• {e.row !== 'All' && e.row !== 'Header' ? `Dòng ${e.row}: ` : ''}{e.message}</span>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* RIGHT: HISTORY (4 Cols) */}
                <div className="lg:col-span-4 space-y-6">
                    <div className="bg-white rounded-xl p-6 border border-gray-200 h-full shadow-sm">
                        <h3 className="font-bold text-gray-900 flex items-center gap-2 mb-6">
                            <FileBarChart className="w-5 h-5 text-gray-500" /> Điều chỉnh gần đây
                        </h3>

                        <div className="space-y-4">
                            {recentAdjustments.length === 0 ? (
                                <div className="text-center py-12 text-gray-400 text-sm border-2 border-dashed border-gray-100 rounded-xl flex flex-col items-center">
                                    <History className="w-8 h-8 text-gray-200 mb-3" />
                                    <p className="font-medium text-gray-500">Chưa có điều chỉnh nào gần đây.</p>
                                </div>
                            ) : (
                                recentAdjustments.map(log => {
                                    // Map legacy EXPORT/IMPORT types, or new precise types
                                    const isSubtract = log.type === 'EXPORT' || log.type === 'ADJUST_SUB' || log.type === 'FBA_OUTBOUND';
                                    const isAdd = log.type === 'IMPORT' || log.type === 'ADJUST_ADD';
                                    
                                    // Sometimes we have full production receipts... skip them if they are purely PO/Prod?
                                    // The user asked to show what we have. It's fine.
                                    
                                    return (
                                    <div key={log.id} className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex flex-col gap-3 group hover:border-gray-300 transition-colors">

                                        <div className="flex justify-between items-start">
                                            <div className="flex gap-2 items-start">
                                                <span className="text-base leading-none translate-y-0.5">{isSubtract ? '🔴' : '🟢'}</span>
                                                <div>
                                                    <p className="font-bold text-gray-800 text-sm leading-snug">{log.reason || (isSubtract ? "Xuất kho" : "Nhập kho")}</p>
                                                    <p className="text-[10px] text-gray-400 mt-0.5 font-bold uppercase tracking-wider">{new Date(log.timestamp).toLocaleString('vi-VN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'})}</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="border-t border-gray-50 pt-2 space-y-1.5 bg-gray-50 p-2 rounded-lg">
                                            {log.items && log.items.slice(0, 3).map((item, idx) => {
                                                const mat = inventory.find(i => i.id === item.materialId);
                                                return (
                                                <div key={idx} className="flex justify-between text-xs text-gray-700">
                                                    <span className="truncate pr-2 font-medium">{mat?.name || item.materialId}</span>
                                                    <span className={cn("font-black whitespace-nowrap", isSubtract ? "text-red-600" : "text-green-600")}>
                                                        {isSubtract ? "-" : "+"}{item.qty || item.quantity || item.receivedQty}
                                                    </span>
                                                </div>
                                                )
                                            })}
                                            {log.items && log.items.length > 3 && (
                                                <div className="text-[10px] text-center text-gray-400 font-bold pt-1">
                                                    + {log.items.length - 3} vật tư khác
                                                </div>
                                            )}
                                        </div>

                                        <div className="text-[10px] text-gray-400 flex justify-between">
                                             <span>Thực hiện: <span className="font-bold text-gray-600">{log.staff || 'Staff'}</span></span>
                                        </div>
                                    </div>
                                )})
                            )}
                        </div>
                        
                        {recentAdjustments.length > 0 && (
                            <button className="w-full mt-4 text-xs font-bold text-indigo-600 hover:text-indigo-800 py-2 transition-colors flex justify-center items-center gap-1">
                                Xem tất cả lịch sử <ArrowUpRight className="w-3 h-3"/>
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* CONFIRMATION MODAL */}
            {showConfirmModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in slide-in-from-bottom-4">
                        <div className={cn(
                            "p-5 border-b flex items-center gap-3",
                            isRedMode ? "bg-red-50 border-red-100" : "bg-green-50 border-green-100"
                        )}>
                            <AlertTriangle className={cn("w-6 h-6", isRedMode ? "text-red-500" : "text-green-500")} />
                            <h2 className={cn("font-bold text-lg", isRedMode ? "text-red-900" : "text-green-900")}>Xác nhận {isRedMode ? "trừ kho" : "cộng kho"}</h2>
                        </div>
                        
                        <div className="p-6 space-y-5">
                            <div className="grid grid-cols-2 gap-y-3 text-sm border-b border-gray-100 pb-5">
                                <span className="text-gray-500 font-medium">Hướng:</span>
                                <span className={cn("font-black uppercase tracking-wider", isRedMode ? "text-red-600" : "text-green-600")}>{isRedMode ? "TRỪ KHO" : "CỘNG KHO"}</span>
                                
                                <span className="text-gray-500 font-medium">Lý do:</span>
                                <span className="font-bold text-gray-900">{getFinalReasonString()}</span>
                                
                                <span className="text-gray-500 font-medium">Ngày:</span>
                                <span className="font-bold text-gray-900">{new Date(date).toLocaleDateString('vi-VN')}</span>
                                
                                {note && (
                                    <>
                                        <span className="text-gray-500 font-medium">Ghi chú:</span>
                                        <span className="font-medium text-gray-800 col-span-2 pt-1 block">{note}</span>
                                    </>
                                )}
                            </div>

                            <div>
                                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Biến động tồn kho</h4>
                                <div className="space-y-2">
                                    {validation.validLines.map((line, idx) => {
                                        const material = inventory.find(m => m.id === line.materialId);
                                        const newStock = isRedMode ? material.stock - Number(line.qty) : material.stock + Number(line.qty);
                                        return (
                                            <div key={idx} className="flex justify-between items-center text-sm p-2 bg-gray-50 rounded-lg">
                                                <span className="font-medium text-gray-800 max-w-[150px] truncate">{material?.name}</span>
                                                <div className="flex items-center gap-3 font-mono">
                                                     <span className="text-gray-500 line-through decoration-gray-300">{material.stock}</span>
                                                     <ArrowUpRight className="w-3 h-3 text-gray-400 rotate-45"/>
                                                     <span className={cn("font-black", isRedMode ? "text-red-600" : "text-green-600")}>
                                                         {isRedMode ? `-${line.qty}` : `+${line.qty}`}
                                                     </span>
                                                     <span className="font-black text-gray-900 w-12 text-right">→ {newStock}</span>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        </div>

                        <div className="p-4 bg-gray-50 flex justify-end gap-3 border-t border-gray-100">
                            <button
                                onClick={() => setShowConfirmModal(false)}
                                className="px-5 py-2.5 rounded-xl font-bold text-gray-600 bg-white border border-gray-300 hover:bg-gray-100 transition-colors"
                            >
                                Hủy
                            </button>
                            <button
                                onClick={confirmSubmit}
                                className={cn(
                                    "px-6 py-2.5 rounded-xl font-bold text-white transition-colors shadow-lg",
                                    isRedMode ? "bg-red-600 hover:bg-red-700 shadow-red-200" : "bg-green-600 hover:bg-green-700 shadow-green-200"
                                )}
                            >
                                {isRedMode ? "Xác nhận trừ kho" : "Xác nhận cộng kho"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

