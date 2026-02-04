import { useState, useEffect } from "react";
import { Users, AlertCircle, Ruler, Save, Activity, Settings2 } from "lucide-react";
import { cn } from "../lib/utils";
import { useStore } from "../lib/store";
import Status from "./Status";
import { triggerSetupDatabase } from "../services/api";
import { FolderUp, Loader2 } from "lucide-react";

export default function Settings() {
    const { fontSize, setFontSize } = useStore();
    const [activeTab, setActiveTab] = useState("USERS");
    const [isSyncing, setIsSyncing] = useState(false);

    // Config State
    const [hourlyWage, setHourlyWage] = useState(() => {
        return localStorage.getItem("SETTINGS_HOURLY_WAGE") || "25000";
    });

    const handleSaveConfig = () => {
        localStorage.setItem("SETTINGS_HOURLY_WAGE", hourlyWage);
        alert("Đã lưu cấu hình thành công!");
    };

    const handleSyncSchema = async () => {
        setIsSyncing(true);
        try {
            const res = await triggerSetupDatabase();
            if (res.status === 'success') {
                alert("Đã đồng bộ cấu trúc Sheet thành công! Toàn bộ các cột mới (như Link Thiết Kế) đã được thêm.");
            } else {
                alert("Lỗi đồng bộ: " + res.message);
            }
        } catch (err) {
            alert("Lỗi kết nối API: " + err.message);
        } finally {
            setIsSyncing(false);
        }
    };

    const TABS = [
        { id: "USERS", label: "Người Dùng", icon: Users },
        { id: "REASONS", label: "Lý Do Hủy/Xuất", icon: AlertCircle },
        { id: "UNITS", label: "Đơn Vị Tính", icon: Ruler },
        { id: "CONFIG", label: "Cấu Hình Chung", icon: Settings2 },
        { id: "STATUS", label: "Tình Trạng (Health)", icon: Activity },
    ];

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Cài Đặt Hệ Thống</h1>
                <p className="text-gray-500">Quản lý người dùng, cấu hình và xem tình trạng hệ thống.</p>
            </div>

            <div className="flex bg-gray-100 p-1 rounded-xl w-fit overflow-x-auto max-w-full">
                {TABS.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                            "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap",
                            activeTab === tab.id ? "bg-white shadow-sm text-blue-700" : "text-gray-500 hover:text-gray-800"
                        )}
                    >
                        <tab.icon className="w-4 h-4" />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* CONTENT AREA */}
            {activeTab === 'STATUS' ? (
                <div className="animate-in fade-in duration-300">
                    <Status />
                </div>
            ) : activeTab === 'CONFIG' ? (
                <div className="bg-white rounded-xl border border-gray-200 p-8 animate-in fade-in duration-300 max-w-2xl">
                    <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                        <Settings2 className="w-5 h-5 text-blue-600" /> Cấu Hình Chung
                    </h3>

                    <div className="space-y-6">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-700">Mức Lương Trung Bình (VND/Giờ)</label>
                            <div className="flex gap-4">
                                <input
                                    type="number"
                                    className="flex-1 px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={hourlyWage}
                                    onChange={(e) => setHourlyWage(e.target.value)}
                                    placeholder="Ví dụ: 25000"
                                />
                                <button
                                    onClick={handleSaveConfig}
                                    className="px-6 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 flex items-center gap-2"
                                >
                                    <Save className="w-4 h-4" /> Lưu
                                </button>
                            </div>
                            <p className="text-xs text-gray-400">Dùng để tính chi phí nhân công trong sản xuất (Labor Cost).</p>
                        </div>

                        <div className="space-y-2 pt-6 border-t border-gray-100">
                            <label className="text-sm font-bold text-gray-700">Cỡ Chữ Hiển Thị</label>
                            <div className="grid grid-cols-3 gap-3">
                                {[
                                    { label: "Nhỏ (14px)", value: "14px", desc: "Nhiều dữ liệu hơn" },
                                    { label: "Vừa (16px)", value: "16px", desc: "Mặc định" },
                                    { label: "Lớn (18px)", value: "18px", desc: "Dễ đọc hơn" },
                                ].map((option) => (
                                    <button
                                        key={option.value}
                                        onClick={() => setFontSize(option.value)}
                                        className={cn(
                                            "flex flex-col items-start p-3 rounded-xl border transition-all text-left",
                                            fontSize === option.value
                                                ? "bg-blue-50 border-blue-500 ring-1 ring-blue-500"
                                                : "bg-white border-gray-200 hover:border-blue-300"
                                        )}
                                    >
                                        <span className={cn("font-bold text-sm", fontSize === option.value ? "text-blue-700" : "text-gray-900")}>
                                            {option.label}
                                        </span>
                                        <span className="text-xs text-gray-500 mt-1">{option.desc}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="space-y-4 pt-6 border-t border-gray-100">
                            <div>
                                <label className="text-sm font-bold text-gray-700">Đồng Bộ Hệ Thống</label>
                                <p className="text-xs text-gray-400 mt-1">Cập nhật cấu trúc bảng tính Google Sheets (Thêm các cột mới nếu thiếu).</p>
                            </div>
                            <button
                                onClick={handleSyncSchema}
                                disabled={isSyncing}
                                className="w-full py-3 bg-gray-50 text-blue-600 border border-blue-200 font-black uppercase tracking-widest text-xs rounded-xl hover:bg-blue-50 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {isSyncing ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" /> Đang Xử Lý...
                                    </>
                                ) : (
                                    <>
                                        <FolderUp className="w-4 h-4" /> Đồng Bộ Cấu Trúc Sheet
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="bg-white rounded-xl border border-gray-200 min-h-[400px] p-8 flex flex-col items-center justify-center text-gray-400 animate-in fade-in duration-300">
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
            )}
        </div>
    );
}
