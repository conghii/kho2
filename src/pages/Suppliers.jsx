import { useState, useMemo } from "react";
import { useStore } from "../lib/store";
import {
    Users, Phone, Mail, Star, DollarSign, Package,
    ChevronRight, X, TrendingUp, TrendingDown,
    CreditCard, Calendar, FileText, Wallet, CheckCircle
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

    const handleSubmitSupplier = async () => {
        if (!newSupplier.name) return;
        setIsSubmitting(true);
        try {
            await addSupplier(newSupplier);
            setNewSupplier({ name: '', contact: '' });
            setIsAddOpen(false);
        } catch (error) {
            console.error(error);
            alert("Failed to add supplier");
        } finally {
            setIsSubmitting(false);
        }
    };

    // --- Derived Metrics ---

    // 1. Calculate Debt per Supplier
    const getSupplierDebt = (supplierName) => {
        return purchaseOrders
            .filter(po => po.supplier === supplierName && po.status !== 'CANCELLED' && po.status !== 'DRAFT') // Assuming non-draft/cancelled are valid debts for now
            // In real app, check 'paymentStatus' == 'UNPAID'. For now assume all Ordered/Completed are debts if not marked paid.
            // Let's assume we don't have payment tracking yet, so just Sum of all POs for demo
            .reduce((acc, po) => acc + po.items.reduce((sum, i) => sum + (i.orderedQty * i.price), 0), 0);
    };

    // 2. Count Active POs
    const getActivePOCount = (supplierName) => {
        return purchaseOrders.filter(po => po.supplier === supplierName && po.status === 'ORDERED').length;
    };

    const totalPayable = suppliers.reduce((acc, s) => acc + getSupplierDebt(s.name), 0);
    const totalActiveOrders = purchaseOrders.filter(po => po.status === 'ORDERED').length;

    // --- Drawer Data ---
    const supplierProducts = useMemo(() => {
        if (!selectedSupplier) return [];
        // Match inventory items by supplier name (fuzzy match or ID if we had it. Mock uses string name)
        return inventory.filter(i => i.supplier === selectedSupplier.name);
    }, [selectedSupplier, inventory]);

    const supplierPOs = useMemo(() => {
        if (!selectedSupplier) return [];
        return purchaseOrders.filter(po => po.supplier === selectedSupplier.name);
    }, [selectedSupplier, purchaseOrders]);


    return (
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500 relative h-full">

            {/* 1. Header Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-red-50 flex items-center justify-center border border-red-100">
                        <Wallet className="w-6 h-6 text-red-600" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-gray-500 uppercase">Total Accounts Payable</p>
                        <h3 className="text-2xl font-bold text-gray-900">{totalPayable.toLocaleString()} ₫</h3>
                    </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-blue-100 shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-blue-50 flex items-center justify-center border border-blue-100">
                        <Package className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-gray-500 uppercase">Active Orders</p>
                        <h3 className="text-2xl font-bold text-gray-900">{totalActiveOrders}</h3>
                    </div>
                </div>

                <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-4 rounded-xl text-white shadow-lg flex flex-col justify-center items-start">
                    <button
                        onClick={() => setIsAddOpen(true)}
                        className="font-bold text-lg hover:text-blue-200 transition-colors flex items-center gap-2"
                    >
                        <Users className="w-5 h-5 bg-white/20 rounded-full p-1" /> Add New Supplier
                    </button>
                    <p className="text-xs text-blue-100 mt-1">Manage relationships & contracts</p>
                </div>
            </div>


            {/* 2. Master List */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col flex-1">
                <div className="overflow-x-auto overflow-y-auto h-full">
                    <table className="w-full text-left min-w-[800px] table-dense">
                        <thead className="bg-gray-50 border-b border-gray-200 sticky top-0 z-10">
                            <tr>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase">Supplier</th>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase">Contact</th>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase">Performance</th>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase text-right">Outstanding Balance</th>
                                <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase text-center">Open POs</th>
                                <th className="px-4 py-3 w-10"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {suppliers.map(s => {
                                // Robust mapping for legacy/raw data support
                                const sName = s.name || s['Tên'] || s.Name || "Unknown Supplier";
                                const sId = s.id || s['ID'] || s.Id;
                                const sContact = s.contact || s['Liên_Hệ'] || s.Contact || "";
                                const sCategory = s.category || s['Danh_Mục'] || 'General';

                                const debt = getSupplierDebt(sName);
                                const openPOs = getActivePOCount(sName);

                                return (
                                    <tr
                                        key={sId}
                                        className="hover:bg-blue-50/50 cursor-pointer transition-colors group"
                                        onClick={() => { setSelectedSupplier({ ...s, name: sName, contact: sContact }); setActiveTab("PRODUCTS"); }}
                                    >
                                        <td className="px-4 py-3">
                                            <div>
                                                <p className="font-bold text-gray-900 text-sm">{sName}</p>
                                                <span className="inline-block px-1.5 py-0.5 bg-gray-100 rounded text-[9px] font-bold text-gray-500 mt-0.5">{sCategory}</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="space-y-0.5">
                                                <div className="flex items-center gap-2 text-xs text-gray-600">
                                                    <Phone className="w-3 h-3" /> {String(sContact || "").split(' - ')[0]}
                                                </div>
                                                {s.email && (
                                                    <div className="flex items-center gap-2 text-xs text-blue-600">
                                                        <Mail className="w-3 h-3" /> {s.email}
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-0.5">
                                                {[...Array(5)].map((_, i) => (
                                                    <Star
                                                        key={i}
                                                        className={cn("w-3.5 h-3.5", i < Math.round(s.rating || 0) ? "fill-yellow-400 text-yellow-400" : "text-gray-300")}
                                                    />
                                                ))}
                                                <span className="text-[10px] font-bold text-gray-500 ml-1">({s.rating || 'N/A'})</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <span className={cn(
                                                "font-mono font-bold text-xs",
                                                debt > 0 ? "text-red-600" : "text-gray-400"
                                            )}>
                                                {debt.toLocaleString()} ₫
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            {openPOs > 0 ? (
                                                <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full text-[10px] font-bold animate-pulse">
                                                    {openPOs} Active
                                                </span>
                                            ) : (
                                                <span className="text-gray-300">-</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <button className="p-1.5 bg-gray-100 rounded-full text-gray-400 group-hover:bg-blue-600 group-hover:text-white transition-all">
                                                <ChevronRight className="w-3.5 h-3.5" />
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
                <>
                    <div className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[1px]" onClick={() => setSelectedSupplier(null)}></div>
                    <div className="fixed top-0 right-0 z-50 h-full w-full max-w-2xl bg-white shadow-2xl border-l border-gray-200 animate-in slide-in-from-right duration-300 flex flex-col">
                        {/* Drawer Header */}
                        <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex justify-between items-start">
                            <div>
                                <h2 className="text-2xl font-bold text-gray-900 mb-1">{selectedSupplier.name}</h2>
                                <div className="flex items-center gap-4 text-sm text-gray-500">
                                    <span className="flex items-center gap-1"><Users className="w-4 h-4" /> {selectedSupplier.contact}</span>
                                    <span className="flex items-center gap-1"><CreditCard className="w-4 h-4" /> Terms: {selectedSupplier.paymentTerms || 'N/A'}</span>
                                </div>
                            </div>
                            <button onClick={() => setSelectedSupplier(null)} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
                                <X className="w-6 h-6 text-gray-400" />
                            </button>
                        </div>

                        {/* Debt Hero Card */}
                        <div className="p-4 pb-0">
                            <div className="bg-gradient-to-r from-gray-900 to-gray-800 rounded-xl p-4 text-white flex justify-between items-center shadow-lg">
                                <div>
                                    <p className="text-gray-400 text-sm font-bold uppercase mb-1">Current Outstanding Debt</p>
                                    <h3 className="text-3xl font-bold">{getSupplierDebt(selectedSupplier.name).toLocaleString()} ₫</h3>
                                </div>
                                <button className="bg-white text-gray-900 px-4 py-2 rounded-lg font-bold text-sm hover:bg-gray-100 transition-colors shadow-sm">
                                    Record Payment
                                </button>
                            </div>
                        </div>

                        {/* Tabs */}
                        <div className="px-6 mt-6 border-b border-gray-200 flex gap-6">
                            {['MATERIALS', 'HISTORY', 'FINANCIALS'].map(tab => (
                                <button
                                    key={tab}
                                    onClick={() => setActiveTab(tab)}
                                    className={cn(
                                        "pb-3 text-sm font-bold transition-all border-b-2",
                                        activeTab === tab
                                            ? "border-blue-600 text-blue-600"
                                            : "border-transparent text-gray-400 hover:text-gray-600"
                                    )}
                                >
                                    {tab === 'MATERIALS' && 'Vật Tư Cung Cấp'}
                                    {tab === 'HISTORY' && 'Lịch Sử Đơn Hàng'}
                                    {tab === 'FINANCIALS' && 'Tài Chính'}
                                </button>
                            ))}
                        </div>

                        {/* Tab Content */}
                        <div className="flex-1 overflow-y-auto p-4 bg-gray-50/30">

                            {/* TAB A: MATERIALS */}
                            {activeTab === 'MATERIALS' && (
                                <div className="space-y-4">
                                    {supplierProducts.length === 0 ? (
                                        <p className="text-center text-gray-400 italic py-8">Chưa có vật tư nào từ nhà cung cấp này.</p>
                                    ) : (
                                        supplierProducts.map(p => (
                                            <div key={p.id} className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex items-center gap-4">
                                                <img src={p.imageUrl} className="w-12 h-12 bg-gray-100 rounded-lg object-cover" />
                                                <div className="flex-1">
                                                    <h4 className="font-bold text-gray-900">{p.name}</h4>
                                                    <p className="text-xs text-gray-500">Lead Time: <span className="font-bold text-gray-700">{p.leadTime || 3} ngày</span></p>
                                                </div>
                                                <div className="text-right">
                                                    <div className="flex items-center justify-end gap-1 text-sm font-bold text-gray-900">
                                                        {p.cost ? p.cost.toLocaleString() : 0} ₫
                                                        <TrendingUp className="w-3 h-3 text-red-500" /> {/* Mock Trend */}
                                                    </div>
                                                    <p className="text-[10px] text-red-500 font-bold">+5% vs tháng trước</p>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}

                            {/* TAB B: ORDER HISTORY */}
                            {activeTab === 'HISTORY' && (
                                <div className="space-y-3">
                                    {supplierPOs.length === 0 ? (
                                        <p className="text-center text-gray-400 italic py-8">No orders found.</p>
                                    ) : (
                                        supplierPOs.map(po => (
                                            <div key={po.id} className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex justify-between items-center hover:border-blue-300 cursor-pointer transition-colors group">
                                                <div className="flex items-center gap-3">
                                                    <div className={cn(
                                                        "w-10 h-10 rounded-full flex items-center justify-center border",
                                                        po.status === 'COMPLETED' ? "bg-green-50 border-green-100 text-green-600" : "bg-blue-50 border-blue-100 text-blue-600"
                                                    )}>
                                                        <FileText className="w-5 h-5" />
                                                    </div>
                                                    <div>
                                                        <h4 className="font-bold text-gray-900 group-hover:text-blue-600 transition-colors">{po.id}</h4>
                                                        <p className="text-xs text-gray-500">{new Date(po.orderDate).toLocaleDateString()}</p>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <p className="font-bold text-gray-900">{po.items.reduce((a, b) => a + (b.orderedQty * b.price), 0).toLocaleString()} ₫</p>
                                                    <span className={cn(
                                                        "text-[10px] uppercase font-bold px-2 py-0.5 rounded",
                                                        po.status === 'COMPLETED' ? "bg-green-100 text-green-700" : "bg-blue-100 text-blue-700"
                                                    )}>{po.status}</span>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}

                            {/* TAB C: FINANCIALS */}
                            {activeTab === 'FINANCIALS' && (
                                <div className="space-y-6">
                                    <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm text-center">
                                        <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <CheckCircle className="w-8 h-8 text-green-500" />
                                        </div>
                                        <h3 className="font-bold text-gray-900 text-lg">Good Standing</h3>
                                        <p className="text-sm text-gray-500 max-w-xs mx-auto mt-1">
                                            You have paid 100% of your invoices on time to {selectedSupplier.name} in the last 12 months.
                                        </p>
                                    </div>

                                    <div>
                                        <h4 className="font-bold text-gray-700 mb-3 text-sm uppercase">Recent Transactions</h4>
                                        <div className="bg-white rounded-lg border border-gray-100 divide-y divide-gray-50">
                                            {/* Mock Transactions */}
                                            <div className="p-3 flex justify-between items-center text-sm">
                                                <div className="flex items-center gap-3">
                                                    <div className="text-gray-400"><TrendingDown className="w-4 h-4" /></div>
                                                    <div>
                                                        <p className="font-bold text-gray-900">Payment for PO-240130</p>
                                                        <p className="text-xs text-gray-400">Jan 30, 2026</p>
                                                    </div>
                                                </div>
                                                <span className="font-bold text-green-600">-15,000,000 ₫</span>
                                            </div>
                                            <div className="p-3 flex justify-between items-center text-sm">
                                                <div className="flex items-center gap-3">
                                                    <div className="text-gray-400"><TrendingDown className="w-4 h-4" /></div>
                                                    <div>
                                                        <p className="font-bold text-gray-900">Payment for PO-240115</p>
                                                        <p className="text-xs text-gray-400">Jan 15, 2026</p>
                                                    </div>
                                                </div>
                                                <span className="font-bold text-green-600">-8,500,000 ₫</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                        </div>
                    </div>
                </>
            )}

            {/* 4. Add Supplier Modal */}
            {isAddOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in zoom-in duration-200">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4">
                        <div className="flex justify-between items-center">
                            <h3 className="text-xl font-bold text-gray-900">Add New Supplier</h3>
                            <button onClick={() => setIsAddOpen(false)} className="text-gray-400 hover:text-gray-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-3">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Supplier Name</label>
                                <input
                                    className="w-full p-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                    placeholder="Enter supplier name..."
                                    value={newSupplier.name}
                                    onChange={(e) => setNewSupplier({ ...newSupplier, name: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Contact Info</label>
                                <input
                                    className="w-full p-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                    placeholder="Phone / Email..."
                                    value={newSupplier.contact}
                                    onChange={(e) => setNewSupplier({ ...newSupplier, contact: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="pt-4 flex justify-end gap-3">
                            <button
                                onClick={() => setIsAddOpen(false)}
                                className="px-4 py-2 text-sm font-bold text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSubmitSupplier}
                                disabled={isSubmitting}
                                className="px-4 py-2 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-all flex items-center gap-2"
                            >
                                {isSubmitting ? 'Saving...' : 'Create Supplier'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
}
