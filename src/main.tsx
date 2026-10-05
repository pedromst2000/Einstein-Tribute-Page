import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./styles/global.css";
import { i18nReady } from "./i18n";
import { BrowserRouter } from "react-router";
import { signAuthorship } from "./utils/authorship";

signAuthorship();

// Render once the language from the URL is loaded (English is instant, others are tiny chunks)
i18nReady.finally(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StrictMode>,
  );
});
