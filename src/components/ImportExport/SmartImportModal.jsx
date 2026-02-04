import React, { useState, useEffect, useMemo } from 'react';
import { X, Clipboard as ClipboardIcon, Sparkles, AlertCircle, Save, FolderOpen, Import as DownloadIcon, Check } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useStore } from '../../lib/store';

const SYSTEM_FIELDS = [
    { key: 'ignore', label: '-- Bỏ qua cột này --' },
    { key: 'sku', label: 'Mã hàng (SKU)', required: true },
    { key: 'quantity', label: 'Số lượng', required: true },
    { key: 'price', label: 'Đơn giá' },
    { key: 'note', label: 'Ghi chú' },
    { key: 'designLink', label: 'Link thiết kế' },
];

const AUTO_DETECT_MAP = {
    sku: ['sku', 'mã hàng', 'mã sp', 'mã', 'product sku', 'item id'],
    quantity: ['qty', 'số lượng', 'quantity', 'sl', 'count'],
    price: ['cost', 'đơn giá', 'price', 'giá nhập', 'giá'],
    note: ['note', 'ghi chú', 'diễn giải', 'mô tả'],
    designLink: ['link', 'thiết kế', 'design', 'art', 'url'],
};

export default function SmartImportModal({ isOpen, onClose, onImport }) {
    const { inventory } = useStore();
    const [step, setStep] = useState(1); // 1: Paste, 2: Map
    const [rawText, setRawText] = useState("");
    const [dataGrid, setDataGrid] = useState([]);
    const [mapping, setMapping] = useState({}); // { colIndex: systemFieldKey }
    const [templateName, setTemplateName] = useState("");
    const [savedTemplates, setSavedTemplates] = useState({});

    useEffect(() => {
        const stored = localStorage.getItem("PO_IMPORT_TEMPLATES");
        if (stored) setSavedTemplates(JSON.parse(stored));
    }, []);

    const parseData = () => {
        if (!rawText.trim()) return;

        // Parse tabs or semicolons/commas if tabs are missing (basic heuristic)
        const lines = rawText.trim().split(/\r?\n/);
        const grid = lines.map(line => line.split(/\t/)); // Excel/Sheets usually paste as tabs

        setDataGrid(grid);

        // Auto-detect headers from first row
        const headers = grid[0];
        const newMapping = {};

        headers.forEach((header, idx) => {
            const lowerHeader = header.toLowerCase().trim();
            for (const [key, keywords] of Object.entries(AUTO_DETECT_MAP)) {
                if (keywords.some(k => lowerHeader.includes(k))) {
                    newMapping[idx] = key;
                    break;
                }
            }
        });

        setMapping(newMapping);
        setStep(2);
    };

    const handleImport = () => {
        // Find Column Indices
        const skuIdx = Object.keys(mapping).find(idx => mapping[idx] === 'sku');
        const qtyIdx = Object.keys(mapping).find(idx => mapping[idx] === 'quantity');
        const priceIdx = Object.keys(mapping).find(idx => mapping[idx] === 'price');
        const noteIdx = Object.keys(mapping).find(idx => mapping[idx] === 'note');
        const designLinkIdx = Object.keys(mapping).find(idx => mapping[idx] === 'designLink');

        if (skuIdx === undefined || qtyIdx === undefined) {
            alert("Vui lòng gán cột cho 'Mã hàng' và 'Số lượng'.");
            return;
        }

        const importedItems = [];
        const missingSkus = [];

        // Loop rows (skipping header)
        for (let i = 1; i < dataGrid.length; i++) {
            const row = dataGrid[i];
            const rawSku = String(row[skuIdx] || "").trim();
            const qty = parseFloat(String(row[qtyIdx] || "0").replace(/,/g, ''));
            const price = priceIdx !== undefined ? parseFloat(String(row[priceIdx] || "0").replace(/[^0-9.]/g, '')) : 0;
            const note = noteIdx !== undefined ? row[noteIdx] : "";
            const designLink = designLinkIdx !== undefined ? row[designLinkIdx] : "";

            if (!rawSku) continue;

            const material = inventory.find(m => m.id === rawSku || m.name === rawSku);

            if (!material) {
                missingSkus.push(rawSku);
            }

            importedItems.push({
                materialId: material ? material.id : rawSku, // Fallback to raw SKU if not found
                materialName: material ? material.name : "???",
                orderedQty: isNaN(qty) ? 0 : qty,
                receivedQty: 0,
                price: isNaN(price) ? (material?.cost || 0) : price,
                note: note || "",
                designLink: designLink || (material?.designLink || ""),
                id: Date.now() + Math.random()
            });
        }

        if (missingSkus.length > 0 && missingSkus.length < importedItems.length) {
            if (!confirm(`Phát hiện ${missingSkus.length} SKU không khớp trong hệ thống. Vẫn tiếp tục?`)) return;
        } else if (missingSkus.length === importedItems.length && importedItems.length > 0) {
            alert("Không tìm thấy SKU nào khớp trong hệ thống. Vui lòng kiểm tra lại cột đã gán.");
            return;
        }

        onImport(importedItems);
        onClose();
    };

    const saveTemplate = () => {
        if (!templateName) return;
        const updated = { ...savedTemplates, [templateName]: mapping };
        setSavedTemplates(updated);
        localStorage.setItem("PO_IMPORT_TEMPLATES", JSON.stringify(updated));
        setTemplateName("");
        alert("Đã lưu template!");
    };

    const loadTemplate = (name) => {
        if (savedTemplates[name]) {
            setMapping(savedTemplates[name]);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl flex flex-col h-[85vh] overflow-hidden border border-gray-200">
                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between shrink-0 bg-white">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center shadow-sm border border-blue-100">
                            <Sparkles className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-gray-900">Smart PO Import</h2>
                            <p className="text-xs text-gray-500">Dán dữ liệu từ Excel/Google Sheets để nhập hàng nhanh</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-all">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                <div className="flex-1 overflow-hidden flex flex-col">
                    {step === 1 ? (
                        /* STEP 1: PASTE */
                        <div className="p-6 flex-1 flex flex-col space-y-4">
                            <div className="flex-1 border-2 border-dashed border-gray-200 rounded-2xl bg-gray-50/50 p-4 focus-within:border-blue-400 transition-all">
                                <textarea
                                    className="w-full h-full bg-transparent resize-none focus:ring-0 border-none text-sm font-mono placeholder:text-gray-300"
                                    placeholder="Dán dữ liệu tại đây (bao gồm cả dòng tiêu đề)..."
                                    value={rawText}
                                    onChange={e => setRawText(e.target.value)}
                                ></textarea>
                            </div>
                            <div className="flex justify-between items-center">
                                <div className="text-[10px] text-gray-400 uppercase font-bold flex items-center gap-2">
                                    <ClipboardIcon className="w-3 h-3" /> Tip: Dán từ Excel sẽ giữ nguyên cấu trúc cột
                                </div>
                                <button
                                    onClick={parseData}
                                    disabled={!rawText.trim()}
                                    className="px-8 py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-200 disabled:opacity-50 transition-all flex items-center gap-2"
                                >
                                    Phân Tích Dữ Liệu <Sparkles className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    ) : (
                        /* STEP 2: MAPPING */
                        <div className="flex-1 flex flex-col overflow-hidden">
                            {/* Toolbar */}
                            <div className="px-6 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between gap-4 shrink-0">
                                <div className="flex items-center gap-3">
                                    <div className="flex items-center gap-2">
                                        <FolderOpen className="w-4 h-4 text-gray-400" />
                                        <select
                                            onChange={(e) => loadTemplate(e.target.value)}
                                            className="text-xs border-gray-200 rounded-lg bg-white focus:ring-blue-500 py-1"
                                            defaultValue=""
                                        >
                                            <option value="">-- Load Template --</option>
                                            {Object.keys(savedTemplates).map(name => (
                                                <option key={name} value={name}>{name}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="h-4 w-px bg-gray-300 mx-1"></div>
                                    <div className="flex items-center gap-2">
                                        <input
                                            className="text-xs border-gray-200 rounded-lg bg-white py-1 focus:ring-blue-500"
                                            placeholder="Tên template mới..."
                                            value={templateName}
                                            onChange={e => setTemplateName(e.target.value)}
                                        />
                                        <button
                                            onClick={saveTemplate}
                                            disabled={!templateName}
                                            className="text-[10px] font-bold text-blue-600 hover:underline disabled:opacity-30"
                                        >
                                            Lưu Map
                                        </button>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setStep(1)}
                                    className="text-xs font-bold text-gray-500 hover:text-gray-900"
                                >
                                    ← Quay lại Paste
                                </button>
                            </div>

                            {/* Grid View */}
                            <div className="flex-1 overflow-auto p-4 bg-gray-100">
                                <div className="inline-block min-w-full align-middle">
                                    <div className="overflow-hidden border border-gray-200 rounded-xl bg-white shadow-sm">
                                        <table className="min-w-full divide-y divide-gray-200 table-fixed">
                                            <thead className="bg-gray-50 sticky top-0 z-10">
                                                <tr>
                                                    {dataGrid[0].map((_, idx) => (
                                                        <th key={idx} className="px-3 py-3 border-r border-gray-200 min-w-[150px]">
                                                            <select
                                                                value={mapping[idx] || 'ignore'}
                                                                onChange={(e) => setMapping({ ...mapping, [idx]: e.target.value })}
                                                                className={cn(
                                                                    "w-full text-[10px] font-black uppercase rounded-lg border focus:ring-2 focus:ring-blue-500 py-1.5 transition-all outline-none",
                                                                    mapping[idx] && mapping[idx] !== 'ignore'
                                                                        ? "bg-blue-600 text-white border-blue-600 shadow-md"
                                                                        : "bg-white text-gray-500 border-gray-200"
                                                                )}
                                                            >
                                                                {SYSTEM_FIELDS.map(f => (
                                                                    <option key={f.key} value={f.key}>{f.label}</option>
                                                                ))}
                                                            </select>
                                                        </th>
                                                    ))}
                                                </tr>
                                                <tr className="bg-white">
                                                    {dataGrid[0].map((header, idx) => (
                                                        <th key={idx} className="px-3 py-2 text-[10px] font-bold text-gray-400 bg-gray-50/30 border-r border-gray-100 truncate uppercase tracking-wider">
                                                            {header || `Col ${idx + 1}`}
                                                        </th>
                                                    ))}
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                                {dataGrid.slice(1, 10).map((row, rowIdx) => (
                                                    <tr key={rowIdx} className="hover:bg-gray-50 transition-colors">
                                                        {row.map((cell, cellIdx) => (
                                                            <td key={cellIdx} className={cn(
                                                                "px-3 py-2 text-xs text-gray-600 border-r border-gray-50 truncate max-w-[200px]",
                                                                mapping[cellIdx] && mapping[cellIdx] !== 'ignore' ? "bg-blue-50/30 font-medium" : ""
                                                            )}>
                                                                {cell}
                                                            </td>
                                                        ))}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                    <p className="mt-3 text-[10px] text-gray-400 flex items-center gap-1 italic">
                                        <AlertCircle className="w-3 h-3" /> Hiển thị tối đa 10 dòng xem trước. Tất cả dòng sẽ được xử lý khi Import.
                                    </p>
                                </div>
                            </div>

                            {/* Action Footer */}
                            <div className="p-6 border-t border-gray-100 bg-white flex justify-end shrink-0">
                                <button
                                    onClick={handleImport}
                                    className="px-10 py-3 bg-gray-900 text-white font-bold rounded-xl hover:bg-black shadow-xl shadow-gray-200 transition-all flex items-center gap-2"
                                >
                                    Xác Nhận & Import ({dataGrid.length - 1} dòng) <DownloadIcon className="w-5 h-5" />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

