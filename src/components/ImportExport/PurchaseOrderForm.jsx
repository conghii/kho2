import React, { useState, useRef, useEffect } from "react";
import { useStore } from "../../lib/store";
import { Save, Plus, Trash2, Sparkles, X, ScrollText, PackageCheck, AlertCircle, Check, ChevronDown, Search, Calendar, ChevronRight, Clipboard as ClipboardIcon } from "lucide-react";
import { cn } from "../../lib/utils";

// --- Custom Item Select Component ---
const ItemSelect = ({ value, onChange, disabled }) => {
    const { inventory, addInventoryItem, suppliers } = useStore();
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState("");
    const wrapperRef = useRef(null);

    // New Item Modal State
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [newItem, setNewItem] = useState({ name: "", unit: "cái", category: "General", supplier: "" });

    // Handle Closing Dropdown on Outside Click
    useEffect(() => {
        function handleClickOutside(event) {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [wrapperRef]);

    const selectedItem = inventory.find(i => i.id === value);

    const filteredItems = inventory.filter(i =>
        i.name.toLowerCase().includes(search.toLowerCase())
    );

    const handleAddItem = async () => {
        if (!newItem.name) return;
        const newMaterial = {
            id: `MAT-${Date.now()}`,
            ...newItem,
            amount: 0, // Initial stock
            stock: 0,
            safetyStock: 10,
            leadTime: 3,
            imageUrl: "" // Default or placeholder
        };
        await addInventoryItem(newMaterial);
        onChange(newMaterial.id); // Auto-select
        setIsAddModalOpen(false);
        setNewItem({ name: "", unit: "cái", category: "General", supplier: "" });
        setSearch("");
    };

    if (disabled) {
        return <div className="text-xs font-medium text-gray-700">{selectedItem?.name || "---"}</div>;
    }

    return (
        <div className="relative w-full" ref={wrapperRef}>
            {/* Trigger Button */}
            <button
                type="button"
                onClick={() => { setIsOpen(!isOpen); setSearch(""); }}
                className="w-full text-left bg-white border border-transparent hover:border-gray-300 focus:border-blue-500 rounded px-2 py-1 flex items-center justify-between text-xs font-medium transition-all"
            >
                <span className={cn("truncate", !selectedItem && "text-gray-400 font-normal")}>
                    {selectedItem ? selectedItem.name : "Chọn hoặc tìm hàng..."}
                </span>
                <ChevronDown className="w-3 h-3 text-gray-400 shrink-0 ml-1" />
            </button>

            {/* Dropdown Menu */}
            {isOpen && (
                <div className="absolute z-50 top-full left-0 w-64 mt-1 bg-white border border-gray-200 rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in-95 origin-top-left">
                    {/* Search Input */}
                    <div className="p-2 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
                        <Search className="w-3 h-3 text-gray-400" />
                        <input
                            autoFocus
                            className="w-full bg-transparent border-none text-xs focus:ring-0 p-0"
                            placeholder="Tìm tên hàng..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    {/* List */}
                    <div className="max-h-48 overflow-y-auto">
                        {filteredItems.length > 0 ? (
                            filteredItems.map(item => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => { onChange(item.id); setIsOpen(false); }}
                                    className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 flex items-center justify-between group"
                                >
                                    <span className="font-medium text-gray-700">
                                        {item.name} <span className="text-gray-400 font-normal ml-1">- Tồn: {item.stock}</span>
                                    </span>
                                    {item.id === value && <Check className="w-3 h-3 text-blue-600" />}
                                </button>
                            ))
                        ) : (
                            <div className="p-3 text-center text-xs text-gray-400">
                                Không tìm thấy "{search}"
                            </div>
                        )}
                    </div>

                    {/* Footer / Add New */}
                    <div className="p-2 border-t border-gray-100 bg-gray-50">
                        <button
                            type="button"
                            onClick={() => { setIsAddModalOpen(true); setNewItem({ ...newItem, name: search }); setIsOpen(false); }} // Pass search term to Name
                            className="w-full py-1.5 px-3 bg-white border border-gray-200 text-blue-600 rounded text-xs font-bold hover:bg-blue-50 hover:border-blue-200 transition-colors flex items-center justify-center gap-1"
                        >
                            <Plus className="w-3 h-3" /> Thêm mới hàng hóa
                        </button>
                    </div>
                </div>
            )}

            {/* QUICK ADD MODAL */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-6 space-y-4">
                        <div className="flex justify-between items-center pb-2 border-b border-gray-100">
                            <h3 className="font-bold text-gray-900">Thêm Hàng Hóa Mới</h3>
                            <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 hover:text-red-500"><X className="w-5 h-5" /></button>
                        </div>

                        <div className="space-y-3">
                            <div>
                                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Tên Hàng Hóa</label>
                                <input
                                    className="w-full p-2 border border-gray-200 rounded text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={newItem.name}
                                    onChange={e => setNewItem({ ...newItem, name: e.target.value })}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Đơn Vị Tính</label>
                                    <select
                                        className="w-full p-2 border border-gray-200 rounded text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                                        value={newItem.unit}
                                        onChange={e => setNewItem({ ...newItem, unit: e.target.value })}
                                    >
                                        <option value="cái">Cái</option>
                                        <option value="kg">Kg</option>
                                        <option value="mét">Mét</option>
                                        <option value="lít">Lít</option>
                                        <option value="cuộn">Cuộn</option>
                                        <option value="bao">Bao</option>
                                        <option value="hộp">Hộp</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Danh Mục</label>
                                    <select
                                        className="w-full p-2 border border-gray-200 rounded text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                                        value={newItem.category}
                                        onChange={e => setNewItem({ ...newItem, category: e.target.value })}
                                    >
                                        <option value="General">Chung</option>
                                        <option value="Packaging">Bao bì</option>
                                        <option value="Raw Material">Nguyên liệu thô</option>
                                        <option value="Office">Văn phòng</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        <div className="pt-4 flex justify-end gap-2">
                            <button
                                onClick={() => setIsAddModalOpen(false)}
                                className="px-4 py-2 bg-gray-50 text-gray-600 font-bold text-sm rounded-lg hover:bg-gray-100"
                            >
                                Hủy
                            </button>
                            <button
                                onClick={handleAddItem}
                                className="px-4 py-2 bg-blue-600 text-white font-bold text-sm rounded-lg hover:bg-blue-700 shadow-lg shadow-blue-200"
                            >
                                Tạo & Chọn
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};


import SmartImportModal from "./SmartImportModal";

export default function PurchaseOrderForm({ po, prefilledData, onBack, onSave }) {
    const { suppliers, products, purchaseOrders, inventory } = useStore();

    // Smart Import State
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);

    // Helper: Generate Sequential ID
    const generatePOId = () => {
        if (po?.id) return po.id;

        const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const prefix = `PO-${todayStr}-`;

        // Find max sequence from existing POs today
        const maxSeq = purchaseOrders
            .filter(p => p.id && p.id.startsWith(prefix))
            .reduce((max, p) => {
                const parts = p.id.split('-');
                const seq = parseInt(parts[2] || "0", 10);
                return Math.max(max, isNaN(seq) ? 0 : seq);
            }, 0);

        return `${prefix}${maxSeq + 1}`;
    };

    // Header State
    const [header, setHeader] = useState({
        id: generatePOId(),
        // supplier: po?.supplier || "", // REMOVED from manual input, will be calculated
        orderDate: po?.orderDate || new Date().toISOString().split('T')[0],
        receivedDate: po?.receivedDate || "",
        status: po?.status || "DRAFT",
    });

    // Items with Supplier field
    const [items, setItems] = useState(po?.items?.map(i => ({ ...i, supplier: i.supplier || po?.supplier || "" }))
        || prefilledData?.items?.map(i => ({ ...i, supplier: i.supplier || prefilledData?.supplier || "" }))
        || []);

    // Check for duplicate POs
    const duplicatePOs = React.useMemo(() => {
        if (items.length === 0) return [];
        return purchaseOrders.filter(existingPO => {
            if (existingPO.id === po?.id) return false; // Ignore self
            if (existingPO.status === 'COMPLETED' || existingPO.status === 'CANCELLED') return false;

            // Check if any material + supplier combo overlaps
            return items.some(formItem => {
                if (!formItem.materialId || !formItem.supplier) return false;
                if (existingPO.supplier !== formItem.supplier && existingPO.supplier !== `Nhiều NCC (${items.length})` && existingPO.supplier !== "Nhiều NCC") return false;
                return existingPO.items.some(existingItem => existingItem.materialId === formItem.materialId);
            });
        });
    }, [items, purchaseOrders, po]);

    const [showSmartAdd, setShowSmartAdd] = useState(false);
    const [smartAddQty, setSmartAddQty] = useState(100);

    const handleAddItem = () => {
        setItems([...items, { id: Date.now(), materialId: "", supplier: "", orderedQty: 1, receivedQty: 0, price: 0 }]);
    };

    const handleSmartAdd = (productSku, quantity) => {
        const product = products.find(p => p.sku === productSku);
        if (!product) return;
        const newItems = product.recipe.map(r => {
            const mat = inventory.find(m => m.id === r.materialId);
            return {
                id: Date.now() + Math.random(),
                materialId: r.materialId,
                supplier: "", // Default empty
                orderedQty: r.quantity * quantity,
                receivedQty: 0,
                price: mat ? (mat.cost || 0) : 0,
                note: `From Set: ${product.name}`,
                isFromSet: true,
                recipeName: product.name
            };
        });
        setItems([...items, ...newItems]);
        setShowSmartAdd(false);
        setSmartAddQty(100);
    };

    const handleSmartImport = (importedItems) => {
        setItems([...items, ...importedItems]);
    };

    // Calculate aggregated supplier for compatibility
    const getAggregatedSupplier = () => {
        const uniqueSuppliers = [...new Set(items.map(i => i.supplier).filter(Boolean))];
        if (uniqueSuppliers.length === 0) return "";
        if (uniqueSuppliers.length === 1) return uniqueSuppliers[0];
        return "Nhiều NCC (" + uniqueSuppliers.length + ")";
    };

    const handleSave = () => {
        if (items.length === 0) return alert("Vui lòng thêm hàng hóa!");
        const aggregatedSupplier = getAggregatedSupplier();
        onSave({ ...header, supplier: aggregatedSupplier, items });
    };

    // Transition Handler
    const handleComplete = () => {
        const aggregatedSupplier = getAggregatedSupplier();
        if (!header.receivedDate) {
            if (!confirm("Bạn chưa chọn ngày nhận. Sử dụng ngày hôm nay?")) return;
            const today = new Date().toISOString().split('T')[0];
            setHeader(prev => ({ ...prev, receivedDate: today, status: 'COMPLETED' }));
            onSave({ ...header, supplier: aggregatedSupplier, receivedDate: today, status: 'COMPLETED', items });
        } else {
            // Mandate expected delivery date if changing to ORDERED or if saving
            // Wait, we can just allow the form state to hold receivedDate (as expectedDate) before completing
            if (!header.receivedDate && header.status !== 'DRAFT') {
                // if user is transitioning to a real state, enforce date
                const today = new Date().toISOString().split('T')[0];
                setHeader(prev => ({ ...prev, receivedDate: today, status: 'COMPLETED' }));
                onSave({ ...header, supplier: aggregatedSupplier, receivedDate: today, status: 'COMPLETED', items });
                return;
            }
            setHeader(prev => ({ ...prev, status: 'COMPLETED' }));
            onSave({ ...header, supplier: aggregatedSupplier, status: 'COMPLETED', items });
        }
    };

    // Quick receive all
    const handleReceiveAll = () => {
        const newItems = items.map(i => ({ ...i, receivedQty: i.orderedQty }));
        setItems(newItems);
        // Also set received date if empty
        if (!header.receivedDate) {
            setHeader(prev => ({ ...prev, receivedDate: new Date().toISOString().split('T')[0] }));
        }
    };


    const totalAmount = items.reduce((acc, i) => acc + (i.orderedQty * i.price), 0);

    return (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/20 backdrop-blur-[2px]">
            {/* Overlay click to close */}
            <div className="absolute inset-0" onClick={onBack}></div>

            {/* Drawer Content */}
            <div className="relative w-full max-w-6xl bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300 border-l border-gray-200">

                {/* 1. Sticky Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-white z-10 sticky top-0">
                    <div>
                        <div className="flex items-center gap-3">
                            <h2 className="text-xl font-bold text-gray-900">{header.id}</h2>
                            <div className={cn("px-2 py-0.5 rounded text-xs font-bold uppercase border",
                                header.status === 'DRAFT' ? 'bg-gray-100 text-gray-600 border-gray-200' :
                                    header.status === 'ORDERED' ? 'bg-blue-100 text-blue-600 border-blue-200' :
                                        'bg-green-100 text-green-600 border-green-200'
                            )}>
                                {header.status}
                            </div>
                        </div>
                        <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                            <Calendar className="w-3 h-3" /> Tạo ngày: {new Date(header.orderDate).toLocaleDateString()}
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        {/* STATE ACTIONS */}
                        {header.status === 'DRAFT' && (
                            <button
                                onClick={() => setHeader({ ...header, status: 'ORDERED' })}
                                className="px-4 py-2 bg-blue-50 text-blue-700 font-bold rounded-lg hover:bg-blue-100 text-sm transition-colors flex items-center gap-2 border border-blue-200"
                            >
                                Gửi Đơn Hàng (Order) <ChevronRight className="w-4 h-4" />
                            </button>
                        )}

                        {header.status === 'ORDERED' && (
                            <div className="flex items-center gap-2 bg-blue-50 p-1 pr-2 rounded-lg border border-blue-100">
                                <button
                                    onClick={handleReceiveAll}
                                    className="px-3 py-1.5 bg-white text-blue-600 font-bold rounded hover:bg-blue-50 text-xs shadow-sm"
                                    title="Tự động điền số lượng thực nhận bằng số lượng đặt"
                                >
                                    Nhận Đủ
                                </button>
                                <div className="h-4 w-px bg-blue-200"></div>
                                <button
                                    onClick={handleComplete}
                                    className="px-3 py-1.5 bg-green-500 text-white font-bold rounded hover:bg-green-600 text-xs shadow transition-colors flex items-center gap-2"
                                >
                                    <PackageCheck className="w-4 h-4" /> Hoàn Thành & Nhập Kho
                                </button>
                            </div>
                        )}

                        <div className="h-6 w-px bg-gray-200 mx-2"></div>

                        <button onClick={handleSave} className="flex items-center gap-1 px-4 py-2 bg-gray-900 text-white rounded-lg font-bold hover:bg-black text-xs shadow-md">
                            <Save className="w-3 h-3" /> Lưu Lại
                        </button>
                        <button onClick={onBack} className="p-2 text-gray-400 hover:text-red-500 rounded-full hover:bg-red-50 transition-colors ml-2">
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* 2. Status Banner / Received Date Picker */}
                {(header.status === 'ORDERED' || header.status === 'COMPLETED') && (
                    <div className={cn("px-6 py-3 border-b flex items-center justify-between", header.status === 'ORDERED' ? "bg-blue-50/50 border-blue-100" : "bg-green-50/50 border-green-100")}>
                        <div className="flex items-center gap-3">
                            <div className={cn("p-2 rounded-full", header.status === 'ORDERED' ? "bg-blue-100 text-blue-600" : "bg-green-100 text-green-600")}>
                                <PackageCheck className="w-5 h-5" />
                            </div>
                            <div>
                                <p className={cn("text-sm font-bold uppercase", header.status === 'ORDERED' ? "text-blue-700" : "text-green-700")}>
                                    {header.status === 'ORDERED' ? "Đang Chờ Nhập Kho" : "Đã Hoàn Thành Nhập Kho"}
                                </p>
                                <p className="text-xs text-gray-500">
                                    {header.status === 'ORDERED'
                                        ? "Vui lòng kiểm tra hàng thực tế và cập nhật số lượng Thực Nhận bên dưới."
                                        : "Đơn hàng đã được nhập kho thành công."}
                                </p>
                            </div>
                        </div>

                        {/* RECEIVED DATE INPUT */}
                        <div className="flex items-center gap-2">
                            <label className="text-xs font-bold text-gray-500 uppercase">Ngày Nhập Kho:</label>
                            <input
                                type="date"
                                value={header.receivedDate || ""}
                                onChange={(e) => setHeader({ ...header, receivedDate: e.target.value })}
                                disabled={header.status === 'COMPLETED'}
                                className="px-3 py-1.5 border border-gray-300 rounded-md text-sm font-bold text-gray-900 focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                            />
                        </div>
                    </div>
                )}


                {/* 3. Scrollable Body */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">

                    {/* Summary Card */}
                    <div className="grid grid-cols-2 gap-6 p-4 bg-gray-50/50 rounded-lg border border-gray-100">
                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-gray-500 uppercase">Tổng Mục Hàng</label>
                            <div className="text-lg font-bold text-gray-800">{items.length} mặt hàng</div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-gray-500 uppercase">Tổng Giá Trị Dự Kiến</label>
                            <div className="text-xl font-mono font-bold text-gray-800">{totalAmount.toLocaleString()} ₫</div>
                        </div>
                    </div>

                    {/* Compact Item Table */}
                    <div className="border border-gray-200 rounded-lg overflow-hidden shadow-sm h-full max-h-[500px] flex flex-col">
                        <div className="bg-gray-50 px-4 py-2 border-b border-gray-200 flex justify-between items-center shrink-0">
                            <h3 className="text-xs font-bold text-gray-600 uppercase">Danh Sách Hàng Hóa</h3>
                            {header.status === 'DRAFT' && (
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => setIsImportModalOpen(true)}
                                        className="flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-white border border-blue-200 px-2 py-1 rounded hover:bg-blue-50 transition-colors shadow-sm"
                                    >
                                        <ClipboardIcon className="w-3 h-3" /> Import từ Clipboard
                                    </button>
                                    <button onClick={() => setShowSmartAdd(true)} className="flex items-center gap-1 text-[10px] font-bold text-purple-600 bg-purple-50 px-2 py-1 rounded hover:bg-purple-100 border border-purple-100">
                                        <Sparkles className="w-3 h-3" /> Thêm Theo Công Thức
                                    </button>
                                    <button onClick={handleAddItem} className="flex items-center gap-1 text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded hover:bg-blue-100 border border-blue-100">
                                        <Plus className="w-3 h-3" /> Thêm Hàng Lẻ
                                    </button>
                                </div>
                            )}
                            {/* Duplicate PO Warning */}
                            {duplicatePOs.length > 0 && (
                                <div className="mt-4 mb-2 mx-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-3 animate-in fade-in">
                                    <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
                                    <div className="text-sm">
                                        <span className="font-bold text-amber-900">Cảnh báo: Đã có đơn hàng chưa hoàn thành cho (các) nguyên liệu này!</span>
                                        <ul className="mt-1 space-y-1 list-disc list-inside text-amber-700">
                                            {duplicatePOs.map(dup => (
                                                <li key={dup.id}>PO <span className="font-bold cursor-pointer hover:underline" onClick={() => onBack()}>{dup.id}</span> đang ở trạng thái {dup.status}</li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>
                            )}

                        </div>

                        <div className="overflow-auto flex-1 pb-20">
                            <table className="w-full text-left text-xs bg-white min-w-[900px]">
                                <thead className="bg-white border-b border-gray-100 sticky top-0 z-10 shadow-sm">
                                    <tr>
                                        <th className="px-3 py-2 text-gray-400 font-medium w-8 bg-gray-50/50">#</th>
                                        <th className="px-3 py-2 text-gray-400 font-medium bg-gray-50/50">Hàng Hóa</th>
                                        <th className="px-3 py-2 text-gray-400 font-medium w-40 bg-gray-50/50">Nhà Cung Cấp</th>
                                        <th className="px-3 py-2 text-gray-400 font-medium w-24 text-center bg-gray-50/50">Đã Đặt</th>
                                        <th className={cn("px-3 py-2 font-medium w-24 text-center bg-gray-50/50", header.status === 'ORDERED' ? "text-blue-600 font-bold bg-blue-50" : "text-gray-400")}>Thực Nhận</th>
                                        <th className="px-3 py-2 text-gray-400 font-medium w-24 text-right bg-gray-50/50">Đơn Giá</th>
                                        <th className="px-3 py-2 text-gray-400 font-medium w-24 text-right bg-gray-50/50">Thành Tiền</th>
                                        <th className="px-3 py-2 w-8 bg-gray-50/50"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {items.map((item, idx) => {
                                        const isCompleted = item.orderedQty === item.receivedQty && item.orderedQty > 0;
                                        return (
                                            <tr key={item.id} className={cn("group hover:bg-blue-50/20 transition-colors", isCompleted ? "bg-green-50/30" : "")}>
                                                <td className="px-3 py-2 text-gray-300 font-mono">{idx + 1}</td>
                                                {/* ITEM SELECT */}
                                                <td className="px-3 py-2 relative">
                                                    <div className="flex items-center gap-2">
                                                        {item.isFromSet && (
                                                            <div className="tooltip" title={`From Set: ${item.recipeName}`}>
                                                                <ScrollText className="w-3 h-3 text-purple-400" />
                                                            </div>
                                                        )}
                                                        <ItemSelect
                                                            value={item.materialId}
                                                            onChange={(newId) => {
                                                                const n = [...items];
                                                                n[idx].materialId = newId;
                                                                // Auto-populate price
                                                                const mat = inventory.find(m => m.id === newId);
                                                                if (mat && mat.cost) n[idx].price = mat.cost;

                                                                setItems(n);
                                                            }}
                                                            disabled={header.status !== 'DRAFT'}
                                                        />
                                                    </div>
                                                </td>

                                                {/* SUPPLIER SELECT */}
                                                <td className="px-3 py-2">
                                                    <select
                                                        value={item.supplier || ""}
                                                        onChange={(e) => { const n = [...items]; n[idx].supplier = e.target.value; setItems(n); }}
                                                        disabled={header.status !== 'DRAFT'}
                                                        className="w-full text-xs bg-transparent border-none focus:ring-0 p-0 font-medium text-gray-600"
                                                    >
                                                        <option value="" className="text-gray-400">-- Chọn NCC --</option>
                                                        {suppliers.map(s => {
                                                            const sName = s.name || s['Tên'] || s.Name;
                                                            const sId = s.id || s['ID'] || s.Id;
                                                            if (!sName) return null;
                                                            return <option key={sId} value={sName}>{sName}</option>
                                                        })}
                                                    </select>
                                                </td>

                                                {/* QTYS */}
                                                <td className="px-3 py-2">
                                                    <input
                                                        type="number"
                                                        value={item.orderedQty}
                                                        onChange={e => { const n = [...items]; n[idx].orderedQty = Number(e.target.value); setItems(n); }}
                                                        disabled={header.status !== 'DRAFT'}
                                                        className="w-full text-center bg-gray-50 border border-gray-100 rounded focus:border-blue-400 focus:bg-white text-gray-900 font-bold disabled:bg-transparent disabled:border-transparent"
                                                    />
                                                </td>
                                                <td className={cn("px-3 py-2", header.status === 'ORDERED' ? "bg-blue-50/30" : "")}>
                                                    <input
                                                        type="number"
                                                        value={item.receivedQty}
                                                        onChange={e => { const n = [...items]; n[idx].receivedQty = Number(e.target.value); setItems(n); }}
                                                        disabled={header.status === 'DRAFT'}
                                                        className={cn(
                                                            "w-full text-center border rounded focus:border-blue-500 font-bold transition-all",
                                                            header.status === 'DRAFT'
                                                                ? 'bg-gray-100 text-gray-300 border-transparent'
                                                                : 'bg-white border-blue-200 text-blue-700 shadow-sm focus:ring-2 focus:ring-blue-200'
                                                        )}
                                                    />
                                                </td>
                                                <td className="px-3 py-2">
                                                    <input
                                                        type="number"
                                                        value={item.price}
                                                        onChange={e => { const n = [...items]; n[idx].price = Number(e.target.value); setItems(n); }}
                                                        className="w-full text-right bg-transparent border-none focus:ring-0 p-0 text-gray-500 disabled:opacity-70"
                                                    />
                                                </td>
                                                <td className="px-3 py-2 text-right font-mono text-gray-700">
                                                    {(item.orderedQty * item.price).toLocaleString()}
                                                </td>
                                                <td className="px-3 py-2 text-center">
                                                    {header.status === 'DRAFT' && (
                                                        <button onClick={() => setItems(items.filter((_, i) => i !== idx))} className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity">
                                                            <Trash2 className="w-3 h-3" />
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                            {items.length === 0 && (
                                <div className="p-8 text-center text-gray-400 text-xs italic">
                                    Chưa có hàng hóa nào. Bấm "Thêm Hàng Lẻ" để bắt đầu.
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* 3. Footer (Optional info) */}
                <div className="p-4 border-t border-gray-100 bg-gray-50 text-[10px] text-gray-400 flex justify-between shrink-0">
                    <span>Mã Hệ Thống: {header.id}</span>
                </div>
            </div>

            {/* Smart Add Modal */}
            {showSmartAdd && (
                <div className="absolute inset-0 bg-black/10 flex items-center justify-center z-50 backdrop-blur-sm">
                    <div className="bg-white p-6 rounded-xl shadow-2xl w-96 space-y-4 animate-in zoom-in-95 border border-gray-200">
                        <div className="flex justify-between items-center">
                            <h3 className="font-bold text-sm text-gray-800 flex items-center gap-2">
                                <Sparkles className="w-4 h-4 text-purple-500" /> Thêm Nguyên Liệu Theo Công Thức
                            </h3>
                            <button onClick={() => setShowSmartAdd(false)} className="text-gray-400 hover:text-gray-900"><X className="w-4 h-4" /></button>
                        </div>

                        <div className="p-3 bg-purple-50 rounded-lg border border-purple-100 text-xs text-purple-700">
                            Chọn thành phẩm bạn muốn sản xuất. Hệ thống sẽ tự động thêm tất cả nguyên liệu cần thiết vào đơn nhập hàng (PO).
                        </div>

                        <div className="space-y-4">
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-gray-600 uppercase">Số Lượng Cần Làm</label>
                                <input
                                    type="number"
                                    className="w-full p-2 border border-gray-300 rounded font-bold text-gray-900 text-lg focus:ring-2 focus:ring-purple-500 outline-none"
                                    value={smartAddQty}
                                    onChange={e => setSmartAddQty(Number(e.target.value))}
                                />
                            </div>

                            <div className="space-y-1 max-h-60 overflow-y-auto border-t border-gray-100 pt-2">
                                {products.map(p => (
                                    <button key={p.sku} onClick={() => handleSmartAdd(p.sku, smartAddQty)} className="w-full text-left p-2 hover:bg-gray-50 rounded border border-transparent hover:border-gray-200 flex items-center gap-3 transition-colors group">
                                        <div className="w-10 h-10 bg-gray-100 rounded overflow-hidden">
                                            <img src={p.imageUrl} className="w-full h-full object-cover" />
                                        </div>
                                        <div className="flex-1">
                                            <p className="font-bold text-sm text-gray-900">{p.name}</p>
                                            <div className="text-xs text-gray-500 group-hover:text-purple-600">
                                                Thêm {p.recipe.length} nguyên liệu
                                            </div>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* SMART IMPORT MODAL */}
            <SmartImportModal
                isOpen={isImportModalOpen}
                onClose={() => setIsImportModalOpen(false)}
                onImport={handleSmartImport}
            />
        </div>
    );
}
