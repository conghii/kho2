import { NavLink } from "react-router-dom";
import { LayoutDashboard, Layers, Package, Users, FolderOpen, ShoppingCart, Truck, Settings, FileText, ClipboardList, Activity } from "lucide-react";
import { cn } from "../../lib/utils";

const NAV_GROUPS = [
    {
        title: "DASHBOARD",
        items: [
            { path: "/", label: "Tổng quan", icon: LayoutDashboard },
            { path: "/finished-goods", label: "Quản lý tồn kho", icon: ClipboardList }
        ]
    },
    {
        title: "SẢN XUẤT & KHO (Internal)",
        items: [
            { path: "/inventory", label: "Kho Nguyên Liệu", icon: FolderOpen },
            { path: "/products", label: "Thành Phẩm & BOM", icon: Package },
            { path: "/production", label: "Nhật Ký Sản Xuất", icon: Layers }
        ]
    },
    {
        title: "CHUỖI CUNG ỨNG (External)",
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

export function Sidebar() {
    return (
        <aside className="w-64 bg-white border-r border-gray-200 h-screen flex flex-col fixed left-0 top-0 z-10 hidden md:flex">
            <div className="p-6 border-b border-gray-100 flex items-center gap-2">
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                    <Package className="text-white w-5 h-5" />
                </div>
                <span className="font-bold text-xl text-gray-800">PositiveWMS</span>
            </div>

            <nav className="flex-1 px-4 py-6 space-y-8 overflow-y-auto">
                {NAV_GROUPS.map((group, idx) => (
                    <div key={idx} className="space-y-2">
                        <h4 className="px-4 text-xs font-bold text-gray-400 uppercase tracking-wider">{group.title}</h4>
                        <div className="space-y-1">
                            {group.items.map((item) => (
                                <NavLink
                                    key={item.path}
                                    to={item.path}
                                    className={({ isActive }) => cn(
                                        "flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors",
                                        isActive
                                            ? "bg-blue-50 text-blue-700"
                                            : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                                    )}
                                >
                                    <item.icon className="w-4 h-4" />
                                    {item.label}
                                </NavLink>
                            ))}
                        </div>
                    </div>
                ))}
            </nav>

            <div className="p-4 border-t border-gray-100">
                <div className="bg-gray-50 p-3 rounded-lg flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-xs">SU</div>
                    <div>
                        <p className="text-xs text-gray-500 font-medium">Logged in as</p>
                        <p className="text-sm font-bold text-gray-700">Staff User</p>
                    </div>
                </div>
            </div>
        </aside>
    );
}
