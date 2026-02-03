import { useState } from "react";
import { useStore } from "../../lib/store";
import PurchaseOrderList from "./PurchaseOrderList";
import PurchaseOrderForm from "./PurchaseOrderForm";

export default function ImportTab() {
    const { createPO, updatePO, updatePOStatus } = useStore();

    // View State: 'LIST' | 'FORM'
    const [view, setView] = useState("LIST");
    const [selectedPO, setSelectedPO] = useState(null);

    const handleNewPO = () => {
        setSelectedPO(null); // Create new
        setView("FORM");
    };

    const handleSelectPO = (po) => {
        setSelectedPO(po);
        setView("FORM");
    };

    const handleSavePO = (poData) => {
        if (selectedPO) {
            // Update existing
            // Special check for Status Change to COMPLETED to trigger stock logic
            if (poData.status !== selectedPO.status && poData.status === 'COMPLETED') {
                updatePOStatus(poData.id, 'COMPLETED', {
                    date: new Date().toISOString(),
                    items: poData.items // Pass the received items with receivedQty
                });
            } else {
                updatePO(poData.id, poData);
            }
        } else {
            // Create new
            createPO(poData);
        }
        setView("LIST");
    };

    return (
        <div className="relative min-h-[600px] h-full">
            {/* Always show list in background */}
            <PurchaseOrderList
                onNewPO={handleNewPO}
                onSelectPO={handleSelectPO}
            />

            {/* Show Drawer if View needs Form */}
            {view === 'FORM' && (
                <PurchaseOrderForm
                    po={selectedPO}
                    onBack={() => setView("LIST")}
                    onSave={handleSavePO}
                />
            )}
        </div>
    );
}

