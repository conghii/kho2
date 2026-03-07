import { useState } from "react";
import { X, PackageCheck } from "lucide-react";

export default function ReceivePOModal({ po, inventory, onConfirm, onClose }) {
    if (!po) return null;

    const [receivedItems, setReceivedItems] = useState(
        po.items.map(i => ({
            materialId: i.materialId,
            orderedQty: i.orderedQty,
            previouslyReceived: i.receivedQty || 0,
            receivingNow: Math.max(0, i.orderedQty - (i.receivedQty || 0)) // default to remaining
        }))
    );

    const [markAsComplete, setMarkAsComplete] = useState(false);

    const handleConfirm = () => {
        // Filter out zero-receives, maybe? 
        // Or just send everything and the store handles adding the positive ones
        onConfirm(po.id, receivedItems.map(i => ({ materialId: i.materialId, receivedQty: i.receivingNow })), markAsComplete);
    };

    const isFullyReceived = receivedItems.every(i => (i.previouslyReceived + i.receivingNow) >= i.orderedQty);

    return (
        <div className="fixed inset-0 z-[60] flex justify-center items-center bg-black/40 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95">

                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between shrink-0 bg-gray-50">
                    <div>
                        <h2 className="text-xl font-bold flex items-center gap-2 text-gray-900">
                            <PackageCheck className="w-5 h-5 text-blue-600" />
                            Nhận Hàng - {po.id}
                        </h2>
                        <p className="text-sm text-gray-500 mt-1">Nhà cung cấp: <span className="font-semibold text-gray-700">{po.supplier || 'Không rõ'}</span></p>
                    </div>
                    <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-900 bg-white rounded-full border hover:bg-gray-100 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Body Table */}
                <div className="flex-1 overflow-auto p-6">
                    <table className="w-full text-left bg-white border border-gray-200 rounded-lg overflow-hidden text-sm">
                        <thead className="bg-gray-100 text-gray-600 border-b">
                            <tr>
                                <th className="px-4 py-3 font-semibold uppercase text-xs">Nguyên liệu</th>
                                <th className="px-4 py-3 font-semibold uppercase text-xs text-center w-24">Đã đặt</th>
                                <th className="px-4 py-3 font-semibold uppercase text-xs text-center w-32">Đã nhận trước</th>
                                <th className="px-4 py-3 font-semibold uppercase text-xs text-center w-36">Nhận lần này</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {receivedItems.map((item, idx) => {
                                const mat = inventory.find(m => m.id === item.materialId);
                                const isItemComplete = (item.previouslyReceived + item.receivingNow) >= item.orderedQty;

                                return (
                                    <tr key={item.materialId} className="hover:bg-blue-50/30 transition-colors">
                                        <td className="px-4 py-3 font-medium text-gray-800">
                                            {mat ? mat.name : item.materialId}
                                        </td>
                                        <td className="px-4 py-3 text-center text-gray-600 font-mono">
                                            {item.orderedQty}
                                        </td>
                                        <td className="px-4 py-3 text-center text-gray-500 font-mono">
                                            {item.previouslyReceived}
                                        </td>
                                        <td className="px-4 py-3 flex justify-center">
                                            <input
                                                type="number"
                                                min="0"
                                                className={`w-28 text-center p-2 border rounded-md font-bold focus:ring-2 outline-none transition-colors ${isItemComplete ? 'bg-green-50 border-green-200 text-green-700 focus:ring-green-500' : 'focus:ring-blue-500 border-gray-300'}`}
                                                value={item.receivingNow}
                                                onChange={(e) => {
                                                    const n = [...receivedItems];
                                                    n[idx].receivingNow = isNaN(Number(e.target.value)) ? 0 : Number(e.target.value);
                                                    setReceivedItems(n);
                                                }}
                                            />
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>

                    {!isFullyReceived && (
                        <div className="mt-4 p-3 bg-amber-50 rounded-lg border border-amber-100 flex items-center gap-3 cursor-pointer hover:bg-amber-100/50 transition-colors"
                            onClick={() => setMarkAsComplete(!markAsComplete)}>
                            <input
                                type="checkbox"
                                className="w-4 h-4 text-orange-600 rounded cursor-pointer"
                                checked={markAsComplete}
                                onChange={(e) => setMarkAsComplete(e.target.checked)}
                            />
                            <div className="text-sm">
                                <span className="font-bold text-amber-900">Ép Hoàn thành PO</span>
                                <p className="text-amber-700/80 text-xs">Đánh dấu PO này là hoàn thành và đóng lại, dù số lượng nhận thực chưa đạt số lượng đã đặt.</p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="p-4 border-t bg-gray-50 flex items-center justify-between shrink-0">
                    <div className="text-xs text-gray-500">
                        * Tồn kho sẽ được cộng thêm ngay sau khi xác nhận.
                    </div>
                    <div className="flex gap-2">
                        <button onClick={onClose} className="px-4 py-2 text-sm font-bold text-gray-600 hover:bg-gray-200 rounded-lg transition-colors">
                            Hủy bỏ
                        </button>
                        <button
                            onClick={handleConfirm}
                            className="px-6 py-2 bg-blue-600 text-white font-bold text-sm rounded-lg hover:bg-blue-700 shadow-md flex items-center gap-2"
                        >
                            <PackageCheck className="w-4 h-4" /> Xác Nhận Nhận Hàng
                        </button>
                    </div>
                </div>

            </div>
        </div>
    );
}
