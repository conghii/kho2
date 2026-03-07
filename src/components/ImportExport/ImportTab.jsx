import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useStore } from "../../lib/store";
import PurchaseOrderList from "./PurchaseOrderList";
import PurchaseOrderForm from "./PurchaseOrderForm";
import ReceivePOModal from "./ReceivePOModal";

export default function ImportTab() {
    const { createPO, updatePO, updatePOStatus, inventory, receivePOItems } = useStore();
    const [searchParams, setSearchParams] = useSearchParams();

    // View State: 'LIST' | 'FORM'
    const [view, setView] = useState("LIST");
    const [selectedPO, setSelectedPO] = useState(null);
    const [receivingPO, setReceivingPO] = useState(null);

    // Deep Linking Pre-fill State
    const [prefilledData, setPrefilledData] = useState(null);

    useEffect(() => {
        if (searchParams.get('action') === 'create') {
            const materialId = searchParams.get('materialId');
            const supplierId = searchParams.get('supplierId');
            const qty = searchParams.get('qty');

            const newPrefilledData = {
                items: materialId ? [{
                    materialId,
                    orderedQty: parseInt(qty, 10) || 500, // Default to a number, suggestions would be better but this handles basics
                    receivedQty: 0,
                    price: 0 // Will auto-populate in form
                }] : [],
                supplier: supplierId || ""
            };

            setPrefilledData(newPrefilledData);
            setSelectedPO(null); // Force new form
            setView("FORM");

            // Clean up URL so it doesn't loop
            setSearchParams({ tab: 'import' }, { replace: true });
        }
    }, [searchParams, setSearchParams]);

    const handleNewPO = () => {
        setSelectedPO(null); // Create new
        setPrefilledData(null);
        setView("FORM");
    };

    const handleSelectPO = (po) => {
        setSelectedPO(po);
        setPrefilledData(null);
        setView("FORM");
    };

    const handleSavePO = (poData) => {
        if (selectedPO) {
            // Update existing
            // Special check for Status Change to COMPLETED to trigger stock logic
            if (poData.status !== selectedPO.status && poData.status === 'COMPLETED') {
                updatePOStatus(poData.id, 'COMPLETED', {
                    date: poData.receivedDate || new Date().toISOString().split('T')[0],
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

    const handleConfirmReceive = async (poId, receivedItems, markAsComplete) => {
        await receivePOItems(poId, receivedItems, markAsComplete);
        setReceivingPO(null);
    };

    return (
        <div className="relative min-h-[600px] h-full">
            {/* Always show list in background */}
            <PurchaseOrderList
                onNewPO={handleNewPO}
                onSelectPO={handleSelectPO}
                onReceivePO={(po) => setReceivingPO(po)}
            />

            {/* Show Drawer if View needs Form */}
            {view === 'FORM' && (
                <PurchaseOrderForm
                    po={selectedPO}
                    prefilledData={prefilledData}
                    onBack={() => { setView("LIST"); setPrefilledData(null); }}
                    onSave={handleSavePO}
                />
            )}

            {/* Receive Modal overlay */}
            {receivingPO && (
                <ReceivePOModal
                    po={receivingPO}
                    inventory={inventory}
                    onConfirm={handleConfirmReceive}
                    onClose={() => setReceivingPO(null)}
                />
            )}
        </div>
    );
}

