import { useStore } from "../lib/store";
import { Plus, Box, Layers, Image as ImageIcon, ExternalLink, X, AlertTriangle, TrendingUp, Package, Search, Edit2, Trash2, CheckCircle2, History, Filter, Tag, ArrowUpDown, ChevronRight, Upload, Loader2 } from "lucide-react";
import { useState, useMemo, useRef, useEffect } from "react";
import { cn, getDriveDirectLink } from "../lib/utils";
import { Link, useNavigate } from "react-router-dom";
import { uploadImage } from "../services/api";

// --- Custom Searchable Select ---
const SearchableSelect = ({ items, value, onChange, placeholder }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState("");
    const wrapperRef = useRef(null);

    // Close on click outside
    useEffect(() => {
        function handleClickOutside(event) {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [wrapperRef]);

    const selectedItem = items.find(i => i.id === value);
    const filteredItems = items.filter(i =>
        i.name.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="relative w-48" ref={wrapperRef}>
            <button
                type="button"
                onClick={() => { setIsOpen(!isOpen); setSearch(""); }}
                className="w-full text-left border border-gray-200 rounded-lg text-xs py-1.5 px-3 flex items-center justify-between bg-white focus:ring-2 focus:ring-blue-500 hover:border-blue-300 transition-all"
            >
                <span className={cn("truncate", !selectedItem && "text-gray-400")}>
                    {selectedItem ? selectedItem.name : placeholder}
                </span>
                <ChevronRight className={cn("w-3 h-3 text-gray-400 transition-transform", isOpen ? "rotate-90" : "rotate-0")} />
            </button>

            {isOpen && (
                <div className="absolute z-50 top-full left-0 w-64 mt-1 bg-white border border-gray-200 rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in-95 origin-top-left">
                    <div className="p-2 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
                        <Search className="w-3 h-3 text-gray-400" />
                        <input
                            autoFocus
                            className="w-full bg-transparent border-none text-xs focus:ring-0 p-0"
                            placeholder="Tìm..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <div className="max-h-48 overflow-y-auto">
                        {filteredItems.length > 0 ? (
                            filteredItems.map(item => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => { onChange(item.id); setIsOpen(false); }}
                                    className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 flex items-center justify-between group"
                                >
                                    <span className="font-medium text-gray-700 truncate">{item.name}</span>
                                    {item.id === value && <CheckCircle2 className="w-3 h-3 text-blue-600" />}
                                </button>
                            ))
                        ) : (
                            <div className="p-3 text-center text-xs text-gray-400">
                                Không tìm thấy
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default function Products() {
    const { products, inventory, updateProduct, addProduct, deleteProduct, isLoading } = useStore();
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [search, setSearch] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("ALL");
    const [sortConfig, setSortConfig] = useState({ key: 'fbaStock', direction: 'asc' });

    // Image Upload State
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef(null);

    // Modal State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalProduct, setModalProduct] = useState({ name: "", sku: "", asin: "", imageUrl: "", category: "" });
    const [isEdit, setIsEdit] = useState(false);


    // Column Resizing State
    const [colWidths, setColWidths] = useState(() => {
        const saved = localStorage.getItem("TABLE_COL_WIDTHS_PRODUCTS");
        return saved ? JSON.parse(saved) : {
            name: 300,
            unitCost: 150,
            sku: 180,
            localStock: 85,
            maxBuildable: 160,
            fbaStock: 120,
            daysOfSupply: 120,
            inbound: 100,
            actions: 100
        };
    });

    // Save to localStorage whenever widths change
    useEffect(() => {
        localStorage.setItem("TABLE_COL_WIDTHS_PRODUCTS", JSON.stringify(colWidths));
    }, [colWidths]);
    const resizingRef = useRef(null);

    const COLUMNS = [
        { key: 'name' },
        { key: 'unitCost' },
        { key: 'sku' },
        { key: 'localStock' },
        { key: 'maxBuildable' },
        { key: 'fbaStock' },
        { key: 'daysOfSupply' },
        { key: 'inbound' },
        { key: 'actions' }
    ];

    const startResize = (e, key) => {
        e.preventDefault();
        const startX = e.clientX;
        const startWidth = colWidths[key];
        const colElement = document.getElementById(`col-${key}`);

        // Visual feedback
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';

        let currentWidth = startWidth;
        let animationFrameId;

        const onMouseMove = (moveEvent) => {
            const currentX = moveEvent.clientX;
            const diff = currentX - startX;
            currentWidth = Math.max(50, startWidth + diff); // Min width 50px

            // Direct DOM update for performance (no re-renders)
            if (colElement) {
                requestAnimationFrame(() => {
                    colElement.style.width = `${currentWidth}px`;
                });
            }
        };

        const onMouseUp = () => {
            // Commit final width to React state
            setColWidths(prev => ({
                ...prev,
                [key]: currentWidth
            }));

            // Clean up
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
            if (animationFrameId) cancelAnimationFrame(animationFrameId);

            document.body.style.cursor = 'default';
            document.body.style.userSelect = '';
        };

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    };

    // Edit State (BOM)
    const [isEditingBOM, setIsEditingBOM] = useState(false);
    const [editRecipe, setEditRecipe] = useState([]); // Array of { materialId, quantity }
    const [newMaterialId, setNewMaterialId] = useState(""); // For adding component

    // --- COMPUTED ---
    const uniqueCategories = useMemo(() => {
        const cats = new Set(products.map(p => p.category).filter(Boolean));
        return ["ALL", ...Array.from(cats).sort()];
    }, [products]);

    // --- ACTIONS ---
    const handleSort = (key) => {
        let direction = 'asc';
        if (sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    const openProductModal = (product = null) => {
        if (product) {
            setModalProduct({ ...product });
            setIsEdit(true);
        } else {
            setModalProduct({ name: "", sku: "", asin: "", imageUrl: "", category: "", localStock: 0, fbaStock: 0, velocity: 0 });
            setIsEdit(false);
        }
        setIsModalOpen(true);
    };

    const handleSaveProduct = async () => {
        const productToSave = { ...modalProduct };
        setIsModalOpen(false); // Close immediately (Optimistic UI)

        try {
            if (isEdit) {
                updateProduct(productToSave.sku, productToSave);
            } else {
                addProduct(productToSave);
            }
        } catch (err) {
            console.error("Save failed:", err);
            alert("Lưu thất bại. Vui lòng thử lại.");
        }
    };

    const handleDelete = async (sku) => {
        if (window.confirm(`Bạn có chắc muốn xóa sản phẩm ${sku}? Hành động này sẽ xóa cả BOM đi kèm.`)) {
            await deleteProduct(sku);
        }
    };

    const openDrawer = (product) => {
        setSelectedProduct(product);
        setEditRecipe(product.recipe ? [...product.recipe] : []);
        setIsEditingBOM(false);
    };

    const handleSaveBOM = () => {
        if (selectedProduct) {
            setStoreUpdateBOM(selectedProduct.sku, editRecipe);
            setIsEditingBOM(false);
            setSelectedProduct(prev => ({ ...prev, recipe: editRecipe }));
        }
    };

    const { updateProductBOM: setStoreUpdateBOM } = useStore();

    const handleAddIngredient = () => {
        if (!newMaterialId) return;
        if (editRecipe.find(r => r.materialId === newMaterialId)) return; // Already exists
        setEditRecipe([...editRecipe, { materialId: newMaterialId, quantity: 1 }]);
        setNewMaterialId("");
    };

    const handleRemoveIngredient = (materialId) => {
        setEditRecipe(editRecipe.filter(r => r.materialId !== materialId));
    };

    const handleQuantityChange = (materialId, newQty) => {
        setEditRecipe(editRecipe.map(r => r.materialId === materialId ? { ...r, quantity: Number(newQty) } : r));
    };

    const editCost = useMemo(() => {
        return editRecipe.reduce((acc, item) => {
            const mat = inventory.find(m => m.id === item.materialId);
            return acc + ((mat?.cost || 0) * item.quantity);
        }, 0);
    }, [editRecipe, inventory]);

    // Handle File Upload
    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setIsUploading(true);
        try {
            const result = await uploadImage(file, "1IWhw2j92AmledFzihWYsPUxYQ6iW58-d");
            if (result.status === "success") {
                setModalProduct(prev => ({ ...prev, imageUrl: result.url }));
            } else {
                alert("Upload failed: " + result.message);
            }
        } catch (error) {
            console.error(error);
            alert("Upload error");
        } finally {
            setIsUploading(false);
            // Reset input
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    // --- COMPUTED: Enrich Product Data ---
    const enrichedProducts = useMemo(() => {
        return (products || []).map(product => {
            let unitCost = 0;
            let maxBuildable = 999999;
            let bottleneck = null;

            if (product.recipe) {
                product.recipe.forEach(item => {
                    const material = inventory.find(m => m.id === item.materialId);
                    if (material) {
                        unitCost += (material.cost || 0) * item.quantity;
                        const canMake = Math.floor((material.stock || 0) / item.quantity);
                        if (canMake < maxBuildable) {
                            maxBuildable = canMake;
                            bottleneck = material.name;
                        }
                    } else {
                        maxBuildable = 0;
                    }
                });
            } else {
                maxBuildable = 0;
            }

            const fbaStock = Number(product.fbaStock || 0);
            const velocity = Number(product.velocity || 0);
            const daysOfSupply = velocity > 0 ? Math.floor(fbaStock / velocity) : 999;
            const localStock = Number(product.localStock || 0);

            return {
                ...product,
                unitCost,
                maxBuildable,
                bottleneck,
                fbaStock,
                avgDailySales: velocity,
                daysOfSupply,
                localStock
            };
        });
    }, [products, inventory]);

    // Filter & Sort
    const filteredAndSortedProducts = useMemo(() => {
        let items = enrichedProducts.filter(p => {
            const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase()) ||
                p.sku.toLowerCase().includes(search.toLowerCase());
            const matchesCategory = categoryFilter === "ALL" || p.category === categoryFilter;

            return matchesSearch && matchesCategory;
        });

        if (sortConfig.key) {
            items.sort((a, b) => {
                let aValue = a[sortConfig.key];
                let bValue = b[sortConfig.key];

                // Handle string sorting explicitly
                if (typeof aValue === 'string') {
                    aValue = aValue.toLowerCase();
                    bValue = bValue.toLowerCase();
                    return sortConfig.direction === 'asc'
                        ? aValue.localeCompare(bValue)
                        : bValue.localeCompare(aValue);
                }

                // Handle number sorting
                if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
                if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
                return 0;
            });
        }
        return items;
    }, [enrichedProducts, search, categoryFilter, sortConfig]);

    const SortIcon = ({ columnKey }) => {
        if (sortConfig.key !== columnKey) return <ArrowUpDown className="w-3 h-3 text-gray-300 ml-1 inline-block" />;
        return sortConfig.direction === 'asc'
            ? <TrendingUp className="w-3 h-3 text-blue-600 ml-1 inline-block" />
            : <TrendingUp className="w-3 h-3 text-blue-600 ml-1 inline-block rotate-180" />;
    };

    const ThSortable = ({ label, columnKey, className, align = "left", resizable = true }) => (
        <th
            className={cn(
                "px-4 py-3 cursor-pointer hover:bg-gray-100 transition-colors select-none relative group",
                className,
                align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left"
            )}
            onClick={() => handleSort(columnKey)}
        >
            <div className={cn("flex items-center gap-1 overflow-hidden", align === "right" ? "justify-end" : align === "center" ? "justify-center" : "justify-start")}>
                <span className="truncate" title={label}>{label}</span> <SortIcon columnKey={columnKey} />
            </div>
            {resizable && columnKey && (
                <div
                    className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize z-50 flex justify-end transform translate-x-1/2"
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => startResize(e, columnKey)}
                >
                    {/* Visual Line */}
                    <div className="w-[2px] h-full bg-blue-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
            )}
        </th>
    );

    return (
        <div className="space-y-6 flex flex-col h-full">
            {/* Header */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Bảng Định Mức Sản Xuất (Products)</h1>
                    <div className="flex items-center gap-3 mt-1">
                        <p className="text-gray-500">Quản lý BOM, Giá Vốn & Phân Loại Sản Phẩm</p>
                        <div className="flex items-center gap-1.5 px-2 py-0.5 bg-blue-50 text-blue-700 rounded-md text-[10px] font-black border border-blue-100">
                            TOTAL: {products.length} SP
                        </div>
                    </div>
                </div>
                <div className="flex gap-3 w-full md:w-auto">
                    {/* Category Filter */}
                    <div className="relative">
                        <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <select
                            className="pl-9 pr-8 py-2 border border-gray-200 rounded-lg text-sm w-full md:w-40 focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none bg-white cursor-pointer"
                            value={categoryFilter}
                            onChange={e => setCategoryFilter(e.target.value)}
                        >
                            <option value="ALL">Tất Cả Loại</option>
                            {uniqueCategories.filter(c => c !== 'ALL').map(c => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                        </select>
                    </div>

                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Tìm SKU, Tên..."
                            className="pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm w-full md:w-64 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                    </div>
                    <button
                        onClick={() => openProductModal()}
                        className="bg-blue-600 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 hover:bg-blue-700 transition-colors shadow-lg active:scale-95 whitespace-nowrap"
                    >
                        <Plus className="w-4 h-4" /> Thêm SP
                    </button>
                </div>
            </div>

            {/* MASTER GRID */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm flex-1 overflow-hidden flex flex-col">
                <div className="overflow-x-auto overflow-y-auto flex-1 h-full">
                    <table className="w-full text-left border-collapse min-w-[1000px] table-fixed table-dense">
                        <colgroup>
                            {COLUMNS.map(col => (
                                <col
                                    key={col.key}
                                    id={`col-${col.key}`}
                                    style={{ width: colWidths[col.key] }}
                                />
                            ))}
                        </colgroup>
                        <thead className="bg-gray-50 sticky top-0 z-10 text-xs lg:text-sm font-bold text-gray-500 uppercase tracking-wider">
                            <tr className="border-b border-gray-200">
                                <th colSpan="3" className="px-4 py-2 border-r border-gray-200 bg-gray-100">Thông Tin Sản Phẩm</th>
                                <th colSpan="2" className="px-4 py-2 border-r border-gray-200 text-center bg-blue-50/50 text-blue-700">Trạng Thái SX</th>
                                <th colSpan="3" className="px-4 py-2 text-center bg-purple-50/50 text-purple-700">Sức Khỏe FBA</th>
                                <th className="px-4 py-2 text-center">Hành Động</th>
                            </tr>
                            <tr className="border-b border-gray-200 bg-gray-50">
                                <ThSortable label="Sản Phẩm" columnKey="name" />
                                <ThSortable label="BOM / Giá Vốn" columnKey="unitCost" />
                                <ThSortable label="SKU / ASIN / Loại" columnKey="sku" className="border-r border-gray-200" />

                                <ThSortable label="Tồn Kho Local" columnKey="localStock" align="right" />
                                <ThSortable label="Có Thể SX" columnKey="maxBuildable" align="center" className="border-r border-gray-200" />

                                <ThSortable label="Tồn FBA" columnKey="fbaStock" align="right" />
                                <ThSortable label="Ngày Tồn" columnKey="daysOfSupply" align="center" />
                                <ThSortable label="Đang Gửi" columnKey="inbound" align="right" />

                                <th className="px-6 py-3"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {filteredAndSortedProducts.map(product => {
                                // Status Badges
                                let fbaStatusColor = "bg-green-100 text-green-700";
                                if (product.daysOfSupply < 21) fbaStatusColor = "bg-red-100 text-red-700";
                                else if (product.daysOfSupply < 60) fbaStatusColor = "bg-yellow-100 text-yellow-700";

                                return (
                                    <tr key={product.sku} className="hover:bg-gray-50 transition-colors group">
                                        {/* Product Info */}
                                        <td className="px-4 py-2">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-gray-100 rounded-lg overflow-hidden border border-gray-200 shrink-0">
                                                    <img src={getDriveDirectLink(product.imageUrl)} className="w-full h-full object-cover" alt="" referrerPolicy="no-referrer" />
                                                </div>
                                                <div className="flex flex-col max-w-[180px]">
                                                    <span className="font-bold text-gray-900 text-sm line-clamp-2" title={product.name}>{product.name}</span>
                                                    {product.category && (
                                                        <span className="inline-flex items-center gap-1 w-fit mt-0.5 px-1.5 py-0.5 rounded bg-gray-100 text-[10px] font-bold text-gray-600">
                                                            <Tag className="w-2.5 h-2.5" /> {product.category}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-2">
                                            <div className="flex flex-col gap-1 items-start">
                                                <button
                                                    onClick={() => openDrawer(product)}
                                                    className="flex items-center gap-1.5 px-2 py-0.5 bg-gray-100 hover:bg-gray-200 rounded text-[10px] font-semibold text-gray-700 transition-colors"
                                                >
                                                    <Layers className="w-3 h-3" /> {product.recipe?.length || 0} Nguyên Liệu
                                                </button>
                                                <span className="text-sm font-medium text-gray-500">
                                                    {product.unitCost.toLocaleString()} ₫
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-2 border-r border-gray-200">
                                            <div className="flex flex-col">
                                                <span className="font-mono text-sm text-gray-900 font-bold">{product.sku}</span>
                                                <a href={`https://www.amazon.com/dp/${product.asin}`} target="_blank" rel="noreferrer" className="text-xs text-blue-500 hover:underline flex items-center gap-1">
                                                    {product.asin} <ExternalLink className="w-2 h-2" />
                                                </a>
                                            </div>
                                        </td>

                                        {/* Manufacturing Status */}
                                        <td className="px-4 py-2 text-right">
                                            <div className="flex flex-col items-end leading-tight">
                                                <span className="text-sm font-bold text-gray-900">{product.localStock}</span>
                                                <span className="text-[10px] text-gray-500 uppercase font-medium">unit</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-2 border-r border-gray-200">
                                            <div className="flex flex-col items-center leading-tight">
                                                <span className="text-[10px] font-black text-gray-400 uppercase tracking-tighter">Tối Đa</span>
                                                <span className={cn(
                                                    "font-black text-sm",
                                                    product.maxBuildable < 20 ? "text-red-600" : "text-green-600"
                                                )}>
                                                    {product.maxBuildable.toLocaleString()}
                                                </span>
                                                {product.maxBuildable < 20 && (
                                                    <span className="text-[9px] text-red-500 font-bold line-clamp-1" title={`Thiếu: ${product.bottleneck}`}>
                                                        Thiếu: {product.bottleneck}
                                                    </span>
                                                )}
                                            </div>
                                        </td>

                                        {/* FBA Health */}
                                        <td className="px-4 py-2 text-right">
                                            <div className="font-bold text-gray-900 text-sm flex items-center justify-end gap-1">
                                                {product.fbaStock > 5000 && <AlertTriangle className="w-3 h-3 text-orange-500" title="Overstock! > 5000 units" />}
                                                {product.fbaStock}
                                            </div>
                                            <div className="text-xs text-gray-400">{product.avgDailySales} đơn/ngày</div>
                                        </td>
                                        <td className="px-4 py-2 text-center">
                                            <span className={cn("px-2 py-0.5 rounded-full text-xs font-bold whitespace-nowrap", fbaStatusColor)}>
                                                {product.daysOfSupply} Ngày
                                            </span>
                                        </td>
                                        <td className="px-4 py-2 text-right text-gray-500 font-mono text-xs">
                                            {product.inbound || 0}
                                        </td>

                                        {/* Actions */}
                                        <td className="px-4 py-2">
                                            <div className="flex gap-1 justify-end">
                                                <button
                                                    onClick={() => openProductModal(product)}
                                                    className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                                    title="Sửa sản phẩm"
                                                >
                                                    <Edit2 className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(product.sku)}
                                                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                    title="Xóa sản phẩm"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                                <Link to="/production" className="p-1.5 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors" title="Lập kế hoạch">
                                                    <TrendingUp className="w-3.5 h-3.5" />
                                                </Link>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* SIDE DRAWER: BOM DETAILS */}
            {selectedProduct && (
                <div className="fixed inset-0 z-50 flex justify-end bg-black/20 backdrop-blur-[1px]">
                    <div className="absolute inset-0" onClick={() => setSelectedProduct(null)}></div>
                    <div className="relative w-full max-w-md h-full bg-white shadow-2xl animate-in slide-in-from-right duration-300 flex flex-col">

                        {/* Drawer Header */}
                        <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                            <div>
                                <h2 className="font-bold text-xl text-gray-900">{selectedProduct.name}</h2>
                                <p className="text-sm text-gray-500 font-mono">{selectedProduct.sku}</p>
                            </div>
                            <button onClick={() => setSelectedProduct(null)} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
                                <X className="w-5 h-5 text-gray-500" />
                            </button>
                        </div>

                        {/* Drawer Content */}
                        <div className="overflow-y-auto flex-1 p-6 space-y-8">

                            {/* Cost Breakdown */}
                            <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
                                <h3 className="text-sm font-bold text-blue-800 uppercase mb-1">Giá Vốn Dự Kiến</h3>
                                <p className="text-3xl font-bold text-blue-700">
                                    {(isEditingBOM ? editCost : selectedProduct.unitCost).toLocaleString()} ₫
                                </p>
                                <p className="text-xs text-blue-500 mt-1">Dựa trên giá nguyên liệu hiện tại</p>
                            </div>

                            {/* BOM Table */}
                            <div>
                                <div className="flex justify-between items-center mb-3">
                                    <h3 className="text-sm font-bold text-gray-900 uppercase flex items-center gap-2">
                                        <Layers className="w-4 h-4" /> Định Mức Nguyên Liệu ({isEditingBOM ? editRecipe.length : selectedProduct.recipe?.length || 0})
                                    </h3>
                                    {isEditingBOM && (
                                        <div className="flex gap-2">
                                            <SearchableSelect
                                                items={inventory.filter(m => !editRecipe.find(r => r.materialId === m.id))}
                                                value={newMaterialId}
                                                onChange={setNewMaterialId}
                                                placeholder="+ Thêm vật tư..."
                                            />
                                            <button
                                                onClick={handleAddIngredient}
                                                disabled={!newMaterialId}
                                                className="bg-blue-600 text-white px-2 py-1 rounded-lg text-xs font-bold disabled:opacity-50"
                                            >Thêm</button>
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-3">
                                    {(isEditingBOM ? editRecipe : selectedProduct.recipe || []).map((ingredient, idx) => {
                                        const material = inventory.find(m => m.id === ingredient.materialId);
                                        const stock = material ? material.stock : 0;
                                        const canMake = Math.floor(stock / ingredient.quantity);
                                        const isBottleneck = !isEditingBOM && (canMake === selectedProduct.maxBuildable);

                                        return (
                                            <div key={idx} className={cn(
                                                "flex items-center justify-between p-3 rounded-xl border transition-all",
                                                isBottleneck ? "bg-red-50 border-red-200" : "bg-white border-gray-100"
                                            )}>
                                                <div className="flex items-center gap-3">
                                                    {isEditingBOM && (
                                                        <button
                                                            onClick={() => handleRemoveIngredient(ingredient.materialId)}
                                                            className="text-gray-400 hover:text-red-500"
                                                        >
                                                            <X className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                    <div className="w-10 h-10 rounded-lg bg-gray-100 border border-gray-200 overflow-hidden shrink-0">
                                                        <img src={material?.imageUrl} className="w-full h-full object-cover" />
                                                    </div>
                                                    <div>
                                                        <p className="font-bold text-gray-800 text-sm line-clamp-1">{material ? material.name : ingredient.materialId}</p>
                                                        {isBottleneck && (
                                                            <span className="text-[10px] font-bold text-red-600 bg-red-100 px-1.5 py-0.5 rounded">
                                                                THIẾU
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="text-right">
                                                    <div className="text-sm font-bold text-gray-900 flex items-center justify-end gap-2">
                                                        {isEditingBOM ? (
                                                            <input
                                                                type="number"
                                                                className="w-16 border border-gray-300 rounded text-center p-1 bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                                                                value={ingredient.quantity}
                                                                onChange={e => handleQuantityChange(ingredient.materialId, e.target.value)}
                                                            />
                                                        ) : (
                                                            <span>{ingredient.quantity}</span>
                                                        )}
                                                        <span className="text-gray-500 font-normal">{material?.unit}</span>
                                                    </div>
                                                    {!isEditingBOM && (
                                                        <div className={cn("text-xs font-medium", isBottleneck ? "text-red-500" : "text-gray-400")}>
                                                            Stock: {stock.toLocaleString()}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* Drawer Footer */}
                        <div className="p-4 border-t border-gray-100 bg-gray-50 flex gap-3">
                            {!isEditingBOM ? (
                                <>
                                    <button
                                        onClick={() => setIsEditingBOM(true)}
                                        className="flex-1 py-3 bg-white border border-gray-300 text-gray-700 rounded-xl font-bold hover:bg-gray-100"
                                    >
                                        Sửa BOM
                                    </button>
                                    <Link to="/production" className="flex-1 py-3 bg-black text-white rounded-xl font-bold hover:bg-gray-800 shadow-lg shadow-gray-200 flex items-center justify-center gap-2">
                                        <Package className="w-4 h-4" /> Lập Kế Hoạch SX
                                    </Link>
                                </>
                            ) : (
                                <>
                                    <button
                                        onClick={() => setIsEditingBOM(false)}
                                        className="flex-1 py-3 bg-white border border-gray-300 text-gray-600 rounded-xl font-bold hover:bg-gray-50"
                                    >
                                        Hủy Bỏ
                                    </button>
                                    <button
                                        onClick={handleSaveBOM}
                                        className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 shadow-lg shadow-blue-200"
                                    >
                                        Lưu Thay Đổi
                                    </button>
                                </>
                            )}
                        </div>

                    </div>
                </div>
            )}
            {/* PRODUCT MODAL (ADD/EDIT) */}
            {isModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                            <h2 className="text-xl font-black text-gray-900 flex items-center gap-2">
                                {isEdit ? <Edit2 className="w-5 h-5 text-blue-600" /> : <Plus className="w-5 h-5 text-green-600" />}
                                {isEdit ? 'Chỉnh Sửa Sản Phẩm' : 'Thêm Sản Phẩm Mới'}
                            </h2>
                            <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-gray-200 rounded-full transition-colors font-bold text-gray-400">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-6 space-y-6">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1 col-span-2">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1">Tên Sản Phẩm</label>
                                    <input
                                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold"
                                        placeholder="Ví dụ: Kệ Đựng Mỹ Phẩm Acrylic"
                                        value={modalProduct.name}
                                        onChange={e => setModalProduct({ ...modalProduct, name: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1">Mã SKU</label>
                                    <input
                                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-mono font-bold disabled:opacity-50"
                                        placeholder="BR-123"
                                        value={modalProduct.sku}
                                        onChange={e => setModalProduct({ ...modalProduct, sku: e.target.value })}
                                        disabled={isEdit}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1">Mã ASIN (Amazon)</label>
                                    <input
                                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-mono font-bold"
                                        placeholder="B0XXXXXXX"
                                        value={modalProduct.asin}
                                        onChange={e => setModalProduct({ ...modalProduct, asin: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1 col-span-2">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1">Danh Mục (Category)</label>
                                    <div className="relative">
                                        <input
                                            className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold"
                                            placeholder="Chọn hoặc nhập mới (Jar, Sticker...)"
                                            list="category-suggestions"
                                            value={modalProduct.category || ""}
                                            onChange={e => setModalProduct({ ...modalProduct, category: e.target.value })}
                                        />
                                        <datalist id="category-suggestions">
                                            {uniqueCategories.filter(c => c !== 'ALL').map(c => (
                                                <option key={c} value={c} />
                                            ))}
                                        </datalist>
                                    </div>
                                </div>



                                <div className="space-y-1 col-span-2 pt-2 border-t border-gray-100">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1">Ảnh Sản Phẩm (URL)</label>
                                    <div className="flex gap-3">
                                        <div className="relative flex-1">
                                            <input
                                                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-medium text-xs pr-10"
                                                placeholder="https://images.com/..."
                                                value={modalProduct.imageUrl}
                                                onChange={e => setModalProduct({ ...modalProduct, imageUrl: e.target.value })}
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
                                        {modalProduct.imageUrl && (
                                            <div className="w-12 h-12 rounded-xl border border-gray-200 overflow-hidden shrink-0 shadow-inner">
                                                <img src={getDriveDirectLink(modalProduct.imageUrl)} className="w-full h-full object-cover" />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="p-6 border-t border-gray-100 bg-gray-50 flex gap-4">
                            <button
                                onClick={() => setIsModalOpen(false)}
                                className="flex-1 py-3 px-4 rounded-xl font-bold text-gray-500 hover:bg-gray-200 transition-colors"
                            >
                                HỦY
                            </button>
                            <button
                                onClick={handleSaveProduct}
                                disabled={!modalProduct.name || !modalProduct.sku}
                                className="flex-[2] py-3 px-6 bg-blue-600 text-white rounded-xl font-black hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 disabled:opacity-50 active:scale-95"
                            >
                                {isEdit ? 'LƯU THAY ĐỔI' : 'TẠO SẢN PHẨM'}
                            </button>
                        </div>
                    </div>
                </div>
            )
            }


            {/* GLOBAL LOADING OVERLAY */}
            {
                isLoading && (
                    <div className="fixed inset-0 z-[200] bg-white/40 backdrop-blur-[2px] flex items-center justify-center">
                        <div className="bg-white p-6 rounded-3xl shadow-2xl flex flex-col items-center gap-4 border border-gray-100">
                            <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                            <p className="font-black text-blue-600 text-[10px] uppercase tracking-widest animate-pulse">Syncing with Sheets...</p>
                        </div>
                    </div>
                )
            }
        </div >
    );
}
