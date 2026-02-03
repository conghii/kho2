
import InventoryGrid from "../components/Inventory/InventoryGrid";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useStore } from "../lib/store";
import AddMaterialModal from "../components/Inventory/AddMaterialModal";

export default function Inventory() {
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const { addInventoryItem } = useStore();

    const handleAdd = (newItem) => {
        addInventoryItem(newItem);
        // Toast notification could go here
    };

    return (
        <div className="space-y-6 h-full flex flex-col">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Kho Nguyên Liệu</h1>
                    <p className="text-gray-500">Quản lý tồn kho vật tư sản xuất (MRP)</p>
                </div>

                {/* Prominent Add Button */}
                <button
                    onClick={() => setIsAddModalOpen(true)}
                    className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-200 font-bold transition-all hover:scale-105 active:scale-95"
                >
                    <Plus className="w-5 h-5" /> Thêm Nguyên Liệu
                </button>
            </div>

            {/* Content Area - Now using the Advanced grid */}
            <div className="flex-1 min-h-[600px]">
                <InventoryGrid />
            </div>

            {/* Modals */}
            {isAddModalOpen && (
                <AddMaterialModal
                    onClose={() => setIsAddModalOpen(false)}
                    onAdd={handleAdd}
                />
            )}
        </div>
    );
}
