import { useState, useMemo } from "react";
import { useStore } from "../../lib/store";
import { getFbaDaysOfSupply, calculateShipSuggestion } from "../../lib/fbaHelpers";
import { Link } from "react-router-dom";
import {
    Package, Truck, CheckCircle, Plus, Printer,
    ArrowRight, Box, AlertTriangle, FileText,
    Calendar, MapPin, Search, ChevronRight, X,
    Calculator, Info, TrendingUp, AlertCircle
} from "lucide-react";
import { cn, getDriveDirectLink } from "../../lib/utils";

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
    const [targetDays, setTargetDays] = useState(60);
    const [overrides, setOverrides] = useState({}); // { sku: number }

    // --- Logic: Suggestions ---
    const suggestions = useMemo(() => {
        return products.map(p => {
            const fbaDaysObj = getFbaDaysOfSupply(p);
            const multiplier = isHighSeason ? 1.5 : 1.0;
            const shipSugg = calculateShipSuggestion(p, multiplier, targetDays);

            return {
                ...p,
                fbaBadge: fbaDaysObj,
                shipInfo: shipSugg
            };
        });
    }, [products, isHighSeason, targetDays]);

    // Sorting: Actionable (qty>0) -> Worst Health (priority 0 to 4) -> Stock ASC
    const sortedSuggestions = useMemo(() => {
        return [...suggestions].sort((a, b) => {
            const aAction = a.shipInfo.actionable ? 1 : 0;
            const bAction = b.shipInfo.actionable ? 1 : 0;
            if (aAction !== bAction) return bAction - aAction; // Actionable first

            if (a.fbaBadge.sortPriority !== b.fbaBadge.sortPriority) {
                return a.fbaBadge.sortPriority - b.fbaBadge.sortPriority; // Lower priority (worse health) first
            }

            return (a.fbaStock || 0) - (b.fbaStock || 0); // ASC stock
        });
    }, [suggestions]);

    const allSuggestionsZero = suggestions.every(p => p.shipInfo.qty === 0);
    const noSalesData = suggestions.every(p => !p.dailySales7d);
    const noLocalStock = suggestions.every(p => !p.localStock);

    // --- Summary Cards Logic ---
    const draftCount = fbaShipments.filter(s => s.status === 'draft' || s.status === 'WORKING').length;
    const shippedCount = fbaShipments.filter(s => s.status === 'shipped' || s.status === 'SHIPPED').length;
    // VERY rough mock for this month shipped, using existing fbaShipments data
    const shippedThisMonthUnits = fbaShipments
        .filter(s => (s.status === 'shipped' || s.status === 'SHIPPED' || s.status === 'closed' || s.status === 'CLOSED'))
        .reduce((sum, s) => sum + (s.totalUnits || 0), 0);
        
    // Generate Shipment Management Filter counts
    const filterCounts = {
        all: fbaShipments.length,
        draft: draftCount,
        shipped: shippedCount,
        closed: fbaShipments.filter(s => s.status === 'closed' || s.status === 'CLOSED').length
    };
    const [activeFilter, setActiveFilter] = useState('all');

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
            status: 'draft',
            createdDate: new Date().toISOString(),
            totalUnits: draftItems.reduce((a, b) => a + b.qty, 0)
        });

        // Reset
        setDraftItems([]);
        setPlanName(`FBA - ${new Date().toISOString().slice(0, 10)}`);
        
        // Scroll to shipment management section
        document.getElementById("shipment-management")?.scrollIntoView({ behavior: 'smooth' });
    };

    const scrollToDraft = () => {
         document.getElementById("draft-planner")?.scrollIntoView({ behavior: 'smooth' });
    };

    // --- Render Helpers ---

    const renderPlanner = () => (
        <div className="space-y-8 animate-in fade-in pb-24 relative">
            
            {/* Top Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-amber-50 flex items-center justify-center text-amber-600">
                        <Package className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-gray-500 uppercase">Lô đang chuẩn bị</p>
                        <h3 className="text-2xl font-black text-gray-900">{draftCount}</h3>
                    </div>
                </div>
                <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
                        <Truck className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-gray-500 uppercase">Đang vận chuyển</p>
                        <h3 className="text-2xl font-black text-gray-900">{shippedCount}</h3>
                    </div>
                </div>
                <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center text-green-600">
                        <TrendingUp className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-gray-500 uppercase">Tổng SP đã gửi tháng này</p>
                        <h3 className="text-2xl font-black text-gray-900">{shippedThisMonthUnits.toLocaleString()}</h3>
                    </div>
                </div>
            </div>

            {/* ZONE 1: RESTOCK SUGGESTIONS */}
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                <div className="p-5 border-b border-gray-100 bg-white flex justify-between items-center">
                    <div>
                        <h2 className="font-bold text-lg text-gray-900 flex items-center gap-2">
                            <Box className="w-5 h-5 text-indigo-500" /> Gợi Ý Gửi FBA
                        </h2>
                    </div>

                    <div className="flex items-center gap-3">
                        <span className="text-xs font-bold text-gray-500">Mục tiêu:</span>
                        <select 
                            className="bg-gray-50 border border-gray-200 text-sm font-bold rounded-lg px-2 py-1 outline-none"
                            value={targetDays}
                            onChange={e => setTargetDays(Number(e.target.value))}
                        >
                            <option value={30}>30 Ngày</option>
                            <option value={60}>60 Ngày</option>
                            <option value={90}>90 Ngày</option>
                        </select>
                        <label className="text-sm font-bold text-gray-700 flex items-center gap-2 cursor-pointer select-none bg-white px-3 py-1.5 rounded-lg border border-gray-200 hover:border-orange-400 transition-colors shadow-sm">
                            <input
                                type="checkbox"
                                checked={isHighSeason}
                                onChange={e => setIsHighSeason(e.target.checked)}
                                className="w-4 h-4 text-orange-600 rounded focus:ring-orange-500"
                            />
                            🔥 Mùa Cao Điểm (x1.5)
                        </label>
                    </div>
                </div>

                {/* Suggestions Warning Banner */}
                {allSuggestionsZero && (
                    <div className="bg-amber-50 border-l-4 border-amber-400 p-4 m-4 rounded-r-lg mb-4 flex items-start gap-4">
                        <AlertTriangle className="w-6 h-6 text-amber-500 shrink-0 mt-0.5" />
                        <div>
                            <p className="font-semibold text-amber-900 text-sm">
                                Chưa thể gợi ý số lượng gửi FBA tự động
                            </p>
                            <p className="text-sm text-amber-700 mt-1 leading-relaxed">
                                {noSalesData && "• Chưa có đủ dữ liệu bán hàng từ Amazon. "}
                                {noLocalStock && "• Tồn kho local = 0, hiện không có sẵn hàng hóa để đóng gói gửi đi. "}
                                {!noSalesData && noLocalStock && "• Bạn cần tiến hành sản xuất hoặc nhập kho thêm hàng hóa trước khi có thể gửi FBA. "}
                            </p>
                            <div className="flex gap-4 mt-3">
                                {noLocalStock && (
                                    <Link to="/production" className="text-sm font-bold text-indigo-700 hover:underline flex items-center gap-1">
                                        Sản xuất hàng <ArrowRight className="w-4 h-4" />
                                    </Link>
                                )}
                                <Link to="/settings" className="text-sm font-bold text-indigo-700 hover:underline flex items-center gap-1">
                                    Kiểm tra kết nối Amazon <ArrowRight className="w-4 h-4" />
                                </Link>
                            </div>
                        </div>
                    </div>
                )}


                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-xs text-gray-500 uppercase font-bold border-y border-gray-200">
                            <tr>
                                <th className="p-4">Sản Phẩm</th>
                                <th className="p-4 text-center">Tốc Độ Bán</th>
                                <th className="p-4 text-center">Tồn FBA</th>
                                <th className="p-4 text-center">Sức Khỏe FBA</th>
                                <th className="p-4 text-center">Kho Local</th>
                                <th className="p-4 text-center">Gợi Ý Gửi</th>
                                <th className="p-4 text-right">Thao Tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {sortedSuggestions.map(p => {
                                const isDrafted = draftItems.some(i => i.sku === p.sku);
                                const outOfLocal = p.localStock === 0;

                                return (
                                <tr key={p.sku} className={cn(
                                    "hover:bg-gray-50 transition-colors",
                                    p.shipInfo.actionable ? "bg-white border-l-4 border-l-green-500" :
                                    (p.fbaStock === 0 && outOfLocal) ? "bg-gray-50/50 border-l-4 border-l-red-500 opacity-90" :
                                    "bg-white border-l-4 border-l-transparent"
                                )}>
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
                                    
                                    <td className="p-4 text-center">
                                        {p.dailySales7d > 0 ? (
                                            <span className="font-bold text-gray-700">{p.dailySales7d} / ngày</span>
                                        ) : (
                                            <span className="text-gray-400">— <span className="text-[10px]">(chờ data)</span></span>
                                        )}
                                    </td>
                                    
                                    <td className="p-4 text-center">
                                        <span className="font-bold text-gray-900 tabular-nums text-lg">{p.fbaStock}</span>
                                    </td>

                                    <td className="p-4 text-center">
                                        <div className="flex flex-col items-center">
                                            <span className={cn(
                                                "px-2 py-1 rounded font-bold text-[10px] uppercase",
                                                p.fbaBadge.color === 'red' ? "bg-red-100 text-red-700" :
                                                p.fbaBadge.color === 'amber' ? "bg-amber-100 text-amber-700" :
                                                p.fbaBadge.color === 'green' ? "bg-green-100 text-green-700" :
                                                "bg-blue-100 text-blue-700"
                                            )}>
                                                {p.fbaBadge.display}
                                            </span>
                                            {p.fbaBadge.sublabel && <span className="text-[10px] text-gray-500 mt-1 font-bold">{p.fbaBadge.sublabel}</span>}
                                        </div>
                                    </td>

                                    <td className="p-4 text-center">
                                        <span className={cn("font-bold text-lg tabular-nums", outOfLocal ? "text-gray-400" : "text-gray-800")}>
                                            {p.localStock}
                                        </span>
                                    </td>

                                    <td className="p-4 text-center">
                                        {p.shipInfo.qty > 0 ? (
                                            <div className="tooltip cursor-help inline-block" title={p.shipInfo.reason}>
                                                <span className={cn("font-black text-xl tabular-nums", p.shipInfo.isEstimate ? "text-amber-500" : "text-green-600")}>
                                                    {p.shipInfo.isEstimate && "~"}{p.shipInfo.qty}
                                                </span>
                                            </div>
                                        ) : (
                                            <div className="tooltip cursor-help inline-block" title={p.shipInfo.reason}>
                                                <span className="font-bold text-gray-300 text-xl">—</span>
                                            </div>
                                        )}
                                    </td>

                                    <td className="p-4 text-right">
                                        {p.shipInfo.qty > 0 ? (
                                            <button
                                                onClick={() => addToPlan(p, p.shipInfo.qty)}
                                                disabled={isDrafted}
                                                className="text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
                                            >
                                                {isDrafted ? "Đã Chọn" : "Thêm vào lô gửi"}
                                            </button>
                                        ) : (
                                            outOfLocal ? (
                                                <div className="tooltip" title="Cần sản xuất trước">
                                                    <button disabled className="text-xs font-bold bg-gray-100 text-gray-400 px-4 py-2 rounded-lg cursor-not-allowed">
                                                        Thêm vào lô gửi
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => addToPlan(p, 0)}
                                                    disabled={isDrafted}
                                                    className="text-xs font-bold bg-white border border-gray-300 text-gray-600 hover:bg-gray-50 px-4 py-2 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                                                >
                                                    {isDrafted ? "Đã Chọn" : "Gửi thủ công"}
                                                </button>
                                            )
                                        )}
                                    </td>
                                </tr>
                            )})}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ZONE 2: CURRENT WORKING PLAN (When drafting) */}
            {draftItems.length > 0 && (
                <div id="draft-planner" className="bg-white border border-gray-200 rounded-xl shadow-xl animate-in slide-in-from-bottom-4 relative">
                    {/* Header line */}
                    <div className="h-1 w-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-t-xl absolute top-0 left-0"></div>
                    
                    <div className="p-5 border-b border-gray-100 flex justify-between items-start mt-1">
                        <div>
                            <h2 className="font-bold text-xl text-gray-900 flex items-center gap-2"><Package className="w-5 h-5 text-indigo-600"/> Đang Soạn Lô Hàng FBA Mới</h2>
                            <p className="text-sm text-gray-500">Bổ sung ngay thông tin đóng gói cho các sản phẩm đã chọn bên trên.</p>
                        </div>
                        <div className="flex gap-4 items-center bg-gray-50 p-3 rounded-xl border border-gray-100">
                            <div className="text-right">
                                <label className="block text-[10px] font-bold text-gray-500 uppercase">Kho Đích</label>
                                <select
                                    className="border border-gray-300 rounded-lg py-1.5 px-3 text-sm font-bold bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                                    value={destination}
                                    onChange={e => setDestination(e.target.value)}
                                >
                                    {FBA_LOCATIONS.map(l => <option key={l} value={l}>{l}</option>)}
                                </select>
                            </div>
                            <div className="h-8 w-px bg-gray-300"></div>
                            <div className="text-left">
                                <label className="block text-[10px] font-bold text-gray-500 uppercase">Tên Lô Hàng</label>
                                <input
                                    className="border border-gray-300 rounded-lg py-1.5 px-3 text-sm font-bold w-56 bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                                    value={planName}
                                    onChange={e => setPlanName(e.target.value)}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="p-0 overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-white text-xs text-gray-500 uppercase font-bold border-b border-gray-200">
                                <tr>
                                    <th className="p-4">SKU</th>
                                    <th className="p-4">Quy Cách</th>
                                    <th className="p-4 w-32">Cấu Hình</th>
                                    <th className="p-4 w-28 text-center">Tổng SP</th>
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
                                        <tr key={item.sku} className="group hover:bg-gray-50/50">
                                            <td className="p-4">
                                                <span className="font-bold text-gray-800 block truncate max-w-[200px]">{prod.name}</span>
                                                <span className="text-xs text-gray-400 font-mono font-normal block">{item.sku}</span>
                                            </td>
                                            <td className="p-4">
                                                <select
                                                    className="border border-gray-300 rounded-lg p-1.5 text-xs bg-white outline-none focus:ring-2 focus:ring-indigo-300"
                                                    value={item.mode}
                                                    onChange={e => updateDraftItem(item.sku, { mode: e.target.value })}
                                                >
                                                    <option value="CASE">Nguyên Thùng</option>
                                                    <option value="INDIVIDUAL">Hàng Lẻ</option>
                                                </select>
                                            </td>
                                            <td className="p-4">
                                                {item.mode === 'CASE' ? (
                                                    <div className="flex gap-2 items-center">
                                                        <div className="space-y-0.5">
                                                            <span className="text-[10px] text-gray-400 block whitespace-nowrap">SL/Thùng</span>
                                                            <input
                                                                type="number"
                                                                className="w-14 border border-gray-300 rounded p-1 text-center font-bold outline-none focus:border-indigo-400"
                                                                value={item.unitsPerBox}
                                                                onChange={e => updateDraftItem(item.sku, { unitsPerBox: Number(e.target.value) })}
                                                            />
                                                        </div>
                                                        <span className="text-gray-400 font-bold mt-4">×</span>
                                                        <div className="space-y-0.5">
                                                            <span className="text-[10px] text-gray-400 block whitespace-nowrap">Số Thùng</span>
                                                            <input
                                                                type="number"
                                                                className="w-14 border border-indigo-200 rounded p-1 text-center font-bold text-indigo-700 bg-indigo-50 outline-none focus:ring-2 focus:ring-indigo-300"
                                                                value={item.numBoxes}
                                                                onChange={e => updateDraftItem(item.sku, { numBoxes: Number(e.target.value) })}
                                                            />
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="text-xs text-gray-400 italic py-3 text-center bg-gray-50 rounded border border-gray-200 border-dashed">Nhập tay số lượng</div>
                                                )}
                                            </td>
                                            <td className="p-4">
                                                <input
                                                    type="number"
                                                    className={cn(
                                                        "w-full border rounded-lg p-2 text-center font-bold text-xl outline-none focus:ring-2",
                                                        item.qty > stock ? "border-red-400 text-red-600 focus:ring-red-200 bg-red-50" : "border-gray-300 text-gray-900 focus:ring-indigo-200",
                                                        item.mode === 'CASE' && "bg-gray-100 text-gray-600 border-transparent shadow-inner opacity-80"
                                                    )}
                                                    value={item.qty}
                                                    readOnly={item.mode === 'CASE'}
                                                    onChange={e => updateDraftItem(item.sku, { qty: Number(e.target.value) })}
                                                />
                                                {item.qty > stock && (
                                                    <div className="text-[10px] text-red-500 font-bold mt-1 text-center">
                                                        Vượt quá số dư ({stock})
                                                    </div>
                                                )}
                                            </td>
                                            <td className="p-4 space-y-1.5 w-32">
                                                <div className="relative">
                                                     <input placeholder="kg/box" className="w-full text-xs border border-gray-300 rounded-md p-1.5 outline-none focus:border-indigo-400 pr-5" value={item.boxWeight || ''} onChange={e => updateDraftItem(item.sku, { boxWeight: Number(e.target.value) })}/>
                                                     <span className="absolute right-2 top-1.5 text-[10px] text-gray-400 font-bold">kg</span>
                                                </div>
                                                <input placeholder="Ex: 50x40x30" className="w-full text-xs border border-gray-300 rounded-md p-1.5 outline-none focus:border-indigo-400 font-mono tracking-tighter" value={item.boxDim} onChange={e => updateDraftItem(item.sku, { boxDim: e.target.value })}/>
                                            </td>
                                            <td className="p-4 text-right font-mono text-gray-600 font-medium">
                                                {item.mode === 'CASE' ? <span className="text-gray-900 font-bold">{totalWeight} <span className="text-xs text-gray-500">kg</span></span> : '-'}
                                                <div className="text-[10px] text-gray-400 mt-1">{item.mode === 'CASE' ? `${(item.numBoxes * 0.05).toFixed(2)} cbm` : ''}</div>
                                            </td>
                                            <td className="p-4 text-right">
                                                <button onClick={() => removeFromPlan(item.sku)} className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                                    <X className="w-5 h-5" />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                            <tfoot className="bg-gray-50 border-t border-gray-200">
                                <tr>
                                    <td colSpan={3} className="p-4 text-right font-bold text-gray-600 uppercase text-xs">Tổng số lượng gửi dự kiến</td>
                                    <td className="p-4 font-black text-2xl text-indigo-700 text-center bg-indigo-50/50 tabular-nums">
                                        {draftItems.reduce((a, b) => a + b.qty, 0)} <span className="text-sm font-bold text-indigo-400">cái</span>
                                    </td>
                                    <td colSpan={3} className="p-4 text-right">
                                        <button
                                            onClick={handleCreateShipment}
                                            disabled={draftItems.some(i => {
                                                const prod = products.find(p => p.sku === i.sku);
                                                return i.qty > (prod?.localStock || 0);
                                            })}
                                            className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-indigo-200 flex items-center gap-2 ml-auto disabled:opacity-50 disabled:cursor-not-allowed text-sm transition-all"
                                        >
                                            <Truck className="w-5 h-5" /> Lưu Thành Lô Hàng
                                        </button>
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>
            )}

            {/* ZONE 3: SHIPMENT MANAGEMENT */}
            <div id="shipment-management" className="pt-4 border-t-2 border-dashed border-gray-200 mt-8 scroll-m-8">
                <div className="flex justify-between items-end mb-6">
                    <div>
                        <h3 className="font-bold text-2xl text-gray-900 flex items-center gap-3">
                            <Box className="w-6 h-6 text-gray-800" /> Danh sách lô gửi FBA
                        </h3>
                        <p className="text-sm text-gray-500 mt-1">Quản lý vòng đời tiến độ của các lô hàng gửi sang Amazon.</p>
                    </div>
                    
                    {/* Fake filters matching the spec logic conceptually */}
                    <div className="flex gap-2">
                        {['all', 'draft', 'shipped', 'closed'].map(f => (
                            <button
                                key={f}
                                onClick={() => setActiveFilter(f)}
                                className={cn(
                                    "px-4 py-2 font-bold text-sm rounded-xl border transition-all",
                                    activeFilter === f ? "bg-gray-900 text-white border-transparent shadow" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50 hover:border-gray-300"
                                )}
                            >
                                {f === 'all' ? "Tất cả" : f === 'draft' ? "Nháp / Đang CBP" : f === 'shipped' ? "Đã gửi" : "Đã nhận"}
                                <span className={cn("ml-2 text-xs py-0.5 px-2 rounded-full", activeFilter === f ? "bg-white/20 text-white" : "bg-gray-100 text-gray-500")}>{filterCounts[f]}</span>
                            </button>
                        ))}
                    </div>
                </div>

                {fbaShipments.length === 0 ? (
                    <div className="bg-gray-50 rounded-2xl p-12 text-center text-gray-500 border-2 border-gray-200 border-dashed flex flex-col items-center">
                        <Package className="w-12 h-12 text-gray-300 mb-4" />
                        <p className="font-bold text-lg text-gray-700">Chưa có lô hàng FBA nào</p>
                        <p className="text-sm">Bắt đầu bằng cách bấm "Thêm vào lô gửi" từ danh sách gợi ý phía trên.</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {fbaShipments
                            .filter(s => {
                                if (activeFilter === 'all') return true;
                                if (activeFilter === 'draft') return s.status === 'draft' || s.status === 'WORKING';
                                if (activeFilter === 'shipped') return s.status === 'shipped' || s.status === 'SHIPPED';
                                if (activeFilter === 'closed') return s.status === 'closed' || s.status === 'CLOSED';
                                return true;
                            })
                            .map(s => {
                            const isDraft = s.status === 'draft' || s.status === 'WORKING';
                            const isShipped = s.status === 'shipped' || s.status === 'SHIPPED';
                            return (
                            <div key={s.id} className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                                <div className="p-5 flex justify-between items-start bg-gray-50/50 border-b border-gray-100">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-3">
                                            <h4 className="font-black text-lg text-gray-900">{s.name}</h4>
                                            <span className="font-mono text-xs font-bold text-gray-400 bg-white border border-gray-200 px-2 py-0.5 rounded">{s.id}</span>
                                            <span className={cn(
                                                "px-2.5 py-1 rounded-md text-[10px] uppercase font-black tracking-wider shadow-sm",
                                                isDraft ? "bg-gray-200 text-gray-700" :
                                                isShipped ? "bg-blue-100 text-blue-700" : "bg-green-100 text-green-700"
                                            )}>
                                                {isDraft ? "Tạo nháp" : isShipped ? "Đã gửi" : "Đã nhận"}
                                            </span>
                                        </div>
                                        <p className="text-xs text-gray-500 font-medium">Kho đích: <span className="text-gray-800 font-bold">{s.destination}</span> • Ngày tạo: {new Date(s.createdDate).toLocaleDateString()}</p>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Tổng Số Lượng</span>
                                        <span className="font-black text-2xl text-gray-800">{s.totalUnits} <span className="text-sm text-gray-400 font-bold">sp</span></span>
                                    </div>
                                </div>
                                
                                <div className="p-5">
                                    <table className="w-full text-left text-xs mb-4">
                                        <thead>
                                            <tr className="text-gray-400 font-bold uppercase tracking-wider border-b border-gray-100">
                                                <th className="pb-2">Sản Phẩm</th>
                                                <th className="pb-2 text-center w-24">SL Gửi</th>
                                                <th className="pb-2 text-center w-24">FBA Tạm</th>
                                                <th className="pb-2 text-center w-24">Sau Gửi</th>
                                                <th className="pb-2 text-center w-24"></th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-50">
                                            {s.items.map((item, idx) => {
                                                const product = products.find(p => p.sku === item.sku || p.id === item.productId) || {};
                                                return (
                                                <tr key={idx}>
                                                    <td className="py-3">
                                                        <span className="font-bold text-gray-700 block">{product.name || item.sku}</span>
                                                    </td>
                                                    <td className="py-3 text-center font-bold text-gray-900">{item.qty}</td>
                                                    <td className="py-3 text-center text-gray-500">{product.fbaStock || 0}</td>
                                                    <td className="py-3 text-center font-bold text-indigo-600 bg-indigo-50/30 rounded">{(product.fbaStock || 0) + item.qty}</td>
                                                    <td className="py-3"></td>
                                                </tr>
                                                )
                                            })}
                                        </tbody>
                                    </table>

                                    <div className="flex items-center gap-3 pt-4 border-t border-gray-100">
                                         {isDraft && (
                                            <>
                                                <button className="text-sm font-bold bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 px-5 py-2.5 rounded-xl transition-all shadow-sm">
                                                    Chỉnh sửa
                                                </button>
                                                <button 
                                                    onClick={() => {
                                                        if(confirm("Xác nhận đã gửi lô hàng này đi? Số lượng sẽ bị trừ khỏi Kho Local và chuyển sang Inbound.")) {
                                                            shipFBAShipment(s.id);
                                                        }
                                                    }}
                                                    className="text-sm font-bold bg-gray-900 hover:bg-black text-white px-6 py-2.5 rounded-xl transition-all shadow-lg flex items-center gap-2"
                                                >
                                                    <CheckCircle className="w-4 h-4" /> Xác Nhận & Gửi Đi
                                                </button>
                                                <button className="text-sm font-bold text-red-500 hover:text-white hover:bg-red-500 border border-red-200 px-4 py-2.5 rounded-xl transition-all ml-auto focus:outline-none">
                                                    Huỷ bỏ
                                                </button>
                                            </>
                                        )}
                                        {isShipped && (
                                            <>
                                                 <button 
                                                    onClick={() => { setSelectedShipment(s); setView("DETAIL"); }}
                                                    className="text-sm font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 px-5 py-2.5 rounded-xl transition-all flex items-center gap-2"
                                                >
                                                    <Search className="w-4 h-4" /> Xem Chi Tiết Đối Chiếu
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )})}
                    </div>
                )}
            </div>

            {/* Persistent Cart Indicator */}
            {draftItems.length > 0 && (
                <div className="fixed bottom-6 inset-x-0 mx-auto w-fit z-50 animate-in slide-in-from-bottom-10 fade-in duration-300">
                    <div className="bg-indigo-900/90 backdrop-blur-md text-white px-6 py-3 rounded-full shadow-2xl border border-indigo-700/50 flex items-center gap-6">
                        <div className="flex items-center gap-3">
                            <div className="relative">
                                <Package className="w-6 h-6 text-indigo-300" />
                                <span className="absolute -top-1 -right-2 bg-red-500 text-white text-[10px] font-black w-4 h-4 flex justify-center items-center rounded-full leading-none shadow-sm shadow-red-500/50">
                                    {draftItems.length}
                                </span>
                            </div>
                            <div className="flex flex-col">
                                <span className="text-[10px] font-bold text-indigo-300 uppercase tracking-widest leading-tight">Đang soạn</span>
                                <span className="text-sm font-black whitespace-nowrap">{draftItems.reduce((a,b)=>a+b.qty,0)} đơn vị</span>
                            </div>
                        </div>
                        <div className="w-px h-8 bg-indigo-700/50"></div>
                        <button 
                            onClick={scrollToDraft}
                            className="bg-white text-indigo-900 font-bold px-4 py-1.5 rounded-full text-xs hover:bg-indigo-50 transition-colors shadow-sm flex items-center gap-1"
                        >
                            Xem & Lưu Lô <ArrowRight className="w-3 h-3" />
                        </button>
                    </div>
                </div>
            )}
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

