import { useStore } from "../lib/store";
import {
    Package, Search, ArrowUpRight, Truck, Factory,
    AlertTriangle, ExternalLink, Upload, CheckCircle2,
    TrendingUp, BarChart3, Info, AlertCircle, ShoppingCart, History, Trash2, RotateCcw,
    FileSpreadsheet, Filter, ArrowUpDown
} from "lucide-react";
import { cn, getDriveDirectLink } from "../lib/utils";
import { useState, useMemo, useRef, useEffect } from "react";
import Papa from 'papaparse';
import * as XLSX from 'xlsx';

export default function FinishedGoods() {
    const { products, inventory, salesHistory, processAmazonSales, uploadHistory, fetchUploadHistory, revertSalesBatch } = useStore();
    const [filter, setFilter] = useState("");
    const [isUploading, setIsUploading] = useState(false);
    const [uploadResult, setUploadResult] = useState(null);
    const [showHistory, setShowHistory] = useState(false);
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const [sortConfig, setSortConfig] = useState({ key: 'fbaStock', direction: 'desc' });
    const fileInputRef = useRef(null);

    useEffect(() => {
        fetchUploadHistory();
    }, []);

    const handleRevert = async (batchId) => {
        if (!window.confirm("Are you sure you want to revert this upload? This will deduct the FBA stock added and mark the records as reverted.")) return;

        setIsUploading(true); // Reuse loading state
        const res = await revertSalesBatch(batchId);
        setIsUploading(false);

        if (res.status === 'success') {
            alert("Revert successful!");
        } else {
            alert("Revert failed: " + res.message);
        }
    };

    const handleSort = (key) => {
        let direction = 'asc';
        if (sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    // Calculate Extended Metrics
    const enrichedProducts = useMemo(() => {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const todayStr = new Date().toISOString().split('T')[0];

        return products.map(p => {
            // 1. Calculate Can Build (Bottleneck Logic)
            let maxBuildable = 999999;
            let bottleneckMaterial = null;

            if (p.recipe && p.recipe.length > 0) {
                p.recipe.forEach(ingredient => {
                    const mat = inventory.find(m => m.id === ingredient.materialId);
                    if (mat) {
                        const canMake = Math.floor(mat.stock / ingredient.quantity);
                        if (canMake < maxBuildable) {
                            maxBuildable = canMake;
                            bottleneckMaterial = mat.name;
                        }
                    } else {
                        maxBuildable = 0;
                    }
                });
            } else {
                maxBuildable = 0;
            }

            // 2. Velocity Calculation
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

            const totalStock = (p.localStock || 0) + (p.inbound || 0) + (p.fbaStock || 0);
            const daysOfSupply = velocity7d > 0 ? Math.floor((p.fbaStock || 0) / velocity7d) : 999;

            return {
                ...p,
                stock: p.localStock || 0,
                totalStock,
                canBuild: maxBuildable,
                bottleneck: bottleneckMaterial,
                velocityToday: todaySales,
                velocity7d,
                daysOfSupply
            };
        }); // Removed default sort here, letting useMemo below handle it
    }, [products, inventory, salesHistory]);

    // Global Stats
    const stats = useMemo(() => {
        const todayStr = new Date().toISOString().split('T')[0];
        const todaySales = (salesHistory || [])
            .filter(s => {
                const sDate = s.date instanceof Date ? s.date.toISOString() : String(s.date || "");
                return sDate.startsWith(todayStr);
            })
            .reduce((acc, s) => acc + Number(s.qty), 0);

        const totalFbaStock = products.reduce((acc, p) => acc + (p.fbaStock || 0), 0);

        // Best Seller Today
        const salesByAsin = {};
        (salesHistory || [])
            .filter(s => {
                const sDate = s.date instanceof Date ? s.date.toISOString() : String(s.date || "");
                return sDate.startsWith(todayStr);
            })
            .forEach(s => {
                salesByAsin[s.asin] = (salesByAsin[s.asin] || 0) + Number(s.qty);
            });

        const bestAsin = Object.keys(salesByAsin).sort((a, b) => salesByAsin[b] - salesByAsin[a])[0];
        const bestSeller = products.find(p => p.asin === bestAsin);

        return {
            todaySales,
            totalFbaStock,
            bestSeller
        };
    }, [salesHistory, products]);

    const filteredAndSortedProducts = useMemo(() => {
        let items = enrichedProducts.filter(p =>
            p.name.toLowerCase().includes(filter.toLowerCase()) ||
            p.sku.toLowerCase().includes(filter.toLowerCase())
        );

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
    }, [enrichedProducts, filter, sortConfig]);

    // --- FILE PARSING LOGIC ---
    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setIsUploading(true);
        const reader = new FileReader();

        if (file.name.endsWith('.csv')) {
            Papa.parse(file, {
                header: true,
                skipEmptyLines: true,
                complete: (results) => processData(results.data, file.name)
            });
        } else {
            reader.onload = (evt) => {
                const bstr = evt.target.result;
                const wb = XLSX.read(bstr, { type: 'binary' });
                const wsname = wb.SheetNames[0];
                const ws = wb.Sheets[wsname];
                const data = XLSX.utils.sheet_to_json(ws);
                processData(data, file.name);
            };
            reader.readAsBinaryString(file);
        }
    };

    const processData = async (rawRows, fileName) => {
        if (!rawRows || rawRows.length === 0) {
            setUploadResult({ status: 'error', message: 'Tệp tải lên không có dữ liệu.' });
            setIsUploading(false);
            return;
        }

        // Helper to find column names regardless of capitalization or extra characters (parentheses, spaces)
        const findKey = (row, patterns) => {
            const keys = Object.keys(row);
            return keys.find(k => {
                const normalized = k.toLowerCase().trim();
                return patterns.some(p => normalized.includes(p.toLowerCase()));
            });
        };

        const asinKey = findKey(rawRows[0], ['asin', 'product-asin', 'ma asin']);
        const qtyKey = findKey(rawRows[0], ['units ordered', 'quantity', 'số lượng', 'so luong', 'qty', 'units-ordered', 'unitsordered']);
        const dateKey = findKey(rawRows[0], ['date', 'ngày', 'ngay', 'purchase-date', 'time']);

        const orders = rawRows.map(row => {
            const asin = row[asinKey];
            let qty = row[qtyKey];

            // Clean quantity (remove commas, decimals if needed)
            if (typeof qty === 'string') qty = qty.replace(/,/g, '');
            qty = Number(qty || 1);

            const date = row[dateKey] || new Date().toISOString();

            return { asin, qty, date };
        }).filter(o => o.asin && !isNaN(o.qty));

        if (orders.length === 0) {
            setUploadResult({
                status: 'error',
                message: 'Không tìm thấy cột ASIN hoặc Số lượng hợp lệ.',
                errors: [
                    `Cột tìm thấy: ${Object.keys(rawRows[0]).join(', ')}`,
                    'Vui lòng đảm bảo tệp có cột "ASIN" và "Số lượng" (hoặc "Units Ordered").'
                ]
            });
            setIsUploading(false);
            return;
        }

        const result = await processAmazonSales(orders, fileName);
        setUploadResult(result);
        setIsUploading(false);
        setIsUploadModalOpen(false); // Close modal on success logic
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const SortIcon = ({ columnKey }) => {
        if (sortConfig.key !== columnKey) return <ArrowUpDown className="w-3 h-3 text-gray-300 ml-1 inline-block opacity-0 group-hover:opacity-50" />;
        return sortConfig.direction === 'asc'
            ? <TrendingUp className="w-3 h-3 text-blue-600 ml-1 inline-block" />
            : <TrendingUp className="w-3 h-3 text-blue-600 ml-1 inline-block rotate-180" />;
    };

    const ThSortable = ({ label, columnKey, className, align = "left", colSpan = 1 }) => (
        <th
            colSpan={colSpan}
            className={cn(
                "px-6 py-4 cursor-pointer hover:bg-gray-100 transition-colors select-none group",
                className,
                align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left"
            )}
            onClick={() => handleSort(columnKey)}
        >
            <div className={cn("flex items-center gap-1", align === "right" ? "justify-end" : align === "center" ? "justify-center" : "justify-start")}>
                {label} <SortIcon columnKey={columnKey} />
            </div>
        </th>
    );


    return (
        <div className="space-y-8 animate-in fade-in h-full flex flex-col pb-10">
            {/* 1. Header & Stats Section */}
            <div className="flex flex-col gap-6">

                {/* 1a. Stats Cards */}
                {/* 1a. Stats Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-6">
                    {/* Today Sales */}
                    <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between">
                        <div>
                            <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest mb-1">TODAY'S SALES</p>
                            <p className="text-4xl font-black text-gray-900">{stats.todaySales}</p>
                            <p className="text-[10px] font-bold text-green-600 mt-2">Units processed today</p>
                        </div>
                        <div className="w-16 h-16 bg-green-50 rounded-2xl flex items-center justify-center text-green-500">
                            <ShoppingCart className="w-8 h-8" />
                        </div>
                    </div>

                    {/* Best Seller */}
                    <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between">
                        <div className="flex-1 overflow-hidden">
                            <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest mb-1">BEST SELLER (TODAY)</p>
                            <p className="text-2xl font-black text-gray-900 truncate" title={stats.bestSeller?.name}>{stats.bestSeller ? stats.bestSeller.name : "---"}</p>
                            <p className="text-[10px] font-bold text-orange-600 mt-2 uppercase">{stats.bestSeller ? stats.bestSeller.asin : "NO SALES YET"}</p>
                        </div>
                        <div className="w-16 h-16 bg-orange-50 rounded-2xl flex items-center justify-center text-orange-500 shrink-0 ml-4">
                            <TrendingUp className="w-8 h-8" />
                        </div>
                    </div>

                    {/* Total Stock */}
                    <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between">
                        <div>
                            <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest mb-1">TOTAL FBA STOCK</p>
                            <p className="text-4xl font-black text-gray-900">{stats.totalFbaStock.toLocaleString()}</p>
                            <p className="text-[10px] font-bold text-blue-600 mt-2 uppercase">Units at Amazon Warehouses</p>
                        </div>
                        <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-500">
                            <Package className="w-8 h-8" />
                        </div>
                    </div>
                </div>
            </div>

            {/* 2. Controls Row */}
            <div className="flex flex-col md:flex-row justify-between items-center gap-3 md:gap-4">
                <div className="relative w-full md:w-96">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search SKU, ASIN..."
                        value={filter}
                        onChange={e => setFilter(e.target.value)}
                        className="pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-sm font-medium w-full focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
                    />
                </div>

                <div className="flex gap-2 w-full md:w-auto">
                    <button
                        onClick={() => setIsUploadModalOpen(true)}
                        className="flex-1 md:flex-none justify-center px-4 py-2 bg-white border border-gray-200 text-gray-600 font-bold text-sm rounded-lg hover:bg-gray-50 flex items-center gap-2 transition-colors shadow-sm"
                    >
                        <FileSpreadsheet className="w-4 h-4" /> Import Report
                    </button>
                    <button className="flex-1 md:flex-none justify-center px-4 py-2 bg-white border border-gray-200 text-gray-600 font-bold text-sm rounded-lg hover:bg-gray-50 flex items-center gap-2 transition-colors shadow-sm">
                        <Filter className="w-4 h-4" /> Filter
                    </button>
                </div>
            </div>

            {/* 3. Data Table */}
            {/* MOBILE (< md) */}
            <div className="md:hidden space-y-4 pb-20">
                {filteredAndSortedProducts.map((p, idx) => {
                    let rankColor = "bg-gray-100 text-gray-500";
                    if (idx === 0) rankColor = "bg-yellow-400 text-white shadow-md shadow-yellow-200";
                    if (idx === 1) rankColor = "bg-gray-300 text-white";
                    if (idx === 2) rankColor = "bg-orange-400 text-white";

                    let supplyBadgeClass = "bg-gray-100 text-gray-600";
                    if (p.daysOfSupply < 45) supplyBadgeClass = "bg-orange-50 text-orange-600 border border-orange-100";
                    if (p.daysOfSupply < 21) supplyBadgeClass = "bg-red-50 text-red-600 border border-red-100 animate-pulse";
                    const isOutOfStock = p.fbaStock <= 0;

                    return (
                        <div key={p.sku} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm relative overflow-hidden">
                            <div className="flex items-start gap-4 mb-4">
                                <span className={cn("w-8 h-8 rounded-full flex items-center justify-center font-black text-xs shrink-0", rankColor)}>#{idx + 1}</span>
                                <div className="w-16 h-16 bg-gray-100 rounded-lg border border-gray-200 overflow-hidden shrink-0"><img src={getDriveDirectLink(p.imageUrl)} className="w-full h-full object-cover" /></div>
                                <div className="min-w-0">
                                    <h4 className="font-bold text-gray-900 text-sm line-clamp-2 leading-tight">{p.name}</h4>
                                    <p className="text-xs text-gray-400 font-mono mt-1">{p.sku}</p>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3 bg-gray-50 rounded-lg p-3">
                                <div><p className="text-[10px] text-gray-400 font-bold uppercase">FBA Stock</p><p className="text-lg font-black text-gray-900">{p.fbaStock.toLocaleString()}</p></div>
                                <div><p className="text-[10px] text-gray-400 font-bold uppercase">Supply</p><span className={cn("px-2 py-0.5 rounded text-[10px] font-bold mt-1 inline-block", supplyBadgeClass)}>{p.daysOfSupply > 365 ? "∞" : p.daysOfSupply} Days</span></div>
                                <div><p className="text-[10px] text-gray-400 font-bold uppercase">Sold Today</p><p className={cn("text-lg font-black", p.velocityToday > 0 ? "text-green-600" : "text-gray-400")}>{p.velocityToday}</p></div>
                                <div><p className="text-[10px] text-gray-400 font-bold uppercase">7-Day Avg</p><p className="text-lg font-black text-blue-600">{p.velocity7d}</p></div>
                            </div>
                        </div>
                    )
                })}
            </div>

            {/* DESKTOP (> md) */}
            <div className="hidden md:flex bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden flex-1 flex-col">
                <div className="overflow-x-auto overflow-y-auto flex-1 h-full">
                    <table className="w-full text-left border-collapse min-w-[1200px] table-dense relative">
                        <thead className="sticky top-0 z-30 bg-white shadow-sm">
                            {/* Top Headers */}
                            <tr className="border-b border-gray-100 text-xs font-black uppercase tracking-widest text-gray-400 bg-gray-50/50">
                                <th className="sticky left-0 top-0 z-40 bg-gray-50 w-12 border-r border-gray-200"></th>
                                <th className="sticky left-12 top-0 z-40 bg-gray-50 shadow-[4px_0_4px_-2px_rgba(0,0,0,0.1)] min-w-[280px]"></th>
                                <th colSpan="2" className="px-4 py-2 text-center text-orange-600 bg-orange-50/30 border-l border-r border-orange-100">Distribution Channels (Amazon)</th>
                                <th colSpan="2" className="px-4 py-2 text-center text-gray-600 bg-gray-50/50">Velocity & Planning</th>
                                <th className="px-4 py-2"></th>
                            </tr>
                            {/* Column Headers */}
                            <tr className="border-b border-gray-200 text-sm lg:text-base font-bold text-gray-500 bg-white">
                                <th className="px-4 py-3 w-12 text-center sticky left-0 z-40 bg-white border-r border-gray-100">Rank</th>
                                <ThSortable label="Product Info" columnKey="name" className="sticky left-12 z-40 bg-white shadow-[4px_0_4px_-2px_rgba(0,0,0,0.1)] min-w-[280px]" />
                                <ThSortable label="FBA Stock" columnKey="fbaStock" align="center" className="border-l border-gray-100" />
                                <ThSortable label="Days of Supply" columnKey="daysOfSupply" align="center" className="border-r border-gray-100" />
                                <ThSortable label="Sales (Today)" columnKey="velocityToday" align="center" />
                                <ThSortable label="7-Day Avg" columnKey="velocity7d" align="center" className="border-r border-gray-100" />
                                <th className="px-4 py-3 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {filteredAndSortedProducts.map((p, idx) => {
                                // Badge Logic based on SORTED index if sorting by stock, otherwise just row number
                                // But typically rank is "stock rank". Let's keep it simple: Rank is just row index for now, 
                                // OR if we want "Sales Rank" we need to sort by sales.
                                // Let's just use index + 1 as the displayed rank.
                                let rankColor = "bg-gray-100 text-gray-500";
                                if (idx === 0) rankColor = "bg-yellow-400 text-white shadow-md shadow-yellow-200";
                                if (idx === 1) rankColor = "bg-gray-300 text-white";
                                if (idx === 2) rankColor = "bg-orange-400 text-white";

                                // Supply Color
                                let supplyBadgeClass = "bg-gray-100 text-gray-500";
                                if (p.daysOfSupply > 0) supplyBadgeClass = "bg-gray-100 text-gray-600";
                                if (p.daysOfSupply < 45) supplyBadgeClass = "bg-orange-50 text-orange-600 border border-orange-100";
                                if (p.daysOfSupply < 21) supplyBadgeClass = "bg-red-50 text-red-600 border border-red-100 animate-pulse";

                                const isOutOfStock = p.fbaStock <= 0;

                                return (
                                    <tr key={p.sku} className="hover:bg-gray-50/80 transition-colors group">
                                        <td className="px-4 py-2 text-center sticky left-0 z-20 bg-white group-hover:bg-gray-50 border-r border-gray-100">
                                            <span className={cn("w-6 h-6 rounded-full flex items-center justify-center font-black text-[10px] mx-auto", rankColor)}>
                                                {idx + 1}
                                            </span>
                                        </td>
                                        <td className="px-4 py-2 sticky left-12 z-20 bg-white group-hover:bg-gray-50 shadow-[4px_0_4px_-2px_rgba(0,0,0,0.1)]">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-gray-100 rounded-lg border border-gray-200 overflow-hidden shrink-0">
                                                    <img src={getDriveDirectLink(p.imageUrl)} className="w-full h-full object-cover" />
                                                </div>
                                                <div className="flex flex-col max-w-[200px]">
                                                    <span className="font-bold text-gray-900 text-sm line-clamp-2" title={p.name}>{p.name}</span>
                                                    <div className="flex items-center gap-2 mt-0.5">
                                                        <span className="bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold">{p.sku}</span>
                                                        <a href={`https://www.amazon.com/dp/${p.asin}`} target="_blank" className="flex items-center gap-1 text-[10px] font-bold text-blue-500 hover:underline">
                                                            <ExternalLink className="w-2.5 h-2.5" /> {p.asin}
                                                        </a>
                                                    </div>
                                                </div>
                                            </div>
                                        </td>

                                        {/* FBA Stock */}
                                        <td className="px-4 py-2 text-center border-l border-gray-50">
                                            <div className="flex flex-col items-center">
                                                <span className="text-lg font-black text-gray-900">{p.fbaStock.toLocaleString()}</span>
                                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Sản Phẩm</span>
                                            </div>
                                        </td>

                                        {/* Days of Supply */}
                                        <td className="px-4 py-2 text-center border-r border-gray-50">
                                            <div className="flex flex-col items-center gap-0.5">
                                                <span className={cn("px-1.5 py-0.5 rounded-md text-xs font-bold uppercase", supplyBadgeClass)}>
                                                    {p.daysOfSupply > 365 ? "∞ Ngày" : `${p.daysOfSupply} Ngày`}
                                                </span>
                                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Dự Phòng</span>
                                            </div>
                                        </td>

                                        {/* Sales Today */}
                                        <td className="px-4 py-2 text-center">
                                            <div className="flex flex-col items-center">
                                                <span className="text-lg font-black text-green-600">{p.velocityToday}</span>
                                                <span className="text-[10px] font-bold text-green-600/70 uppercase tracking-wide">Today</span>
                                            </div>
                                        </td>

                                        {/* 7-Day Avg */}
                                        <td className="px-4 py-2 text-center border-r border-gray-50">
                                            <div className="flex flex-col items-center">
                                                <span className="text-lg font-black text-blue-600">{p.velocity7d}</span>
                                                <span className="text-[10px] font-bold text-blue-600/70 uppercase tracking-wide">Avg/Day</span>
                                            </div>
                                        </td>

                                        {/* Status */}
                                        <td className="px-4 py-2 text-center">
                                            <span className={cn(
                                                "px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wide",
                                                isOutOfStock ? "bg-red-100 text-red-600" : "bg-green-100 text-green-600"
                                            )}>
                                                {isOutOfStock ? "OUT OF STOCK" : "ACTIVE"}
                                            </span>
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* UPLOAD MODAL */}
            {isUploadModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-6">
                        <div className="flex justify-between items-center pb-4 border-b border-gray-100">
                            <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
                                <Upload className="w-5 h-5 text-blue-600" /> Upload Amazon Report
                            </h3>
                            <button onClick={() => setIsUploadModalOpen(false)} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                                <Trash2 className="w-5 h-5 text-gray-400" />
                            </button>
                        </div>

                        <div
                            onClick={() => fileInputRef.current?.click()}
                            className="border-2 border-dashed border-gray-200 rounded-xl p-8 flex flex-col items-center justify-center gap-4 cursor-pointer hover:bg-blue-50 hover:border-blue-200 transition-all group"
                        >
                            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                                <Upload className="w-8 h-8 text-blue-600" />
                            </div>
                            <div className="text-center">
                                <p className="font-bold text-gray-900">Click to upload report</p>
                                <p className="text-sm text-gray-500">Support .CSV, .XLSX</p>
                            </div>
                            <input
                                type="file"
                                ref={fileInputRef}
                                onChange={handleFileUpload}
                                className="hidden"
                                accept=".csv, .xlsx, .xls"
                            />
                        </div>

                        <div className="flex justify-between items-center text-xs text-gray-400 font-medium">
                            <span>Supported Formats: Business Report (Date, ASIN, Units Ordered)</span>
                        </div>

                        <div className="flex justify-end pt-2">
                            <button
                                onClick={() => setShowHistory(true)}
                                className="text-blue-600 font-bold text-sm hover:underline flex items-center gap-1"
                            >
                                <History className="w-4 h-4" /> View Upload History
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* RESULTS MODAL (Reused) */}
            {uploadResult && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-in fade-in zoom-in duration-200">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-8 text-center space-y-6">
                        <div className={cn(
                            "w-20 h-20 mx-auto rounded-3xl flex items-center justify-center shadow-lg",
                            uploadResult.status === 'success' ? "bg-green-500 text-white" : "bg-red-500 text-white"
                        )}>
                            {uploadResult.status === 'success' ? <CheckCircle2 className="w-10 h-10" /> : <AlertCircle className="w-10 h-10" />}
                        </div>

                        <div>
                            <h3 className="text-2xl font-black text-gray-900">
                                {uploadResult.status === 'success' ? 'Upload Complete!' : 'Upload Failed'}
                            </h3>
                            <p className="text-gray-500 font-bold mt-2">
                                {uploadResult.status === 'success'
                                    ? `Successfully processed ${uploadResult.processed} orders and updated FBA stock.`
                                    : uploadResult.message}
                            </p>
                        </div>

                        {uploadResult.errors && (
                            <div className="bg-gray-50 p-4 rounded-2xl max-h-40 overflow-y-auto text-left border border-gray-100">
                                <p className="text-[10px] font-black text-gray-400 uppercase mb-2">Warnings/Errors:</p>
                                {uploadResult.errors.map((err, i) => (
                                    <div key={i} className="flex items-start gap-2 text-xs text-orange-600 font-bold mb-1">
                                        <Info className="w-3 h-3 mt-0.5 shrink-0" /> {err}
                                    </div>
                                ))}
                            </div>
                        )}

                        <button
                            onClick={() => setUploadResult(null)}
                            className="w-full py-4 bg-gray-900 text-white rounded-2xl font-black hover:bg-black transition-all shadow-xl active:scale-95"
                        >
                            CLOSE
                        </button>
                    </div>
                </div>
            )}

            {/* LOADING OVERLAY */}
            {isUploading && (
                <div className="fixed inset-0 bg-white/50 backdrop-blur-sm z-[101] flex items-center justify-center">
                    <div className="flex flex-col items-center gap-4">
                        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                        <p className="font-black text-blue-600 animate-pulse uppercase tracking-widest text-xs">Processing Data...</p>
                    </div>
                </div>
            )}
            {/* HISTORY MODAL (Reused) */}
            {showHistory && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-in fade-in zoom-in duration-200">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl p-8 space-y-6 max-h-[85vh] flex flex-col">
                        <div className="flex justify-between items-center pb-4 border-b border-gray-100">
                            <h3 className="text-2xl font-black text-gray-900 flex items-center gap-2">
                                <History className="w-6 h-6 text-blue-600" /> Upload History
                            </h3>
                            <button onClick={() => setShowHistory(false)} className="text-gray-400 hover:text-gray-900 font-bold">CLOSE</button>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-3 pr-2">
                            {uploadHistory && uploadHistory.length > 0 ? (
                                uploadHistory.map((log) => (
                                    <div key={log.batchId} className="flex items-center justify-between p-4 bg-gray-50 border border-gray-100 rounded-xl group hover:bg-white hover:shadow-md transition-all">
                                        <div className="space-y-1">
                                            <p className="font-bold text-gray-900 text-sm flex items-center gap-2">
                                                {log.fileName}
                                                <span className="text-[10px] text-gray-400 font-normal">({log.batchId})</span>
                                            </p>
                                            <div className="flex items-center gap-3 text-xs text-gray-500 font-medium">
                                                <span>{new Date(log.timestamp).toLocaleString()}</span>
                                                <span className="bg-gray-200 px-1.5 py-0.5 rounded text-gray-600">{log.totalRows} rows</span>
                                                <span className={cn(
                                                    "px-1.5 py-0.5 rounded uppercase font-bold text-[10px]",
                                                    String(log.status).includes('REVERT') ? "bg-red-100 text-red-600" : "bg-green-100 text-green-600"
                                                )}>
                                                    {log.status}
                                                </span>
                                            </div>
                                        </div>

                                        {!String(log.status).includes('REVERT') && (
                                            <button
                                                onClick={() => handleRevert(log.batchId)}
                                                className="p-2 bg-white border border-gray-200 text-gray-400 hover:text-red-600 hover:border-red-200 rounded-lg transition-colors flex items-center gap-2"
                                                title="Revert this upload"
                                            >
                                                <RotateCcw className="w-4 h-4" />
                                                <span className="text-xs font-bold">Revert</span>
                                            </button>
                                        )}
                                    </div>
                                ))
                            ) : (
                                <div className="text-center py-10 text-gray-400 font-medium">
                                    No history found. Try uploading something!
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
