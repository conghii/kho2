
import { useState, useMemo, useRef } from 'react';
import { useStore } from '../../lib/store';
import { Plus, Printer, Calendar, Users, ClipboardCheck, AlertTriangle, CheckCircle, Clock } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useReactToPrint } from 'react-to-print';

// --- JOB SHEET PRINT TEMPLATE ---
const JobSheetTemplate = ({ plan, product, materials }) => {
    if (!plan || !product) return null;

    return (
        <div className="p-8 font-sans max-w-[800px] mx-auto text-black print:block hidden" id="job-sheet-print">
            {/* Header */}
            <div className="border-b-2 border-black pb-4 mb-6 flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold uppercase tracking-wider">Phiếu Giao Việc</h1>
                    <p className="text-sm mt-1">Sản Xuất & Đóng Gói</p>
                </div>
                <div className="text-right">
                    <h2 className="text-xl font-bold font-mono">{plan.id}</h2>
                    <p className="text-sm italic">Ngày: {new Date().toLocaleDateString('vi-VN')}</p>
                </div>
            </div>

            {/* Task Info */}
            <div className="mb-8 p-4 border border-black rounded-lg bg-gray-50 print:bg-transparent">
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <p className="text-xs font-bold uppercase text-gray-500">Sản Phẩm</p>
                        <p className="text-xl font-bold">{product.name}</p>
                        <p className="font-mono text-sm">{product.sku}</p>
                    </div>
                    <div className="text-right">
                        <p className="text-xs font-bold uppercase text-gray-500">Số Lượng Yêu Cầu</p>
                        <p className="text-3xl font-bold">{plan.targetQty} <span className="text-sm font-normal">đơn vị</span></p>
                    </div>
                </div>
                <div className="mt-4 pt-4 border-t border-gray-300 flex justify-between">
                    <div>
                        <p className="text-xs font-bold uppercase text-gray-500">Phụ trách</p>
                        <p className="font-bold">{plan.worker || 'Team A'}</p>
                    </div>
                    <div>
                        <p className="text-xs font-bold uppercase text-gray-500">Hạn chót</p>
                        <p className="font-bold">{new Date(plan.deadline).toLocaleDateString('vi-VN')}</p>
                    </div>
                </div>
            </div>

            {/* BOM / Picking List */}
            <div className="mb-8">
                <h3 className="font-bold uppercase border-b border-black mb-3 pb-1 flex items-center gap-2">
                    <ClipboardCheck className="w-5 h-5" /> Danh Sách Cần Lấy (Picking List)
                </h3>
                <table className="w-full text-sm border-collapse border border-gray-300">
                    <thead>
                        <tr className="bg-gray-100 print:bg-gray-100">
                            <th className="border border-gray-300 p-2 text-left w-12 text-center">Check</th>
                            <th className="border border-gray-300 p-2 text-left">Tên Vật Tư (Material)</th>
                            <th className="border border-gray-300 p-2 text-left w-32">Mã SKU</th>
                            <th className="border border-gray-300 p-2 text-right w-24">Số Lượng</th>
                        </tr>
                    </thead>
                    <tbody>
                        {materials.map((m, idx) => (
                            <tr key={idx}>
                                <td className="border border-gray-300 p-2 text-center">
                                    <div className="w-4 h-4 border border-black inline-block"></div>
                                </td>
                                <td className="border border-gray-300 p-2 font-bold">{m.name}</td>
                                <td className="border border-gray-300 p-2 font-mono text-xs">{m.id}</td>
                                <td className="border border-gray-300 p-2 text-right font-bold">{Math.ceil(m.requiredQty).toLocaleString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Hand-writing Report Section */}
            <div className="mb-6">
                <h3 className="font-bold uppercase border-b border-black mb-4 pb-1">Báo Cáo Kết Quả (Điền tay cuối ca)</h3>

                <div className="grid grid-cols-2 gap-8">
                    <div className="border border-black p-4 h-32 relative">
                        <span className="absolute top-2 left-2 text-xs font-bold uppercase">Số Lượng Đạt (Good)</span>
                        <div className="absolute bottom-2 right-2 text-gray-400 italic">... cái</div>
                    </div>
                    <div className="border border-black p-4 h-32 relative">
                        <span className="absolute top-2 left-2 text-xs font-bold uppercase">Số Lượng Hỏng (QC)</span>
                        <div className="absolute bottom-2 right-2 text-gray-400 italic">... cái</div>
                    </div>
                </div>
                <div className="mt-4 border border-black p-4 h-32 relative">
                    <span className="absolute top-2 left-2 text-xs font-bold uppercase">Ghi chú sự cố / Lý do hỏng</span>
                </div>
            </div>

            {/* Footer Signature */}
            <div className="flex justify-between mt-12 text-center">
                <div className="w-40">
                    <p className="font-bold text-xs uppercase mb-12">Người Giao Việc</p>
                    <p className="border-t border-black pt-1">Quản Lý Trưởng</p>
                </div>
                <div className="w-40">
                    <p className="font-bold text-xs uppercase mb-12">Người Nhận Việc</p>
                    <p className="border-t border-black pt-1">{plan.worker}</p>
                </div>
            </div>
        </div>
    );
};

// --- MAIN COMPONENT ---
export default function ProductionPlanning() {
    const { productionPlans, products, inventory, createPlan } = useStore();
    const [isCreating, setIsCreating] = useState(false);

    // Create Form State
    const [selectedSku, setSelectedSku] = useState("");
    const [targetQty, setTargetQty] = useState(100);
    const [deadline, setDeadline] = useState(new Date().toISOString().slice(0, 10));
    const [worker, setWorker] = useState("Team A");

    // Printing
    const componentRef = useRef();
    const [printPlan, setPrintPlan] = useState(null); // The plan currently being printed

    /* 
    // TEMPORARY DISABLED: Debugging React 19 compatibility
    const handlePrint = useReactToPrint({
        content: () => componentRef.current,
        documentTitle: `JobSheet-${printPlan?.id}`,
        onAfterPrint: () => setPrintPlan(null) // Reset
    });
    */

    const triggerPrint = (plan) => {
        setPrintPlan(plan);
        // setTimeout(() => handlePrint(), 100);
        console.log("Print triggered for", plan.id);
    };

    // Calculate Max Build for Selected Product (Form)
    const maxBuildable = useMemo(() => {
        const prod = products.find(p => p.sku === selectedSku);
        if (!prod) return 0;
        let max = 999999;
        prod.recipe.forEach(r => {
            const mat = inventory.find(i => i.id === r.materialId);
            if (mat) {
                const can = Math.floor(mat.stock / r.quantity);
                if (can < max) max = can;
            } else {
                max = 0;
            }
        });
        return max;
    }, [selectedSku, products, inventory]);

    const handleCreate = () => {
        if (!selectedSku || targetQty <= 0) return;

        const newPlan = {
            id: `WO-${new Date().getFullYear().toString().slice(-2)}${(new Date().getMonth() + 1).toString().padStart(2, '0')}${new Date().getDate().toString().padStart(2, '0')}-${Math.floor(Math.random() * 100)}`,
            sku: selectedSku,
            targetQty: Number(targetQty),
            producedQty: 0,
            status: 'PLANNED',
            createdDate: new Date().toISOString(),
            deadline: deadline,
            worker: worker
        };
        createPlan(newPlan);
        setIsCreating(false);
        // Reset form
        setSelectedSku("");
        setTargetQty(100);
    };

    // Derived Data for Print Template
    const printProduct = products.find(p => p.sku === printPlan?.sku);
    const printMaterials = printProduct ? printProduct.recipe.map(r => {
        const mat = inventory.find(i => i.id === r.materialId);
        return {
            id: r.materialId,
            name: mat?.name || r.materialId,
            requiredQty: r.quantity * printPlan.targetQty
        };
    }) : [];

    return (
        <div className="space-y-6 h-full flex flex-col">

            {/* Header / Actions */}
            <div className="flex justify-between items-center bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                <div>
                    <h2 className="text-lg font-bold text-gray-900">Kế Hoạch Sản Xuất (Production Planning)</h2>
                    <p className="text-sm text-gray-500">Quản lý lệnh sản xuất và phiếu giao việc</p>
                </div>
                <button
                    onClick={() => setIsCreating(true)}
                    className="flex items-center gap-2 bg-black text-white px-4 py-2 rounded-lg font-bold hover:bg-gray-800 transition-colors"
                >
                    <Plus className="w-4 h-4" /> Tạo Lệnh SX Mới
                </button>
            </div>

            {/* List */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 flex-1 overflow-hidden flex flex-col">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-gray-500 font-bold text-xs uppercase">
                            <tr>
                                <th className="p-4">Mã Lệnh (WO)</th>
                                <th className="p-4">Sản Phẩm</th>
                                <th className="p-4 text-center">Tiến Độ</th>
                                <th className="p-4 text-center">Trạng Thái</th>
                                <th className="p-4 text-right">Mục Tiêu</th>
                                <th className="p-4 text-right">Đã Làm</th>
                                <th className="p-4 text-right text-orange-600">Còn Lại (WIP)</th>
                                <th className="p-4 text-right">Thao Tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {productionPlans.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="p-8 text-center text-gray-400">Chưa có kế hoạch sản xuất nào.</td>
                                </tr>
                            ) : (
                                productionPlans.map(plan => {
                                    const prod = products.find(p => p.sku === plan.sku);
                                    const percent = Math.min(100, Math.round((plan.producedQty / plan.targetQty) * 100));
                                    const remaining = Math.max(0, plan.targetQty - plan.producedQty);

                                    return (
                                        <tr key={plan.id} className="hover:bg-gray-50/50 transition-colors">
                                            <td className="p-4 font-mono font-bold text-blue-600">{plan.id}</td>
                                            <td className="p-4">
                                                <div className="flex items-center gap-3">
                                                    {prod?.imageUrl && <img src={prod.imageUrl} className="w-8 h-8 rounded object-cover border border-gray-100" />}
                                                    <div>
                                                        <p className="font-bold text-gray-900">{prod?.name || plan.sku}</p>
                                                        <p className="text-xs text-gray-400">{new Date(plan.deadline).toLocaleDateString('vi-VN')}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="p-4 align-middle">
                                                <div className="w-24 mx-auto bg-gray-100 rounded-full h-2 overflow-hidden">
                                                    <div className="bg-blue-500 h-full rounded-full" style={{ width: `${percent}%` }}></div>
                                                </div>
                                                <p className="text-[10px] text-center text-gray-400 mt-1">{percent}%</p>
                                            </td>
                                            <td className="p-4 text-center">
                                                <span className={cn(
                                                    "px-2 py-1 rounded text-[10px] font-bold uppercase",
                                                    plan.status === 'COMPLETED' ? "bg-green-100 text-green-700" :
                                                        plan.status === 'IN_PROGRESS' ? "bg-blue-100 text-blue-700" :
                                                            "bg-gray-100 text-gray-600"
                                                )}>
                                                    {plan.status === 'COMPLETED' ? 'Hoàn Thành' :
                                                        plan.status === 'IN_PROGRESS' ? 'Đang Chạy' : 'Kế Hoạch'}
                                                </span>
                                            </td>
                                            <td className="p-4 text-right font-bold text-gray-700">{plan.targetQty}</td>
                                            <td className="p-4 text-right font-bold text-green-600">{plan.producedQty}</td>
                                            <td className="p-4 text-right font-bold text-orange-600 bg-orange-50/10">
                                                {remaining > 0 ? remaining : '-'}
                                            </td>
                                            <td className="p-4 text-right">
                                                <button
                                                    onClick={() => triggerPrint(plan)}
                                                    className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                                    title="In Phiếu Giao Việc"
                                                >
                                                    <Printer className="w-4 h-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* CREATE MODAL */}
            {isCreating && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
                        <div className="flex justify-between items-center border-b border-gray-100 pb-2">
                            <h3 className="font-bold text-lg">Tạo Lệnh Sản Xuất Mới</h3>
                            <button onClick={() => setIsCreating(false)} className="text-gray-400 hover:text-gray-900">✕</button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Sản Phẩm</label>
                                <select
                                    className="w-full border border-gray-200 rounded-lg p-2.5 bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={selectedSku}
                                    onChange={e => setSelectedSku(e.target.value)}
                                >
                                    <option value="">-- Chọn Sản Phẩm --</option>
                                    {products.map(p => <option key={p.sku} value={p.sku}>{p.name}</option>)}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1">Số Lượng</label>
                                    <input
                                        type="number"
                                        className="w-full border border-gray-200 rounded-lg p-2 font-bold"
                                        value={targetQty}
                                        onChange={e => setTargetQty(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-400 mb-1 uppercase">Max Build</label>
                                    <div className="bg-gray-100 p-2 rounded-lg text-sm font-mono text-gray-600 text-center">
                                        {selectedSku ? maxBuildable : '-'}
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1">Ngày Hạn</label>
                                    <input
                                        type="date"
                                        className="w-full border border-gray-200 rounded-lg p-2"
                                        value={deadline}
                                        onChange={e => setDeadline(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1">Phụ Trách</label>
                                    <input
                                        type="text"
                                        className="w-full border border-gray-200 rounded-lg p-2"
                                        value={worker}
                                        onChange={e => setWorker(e.target.value)}
                                    />
                                </div>
                            </div>

                            {Number(targetQty) > maxBuildable && (
                                <div className="p-3 bg-red-50 text-red-600 rounded-lg text-sm flex items-center gap-2">
                                    <AlertTriangle className="w-4 h-4" />
                                    <span>Cảnh báo: Không đủ nguyên liệu!</span>
                                </div>
                            )}
                        </div>

                        <div className="pt-4 border-t border-gray-100 flex gap-3">
                            <button onClick={() => setIsCreating(false)} className="flex-1 py-2 text-gray-600 bg-gray-100 rounded-lg font-bold hover:bg-gray-200">Hủy</button>
                            <button
                                onClick={handleCreate}
                                className="flex-1 py-2 text-white bg-black rounded-lg font-bold hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
                                disabled={!selectedSku || Number(targetQty) <= 0}
                            >
                                Tạo Lệnh
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Hidden Print Container */}
            <div style={{ display: 'none' }}>
                <div ref={componentRef}>
                    <JobSheetTemplate plan={printPlan} product={printProduct} materials={printMaterials} />
                </div>
            </div>
        </div>
    );
}
