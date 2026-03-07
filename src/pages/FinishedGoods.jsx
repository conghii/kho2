import { useState, useMemo, useRef } from "react";
import { useStore } from "../lib/store";
import {
    ShoppingCart, Package, ArrowUpRight, Search, Filter, SortDesc, Download,
    MoreHorizontal, ExternalLink, RefreshCw, AlertTriangle, Eye, Truck, History as HistoryIcon, Edit, FileSpreadsheet, Upload
} from "lucide-react";
import { cn, getDriveDirectLink } from "../lib/utils";
import Papa from 'papaparse';
import * as XLSX from 'xlsx';

const stringToColor = (str) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
    return '#' + '00000'.substring(0, 6 - c.length) + c;
};

const getInitials = (name) => {
    if (!name) return "?";
    const words = name.trim().split(/\s+/);
    if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
    return name.substring(0, 2).toUpperCase();
};

const ThSortable = ({ label, columnKey, className, align = "left", colSpan = 1, sortConfig, onSort }) => {
    const isActiveSort = sortConfig.key === columnKey;
    return (
        <th
            colSpan={colSpan}
            className={cn(
                "px-4 py-3 text-xs uppercase tracking-wide text-gray-500 font-semibold cursor-pointer hover:bg-gray-100 transition-colors select-none group border-b border-gray-200 bg-white sticky top-0 z-10",
                className,
                align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left"
            )}
            onClick={() => onSort(columnKey)}
        >
            <div className={cn("flex items-center gap-1", align === "right" ? "justify-end" : align === "center" ? "justify-center" : "justify-start")}>
                {label}
                <ArrowUpRight className={cn(
                    "w-3 h-3 transition-all",
                    isActiveSort ? "opacity-100 text-indigo-600" : "opacity-0 group-hover:opacity-30",
                    isActiveSort && sortConfig.direction === 'desc' ? "rotate-90" : "rotate-45"
                )} />
            </div>
        </th>
    );
};

export default function FinishedGoods() {
    // ---- STATE & STORE ----
    const { products, salesHistory, processAmazonSales, updateFbaInventory } = useStore();
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all"); // 'all', 'active', 'inactive'
    const [stockFilter, setStockFilter] = useState("all"); // 'all', 'low', 'healthy'
    const [sortConfig, setSortConfig] = useState({ key: 'stockHealthScore', direction: 'asc' });

    // Pagination & Settings
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(50);
    const [density, setDensity] = useState("compact"); // 'compact', 'comfortable', 'expanded'

    // Loading/Sync simulation
    const isSyncing = false;

    // Use existing file upload logic adapted for "Nhập báo cáo"
    const fileInputRef = useRef(null);
    const fbaFileInputRef = useRef(null);
    const [isUploading, setIsUploading] = useState(false);
    const [isFbaUploading, setIsFbaUploading] = useState(false);
    const [fbaUploadResult, setFbaUploadResult] = useState(null);

    // ---- DATA PROCESSING ----
    const enrichedProducts = useMemo(() => {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const todayStr = new Date().toISOString().split('T')[0];

        return products.map(p => {
            // Velocity Calculation
            const todaySales = (salesHistory || [])
                .filter(s => {
                    if (!s.asin || s.asin !== p.asin) return false;
                    const sDate = s.date instanceof Date ? s.date.toISOString() : String(s.date || "");
                    return sDate.startsWith(todayStr);
                })
                .reduce((acc, s) => acc + Number(s.qty), 0);

            const sevenDayTotal = (salesHistory || [])
                .filter(s => {
                    if (!s.asin || s.asin !== p.asin) return false;
                    const d = s.date instanceof Date ? s.date : new Date(s.date);
                    return d >= sevenDaysAgo;
                })
                .reduce((acc, s) => acc + Number(s.qty), 0);

            const velocity7d = Math.round((sevenDayTotal / 7) * 10) / 10;
            const fbaStock = p.fbaStock || 0;
            const localStock = p.localStock || 0;
            const daysOfSupply = velocity7d > 0 ? Math.floor(fbaStock / velocity7d) : null; // null means infinite/no data

            // Stock Health logic (1=red, 2=yellow, 3=green)
            let stockHealthScore = 3;
            if (localStock === 0) {
                if (daysOfSupply !== null) {
                    if (daysOfSupply < 7) stockHealthScore = 1;
                    else if (daysOfSupply < 30) stockHealthScore = 2;
                } else if (fbaStock === 0) {
                    stockHealthScore = 1;
                }
            }

            // "Active" logic (simplified: > 0 stock or recent sales)
            const isActive = fbaStock > 0 || localStock > 0 || sevenDayTotal > 0;

            return {
                ...p,
                fbaStock,
                localStock,
                velocityToday: todaySales,
                velocity7d,
                daysOfSupply,
                stockHealthScore,
                isActive
            };
        });
    }, [products, salesHistory]);

    // FILTER & SORT
    const filteredAndSorted = useMemo(() => {
        let items = [...enrichedProducts];

        // Search
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            items = items.filter(p =>
                (p.name && p.name.toLowerCase().includes(q)) ||
                (p.sku && p.sku.toLowerCase().includes(q)) ||
                (p.asin && p.asin.toLowerCase().includes(q))
            );
        }

        // Status Filter
        if (statusFilter === 'active') items = items.filter(p => p.isActive);
        if (statusFilter === 'inactive') items = items.filter(p => !p.isActive);

        // Stock Filter
        if (stockFilter === 'low') items = items.filter(p => p.daysOfSupply !== null && p.daysOfSupply < 7);
        if (stockFilter === 'healthy') items = items.filter(p => p.daysOfSupply === null || p.daysOfSupply >= 30);

        // Sort
        items.sort((a, b) => {
            let aValue = a[sortConfig.key];
            let bValue = b[sortConfig.key];

            // Handle nulls in daysOfSupply
            if (sortConfig.key === 'daysOfSupply') {
                if (aValue === null) aValue = 999999;
                if (bValue === null) bValue = 999999;
            }

            // Handle custom stockHealthScore sort
            if (sortConfig.key === 'stockHealthScore') {
                if (a.stockHealthScore === b.stockHealthScore) {
                    return sortConfig.direction === 'asc' ? a.fbaStock - b.fbaStock : b.fbaStock - a.fbaStock;
                }
                return sortConfig.direction === 'asc' ? a.stockHealthScore - b.stockHealthScore : b.stockHealthScore - a.stockHealthScore;
            }

            if (typeof aValue === 'string') {
                aValue = aValue.toLowerCase();
                bValue = bValue.toLowerCase();
                return sortConfig.direction === 'asc' ? aValue.localeCompare(bValue) : bValue.localeCompare(aValue);
            }

            if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
            if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        });

        return items;
    }, [enrichedProducts, searchQuery, statusFilter, stockFilter, sortConfig]);

    // PAGINATION
    const totalItems = filteredAndSorted.length;
    const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
    const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

    const paginatedItems = filteredAndSorted.slice(
        (validCurrentPage - 1) * itemsPerPage,
        validCurrentPage * itemsPerPage
    );

    // ---- TOP CARDS CALCULATION ----
    const stats = useMemo(() => {
        const todaySalesTotal = enrichedProducts.reduce((acc, p) => acc + p.velocityToday, 0);
        const totalFbaStock = enrichedProducts.reduce((acc, p) => acc + p.fbaStock, 0);
        const totalLocalStock = enrichedProducts.reduce((acc, p) => acc + p.localStock, 0);

        let bestSeller = null;
        let maxSales = -1;
        enrichedProducts.forEach(p => {
            if (p.velocityToday > maxSales) {
                maxSales = p.velocityToday;
                bestSeller = p;
            }
        });

        // Check if ANY sales exist ever
        const hasAnySalesData = (salesHistory || []).length > 0;

        // Check if we can collapse sales columns (all 0)
        let allZeroSales = true;
        for (const p of enrichedProducts) {
            if (p.velocityToday > 0 || p.velocity7d > 0) {
                allZeroSales = false;
                break;
            }
        }

        return { todaySalesTotal, totalFbaStock, totalLocalStock, bestSeller, hasAnySalesData, allZeroSales };
    }, [enrichedProducts, salesHistory]);


    // ---- ACTIONS ----
    const handleSort = (key) => {
        setSortConfig(current => ({
            key,
            direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
        }));
    };

    const handleFileUploadWrapper = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setIsUploading(true);
        const reader = new FileReader();

        const processData = async (rawRows) => {
            const findKey = (row, patterns) => {
                const keys = Object.keys(row);
                return keys.find(k => {
                    const normalized = k.toLowerCase().trim();
                    return patterns.some(p => normalized.includes(p.toLowerCase()));
                });
            };

            if (!rawRows || rawRows.length === 0) {
                alert("File rỗng.");
                setIsUploading(false); return;
            }

            // Enhanced Column Detection — prefer Child ASIN over Parent ASIN
            const keys = Object.keys(rawRows[0]);
            // First try to find child ASIN column specifically
            let asinKey = keys.find(k => k.toLowerCase().includes('child') && k.toLowerCase().includes('asin'));
            // If no child ASIN column, fall back to any ASIN column that is NOT parent
            if (!asinKey) {
                asinKey = keys.find(k => k.toLowerCase().includes('asin') && !k.toLowerCase().includes('parent'));
            }
            // Last resort: any ASIN column
            if (!asinKey) {
                asinKey = findKey(rawRows[0], ['asin', 'product-asin', 'ma asin', 'mã asin']);
            }

            const skuKey = findKey(rawRows[0], ['sku', 'merchant-sku', 'mã sku', 'seller-sku']);
            const qtyKey = findKey(rawRows[0], ['units ordered', 'quantity', 'số lượng', 'so luong', 'qty', 'units-ordered', 'unitsordered', 'total-units']);
            const dateKey = findKey(rawRows[0], ['date', 'ngày', 'ngay', 'purchase-date', 'time', 'reporting-date']);
            const revenueKey = findKey(rawRows[0], ['gross revenue', 'revenue', 'doanh thu', 'sales', 'order-item-paid-amount', 'total-sales', 'ordered product sales']);

            // Robust Date Detection from File Name
            let filenameDate = null;
            // Try standard format first: YYYY-MM-DD or DD-MM-YYYY
            let dateMatch = file.name.match(/(\d{4}[-/]\d{1,2}[-/]\d{1,2})/);
            if (dateMatch) {
                filenameDate = dateMatch[0].replace(/\//g, '-');
            } else {
                // Try Amazon BusinessReport format: "BusinessReport-M-DD-YY" or "M-DD-YY"
                dateMatch = file.name.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
                if (dateMatch) {
                    let [, m, d, y] = dateMatch;
                    // If year is 2 digits, prefix with "20" (e.g. 26 → 2026)
                    if (y.length === 2) y = '20' + y;
                    filenameDate = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
                }
            }

            const orders = rawRows.map(row => {
                let rowDate = row[dateKey];
                if (!rowDate || rowDate === "") {
                    rowDate = filenameDate || new Date().toISOString().split('T')[0];
                }

                return {
                    asin: String(row[asinKey] || "").trim().toUpperCase(),
                    sku: String(row[skuKey] || "").trim(),
                    qty: Number((row[qtyKey] || '').toString().replace(/,/g, '') || 1),
                    revenue: Number((row[revenueKey] || '0').toString().replace(/[^0-9.]/g, '') || 0),
                    date: rowDate
                };
            }).filter(o => o.asin && !isNaN(o.qty) && o.qty > 0);

            if (orders.length > 0) {
                const totalUnits = orders.reduce((sum, o) => sum + o.qty, 0);
                const totalRev = orders.reduce((sum, o) => sum + o.revenue, 0);
                const confirmed = confirm(
                    `📊 Phát hiện ${orders.length} dòng dữ liệu:\n` +
                    `• Tổng số lượng: ${totalUnits}\n` +
                    `• Doanh thu: $${totalRev.toLocaleString()}\n` +
                    `• Ngày được nhận diện: ${orders[0].date}\n\n` +
                    `Bạn có muốn xác nhận nhập vào hệ thống?`
                );

                if (confirmed) {
                    await processAmazonSales(orders, file.name);
                    alert("✅ Nhập báo cáo thành công!");
                }
            } else {
                alert("❌ Không tìm thấy dữ liệu hợp lệ (ASIN/Số lượng) trong file.");
            }
            setIsUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        };

        if (file.name.endsWith('.csv')) {
            Papa.parse(file, { header: true, skipEmptyLines: true, complete: (res) => processData(res.data) });
        } else {
            reader.onload = (evt) => {
                const wb = XLSX.read(evt.target.result, { type: 'binary' });
                processData(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]));
            };
            reader.readAsBinaryString(file);
        }
    };

    const handleFbaInventoryUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setIsFbaUploading(true);
        setFbaUploadResult(null);
        const reader = new FileReader();

        const processFbaData = async (rawRows) => {
            const findKey = (row, patterns) => {
                const keys = Object.keys(row);
                return keys.find(k => {
                    const normalized = k.toLowerCase().trim();
                    return patterns.some(p => normalized.includes(p.toLowerCase()));
                });
            };

            if (!rawRows || rawRows.length === 0) {
                alert("File rỗng.");
                setIsFbaUploading(false);
                return;
            }

            const asinKey = findKey(rawRows[0], ['asin', 'product-asin', 'ma asin', 'mã asin', 'ASIN']);
            const qtyKey = findKey(rawRows[0], [
                'afn-fulfillable-quantity', 'fulfillable', 'quantity',
                'afn-warehouse-quantity', 'available', 'tồn fba', 'ton fba',
                'fba stock', 'fbastock', 'số lượng', 'so luong', 'qty',
                'afn-total-quantity', 'total-quantity'
            ]);

            if (!asinKey) {
                alert("Không tìm thấy cột ASIN trong file. Vui lòng kiểm tra lại.");
                setIsFbaUploading(false);
                return;
            }
            if (!qtyKey) {
                alert("Không tìm thấy cột số lượng tồn kho trong file. Vui lòng kiểm tra lại.");
                setIsFbaUploading(false);
                return;
            }

            // Aggregate by ASIN (some reports have multiple rows per ASIN)
            const asinMap = {};
            rawRows.forEach(row => {
                const asin = String(row[asinKey] || "").trim();
                if (!asin) return;
                const qty = Number(String(row[qtyKey] || '0').replace(/,/g, '')) || 0;
                asinMap[asin.toUpperCase()] = (asinMap[asin.toUpperCase()] || 0) + qty;
            });

            const inventoryData = Object.entries(asinMap).map(([asin, qty]) => ({ asin, qty }));

            if (inventoryData.length === 0) {
                alert("Không tìm thấy dữ liệu hợp lệ trong file.");
                setIsFbaUploading(false);
                return;
            }

            const result = await updateFbaInventory(inventoryData);
            setFbaUploadResult(result);

            const msg = `✅ Cập nhật tồn FBA thành công!\n` +
                `• Đã khớp: ${result.matched} sản phẩm\n` +
                `• Tổng ASIN trong file: ${result.total}\n` +
                `• Đồng bộ Sheets: ${result.synced ? '✅ Thành công' : '⏳ Đang xử lý (no-cors)'}` +
                (result.unmatched.length > 0 ? `\n• ASIN không khớp: ${result.unmatched.length}` : '');
            alert(msg);

            setIsFbaUploading(false);
            if (fbaFileInputRef.current) fbaFileInputRef.current.value = "";

            // Clear result after 8 seconds
            setTimeout(() => setFbaUploadResult(null), 8000);
        };

        if (file.name.endsWith('.csv')) {
            Papa.parse(file, { header: true, skipEmptyLines: true, complete: (res) => processFbaData(res.data) });
        } else {
            reader.onload = (evt) => {
                const wb = XLSX.read(evt.target.result, { type: 'binary' });
                processFbaData(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]));
            };
            reader.readAsBinaryString(file);
        }
    };

    return (
        <div className="space-y-3 animate-in fade-in flex flex-col h-[calc(100vh-80px)] overflow-hidden font-sans">

            {/* NO DATA BANNER */}
            {!stats.hasAnySalesData && !stats.allZeroSales && (
                <div className="bg-amber-50 border-l-4 border-amber-400 p-4 rounded-r-lg flex items-start gap-3 shrink-0">
                    <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                    <p className="text-sm text-amber-700 font-medium">
                        ⚠️ Dữ liệu bán hàng chưa sẵn sàng. Các chỉ số bán hàng và ngày dự phòng sẽ hiển thị sau khi có đơn hàng đầu tiên.
                    </p>
                </div>
            )}

            {/* ALL ZERO SALES BANNER */}
            {stats.allZeroSales && (
                <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg flex items-center justify-center gap-2 text-sm text-blue-700 shrink-0">
                    <RefreshCw className="w-4 h-4 text-blue-500" />
                    <span className="font-semibold">⚠️ Dữ liệu bán hàng đang chờ đồng bộ. Các cột bán hàng sẽ cập nhật tự động.</span>
                </div>
            )}

            {/* SYNC INFO BANNER */}
            {isSyncing && (
                <div className="bg-blue-50 border border-blue-100 p-3 rounded-xl flex items-center justify-center gap-2 text-sm text-blue-700 shrink-0">
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Dữ liệu bán hàng đang được đồng bộ từ Amazon...</span>
                </div>
            )}

            {/* 1. TOP SECTION - SUMMARY CARDS */}
            <div className="flex flex-col lg:flex-row gap-3 justify-between items-start shrink-0">
                <div className="flex flex-wrap md:flex-nowrap gap-3 w-full">
                    {/* Card 1: Đơn Hàng Hôm Nay */}
                    <div className="bg-white p-2 md:p-3 rounded-lg border border-gray-100 shadow-sm flex items-center gap-3 flex-1 min-w-[200px]">
                        <div className="w-8 h-8 rounded-lg bg-green-50 flex items-center justify-center border border-green-100 shrink-0">
                            <ShoppingCart className="w-4 h-4 text-green-600" />
                        </div>
                        <div className="flex flex-col shrink-[2]">
                            <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Đơn Hôm Nay</p>
                            <div className="flex items-baseline gap-1.5 mt-0.5">
                                <h3 className="text-sm md:text-base font-black text-gray-900 leading-none">{stats.todaySalesTotal.toLocaleString()}</h3>
                                <span className="text-[10px] text-gray-500 font-medium truncate">đơn đã xử lý</span>
                            </div>
                        </div>
                    </div>

                    {/* Card 2: Sản Phẩm Bán Chạy Nhất */}
                    <div className="bg-white p-2 md:p-3 rounded-lg border border-gray-100 shadow-sm flex items-center gap-3 flex-[2] min-w-[250px]">
                        <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center border border-orange-100 shrink-0">
                            <ArrowUpRight className="w-4 h-4 text-orange-600" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Bán Chạy Nhất</p>
                            {stats.bestSeller && stats.bestSeller.velocityToday > 0 ? (
                                <div className="flex items-center gap-2 mt-0.5">
                                    <h3 className="text-sm md:text-base font-black text-gray-900 leading-none truncate max-w-[200px]">{stats.bestSeller.name}</h3>
                                    <span className="text-[10px] font-bold text-green-600 bg-green-50 px-1.5 py-0.5 rounded shrink-0">{stats.bestSeller.velocityToday} đơn</span>
                                </div>
                            ) : (
                                <p className="text-xs text-gray-400 font-medium italic mt-0.5">Không có dữ liệu</p>
                            )}
                        </div>
                    </div>

                    {/* Card 3: Tổng Tồn Kho */}
                    <div className="bg-white p-2 md:p-3 rounded-lg border border-gray-100 shadow-sm flex items-center gap-3 flex-1 min-w-[200px]">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center border border-indigo-100 shrink-0">
                            <Package className="w-4 h-4 text-indigo-600" />
                        </div>
                        <div>
                            <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Tổng Tồn Kho</p>
                            <div className="flex items-center gap-3 mt-0.5 text-xs">
                                <div><span className="text-gray-500">Local:</span> <span className="font-bold text-gray-900">{stats.totalLocalStock.toLocaleString()}</span></div>
                                <div><span className="text-gray-500">FBA:</span> <span className="font-bold text-gray-900">{stats.totalFbaStock.toLocaleString()}</span></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* 2. TOOLBAR & MASTER LIST */}
            <div className="bg-white rounded-xl shadow-[0_2px_10px_rgba(0,0,0,0.06)] border border-gray-200 overflow-hidden flex flex-col flex-1 h-full min-h-0">
                <div className="p-2 border-b border-gray-100 bg-gray-50/80 flex flex-col sm:flex-row gap-2 items-center justify-between shrink-0">
                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                        <div className="relative w-full sm:w-60 bg-white md:bg-transparent">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Tìm theo SKU, ASIN, tên sản phẩm..."
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                className="w-full pl-8 pr-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                            />
                        </div>

                        <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg px-2 overflow-hidden shrink-0">
                            <span className="text-[10px] font-bold text-gray-400 uppercase hidden sm:block">Trạng thái:</span>
                            <select
                                className="bg-transparent text-xs py-1.5 outline-none font-bold text-gray-700 cursor-pointer"
                                value={statusFilter}
                                onChange={e => setStatusFilter(e.target.value)}
                            >
                                <option value="all">Tất cả</option>
                                <option value="active">Đang hoạt động</option>
                                <option value="inactive">Ngừng bán</option>
                            </select>
                        </div>

                        <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg px-2 overflow-hidden shrink-0">
                            <span className="text-[10px] font-bold text-gray-400 uppercase hidden sm:block">Tồn kho:</span>
                            <select
                                className="bg-transparent text-xs py-1.5 outline-none font-bold text-gray-700 cursor-pointer"
                                value={stockFilter}
                                onChange={e => setStockFilter(e.target.value)}
                            >
                                <option value="all">Tất cả</option>
                                <option value="low">Sắp hết (&lt; 7 ngày)</option>
                                <option value="healthy">Còn nhiều (&ge; 30 ngày)</option>
                            </select>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        {/* Density Toggle */}
                        <div className="flex bg-gray-100 p-0.5 rounded-lg shrink-0">
                            <button
                                title="Hiển thị thu gọn"
                                onClick={() => setDensity('compact')}
                                className={cn("p-1.5 rounded-md transition-shadow", density === 'compact' ? "bg-white shadow-sm text-indigo-600" : "text-gray-500 hover:text-gray-700")}
                            >
                                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="4" y1="9" x2="20" y2="9" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="15" x2="20" y2="15" /></svg>
                            </button>
                            <button
                                title="Hiển thị mở rộng"
                                onClick={() => setDensity('comfortable')}
                                className={cn("p-1.5 rounded-md transition-shadow", density === 'comfortable' ? "bg-white shadow-sm text-indigo-600" : "text-gray-500 hover:text-gray-700")}
                            >
                                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="18" x2="20" y2="18" /></svg>
                            </button>
                        </div>

                        <button
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isUploading}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 text-gray-700 font-bold text-xs rounded-lg hover:bg-gray-50 transition-colors shrink-0 disabled:opacity-50 shadow-sm whitespace-nowrap"
                        >
                            {isUploading ? <RefreshCw className="w-3.5 h-3.5 animate-spin text-gray-500" /> : <FileSpreadsheet className="w-3.5 h-3.5 text-gray-500" />}
                            Nhập báo cáo
                        </button>
                        <input type="file" ref={fileInputRef} onChange={handleFileUploadWrapper} accept=".csv, .xlsx" className="hidden" />

                        <button
                            onClick={() => fbaFileInputRef.current?.click()}
                            disabled={isFbaUploading}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-xs rounded-lg hover:bg-emerald-100 transition-colors shrink-0 disabled:opacity-50 shadow-sm whitespace-nowrap"
                        >
                            {isFbaUploading ? <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-500" /> : <Upload className="w-3.5 h-3.5 text-emerald-600" />}
                            Cập nhật tồn FBA
                        </button>
                        <input type="file" ref={fbaFileInputRef} onChange={handleFbaInventoryUpload} accept=".csv, .xlsx, .xls, .txt" className="hidden" />

                        <button className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 text-gray-700 font-bold text-xs rounded-lg hover:bg-gray-50 transition-colors shrink-0 shadow-sm whitespace-nowrap">
                            <Download className="w-3.5 h-3.5 text-gray-500" />
                            Xuất Excel
                        </button>
                    </div>
                </div>

                <div className="overflow-x-auto overflow-y-auto flex-1 relative">
                    <div className="min-w-[900px]">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr>
                                    <th className="px-4 py-3 text-xs uppercase tracking-wide text-gray-500 font-semibold border-b border-gray-200 bg-white w-16 text-center sticky top-0 z-10">#</th>
                                    <ThSortable label="Sản phẩm" columnKey="name" sortConfig={sortConfig} onSort={handleSort} />
                                    <ThSortable label="Tồn Local" columnKey="localStock" align="right" sortConfig={sortConfig} onSort={handleSort} />
                                    <ThSortable label="Tồn FBA" columnKey="fbaStock" align="right" sortConfig={sortConfig} onSort={handleSort} />
                                    <ThSortable label="Ngày dự phòng" columnKey="daysOfSupply" align="right" sortConfig={sortConfig} onSort={handleSort} />
                                    <ThSortable label="Bán hôm nay" columnKey="velocityToday" align="right" sortConfig={sortConfig} onSort={handleSort} />
                                    <ThSortable label="TB 7 ngày" columnKey="velocity7d" align="right" sortConfig={sortConfig} onSort={handleSort} />
                                    <th className="px-4 py-3 text-xs uppercase tracking-wide text-gray-500 font-semibold border-b border-gray-200 bg-white w-20 text-center sticky top-0 z-10">Hành động</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {paginatedItems.map((p, idx) => {
                                    // Row index calculations
                                    const rankNum = (validCurrentPage - 1) * itemsPerPage + idx + 1;

                                    // Ranks
                                    let rankColor = "text-gray-400 font-medium";
                                    if (rankNum === 1) rankColor = "bg-yellow-400 text-white font-bold shadow-sm shadow-yellow-200";
                                    if (rankNum === 2) rankColor = "bg-gray-300 text-white font-bold";
                                    if (rankNum === 3) rankColor = "bg-orange-400 text-white font-bold";

                                    // Conditionals
                                    const isLowStock = p.daysOfSupply !== null && p.daysOfSupply < 7;
                                    const isHealthy = p.daysOfSupply !== null && p.daysOfSupply >= 30;
                                    const isNoSales = p.daysOfSupply === null;

                                    return (
                                        <tr key={p.sku} className={cn(
                                            "hover:bg-indigo-50/50 transition-colors group cursor-pointer",
                                            idx % 2 === 0 ? "bg-white" : "bg-slate-50/30",
                                            isLowStock ? "border-l-4 border-l-red-500" : "border-l-4 border-l-transparent",
                                            density === 'compact' ? "h-12" : density === 'comfortable' ? "h-16" : "h-20"
                                        )}>
                                            {/* Rank */}
                                            <td className={cn("px-4 text-center", density === 'compact' ? "py-2" : density === 'comfortable' ? "py-3" : "py-4")}>
                                                <div className={cn("w-6 h-6 rounded-full mx-auto inline-flex items-center justify-center text-xs", rankColor)}>
                                                    {rankNum}
                                                </div>
                                            </td>

                                            {/* Product Info */}
                                            <td className={cn("px-4", density === 'compact' ? "py-2" : density === 'comfortable' ? "py-3" : "py-4")}>
                                                <div className="flex items-center gap-3">
                                                    {/* Avatar / Thumbnail */}
                                                    <div className={cn(
                                                        "bg-gray-100 overflow-hidden shrink-0 border border-gray-200 transition-transform hover:scale-150 origin-left z-0 relative group-hover:z-20 flex items-center justify-center font-bold text-white",
                                                        density === 'compact' ? "w-8 h-8 rounded-md text-[10px]" : density === 'comfortable' ? "w-10 h-10 rounded-md text-xs" : "w-12 h-12 rounded-lg text-sm"
                                                    )} style={{ backgroundColor: !p.imageUrl ? stringToColor(p.name || p.sku) : undefined }}>
                                                        {p.imageUrl ? (
                                                            <img src={getDriveDirectLink(p.imageUrl)} className="w-full h-full object-cover" />
                                                        ) : (
                                                            getInitials(p.name || p.sku)
                                                        )}
                                                    </div>

                                                    {/* Details */}
                                                    {density === 'compact' ? (
                                                        <div className="min-w-0 flex items-center gap-2">
                                                            <span className={cn(
                                                                "w-2.5 h-2.5 rounded-full shrink-0 shadow-sm",
                                                                p.stockHealthScore === 3 ? "bg-green-500" : p.stockHealthScore === 2 ? "bg-yellow-400" : "bg-red-500"
                                                            )} title={p.stockHealthScore === 3 ? "Tồn kho an toàn" : p.stockHealthScore === 2 ? "Cảnh báo tồn kho" : "Sắp hết/Hết hàng"} />
                                                            <span className="font-medium text-gray-900 text-sm truncate max-w-[200px] 2xl:max-w-sm">{p.name}</span>
                                                            <span className="text-gray-400">•</span>
                                                            <span className="text-xs text-gray-500 shrink-0">{p.sku}</span>
                                                            {p.asin && (
                                                                <>
                                                                    <span className="text-gray-400">•</span>
                                                                    <a href={`https://amazon.com/dp/${p.asin}`} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()} className="inline-flex items-center gap-1 text-xs uppercase font-bold text-indigo-500 hover:text-indigo-700 shrink-0">
                                                                        <ExternalLink className="w-3 h-3" />{p.asin}
                                                                    </a>
                                                                </>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="min-w-0 flex flex-col justify-center">
                                                            <div className="flex items-center gap-2">
                                                                <span className={cn(
                                                                    "w-2.5 h-2.5 rounded-full shrink-0 shadow-sm",
                                                                    p.stockHealthScore === 3 ? "bg-green-500" : p.stockHealthScore === 2 ? "bg-yellow-400" : "bg-red-500"
                                                                )} title={p.stockHealthScore === 3 ? "Tồn kho an toàn" : p.stockHealthScore === 2 ? "Cảnh báo tồn kho" : "Sắp hết/Hết hàng"} />
                                                                <p className="font-medium text-gray-900 text-sm truncate max-w-[250px] xl:max-w-sm">{p.name}</p>
                                                            </div>
                                                            <div className="flex items-center gap-2 mt-0.5">
                                                                <span className="text-xs text-gray-500">{p.sku}</span>
                                                                {p.asin && (
                                                                    <a href={`https://amazon.com/dp/${p.asin}`} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()} className="inline-flex items-center gap-1 text-[10px] uppercase font-bold text-indigo-600 hover:text-indigo-800 hover:underline">
                                                                        <ExternalLink className="w-3 h-3" /> {p.asin}
                                                                    </a>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Local Stock */}
                                            <td className={cn("px-4 text-right", density === 'compact' ? "py-2" : density === 'comfortable' ? "py-3" : "py-4")}>
                                                <div className="flex items-center justify-end gap-2">
                                                    {p.localStock > 0 && isLowStock && <span className="text-blue-600 font-bold text-[10px] hover:underline cursor-pointer shrink-0">→ Gửi FBA</span>}
                                                    {p.localStock > 0 ? (
                                                        <span className="text-base font-bold text-indigo-600 tabular-nums leading-none">{p.localStock.toLocaleString()}</span>
                                                    ) : (
                                                        <span className="text-base font-medium text-gray-400 tabular-nums">0</span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* FBA Stock */}
                                            <td className={cn("px-4 text-right", density === 'compact' ? "py-2" : density === 'comfortable' ? "py-3" : "py-4")}>
                                                <div className="flex items-center justify-end gap-2">
                                                    {isLowStock && <span className="px-1.5 py-0.5 bg-red-100 text-red-700 text-[10px] font-bold uppercase rounded leading-none shrink-0">Sắp hết</span>}
                                                    <div className="flex flex-col items-end">
                                                        <span className="text-lg font-bold text-gray-900 tabular-nums leading-none">{p.fbaStock.toLocaleString()}</span>
                                                        {density !== 'compact' && <span className="text-[10px] text-gray-500 mt-1">sản phẩm</span>}
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Days of Supply */}
                                            <td className={cn("px-4 text-right", density === 'compact' ? "py-2" : density === 'comfortable' ? "py-3" : "py-4")}>
                                                {isNoSales ? (
                                                    <span className="text-xl text-gray-400 font-light cursor-help" title="Chưa có dữ liệu bán hàng">—</span>
                                                ) : (
                                                    <span className={cn(
                                                        "text-base font-bold tabular-nums inline-flex items-center gap-1.5",
                                                        isLowStock ? "text-red-600" : "text-gray-900"
                                                    )}>
                                                        {p.daysOfSupply}
                                                        {isHealthy && <span className="w-2 h-2 bg-green-500/80 rounded-full shrink-0" title="Tồn kho đảm bảo (>30 ngày)" />}
                                                    </span>
                                                )}
                                            </td>

                                            {/* Bán hôm nay */}
                                            <td className={cn("px-4 text-right", density === 'compact' ? "py-2" : density === 'comfortable' ? "py-3" : "py-4")}>
                                                {p.velocityToday > 0 ? (
                                                    <div className="flex flex-col items-end">
                                                        <span className="text-base font-bold text-indigo-600 tabular-nums leading-none">{p.velocityToday.toLocaleString()}</span>
                                                        {density !== 'compact' && <span className="text-[10px] text-gray-500 mt-1">đơn</span>}
                                                    </div>
                                                ) : (
                                                    <span className="text-base font-medium text-gray-400 tabular-nums">0</span>
                                                )}
                                            </td>

                                            {/* TB 7 ngày */}
                                            <td className={cn("px-4 text-right", density === 'compact' ? "py-2" : density === 'comfortable' ? "py-3" : "py-4")}>
                                                {p.velocity7d > 0 ? (
                                                    <span className="text-base font-bold text-gray-900 tabular-nums">{p.velocity7d.toLocaleString()}</span>
                                                ) : (
                                                    <span className="text-base font-medium text-gray-400 tabular-nums">0</span>
                                                )}
                                            </td>

                                            {/* Action Menu */}
                                            <td className={cn("px-4 text-center relative", density === 'compact' ? "py-2" : density === 'comfortable' ? "py-3" : "py-4")} onClick={e => e.stopPropagation()}>
                                                <button className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors group focus:outline-none">
                                                    <MoreHorizontal className="w-5 h-5 mx-auto" />
                                                    {/* Dropdown simulation */}
                                                    <div className="absolute right-12 top-1/2 -translate-y-1/2 w-48 bg-white border border-gray-100 shadow-lg rounded-xl py-1 hidden group-focus:block z-50 text-left">
                                                        <a href="#" className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-indigo-600"><Eye className="w-4 h-4" /> Xem chi tiết</a>
                                                        <a href="#" className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-indigo-600"><Truck className="w-4 h-4" /> Gửi hàng FBA</a>
                                                        <a href="#" className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-indigo-600"><HistoryIcon className="w-4 h-4" /> Lịch sử tồn kho</a>
                                                        <a href="#" className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-indigo-600"><Edit className="w-4 h-4" /> Chỉnh sửa</a>
                                                    </div>
                                                </button>
                                            </td>
                                        </tr>
                                    )
                                })}

                                {paginatedItems.length === 0 && (
                                    <tr>
                                        <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                                            Không tìm thấy sản phẩm nào.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Pagination Footer */}
                {totalItems > 0 && (
                    <div className="bg-white border-t border-gray-200 px-6 py-3 shrink-0 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <p className="text-sm text-gray-600">
                                Hiển thị <span className="font-bold text-gray-900">{Math.min((validCurrentPage - 1) * itemsPerPage + 1, totalItems)}</span>-
                                <span className="font-bold text-gray-900">{Math.min(validCurrentPage * itemsPerPage, totalItems)}</span> của <span className="font-bold text-gray-900">{totalItems}</span> sản phẩm
                            </p>
                            <div className="flex items-center gap-2">
                                <span className="text-sm text-gray-500">Mỗi trang:</span>
                                <select
                                    className="text-sm border-gray-200 rounded-md py-1 bg-white focus:ring-0 cursor-pointer text-gray-600"
                                    value={itemsPerPage}
                                    onChange={e => {
                                        setItemsPerPage(Number(e.target.value));
                                        setCurrentPage(1);
                                    }}
                                >
                                    <option value={20}>20</option>
                                    <option value={50}>50</option>
                                    <option value={100}>100</option>
                                </select>
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <button
                                disabled={validCurrentPage === 1}
                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50 transition-colors"
                            >
                                Trang trước
                            </button>
                            <button
                                disabled={validCurrentPage === totalPages}
                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50 transition-colors"
                            >
                                Trang sau
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
