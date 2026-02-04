import { Plus, Search, Eye, Filter, Calendar, TrendingUp, Clock, PackageCheck } from "lucide-react";
import { cn } from "../../lib/utils";
import { useStore } from "../../lib/store";
import { useState } from "react";

const STATUS_Styles = {
    DRAFT: "bg-gray-100 text-gray-700 border-gray-200",
    ORDERED: "bg-blue-50 text-blue-700 border-blue-200 ring-1 ring-blue-100",
    COMPLETED: "bg-green-50 text-green-700 border-green-200",
    CANCELLED: "bg-red-50 text-red-700 border-red-200"
};

export default function PurchaseOrderList({ onNewPO, onSelectPO }) {
    const { purchaseOrders } = useStore();
    const [filterStatus, setFilterStatus] = useState('ALL');

    const filteredPOs = purchaseOrders.filter(po => {
        if (filterStatus !== 'ALL' && po.status !== filterStatus) return false;
        return true;
    });

    // --- Metrics Content ---
    const pendingOrders = purchaseOrders.filter(p => p.status === 'ORDERED').length;
    const incomingValue = purchaseOrders
        .filter(p => p.status === 'ORDERED')
        .reduce((acc, po) => acc + po.items.reduce((sum, i) => sum + (i.orderedQty * i.price), 0), 0);
    // -----------------------

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 h-full flex flex-col">

            {/* 1. Dashboard Metrics (New) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-5 rounded-xl border border-blue-100 shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-blue-50 flex items-center justify-center border border-blue-100">
                        <Clock className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-gray-500 uppercase">Đơn Chờ Xử Lý</p>
                        <h3 className="text-2xl font-bold text-gray-900 leading-tight">{pendingOrders}</h3>
                    </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-purple-100 shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-purple-50 flex items-center justify-center border border-purple-100">
                        <TrendingUp className="w-6 h-6 text-purple-600" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-gray-500 uppercase">Giá Trị Đang Về</p>
                        <h3 className="text-2xl font-bold text-gray-900 leading-tight">{incomingValue.toLocaleString()} ₫</h3>
                    </div>
                </div>

                <div className="bg-gradient-to-br from-gray-900 to-gray-800 p-5 rounded-xl text-white shadow-lg flex flex-col justify-center items-start">
                    <p className="text-xs font-bold text-gray-400 mb-1">THAO TÁC NHANH</p>
                    <button
                        onClick={onNewPO}
                        className="flex items-center gap-2 font-bold text-lg hover:text-blue-300 transition-colors"
                    >
                        <Plus className="w-5 h-5 bg-white/20 rounded-full p-1" /> Tạo Đơn Nhập Hàng
                    </button>
                </div>
            </div>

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
                        {['ALL', 'DRAFT', 'ORDERED', 'COMPLETED'].map(status => (
                            <button
                                key={status}
                                onClick={() => setFilterStatus(status)}
                                className={cn(
                                    "px-3 py-1 rounded text-xs font-bold transition-all",
                                    filterStatus === status ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-900"
                                )}
                            >
                                {status === 'ALL' ? 'Tất cả' : status}
                            </button>
                        ))}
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
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider w-56">Nhà Cung Cấp</th>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider w-64">Tóm Tắt Hàng Hóa</th>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider w-40 text-center">Đã Nhận</th>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider w-32 text-right">Tổng Tiền</th>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider w-32 text-center">Trạng Thái</th>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider w-32 text-right">Hành Động</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                            {filteredPOs.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="p-12 text-center">
                                        <div className="flex flex-col items-center gap-2 text-gray-400">
                                            <Search className="w-8 h-8 opacity-20" />
                                            <p className="text-sm">Không tìm thấy đơn hàng.</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                filteredPOs.map((po, idx) => {
                                    const totalQty = po.items.reduce((acc, i) => acc + i.orderedQty, 0);
                                    const receivedQty = po.items.reduce((acc, i) => acc + (i.receivedQty || 0), 0);
                                    const progress = totalQty > 0 ? (receivedQty / totalQty) * 100 : 0;

                                    // Summarize Items Text
                                    const firstItem = po.items[0];
                                    const summaryText = firstItem
                                        ? `${firstItem.note?.includes('From Set') ? firstItem.note.replace('From Set: ', '') : 'Nguyên liệu...'}`
                                        : 'Trống';
                                    const remainingCount = po.items.length - 1;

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
                                                    <span className="font-mono font-bold text-blue-600 group-hover:underline decoration-blue-300 underline-offset-2">{po.id}</span>
                                                    <span className="text-[10px] text-gray-400">{new Date(po.orderDate).toLocaleDateString('vi-VN')}</span>
                                                </div>
                                            </td>

                                            {/* Supplier */}
                                            <td className="px-4 py-2 font-semibold text-gray-700 whitespace-nowrap overflow-hidden text-ellipsis max-w-[200px]">
                                                {po.supplier}
                                            </td>

                                            {/* Summary */}
                                            <td className="px-4 py-2 text-gray-600">
                                                <div className="flex items-center gap-2">
                                                    <span className="truncate max-w-[150px]">{summaryText}</span>
                                                    {remainingCount > 0 && (
                                                        <span className="px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded text-[10px] font-bold">+{remainingCount}</span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Progress Bar */}
                                            <td className="px-4 py-2">
                                                <div className="flex flex-col gap-1 w-24 mx-auto">
                                                    <div className="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
                                                        <div
                                                            className={cn("h-full rounded-full transition-all duration-500", progress >= 100 ? "bg-green-500" : "bg-blue-500")}
                                                            style={{ width: `${progress}%` }}
                                                        ></div>
                                                    </div>
                                                    <div className="flex justify-between text-[10px] text-gray-400 font-mono">
                                                        <span>{receivedQty}</span>
                                                        <span>/</span>
                                                        <span>{totalQty}</span>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Total */}
                                            <td className="px-4 py-2 text-right font-mono font-medium text-gray-700">
                                                {po.items.reduce((acc, i) => acc + (i.orderedQty * i.price), 0).toLocaleString()} ₫
                                            </td>

                                            {/* Status */}
                                            <td className="px-4 py-2 text-center">
                                                <span className={cn(
                                                    "px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wide",
                                                    STATUS_Styles[po.status]
                                                )}>
                                                    {po.status}
                                                </span>
                                            </td>

                                            {/* Action */}
                                            <td className="px-4 py-2 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    {po.status === 'ORDERED' && (
                                                        <button
                                                            className="flex items-center gap-1 px-2 py-1 bg-green-50 text-green-700 border border-green-200 rounded text-[10px] font-bold hover:bg-green-100 transition-colors shadow-sm"
                                                            onClick={(e) => { e.stopPropagation(); onSelectPO(po); }}
                                                        >
                                                            <PackageCheck className="w-3 h-3" /> Nhập Kho
                                                        </button>
                                                    )}
                                                    <button className="text-gray-400 hover:text-blue-600 p-1 rounded-md hover:bg-blue-50 transition-colors">
                                                        <Eye className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Footer Pagination (Mock) */}
                <div className="bg-white border-t border-gray-200 p-2 flex items-center justify-between text-xs text-gray-500">
                    <span>Hiển thị 1 đến {filteredPOs.length} của {filteredPOs.length} đơn</span>
                    <div className="flex gap-1">
                        <button className="px-2 py-1 border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-50" disabled>Previous</button>
                        <button className="px-2 py-1 border border-gray-200 rounded bg-blue-50 text-blue-600 font-bold">1</button>
                        <button className="px-2 py-1 border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-50" disabled>Next</button>
                    </div>
                </div>
            </div>
        </div>
    );
}
