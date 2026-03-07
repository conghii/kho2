import { NavLink } from "react-router-dom";
import { LayoutDashboard, Layers, Package, Users, FolderOpen, ShoppingCart, Truck, Settings, FileText, ClipboardList, Activity, LogOut, TrendingUp } from "lucide-react";
import { cn } from "../../lib/utils";

const NAV_GROUPS = [
    {
        title: "DASHBOARD",
        items: [
            { path: "/", label: "Tổng quan", icon: LayoutDashboard },
            { path: "/finished-goods", label: "Quản lý tồn kho", icon: ClipboardList },
            { path: "/order-sale", label: "Phân Tích Bán Hàng", icon: TrendingUp }
        ]
    },
    {
        title: "SẢN XUẤT & KHO",
        items: [
            { path: "/inventory", label: "Kho Nguyên Liệu", icon: FolderOpen },
            { path: "/products", label: "Thành Phẩm & BOM", icon: Package },
            { path: "/production", label: "Nhật Ký Sản Xuất", icon: Layers }
        ]
    },
    {
        title: "CHUỖI CUNG ỨNG",
        items: [
            { path: "/import-export?tab=import", label: "Mua Hàng (PO)", icon: ShoppingCart },
            { path: "/import-export?tab=fba", label: "Gửi Hàng FBA", icon: Truck },
            { path: "/suppliers", label: "Nhà Cung Cấp", icon: Users }
        ]
    },
    {
        title: "HỆ THỐNG",
        items: [
            { path: "/logs", label: "Lịch sử kho", icon: ClipboardList },
            { path: "/settings", label: "Cài đặt", icon: Settings },

        ]
    }
];

export function Sidebar({ isOpen, onClose }) {
    return (
        <aside className={cn(
            "fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-gray-200 transform transition-transform duration-300 ease-in-out md:translate-x-0 md:static md:h-screen flex flex-col",
            isOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        )}>
            <div className="p-4 md:p-6 border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-blue-200 shadow-lg">
                        <Package className="text-white w-5 h-5" />
                    </div>
                    <span className="font-bold text-xl text-gray-800">PositiveWMS</span>
                </div>
            </div>

            <nav className="flex-1 px-3 py-6 space-y-8 overflow-y-auto scrollbar-thin">
                {NAV_GROUPS.map((group, idx) => (
                    <div key={idx} className="space-y-2">
                        <h4 className="px-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">{group.title}</h4>
                        <div className="space-y-0.5">
                            {group.items.map((item) => (
                                <NavLink
                                    key={item.path}
                                    to={item.path}
                                    onClick={() => onClose && window.innerWidth < 768 && onClose()}
                                    className={({ isActive }) => cn(
                                        "flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200",
                                        isActive
                                            ? "bg-blue-50 text-blue-700 font-bold shadow-sm"
                                            : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                                    )}
                                >
                                    <item.icon className={cn("w-4 h-4 transition-transform", ({ isActive }) => isActive ? "scale-110" : "")} />
                                    {item.label}
                                </NavLink>
                            ))}
                        </div>
                    </div>
                ))}
            </nav>

            <div className="p-4 border-t border-gray-100 bg-gray-50/50">
                <div className="bg-white border border-gray-100 p-3 rounded-xl flex items-center gap-3 shadow-sm">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-100 to-indigo-100 flex items-center justify-center text-blue-600 font-bold text-xs ring-2 ring-white">SU</div>
                    <div className="flex-1 min-w-0">
                        <p className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Logged in as</p>
                        <p className="text-sm font-bold text-gray-900 truncate">Staff User</p>
                    </div>
                    <button className="p-1.5 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-lg transition-colors">
                        <LogOut className="w-4 h-4" />
                    </button>
                </div>
            </div>
        </aside>
    );
}
