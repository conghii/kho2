import { useStore } from "../lib/store";
import { ArrowRight, AlertTriangle, Package, Truck, ShoppingCart, TrendingUp, Factory, ArrowUpRight, Plus, Box, Zap, CheckCircle } from "lucide-react";
import { cn } from "../lib/utils";
import { Link } from "react-router-dom";
import { useState } from "react";

export default function Dashboard() {
    const { inventory, products } = useStore();
    const [sortOrder, setSortOrder] = useState('asc'); // 'asc' or 'desc' for production capacity

    // --- CALCULATIONS ---

    // 1. Pipeline Values
    const rawMaterialValue = inventory.reduce((acc, item) => acc + (item.stock * (item.cost || 0)), 0);

    // For finished goods pipeline
    let localWipValue = 0;
    let inboundValue = 0;
    let inboundUnits = 0;
    let fbaValue = 0;

    // 2. Risks & Planning
    const fbaRisks = [];
    const productionPlanner = [];

    products.forEach(p => {
        const retailPrice = p.retailPrice || 0;
        const localStock = p.localStock || 0;
        const inbound = p.inbound || 0;
        const fbaStock = p.fbaStock || 0;
        const wip = p.wip || 0;
        const velocity = p.velocity || 0;

        // Pipeline Logic
        localWipValue += (localStock + wip) * retailPrice;
        inboundValue += inbound * retailPrice;
        inboundUnits += inbound;
        fbaValue += fbaStock * retailPrice;

        // FBA Risk Logic
        const daysOfSupply = velocity > 0 ? Math.floor(fbaStock / velocity) : 999;

        // Spec: Alert if < 21 days
        if (daysOfSupply < 21) {
            fbaRisks.push({
                ...p,
                daysOfSupply
            });
        }

        // Production Capacity Logic (Bottleneck)
        let maxBuildable = 999999;
        let bottleneckMat = null;

        p.recipe?.forEach(r => {
            const mat = inventory.find(m => m.id === r.materialId);
            if (mat) {
                const canMake = Math.floor(mat.stock / r.quantity);
                if (canMake < maxBuildable) {
                    maxBuildable = canMake;
                    bottleneckMat = mat;
                }
            }
        });

        // Add to Planner
        productionPlanner.push({
            ...p,
            localStock: localStock,
            canBuild: maxBuildable,
            bottleneck: bottleneckMat?.name
        });
    });

    // Production Risks: Check Raw Materials that limit production significantly
    // Spec: "Missing 'Pickle Box' -> Stops 'Pickle Jar' production"
    const prodBlockersByMaterial = {};
    let totalProdAlerts = 0;

    inventory.forEach(mat => {
        // Find products using this material
        const usedIn = products.filter(p => p.recipe?.some(r => r.materialId === mat.id));
        const affectedProducts = [];
        usedIn.forEach(p => {
            const recipe = p.recipe?.find(r => r.materialId === mat.id);
            if (!recipe) return;
            const canBuild = Math.floor(mat.stock / recipe.quantity);
            // Threshold for concern: < 50 units potential?
            if (canBuild < 50) {
                affectedProducts.push({
                    name: p.name,
                    canBuild: canBuild
                });
                totalProdAlerts++;
            }
        });

        if (affectedProducts.length > 0) {
            prodBlockersByMaterial[mat.name] = {
                id: mat.id,
                stock: mat.stock,
                affectedProducts: affectedProducts,
                isExpanded: true // Default expanded state for the UI
            };
        }
    });

    // Sort Production Planner
    const sortedPlanner = [...productionPlanner].sort((a, b) => {
        if (sortOrder === 'asc') {
            return a.canBuild - b.canBuild;
        } else {
            return b.canBuild - a.canBuild;
        }
    });

    const toggleSort = () => {
        setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    };

    // Component State for Expanding Material Groups
    const [expandedMaterials, setExpandedMaterials] = useState(
        Object.keys(prodBlockersByMaterial).reduce((acc, key) => ({ ...acc, [key]: true }), {})
    );

    const toggleMaterialExpand = (matName) => {
        setExpandedMaterials(prev => ({
            ...prev,
            [matName]: !prev[matName]
        }));
    };


    return (
        <div className="space-y-6 animate-in fade-in pb-10 max-w-[1600px] mx-auto">

            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">Chuỗi Cung Ứng (Supply Chain Tower)</h1>
                    <p className="text-gray-500">Theo dõi toàn diện từ Nguyên Liệu đến Amazon FBA</p>
                </div>
                <div className="flex flex-col items-end">
                    <button
                        onClick={() => window.location.reload()}
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-bold text-gray-700 hover:bg-gray-50 hover:text-blue-600 transition-colors shadow-sm"
                    >
                        <ArrowUpRight className="w-4 h-4" /> Đồng Bộ
                    </button>
                    <span className="text-[10px] text-gray-400 mt-1">Lần đồng bộ cuối: {new Date().toLocaleString('vi-VN')}</span>
                </div>
            </div>

            {/* SECTION 1: THE PIPELINE OVERVIEW */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {/* 1. Raw Materials */}
                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow cursor-pointer relative group flex flex-col h-full">
                    <div className="flex justify-between items-start mb-2">
                        <div className="p-2 bg-gray-100 rounded-lg group-hover:bg-gray-200 transition-colors">
                            <Factory className="w-5 h-5 text-gray-600" />
                        </div>
                        <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">Bước 1</span>
                    </div>
                    <p className="text-gray-500 text-sm font-medium mb-1">Nguyên Liệu (Giá Trị)</p>
                    <div className="mt-auto">
                        <p className={cn("text-2xl lg:text-3xl font-semibold", rawMaterialValue === 0 ? "text-gray-300" : "text-gray-900")}>
                            {rawMaterialValue.toLocaleString()} ₫
                        </p>
                        {rawMaterialValue === 0 && <p className="text-xs text-gray-400 mt-1">Chưa có dữ liệu</p>}
                    </div>

                    {/* Arrow Connector */}
                    <div className="hidden md:flex absolute top-1/2 -right-3 z-10 w-6 h-6 bg-white rounded-full items-center justify-center border border-gray-200 text-gray-400 transform -translate-y-1/2 shadow-sm">
                        <ArrowRight className="w-3 h-3" />
                    </div>
                </div>

                {/* 2. WIP & Local */}
                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow cursor-pointer relative group flex flex-col h-full">
                    <div className="flex justify-between items-start mb-2">
                        <div className="p-2 bg-gray-100 rounded-lg group-hover:bg-gray-200 transition-colors">
                            <Package className="w-5 h-5 text-gray-600" />
                        </div>
                        <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">Bước 2</span>
                    </div>
                    <p className="text-gray-500 text-sm font-medium mb-1">Thành Phẩm (Kho Local)</p>
                    <div className="mt-auto">
                        <p className={cn("text-2xl lg:text-3xl font-semibold", localWipValue === 0 ? "text-gray-300" : "text-gray-900")}>
                            {localWipValue.toLocaleString()} ₫
                        </p>
                        {localWipValue === 0 && <p className="text-xs text-gray-400 mt-1">Chưa có dữ liệu</p>}
                    </div>

                    <div className="hidden md:flex absolute top-1/2 -right-3 z-10 w-6 h-6 bg-white rounded-full items-center justify-center border border-gray-200 text-gray-400 transform -translate-y-1/2 shadow-sm">
                        <ArrowRight className="w-3 h-3" />
                    </div>
                </div>

                {/* 3. Inbound FBA */}
                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow cursor-pointer relative group flex flex-col h-full">
                    <div className="flex justify-between items-start mb-2">
                        <div className="p-2 bg-gray-100 rounded-lg group-hover:bg-gray-200 transition-colors">
                            <Truck className="w-5 h-5 text-gray-600" />
                        </div>
                        <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">Bước 3</span>
                    </div>
                    <p className="text-gray-500 text-sm font-medium mb-1">Đang Gửi FBA (Inbound)</p>
                    <div className="mt-auto">
                        <p className={cn("text-2xl lg:text-3xl font-semibold", inboundValue === 0 ? "text-gray-300" : "text-gray-900")}>
                            {inboundValue.toLocaleString()} ₫
                        </p>
                        <p className={cn("text-xs font-semibold flex items-center gap-1 mt-1", inboundUnits === 0 ? "text-gray-400" : "text-blue-600")}>
                            <Box className="w-3 h-3" /> {inboundUnits.toLocaleString()} units
                        </p>
                    </div>

                    <div className="hidden md:flex absolute top-1/2 -right-3 z-10 w-6 h-6 bg-white rounded-full items-center justify-center border border-gray-200 text-gray-400 transform -translate-y-1/2 shadow-sm">
                        <ArrowRight className="w-3 h-3" />
                    </div>
                </div>

                {/* 4. Live @ Amazon */}
                <div className="bg-white p-6 rounded-xl border-2 border-indigo-100 shadow-sm hover:shadow-md hover:border-indigo-200 transition-shadow cursor-pointer relative flex flex-col h-full ring-1 ring-inset ring-indigo-50">
                    <div className="flex justify-between items-start mb-2 relative z-10">
                        <div className="p-2 bg-indigo-50 rounded-lg">
                            <ShoppingCart className="w-5 h-5 text-indigo-600" />
                        </div>
                        <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-md uppercase tracking-wider">Mục Tiêu</span>
                    </div>
                    <p className="text-gray-600 text-sm font-semibold mb-1 relative z-10">Đang Bán Tại FBA</p>
                    <div className="mt-auto relative z-10">
                        <p className={cn("text-2xl lg:text-3xl font-bold", fbaValue === 0 ? "text-gray-400" : "text-gray-900")}>
                            {fbaValue.toLocaleString()} ₫
                        </p>
                        {fbaValue === 0 && <p className="text-xs text-gray-400 mt-1">Chưa có dữ liệu</p>}
                    </div>
                </div>
            </div>

            {/* SECTION 2: DIVIDED LAYOUT (60/40) */}
            <div className="flex flex-col lg:flex-row gap-6">

                {/* Left (60%): FBA Risks */}
                <div className="w-full lg:w-[60%] bg-white border border-red-100 rounded-xl shadow-sm flex flex-col max-h-[500px]">
                    <div className="p-5 bg-red-50/50 border-b border-red-100 flex items-center justify-between rounded-t-xl">
                        <h3 className="font-semibold text-red-700 flex items-center gap-2">
                            <AlertTriangle className="w-5 h-5 text-red-600" /> Cháy Hàng FBA (Nguy Hiểm)
                        </h3>
                        <span className="bg-red-100 text-red-700 text-xs font-semibold px-2.5 py-1 rounded-full">{fbaRisks.length} Items</span>
                    </div>

                    <div className="flex-1 overflow-y-auto p-0">
                        {fbaRisks.length === 0 ? (
                            <div className="flex flex-col items-center justify-center p-12 text-center h-full">
                                <div className="w-12 h-12 bg-green-50 rounded-full flex items-center justify-center mb-3">
                                    <CheckCircle className="w-6 h-6 text-green-500" />
                                </div>
                                <p className="text-gray-500 font-medium">Không có rủi ro FBA. Tuyệt vời!</p>
                            </div>
                        ) : (
                            <table className="w-full text-left text-sm whitespace-nowrap">
                                <thead className="bg-gray-50/80 sticky top-0 z-10 text-xs text-gray-500 font-medium border-b border-gray-100">
                                    <tr>
                                        <th className="px-5 py-3 font-medium">Sản phẩm</th>
                                        <th className="px-5 py-3 text-center font-medium">Tồn FBA</th>
                                        <th className="px-5 py-3 text-center font-medium">Ngày dự kiến hết hàng</th>
                                        <th className="px-5 py-3 text-right font-medium">Hành động</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {fbaRisks.map(p => (
                                        <tr key={p.sku} className="hover:bg-red-50/30 transition-colors group">
                                            <td className="px-5 py-3 flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-lg bg-gray-100 border border-gray-200 overflow-hidden flex-shrink-0">
                                                    <img src={p.imageUrl} className="w-full h-full object-cover" alt="" />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="font-medium text-gray-900 truncate">{p.name}</p>
                                                    <p className="text-xs text-gray-500 font-mono">{p.sku}</p>
                                                </div>
                                            </td>
                                            <td className="px-5 py-3 text-center">
                                                <span className="font-semibold text-red-600">{p.fbaStock}</span>
                                            </td>
                                            <td className="px-5 py-3 text-center">
                                                <span className="inline-flex items-center px-2 py-1 rounded bg-red-50 text-red-700 text-xs font-medium">
                                                    {p.daysOfSupply} ngày nữa
                                                </span>
                                            </td>
                                            <td className="px-5 py-3 text-right">
                                                <Link to="/finished-goods" className="inline-flex items-center justify-center px-4 py-1.5 text-xs font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700 transition-colors shadow-sm">
                                                    Gửi Hàng
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>

                {/* Right (40%): Production Blockers */}
                <div className="w-full lg:w-[40%] bg-white border border-gray-200 rounded-xl shadow-sm flex flex-col max-h-[500px]">
                    <div className="p-5 bg-white border-b border-gray-100 flex items-center justify-between rounded-t-xl">
                        <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                            <Factory className="w-5 h-5 text-gray-500" /> Thiếu Hụt Sản Xuất
                        </h3>
                        {totalProdAlerts > 0 && (
                            <span className="bg-red-100 text-red-700 text-xs font-semibold px-2.5 py-1 rounded-full">{totalProdAlerts} Alerts</span>
                        )}
                    </div>

                    <div className="flex-1 overflow-y-auto p-0 bg-gray-50/30">
                        {Object.keys(prodBlockersByMaterial).length === 0 ? (
                            <div className="flex flex-col items-center justify-center p-12 text-center h-full">
                                <div className="w-12 h-12 bg-green-50 rounded-full flex items-center justify-center mb-3">
                                    <CheckCircle className="w-6 h-6 text-green-500" />
                                </div>
                                <p className="text-gray-500 font-medium">Đủ nguyên liệu để sản xuất!</p>
                            </div>
                        ) : (
                            <div className="divide-y divide-gray-100">
                                {Object.entries(prodBlockersByMaterial).map(([matName, group]) => (
                                    <div key={group.id} className="bg-white">
                                        {/* Group Header */}
                                        <button
                                            onClick={() => toggleMaterialExpand(matName)}
                                            className="w-full px-5 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors text-left"
                                        >
                                            <div className="flex items-center gap-2">
                                                <div className="w-4 h-4 rounded-full bg-red-100 flex items-center justify-center">
                                                    <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
                                                </div>
                                                <span className="font-semibold text-gray-800 text-sm">
                                                    {matName} <span className="text-gray-500 font-normal">({group.affectedProducts.length} sản phẩm bị ảnh hưởng)</span>
                                                </span>
                                            </div>
                                        </button>

                                        {/* Group Items */}
                                        {expandedMaterials[matName] && (
                                            <div className="px-5 pb-3 bg-gray-50/50">
                                                <div className="pl-6 space-y-2 border-l border-gray-200 ml-2 py-2">
                                                    {group.affectedProducts.map((p, idx) => (
                                                        <div key={idx} className="flex items-center justify-between py-1.5 px-3 rounded-lg hover:bg-white transition-colors border border-transparent hover:border-gray-100">
                                                            <div className="flex flex-col min-w-0 pr-4">
                                                                <span className="text-sm font-medium text-gray-700 truncate">{p.name}</span>
                                                                <span className="text-xs text-gray-500">
                                                                    Max có thể làm: <span className={cn("font-semibold", p.canBuild === 0 ? "text-red-500" : "text-amber-500")}>{p.canBuild}</span>
                                                                </span>
                                                            </div>
                                                            <Link to="/inventory" className="flex-shrink-0 text-xs font-medium text-gray-600 bg-white border border-gray-200 px-3 py-1.5 rounded-md hover:bg-gray-50 hover:text-indigo-600 transition-colors shadow-sm">
                                                                Mua Hàng
                                                            </Link>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))}
                                <div className="p-3 text-center border-t border-gray-100">
                                    <button className="text-xs font-medium text-indigo-600 hover:text-indigo-800">Xem tất cả</button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* SECTION 3: PRODUCTION PLANNER */}
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden flex flex-col">
                <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-white">
                    <h3 className="font-semibold text-gray-800 flex items-center gap-2 text-lg">
                        <Zap className="w-5 h-5 text-indigo-500" /> Năng Lực Sản Xuất (Có thể làm gì?)
                    </h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap min-w-[800px]">
                        <thead className="bg-gray-50 border-b border-gray-100 text-xs font-medium text-gray-500">
                            <tr>
                                <th className="px-6 py-4">Sản Phẩm</th>
                                <th className="px-6 py-4 text-center">Tồn Kho Local</th>
                                <th className="px-6 py-4 text-center group cursor-pointer" onClick={toggleSort}>
                                    <div className="flex items-center justify-center gap-1 hover:text-gray-800">
                                        Chỉ Có Thể Làm
                                        <div className="flex flex-col items-center">
                                            <span className={cn("text-[8px] leading-[4px]", sortOrder === 'asc' ? "text-indigo-500" : "text-gray-300")}>▲</span>
                                            <span className={cn("text-[8px] leading-[4px]", sortOrder === 'desc' ? "text-indigo-500" : "text-gray-300")}>▼</span>
                                        </div>
                                    </div>
                                </th>
                                <th className="px-6 py-4">Bị Hạn Chế Bởi (Bottleneck)</th>
                                <th className="px-6 py-4 text-right">Hành động</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {sortedPlanner.map(p => {
                                const isZero = p.canBuild === 0;
                                const hasBottleneck = p.bottleneck;
                                return (
                                    <tr key={p.sku} className={cn(
                                        "hover:bg-gray-50 transition-colors group relative",
                                        // Subtle yellow/amber left-border accent for bottleneck rows
                                        hasBottleneck && "border-l-4 border-l-amber-200"
                                    )}>
                                        <td className="px-6 py-4 flex items-center gap-3">
                                            <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center border border-gray-200 overflow-hidden flex-shrink-0">
                                                <img src={p.imageUrl} className="w-full h-full object-cover" alt="" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-medium text-gray-900 truncate">{p.name}</p>
                                                <p className="text-xs text-gray-500 font-mono">{p.sku}</p>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <span className="font-medium text-gray-600">{p.localStock.toLocaleString()}</span>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            {isZero ? (
                                                <div className="group/tooltip relative inline-flex justify-center">
                                                    <span className="inline-flex items-center justify-center min-w-[24px] px-2 py-1 rounded bg-red-100 text-red-700 font-semibold text-xs border border-red-200">
                                                        0
                                                    </span>
                                                    <div className="absolute bottom-full mb-2 hidden group-hover/tooltip:block w-max bg-gray-900 text-white text-xs px-2 py-1 rounded shadow-lg z-20">
                                                        Thiếu nguyên liệu để sản xuất
                                                    </div>
                                                </div>
                                            ) : (
                                                <span className="font-semibold text-gray-900 text-base">{p.canBuild.toLocaleString()}</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            {p.bottleneck ? (
                                                <Link to="/inventory" className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20 hover:bg-amber-100 transition-colors">
                                                    {p.bottleneck}
                                                </Link>
                                            ) : (
                                                <span className="text-gray-400 text-xs italic flex items-center gap-1">
                                                    <CheckCircle className="w-3 h-3" /> Không giới hạn
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <button className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium text-xs hover:bg-indigo-700 shadow-sm transition-colors ring-1 ring-indigo-700/50">
                                                Lên Lịch SX
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

        </div>
    );
}
