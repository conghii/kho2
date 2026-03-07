import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { Layout } from "./components/Layout/Layout";
import Dashboard from "./pages/Dashboard";
import Inventory from "./pages/Inventory";
import FinishedGoods from "./pages/FinishedGoods";
import Products from "./pages/Products";
import Production from "./pages/Production";
import Suppliers from "./pages/Suppliers";
import ImportExport from "./pages/ImportExport";
import Settings from "./pages/Settings";
import TransactionLogs from "./pages/TransactionLogs";
import Status from "./pages/Status";
import OrderSale from "./pages/OrderSale";
import { useStore } from "./lib/store";
import { useEffect } from "react";

function App() {
  const { syncData, fontSize } = useStore();

  useEffect(() => {
    syncData();
  }, [syncData]);

  useEffect(() => {
    document.documentElement.style.setProperty('--app-font-size', fontSize);
  }, [fontSize]);

  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/finished-goods" element={<FinishedGoods />} />
          <Route path="/order-sale" element={<OrderSale />} />
          <Route path="/products" element={<Products />} />
          <Route path="/production" element={<Production />} />
          <Route path="/suppliers" element={<Suppliers />} />
          <Route path="/import-export" element={<ImportExport />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/logs" element={<TransactionLogs />} />
          <Route path="/status" element={<Status />} />
        </Routes>
      </Layout>
    </Router>
  );
}

export default App;
