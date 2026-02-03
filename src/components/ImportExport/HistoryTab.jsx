import { useStore } from "../../lib/store";
import { ArrowDownLeft, ArrowUpRight, Filter } from "lucide-react";
import { cn } from "../../lib/utils";
import { useState } from "react";

export default function HistoryTab() {
    const { logs } = useStore();
    const [filterType, setFilterType] = useState("ALL"); // ALL | IMPORT | EXPORT | PRODUCTION

    const filteredLogs = logs.filter(l => {
        if (filterType === "ALL") return true;
        return l.type === filterType;
    });

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">

            <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                <h3 className="font-bold text-gray-700 flex items-center gap-2">
                    Lịch sử giao dịch
                    <span className="px-2 py-0.5 bg-gray-100 rounded text-xs text-gray-500">{filteredLogs.length} records</span>
                </h3>

                <div className="flex items-center gap-3">
                    <div className="flex bg-gray-100 p-0.5 rounded-lg">
                        {['ALL', 'IMPORT', 'EXPORT', 'PRODUCTION'].map(type => (
                            <button
                                key={type}
                                onClick={() => setFilterType(type)}
                                className={cn(
                                    "px-3 py-1.5 text-xs font-bold rounded-md transition-all",
                                    filterType === type ? "bg-white text-gray-900 shadow-sm" : "text-gray-400 hover:text-gray-700 hover:bg-gray-200/50"
                                )}
                            >
                                {type === 'ALL' ? 'All' : type.charAt(0) + type.slice(1).toLowerCase()}
                            </button>
                        ))}
                    </div>

                    <button
                        className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
                        onClick={() => alert("CSV Download feature coming soon!")}
                    >
                        Export CSV
                    </button>
                </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 border-b border-gray-100">
                        <tr>
                            <th className="p-4 text-gray-500 font-medium">Thời gian</th>
                            <th className="p-4 text-gray-500 font-medium">Loại</th>
                            <th className="p-4 text-gray-500 font-medium">Chi tiết (Items)</th>
                            <th className="p-4 text-gray-500 font-medium">Lý do / NCC</th>
                            <th className="p-4 text-gray-500 font-medium">User</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                        {filteredLogs.length > 0 ? filteredLogs.map(log => (
                            <tr key={log.id} className="hover:bg-gray-50">
                                <td className="p-4 text-gray-600 font-mono text-xs">
                                    {new Date(log.timestamp).toLocaleString('vi-VN')}
                                </td>
                                <td className="p-4">
                                    <span className={cn(
                                        "px-2 py-1 rounded text-xs font-bold flex items-center gap-1 w-fit",
                                        log.type === 'IMPORT' ? "bg-green-100 text-green-700" :
                                            log.type === 'EXPORT' ? "bg-red-100 text-red-700" : "bg-blue-100 text-blue-700"
                                    )}>
                                        {log.type === 'IMPORT' && <ArrowDownLeft className="w-3 h-3" />}
                                        {log.type === 'EXPORT' && <ArrowUpRight className="w-3 h-3" />}
                                        {log.type}
                                    </span>
                                </td>
                                <td className="p-4">
                                    {log.items ? (
                                        <div className="space-y-1">
                                            {log.items.map((item, idx) => (
                                                <div key={idx} className="text-xs text-gray-700">
                                                    <span className="font-bold">{item.qty}</span> x {item.materialId}
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <span className="text-gray-400">-</span>
                                    )}
                                </td>
                                <td className="p-4 text-gray-800 font-medium">
                                    {log.reason || log.productSku || '-'}
                                </td>
                                <td className="p-4 text-gray-500 text-xs">
                                    {log.staff}
                                </td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan="5" className="p-8 text-center text-gray-400">Chưa có giao dịch nào</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
