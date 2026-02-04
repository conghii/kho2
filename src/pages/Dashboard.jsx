import { useStore } from "../lib/store";
import { ArrowRight, AlertTriangle, Package, Truck, ShoppingCart, TrendingUp, Factory, ArrowUpRight, Plus, Box, Zap } from "lucide-react";
import { cn } from "../lib/utils";
import { Link } from "react-router-dom";

export default function Dashboard() {
    const { inventory, products } = useStore();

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
    const productionRisks = [];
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
    const prodBlockers = [];
    inventory.forEach(mat => {
        // Find products using this material
        const usedIn = products.filter(p => p.recipe?.some(r => r.materialId === mat.id));
        usedIn.forEach(p => {
            const recipe = p.recipe?.find(r => r.materialId === mat.id);
            if (!recipe) return;
            const canBuild = Math.floor(mat.stock / recipe.quantity);
            // Threshold for concern: < 50 units potential?
            if (canBuild < 50) {
                if (!prodBlockers.find(x => x.id === mat.id && x.limitingProduct === p.name)) {
                    prodBlockers.push({
                        id: mat.id,
                        name: mat.name,
                        stock: mat.stock,
                        limitingProduct: p.name,
                        canBuild: canBuild
                    });
                }
            }
        });
    });


    return (
        <div className="space-y-6 animate-in fade-in pb-10">

            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">Chuỗi Cung Ứng (Supply Chain Tower)</h1>
                    <p className="text-gray-500">Theo dõi toàn diện từ Nguyên Liệu đến Amazon FBA</p>
                </div>
                <button
                    onClick={() => window.location.reload()}
                    className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-bold text-gray-700 hover:bg-gray-50 hover:text-blue-600 transition-colors shadow-sm"
                >
                    <ArrowUpRight className="w-4 h-4" /> Đồng Bộ
                </button>
            </div>

            {/* ZONE 1: THE PIPELINE */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. Raw Materials */}
                <div className="bg-white p-4 lg:p-5 rounded-xl border border-gray-200 shadow-sm relative group">
                    <div className="flex justify-between items-start mb-2">
                        <div className="p-2 bg-gray-100 rounded-lg group-hover:bg-blue-50 transition-colors">
                            <Factory className="w-5 h-5 text-gray-600 group-hover:text-blue-600" />
                        </div>
                        <span className="text-[10px] lg:text-xs font-bold text-gray-400 uppercase tracking-wider">Bước 1</span>
                    </div>
                    <p className="text-gray-500 text-xs lg:text-sm font-medium">Nguyên Liệu (Giá Trị)</p>
                    <p className="text-xl lg:text-2xl font-bold text-gray-900">{rawMaterialValue.toLocaleString()} ₫</p>

                    {/* Arrow Connector (Desktop) */}
                    <div className="hidden lg:block absolute top-1/2 -right-3 z-10 bg-white rounded-full p-1 border border-gray-200 text-gray-400">
                        <ArrowRight className="w-4 h-4" />
                    </div>
                </div>

                {/* 2. WIP & Local */}
                <div className="bg-white p-4 lg:p-5 rounded-xl border border-gray-200 shadow-sm relative group">
                    <div className="flex justify-between items-start mb-2">
                        <div className="p-2 bg-purple-50 rounded-lg">
                            <Package className="w-5 h-5 text-purple-600" />
                        </div>
                        <span className="text-[10px] lg:text-xs font-bold text-purple-200 uppercase tracking-wider">Bước 2</span>
                    </div>
                    <p className="text-gray-500 text-xs lg:text-sm font-medium">Thành Phẩm (Kho Local)</p>
                    <p className="text-xl lg:text-2xl font-bold text-gray-900">{localWipValue.toLocaleString()} ₫</p>

                    <div className="hidden lg:block absolute top-1/2 -right-3 z-10 bg-white rounded-full p-1 border border-gray-200 text-gray-400">
                        <ArrowRight className="w-4 h-4" />
                    </div>
                </div>

                {/* 3. Inbound FBA */}
                <div className="bg-white p-4 lg:p-5 rounded-xl border border-gray-200 shadow-sm relative group">
                    <div className="flex justify-between items-start mb-2">
                        <div className="p-2 bg-blue-50 rounded-lg">
                            <Truck className="w-5 h-5 text-blue-600" />
                        </div>
                        <span className="text-[10px] lg:text-xs font-bold text-blue-200 uppercase tracking-wider">Bước 3</span>
                    </div>
                    <p className="text-gray-500 text-xs lg:text-sm font-medium">Đang Gửi FBA (Inbound)</p>
                    <div>
                        <p className="text-xl lg:text-2xl font-bold text-gray-900">{inboundValue.toLocaleString()} ₫</p>
                        <p className="text-[10px] lg:text-xs text-blue-600 font-bold flex items-center gap-1">
                            <Box className="w-3 h-3" /> {inboundUnits.toLocaleString()} units
                        </p>
                    </div>

                    <div className="hidden lg:block absolute top-1/2 -right-3 z-10 bg-white rounded-full p-1 border border-gray-200 text-gray-400">
                        <ArrowRight className="w-4 h-4" />
                    </div>
                </div>

                {/* 4. Live @ Amazon */}
                <div className="bg-black text-white p-4 lg:p-5 rounded-xl border border-gray-800 shadow-lg relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-orange-500/20 rounded-full blur-2xl -mr-10 -mt-10"></div>
                    <div className="flex justify-between items-start mb-2 relative z-10">
                        <div className="p-2 bg-gray-800 rounded-lg border border-gray-700">
                            <ShoppingCart className="w-5 h-5 text-orange-500" />
                        </div>
                        <span className="text-[10px] lg:text-xs font-bold text-gray-500 uppercase tracking-wider">Mục Tiêu</span>
                    </div>
                    <p className="text-gray-400 text-xs lg:text-sm font-medium relative z-10">Đang Bán Tại FBA</p>
                    <p className="text-xl lg:text-2xl font-bold text-white relative z-10">{fbaValue.toLocaleString()} ₫</p>
                </div>
            </div>

            {/* ZONE 2: CRITICAL ALERTS */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                {/* Column A: FBA Risks */}
                <div className="bg-white border border-red-100 rounded-xl shadow-sm overflow-hidden flex flex-col h-full">
                    <div className="p-4 bg-red-50 border-b border-red-100 flex items-center justify-between">
                        <h3 className="font-bold text-red-800 flex items-center gap-2 text-sm lg:text-base">
                            <AlertTriangle className="w-5 h-5" /> 🔥 Cháy Hàng FBA (Nguy Hiểm)
                        </h3>
                        <span className="bg-red-200 text-red-800 text-xs font-bold px-2 py-0.5 rounded-full">{fbaRisks.length} Items</span>
                    </div>
                    <div className="flex-1 p-0 overflow-y-auto max-h-[300px] overflow-x-auto">
                        {fbaRisks.length === 0 ? (
                            <div className="p-8 text-center text-gray-400 text-sm">Không có rủi ro FBA. Tuyệt vời!</div>
                        ) : (
                            <table className="w-full text-left text-sm table-dense min-w-[500px]">
                                <thead className="bg-gray-50 text-[10px] text-gray-500 uppercase font-bold">
                                    <tr>
                                        <th className="px-4 py-2">Sản Phẩm</th>
                                        <th className="px-4 py-2 text-center">Tồn FBA</th>
                                        <th className="px-4 py-2 text-center">Tốc Độ Bán</th>
                                        <th className="px-4 py-2 text-center">Ngày Tồn</th>
                                        <th className="px-4 py-2"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {fbaRisks.map(p => (
                                        <tr key={p.sku} className="hover:bg-red-50/10">
                                            <td className="px-4 py-2 font-bold text-gray-800 flex items-center gap-2">
                                                <img src={p.imageUrl} className="w-8 h-8 rounded border border-gray-200" />
                                                <div className="truncate max-w-[120px]">
                                                    <div className="text-[10px] font-mono text-gray-400">{p.sku}</div>
                                                    <div className="truncate text-xs">{p.name}</div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-2 text-center text-red-600 font-bold text-xs">{p.fbaStock}</td>
                                            <td className="px-4 py-2 text-center text-gray-500 text-xs">{p.velocity}/ngày</td>
                                            <td className="px-4 py-2 text-center">
                                                <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded text-[10px] font-bold">{p.daysOfSupply} Ngày</span>
                                            </td>
                                            <td className="px-4 py-2 text-right">
                                                <Link to="/finished-goods" className="text-[10px] bg-black text-white px-3 py-1.5 rounded font-bold hover:bg-gray-800 shadow-sm whitespace-nowrap">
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

                {/* Column B: Production Blockers */}
                <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden flex flex-col h-full">
                    <div className="p-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                        <h3 className="font-bold text-gray-800 flex items-center gap-2 text-sm lg:text-base">
                            <Factory className="w-5 h-5 text-gray-500" /> 🏭 Thiếu Hụt Sản Xuất
                        </h3>
                        <span className="bg-gray-200 text-gray-700 text-xs font-bold px-2 py-0.5 rounded-full">{prodBlockers.length} Alerts</span>
                    </div>
                    <div className="flex-1 p-0 overflow-y-auto max-h-[300px] overflow-x-auto">
                        {prodBlockers.length === 0 ? (
                            <div className="p-8 text-center text-gray-400 text-sm">Đủ nguyên liệu. Sản xuất bình thường!</div>
                        ) : (
                            <table className="w-full text-left text-sm table-dense min-w-[500px]">
                                <thead className="bg-gray-50 text-[10px] text-gray-500 uppercase font-bold">
                                    <tr>
                                        <th className="px-4 py-2">Nguyên Liệu</th>
                                        <th className="px-4 py-2 text-center">Tồn Kho</th>
                                        <th className="px-4 py-2">Ảnh Hưởng</th>
                                        <th className="px-4 py-2"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {prodBlockers.map((mat, idx) => (
                                        <tr key={`${mat.id}-${idx}`} className="hover:bg-gray-50">
                                            <td className="px-4 py-2 font-semibold text-gray-800 text-xs">{mat.name}</td>
                                            <td className="px-4 py-2 text-center font-mono text-red-600 text-xs">{mat.stock}</td>
                                            <td className="px-4 py-2 text-gray-500 text-[10px]">
                                                Chặn <span className="font-bold text-gray-900">{mat.limitingProduct}</span> (Max <span className="font-bold text-red-600">{mat.canBuild}</span>)
                                            </td>
                                            <td className="px-4 py-2 text-right">
                                                <Link to="/inventory" className="text-[10px] px-3 py-1.5 border border-gray-300 rounded font-bold hover:bg-gray-100 text-gray-700 whitespace-nowrap">
                                                    Mua Hàng
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            </div>

            {/* ZONE 3: PRODUCTION PLANNER */}
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                <div className="p-4 border-b border-gray-200 flex justify-between items-center">
                    <h3 className="font-bold text-gray-900 flex items-center gap-2 text-sm lg:text-base">
                        <Zap className="w-5 h-5 text-blue-500" /> Năng Lực Sản Xuất (Có thể làm gì?)
                    </h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm table-dense min-w-[700px]">
                        <thead className="bg-gray-50 text-[10px] text-gray-500 uppercase font-bold">
                            <tr>
                                <th className="px-4 py-2">Sản Phẩm</th>
                                <th className="px-4 py-2 text-right">Tồn Kho Local</th>
                                <th className="px-4 py-2 text-right">Chỉ Có Thể Làm</th>
                                <th className="px-4 py-2">Bị Hạn Chế Bởi (Bottleneck)</th>
                                <th className="px-4 py-2"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {productionPlanner.map(p => (
                                <tr key={p.sku} className="hover:bg-blue-50/10">
                                    <td className="px-4 py-2 flex items-center gap-2">
                                        <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center border border-gray-200">
                                            <img src={p.imageUrl} className="w-full h-full object-cover rounded-lg" />
                                        </div>
                                        <div className="truncate max-w-[150px]">
                                            <p className="font-bold text-gray-900 text-xs truncate">{p.name}</p>
                                            <p className="text-[10px] text-gray-500 font-mono">{p.sku}</p>
                                        </div>
                                    </td>
                                    <td className="px-4 py-2 text-right font-medium text-gray-600 text-xs">
                                        {p.localStock.toLocaleString()}
                                    </td>
                                    <td className="px-4 py-2 text-right">
                                        <span className="font-bold text-blue-600 text-sm">{p.canBuild.toLocaleString()}</span>
                                    </td>
                                    <td className="px-4 py-2">
                                        {p.bottleneck ? (
                                            <span className="text-[10px] bg-orange-100 text-orange-800 px-2 py-1 rounded font-medium border border-orange-200">
                                                {p.bottleneck}
                                            </span>
                                        ) : (
                                            <span className="text-gray-400 text-[10px] italic">Không giới hạn</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-2 text-right">
                                        <button className="px-3 py-1.5 bg-blue-600 text-white rounded-lg font-bold text-[10px] hover:bg-blue-700 shadow-sm shadow-blue-200">
                                            Lên Lịch SX
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ZONE 4: QUICK ACTIONS */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <button className="p-4 bg-white border border-gray-200 rounded-xl hover:border-blue-400 hover:shadow-md transition-all flex flex-col items-center gap-2 group cursor-pointer">
                    <div className="p-3 bg-blue-50 text-blue-600 rounded-full group-hover:bg-blue-600 group-hover:text-white transition-colors">
                        <ArrowUpRight className="w-6 h-6" />
                    </div>
                    <span className="font-bold text-gray-700 text-xs text-center">Tạo Đơn Nhập (PO)</span>
                </button>
                <button className="p-4 bg-white border border-gray-200 rounded-xl hover:border-purple-400 hover:shadow-md transition-all flex flex-col items-center gap-2 group cursor-pointer">
                    <div className="p-3 bg-purple-50 text-purple-600 rounded-full group-hover:bg-purple-600 group-hover:text-white transition-colors">
                        <Factory className="w-6 h-6" />
                    </div>
                    <span className="font-bold text-gray-700 text-xs text-center">Báo Cáo Sản Xuất</span>
                </button>
                <button className="p-4 bg-white border border-gray-200 rounded-xl hover:border-orange-400 hover:shadow-md transition-all flex flex-col items-center gap-2 group cursor-pointer">
                    <div className="p-3 bg-orange-50 text-orange-600 rounded-full group-hover:bg-orange-600 group-hover:text-white transition-colors">
                        <Truck className="w-6 h-6" />
                    </div>
                    <span className="font-bold text-gray-700 text-xs text-center">Tạo FBA Shipment</span>
                </button>

                {/* Velocity Sparkline Mini */}
                <div className="p-4 bg-white border border-gray-200 rounded-xl flex flex-col justify-center">
                    <div className="flex justify-between items-center mb-1">
                        <span className="text-[10px] font-bold text-gray-400 uppercase">Tốc Độ Bán 7 Ngày</span>
                        <TrendingUp className="w-4 h-4 text-green-500" />
                    </div>
                    <div>
                        <p className="text-xl lg:text-2xl font-bold text-gray-900">125 <span className="text-xs font-normal text-gray-400">cái/ngày</span></p>
                        <p className="text-[10px] lg:text-xs text-green-600 font-bold flex items-center gap-1 mt-1">
                            <TrendingUp className="w-3 h-3" /> +15% vs Last Week
                        </p>
                    </div>
                    <div className="h-1 w-full bg-gray-100 rounded-full mt-2 overflow-hidden">
                        <div className="h-full bg-green-500 w-3/4 rounded-full"></div>
                    </div>
                </div>
            </div>

        </div>
    );
}
