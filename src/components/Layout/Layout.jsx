import { Sidebar } from "./Sidebar";
import { Menu, X } from "lucide-react";
import { useState } from "react";

export function Layout({ children }) {
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    return (
        <div className="h-screen bg-gray-50 flex overflow-hidden">
            {/* Sidebar (Desktop & Mobile) */}
            <Sidebar isOpen={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />

            {/* Mobile Header */}
            <div className="md:hidden fixed top-0 w-full bg-white border-b border-gray-200 z-20 p-4 flex items-center justify-between shadow-sm h-16">
                <span className="font-bold text-lg text-gray-900">PositiveWMS</span>
                <button
                    onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                    className="p-2 bg-gray-100 rounded-lg hover:bg-gray-200 text-gray-700"
                >
                    {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </button>
            </div>

            {/* Main Content */}
            <main className="flex-1 p-3 md:p-4 mt-16 md:mt-0 transition-all overflow-y-auto w-full">
                {children}
            </main>

            {/* Mobile Overlay */}
            {isMobileMenuOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-30 md:hidden backdrop-blur-sm"
                    onClick={() => setIsMobileMenuOpen(false)}
                />
            )}
        </div>
    );
}
