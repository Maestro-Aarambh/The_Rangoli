import Navbar from "./components/Navbar";
import ChatBubble from "./components/ChatBubble";
import Home from "./pages/Home";
import Faucets from "./pages/Faucets";
import Basins from "./pages/Basins";
import Showers from "./pages/Showers";
import ProductDetail from "./pages/ProductDetail";
import { BrowserRouter, Routes, Route } from "react-router-dom";

export default function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <Routes>
        <Route path="/"            element={<Home />} />
        <Route path="/faucets"     element={<Faucets />} />
        <Route path="/basins"      element={<Basins />} />
        <Route path="/showers"     element={<Showers />} />

        {/* One detail page handles all categories */}
        <Route path="/faucets/:id" element={<ProductDetail category="faucets" />} />
        <Route path="/basins/:id"  element={<ProductDetail category="basins" />} />
        <Route path="/showers/:id" element={<ProductDetail category="showers" />} />
      </Routes>
      <ChatBubble />
    </BrowserRouter>
  );
}