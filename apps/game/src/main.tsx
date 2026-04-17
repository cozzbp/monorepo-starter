import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Game } from "./game.js";
import "./game.css";

const container = document.getElementById("root");
if (!container) throw new Error("missing #root");

createRoot(container).render(
  <StrictMode>
    <Game />
  </StrictMode>,
);
