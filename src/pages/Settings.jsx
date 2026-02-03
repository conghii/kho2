import { useState } from "react";
import { Users, AlertCircle, Ruler, Save } from "lucide-react";
import { cn } from "../lib/utils";

export default function Settings() {
    const [activeTab, setActiveTab] = useState("USERS");

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Cài Đặt Hệ Thống</h1>
                <p className="text-gray-500">Quản lý người dùng, lý do xuất kho và đơn vị tính.</p>
            </div>

            <div className="flex bg-gray-100 p-1 rounded-xl w-fit">
                {[
                    { id: "USERS", label: "Người Dùng", icon: Users },
                    { id: "REASONS", label: "Lý Do Hủy/Xuất", icon: AlertCircle },
                    { id: "UNITS", label: "Đơn Vị Tính", icon: Ruler },
                ].map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                            "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all",
                            activeTab === tab.id ? "bg-white shadow-sm text-blue-700" : "text-gray-500 hover:text-gray-800"
                        )}
                    >
                        <tab.icon className="w-4 h-4" />
                        {tab.label}
                    </button>
                ))}
            </div>

            <div className="bg-white rounded-xl border border-gray-200 min-h-[400px] p-8 flex flex-col items-center justify-center text-gray-400">
                {activeTab === 'USERS' && (
                    <div className="text-center">
                        <Users className="w-16 h-16 mx-auto mb-4 opacity-20" />
                        <h3 className="text-lg font-bold text-gray-800">Quản lý Nhân Viên</h3>
                        <p className="max-w-md mx-auto mt-2">Tính năng này đang được phát triển. Bạn sẽ có thể thêm, xóa, và phân quyền cho nhân viên tại đây.</p>
                    </div>
                )}
                {activeTab === 'REASONS' && (
                    <div className="text-center">
                        <AlertCircle className="w-16 h-16 mx-auto mb-4 opacity-20" />
                        <h3 className="text-lg font-bold text-gray-800">Lý Do Xuất Hủy</h3>
                        <p className="max-w-md mx-auto mt-2">Quản lý các mã lý do (Reason Codes) để sử dụng trong QC và Xuất kho.</p>
                    </div>
                )}
                {activeTab === 'UNITS' && (
                    <div className="text-center">
                        <Ruler className="w-16 h-16 mx-auto mb-4 opacity-20" />
                        <h3 className="text-lg font-bold text-gray-800">Đơn Vị Tính</h3>
                        <p className="max-w-md mx-auto mt-2">Cấu hình các đơn vị đo lường cho hệ thống (kg, g, cái, bộ, ...).</p>
                    </div>
                )}
            </div>
        </div>
    );
}
