import { useState, useEffect, useMemo, useCallback } from "react";
import { Lock, Upload, DollarSign, TrendingUp, Activity, Calendar, Users, Filter, RefreshCw, Loader2, X } from "lucide-react";
import Papa from "papaparse";
import * as api from "../services/api";
import { ComposedChart, Line, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area } from "recharts";
import { cn, getDriveDirectLink } from "../lib/utils";

// --- HELPERS ---
const CURRENCY_FORMAT = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
});

const PERCENT_FORMAT = new Intl.NumberFormat('en-US', {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
});

const formatDate = (d) => {
    return d.toISOString().split('T')[0];
};

const getDateRange = (rangeType) => {
    const end = new Date();
    const start = new Date();

    switch (rangeType) {
        case '7d': start.setDate(end.getDate() - 7); break;
        case '30d': start.setDate(end.getDate() - 30); break;
        case 'this_month': start.setDate(1); break;
        case 'last_month':
            start.setMonth(start.getMonth() - 1);
            start.setDate(1);
            end.setDate(0); // Last day of prev month
            break;
        default: break;
    }
    return { start: formatDate(start), end: formatDate(end) };
};

// --- MAIN COMPONENT ---
export default function Status() {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");

    // DATA STATE
    const [reportData, setReportData] = useState(null); // Data from API
    const [productStats, setProductStats] = useState([]); // [NEW]
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);

    // FILTERS
    const [dateRange, setDateRange] = useState("30d");
    const [customStart, setCustomStart] = useState("");
    const [customEnd, setCustomEnd] = useState("");

    // MODAL STATE
    const [showDateModal, setShowDateModal] = useState(false);
    const [showAdsModal, setShowAdsModal] = useState(false); // [NEW]
    const [pendingData, setPendingData] = useState(null);
    const [selectedDate, setSelectedDate] = useState(formatDate(new Date(new Date().setDate(new Date().getDate() - 1))));
    const [adsDate, setAdsDate] = useState(formatDate(new Date(new Date().setDate(new Date().getDate() - 1)))); // [NEW]
    const [adsAmount, setAdsAmount] = useState(""); // [NEW]

    // --- LOGIN LOGIC ---
    const handleLogin = (e) => {
        e.preventDefault();
        if (password === "2908") {
            setIsAuthenticated(true);
            setError("");
        } else {
            setError("Mật khẩu không đúng");
            setPassword("");
        }
    };

    // --- DATA FETCHING ---
    const fetchReport = useCallback(async () => {
        setLoading(true);
        let start, end;

        if (dateRange === 'custom') {
            start = customStart;
            end = customEnd;
        } else {
            const range = getDateRange(dateRange);
            start = range.start;
            end = range.end;
        }

        if (!start || !end) {
            setLoading(false);
            return;
        }

        try {
            const res = await api.getFinancialReport(start, end);
            if (res && res.status === 'success') {
                setReportData(res.data); // Keep existing for Charts
                setProductStats(res.productStats || []); // [NEW] Store Product PnL
            }
        } catch (err) {
            console.error("Fetch Error", err);
        } finally {
            setLoading(false);
        }
    }, [dateRange, customStart, customEnd]);

    // Fetch on mount (if authed) & when filter changes
    useEffect(() => {
        if (isAuthenticated) {
            fetchReport();
        }
    }, [isAuthenticated, dateRange, customStart, customEnd, fetchReport]);

    // --- CSV UPLOAD LOGIC ---
    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setUploading(true);
        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: async (results) => {
                const headers = results.meta.fields || [];
                const isByAsin = headers.includes("(Child) ASIN") || headers.includes("ASIN");
                const hasDate = headers.includes("Date");

                if (!hasDate && !isByAsin) {
                    alert("Lỗi: File không hợp lệ. Cần cột 'Date' (cho báo cáo theo thời gian) hoặc 'ASIN' (cho báo cáo theo sản phẩm).");
                    setUploading(false);
                    return;
                }

                // If no date, but is ASIN report -> Ask for Date
                if (!hasDate && isByAsin) {
                    setPendingData(results.data);
                    setShowDateModal(true);
                    setUploading(false);
                    return;
                }

                // Normal Process (Date exists)
                processAndUpload(results.data);
                e.target.value = null; // Reset input
            }
        });
    };

    const processAndUpload = async (rawData, manualDate = null) => {
        setUploading(true);
        const processData = rawData.map(row => {
            const dateStr = manualDate || row["Date"];
            // Check valid date
            if (!dateStr) return null;

            return {
                date: dateStr,
                // Try various key formats
                sales: parseFloat((row["Ordered Product SalesAmount"] || row["Ordered Product Sales"] || "0").replace(/[$,]/g, '')),
                units: parseInt(row["Units Ordered"] || row["Units"] || 0),
                asin: row["ASIN"] || row["(Child) ASIN"] || "",
                sku: row["SKU"] || "",
                title: row["Title"] || ""
            };
        }).filter(r => r && r.date); // Filter valids

        if (processData.length > 0) {
            const res = await api.uploadAmazonCsv(processData);
            if (res.status === 'success') {
                alert(res.message);
                fetchReport(); // Refresh
            } else {
                alert("Upload Failed: " + res.message);
            }
        } else {
            alert("Lỗi: Không tìm thấy dữ liệu hợp lệ.");
        }
        setUploading(false);
        setShowDateModal(false);
        setPendingData(null);
    };

    const confirmDateUpload = () => {
        if (!selectedDate || !pendingData) return;
        processAndUpload(pendingData, selectedDate);
    };

    const handleSaveAds = async () => {
        if (!adsDate || !adsAmount) return;
        setUploading(true);
        const res = await api.recordMarketingSpend(adsDate, adsAmount);
        if (res.status === 'success') {
            alert(res.message);
            fetchReport(); // Refresh data
            setShowAdsModal(false);
            setAdsAmount("");
        } else {
            alert("Error: " + res.message);
        }
        setUploading(false);
    };

    // --- CALCULATIONS ---
    const dashboardMetrics = useMemo(() => {
        if (!reportData || !reportData.length) return null;

        let totalRevenue = 0;
        let totalUnits = 0;
        let totalCogs = 0;
        let totalFees = 0;
        let totalGrossProfit = 0;
        let totalAdSpend = 0;
        let totalNetProfit = 0;

        const rows = reportData.map(r => {
            const adSpend = r.adSpend || 0;
            const netProfit = r.profit; // Backend sends Net Profit (Gross - Ads)
            const grossProfit = netProfit + adSpend; // Reconstruct Gross Profit

            totalRevenue += r.sales;
            totalUnits += r.units;
            totalCogs += r.cogs;
            totalFees += r.fees;
            totalGrossProfit += grossProfit;
            totalAdSpend += adSpend;
            totalNetProfit += netProfit;

            return {
                ...r,
                grossProfit, // For chart (Line 1)
                netProfit,    // For chart (Line 2)
                adSpend
            };
        });

        const netMargin = totalRevenue > 0 ? (totalNetProfit / totalRevenue) : 0;
        const tacos = totalRevenue > 0 ? (totalAdSpend / totalRevenue) : 0;

        return {
            rows,
            totalRevenue,
            totalUnits,
            totalCogs,
            totalFees,
            totalGrossProfit,
            totalAdSpend,
            finalNetProfit: totalNetProfit,
            netMargin,
            tacos
        };

    }, [reportData]);


    // --- RENDERING ---

    if (!isAuthenticated) {
        return (
            <div className="flex flex-col items-center justify-center h-[calc(100vh-100px)]">
                <div className="bg-white p-8 rounded-2xl shadow-xl border border-gray-100 w-full max-w-sm text-center">
                    <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Lock className="w-8 h-8 text-blue-600" />
                    </div>
                    <form onSubmit={handleLogin} className="space-y-4">
                        <div>
                            <input
                                type="password"
                                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-center font-bold tracking-widest"
                                placeholder="PASSCODE"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoFocus
                            />
                            {error && <p className="text-red-500 text-xs mt-2 font-bold">{error}</p>}
                        </div>
                        <button type="submit" className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-200">
                            Access Dashboard
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-20 relative">

            {/* MODAL: Date Selection */}
            {showDateModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-6 animate-in zoom-in-95 duration-200">
                        <div className="flex justify-between items-center mb-4">
                            <div className="flex items-center gap-2">
                                <Calendar className="w-5 h-5 text-blue-600" />
                                <h3 className="text-lg font-bold text-gray-900">Chọn Ngày Báo Cáo</h3>
                            </div>
                            <button onClick={() => setShowDateModal(false)} className="p-1 hover:bg-gray-100 rounded-full">
                                <X className="w-5 h-5 text-gray-400" />
                            </button>
                        </div>

                        <p className="text-sm text-gray-500 mb-4">
                            Bạn đang upload file "Chi tiết theo Sản Phẩm". Hãy chọn ngày tương ứng cho dữ liệu này để lưu vào lịch sử.
                        </p>

                        <div className="mb-6">
                            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Ngày dữ liệu</label>
                            <input
                                type="date"
                                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-bold text-gray-900 focus:ring-2 focus:ring-blue-500 outline-none"
                                value={selectedDate}
                                onChange={(e) => setSelectedDate(e.target.value)}
                            />
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={() => setShowDateModal(false)}
                                className="flex-1 py-3 text-sm font-bold text-gray-500 hover:bg-gray-100 rounded-xl transition-colors"
                            >
                                Hủy bỏ
                            </button>
                            <button
                                onClick={confirmDateUpload}
                                className="flex-1 py-3 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-lg shadow-blue-200 transition-colors flex items-center justify-center gap-2"
                            >
                                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                                Xác nhận & Upload
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: Record Ads */}
            {showAdsModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-6 animate-in zoom-in-95 duration-200">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-bold text-gray-900">Record Ad Spend</h3>
                            <button onClick={() => setShowAdsModal(false)} className="p-1 hover:bg-gray-100 rounded-full">
                                <X className="w-5 h-5 text-gray-400" />
                            </button>
                        </div>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Date</label>
                                <input type="date" className="w-full p-3 bg-gray-50 rounded-xl font-bold" value={adsDate} onChange={e => setAdsDate(e.target.value)} />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Amount ($)</label>
                                <input type="number" className="w-full p-3 bg-gray-50 rounded-xl font-bold text-lg" value={adsAmount} onChange={e => setAdsAmount(e.target.value)} placeholder="0.00" autoFocus />
                            </div>
                            <button onClick={handleSaveAds} className="w-full py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 flex justify-center items-center gap-2">
                                {uploading ? <Loader2 className="animate-spin" /> : <DollarSign className="w-4 h-4" />}
                                Save Record
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* 1. Header & Controls */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <Activity className="w-5 h-5 text-blue-600" />
                        <h1 className="text-2xl font-black text-gray-900">Financial Intelligence</h1>
                    </div>
                    <p className="text-xs text-gray-500">Historical Reporting & Profitability Analysis</p>
                </div>

                <div className="flex flex-col md:flex-row gap-4 items-end md:items-center w-full md:w-auto">

                    {/* Date Filters */}
                    <div className="flex items-center gap-2 bg-gray-50 p-1 rounded-lg border border-gray-200">
                        <select
                            className="bg-transparent text-sm font-bold text-gray-700 px-3 py-1.5 focus:outline-none"
                            value={dateRange}
                            onChange={(e) => setDateRange(e.target.value)}
                        >
                            <option value="7d">Last 7 Days</option>
                            <option value="30d">Last 30 Days</option>
                            <option value="this_month">This Month</option>
                            <option value="last_month">Last Month</option>
                            <option value="custom">Custom Range</option>
                        </select>

                        {dateRange === 'custom' && (
                            <div className="flex items-center gap-2 px-2 border-l border-gray-200">
                                <input type="date" className="bg-transparent text-xs" value={customStart} onChange={e => setCustomStart(e.target.value)} />
                                <span className="text-gray-400">-</span>
                                <input type="date" className="bg-transparent text-xs" value={customEnd} onChange={e => setCustomEnd(e.target.value)} />
                            </div>
                        )}

                        <button onClick={fetchReport} className="p-1.5 hover:bg-white hover:shadow-sm rounded-md transition-all" title="Refresh">
                            <RefreshCw className={cn("w-4 h-4 text-gray-500", loading && "animate-spin")} />
                        </button>
                    </div>

                    {/* Ad Spend Button */}
                    <button
                        onClick={() => setShowAdsModal(true)}
                        className="flex items-center gap-2 bg-gray-50 px-3 py-2 rounded-lg border border-gray-200 hover:bg-white transition-colors"
                    >
                        <div className="p-1 bg-blue-100 rounded text-blue-600"><DollarSign className="w-3 h-3" /></div>
                        <span className="text-xs font-bold text-gray-600">Record Ads</span>
                    </button>

                    {/* CSV Uploader */}
                    <div className="relative group">
                        <label className={`flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg font-bold cursor-pointer hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all active:scale-95 ${uploading ? 'opacity-70 pointer-events-none' : ''}`}>
                            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                            {uploading ? 'Syncing...' : 'Upload CSV'}
                            <input type="file" accept=".csv" className="hidden" onChange={handleFileUpload} disabled={uploading} />
                        </label>
                    </div>
                </div>
            </div>

            {/* LOADING STATE */}
            {loading && !dashboardMetrics && (
                <div className="h-64 flex items-center justify-center">
                    <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                </div>
            )}

            {/* DASHBOARD CONTENT */}
            {!loading && dashboardMetrics ? (
                <>
                    {/* 2. ZONE A: KPI CARDS */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {/* Revenue */}
                        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex flex-col justify-between h-32">
                            <div className="flex items-center justify-between">
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Revenue</p>
                                <div className="p-1.5 bg-green-50 rounded-lg"><TrendingUp className="w-4 h-4 text-green-600" /></div>
                            </div>
                            <div>
                                <h3 className="text-2xl font-black text-gray-900">{CURRENCY_FORMAT.format(dashboardMetrics.totalRevenue)}</h3>
                                <p className="text-[10px] text-gray-400 mt-1">{dashboardMetrics.totalUnits} Units</p>
                            </div>
                        </div>

                        {/* Net Profit */}
                        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex flex-col justify-between h-32 relative overflow-hidden group">
                            <div className={cn("absolute -right-4 -top-4 p-4 rounded-full opacity-5 group-hover:opacity-10 transition-opacity", dashboardMetrics.finalNetProfit >= 0 ? "bg-green-500" : "bg-red-500")}>
                                <DollarSign className="w-16 h-16" />
                            </div>
                            <div className="flex items-center justify-between relative z-10">
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Net Profit</p>
                                <div className={cn("p-1.5 rounded-lg", dashboardMetrics.finalNetProfit >= 0 ? "bg-green-50 text-green-600" : "bg-red-50 text-red-600")}>
                                    <DollarSign className="w-4 h-4" />
                                </div>
                            </div>
                            <div className="relative z-10">
                                <h3 className={cn("text-2xl font-black", dashboardMetrics.finalNetProfit >= 0 ? "text-green-600" : "text-red-600")}>
                                    {CURRENCY_FORMAT.format(dashboardMetrics.finalNetProfit)}
                                </h3>
                                <p className="text-[10px] text-gray-400 mt-1">Post-Ad Profit</p>
                            </div>
                        </div>

                        {/* Net Margin */}
                        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex flex-col justify-between h-32">
                            <div className="flex items-center justify-between">
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Net Margin</p>
                                <div className={cn("p-1.5 rounded-lg", dashboardMetrics.netMargin > 0.2 ? "bg-green-50 text-green-600" : "bg-yellow-50 text-yellow-600")}>
                                    <Activity className="w-4 h-4" />
                                </div>
                            </div>
                            <div>
                                <h3 className={cn("text-2xl font-black",
                                    dashboardMetrics.netMargin > 0.2 ? "text-green-600" :
                                        dashboardMetrics.netMargin > 0.1 ? "text-yellow-600" : "text-red-600"
                                )}>
                                    {PERCENT_FORMAT.format(dashboardMetrics.netMargin)}
                                </h3>
                                <div className="w-full bg-gray-100 h-1 mt-2 rounded-full overflow-hidden">
                                    <div className={cn("h-full rounded-full", dashboardMetrics.netMargin > 0.2 ? "bg-green-500" : "bg-yellow-500")} style={{ width: `${Math.min(dashboardMetrics.netMargin * 100, 100)}%` }}></div>
                                </div>
                            </div>
                        </div>

                        {/* TACOS */}
                        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex flex-col justify-between h-32">
                            <div className="flex items-center justify-between">
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">TACOS</p>
                                <div className="p-1.5 bg-blue-50 rounded-lg"><Users className="w-4 h-4 text-blue-600" /></div>
                            </div>
                            <div>
                                <h3 className="text-2xl font-black text-gray-900">{PERCENT_FORMAT.format(dashboardMetrics.tacos)}</h3>
                                <p className="text-[10px] text-gray-400 mt-1">Marketing Cost</p>
                            </div>
                        </div>
                    </div>

                    {/* 3. CHARTS ZONE */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-80">
                        {/* Trend Chart */}
                        <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-gray-100 shadow-sm flex flex-col">
                            <div className="mb-4">
                                <h4 className="font-bold text-gray-900 text-sm">Financial Trend</h4>
                                <p className="text-[10px] text-gray-500">Revenue Analysis over Time</p>
                            </div>
                            <div className="flex-1 w-full min-h-0">
                                <ResponsiveContainer width="100%" height="100%">
                                    <ComposedChart data={dashboardMetrics.rows}>
                                        <defs>
                                            <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#16a34a" stopOpacity={0.2} />
                                                <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f5f5f5" />
                                        <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={30} />
                                        <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(val) => `$${val / 1000}k`} />
                                        <Tooltip
                                            contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', fontSize: '12px' }}
                                            formatter={(value) => CURRENCY_FORMAT.format(value)}
                                        />
                                        <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                                        <Bar dataKey="sales" name="Revenue" fill="#f3f4f6" radius={[4, 4, 0, 0]} barSize={20} />
                                        <Area type="monotone" dataKey="grossProfit" name="Gross Profit" stroke="#16a34a" strokeWidth={2} fillOpacity={1} fill="url(#colorProfit)" />
                                        <Line type="monotone" dataKey="adSpend" name="Ad Spend" stroke="#3b82f6" strokeWidth={2} dot={false} />
                                        <Line type="monotone" dataKey="fees" name="Fees" stroke="#f97316" strokeWidth={2} dot={false} />
                                        <Line type="monotone" dataKey="cogs" name="COGS" stroke="#9ca3af" strokeWidth={2} dot={false} />
                                    </ComposedChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Cost Structure */}
                        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm flex flex-col">
                            <div className="mb-4">
                                <h4 className="font-bold text-gray-900 text-sm">Cost Breakdown</h4>
                                <p className="text-[10px] text-gray-500">Revenue Distribution</p>
                            </div>
                            <div className="flex-1 flex flex-col justify-center gap-3">
                                {[
                                    { label: 'COGS', value: dashboardMetrics.totalCogs, color: 'bg-gray-400' },
                                    { label: 'Platform Fees', value: dashboardMetrics.totalFees, color: 'bg-orange-400' },
                                    { label: 'Ad Spend', value: dashboardMetrics.totalAdSpend, color: 'bg-blue-500' },
                                    { label: 'Net Profit', value: dashboardMetrics.finalNetProfit, color: 'bg-green-500' }
                                ].map((item, idx) => {
                                    const percent = dashboardMetrics.totalRevenue > 0 ? (item.value / dashboardMetrics.totalRevenue) : 0;
                                    return (
                                        <div key={idx} className="group">
                                            <div className="flex justify-between text-xs mb-1">
                                                <span className="text-gray-500 font-medium">{item.label}</span>
                                                <span className="font-bold text-gray-700">{PERCENT_FORMAT.format(percent)}</span>
                                            </div>
                                            <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                                                <div className={cn("h-full rounded-full transition-all duration-500", item.color)} style={{ width: `${Math.max(percent * 100, 2)}%` }}></div>
                                            </div>
                                            <div className="text-[10px] text-gray-400 text-right mt-0.5">{CURRENCY_FORMAT.format(item.value)}</div>
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    </div>

                    {/* 4. PRODUCT PnL ANALYSIS TABLE */}
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden flex flex-col mt-6">
                        <div className="p-5 border-b border-gray-100">
                            <h4 className="font-bold text-gray-900 text-sm">Product Unit Economics (P&L Analysis)</h4>
                            <p className="text-[10px] text-gray-500">Net Profit Breakdown by Product (Revenue - COGS - Fees - Ads)</p>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead className="bg-gray-50 text-[10px] font-black text-gray-500 uppercase tracking-widest">
                                    <tr>
                                        <th className="px-6 py-3">Product</th>
                                        <th className="px-6 py-3 text-right">Avg Price</th>
                                        <th className="px-6 py-3 text-right">Unit COGS</th>
                                        <th className="px-6 py-3 text-right">Fees + Ads</th>
                                        <th className="px-6 py-3 text-right">Net Profit</th>
                                        <th className="px-6 py-3 text-center">ROI</th>
                                    </tr>
                                </thead>
                                <tbody className="text-xs divide-y divide-gray-50">
                                    {(productStats || []).map((p, idx) => {
                                        const avgPrice = p.units > 0 ? (p.sales / p.units) : 0;
                                        const unitProfit = p.units > 0 ? (p.netProfit / p.units) : 0;
                                        const breakdown = p.breakdown || {};

                                        return (
                                            <tr key={idx} className="hover:bg-gray-50/50">
                                                <td className="px-6 py-4 font-bold text-gray-900 flex items-center gap-3">
                                                    <div className="w-8 h-8 bg-gray-100 rounded-md overflow-hidden border border-gray-200">
                                                        {p.image ? (
                                                            <img src={getDriveDirectLink(p.image)} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center bg-gray-200 text-gray-400 text-[8px]">IMG</div>
                                                        )}
                                                    </div>
                                                    <div>
                                                        <div className="line-clamp-1">{p.name || p.asin}</div>
                                                        <div className="text-[10px] font-mono text-gray-400 font-normal">{p.sku}</div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-right">{CURRENCY_FORMAT.format(avgPrice)}</td>
                                                <td className="px-6 py-4 text-right group cursor-help relative">
                                                    <span className="border-b border-dashed border-gray-300">
                                                        {CURRENCY_FORMAT.format(p.unitCost)}
                                                    </span>
                                                    {/* Tooltip */}
                                                    <div className="absolute z-10 bottom-full right-1/2 translate-x-1/2 mb-2 w-48 bg-gray-900 text-white p-3 rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all text-[10px] leading-relaxed">
                                                        <div className="flex justify-between"><span>Materials:</span> <span>{CURRENCY_FORMAT.format(breakdown.mat || 0)}</span></div>
                                                        <div className="flex justify-between"><span>Labor:</span> <span>{CURRENCY_FORMAT.format(breakdown.labor || 0)}</span></div>
                                                        <div className="flex justify-between"><span>Pack:</span> <span>{CURRENCY_FORMAT.format(breakdown.pack || 0)}</span></div>
                                                        <div className="flex justify-between"><span>Inbound:</span> <span>{CURRENCY_FORMAT.format(breakdown.inbound || 0)}</span></div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <div className="flex flex-col">
                                                        <span>{CURRENCY_FORMAT.format((p.fees + p.adSpend) / (p.units || 1))}</span>
                                                        <span className="text-[10px] text-gray-400">Ads: {CURRENCY_FORMAT.format(p.adSpend / (p.units || 1))}</span>
                                                    </div>
                                                </td>
                                                <td className={cn("px-6 py-4 text-right font-black", unitProfit >= 0 ? "text-green-600" : "text-red-500")}>
                                                    {CURRENCY_FORMAT.format(unitProfit)}
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <span className={cn("px-2 py-1 rounded-md text-[10px] font-bold", p.roi > 0.3 ? "bg-green-100 text-green-700" : p.roi > 0 ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700")}>
                                                        {PERCENT_FORMAT.format(p.roi)}
                                                    </span>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            ) : (
                // EMPTY STATE
                !loading && (
                    <div className="text-center py-20 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
                        <Filter className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                        <p className="text-gray-500 font-medium mb-1">No Data for this Period</p>
                        <p className="text-xs text-gray-400">Upload a report or select a different date range.</p>
                    </div>
                )
            )}
        </div>
    );
}
