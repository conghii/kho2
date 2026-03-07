import { useState, useMemo } from "react";
import { useStore } from "../../lib/store";
import { Calculator, X, Search, CheckCircle, ArrowRight, Save, LayoutGrid } from "lucide-react";
import { cn } from "../../lib/utils";

export default function BulkCountModal({ onClose }) {
    const { inventory, adjustStock } = useStore();
    
    // Support filtering by group if needed (default to all)
    const [searchQuery, setSearchQuery] = useState("");
    const [filterGroup, setFilterGroup] = useState("all");

    // Local state for counts: { materialId: actualCountNumber }
    // Initialize with system count to make it easier, or leave null to denote "not counted yet"
    // Let's initialize with system counts for faster "approve all" workflow
    const [counts, setCounts] = useState(() => {
        const initial = {};
        inventory.forEach(m => initial[m.id] = m.stock);
        return initial;
    });

    // Computed Differences
    const countData = useMemo(() => {
        return inventory
            .filter(m => {
                if (filterGroup !== 'all' && m.group !== filterGroup && m.type !== filterGroup) return false;
                if (searchQuery && !m.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
                return true;
            })
            .map(m => {
                const actualCount = counts[m.id] !== undefined && counts[m.id] !== "" ? Number(counts[m.id]) : m.stock;
                const diff = actualCount - m.stock;
                return {
                    id: m.id,
                    name: m.name,
                    unit: m.unit,
                    systemCount: m.stock,
                    actualCount: counts[m.id] !== undefined ? counts[m.id] : m.stock, // raw string/number for input binding
                    diff: diff
                };
            });
    }, [inventory, counts, searchQuery, filterGroup]);

    // Summary stats for floating action bar
    const summary = useMemo(() => {
        const allItems = inventory.map(m => {
            const actual = counts[m.id] !== undefined && counts[m.id] !== "" ? Number(counts[m.id]) : m.stock;
            return { id: m.id, diff: actual - m.stock };
        });

        const discrepancies = allItems.filter(i => i.diff !== 0);
        return {
            total: allItems.length,
            matched: allItems.length - discrepancies.length,
            discrepanciesCount: discrepancies.length,
            itemsToAdd: discrepancies.filter(d => d.diff > 0),
            itemsToSub: discrepancies.filter(d => d.diff < 0)
        };
    }, [inventory, counts]);

    const handleCountChange = (id, val) => {
        setCounts(prev => ({ ...prev, [id]: val }));
    };

    const submitCount = () => {
        if (summary.discrepanciesCount === 0) {
            alert("Mọi thứ đều khớp! Không có điều chỉnh nào được tạo.");
            onClose();
            return;
        }

        const date = new Date().toISOString().split('T')[0];
        const baseNote = `Kiểm kê kho hàng loạt (${new Date().toLocaleDateString('vi-VN')})`;

        // Process Additions
        if (summary.itemsToAdd.length > 0) {
            adjustStock({
                type: 'ADJUST_ADD',
                items: summary.itemsToAdd.map(i => ({ materialId: i.id, qty: i.diff })),
                reason: `Kiểm kê thừa - ${baseNote}`,
                date,
                staff: 'Staff User'
            });
        }

        // Process Subtractions
        if (summary.itemsToSub.length > 0) {
            adjustStock({
                type: 'ADJUST_SUB',
                items: summary.itemsToSub.map(i => ({ materialId: i.id, qty: Math.abs(i.diff) })),
                reason: `Kiểm kê thiếu - ${baseNote}`,
                date,
                staff: 'Staff User'
            });
        }

        onClose();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95">
                
                {/* Header */}
                <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-indigo-100 text-indigo-600 rounded-xl flex items-center justify-center">
                            <Calculator className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="font-bold text-xl text-gray-900">Kiểm Kê Kho Bãi</h2>
                            <p className="text-sm text-gray-500">Đối chiếu và cấp quyền tự động điều chỉnh hệ thống</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                {/* Toolbar */}
                <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row gap-4 justify-between bg-white z-10">
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                        <div className="relative w-full sm:w-64">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Tìm vật tư..."
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                className="w-full pl-9 pr-4 py-2 bg-gray-50 border-gray-200 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                            />
                        </div>
                        <select
                            className="p-2 bg-gray-50 border-gray-200 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500 font-medium font-bold text-gray-600"
                            value={filterGroup}
                            onChange={(e) => setFilterGroup(e.target.value)}
                        >
                            <option value="all">Tất cả danh mục</option>
                            <option value="Raw Material">Raw Material</option>
                            <option value="Packaging">Packaging</option>
                            <option value="Consumable">Consumable</option>
                        </select>
                    </div>
                </div>

                {/* Table Area */}
                <div className="flex-1 overflow-y-auto bg-gray-50/30">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-white sticky top-0 z-10 shadow-sm outline outline-1 outline-gray-200">
                            <tr className="text-xs text-gray-500 uppercase font-black tracking-wider">
                                <th className="p-4">Vật Tư</th>
                                <th className="p-4 text-center w-32 border-l border-gray-100">Tồn Hệ Thống</th>
                                <th className="p-4 text-center w-40 border-l border-gray-100">Tồn Thực Tế <span className="text-red-500">*</span></th>
                                <th className="p-4 text-center w-32 border-l border-gray-100">Chênh Lệch</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {countData.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="p-8 text-center text-gray-400 font-medium bg-white">
                                        Không tìm thấy kết quả.
                                    </td>
                                </tr>
                            ) : countData.map(item => {
                                const diff = item.diff;
                                let diffClass = "text-gray-400";
                                let diffIcon = <CheckCircle className="w-4 h-4 text-green-500 inline-block mr-1" />;
                                if (diff > 0) {
                                    diffClass = "text-green-600 bg-green-50 font-black px-2 py-0.5 rounded";
                                    diffIcon = <span className="text-green-500 mr-1 opacity-80 font-black">↑</span>;
                                } else if (diff < 0) {
                                    diffClass = "text-red-600 bg-red-50 font-black px-2 py-0.5 rounded";
                                    diffIcon = <span className="text-red-500 mr-1 opacity-80 font-black">↓</span>;
                                }

                                return (
                                <tr key={item.id} className="bg-white hover:bg-indigo-50/30 transition-colors group">
                                    <td className="p-4">
                                        <p className="font-bold text-gray-900">{item.name}</p>
                                        <p className="font-mono text-xs text-gray-400">{item.id}</p>
                                    </td>
                                    <td className="p-4 text-center border-l border-gray-50">
                                        <span className="font-bold text-gray-400 line-through decoration-gray-300">
                                            {item.systemCount}
                                        </span>
                                        <span className="text-xs text-gray-400 ml-1">{item.unit}</span>
                                    </td>
                                    <td className="p-4 text-center border-l border-indigo-50 bg-indigo-50/10">
                                        <input
                                            type="number"
                                            min="0"
                                            className={cn(
                                                "w-24 p-2 border rounded-lg text-center font-black text-lg outline-none transition-all",
                                                diff === 0 ? "border-transparent bg-transparent text-gray-700" :
                                                diff > 0 ? "border-green-300 bg-green-50 text-green-700 focus:ring-2 focus:ring-green-400" :
                                                "border-red-300 bg-red-50 text-red-700 focus:ring-2 focus:ring-red-400"
                                            )}
                                            value={item.actualCount}
                                            onChange={e => handleCountChange(item.id, e.target.value)}
                                            onFocus={(e) => e.target.select()}
                                        />
                                    </td>
                                    <td className="p-4 text-center border-l border-gray-50">
                                        {diff === 0 ? (
                                            <span className="text-gray-300 text-xs font-bold inline-flex items-center gap-1">Khớp <CheckCircle className="w-3 h-3"/></span>
                                        ) : (
                                            <span className={cn("inline-block", diffClass)}>
                                                {diffIcon}
                                                {diff > 0 ? "+" : ""}{diff}
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            )})}
                        </tbody>
                    </table>
                </div>

                {/* Footer Action Bar */}
                <div className="p-4 sm:p-5 bg-white border-t border-gray-200 shadow-[0_-10px_30px_-15px_rgba(0,0,0,0.1)] flex flex-col sm:flex-row justify-between items-center gap-4">
                    <div className="flex items-center gap-4 sm:gap-8 text-sm w-full sm:w-auto overflow-x-auto pb-2 sm:pb-0">
                        <div className="whitespace-nowrap flex flex-col">
                            <span className="text-gray-400 font-bold uppercase text-[10px] tracking-widest">Tổng vật tư</span>
                            <span className="font-black text-gray-900 text-lg">{summary.total}</span>
                        </div>
                        <div className="w-px h-8 bg-gray-200"></div>
                        <div className="whitespace-nowrap flex flex-col">
                            <span className="text-green-600 font-bold uppercase text-[10px] tracking-widest">Khớp hệ thống</span>
                            <span className="font-black text-green-600 text-lg flex items-center gap-1">{summary.matched} <CheckCircle className="w-4 h-4 opacity-50"/></span>
                        </div>
                        <div className="w-px h-8 bg-gray-200"></div>
                        <div className="whitespace-nowrap flex flex-col">
                            <span className={cn("font-bold uppercase text-[10px] tracking-widest", summary.discrepanciesCount > 0 ? "text-orange-500" : "text-gray-400")}>Chênh lệch</span>
                            <span className={cn("font-black text-lg", summary.discrepanciesCount > 0 ? "text-orange-600" : "text-gray-400")}>{summary.discrepanciesCount}</span>
                        </div>
                    </div>

                    <button
                        onClick={submitCount}
                        className={cn(
                            "w-full sm:w-auto px-8 py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg",
                            summary.discrepanciesCount > 0 
                            ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-200" 
                            : "bg-gray-100 text-gray-500 border border-gray-200 shadow-none hover:bg-gray-200"
                        )}
                    >
                        {summary.discrepanciesCount > 0 ? (
                            <>
                                Tự Động Định Khoản ({summary.discrepanciesCount}) <ArrowRight className="w-5 h-5" />
                            </>
                        ) : (
                            <>
                                Hoàn Tất Khớp Kho <CheckCircle className="w-5 h-5" />
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}
