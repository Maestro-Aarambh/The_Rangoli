import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { bootstrapTheme } from "@/theme";
import "./index.css";
import App from "./App.jsx";

bootstrapTheme();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
