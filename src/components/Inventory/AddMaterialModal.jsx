import { useState, useRef } from "react";
import { X, Package, Hash, Layers, Archive, Ruler, DollarSign, AlertCircle, Truck, Upload, Loader2, ExternalLink } from "lucide-react";
import { uploadImage } from "../../services/api";
import { getDriveDirectLink } from "../../lib/utils";

export default function AddMaterialModal({ onClose, onAdd }) {
    const [formData, setFormData] = useState({
        id: "MAT_" + Math.random().toString(36).substr(2, 6).toUpperCase(),
        name: "",
        type: "common",
        stock: 0,
        unit: "cái",
        supplier: "",
        minStock: 100,
        cost: 0,
        imageUrl: "",
        designLink: "",
        binLocation: ""
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef(null);

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        let targetFolderId = "1YYBrNWWO8i2nE7P_2Zitbfnznn1jxj-z"; // Default: Nguyên liệu chung
        const nameLower = formData.name.toLowerCase();
        if (nameLower.includes("tem dán lọ")) {
            targetFolderId = "1LzTZyOVqCFoUO4dkbgQVWZd6DmsUw3D0";
        } else if (nameLower.includes("tem dán nắp")) {
            targetFolderId = "14KPDD6XlmJtdUANXdc76Wfv4Uv8fj8in";
        }

        setIsUploading(true);
        try {
            const result = await uploadImage(file, targetFolderId);
            if (result.status === "success") {
                setFormData(prev => ({ ...prev, imageUrl: result.url }));
            } else {
                alert("Upload failed: " + result.message);
            }
        } catch (error) {
            console.error(error);
            alert("Upload error");
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            await onAdd(formData);
            onClose();
        } catch (error) {
            console.error("Failed to add material:", error);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
            <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-xl overflow-hidden border border-white/20 animate-in zoom-in-95 duration-300">
                {/* Header */}
                <div className="p-8 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-lg shadow-blue-200">
                            <Package className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="font-black text-2xl text-gray-900 uppercase tracking-tight leading-none">Vật Tư Mới</h2>
                            <p className="text-gray-400 text-xs font-bold uppercase tracking-widest mt-1.5">Khai báo nguyên liệu đầu vào</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2.5 hover:bg-white rounded-2xl transition-all border border-transparent hover:border-gray-200 text-gray-400">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-8 space-y-6 max-h-[70vh] overflow-y-auto scrollbar-thin">
                    {/* Basic Info */}
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1 flex items-center gap-2">
                                <Package className="w-3 h-3 text-blue-500" /> Tên Nguyên Liệu
                            </label>
                            <input
                                required
                                type="text"
                                className="w-full px-5 py-3.5 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-800 transition-all placeholder:text-gray-300"
                                placeholder="Ví dụ: Hộp Carton 250ml Premium..."
                                value={formData.name}
                                onChange={e => setFormData({ ...formData, name: e.target.value })}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1 flex items-center gap-2">
                                    <Hash className="w-3 h-3 text-blue-500" /> Mã SKU
                                </label>
                                <input
                                    required
                                    type="text"
                                    className="w-full px-5 py-3.5 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-mono font-bold text-blue-600 transition-all"
                                    value={formData.id}
                                    onChange={e => setFormData({ ...formData, id: e.target.value })}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1 flex items-center gap-2">
                                    <Layers className="w-3 h-3 text-blue-500" /> Phân Loại
                                </label>
                                <select
                                    className="w-full px-5 py-3.5 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-700 appearance-none transition-all cursor-pointer"
                                    value={formData.type}
                                    onChange={e => setFormData({ ...formData, type: e.target.value })}
                                >
                                    <option value="common">Dùng Chung (Common)</option>
                                    <option value="specific">Theo Biến Thể (Specific)</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Inventory & Pricing */}
                    <div className="grid grid-cols-2 gap-6 bg-blue-50/30 p-6 rounded-[24px] border border-blue-50">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-blue-500 tracking-widest pl-1 flex items-center gap-2">
                                <Archive className="w-3 h-3" /> Tồn Đầu Kỳ
                            </label>
                            <div className="relative">
                                <input
                                    type="number"
                                    className="w-full px-5 py-3.5 bg-white border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-black text-gray-900 shadow-sm"
                                    value={formData.stock}
                                    onChange={e => setFormData({ ...formData, stock: Number(e.target.value) })}
                                />
                                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black uppercase text-gray-400 bg-gray-50 px-2 py-1 rounded-lg">Qty</span>
                            </div>
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-blue-500 tracking-widest pl-1 flex items-center gap-2">
                                <Ruler className="w-3 h-3" /> Đơn Vị Tính
                            </label>
                            <input
                                type="text"
                                className="w-full px-5 py-3.5 bg-white border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-700 shadow-sm"
                                placeholder="cái, bộ, kg..."
                                value={formData.unit}
                                onChange={e => setFormData({ ...formData, unit: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-blue-500 tracking-widest pl-1 flex items-center gap-2">
                                <DollarSign className="w-3 h-3" /> Giá Vốn (VND)
                            </label>
                            <input
                                type="number"
                                className="w-full px-5 py-3.5 bg-white border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-black text-indigo-600 shadow-sm"
                                value={formData.cost}
                                onChange={e => setFormData({ ...formData, cost: Number(e.target.value) })}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-rose-500 tracking-widest pl-1 flex items-center gap-2">
                                <AlertCircle className="w-3 h-3" /> Tồn Tối Thiểu
                            </label>
                            <input
                                type="number"
                                className="w-full px-5 py-3.5 bg-white border-none rounded-2xl focus:ring-2 focus:ring-rose-500 font-black text-rose-600 shadow-sm"
                                value={formData.minStock}
                                onChange={e => setFormData({ ...formData, minStock: Number(e.target.value) })}
                            />
                        </div>
                    </div>

                    {/* Logistics */}
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1 flex items-center gap-2">
                                    <Truck className="w-3 h-3 text-blue-500" /> Nhà Cung Cấp
                                </label>
                                <input
                                    type="text"
                                    className="w-full px-5 py-3.5 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-700 transition-all placeholder:font-normal placeholder:text-gray-300"
                                    placeholder="Tên NCC..."
                                    value={formData.supplier}
                                    onChange={e => setFormData({ ...formData, supplier: e.target.value })}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1 flex items-center gap-2">
                                    <Archive className="w-3 h-3 text-blue-500" /> Vị Trí Kho
                                </label>
                                <input
                                    type="text"
                                    className="w-full px-5 py-3.5 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-700 transition-all placeholder:font-normal placeholder:text-gray-300"
                                    placeholder="Ví dụ: Kệ A1-02..."
                                    value={formData.binLocation}
                                    onChange={e => setFormData({ ...formData, binLocation: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1 flex items-center gap-2">
                                Ảnh Minh Họa (URL)
                            </label>
                            <div className="flex gap-2">
                                <div className="relative flex-1">
                                    <input
                                        type="text"
                                        className="w-full px-5 py-3.5 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-500 transition-all pr-12"
                                        placeholder="Link ảnh từ Drive..."
                                        value={formData.imageUrl}
                                        onChange={e => setFormData({ ...formData, imageUrl: e.target.value })}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 hover:bg-gray-200 rounded-xl text-gray-500 transition-colors"
                                        title="Tải ảnh từ máy tính"
                                    >
                                        {isUploading ? <Loader2 className="w-5 h-5 animate-spin text-blue-600" /> : <Upload className="w-5 h-5" />}
                                    </button>
                                    <input
                                        type="file"
                                        ref={fileInputRef}
                                        className="hidden"
                                        accept="image/*"
                                        onChange={handleFileUpload}
                                    />
                                </div>
                                {formData.imageUrl && (
                                    <div className="w-14 h-14 rounded-2xl border border-gray-100 overflow-hidden shrink-0 shadow-sm">
                                        <img src={getDriveDirectLink(formData.imageUrl)} className="w-full h-full object-cover" />
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest pl-1 flex items-center gap-2">
                                <ExternalLink className="w-3 h-3 text-blue-500" /> Link Thiết Kế (Drive/Dropbox/Canva)
                            </label>
                            <input
                                type="text"
                                className="w-full px-5 py-3.5 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 text-sm font-medium text-blue-600 transition-all placeholder:font-normal placeholder:text-gray-300"
                                placeholder="Dán link thiết kế tại đây..."
                                value={formData.designLink}
                                onChange={e => setFormData({ ...formData, designLink: e.target.value })}
                            />
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="pt-8 flex gap-4">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 py-4 bg-gray-100 text-gray-500 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-gray-200 transition-all active:scale-95"
                        >
                            Hủy Bỏ
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="flex-[2] py-4 bg-blue-600 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-blue-700 shadow-2xl shadow-blue-200 transition-all active:scale-95 disabled:opacity-50"
                        >
                            {isSubmitting ? 'Đang Xử Lý...' : 'Khai Báo Vật Tư'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

