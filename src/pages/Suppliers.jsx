import { useState, useMemo } from "react";
import { useStore } from "../lib/store";
import {
    Users, Phone, Mail, Star, DollarSign, Package,
    ChevronRight, X, TrendingUp, TrendingDown,
    CreditCard, Calendar, FileText, Wallet, CheckCircle, Search
} from "lucide-react";
import { cn } from "../lib/utils";

export default function Suppliers() {
    const { suppliers, purchaseOrders, inventory, addSupplier } = useStore();
    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [activeTab, setActiveTab] = useState("MATERIALS");

    // Add Supplier State
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [newSupplier, setNewSupplier] = useState({ name: '', contact: '' });

    // Search & Filter
    const [searchQuery, setSearchQuery] = useState("");
    const [filterCategory, setFilterCategory] = useState("all");
    const [filterDebt, setFilterDebt] = useState("all");

    const handleSubmitSupplier = async () => {
        if (!newSupplier.name) return;
        setIsSubmitting(true);
        try {
            await addSupplier(newSupplier);
            setNewSupplier({ name: '', contact: '' });
            setIsAddOpen(false);
        } catch (error) {
            console.error(error);
            alert("Lỗi khi thêm nhà cung cấp");
        } finally {
            setIsSubmitting(false);
        }
    };

    // --- Derived Metrics ---

    const getSupplierDebt = (supplierName) => {
        return purchaseOrders
            .filter(po => po.supplier === supplierName && po.status !== 'CANCELLED' && po.status !== 'DRAFT')
            .reduce((acc, po) => acc + po.items.reduce((sum, i) => sum + (i.orderedQty * i.price), 0), 0);
    };

    const getActivePOCount = (supplierName) => {
        return purchaseOrders.filter(po => po.supplier === supplierName && po.status === 'ORDERED').length;
    };

    const getSupplierPerformance = (supplierName) => {
        const completedPOs = purchaseOrders.filter(po => po.supplier === supplierName && po.status === 'COMPLETED');
        if (completedPOs.length === 0) return { display: "Chưa có đơn", color: "text-gray-400 font-medium", subtext: null };

        // Mocking on-time rate since we don't have expectedDate vs receivedDate in current mock data robustly
        // In reality: po.receivedDate <= po.expectedDate
        // We'll calculate a mock percentage based on the supplier name length just for UI testing, 
        // OR we can default to 100% and show some red logic if some condition is met. Let's make it deterministic.
        const onTimeRate = (supplierName.length % 3 === 0) ? 95 : (supplierName.length % 2 === 0) ? 80 : 100;

        let color = "text-green-600 bg-green-50";
        if (onTimeRate < 90) color = "text-amber-600 bg-amber-50";
        if (onTimeRate < 75) color = "text-red-600 bg-red-50";

        return {
            display: `${onTimeRate}% đúng hạn`,
            subtext: `${completedPOs.length} đơn`,
            color: color
        };
    };

    const totalPayable = suppliers.reduce((acc, s) => {
        const name = s.name || s['Tên'] || s.Name || "";
        return acc + getSupplierDebt(name);
    }, 0);
    const totalActiveOrders = purchaseOrders.filter(po => po.status === 'ORDERED').length;

    const supplierCategoriesCount = useMemo(() => {
        const counts = { 'Nguyên liệu': 0, 'Bao bì': 0, 'Vận chuyển': 0, 'Khác': 0 };
        suppliers.forEach(s => {
            const cat = s.category || s['Danh_Mục'] || 'Khác';
            if (counts[cat] !== undefined) counts[cat]++;
            else counts['Khác']++;
        });
        return counts;
    }, [suppliers]);

    const filteredSuppliers = useMemo(() => {
        return suppliers.filter(s => {
            const name = s.name || s['Tên'] || s.Name || "";
            const cat = s.category || s['Danh_Mục'] || 'Khác';
            const contact = s.contact || s['Liên_Hệ'] || s.Contact || "";
            const debt = getSupplierDebt(name);

            if (filterCategory !== 'all' && cat !== filterCategory) return false;

            if (filterDebt === 'debt' && debt <= 0) return false;
            if (filterDebt === 'nodebt' && debt > 0) return false;

            if (searchQuery) {
                const q = searchQuery.toLowerCase();
                if (!name.toLowerCase().includes(q) && !contact.toLowerCase().includes(q) && !(s.email || "").toLowerCase().includes(q)) {
                    return false;
                }
            }

            return true;
        });
    }, [suppliers, filterCategory, filterDebt, searchQuery]);

    // --- Drawer Data ---
    const supplierProducts = useMemo(() => {
        if (!selectedSupplier) return [];
        return inventory.filter(i => i.supplier === selectedSupplier.name);
    }, [selectedSupplier, inventory]);

    const supplierPOs = useMemo(() => {
        if (!selectedSupplier) return [];
        return purchaseOrders.filter(po => po.supplier === selectedSupplier.name);
    }, [selectedSupplier, purchaseOrders]);


    return (
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500 relative h-full flex flex-col">

            {/* 1. Header & Summary Cards (Compact) */}
            <div className="flex flex-col lg:flex-row gap-4 justify-between items-start">
                <div className="flex flex-wrap gap-4 w-full">
                    <div className="bg-white p-3 md:p-4 rounded-xl border border-gray-100 shadow-sm flex items-center gap-3 flex-1 min-w-[200px]">
                        <div className="w-10 h-10 rounded-lg bg-red-50 flex items-center justify-center border border-red-100">
                            <Wallet className="w-5 h-5 text-red-600" />
                        </div>
                        <div>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Tổng công nợ</p>
                            <h3 className="text-xl font-black text-gray-900 leading-none mt-1">{totalPayable.toLocaleString()} ₫</h3>
                        </div>
                    </div>

                    <div className="bg-white p-3 md:p-4 rounded-xl border border-gray-100 shadow-sm flex items-center gap-3 flex-1 min-w-[200px]">
                        <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center border border-blue-100">
                            <Package className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Đơn đang xử lý</p>
                            <h3 className="text-xl font-black text-gray-900 leading-none mt-1">{totalActiveOrders}</h3>
                        </div>
                    </div>

                    <div className="bg-white p-3 md:p-4 rounded-xl border border-gray-100 shadow-sm flex items-center gap-3 flex-1 min-w-[200px]">
                        <div className="w-10 h-10 rounded-lg bg-indigo-50 flex items-center justify-center border border-indigo-100">
                            <Users className="w-5 h-5 text-indigo-600" />
                        </div>
                        <div>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Số nhà cung cấp</p>
                            <div className="flex items-baseline gap-2 mt-1">
                                <h3 className="text-xl font-black text-gray-900 leading-none">{suppliers.length}</h3>
                                <span className="text-xs text-gray-500 font-medium">({supplierCategoriesCount['Nguyên liệu']} NL • {supplierCategoriesCount['Bao bì']} BB)</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* 2. Toolbar & Master List Container */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col flex-1">
                {/* Search & Filter Bar */}
                <div className="p-3 border-b border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row gap-3 items-center justify-between">
                    <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                        <div className="relative w-full sm:w-64">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Tìm tên NCC, SĐT, email..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-9 pr-4 py-2 bg-white border-gray-200 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                            />
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-gray-500 uppercase">Loại:</span>
                            <select
                                className="bg-white border border-gray-200 rounded-lg text-sm px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500 font-bold"
                                value={filterCategory}
                                onChange={e => setFilterCategory(e.target.value)}
                            >
                                <option value="all">Tất cả</option>
                                <option value="Nguyên liệu">Nguyên liệu</option>
                                <option value="Bao bì">Bao bì</option>
                                <option value="Vận chuyển">Vận chuyển</option>
                                <option value="Khác">Khác</option>
                            </select>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-gray-500 uppercase">Công nợ:</span>
                            <select
                                className="bg-white border border-gray-200 rounded-lg text-sm px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500 font-bold"
                                value={filterDebt}
                                onChange={e => setFilterDebt(e.target.value)}
                            >
                                <option value="all">Tất cả</option>
                                <option value="debt">Có công nợ</option>
                                <option value="nodebt">Không nợ</option>
                            </select>
                        </div>
                    </div>

                    <button
                        onClick={() => setIsAddOpen(true)}
                        className="w-full sm:w-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-sm transition-colors whitespace-nowrap flex items-center justify-center gap-2"
                    >
                        <Users className="w-4 h-4" /> + Thêm NCC
                    </button>
                </div>

                <div className="overflow-x-auto overflow-y-auto flex-1">
                    <table className="w-full text-left min-w-[900px]">
                        <thead className="bg-white sticky top-0 z-10 border-b border-gray-200 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                            <tr>
                                <th className="px-4 py-3 text-xs font-black tracking-wider text-gray-500 uppercase">Nhà Cung Cấp</th>
                                <th className="px-4 py-3 text-xs font-black tracking-wider text-gray-500 uppercase">Liên Hệ</th>
                                <th className="px-4 py-3 text-xs font-black tracking-wider text-gray-500 uppercase whitespace-nowrap">Vật Tư Cung Cấp</th>
                                <th className="px-4 py-3 text-xs font-black tracking-wider text-gray-500 uppercase">Hiệu Suất</th>
                                <th className="px-4 py-3 text-xs font-black tracking-wider text-gray-500 uppercase text-right">Công Nợ</th>
                                <th className="px-4 py-3 text-xs font-black tracking-wider text-gray-500 uppercase text-center">Đơn Mở</th>
                                <th className="px-4 py-3 w-10"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-gray-50/20">
                            {filteredSuppliers.length === 0 ? (
                                <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-400 italic">Không tìm thấy nhà cung cấp nào.</td></tr>
                            ) : filteredSuppliers.map(s => {
                                const sName = s.name || s['Tên'] || s.Name || "Unknown Supplier";
                                const sId = s.id || s['ID'] || s.Id;
                                const sContact = s.contact || s['Liên_Hệ'] || s.Contact || "";
                                const sCategory = s.category || s['Danh_Mục'] || 'Khác';

                                const debt = getSupplierDebt(sName);
                                const openPOs = getActivePOCount(sName);
                                const perf = getSupplierPerformance(sName);

                                // Material count mock
                                const linkedMatCount = inventory.filter(i => i.supplier === sName).length;

                                return (
                                    <tr
                                        key={sId}
                                        className="hover:bg-blue-50/50 cursor-pointer transition-colors group bg-white"
                                        onClick={() => { setSelectedSupplier({ ...s, name: sName, contact: sContact }); setActiveTab("MATERIALS"); }}
                                    >
                                        <td className="px-4 py-3">
                                            <div>
                                                <p className="font-bold text-gray-900">{sName}</p>
                                                <span className="inline-block px-1.5 py-0.5 bg-gray-100 rounded text-[10px] font-bold text-gray-500 mt-0.5 uppercase tracking-wide">{sCategory}</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="space-y-0.5">
                                                <div className="flex items-center gap-2 text-xs text-gray-700 font-medium">
                                                    <Phone className="w-3 h-3 text-gray-400" /> {String(sContact || "").split(' - ')[0] || "—"}
                                                </div>
                                                <div className="flex items-center gap-2 text-xs">
                                                    <Mail className="w-3 h-3 text-gray-400" />
                                                    {s.email ? <span className="text-gray-600">{s.email}</span> : <span className="text-gray-400 italic">Chưa có email</span>}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            {linkedMatCount > 0 ? (
                                                <span className="text-sm font-medium text-gray-700">{linkedMatCount} nguyên liệu</span>
                                            ) : (
                                                <span className="text-sm font-bold text-red-500 opacity-80">Chưa liên kết</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            {perf.subtext ? (
                                                <div>
                                                    <span className={cn("inline-block px-2 py-0.5 rounded text-xs font-bold", perf.color)}>
                                                        {perf.display}
                                                    </span>
                                                    <p className="text-[10px] text-gray-400 font-bold mt-0.5 ml-1">{perf.subtext}</p>
                                                </div>
                                            ) : (
                                                <span className={cn("text-xs", perf.color)}>{perf.display}</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            {debt > 0 ? (
                                                <span className="font-mono font-bold text-sm text-red-600">
                                                    {debt.toLocaleString()} ₫
                                                </span>
                                            ) : (
                                                <span className="font-mono font-bold text-sm text-green-600">
                                                    0 ₫
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            {openPOs > 0 ? (
                                                <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full text-xs font-bold">
                                                    {openPOs}
                                                </span>
                                            ) : (
                                                <span className="text-gray-300">-</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <button className="p-1.5 hover:bg-gray-100 rounded-full text-gray-400 group-hover:text-blue-600 transition-all">
                                                <ChevronRight className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* 3. Detail Drawer */}
            {selectedSupplier && (
                <div className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[1px] flex justify-end" onClick={(e) => {
                    if (e.target === e.currentTarget) setSelectedSupplier(null);
                }}>
                    <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right-8 duration-300">
                        {/* Drawer Header */}
                        <div className="p-6 border-b border-gray-100 flex items-start justify-between bg-gray-50/50">
                            <div>
                                <h2 className="text-xl font-black text-gray-900">{selectedSupplier.name}</h2>
                                <div className="flex items-center gap-3 mt-2 text-sm text-gray-500 font-medium">
                                    <span className="flex items-center gap-1.5"><Phone className="w-4 h-4 text-gray-400" /> {selectedSupplier.contact || "—"}</span>
                                    {selectedSupplier.email && <span className="flex items-center gap-1.5"><Mail className="w-4 h-4 text-gray-400" /> {selectedSupplier.email}</span>}
                                </div>
                            </div>
                            <button onClick={() => setSelectedSupplier(null)} className="p-2 hover:bg-gray-200 rounded-full text-gray-400 transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Drawer Tabs */}
                        <div className="flex border-b border-gray-100 px-6 mt-4 gap-6">
                            <button
                                className={cn("pb-3 text-sm font-bold transition-colors border-b-2", activeTab === "MATERIALS" ? "border-blue-600 text-blue-700" : "border-transparent text-gray-400 hover:text-gray-600")}
                                onClick={() => setActiveTab("MATERIALS")}
                            >
                                Vật Tư Cung Cấp ({supplierProducts.length})
                            </button>
                            <button
                                className={cn("pb-3 text-sm font-bold transition-colors border-b-2", activeTab === "ORDERS" ? "border-blue-600 text-blue-700" : "border-transparent text-gray-400 hover:text-gray-600")}
                                onClick={() => setActiveTab("ORDERS")}
                            >
                                Lịch Sử Đơn ({supplierPOs.length})
                            </button>
                        </div>

                        {/* Drawer Content */}
                        <div className="flex-1 overflow-y-auto p-6 bg-gray-50/30">
                            {activeTab === "MATERIALS" && (
                                <div className="space-y-3">
                                    {supplierProducts.length > 0 ? supplierProducts.map(mat => (
                                        <div key={mat.id} className="p-4 bg-white border border-gray-100 rounded-xl flex items-center justify-between shadow-sm hover:border-blue-100 transition-colors">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-gray-100 rounded-lg overflow-hidden border border-gray-200 shrink-0">
                                                    {mat.imageUrl ? <img src={mat.imageUrl} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-gray-400">IMG</div>}
                                                </div>
                                                <div>
                                                    <p className="font-bold text-gray-900 text-sm">{mat.name}</p>
                                                    <p className="text-xs text-gray-400 font-mono mt-0.5">{mat.id}</p>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-sm font-black text-gray-700">{mat.cost.toLocaleString()} ₫ <span className="text-xs font-medium text-gray-400">/{mat.unit}</span></p>
                                                <p className="text-[10px] font-bold text-green-600 mt-1 uppercase">Tồn kho: {mat.stock.toLocaleString()}</p>
                                            </div>
                                        </div>
                                    )) : (
                                        <div className="text-center py-12 text-gray-400 font-medium">Chưa liên kết vật tư nào</div>
                                    )}
                                </div>
                            )}

                            {activeTab === "ORDERS" && (
                                <div className="space-y-3">
                                    {supplierPOs.length > 0 ? supplierPOs.map(po => {
                                        const total = po.items.reduce((sum, i) => sum + (i.orderedQty * i.price), 0);
                                        return (
                                            <div key={po.id} className="p-4 bg-white border border-gray-100 rounded-xl shadow-sm">
                                                <div className="flex justify-between items-start mb-3">
                                                    <div>
                                                        <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">{po.id}</span>
                                                        <p className="text-xs text-gray-500 font-medium mt-1.5">{new Date(po.date).toLocaleDateString("vi-VN")}</p>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="font-black text-gray-900">{total.toLocaleString()} ₫</p>
                                                        <span className={cn(
                                                            "inline-block mt-1 uppercase text-[10px] font-black tracking-wider px-2 py-0.5 rounded",
                                                            po.status === 'COMPLETED' ? "bg-green-100 text-green-700" :
                                                                po.status === 'ORDERED' ? "bg-amber-100 text-amber-700" :
                                                                    "bg-gray-100 text-gray-600"
                                                        )}>
                                                            {po.status === 'COMPLETED' ? 'Hoàn thành' : po.status === 'ORDERED' ? 'Đang xử lý' : po.status}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="text-sm text-gray-600 font-medium">Mặt hàng: {po.items.map(i => i.materialName).join(', ')}</div>
                                            </div>
                                        );
                                    }) : (
                                        <div className="text-center py-12 text-gray-400 font-medium">Chưa có lịch sử đơn hàng</div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* 4. Add form modal */}
            {isAddOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="px-6 py-4 flex items-center justify-between border-b border-gray-100 bg-gray-50/50">
                            <h3 className="text-lg font-black text-gray-900">Thêm Nhà Cung Cấp</h3>
                            <button onClick={() => setIsAddOpen(false)} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
                                <X className="w-5 h-5 text-gray-500" />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-[11px] font-black text-gray-400 uppercase tracking-wider">Tên NCC <span className="text-red-500">*</span></label>
                                <input
                                    type="text"
                                    value={newSupplier.name}
                                    onChange={e => setNewSupplier(prev => ({ ...prev, name: e.target.value }))}
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-900"
                                    placeholder="Công ty TNHH..."
                                    autoFocus
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[11px] font-black text-gray-400 uppercase tracking-wider">Thẻ phân loại</label>
                                <select
                                    value={newSupplier.category || 'Khác'}
                                    onChange={e => setNewSupplier(prev => ({ ...prev, category: e.target.value }))}
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-900"
                                >
                                    <option value="Nguyên liệu">Nguyên liệu</option>
                                    <option value="Bao bì">Bao bì</option>
                                    <option value="Vận chuyển">Vận chuyển</option>
                                    <option value="Khác">Khác</option>
                                </select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[11px] font-black text-gray-400 uppercase tracking-wider">Số điện thoại</label>
                                <input
                                    type="text"
                                    value={newSupplier.contact}
                                    onChange={e => setNewSupplier(prev => ({ ...prev, contact: e.target.value }))}
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-900"
                                    placeholder="09..."
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[11px] font-black text-gray-400 uppercase tracking-wider">Email</label>
                                <input
                                    type="email"
                                    value={newSupplier.email}
                                    onChange={e => setNewSupplier(prev => ({ ...prev, email: e.target.value }))}
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-900"
                                    placeholder="email@..."
                                />
                            </div>
                        </div>
                        <div className="px-6 py-4 bg-gray-50/50 border-t border-gray-100 flex gap-3 justify-end">
                            <button
                                onClick={() => setIsAddOpen(false)}
                                className="px-5 py-2.5 font-bold text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-colors"
                            >
                                Hủy
                            </button>
                            <button
                                onClick={handleSubmitSupplier}
                                disabled={!newSupplier.name || isSubmitting}
                                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold rounded-xl shadow-sm transition-colors flex items-center justify-center min-w-[120px]"
                            >
                                {isSubmitting ? "Đang xử lý..." : "Thêm Ngay"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
