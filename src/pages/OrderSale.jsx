import React, { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { Search, TrendingUp, Download, CheckCircle2, Clock, Package, ArrowUpDown, ArrowUp, ArrowDown, AlertTriangle, BarChart2, Table, Calendar, Activity } from 'lucide-react';
import { cn } from '../lib/utils';
import * as XLSX from 'xlsx';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

// --- HELPERS ---
const getTrend = (dailySales) => {
    if (!dailySales || dailySales.length < 4) return { direction: 'neutral', icon: '—', pct: 0, color: 'text-gray-400' };

    // Compare the sum of the last 3 days to the sum of the 3 days before them
    const recent = dailySales.slice(-3).reduce((s, d) => s + d, 0);
    const previous = dailySales.slice(-6, -3).reduce((s, d) => s + d, 0);

    if (previous === 0 && recent > 0) return { direction: 'new', icon: '🆕', pct: 100, color: 'text-blue-500' };
    if (previous === 0 && recent === 0) return { direction: 'neutral', icon: '—', pct: 0, color: 'text-gray-400' };

    let change = ((recent - previous) / previous) * 100;
    // Cap absurdly high percentages (like 1 -> 15 is 1400%)
    if (change > 999) change = 999;

    if (change > 10) return { direction: 'up', icon: '↑', pct: change, color: 'text-green-600' };
    if (change < -10) return { direction: 'down', icon: '↓', pct: change, color: 'text-red-500' };
    return { direction: 'stable', icon: '→', pct: change, color: 'text-gray-500' };
};

const getDaysOfSupply = (fbaStock, avgDaily) => {
    if (avgDaily <= 0) return { display: "—", color: 'text-gray-400', urgency: "Chưa đủ data", badge: "bg-gray-100" };
    const days = Math.floor((fbaStock || 0) / avgDaily);
    if (days < 7) return { display: days + " ngày", color: 'text-red-600 font-bold', urgency: "Cần bổ sung gấp!", badge: "bg-red-100" };
    if (days < 30) return { display: days + " ngày", color: 'text-amber-600 font-medium', urgency: "Theo dõi", badge: "bg-amber-100" };
    return { display: days + " ngày", color: 'text-green-600', urgency: "An toàn", badge: "bg-green-100" };
};

export default function OrderSale() {
    const { products, salesHistory } = useStore();
    const [searchQuery, setSearchQuery] = useState("");
    const [dateRangeFilter, setDateRangeFilter] = useState(30); // 7, 14, 30
    const [viewMode, setViewMode] = useState('table'); // 'table', 'chart'

    // --- LOGIC: TỔNG HỢP VÀ CẮT LỌC NGÀY ---
    const { tableData, dailyTotals, dateObjects, dateHeaders, summaryStats } = useMemo(() => {
        const salesMap = {};
        let firstSaleDateTimestamp = Infinity;

        // 1. Build map and find the earliest date with actual sales
        (salesHistory || []).forEach(record => {
            const rawDate = record.date;
            if (!rawDate) return;

            const qty = Number(record.qty || 0);
            const d = new Date(rawDate);
            const ts = d.getTime();

            if (qty > 0 && ts < firstSaleDateTimestamp) {
                firstSaleDateTimestamp = ts;
            }

            const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            const key = String(record.asin || record.sku || "").trim().toUpperCase();
            if (!key) return;

            if (!salesMap[key]) salesMap[key] = {};
            salesMap[key][dateStr] = (salesMap[key][dateStr] || 0) + qty;
        });

        // 2. Determine effective date range
        const today = new Date();
        const requestedStart = new Date(today);
        requestedStart.setDate(today.getDate() - (dateRangeFilter - 1));

        let effectiveStart = requestedStart;
        if (firstSaleDateTimestamp !== Infinity) {
            const firstSaleDate = new Date(firstSaleDateTimestamp);
            // Don't show empty dates before the very first sale in history
            if (requestedStart < firstSaleDate) {
                effectiveStart = firstSaleDate;
            }
        }

        // Generate date columns
        const headers = [];
        const objects = [];
        let currentDate = new Date(effectiveStart);

        // Strip time for clean iteration
        currentDate.setHours(0, 0, 0, 0);
        const endDay = new Date(today);
        endDay.setHours(0, 0, 0, 0);

        while (currentDate <= endDay) {
            const yyyy = currentDate.getFullYear();
            const mm = String(currentDate.getMonth() + 1).padStart(2, '0');
            const dd = String(currentDate.getDate()).padStart(2, '0');
            const isoStr = `${yyyy}-${mm}-${dd}`;
            const displayStr = `${dd}/${mm}`;

            headers.push(displayStr);
            objects.push({ iso: isoStr, display: displayStr });

            currentDate.setDate(currentDate.getDate() + 1);
        }

        let daysWithAnySales = 0;
        objects.forEach(dObj => {
            const hasSales = Object.values(salesMap).some(pSales => pSales[dObj.iso] > 0);
            if (hasSales) daysWithAnySales++;
        });
        const actualDaysWithData = Math.max(1, daysWithAnySales);

        // 3. Process Product Data
        let totalSalesPeriod = 0;
        let totalSalesToday = 0;
        let totalSalesYesterday = 0;

        const data = products.map(p => {
            const cleanAsin = String(p.asin || "").trim().toUpperCase();
            const cleanSku = String(p.sku || "").trim().toUpperCase();
            const pSales = salesMap[cleanAsin] || salesMap[cleanSku] || {};

            const salesByDay = objects.map(dObj => pSales[dObj.iso] || 0);
            const totalPeriod = salesByDay.reduce((a, b) => a + b, 0);
            const avgDaily = Number((totalPeriod / actualDaysWithData).toFixed(1));
            const trendData = getTrend(salesByDay);
            const supplyData = getDaysOfSupply(p.fbaStock, avgDaily);

            // Accumulate globals
            totalSalesPeriod += totalPeriod;
            if (salesByDay.length > 0) totalSalesToday += salesByDay[salesByDay.length - 1];
            if (salesByDay.length > 1) totalSalesYesterday += salesByDay[salesByDay.length - 2];

            return {
                ...p,
                salesByDay,
                totalPeriod,
                avgDaily,
                trendData,
                supplyData
            };
        });

        // 4. Calculate column totals
        const totals = new Array(objects.length).fill(0);
        data.forEach(row => {
            row.salesByDay.forEach((qty, idx) => {
                totals[idx] += qty;
            });
        });

        const todayVsYesterdayPct = totalSalesYesterday > 0
            ? (((totalSalesToday - totalSalesYesterday) / totalSalesYesterday) * 100).toFixed(1)
            : 0;

        // Find Best Seller
        const bestSeller = [...data].sort((a, b) => b.totalPeriod - a.totalPeriod)[0];

        return {
            tableData: data,
            dailyTotals: totals,
            dateObjects: objects,
            dateHeaders: headers,
            summaryStats: {
                totalSalesPeriod,
                totalSalesToday,
                todayVsYesterdayPct,
                avgDailyTotal: Math.round(totalSalesPeriod / actualDaysWithData),
                bestSeller,
                actualDaysWithData
            }
        };
    }, [products, salesHistory, dateRangeFilter]);

    // --- STATE & LOGIC SORTING ---
    const [sortConfig, setSortConfig] = useState({ key: 'totalPeriod', direction: 'desc' });

    const handleSort = (key) => {
        setSortConfig(current => ({
            key,
            direction: current.key === key && current.direction === 'desc' ? 'asc' : 'desc'
        }));
    };

    // Lọc và Sắp xếp
    const sortedAndFilteredData = useMemo(() => {
        let result = tableData;

        // 1. Apply Search Filter
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            result = result.filter(p =>
                (p.name && p.name.toLowerCase().includes(q)) ||
                (p.sku && p.sku.toLowerCase().includes(q)) ||
                (p.asin && p.asin.toLowerCase().includes(q))
            );
        }

        // 2. Apply Sorting
        if (sortConfig.key) {
            result = [...result].sort((a, b) => {
                let aVal = a[sortConfig.key];
                let bVal = b[sortConfig.key];

                // Fallback for missing properties
                if (aVal === undefined || aVal === null) aVal = '';
                if (bVal === undefined || bVal === null) bVal = '';

                if (typeof aVal === 'string') aVal = aVal.toLowerCase();
                if (typeof bVal === 'string') bVal = bVal.toLowerCase();

                if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
                if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
                return 0;
            });
        }

        return result;
    }, [tableData, searchQuery, sortConfig]);

    // Helper render sort icon
    const renderSortIcon = (columnKey) => {
        if (sortConfig.key !== columnKey) return <ArrowUpDown className="w-3 h-3 text-gray-300 ml-1" />;
        return sortConfig.direction === 'asc' ?
            <ArrowUp className="w-3 h-3 text-blue-600 ml-1" /> :
            <ArrowDown className="w-3 h-3 text-blue-600 ml-1" />;
    };

    // Hàm tạo màu heatmap nhẹ cho ô chứa số lượng bán
    const getHeatmapColor = (qty, maxInRow) => {
        if (qty === 0) return "text-gray-300"; // Empty/Zero

        // Dynamic intensity calculation
        const intensity = maxInRow > 0 ? qty / maxInRow : 0;

        if (intensity > 0.7) return "bg-green-200 text-green-900 font-bold";
        if (intensity > 0.3) return "bg-green-100 text-green-800 font-semibold";
        return "bg-green-50 text-green-700 font-medium";
    };

    // Hàm Export Excel
    const handleExport = () => {
        if (sortedAndFilteredData.length === 0) return;

        const exportData = sortedAndFilteredData.map(row => {
            const item = {
                "Sản phẩm": row.name,
                "SKU": row.sku,
                "ASIN": row.asin,
                "Tổng kỳ": row.totalPeriod,
                "TB/ngày": row.avgDaily,
                "Ngày dự phòng": row.supplyData.display
            };
            dateObjects.forEach((d, idx) => {
                item[d.display] = row.salesByDay[idx];
            });
            return item;
        });

        const worksheet = XLSX.utils.json_to_sheet(exportData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Order Sale");
        XLSX.writeFile(workbook, `Order_Sale_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    return (
        <div className="p-2 md:p-3 space-y-4">
            {/* Header */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
                        <TrendingUp className="w-7 h-7 text-blue-600" />
                        Phân Tích Bán Hàng
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">Theo dõi doanh số Amazon FBA theo ngày và dự báo tồn kho.</p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    {/* View Toggle */}
                    <div className="flex items-center p-1 bg-gray-100 rounded-lg border border-gray-200">
                        <button
                            onClick={() => setViewMode('table')}
                            className={cn(
                                "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors",
                                viewMode === 'table' ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700 hover:bg-gray-200"
                            )}
                        >
                            <Table className="w-4 h-4" /> Bảng
                        </button>
                        <button
                            onClick={() => setViewMode('chart')}
                            className={cn(
                                "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors",
                                viewMode === 'chart' ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700 hover:bg-gray-200"
                            )}
                        >
                            <BarChart2 className="w-4 h-4" /> Biểu đồ
                        </button>
                    </div>

                    {/* Date Range Selector */}
                    <div className="flex items-center p-1 bg-gray-100 rounded-lg border border-gray-200">
                        {[7, 14, 30].map(days => (
                            <button
                                key={days}
                                onClick={() => setDateRangeFilter(days)}
                                className={cn(
                                    "px-3 py-1.5 rounded-md text-sm font-medium transition-colors",
                                    dateRangeFilter === days ? "bg-white text-blue-600 shadow-sm" : "text-gray-500 hover:text-gray-700 hover:bg-gray-200"
                                )}
                            >
                                {days} ngày
                            </button>
                        ))}
                    </div>

                    <div className="relative w-full md:w-56">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Tìm Tên, ASIN, SKU..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                        />
                    </div>
                    <button
                        onClick={handleExport}
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-medium text-sm shadow-sm"
                    >
                        <Download className="w-4 h-4" />
                        Xuất Excel
                    </button>
                </div>
            </div>

            {/* Thông báo Alert về khung thời gian thực tế */}
            {summaryStats.actualDaysWithData < dateRangeFilter && dateRangeFilter > 0 && (
                <div className="bg-blue-50 border border-blue-100 text-blue-700 px-4 py-2.5 rounded-xl text-sm flex items-center gap-2">
                    <Clock className="w-4 h-4 flex-shrink-0" />
                    <p>
                        Dữ liệu bán hàng thực tế hiển thị từ <b>{dateObjects[0]?.display}</b> đến <b>{dateObjects[dateObjects.length - 1]?.display}</b> ({summaryStats.actualDaysWithData} ngày). Các chỉ số trung bình được tính trên số ngày thực tế này.
                    </p>
                </div>
            )}

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:shadow-md transition-shadow">
                    <p className="text-sm font-medium text-gray-500 mb-1">Tổng đơn hôm nay</p>
                    <div className="flex items-end justify-between">
                        <h3 className="text-2xl font-bold text-gray-900">{summaryStats.totalSalesToday.toLocaleString()}</h3>
                        <div className={cn("flex items-center gap-1 text-sm font-medium px-2 py-0.5 rounded-full", summaryStats.todayVsYesterdayPct > 0 ? "bg-green-100 text-green-700" : summaryStats.todayVsYesterdayPct < 0 ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-600")}>
                            {summaryStats.todayVsYesterdayPct > 0 ? <TrendingUp className="w-3.5 h-3.5" /> : summaryStats.todayVsYesterdayPct < 0 ? <ArrowDown className="w-3.5 h-3.5" /> : <Activity className="w-3.5 h-3.5" />}
                            {Math.abs(summaryStats.todayVsYesterdayPct)}% vs h.qua
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:shadow-md transition-shadow">
                    <p className="text-sm font-medium text-gray-500 mb-1">Tổng đơn kỳ này ({summaryStats.actualDaysWithData} ngày)</p>
                    <div className="flex items-end justify-between">
                        <h3 className="text-2xl font-bold text-blue-600">{summaryStats.totalSalesPeriod.toLocaleString()}</h3>
                        <Package className="w-5 h-5 text-gray-300" />
                    </div>
                </div>

                <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:shadow-md transition-shadow">
                    <p className="text-sm font-medium text-gray-500 mb-1 mt-[-2px]">Mức bán trung bình</p>
                    <div className="flex items-end justify-between">
                        <h3 className="text-2xl font-bold text-gray-900">{summaryStats.avgDailyTotal.toLocaleString()} <span className="text-base font-normal text-gray-500">đ/ngày</span></h3>
                        <Activity className="w-5 h-5 text-gray-300" />
                    </div>
                </div>

                <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:shadow-md transition-shadow flex items-center justify-between">
                    <div className="min-w-0 pr-3">
                        <p className="text-sm font-medium text-gray-500 mb-1">Bán chạy nhất kỳ</p>
                        <h3 className="text-base font-bold text-gray-900 truncate" title={summaryStats.bestSeller?.name}>{summaryStats.bestSeller?.name || 'N/A'}</h3>
                        <p className="text-sm text-green-600 font-medium">{summaryStats.bestSeller?.totalPeriod || 0} đơn</p>
                    </div>
                    {summaryStats.bestSeller?.imageUrl ?
                        <img src={summaryStats.bestSeller.imageUrl} alt="Best Seller" className="w-12 h-12 rounded-lg object-cover border border-gray-100 flex-shrink-0" /> :
                        <div className="w-12 h-12 rounded-lg bg-gray-50 border border-gray-100 flex flex-shrink-0 items-center justify-center"><Package className="w-6 h-6 text-gray-300" /></div>
                    }
                </div>
            </div>

            {/* Content Area (Chart or Table) */}
            {viewMode === 'table' ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden flex flex-col h-[calc(100vh-130px)] min-h-[500px]">
                    <div className="flex-1 overflow-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent">
                        <table className="w-full text-sm text-left whitespace-nowrap border-collapse">
                            <thead className="text-xs text-gray-500 bg-gray-50 sticky top-0 z-30">
                                <tr>
                                    {/* Cột cố định */}
                                    <th
                                        className="px-2 py-2 font-semibold sticky left-0 z-40 bg-gray-50 border-b border-r border-gray-100 w-[208px] min-w-[208px] max-w-[208px] text-xs cursor-pointer hover:bg-gray-100 transition-colors"
                                        onClick={() => handleSort('name')}
                                    >
                                        <div className="flex items-center justify-between">
                                            <span>Sản phẩm</span>
                                            {renderSortIcon('name')}
                                        </div>
                                    </th>
                                    <th
                                        className="px-2 py-2 font-semibold text-center border-b border-r border-gray-100 bg-gray-50 sticky left-[208px] z-40 text-xs w-[64px] min-w-[64px] max-w-[64px] cursor-pointer hover:bg-gray-100 transition-colors"
                                        onClick={() => handleSort('fbaStock')}
                                    >
                                        <div className="flex items-center justify-center">
                                            <span>Tồn FBA</span>
                                            {renderSortIcon('fbaStock')}
                                        </div>
                                    </th>
                                    <th
                                        className="px-2 py-2 font-semibold text-center border-b border-r border-gray-100 bg-blue-50 text-blue-700 sticky left-[272px] z-40 text-xs w-[64px] min-w-[64px] max-w-[64px] cursor-pointer hover:bg-blue-100 transition-colors"
                                        onClick={() => handleSort('totalPeriod')}
                                    >
                                        <div className="flex items-center justify-center">
                                            <span>Tổng kỳ</span>
                                            {renderSortIcon('totalPeriod')}
                                        </div>
                                    </th>
                                    <th
                                        className="px-2 py-2 font-semibold text-center border-b border-r border-gray-100 bg-indigo-50 text-indigo-700 sticky left-[336px] z-40 text-xs w-[64px] min-w-[64px] max-w-[64px] cursor-pointer hover:bg-indigo-100 transition-colors"
                                        onClick={() => handleSort('avgDaily')}
                                    >
                                        <div className="flex items-center justify-center">
                                            <span>TB/ngày</span>
                                            {renderSortIcon('avgDaily')}
                                        </div>
                                    </th>
                                    <th
                                        className="px-2 py-2 font-semibold text-center border-b border-r border-gray-100 bg-gray-50 sticky left-[400px] z-40 text-xs w-[64px] min-w-[64px] max-w-[64px] cursor-pointer hover:bg-gray-100 transition-colors"
                                    >
                                        <div className="flex items-center justify-center">
                                            <span>Trend</span>
                                        </div>
                                    </th>
                                    <th
                                        className="px-2 py-2 font-semibold text-center border-b border-r border-gray-100 bg-gray-50 sticky left-[464px] z-40 text-xs w-[80px] min-w-[80px] max-w-[80px] shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] cursor-pointer hover:bg-gray-100 transition-colors"
                                    >
                                        <div className="flex items-center justify-center text-[11px] leading-tight">
                                            <span>Ngày DP</span>
                                        </div>
                                    </th>
                                    {/* N Cột ngày động */}
                                    {dateHeaders.map((dateStr, idx) => (
                                        <th key={idx} className={cn(
                                            "px-1 py-2 font-semibold text-center border-b border-r border-gray-100 min-w-[44px] text-[11px]",
                                            idx === dateHeaders.length - 1 ? "bg-blue-50 text-blue-700" : "bg-gray-50"
                                        )}>
                                            {dateStr}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {/* Hàng Tổng Cộng - sticky cả dọc lẫn ngang */}
                                <tr className="bg-blue-50/30 sticky top-[32px] z-20 font-bold text-xs border-t border-gray-200">
                                    <td className="px-2 py-2 sticky left-0 z-30 bg-blue-50 border-r border-gray-100 border-b border-b-gray-200">
                                        Tổng cộng
                                    </td>
                                    <td className="px-2 py-2 text-center sticky left-[208px] z-30 bg-blue-50 border-r border-gray-100">
                                        {sortedAndFilteredData.reduce((sum, item) => sum + (item.fbaStock || 0), 0)}
                                    </td>
                                    <td className="px-2 py-2 text-center sticky left-[272px] z-30 bg-blue-100 border-r border-blue-200 text-blue-800">
                                        {summaryStats.totalSalesPeriod}
                                    </td>
                                    <td className="px-2 py-2 text-center sticky left-[336px] z-30 bg-indigo-100 border-r border-indigo-200 text-indigo-800">
                                        {summaryStats.avgDailyTotal}
                                    </td>
                                    <td className="px-2 py-2 text-center sticky left-[400px] z-30 bg-gray-50 border-r border-gray-200 text-gray-500">
                                        —
                                    </td>
                                    <td className="px-2 py-2 text-center sticky left-[464px] z-30 bg-gray-50 border-r border-gray-200 text-gray-500 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                                        —
                                    </td>
                                    {dailyTotals.map((total, idx) => (
                                        <td key={idx} className="px-1 py-2 text-center border-r border-gray-100 text-blue-700 text-xs">
                                            {total > 0 ? total : '-'}
                                        </td>
                                    ))}
                                </tr>

                                {/* Dữ liệu sản phẩm */}
                                {sortedAndFilteredData.length > 0 ? (
                                    sortedAndFilteredData.map((row) => (
                                        <tr key={row.id} className="hover:bg-blue-50/30 transition-colors group">
                                            {/* Cố định thông tin SP */}
                                            <td className="px-2 py-1 sticky left-0 z-10 bg-white group-hover:bg-blue-50/30 border-r border-gray-100 w-[208px] min-w-[208px] max-w-[208px]">
                                                <div className="flex items-center gap-2">
                                                    {/* Out of stock warning border indicator */}
                                                    {(row.fbaStock === 0 && row.totalPeriod > 0) && (
                                                        <div className="absolute left-0 top-0 bottom-0 w-1 bg-red-500 rounded-r-full" title="Sản phẩm đang bán tốt nhưng hết FBA!"></div>
                                                    )}
                                                    <div className="w-8 h-8 rounded-md bg-gray-50 border border-gray-100 overflow-hidden flex-shrink-0 ml-1">
                                                        {row.imageUrl ? (
                                                            <img src={row.imageUrl} alt={row.name} className="w-full h-full object-cover" />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center text-gray-300">
                                                                <Package className="w-4 h-4" />
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="font-semibold text-gray-900 truncate text-xs" title={row.name}>{row.name}</p>
                                                        <div className="flex items-center gap-1 text-[10px] text-gray-500 mt-0.5">
                                                            <span className="font-mono bg-gray-100 px-1 py-0.5 rounded text-gray-700">{row.asin || 'N/A'}</span>
                                                            <span className="truncate" title={row.sku}>{row.sku}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Tồn FBA */}
                                            <td className="px-2 py-1 text-center sticky left-[208px] z-10 bg-white group-hover:bg-blue-50/30 border-r border-gray-100 font-medium text-xs">
                                                {row.fbaStock > 0 ? (
                                                    <span className="text-gray-900">{row.fbaStock}</span>
                                                ) : (
                                                    <span className="text-red-600 font-bold bg-red-50 px-2 py-0.5 rounded">0</span>
                                                )}
                                            </td>

                                            {/* Tổng kỳ */}
                                            <td className="px-2 py-1 text-center sticky left-[272px] z-10 bg-blue-50 group-hover:bg-blue-100 border-r border-gray-100 font-bold text-blue-700 text-xs">
                                                {row.totalPeriod}
                                            </td>

                                            {/* TB/ngày */}
                                            <td className="px-2 py-1 text-center sticky left-[336px] z-10 bg-indigo-50 group-hover:bg-indigo-100 border-r border-gray-100 font-bold text-indigo-700 text-xs">
                                                {row.avgDaily}
                                            </td>

                                            {/* Trend */}
                                            <td className="px-1 py-1 text-center sticky left-[400px] z-10 bg-white group-hover:bg-blue-50/30 border-r border-gray-100">
                                                <div className="flex items-center justify-center gap-0.5">
                                                    <span className={cn("text-xs", row.trendData.color)}>{row.trendData.icon}</span>
                                                    {row.trendData.pct !== 0 && <span className={cn("text-[10px]", row.trendData.color)}>{Math.abs(Math.round(row.trendData.pct))}%</span>}
                                                </div>
                                            </td>

                                            {/* Ngày Dự Phòng */}
                                            <td className="px-1 py-1 text-center sticky left-[464px] z-10 bg-white group-hover:bg-blue-50/30 border-r border-gray-100 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                                                <div className="flex justify-center">
                                                    <span
                                                        className={cn("px-1.5 py-0.5 rounded-[4px] text-[10px]", row.supplyData.badge, row.supplyData.color)}
                                                        title={row.supplyData.urgency}
                                                    >
                                                        {row.supplyData.display}
                                                    </span>
                                                </div>
                                            </td>

                                            {/* Các cột ngày */}
                                            {row.salesByDay.map((qty, idx) => (
                                                <td key={idx} className="p-0 border-r border-gray-100">
                                                    <div className={cn(
                                                        "w-full h-full min-h-[32px] flex items-center justify-center transition-colors text-xs border border-transparent",
                                                        getHeatmapColor(qty, Math.max(...row.salesByDay))
                                                    )}>
                                                        {qty > 0 ? qty : '—'}
                                                    </div>
                                                </td>
                                            ))}
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={4 + dateObjects.length} className="px-4 py-12 text-center text-gray-500 bg-white">
                                            Không tìm thấy sản phẩm nào.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Status Bar */}
                    <div className="px-4 py-3 bg-gray-50/50 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500 rounded-b-xl">
                        <div className="flex items-center gap-4">
                            <span className="flex items-center gap-1.5">
                                <CheckCircle2 className="w-4 h-4 text-green-500" />
                                Đã tải <b>{sortedAndFilteredData.length}</b> sản phẩm
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <Clock className="w-4 h-4" />
                            Dữ liệu từ <b>{dateObjects[0]?.display}</b> đến <b>{dateObjects[dateObjects.length - 1]?.display}</b>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm h-[calc(100vh-130px)] min-h-[500px] flex flex-col">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-gray-900">Biểu đồ Trend: Top 10 Sản Phẩm Của Kỳ ({dateRangeFilter} Ngày)</h3>
                        <div className="flex items-center gap-4 text-sm font-medium">
                            <div className="flex items-center gap-1.5 text-blue-600 bg-blue-50 px-3 py-1.5 rounded-lg">
                                <TrendingUp className="w-4 h-4" /> Tổng quan xu hướng
                            </div>
                        </div>
                    </div>

                    <div className="flex-1 min-h-0 relative">
                        {(() => {
                            if (!sortedAndFilteredData || sortedAndFilteredData.length === 0) {
                                return <div className="absolute inset-0 flex items-center justify-center text-gray-400">Không có dữ liệu biểu đồ.</div>;
                            }

                            const top10 = [...sortedAndFilteredData].sort((a, b) => b.totalPeriod - a.totalPeriod).slice(0, 10);
                            const chartData = dateObjects.map((d, idx) => {
                                const pt = { date: d.display };
                                top10.forEach(p => { pt[p.name] = p.salesByDay[idx] || 0; });
                                return pt;
                            });

                            const COLORS = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#9333ea', '#0891b2', '#be185d', '#ea580c', '#4f46e5', '#65a30d'];

                            return (
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 20 }}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                                        <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#6B7280' }} tickMargin={10} axisLine={false} tickLine={false} />
                                        <YAxis tick={{ fontSize: 12, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                                        <Tooltip
                                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 15px rgba(0,0,0,0.1)' }}
                                            itemStyle={{ fontSize: '12px', fontWeight: 600 }}
                                        />
                                        <Legend wrapperStyle={{ paddingTop: '20px' }} />
                                        {top10.map((p, idx) => (
                                            <Line
                                                key={p.id}
                                                type="monotone"
                                                dataKey={p.name}
                                                name={p.sku || p.name}
                                                stroke={COLORS[idx % COLORS.length]}
                                                strokeWidth={2.5}
                                                dot={false}
                                                activeDot={{ r: 6, strokeWidth: 0 }}
                                            />
                                        ))}
                                    </LineChart>
                                </ResponsiveContainer>
                            );
                        })()}
                    </div>
                </div>
            )}
        </div>
    );
}
