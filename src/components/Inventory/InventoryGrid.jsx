import { useState, useMemo } from "react";
import { useStore } from "../../lib/store";
import { Search, Filter, ArrowUpDown, ExternalLink, Columns, Box, MapPin, AlertTriangle, TrendingUp, History, X, DollarSign, ShoppingCart, Trash2, Edit2, Package, Image as ImageIcon, Upload, Loader2 } from "lucide-react";
import { cn, getDriveDirectLink } from "../../lib/utils";
import { useRef } from "react";
import { uploadImage } from "../../services/api";

export default function InventoryGrid() {
    const { inventory, products, updateInventoryItem, deleteInventoryItem, isLoading } = useStore();
    const [filter, setFilter] = useState("");
    const [sortConfig, setSortConfig] = useState({ key: "bottleneck", direction: "asc" }); // Default sort by bottleneck
    const [selectedMaterial, setSelectedMaterial] = useState(null);
    const [editModalMaterial, setEditModalMaterial] = useState(null);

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

            return {
                ...item,
                productionCaps,
                bottleneckStat,
                available,
                totalValue
            };
        });
    }, [inventory, products]);

    // 2. Stats Calculation
    const stats = useMemo(() => {
        return {
            totalValue: enrichedInventory.reduce((acc, item) => acc + item.totalValue, 0),
            lowStockCount: enrichedInventory.filter(item => item.available < (item.minStock || 0)).length,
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
                let aVal, bVal;
                if (sortConfig.key === 'bottleneck') {
                    aVal = a.bottleneckStat.maxOutput;
                    bVal = b.bottleneckStat.maxOutput;
                } else if (sortConfig.key === 'stock') {
                    aVal = a.stock || 0;
                    bVal = b.stock || 0;
                } else {
                    aVal = a[sortConfig.key];
                    bVal = b[sortConfig.key];
                }

                if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
                if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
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

    return (
        <div className="h-full flex flex-col space-y-4 animate-in fade-in relative">
            {/* Header Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
                    <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600">
                        <DollarSign className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">Tổng Giá Trị Tồn Kho</p>
                        <p className="text-2xl font-black text-gray-900">{stats.totalValue.toLocaleString()} <span className="text-sm font-medium text-gray-400">₫</span></p>
                    </div>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
                    <div className="p-3 bg-rose-50 rounded-xl text-rose-600">
                        <AlertTriangle className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">Cảnh Báo Tồn Thấp</p>
                        <p className="text-2xl font-black text-gray-900">{stats.lowStockCount} <span className="text-sm font-medium text-gray-400">mục</span></p>
                    </div>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4 transition-all hover:shadow-md">
                    <div className="p-3 bg-amber-50 rounded-xl text-amber-600">
                        <TrendingUp className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">Nút Thắt Sản Xuất</p>
                        <p className="text-2xl font-black text-gray-900">{stats.bottleneckCount} <span className="text-sm font-medium text-gray-400">mục</span></p>
                    </div>
                </div>
            </div>

            {/* Toolbar */}
            <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
                <div className="flex items-center gap-3 flex-1 w-full md:max-w-md">
                    <div className="relative w-full">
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
                {isLoading && (
                    <div className="flex items-center gap-2 text-blue-600 animate-pulse">
                        <div className="w-2 h-2 bg-blue-600 rounded-full"></div>
                        <span className="text-xs font-bold uppercase">Đang đồng bộ...</span>
                    </div>
                )}
            </div>

            {/* Data Grid */}
            <div className="flex-1 bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden flex flex-col">
                <div className="overflow-x-auto overflow-y-auto flex-1 h-full">
                    <table className="w-full text-left border-collapse min-w-[1200px] table-dense">
                        <thead className="bg-gray-50/50 sticky top-0 z-30">
                            <tr className="border-b border-gray-100 text-[10px] uppercase tracking-widest font-black text-gray-400">
                                <th className="px-3 py-3 w-14 sticky left-0 bg-gray-50 z-40">Ảnh</th>
                                <th className="px-3 py-3 w-28 sticky left-14 bg-gray-50 z-40">Mã SKU</th>
                                <th className="px-3 py-3 sticky left-40 bg-gray-50 z-40 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.05)]">Tên Nguyên Liệu</th>
                                <th className="px-3 py-3 text-center bg-blue-50/50 text-blue-600">SX Tối Đa</th>
                                <th className="px-3 py-3 text-right cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('stock')}>
                                    <div className="flex items-center justify-end gap-1">Tồn Thực <ArrowUpDown className="w-3 h-3" /></div>
                                </th>
                                <th className="px-3 py-3 text-right text-orange-500">Đã Phân Bổ</th>
                                <th className="px-3 py-3 text-right font-black text-green-600 bg-green-50/30">Khả Dụng</th>
                                <th className="px-3 py-3 text-right text-indigo-500">Đang Về</th>
                                <th className="px-3 py-3 text-center">Vị Trí</th>
                                <th className="px-3 py-3 text-right">Đơn Giá</th>
                                <th className="px-3 py-3 text-right">Tổng Giá Trị</th>
                                <th className="px-3 py-3 text-center">Thiết Kế</th>
                                <th className="px-3 py-3 text-center">Thao Tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {processedData.map((item) => {
                                const isLowStock = item.available < (item.minStock || 0);
                                const bottleneck = item.bottleneckStat;
                                const bottleneckLabel = bottleneck.productName === 'N/A' ? '—' : `Max: ${bottleneck.maxOutput}`;
                                const driveImg = getDriveDirectLink(item.imageUrl);

                                return (
                                    <tr key={item.id} className="group hover:bg-gray-50/80 transition-all cursor-pointer" onClick={() => setSelectedMaterial(item)}>
                                        <td className="px-3 py-2 sticky left-0 bg-white group-hover:bg-gray-50 transition-colors z-20">
                                            <div className="relative w-10 h-10 rounded-lg overflow-hidden border border-gray-100 bg-gray-50">
                                                {driveImg ? (
                                                    <img src={driveImg} className="w-full h-full object-cover" />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-gray-300"><ImageIcon className="w-4 h-4" /></div>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-3 py-2 sticky left-14 bg-white group-hover:bg-gray-50 transition-colors z-20 font-mono text-xs font-bold text-gray-500">
                                            {item.id}
                                        </td>
                                        <td className="px-3 py-2 sticky left-40 bg-white group-hover:bg-gray-50 transition-colors z-20 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.05)]">
                                            <div className="flex flex-col gap-0.5">
                                                <span className="font-bold text-gray-900 text-xs group-hover:text-blue-600 transition-colors line-clamp-2" title={item.name}>{item.name}</span>
                                                <div className="flex items-center gap-2">
                                                    <span className={cn(
                                                        "text-[9px] uppercase font-black px-1.5 py-0.5 rounded",
                                                        item.type === 'specific' ? "bg-purple-50 text-purple-600" : "bg-slate-50 text-slate-500"
                                                    )}>
                                                        {item.type === 'specific' ? 'Bộ Riêng' : 'Dùng Chung'}
                                                    </span>
                                                    {isLowStock && <span className="flex items-center gap-1 text-[9px] uppercase font-black text-rose-500"><AlertTriangle className="w-2.5 h-2.5" /> Tồn Thấp</span>}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-3 py-2 text-center bg-blue-50/20">
                                            <div className="flex flex-col items-center gap-0.5">
                                                <span className={cn("font-black text-xs", bottleneck.maxOutput < 20 ? "text-rose-600" : "text-blue-700")}>
                                                    {bottleneckLabel}
                                                </span>
                                                {bottleneck.productName !== 'N/A' && (
                                                    <span className="text-[9px] text-gray-400 font-medium truncate max-w-[120px] uppercase">{bottleneck.productName}</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-3 py-2 text-right">
                                            <div className="flex flex-col items-end leading-none">
                                                <span className="text-xs font-bold text-gray-900">{(item.stock || 0).toLocaleString()}</span>
                                                <span className="text-[9px] text-gray-400 font-medium uppercase mt-0.5">{item.unit || 'cái'}</span>
                                            </div>
                                        </td>
                                        <td className="px-3 py-2 text-right text-orange-500 font-medium text-xs">
                                            {item.allocated > 0 ? `-${item.allocated.toLocaleString()}` : '—'}
                                        </td>
                                        <td className="px-3 py-2 text-right bg-green-50/10">
                                            <div className="flex flex-col items-end leading-none">
                                                <span className={cn("text-xs font-black", isLowStock ? "text-rose-600" : "text-green-700")}>
                                                    {item.available.toLocaleString()}
                                                </span>
                                                <span className="text-[9px] text-gray-400 uppercase font-bold mt-0.5">Sẵn Sàng</span>
                                            </div>
                                        </td>
                                        <td className="px-3 py-2 text-right text-indigo-600 font-bold text-xs">
                                            {item.incoming > 0 ? `+${item.incoming.toLocaleString()}` : '—'}
                                        </td>
                                        <td className="px-3 py-2 text-center">
                                            <div className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-slate-50 border border-slate-100 rounded text-[9px] font-bold text-slate-500 uppercase">
                                                <MapPin className="w-2.5 h-2.5" /> {item.binLocation || 'Kho A'}
                                            </div>
                                        </td>
                                        <td className="px-3 py-2 text-right text-xs font-medium text-gray-500">
                                            {item.cost ? `${item.cost.toLocaleString()} ₫` : '—'}
                                        </td>
                                        <td className="px-3 py-2 text-right">
                                            <span className="text-xs font-bold text-gray-900">{item.totalValue ? `${item.totalValue.toLocaleString()} ₫` : '—'}</span>
                                        </td>
                                        <td className="px-3 py-2 text-center">
                                            {item.designLink ? (
                                                <a
                                                    href={item.designLink}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="inline-flex p-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors border border-blue-100"
                                                    title="Mở link thiết kế"
                                                >
                                                    <ExternalLink className="w-3.5 h-3.5" />
                                                </a>
                                            ) : (
                                                <span className="text-gray-300">—</span>
                                            )}
                                        </td>
                                        <td className="px-3 py-2">
                                            <div className="flex items-center justify-center gap-1">
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); setEditModalMaterial(item); }}
                                                    className="p-1.5 hover:bg-white hover:text-blue-600 rounded-lg transition-all border border-transparent hover:border-gray-200"
                                                >
                                                    <Edit2 className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleDelete(item.id); }}
                                                    className="p-1.5 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-all border border-transparent hover:border-rose-100"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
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

