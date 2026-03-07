import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import ImportTab from "../components/ImportExport/ImportTab";
import ExportTab from "../components/ImportExport/ExportTab";
import HistoryTab from "../components/ImportExport/HistoryTab";
import FBAShipmentTab from "../components/ImportExport/FBAShipmentTab";
import { ArrowDownLeft, ArrowUpRight, Clock, Info, Truck, Settings2 } from "lucide-react";
import { cn } from "../lib/utils";

const TABS = [
    { id: "import", label: "Nhập Kho", icon: ArrowDownLeft, color: "text-green-600" },
    { id: "fba", label: "Gửi Hàng FBA", icon: Truck, color: "text-orange-600" },
    { id: "export", label: "Điều chỉnh / Khác", icon: Settings2, color: "text-red-500" },
    { id: "history", label: "Lịch sử", icon: Clock, color: "text-blue-600" },
];

export default function ImportExport() {
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = searchParams.get("tab") || "import";

    const setActiveTab = (tabId) => {
        setSearchParams({ tab: tabId });
    };


    return (
        <div className="space-y-6">

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Nhập / Xuất Kho</h1>
                    <p className="text-gray-500">Quản lý nhập hàng và các biến động kho</p>
                </div>

                <div className="flex bg-gray-100 p-1 rounded-xl overflow-x-auto">
                    {TABS.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={cn(
                                "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap",
                                activeTab === tab.id
                                    ? "bg-white text-gray-900 shadow-sm"
                                    : "text-gray-500 hover:text-gray-700 hover:bg-gray-200/50"
                            )}
                        >
                            <tab.icon className={cn("w-4 h-4", activeTab === tab.id ? tab.color : "text-gray-400")} />
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Hint Box based on Tab */}
            <div className={cn(
                "p-4 rounded-xl border text-sm flex items-start gap-3",
                activeTab === 'import' ? "bg-blue-50 border-blue-100 text-blue-700" :
                    activeTab === 'fba' ? "bg-orange-50 border-orange-100 text-orange-800" :
                        activeTab === 'export' ? "bg-red-50 border-red-100 text-red-700" :
                            "bg-gray-50 border-gray-100 text-gray-600"
            )}>
                <Info className="w-5 h-5 shrink-0" />
                {activeTab === 'import' && <p>Sử dụng khi nhập nguyên liệu mới từ Nhà Cung Cấp. Tồn kho sẽ được <strong>cộng thêm</strong>.</p>}
                {activeTab === 'fba' && <p>Quản lý các lô hàng gửi đi Amazon FBA. Tồn kho Local sẽ chuyển sang Inbound.</p>}
                {activeTab === 'export' && <p><strong>Điều chỉnh tồn kho:</strong> cộng thêm khi phát hiện thừa, trừ đi khi hư hỏng / mất / xuất mẫu. Mọi thay đổi được ghi nhận trong lịch sử kho.</p>}
                {activeTab === 'history' && <p>Xem lại toàn bộ lịch sử nhập xuất và sản xuất của hệ thống.</p>}
            </div>

            <div className="min-h-[500px]">
                {activeTab === 'import' && <ImportTab />}
                {activeTab === 'fba' && <FBAShipmentTab />}
                {activeTab === 'export' && <ExportTab />}
                {activeTab === 'history' && <HistoryTab />}
            </div>

        </div>
    );
}

