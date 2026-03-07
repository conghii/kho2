import { Plus, Search, Eye, Filter, Calendar, TrendingUp, Clock, PackageCheck, AlertCircle, ShoppingCart, ChevronDown, ChevronUp, Edit, Send, CheckCircle, ClipboardCheck } from "lucide-react";
import { cn } from "../../lib/utils";
import { useStore } from "../../lib/store";
import { useState, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { getPurchaseSuggestions } from "../../lib/poHelpers";

const STATUS_Styles = {
    DRAFT: "bg-gray-100 text-gray-700 border-gray-200",
    ORDERED: "bg-blue-50 text-blue-700 border-blue-200 ring-1 ring-blue-100",
    PARTIAL: "bg-amber-50 text-amber-700 border-amber-200",
    COMPLETED: "bg-green-50 text-green-700 border-green-200",
    CANCELLED: "bg-red-50 text-red-700 border-red-200"
};

const STATUS_TEXT = {
    DRAFT: "Nháp",
    ORDERED: "Đã đặt",
    PARTIAL: "Đang nhận",
    COMPLETED: "Hoàn thành",
    CANCELLED: "Đã hủy"
};

export default function PurchaseOrderList({ onNewPO, onSelectPO, onReceivePO }) {
    const { purchaseOrders, inventory, products, logs } = useStore();
    const [filterStatus, setFilterStatus] = useState('ALL');
    const [showSuggestions, setShowSuggestions] = useState(true);
    const [searchParams, setSearchParams] = useSearchParams();

    const filteredPOs = purchaseOrders.filter(po => {
        if (filterStatus !== 'ALL' && po.status !== filterStatus) return false;
        return true;
    });

    // --- Metrics Content ---
    const pendingOrders = purchaseOrders.filter(p => p.status === 'ORDERED' || p.status === 'PARTIAL').length;
    const incomingValue = purchaseOrders
        .filter(p => p.status === 'ORDERED' || p.status === 'PARTIAL')
        .reduce((acc, po) => acc + po.items.reduce((sum, i) => sum + ((i.orderedQty - (i.receivedQty || 0)) * (i.price || 0)), 0), 0);

    // Check suggestions
    const suggestions = useMemo(() => getPurchaseSuggestions(inventory, purchaseOrders, products, logs), [inventory, purchaseOrders, products, logs]);
    const criticalNeeds = suggestions.filter(s => s.severity === 'critical');

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 h-full flex flex-col">

            {/* 1. Dashboard Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-blue-50 flex items-center justify-center border border-blue-100">
                        <Clock className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-gray-500 uppercase">Đơn Chờ Xử Lý</p>
                        <h3 className="text-2xl font-bold text-gray-900 leading-tight">{pendingOrders}</h3>
                    </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-purple-50 flex items-center justify-center border border-purple-100">
                        <TrendingUp className="w-6 h-6 text-purple-600" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-gray-500 uppercase">Giá Trị Đang Về</p>
                        <h3 className="text-2xl font-bold text-gray-900 leading-tight">{incomingValue.toLocaleString()} ₫</h3>
                    </div>
                </div>

                <div className={cn("p-5 rounded-xl border shadow-sm flex items-center justify-between cursor-pointer transition-colors", criticalNeeds.length > 0 ? "bg-red-50 border-red-100 hover:bg-red-100/50" : "bg-white border-gray-100 hover:bg-gray-50")} onClick={() => setShowSuggestions(true)}>
                    <div className="flex items-center gap-4">
                        <div className={cn("w-12 h-12 rounded-lg flex items-center justify-center border", criticalNeeds.length > 0 ? "bg-red-100 border-red-200" : "bg-green-50 border-green-100")}>
                            {criticalNeeds.length > 0 ? <AlertCircle className="w-6 h-6 text-red-600" /> : <CheckCircle className="w-6 h-6 text-green-600" />}
                        </div>
                        <div>
                            <p className="text-sm font-bold text-gray-500 uppercase">NL Cần Mua Gấp</p>
                            <h3 className={cn("text-2xl font-bold leading-tight", criticalNeeds.length > 0 ? "text-red-700" : "text-gray-900")}>
                                {criticalNeeds.length}
                            </h3>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col justify-center">
                    <button
                        onClick={onNewPO}
                        className="flex items-center justify-center gap-2 h-[88px] bg-indigo-600 text-white rounded-xl shadow-md hover:bg-indigo-700 transition-colors font-bold text-lg"
                    >
                        <Plus className="w-5 h-5" /> Tạo Đơn Nhập Hàng
                    </button>
                </div>
            </div>

            {/* PURCHASE SUGGESTIONS WIDGET */}
            {suggestions.length > 0 && (
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden animate-in fade-in slide-in-from-top-4">
                    <button
                        onClick={() => setShowSuggestions(!showSuggestions)}
                        className="w-full px-5 py-3 flex items-center justify-between bg-amber-50 hover:bg-amber-100/50 transition-colors border-b border-amber-100"
                    >
                        <div className="flex items-center gap-2">
                            <ShoppingCart className="w-5 h-5 text-amber-600" />
                            <h3 className="font-bold text-amber-900">Gợi Ý Mua Hàng <span className="font-normal text-amber-700 ml-1">({suggestions.length} nguyên liệu cần bổ sung)</span></h3>
                        </div>
                        {showSuggestions ? <ChevronUp className="w-5 h-5 text-amber-600" /> : <ChevronDown className="w-5 h-5 text-amber-600" />}
                    </button>
                    {showSuggestions && (
                        <div className="p-0 overflow-x-auto">
                            <table className="w-full text-left text-sm border-collapse min-w-[800px]">
                                <thead className="bg-gray-50 border-b text-xs font-bold text-gray-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Nguyên liệu</th>
                                        <th className="px-5 py-3 text-center">Tồn kho</th>
                                        <th className="px-5 py-3 text-center">Ảnh hưởng</th>
                                        <th className="px-5 py-3 text-center">Đã đặt</th>
                                        <th className="px-5 py-3 text-center">Gợi ý mua</th>
                                        <th className="px-5 py-3 text-right">Hành động</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {suggestions.map((s, idx) => (
                                        <tr key={s.id} className={s.severity === 'critical' ? 'bg-red-50/20' : ''}>
                                            <td className="px-5 py-3 font-medium text-gray-900 flex items-center gap-2">
                                                <div className={cn("w-2 h-2 rounded-full", s.severity === 'critical' ? 'bg-red-500' : s.severity === 'warning' ? 'bg-amber-500' : 'bg-blue-500')} />
                                                <span>{s.name}</span>
                                                <span className="text-gray-400 text-xs">({s.sku || s.id})</span>
                                            </td>
                                            <td className={cn("px-5 py-3 text-center font-mono font-bold", s.stock === 0 ? "text-red-500" : "text-gray-700")}>
                                                {s.stock}
                                            </td>
                                            <td className="px-5 py-3 text-center text-gray-600">
                                                {s.affectedProducts} SP
                                            </td>
                                            <td className="px-5 py-3 text-center">
                                                {s.existingPO ? (
                                                    <span className="text-blue-600 font-semibold hover:underline cursor-pointer" onClick={() => onSelectPO(s.existingPO)}>
                                                        {s.existingPO.id} ({s.onOrder})
                                                    </span>
                                                ) : (
                                                    <span className="text-red-400 font-bold">Chưa</span>
                                                )}
                                            </td>
                                            <td className="px-5 py-3 text-center font-bold text-gray-800">
                                                {s.suggestedQty}
                                            </td>
                                            <td className="px-5 py-3 text-right">
                                                <button
                                                    onClick={() => {
                                                        const newParams = new URLSearchParams(searchParams);
                                                        newParams.set('tab', 'import');
                                                        newParams.set('action', 'create');
                                                        newParams.set('materialId', s.id);
                                                        newParams.set('qty', s.suggestedQty.toString());
                                                        setSearchParams(newParams);
                                                    }}
                                                    className="px-3 py-1 bg-white border border-gray-200 text-indigo-600 hover:bg-indigo-50 hover:border-indigo-200 font-bold text-xs flex items-center gap-1 shrink-0 rounded ml-auto"
                                                >
                                                    <Plus className="w-3 h-3" /> Tạo PO
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                    {/* Critical Needs Bulk Action could go here */}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* 2. Advanced Filters Bar */}
            <div className="bg-white p-3 rounded-lg border border-gray-200 flex flex-wrap items-center justify-between gap-4 shadow-sm">

                {/* Left: Filters */}
                <div className="flex items-center gap-3 overflow-x-auto pb-1 md:pb-0">
                    {/* Search */}
                    <div className="relative group">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-blue-500" />
                        <input
                            type="text"
                            placeholder="Tìm mã đơn, NCC..."
                            className="pl-9 pr-3 py-1.5 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 w-48 transition-all"
                        />
                    </div>

                    {/* Status Tabs (Compact) */}
                    <div className="flex bg-gray-100 p-0.5 rounded-md">
                        {['ALL', 'DRAFT', 'ORDERED', 'COMPLETED'].map(status => {
                            const count = status === 'ALL' ? purchaseOrders.length : purchaseOrders.filter(p => p.status === status || (status === 'ORDERED' && p.status === 'PARTIAL')).length;
                            return (
                                <button
                                    key={status}
                                    onClick={() => setFilterStatus(status)}
                                    className={cn(
                                        "px-3 py-1 rounded text-xs font-bold transition-all flex items-center gap-1 whitespace-nowrap",
                                        filterStatus === status ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-900"
                                    )}
                                >
                                    {status === 'ALL' ? 'Tất cả' : STATUS_TEXT[status]}
                                    <span className="px-1.5 py-0.5 rounded-full bg-gray-200 text-gray-600 text-[10px]">{count}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Right: Actions */}
                <button
                    onClick={onNewPO}
                    className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white rounded-md text-sm font-bold hover:bg-blue-700 shadow-sm transition-all active:scale-95 md:hidden"
                >
                    <Plus className="w-4 h-4" /> Tạo PO
                </button>
            </div>

            {/* 3. Enterprise Data Grid */}
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm flex-1 overflow-hidden flex flex-col">
                <div className="overflow-auto flex-1">
                    <table className="w-full text-left border-collapse min-w-[1000px]">
                        {/* Sticky Header */}
                        <thead className="bg-gray-50 border-b border-gray-200 sticky top-0 z-10 shadow-sm">
                            <tr>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider w-32 whitespace-nowrap">Mã PO</th>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider w-40">Nhà Cung Cấp</th>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider min-w-[200px]">Tóm Tắt Hàng Hóa</th>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider w-32 text-center">Dự Kiến Theo Mua</th>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider w-40 text-center">Đã Nhận</th>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider w-32 text-right">Tổng Tiền</th>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider w-32 text-center">Trạng Thái</th>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider w-40 text-right">Hành Động</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                            {filteredPOs.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="p-16 text-center">
                                        <div className="flex flex-col items-center gap-4 text-gray-400 max-w-sm mx-auto">
                                            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center">
                                                <ClipboardCheck className="w-8 h-8 text-gray-400" />
                                            </div>
                                            <div>
                                                <h3 className="text-gray-900 font-bold mb-1 borderborder">Chưa có đơn nhập hàng nào</h3>
                                                <p className="text-sm">Hiện có {suggestions.length > 0 ? <span className="font-bold text-red-500">{criticalNeeds.length}</span> : 0} nguyên liệu đang hết hàng. Bắt đầu phiên nhập kho ngay.</p>
                                            </div>
                                            <button
                                                onClick={onNewPO}
                                                className="px-4 py-2 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 transition"
                                            >
                                                Tạo đơn đầu tiên →
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                filteredPOs.map((po, idx) => {
                                    const totalQty = po.items.reduce((acc, i) => acc + i.orderedQty, 0);
                                    const receivedQty = po.items.reduce((acc, i) => acc + (i.receivedQty || 0), 0);
                                    const progress = totalQty > 0 ? Math.min(100, (receivedQty / totalQty) * 100) : 0;

                                    // Summarize Items Text
                                    const firstItem = po.items[0];
                                    const matInfo = inventory.find(m => m.id === firstItem?.materialId);
                                    const summaryText = matInfo ? `${matInfo.name} (${firstItem.orderedQty})` : 'Nguyên liệu...';
                                    const remainingCount = po.items.length - 1;

                                    // Calculate delivery status
                                    const today = new Date().toISOString().split('T')[0];
                                    const expectedDate = po.receivedDate ? new Date(po.receivedDate) : null;
                                    const isOverdue = expectedDate && po.receivedDate < today && po.status !== 'COMPLETED';

                                    return (
                                        <tr
                                            key={po.id}
                                            className={cn(
                                                "group transition-colors text-sm",
                                                idx % 2 === 0 ? "bg-white" : "bg-gray-50/50",
                                                "hover:bg-blue-50/50 cursor-pointer"
                                            )}
                                            onClick={() => onSelectPO(po)}
                                        >
                                            {/* ID */}
                                            <td className="px-4 py-2 border-r border-transparent group-hover:border-gray-100">
                                                <div className="flex flex-col">
                                                    <span className="font-mono font-bold text-blue-600 group-hover:underline decoration-blue-300 underline-offset-2 w-28 truncate">{po.id}</span>
                                                    <span className="text-[10px] text-gray-400">{new Date(po.orderDate).toLocaleDateString('vi-VN')}</span>
                                                </div>
                                            </td>

                                            {/* Supplier */}
                                            <td className="px-4 py-2 font-semibold text-gray-700 whitespace-nowrap overflow-hidden text-ellipsis max-w-[150px]">
                                                {po.supplier || 'Nhiều NCC'}
                                            </td>

                                            {/* Summary */}
                                            <td className="px-4 py-2 text-gray-600 group/summary relative">
                                                <div className="flex items-center gap-2">
                                                    <span className="truncate max-w-[180px] text-xs font-semibold">{summaryText}</span>
                                                    {remainingCount > 0 && (
                                                        <span className="px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded text-[10px] font-bold">+{remainingCount} khác</span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Expected Delivery Date */}
                                            <td className="px-4 py-2 text-center text-xs">
                                                {po.status === 'COMPLETED' ? (
                                                    <span className="text-gray-400">—</span>
                                                ) : expectedDate ? (
                                                    <div className="flex flex-col items-center">
                                                        <span className={cn("font-medium", isOverdue ? "text-red-500" : "text-gray-600")}>
                                                            {expectedDate.toLocaleDateString('vi-VN')}
                                                        </span>
                                                        {isOverdue && <span className="text-[10px] text-red-500 font-bold bg-red-50 px-1 rounded mt-0.5">Trễ hạn</span>}
                                                    </div>
                                                ) : (
                                                    <span className="text-gray-400">Chưa xếp</span>
                                                )}
                                            </td>

                                            {/* Progress Bar */}
                                            <td className="px-4 py-2">
                                                <div className="flex flex-col gap-1 w-28 mx-auto">
                                                    <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden border border-gray-100">
                                                        <div
                                                            className={cn("h-full rounded-full transition-all duration-500", progress >= 100 ? "bg-green-500" : "bg-blue-500")}
                                                            style={{ width: `${progress}%` }}
                                                        ></div>
                                                    </div>
                                                    <div className="flex justify-between text-[10px] text-gray-500 font-mono font-medium">
                                                        <span>{receivedQty}</span>
                                                        <span>{progress.toFixed(0)}%</span>
                                                        <span>{totalQty}</span>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Total */}
                                            <td className="px-4 py-2 text-right font-mono font-medium text-gray-700">
                                                {po.items.reduce((acc, i) => acc + ((i.orderedQty || 0) * (i.price || 0)), 0).toLocaleString()} ₫
                                            </td>

                                            {/* Status */}
                                            <td className="px-4 py-2 text-center">
                                                <span className={cn(
                                                    "px-2 py-1 rounded-full text-[10px] font-bold border uppercase tracking-wide",
                                                    STATUS_Styles[po.status] || STATUS_Styles['DRAFT']
                                                )}>
                                                    {STATUS_TEXT[po.status] || po.status}
                                                </span>
                                            </td>

                                            {/* Action */}
                                            <td className="px-4 py-2 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    {po.status === 'DRAFT' && (
                                                        <>
                                                            <button className="text-gray-400 hover:text-blue-600 p-1.5 rounded bg-gray-50 hover:bg-blue-50 transition-colors tooltip" title="Chỉnh sửa">
                                                                <Edit className="w-4 h-4" />
                                                            </button>
                                                            <button className="text-gray-400 hover:text-green-600 p-1.5 rounded bg-gray-50 hover:bg-green-50 transition-colors tooltip" title="Gửi đơn">
                                                                <Send className="w-4 h-4" />
                                                            </button>
                                                        </>
                                                    )}
                                                    {(po.status === 'ORDERED' || po.status === 'PARTIAL') && (
                                                        <button
                                                            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded shadow-sm hover:bg-indigo-100 hover:border-indigo-300 font-bold text-xs transition-colors"
                                                            onClick={(e) => { e.stopPropagation(); onReceivePO(po); }}
                                                        >
                                                            <PackageCheck className="w-3.5 h-3.5" /> Nhận
                                                        </button>
                                                    )}
                                                    {po.status === 'COMPLETED' && (
                                                        <button className="flex items-center justify-center text-gray-400 hover:text-gray-700 p-1.5 rounded bg-gray-50 hover:bg-gray-100 transition-colors tooltip px-3" title="Xem">
                                                            <Eye className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Footer Pagination */}
                {filteredPOs.length > 0 && (
                    <div className="bg-white border-t border-gray-200 p-2 flex items-center justify-between text-xs text-gray-500">
                        <span>Hiển thị 1 đến {filteredPOs.length} của {filteredPOs.length} đơn</span>
                        <div className="flex gap-1">
                            <button className="px-2 py-1 border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-50" disabled>Previous</button>
                            <button className="px-2 py-1 border border-gray-200 rounded bg-blue-50 text-blue-600 font-bold">1</button>
                            <button className="px-2 py-1 border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-50" disabled>Next</button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
