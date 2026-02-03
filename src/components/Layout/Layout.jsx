import { Sidebar } from "./Sidebar";
import { Menu } from "lucide-react";
import { useState } from "react";
import { NavLink } from "react-router-dom"; // Use NavLink/Link for mobile menu too logic similar to Sidebar

export function Layout({ children }) {
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    return (
        <div className="min-h-screen bg-gray-50 flex">
            <Sidebar />

            {/* Mobile Header */}
            <div className="md:hidden fixed top-0 w-full bg-white border-b border-gray-200 z-20 p-4 flex items-center justify-between">
                <span className="font-bold text-lg">PositiveWMS</span>
                <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="p-2 bg-gray-100 rounded">
                    <Menu className="w-6 h-6" />
                </button>
            </div>

            <main className="flex-1 md:ml-64 p-4 md:p-8 mt-16 md:mt-0 transition-all">
                {children}
            </main>

            {/* Basic Mobile Menu Overlay (Simplified for MVP) */}
            {isMobileMenuOpen && (
                <div className="fixed inset-0 bg-black/50 z-30 md:hidden" onClick={() => setIsMobileMenuOpen(false)}>
                    <div className="bg-white w-64 h-full p-4" onClick={(e) => e.stopPropagation()}>
                        <h2 className="font-bold text-xl mb-6">Menu</h2>
                        {/* Could reuse Sidebar links here */}
                        <p className="text-sm text-gray-500">Please use Desktop for full menu or implement mobile list.</p>
                    </div>
                </div>
            )}
        </div>
    );
}
