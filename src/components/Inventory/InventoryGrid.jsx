import { useState, useMemo, useRef } from "react";
import { useStore } from "../../lib/store";
import { Search, Filter, ArrowUpDown, ExternalLink, Columns, Box, MapPin, AlertTriangle, TrendingUp, History, X, DollarSign, ShoppingCart, Trash2, Edit2, Package, Image as ImageIcon, Upload, Loader2, ChevronDown, ChevronRight, AlignJustify, ArrowRight } from "lucide-react";
import { cn, getDriveDirectLink } from "../../lib/utils";
import { uploadImage } from "../../services/api";
import { Link, useNavigate } from "react-router-dom";

export default function InventoryGrid() {
    const { inventory, products, updateInventoryItem, deleteInventoryItem, isLoading } = useStore();
    const navigate = useNavigate();
    const [filter, setFilter] = useState("");
    const [sortConfig, setSortConfig] = useState({ key: "severityScore", direction: "asc" }); // Default sort by severity (worst first)
    const [selectedMaterial, setSelectedMaterial] = useState(null);
    const [editModalMaterial, setEditModalMaterial] = useState(null);

    // Layout configuration
    const [groupByProduct, setGroupByProduct] = useState(false);
    const [density, setDensity] = useState('compact');
    const [itemsPerPage, setItemsPerPage] = useState(50);
    const [currentPage, setCurrentPage] = useState(1);
    const [expandedGroups, setExpandedGroups] = useState({});

    const toggleGroup = (groupName) => {
        setExpandedGroups(prev => ({
            ...prev,
            [groupName]: !prev[groupName]
        }));
    };

    // 1. Calculate Production Capability & Enrich Data
    const enrichedInventory = useMemo(() => {
        return inventory.map(item => {
            // Find products using this material
            const usedIn = products.filter(p => p.recipe?.some(r => r.materialId === item.id));

            // Calculate Max Output for each product
            const productionCaps = usedIn.map(p => {
                const recipeItem = p.recipe.find(r => r.materialId === item.id);
                return {
                    productName: p.name,
                    qtyPerUnit: recipeItem.quantity,
                    maxOutput: Math.floor((item.stock || 0) / recipeItem.quantity)
                };
            });

            // Determine "Bottleneck Score" (Limit)
            const bottleneckStat = productionCaps.length > 0
                ? productionCaps.reduce((prev, curr) => prev.maxOutput < curr.maxOutput ? prev : curr)
                : { maxOutput: 999999, productName: "N/A" };

            const available = (item.stock || 0) + (item.incoming || 0) - (item.allocated || 0);
            const totalValue = (item.stock || 0) * (item.cost || 0);

            // Determine Severity & Group
            let severity = 'đủ_hàng';
            let severityScore = 4;
            if ((item.stock || 0) === 0 && (item.incoming || 0) === 0) {
                severity = 'hết_hàng';
                severityScore = 1;
            } else if ((item.stock || 0) > 0 && (item.stock || 0) < (item.minStock || 0)) {
                severity = 'sắp_hết';
                severityScore = 2;
            } else if ((item.stock || 0) === 0 && (item.incoming || 0) > 0) {
                severity = 'đang_chờ';
                severityScore = 3;
            }

            return {
                ...item,
                productionCaps,
                bottleneckStat,
                available,
                totalValue,
                severity,
                severityScore,
                isShared: item.type !== 'specific'
            };
        });
    }, [inventory, products]);

    // 2. Stats Calculation
    const stats = useMemo(() => {
        const outOfStock = enrichedInventory.filter(item => item.severity === 'hết_hàng').length;
        const lowStock = enrichedInventory.filter(item => item.severity === 'sắp_hết').length;

        return {
            totalValue: enrichedInventory.reduce((acc, item) => acc + item.totalValue, 0),
            outOfStockCount: outOfStock,
            lowStockCount: lowStock,
            bottleneckCount: enrichedInventory.filter(item => item.bottleneckStat.maxOutput < 50 && item.bottleneckStat.productName !== 'N/A').length
        };
    }, [enrichedInventory]);

    // 3. Filter & Sort
    const processedData = useMemo(() => {
        let data = [...enrichedInventory];

        if (filter) {
            const lowerFilter = filter.toLowerCase();
            data = data.filter(item =>
                item.name.toLowerCase().includes(lowerFilter) ||
                item.id.toLowerCase().includes(lowerFilter) ||
                (item.supplier && item.supplier.toLowerCase().includes(lowerFilter))
            );
        }

        if (sortConfig.key) {
            data.sort((a, b) => {
                let aVal = a[sortConfig.key];
                let bVal = b[sortConfig.key];

                if (sortConfig.key === 'severityScore') {
                    aVal = a.severityScore;
                    bVal = b.severityScore;
                }

                if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
                if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;

                // Tiebreaker: sort alphabetically
                if (a.name.toLowerCase() < b.name.toLowerCase()) return -1;
                if (a.name.toLowerCase() > b.name.toLowerCase()) return 1;
                return 0;
            });
        }
        return data;
    }, [enrichedInventory, filter, sortConfig]);

    const handleSort = (key) => {
        setSortConfig(current => ({
            key,
            direction: current.key === key && current.direction === "asc" ? "desc" : "asc"
        }));
    };

    const handleDelete = async (id) => {
        if (confirm("Bạn có chắc chắn muốn xóa nguyên liệu này? Điều này sẽ xóa nó khỏi tất cả công thức sản phẩm.")) {
            await deleteInventoryItem(id);
        }
    };

    // 4. Grouping if applicable
    const groupedData = useMemo(() => {
        if (!groupByProduct) return null;

        let groups = {
            "Nguyên liệu dùng chung": { materials: [], maxOutput: 0, count: 0 }
        };

        // Initialize groups
        products.forEach(p => {
            groups[p.name] = { materials: [], maxOutput: 999999, count: 0 };
        });

        // Populate groups
        processedData.forEach(mat => {
            if (mat.isShared || mat.productionCaps.length === 0) {
                groups["Nguyên liệu dùng chung"].materials.push(mat);
                groups["Nguyên liệu dùng chung"].count++;
            } else {
                mat.productionCaps.forEach(cap => {
                    if (groups[cap.productName]) {
                        groups[cap.productName].materials.push(mat);
                        groups[cap.productName].count++;
                        if (cap.maxOutput < groups[cap.productName].maxOutput) {
                            groups[cap.productName].maxOutput = cap.maxOutput;
                        }
                    }
                });
            }
        });

        // Filter out empty groups, fix max outputs
        Object.keys(groups).forEach(k => {
            if (groups[k].count === 0) {
                delete groups[k];
            } else if (k === "Nguyên liệu dùng chung" || groups[k].maxOutput === 999999) {
                groups[k].maxOutput = 0; // Not applicable or no formula limits yet
            }
        });

        return groups;
    }, [processedData, groupByProduct, products]);

    // Handle Pagination for Flat List
    const paginatedFlatData = useMemo(() => {
        if (groupByProduct) return processedData; // Pagination suspended or handled differently for groups
        const startIndex = (currentPage - 1) * itemsPerPage;
        return processedData.slice(startIndex, startIndex + itemsPerPage);
    }, [processedData, currentPage, itemsPerPage, groupByProduct]);

    const totalPages = Math.ceil(processedData.length / itemsPerPage);


    return (
        <div className="h-full flex flex-col space-y-4 animate-in fade-in relative">
            {/* Header Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm shadow-blue-500/5 flex items-center justify-between transition-all hover:shadow-md hover:-translate-y-0.5 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-50 rounded-bl-full -mr-8 -mt-8 opacity-50 group-hover:scale-110 transition-transform duration-500"></div>
                    <div className="relative z-10 w-full">
                        <div className="flex justify-between items-start mb-2">
                            <p className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-1"><DollarSign className="w-3.5 h-3.5 text-indigo-500" /> Tổng Giá Trị Tồn Kho</p>
                        </div>
                        <p className="text-3xl font-black text-slate-900 tracking-tight">{stats.totalValue.toLocaleString()} <span className="text-lg font-bold text-slate-400">đ</span></p>
                    </div>
                </div>
                <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm shadow-rose-500/5 flex justify-between transition-all hover:shadow-md hover:-translate-y-0.5 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-rose-50 rounded-bl-full -mr-8 -mt-8 opacity-50 group-hover:scale-110 transition-transform duration-500"></div>
                    <div className="relative z-10 w-full">
                        <div className="flex justify-between items-start mb-2">
                            <p className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5 text-rose-500" /> Cảnh Báo Tồn Thấp</p>
                        </div>
                        <div className="flex items-baseline gap-2">
                            <p className="text-3xl font-black text-rose-600 tracking-tight">{stats.outOfStockCount + stats.lowStockCount}</p>
                            <div className="flex items-center gap-2 text-[11px] font-bold">
                                {stats.outOfStockCount > 0 && <span className="text-rose-500 bg-rose-50 px-2 py-0.5 rounded-full">🔴 {stats.outOfStockCount} hết hàng</span>}
                                {stats.lowStockCount > 0 && <span className="text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">🟡 {stats.lowStockCount} sắp hết</span>}
                            </div>
                        </div>
                    </div>
                </div>
                <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm shadow-amber-500/5 flex items-center justify-between transition-all hover:shadow-md hover:-translate-y-0.5 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-amber-50 rounded-bl-full -mr-8 -mt-8 opacity-50 group-hover:scale-110 transition-transform duration-500"></div>
                    <div className="relative z-10 w-full">
                        <div className="flex justify-between items-start mb-2">
                            <p className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5 text-amber-500" /> Nút Thắt Sản Xuất</p>
                        </div>
                        <p className="text-3xl font-black text-slate-900 tracking-tight">{stats.bottleneckCount} <span className="text-sm font-bold text-slate-500 lowercase tracking-normal">sản phẩm không thể sản xuất</span></p>
                    </div>
                </div>
            </div>

            {/* Toolbar */}
            <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-3 rounded-2xl border border-gray-100 shadow-sm">
                <div className="flex items-center gap-3 flex-1 w-full md:max-w-xl">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Tìm mã SKU, tên nguyên liệu, nhà cung cấp..."
                            value={filter}
                            onChange={e => setFilter(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 bg-gray-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500 transition-all font-medium"
                        />
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {isLoading && (
                        <div className="flex items-center gap-2 text-blue-600 animate-pulse mr-4">
                            <div className="w-2 h-2 bg-blue-600 rounded-full"></div>
                            <span className="text-xs font-bold uppercase">Đang đồng bộ...</span>
                        </div>
                    )}

                    {/* View Options */}
                    <div className="flex bg-gray-50 p-1 rounded-xl border border-gray-100">
                        <button
                            onClick={() => setGroupByProduct(!groupByProduct)}
                            className={cn(
                                "flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                                groupByProduct ? "bg-white text-blue-600 shadow-sm" : "text-gray-500 hover:text-gray-900 hover:bg-white/50"
                            )}
                        >
                            <Box className="w-3.5 h-3.5" /> Nhóm theo SP
                        </button>
                    </div>

                    {/* Density Toggle */}
                    <div className="flex bg-gray-50 p-1 rounded-xl border border-gray-100">
                        <button
                            onClick={() => setDensity('compact')}
                            className={cn("p-1.5 rounded-lg transition-all", density === 'compact' ? "bg-white shadow-sm text-gray-900" : "text-gray-400 hover:text-gray-600")}
                            title="Compact View"
                        >
                            <AlignJustify className="w-4 h-4" />
                        </button>
                        <button
                            onClick={() => setDensity('comfortable')}
                            className={cn("p-1.5 rounded-lg transition-all", density === 'comfortable' ? "bg-white shadow-sm text-gray-900" : "text-gray-400 hover:text-gray-600")}
                            title="Comfortable View"
                        >
                            <Columns className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Data Grid */}
            <div className="flex-1 bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden flex flex-col">
                <div className="overflow-x-auto overflow-y-auto flex-1 h-full scrollbar-thin">
                    <table className={cn("w-full text-left border-collapse min-w-[1000px]", density === 'compact' ? "table-dense" : "table-auto")}>
                        <thead className="bg-gray-50/50 sticky top-0 z-30">
                            <tr className="border-b border-gray-100 text-[10px] uppercase tracking-widest font-black text-gray-400">
                                <th className="px-4 py-3 sticky left-0 bg-gray-50 z-40 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.05)] w-80">Nguyên Liệu</th>
                                <th className="px-3 py-3 text-center bg-blue-50/30 text-blue-600 w-32">Giới Hạn SX</th>
                                <th className="px-3 py-3 text-right cursor-pointer hover:bg-gray-100 transition-colors w-28" onClick={() => handleSort('stock')}>
                                    <div className="flex items-center justify-end gap-1">Tồn Thực <ArrowUpDown className="w-3 h-3 text-gray-300" /></div>
                                </th>
                                <th className="px-3 py-3 text-right font-black text-green-600 bg-green-50/30 w-28 group relative">
                                    Khả Dụng
                                    <div className="hidden group-hover:block absolute bottom-full pb-2 right-0 w-max z-50">
                                        <div className="bg-gray-900 text-white text-[10px] py-1 px-2 rounded font-medium shadow-xl">
                                            Tồn thực (X) - Đã phân bổ (Y) = Khả dụng (Z)
                                        </div>
                                    </div>
                                </th>
                                <th className="px-3 py-3 text-right cursor-pointer hover:bg-gray-100 transition-colors text-indigo-500 w-28" onClick={() => handleSort('incoming')}>
                                    <div className="flex items-center justify-end gap-1">Đang Về <ArrowUpDown className="w-3 h-3 text-indigo-200" /></div>
                                </th>
                                <th className="px-3 py-3 text-right hidden lg:table-cell w-24">Đơn Giá</th>
                                <th className="px-3 py-3 text-center hidden md:table-cell w-24">Vị Trí</th>
                                <th className="px-4 py-3 text-center w-28">Thao Tác</th>
                            </tr>
                        </thead>

                        {/* Rendering Logic */}
                        {groupByProduct && groupedData ? (
                            Object.entries(groupedData).map(([groupName, groupData]) => (
                                <tbody key={groupName} className="divide-y divide-gray-50 border-b-4 border-gray-100">
                                    <tr className="bg-gray-50/80 cursor-pointer hover:bg-gray-100 transition-colors group/header" onClick={() => toggleGroup(groupName)}>
                                        <td colSpan="8" className="px-4 py-2 relative">
                                            <div className="flex justify-between items-center">
                                                <div className="flex items-center gap-2">
                                                    <span className="p-1 rounded bg-white shadow-sm border border-gray-100 text-gray-500 group-hover/header:text-gray-900 transition-colors">
                                                        {expandedGroups[groupName] ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                                    </span>
                                                    <span className="font-bold text-gray-900 text-sm">{groupName}</span>
                                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest bg-white px-2 py-0.5 rounded-full border border-gray-100">
                                                        {groupData.count} mục
                                                    </span>
                                                </div>
                                                {groupName !== "Nguyên liệu dùng chung" && (
                                                    <div className="flex items-center gap-2 pr-6">
                                                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Giới Hạn SP Này:</span>
                                                        <span className={cn("px-3 py-1 bg-white rounded-lg border font-black text-sm shadow-sm", groupData.maxOutput === 0 ? "border-rose-100 text-rose-600" : "border-blue-100 text-blue-600")}>
                                                            {groupData.maxOutput.toLocaleString()}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                    {expandedGroups[groupName] && groupData.materials.map(item => <MaterialRow key={item.id} item={item} density={density} setSelectedMaterial={setSelectedMaterial} setEditModalMaterial={setEditModalMaterial} handleDelete={handleDelete} navigate={navigate} />)}
                                </tbody>
                            ))
                        ) : (
                            <tbody className="divide-y divide-gray-50">
                                {paginatedFlatData.map(item => <MaterialRow key={item.id} item={item} density={density} setSelectedMaterial={setSelectedMaterial} setEditModalMaterial={setEditModalMaterial} handleDelete={handleDelete} navigate={navigate} />)}
                            </tbody>
                        )}
                    </table>
                </div>

                {/* Pagination Footer (Only if not grouped) */}
                {!groupByProduct && (
                    <div className="p-3 border-t border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs font-medium text-gray-500 z-10 relative">
                        <div>
                            Hiển thị <span className="font-bold text-gray-900">{(currentPage - 1) * itemsPerPage + 1}</span>-
                            <span className="font-bold text-gray-900">{Math.min(currentPage * itemsPerPage, processedData.length)}</span> của <span className="font-bold text-gray-900">{processedData.length}</span> nguyên liệu
                        </div>
                        <div className="flex items-center gap-4">
                            <select
                                className="bg-white border border-gray-200 rounded-lg px-2 py-1 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                value={itemsPerPage}
                                onChange={(e) => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }}
                            >
                                <option value={20}>20 / trang</option>
                                <option value={50}>50 / trang</option>
                                <option value={100}>100 / trang</option>
                            </select>
                            <div className="flex gap-1">
                                <button
                                    className="p-1 px-3 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
                                    disabled={currentPage === 1}
                                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                                >
                                    Trước
                                </button>
                                <div className="px-3 py-1 font-bold text-gray-900 bg-white border border-gray-200 rounded-lg">
                                    {currentPage} / {totalPages || 1}
                                </div>
                                <button
                                    className="p-1 px-3 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
                                    disabled={currentPage === totalPages || totalPages === 0}
                                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                                >
                                    Sau
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Selected Material Drawer */}
            {selectedMaterial && (
                <div className="fixed inset-0 z-50 flex justify-end bg-black/20 backdrop-blur-[2px] animate-in fade-in duration-300">
                    <div className="absolute inset-0" onClick={() => setSelectedMaterial(null)}></div>
                    <div className="relative w-[450px] h-full bg-white shadow-2xl animate-in slide-in-from-right duration-500 border-l border-gray-100 flex flex-col">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-100 text-blue-600 rounded-lg"><Package className="w-5 h-5" /></div>
                                <h2 className="font-black text-xl text-gray-900 uppercase tracking-tight">Chi Tiết Vật Tư</h2>
                            </div>
                            <button onClick={() => setSelectedMaterial(null)} className="p-2 hover:bg-white rounded-full transition-colors border border-transparent hover:border-gray-200">
                                <X className="w-5 h-5 text-gray-400" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-6 space-y-8">
                            {/* Profile */}
                            <div className="flex gap-5">
                                <img src={getDriveDirectLink(selectedMaterial.imageUrl)} className="w-24 h-24 rounded-2xl object-cover border-2 border-white shadow-lg shadow-gray-200/50" />
                                <div className="flex-1">
                                    <span className="text-[10px] font-black uppercase text-blue-500 tracking-widest">{selectedMaterial.id}</span>
                                    <h3 className="text-xl font-bold text-gray-900 leading-tight mt-1">{selectedMaterial.name}</h3>
                                    <p className="text-sm text-gray-500 font-medium mt-1">{selectedMaterial.supplier || 'Chưa có nhà cung cấp'}</p>
                                </div>
                            </div>

                            {/* Inventory Pulse */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                    <p className="text-[10px] font-black uppercase text-slate-400 mb-1">Tồn Thực Tế</p>
                                    <p className="text-2xl font-black text-slate-800">{selectedMaterial.stock.toLocaleString()} <span className="text-xs font-bold text-slate-400 uppercase">{selectedMaterial.unit}</span></p>
                                </div>
                                <div className="p-4 bg-green-50 rounded-2xl border border-green-100">
                                    <p className="text-[10px] font-black uppercase text-green-500 mb-1">Khả Dụng</p>
                                    <p className="text-2xl font-black text-green-700">{selectedMaterial.available.toLocaleString()} <span className="text-xs font-bold text-green-400 uppercase">{selectedMaterial.unit}</span></p>
                                </div>
                            </div>

                            {/* Design Link Section */}
                            {selectedMaterial.designLink && (
                                <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-blue-100 text-blue-600 rounded-lg"><ExternalLink className="w-5 h-5" /></div>
                                        <div>
                                            <p className="text-[10px] font-black uppercase text-blue-500">Link Thiết Kế</p>
                                            <p className="text-xs font-bold text-gray-900 truncate max-w-[200px]">{selectedMaterial.designLink}</p>
                                        </div>
                                    </div>
                                    <a
                                        href={selectedMaterial.designLink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="px-3 py-1.5 bg-blue-600 text-white text-[10px] font-black uppercase rounded-lg hover:bg-blue-700 transition-all shadow-sm"
                                    >
                                        Mở Link
                                    </a>
                                </div>
                            )}

                            {/* Manufacturing Reach */}
                            <div>
                                <h3 className="text-xs font-black uppercase text-gray-400 tracking-widest mb-4 flex items-center gap-2">
                                    <TrendingUp className="w-4 h-4 text-blue-500" /> Khả Năng Sản Xuất (MRP)
                                </h3>
                                <div className="space-y-3">
                                    {selectedMaterial.productionCaps.length > 0 ? selectedMaterial.productionCaps.map((cap, idx) => (
                                        <div key={idx} className="flex justify-between items-center p-4 bg-white border border-gray-100 rounded-2xl transition-all hover:border-blue-200 hover:shadow-sm">
                                            <div className="flex flex-col">
                                                <span className="text-sm font-bold text-gray-800">{cap.productName}</span>
                                                <span className="text-[10px] text-gray-400 font-bold uppercase mt-0.5">Tiêu hao: {cap.qtyPerUnit} {selectedMaterial.unit}/SP</span>
                                            </div>
                                            <div className="bg-blue-50 px-3 py-1.5 rounded-xl border border-blue-100">
                                                <span className="text-xs font-black text-blue-700 uppercase">Max {cap.maxOutput.toLocaleString()}</span>
                                            </div>
                                        </div>
                                    )) : (
                                        <div className="text-center py-8 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                                            <p className="text-sm text-gray-400 font-medium">Nguyên liệu này chưa được gán vào BOM nào.</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="p-6 border-t border-gray-100 bg-gray-50/50 flex gap-3">
                            <button
                                onClick={() => setEditModalMaterial(selectedMaterial)}
                                className="flex-1 py-3 bg-white text-gray-900 border border-gray-200 rounded-xl font-bold hover:bg-gray-100 transition-all flex items-center justify-center gap-2"
                            >
                                <Edit2 className="w-4 h-4" /> Chỉnh Sửa
                            </button>
                            <button className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all flex items-center justify-center gap-2">
                                <ShoppingCart className="w-4 h-4" /> Nhập Thêm
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Quick Edit Modal */}
            {editModalMaterial && (
                <MaterialEditModal
                    material={editModalMaterial}
                    onClose={() => setEditModalMaterial(null)}
                    onSave={async (updates) => {
                        await updateInventoryItem(editModalMaterial.id, updates);
                        setEditModalMaterial(null);
                        if (selectedMaterial && selectedMaterial.id === editModalMaterial.id) {
                            setSelectedMaterial({ ...selectedMaterial, ...updates });
                        }
                    }}
                />
            )}
        </div>
    );
}

function MaterialRow({ item, density, setSelectedMaterial, setEditModalMaterial, handleDelete, navigate }) {
    const isOutOfStock = item.severity === 'hết_hàng';
    const isLowStock = item.severity === 'sắp_hết';
    const isIncoming = item.severity === 'đang_chờ';

    const driveImg = getDriveDirectLink(item.imageUrl);
    const bottleneck = item.bottleneckStat;

    // Severity based left border
    let borderClass = 'border-l-4 border-l-transparent';
    if (isOutOfStock) borderClass = 'border-l-4 border-l-rose-500';
    else if (isLowStock) borderClass = 'border-l-4 border-l-amber-500';
    else if (isIncoming) borderClass = 'border-l-4 border-l-blue-500';

    // Density padding logic
    const pyClass = density === 'compact' ? 'py-1' : 'py-3';
    const hClass = density === 'compact' ? 'h-[52px]' : 'h-[72px]';
    const imgSize = density === 'compact' ? 'w-8 h-8' : 'w-10 h-10';

    // Fallback Icon for avatar
    const letterCode = item.name.substring(0, 2).toUpperCase();

    return (
        <tr
            className={cn("group hover:bg-gray-50/80 transition-all cursor-pointer", borderClass, hClass)}
            onClick={() => setSelectedMaterial(item)}
        >
            {/* 1. Nguyên Liệu */}
            <td className={cn("px-4 sticky left-0 bg-white group-hover:bg-gray-50 transition-colors z-20", pyClass)}>
                <div className="flex items-center gap-3">
                    <div className={cn("relative shrink-0 rounded-lg overflow-hidden border border-gray-100 bg-gray-50", imgSize)}>
                        {driveImg ? (
                            <img src={driveImg} className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center bg-indigo-50 text-indigo-500 font-bold text-xs">{letterCode}</div>
                        )}
                    </div>
                    <div className="flex flex-col min-w-0">
                        {density === 'compact' ? (
                            <div className="flex items-center gap-2">
                                <span className="font-bold text-gray-900 text-[13px] truncate" title={item.name}>{item.name}</span>
                                <span className="font-mono text-[11px] text-gray-500 shrink-0">• {item.id}</span>
                            </div>
                        ) : (
                            <>
                                <span className="font-bold text-gray-900 text-sm truncate" title={item.name}>{item.name}</span>
                                <span className="font-mono text-[11px] font-bold text-gray-500">{item.id}</span>
                            </>
                        )}
                        <div className="flex items-center gap-1.5 mt-0.5">
                            <span className={cn(
                                "text-[9px] uppercase font-black px-1.5 py-0.5 rounded",
                                item.isShared ? "bg-slate-50 text-slate-500 border border-slate-100" : "bg-purple-50 text-purple-600 border border-purple-100"
                            )}>
                                {item.isShared ? 'Dùng Chung' : 'Bộ Riêng'}
                            </span>
                        </div>
                    </div>
                </div>
            </td>

            {/* 2. Giới Hạn SX */}
            <td className={cn("px-3 text-center bg-blue-50/10", pyClass)}>
                <span className={cn("font-black text-[13px] tabular-nums", bottleneck.maxOutput < 20 ? "text-rose-600" : "text-blue-700")}>
                    {bottleneck.maxOutput === 0 ? '—' : bottleneck.maxOutput.toLocaleString()}
                </span>
            </td>

            {/* 3. Tồn Thực */}
            <td className={cn("px-3 text-right tabular-nums", pyClass)}>
                <span className="text-[13px] font-bold text-gray-900">{(item.stock || 0).toLocaleString()}</span>
                <span className="text-[10px] text-gray-400 font-medium uppercase ml-1">{item.unit || 'cái'}</span>
            </td>

            {/* 4. Khả Dụng */}
            <td className={cn("px-3 text-right bg-green-50/10 tabular-nums", pyClass)}>
                <span className={cn("text-[13px] font-black",
                    isOutOfStock ? "text-rose-600" :
                        isLowStock ? "text-amber-600" : "text-green-700"
                )}>
                    {item.available.toLocaleString()}
                </span>
            </td>

            {/* 5. Đang Về */}
            <td className={cn("px-3 text-right tabular-nums", pyClass)}>
                {item.incoming > 0 ? (
                    <div className="group/po relative inline-block">
                        <span className="text-indigo-600 font-bold text-[13px] underline decoration-indigo-200 decoration-dashed cursor-help">
                            +{item.incoming.toLocaleString()}
                        </span>
                        <div className="hidden group-hover/po:block absolute bottom-full pb-2 right-0 w-max z-50">
                            <div className="bg-gray-900 text-white text-[10px] py-1.5 px-3 rounded-lg font-medium shadow-xl">
                                Hàng đang đi đường<br />Dự kiến cập kho: Chưa rõ
                            </div>
                        </div>
                    </div>
                ) : (
                    isOutOfStock ? (
                        <button
                            onClick={(e) => { e.stopPropagation(); navigate('/chuoi-cung-ung/mua-hang'); }}
                            className="text-[10px] font-bold uppercase text-blue-600 hover:text-blue-800 flex items-center justify-end gap-1 w-full"
                        >
                            Mua hàng <ArrowRight className="w-3 h-3" />
                        </button>
                    ) : (
                        <span className="text-gray-300 font-medium">—</span>
                    )
                )}
            </td>

            {/* 6. Đơn Giá */}
            <td className={cn("px-3 text-right hidden lg:table-cell tabular-nums", pyClass)}>
                <span className="text-[13px] font-medium text-gray-500">
                    {item.cost ? `${item.cost.toLocaleString()} ₫` : '—'}
                </span>
            </td>

            {/* 7. Vị Trí */}
            <td className={cn("px-3 text-center hidden md:table-cell", pyClass)}>
                <div className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-slate-50 border border-slate-100 rounded text-[10px] font-bold text-slate-500 uppercase shrink-0">
                    <MapPin className="w-2.5 h-2.5" /> {item.binLocation || 'Kho A'}
                </div>
            </td>

            {/* 8. Hành Động */}
            <td className={cn("px-4", pyClass)}>
                <div className="flex items-center justify-center gap-1.5">
                    {item.designLink && (
                        <a
                            href={item.designLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="p-1.5 hover:bg-white text-gray-400 hover:text-blue-600 rounded-lg transition-all border border-transparent hover:border-gray-200"
                            title="Mở tài liệu"
                        >
                            <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                    )}
                    <button
                        onClick={(e) => { e.stopPropagation(); setEditModalMaterial(item); }}
                        className="p-1.5 hover:bg-white text-gray-400 hover:text-blue-600 rounded-lg transition-all border border-transparent hover:border-gray-200"
                    >
                        <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); handleDelete(item.id); }}
                        className="p-1.5 hover:bg-rose-50 text-gray-400 hover:text-rose-600 rounded-lg transition-all border border-transparent hover:border-rose-100"
                    >
                        <Trash2 className="w-3.5 h-3.5" />
                    </button>
                </div>
            </td>
        </tr>
    );
}

function MaterialEditModal({ material, onClose, onSave }) {
    const [form, setForm] = useState({ ...material });
    const [isSaving, setIsSaving] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef(null);

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        let targetFolderId = "1YYBrNWWO8i2nE7P_2Zitbfnznn1jxj-z"; // Default: Nguyên liệu chung
        const nameLower = form.name.toLowerCase();
        if (nameLower.includes("tem dán lọ")) {
            targetFolderId = "1LzTZyOVqCFoUO4dkbgQVWZd6DmsUw3D0";
        } else if (nameLower.includes("tem dán nắp")) {
            targetFolderId = "14KPDD6XlmJtdUANXdc76Wfv4Uv8fj8in";
        }

        setIsUploading(true);
        try {
            const result = await uploadImage(file, targetFolderId);
            if (result.status === "success") {
                setForm(prev => ({ ...prev, imageUrl: result.url }));
            } else {
                alert("Upload failed: " + result.message);
            }
        } catch (error) {
            console.error(error);
            alert("Upload error");
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSaving(true);
        await onSave(form);
        setIsSaving(false);
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-gray-100 animate-in zoom-in-95 duration-200">
                <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                    <h2 className="font-black text-xl text-gray-900 uppercase tracking-tight">Chỉnh Sửa Vật Tư</h2>
                    <button onClick={onClose} className="p-2 hover:bg-white rounded-xl border border-transparent hover:border-gray-200 text-gray-400"><X className="w-5 h-5" /></button>
                </div>
                <form onSubmit={handleSubmit} className="p-8 space-y-6">
                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1">Tên Nguyên Liệu</label>
                        <input
                            required
                            type="text"
                            className="w-full px-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-800"
                            value={form.name}
                            onChange={e => setForm({ ...form, name: e.target.value })}
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1">URL Ảnh (Google Drive)</label>
                        <div className="flex gap-2">
                            <div className="relative flex-1">
                                <input
                                    type="text"
                                    className="w-full px-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-medium text-gray-600 text-sm pr-10"
                                    value={form.imageUrl}
                                    onChange={e => setForm({ ...form, imageUrl: e.target.value })}
                                />
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 hover:bg-gray-200 rounded-lg text-gray-500 transition-colors"
                                    title="Tải ảnh từ máy tính"
                                >
                                    {isUploading ? <Loader2 className="w-4 h-4 animate-spin text-blue-600" /> : <Upload className="w-4 h-4" />}
                                </button>
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    className="hidden"
                                    accept="image/*"
                                    onChange={handleFileUpload}
                                />
                            </div>
                            {form.imageUrl && (
                                <div className="w-11 h-11 rounded-xl border border-gray-100 overflow-hidden shrink-0 shadow-sm">
                                    <img src={getDriveDirectLink(form.imageUrl)} className="w-full h-full object-cover" />
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1">Tồn Kho Hiện Tại</label>
                            <input
                                required
                                type="number"
                                className="w-full px-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold text-blue-600"
                                value={form.stock}
                                onChange={e => setForm({ ...form, stock: Number(e.target.value) })}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1">Giá Vốn (₫)</label>
                            <input
                                required
                                type="number"
                                className="w-full px-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-800"
                                value={form.cost}
                                onChange={e => setForm({ ...form, cost: Number(e.target.value) })}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1">Định Mức Min</label>
                            <input
                                required
                                type="number"
                                className="w-full px-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold"
                                value={form.minStock}
                                onChange={e => setForm({ ...form, minStock: Number(e.target.value) })}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1">Vị Trí</label>
                            <input
                                type="text"
                                className="w-full px-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold uppercase placeholder:font-normal"
                                placeholder="Vị trí..."
                                value={form.binLocation}
                                onChange={e => setForm({ ...form, binLocation: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1">Link Thiết Kế</label>
                        <div className="relative">
                            <input
                                type="text"
                                className="w-full px-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-medium text-blue-600 text-sm"
                                placeholder="Link Drive/Canva..."
                                value={form.designLink || ""}
                                onChange={e => setForm({ ...form, designLink: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="pt-6 flex gap-3">
                        <button type="button" onClick={onClose} className="flex-1 py-4 bg-gray-100 text-gray-600 rounded-2xl font-black uppercase tracking-wider text-xs hover:bg-gray-200 transition-all">Hủy</button>
                        <button type="submit" disabled={isSaving} className="flex-[2] py-4 bg-blue-600 text-white rounded-2xl font-black uppercase tracking-wider text-xs hover:bg-blue-700 shadow-xl shadow-blue-200 transition-all disabled:opacity-50">
                            {isSaving ? 'Đang Lưu...' : 'Cập Nhật Thay Đổi'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

