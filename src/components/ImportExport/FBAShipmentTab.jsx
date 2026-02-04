import { useState, useMemo } from "react";
import { useStore } from "../../lib/store";
import {
    Package, Truck, CheckCircle, Plus, Printer,
    ArrowRight, Box, AlertTriangle, FileText,
    Calendar, MapPin, Search, ChevronRight, X,
    Calculator, Info
} from "lucide-react";
import { cn, getDriveDirectLink } from "../../lib/utils";

// Mock FBA Locations
const FBA_LOCATIONS = ["CLT2", "LAX9", "AVP1", "TEB9", "GYR3"];

export default function FBAShipmentTab() {
    const { fbaShipments, products, createFBAShipment, shipFBAShipment } = useStore();

    // View State: 'PLANNER' (Main) or 'DETAIL' (Specific Shipment)
    const [view, setView] = useState("PLANNER");
    const [selectedShipment, setSelectedShipment] = useState(null);

    // --- Draft Plan State ---
    const [draftItems, setDraftItems] = useState([]);
    const [destination, setDestination] = useState("CLT2");
    const [planName, setPlanName] = useState(`FBA - ${new Date().toISOString().slice(0, 10)}`);

    // --- Seasonality & Overrides ---
    const [isHighSeason, setIsHighSeason] = useState(false);
    const [overrides, setOverrides] = useState({}); // { sku: number }

    // --- Logic: Suggestions ---
    const suggestions = useMemo(() => {
        return products.map(p => {
            const velocity = p.velocity || 0;
            const fbaStock = p.fbaStock || 0;
            const inbound = p.inbound || 0;
            const stock = p.localStock || 0;

            // FBA Days = FBA Stock / Velocity
            const fbaDays = velocity > 0 ? Math.round(fbaStock / velocity) : 999;

            // Suggested = (AvgDaily * 60) - FBA - Inbound
            // Apply Seasonality (1.5x) if high season
            const multiplier = isHighSeason ? 1.5 : 1;
            let suggested = Math.round((velocity * multiplier * 60) - fbaStock - inbound);
            if (suggested < 0) suggested = 0;

            // Cap at Local Stock
            const maxShip = stock;  // Available in local warehouse

            return {
                ...p,
                stock,
                fbaDays,
                suggested,
                maxShip
            };
        });
    }, [products, isHighSeason]);

    // --- Handlers ---

    const addToPlan = (product, qty) => {
        const existing = draftItems.find(i => i.sku === product.sku);
        if (existing) return; // Already in plan

        setDraftItems([...draftItems, {
            sku: product.sku,
            qty: qty,
            mode: 'CASE', // Default to case packed as per user pref
            unitsPerBox: qty, // Default 1 box
            numBoxes: 1,
            boxWeight: 0,
            boxDim: '50x40x30' // Mock default
        }]);
    };

    const updateDraftItem = (sku, updates) => {
        setDraftItems(prev => prev.map(item => {
            if (item.sku !== sku) return item;

            const newItem = { ...item, ...updates };

            // Auto-calc Qty if Case Packed
            if (newItem.mode === 'CASE') {
                newItem.qty = newItem.unitsPerBox * newItem.numBoxes;
            }

            return newItem;
        }));
    };

    const removeFromPlan = (sku) => {
        setDraftItems(prev => prev.filter(i => i.sku !== sku));
    };

    const handleCreateShipment = () => {
        if (draftItems.length === 0) return;

        createFBAShipment({
            id: `FBA${Math.floor(Math.random() * 10000)}`,
            name: planName,
            destination: destination,
            items: draftItems,
            status: 'WORKING',
            createdDate: new Date().toISOString(),
            totalUnits: draftItems.reduce((a, b) => a + b.qty, 0)
        });

        // Reset
        setDraftItems([]);
        setPlanName(`FBA - ${new Date().toISOString().slice(0, 10)}`);
        // Maybe scroll to bottom or show toast?
    };

    // --- Render Helpers ---

    const renderPlanner = () => (
        <div className="space-y-8 animate-in fade-in">

            {/* ZONE 1: RESTOCK SUGGESTIONS */}
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                <div className="p-5 border-b border-gray-100 bg-orange-50/30 flex justify-between items-center">
                    <div>
                        <h2 className="font-bold text-lg text-gray-900 flex items-center gap-2">
                            <Calculator className="w-5 h-5 text-orange-500" /> Gợi Ý Nhập Kho
                        </h2>
                        <p className="text-xs text-gray-500">Dựa trên mục tiêu 60 ngày & tốc độ bán.</p>
                    </div>

                    <div className="flex items-center gap-2">
                        <label className="text-sm font-bold text-gray-700 flex items-center gap-2 cursor-pointer select-none bg-white px-3 py-1.5 rounded-lg border border-gray-200 hover:border-orange-400 transition-colors shadow-sm">
                            <input
                                type="checkbox"
                                checked={isHighSeason}
                                onChange={e => setIsHighSeason(e.target.checked)}
                                className="w-4 h-4 text-orange-600 rounded focus:ring-orange-500" // Simple checkbox for now
                            />
                            🔥 Mùa Cao Điểm (x1.5)
                        </label>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-xs text-gray-500 uppercase font-bold">
                            <tr>
                                <th className="p-4">Sản Phẩm</th>
                                <th className="p-4 text-center">Tốc Độ Bán</th>
                                <th className="p-4 text-center">Tồn FBA</th>
                                <th className="p-4 text-center">Kho Local</th>
                                <th className="p-4 text-center bg-orange-50/50 text-orange-700">Gợi Ý Gửi</th>
                                <th className="p-4 text-right">Thao Tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {suggestions.map(p => (
                                <tr key={p.sku} className="hover:bg-gray-50 transition-colors">
                                    <td className="p-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded bg-gray-100 flex-shrink-0 overflow-hidden border border-gray-200">
                                                <img src={getDriveDirectLink(p.imageUrl)} className="w-full h-full object-cover" alt="" />
                                            </div>
                                            <div>
                                                <p className="font-bold text-gray-900">{p.name}</p>
                                                <p className="text-xs text-gray-500 font-mono">{p.sku}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="p-4 text-center text-gray-600">{p.velocity}</td>
                                    <td className="p-4 text-center">
                                        <span className={cn(
                                            "px-2 py-1 rounded font-bold text-xs",
                                            p.fbaDays < 15 ? "bg-red-100 text-red-700" :
                                                p.fbaDays < 30 ? "bg-yellow-100 text-yellow-700" : "bg-green-100 text-green-700"
                                        )}>
                                            {p.fbaDays} ngày
                                        </span>
                                        <div className="text-[10px] text-gray-400 mt-1">{p.fbaStock} cái</div>
                                    </td>
                                    <td className="p-4 text-center font-bold text-gray-700">{p.maxShip}</td>
                                    <td className="p-4 text-center bg-orange-50/30">
                                        <input
                                            type="number"
                                            className="w-20 p-1 border border-orange-200 rounded text-center font-bold text-orange-700 bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                                            value={overrides[p.sku] !== undefined ? overrides[p.sku] : p.suggested}
                                            onChange={e => setOverrides(prev => ({ ...prev, [p.sku]: Number(e.target.value) }))}
                                        />
                                    </td>
                                    <td className="p-4 text-right">
                                        <button
                                            onClick={() => {
                                                const qtyToAdd = overrides[p.sku] !== undefined ? overrides[p.sku] : p.suggested;
                                                addToPlan(p, qtyToAdd > 0 ? qtyToAdd : 0);
                                            }}
                                            disabled={draftItems.some(i => i.sku === p.sku)}
                                            className="text-xs font-bold bg-white border border-gray-300 hover:border-blue-500 hover:text-blue-600 text-gray-600 px-3 py-1.5 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                                        >
                                            {draftItems.some(i => i.sku === p.sku) ? "Đã Chọn" : "+ Thêm Vào"}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ZONE 2: CURRENT WORKING PLAN */}
            {draftItems.length > 0 && (
                <div className="bg-white border border-gray-200 rounded-xl shadow-lg border-t-4 border-t-blue-500 animate-in slide-in-from-bottom-4">
                    <div className="p-5 border-b border-gray-100 flex justify-between items-start">
                        <div>
                            <h2 className="font-bold text-xl text-gray-900">Kế Hoạch Đóng Gói (Nháp)</h2>
                            <p className="text-sm text-gray-500">Cấu hình đóng thùng & chốt số lượng.</p>
                        </div>
                        <div className="flex gap-4 items-center">
                            <div className="text-right">
                                <label className="block text-[10px] font-bold text-gray-400 uppercase">Kho Đích</label>
                                <select
                                    className="border border-gray-200 rounded p-1 text-sm font-bold"
                                    value={destination}
                                    onChange={e => setDestination(e.target.value)}
                                >
                                    {FBA_LOCATIONS.map(l => <option key={l} value={l}>{l}</option>)}
                                </select>
                            </div>
                            <div className="text-right">
                                <label className="block text-[10px] font-bold text-gray-400 uppercase">Tên Lô Hàng</label>
                                <input
                                    className="border border-gray-200 rounded p-1 text-sm font-bold w-48"
                                    value={planName}
                                    onChange={e => setPlanName(e.target.value)}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="p-0 overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-gray-50 text-xs text-gray-500 uppercase font-bold">
                                <tr>
                                    <th className="p-4">SKU</th>
                                    <th className="p-4">Quy Cách</th>
                                    <th className="p-4 w-32">Cấu Hình</th>
                                    <th className="p-4 w-24">Tổng Unit</th>
                                    <th className="p-4 w-32">KT Thùng (cm)</th>
                                    <th className="p-4 w-24 text-right">Tổng KL</th>
                                    <th className="p-4 text-right"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {draftItems.map(item => {
                                    const prod = products.find(p => p.sku === item.sku) || {};
                                    const stock = prod.localStock || 0;
                                    const totalWeight = (item.numBoxes * item.boxWeight).toFixed(1);

                                    return (
                                        <tr key={item.sku} className="group">
                                            <td className="p-4 font-bold text-gray-800">
                                                {prod.name}
                                                <div className="text-xs text-gray-400 font-mono font-normal">{item.sku}</div>
                                            </td>
                                            <td className="p-4">
                                                <select
                                                    className="border border-gray-200 rounded p-1 text-xs"
                                                    value={item.mode}
                                                    onChange={e => updateDraftItem(item.sku, { mode: e.target.value })}
                                                >
                                                    <option value="CASE">Nguyên Thùng (Case)</option>
                                                    <option value="INDIVIDUAL">Hàng Lẻ</option>
                                                </select>
                                            </td>
                                            <td className="p-4">
                                                {item.mode === 'CASE' ? (
                                                    <div className="flex gap-2 items-center">
                                                        <div className="space-y-0.5">
                                                            <span className="text-[10px] text-gray-400 block">SL/Thùng</span>
                                                            <input
                                                                type="number"
                                                                className="w-16 border border-gray-200 rounded p-1 text-center font-bold"
                                                                value={item.unitsPerBox}
                                                                onChange={e => updateDraftItem(item.sku, { unitsPerBox: Number(e.target.value) })}
                                                            />
                                                        </div>
                                                        <span className="text-gray-400 mt-4">x</span>
                                                        <div className="space-y-0.5">
                                                            <span className="text-[10px] text-gray-400 block">Số Thùng</span>
                                                            <input
                                                                type="number"
                                                                className="w-12 border border-blue-200 rounded p-1 text-center font-bold text-blue-600 bg-blue-50"
                                                                value={item.numBoxes}
                                                                onChange={e => updateDraftItem(item.sku, { numBoxes: Number(e.target.value) })}
                                                            />
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="text-xs text-gray-400 italic py-3">Nhập tay</div>
                                                )}
                                            </td>
                                            <td className="p-4">
                                                <input
                                                    type="number"
                                                    className={cn(
                                                        "w-20 border rounded p-1 text-center font-bold text-lg",
                                                        item.qty > stock ? "border-red-500 text-red-600" : "border-gray-200 text-gray-900",
                                                        item.mode === 'CASE' && "bg-gray-100"
                                                    )}
                                                    value={item.qty}
                                                    readOnly={item.mode === 'CASE'}
                                                    onChange={e => updateDraftItem(item.sku, { qty: Number(e.target.value) })}
                                                />
                                                {item.qty > stock && (
                                                    <div className="text-[10px] text-red-500 font-bold mt-1">
                                                        Max: {stock}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="p-4 space-y-1">
                                                <input
                                                    placeholder="kg/box"
                                                    className="w-full text-xs border border-gray-200 rounded p-1"
                                                    value={item.boxWeight || ''}
                                                    onChange={e => updateDraftItem(item.sku, { boxWeight: Number(e.target.value) })}
                                                />
                                                <input
                                                    placeholder="L x W x H"
                                                    className="w-full text-xs border border-gray-200 rounded p-1"
                                                    value={item.boxDim}
                                                    onChange={e => updateDraftItem(item.sku, { boxDim: e.target.value })}
                                                />
                                            </td>
                                            <td className="p-4 text-right font-mono text-gray-600">
                                                {item.mode === 'CASE' ? `${totalWeight} kg` : '-'}
                                                <div className="text-[10px] text-gray-400">{item.mode === 'CASE' ? `${(item.numBoxes * 0.05).toFixed(2)} cbm` : ''}</div>
                                            </td>
                                            <td className="p-4 text-right">
                                                <button
                                                    onClick={() => removeFromPlan(item.sku)}
                                                    className="text-gray-400 hover:text-red-500"
                                                >
                                                    <X className="w-5 h-5" />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                            <tfoot className="bg-gray-50 border-t border-gray-200">
                                <tr>
                                    <td colSpan={3} className="p-4 text-right font-bold text-gray-600 uppercase text-xs">Tổng Dự Kiến</td>
                                    <td className="p-4 font-bold text-xl text-blue-600">
                                        {draftItems.reduce((a, b) => a + b.qty, 0)} <span className="text-sm text-gray-500 font-normal">cái</span>
                                    </td>
                                    <td colSpan={3} className="p-4 text-right">
                                        <button
                                            onClick={handleCreateShipment}
                                            disabled={draftItems.some(i => {
                                                const prod = products.find(p => p.sku === i.sku);
                                                const stock = prod?.localStock || 0;
                                                return i.qty > stock;
                                            })}
                                            className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-lg font-bold shadow-lg shadow-orange-200 flex items-center gap-2 ml-auto disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            <Truck className="w-5 h-5" /> Tạo Kế Hoạch Gửi
                                        </button>
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>
            )}

            {/* ZONE 3: SHIPMENT MANAGEMENT */}
            <div className="pt-8 border-t border-gray-200">
                <h3 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
                    <Box className="w-5 h-5" /> Lịch Sử Lô Hàng
                </h3>

                {fbaShipments.length === 0 ? (
                    <div className="bg-gray-50 rounded-xl p-8 text-center text-gray-400 border border-gray-200 border-dashed">
                        Chưa có lô hàng nào.
                    </div>
                ) : (
                    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm flex flex-col">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left min-w-[700px]">
                                <thead className="bg-gray-50 text-xs text-gray-500 uppercase font-bold">
                                    <tr>
                                        <th className="p-4">Mã Lô</th>
                                        <th className="p-4">Tên</th>
                                        <th className="p-4">Kho Đích</th>
                                        <th className="p-4 text-center">SL (Cái)</th>
                                        <th className="p-4 text-center">Trạng Thái</th>
                                        <th className="p-4 text-right">Chi Tiết</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {fbaShipments.map(s => (
                                        <tr key={s.id} className="hover:bg-blue-50/50 transition-colors group cursor-pointer" onClick={() => { setSelectedShipment(s); setView("DETAIL"); }}>
                                            <td className="p-4 font-mono font-bold text-gray-700">{s.id}</td>
                                            <td className="p-4">
                                                <p className="font-bold text-gray-900">{s.name}</p>
                                                <p className="text-xs text-gray-400">{new Date(s.createdDate).toLocaleDateString()}</p>
                                            </td>
                                            <td className="p-4">
                                                <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-xs font-bold">{s.destination}</span>
                                            </td>
                                            <td className="p-4 text-center font-bold text-gray-900">{s.totalUnits}</td>
                                            <td className="p-4 text-center">
                                                <span className={cn(
                                                    "px-2 py-1 rounded text-[10px] uppercase font-bold",
                                                    s.status === 'WORKING' ? "bg-orange-100 text-orange-700" :
                                                        s.status === 'SHIPPED' ? "bg-blue-100 text-blue-700" :
                                                            "bg-green-100 text-green-700"
                                                )}>
                                                    {s.status}
                                                </span>
                                            </td>
                                            <td className="p-4 text-right">
                                                <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-blue-500" />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );

    // Re-use detail view from before (simplified)
    const renderDetail = () => {
        if (!selectedShipment) return null;
        return (
            <div className="max-w-5xl mx-auto animate-in slide-in-from-right duration-500 space-y-6 pb-20">
                {/* Header */}
                <div className="flex items-start justify-between">
                    <div className="flex items-center gap-4">
                        <button onClick={() => setView("PLANNER")} className="p-2 hover:bg-gray-100 rounded-full text-gray-400">
                            <ArrowRight className="w-5 h-5 rotate-180" />
                        </button>
                        <div>
                            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
                                {selectedShipment.name}
                                <span className={cn("text-sm px-3 py-1 rounded-full border",
                                    selectedShipment.status === 'WORKING' ? "bg-orange-50 border-orange-200 text-orange-700" :
                                        selectedShipment.status === 'SHIPPED' ? "bg-blue-50 border-blue-200 text-blue-700" :
                                            "bg-green-50 border-green-200 text-green-700"
                                )}>{selectedShipment.status}</span>
                            </h1>
                            <p className="font-mono text-gray-500 mt-1">ID: {selectedShipment.id} • Destination: {selectedShipment.destination}</p>
                        </div>
                    </div>

                    {selectedShipment.status === 'WORKING' && (
                        <div className="flex gap-2">
                            <button className="px-4 py-3 border border-gray-300 rounded-xl font-bold text-gray-700 flex items-center gap-2 hover:bg-gray-50">
                                <Printer className="w-5 h-5" /> In Nhãn
                            </button>
                            <button
                                onClick={() => {
                                    if (confirm("Xác nhận đã gửi đi? Kho sẽ bị trừ tồn.")) {
                                        shipFBAShipment(selectedShipment.id);
                                        setView("PLANNER");
                                    }
                                }}
                                className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-orange-200 flex items-center gap-2"
                            >
                                <Truck className="w-5 h-5" /> Đánh Dấu Đã Gửi (Shipped)
                            </button>
                        </div>
                    )}
                </div>

                {/* Tracking & Reconciliation */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="p-5 bg-white border border-gray-200 rounded-xl shadow-sm">
                        <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                            <Truck className="w-4 h-4 text-gray-500" /> Vận Chuyển
                        </h3>
                        <div className="space-y-3">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 mb-1">Tracking Number(s)</label>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        placeholder="Nhập mã vận đơn (UPS, FedEx)..."
                                    />
                                    <button className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-lg transition-colors">Lưu</button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="p-5 bg-white border border-gray-200 rounded-xl shadow-sm">
                        <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                            <CheckCircle className="w-4 h-4 text-gray-500" /> Đối Chiếu (Reconciliation)
                        </h3>
                        <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100">
                            <div className="p-2 bg-white rounded-full border border-gray-200">
                                <Info className="w-5 h-5 text-gray-400" />
                            </div>
                            <div>
                                <p className="text-sm font-bold text-gray-700">Chưa đối chiếu</p>
                                <p className="text-xs text-gray-500">Vui lòng cập nhật khi Amazon nhận hàng.</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Contents */}
                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm flex flex-col">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left min-w-[600px]">
                            <thead className="bg-gray-50 text-xs text-gray-400 uppercase font-bold border-b border-gray-100">
                                <tr>
                                    <th className="p-4">SKU</th>
                                    <th className="p-4">Tên SP</th>
                                    <th className="p-4 text-center">Cấu Hình</th>
                                    <th className="p-4 text-center">Đã Gửi</th>
                                    <th className="p-4 text-center">Thực Nhận</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {selectedShipment.items.map(item => (
                                    <tr key={item.sku}>
                                        <td className="p-4 font-mono text-xs">{item.sku}</td>
                                        <td className="p-4 text-sm font-bold text-gray-700">{products.find(p => p.sku === item.sku)?.name}</td>
                                        <td className="p-4 text-center text-xs text-gray-500">
                                            {item.mode === 'CASE' ? `${item.unitsPerBox} x ${item.numBoxes} thùng` : 'Lẻ'}
                                        </td>
                                        <td className="p-4 text-center font-bold">{item.qty}</td>
                                        <td className="p-4 text-center text-gray-400">-</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen pb-10">
            {view === 'PLANNER' && renderPlanner()}
            {view === 'DETAIL' && renderDetail()}
        </div>
    );
}
