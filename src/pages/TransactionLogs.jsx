import HistoryTab from "../components/ImportExport/HistoryTab";

export default function TransactionLogs() {
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Lịch Sử Kho</h1>
                <p className="text-gray-500">Toàn bộ nhật ký nhập, xuất, sản xuất và điều chỉnh.</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200">
                <HistoryTab />
            </div>
        </div>
    );
}
