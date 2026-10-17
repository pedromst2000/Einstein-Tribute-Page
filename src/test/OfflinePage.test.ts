import { beforeEach, describe, expect, it } from "vitest";
import html from "../../public/offline.html?raw";
import script from "../../public/offline.js?raw";

/** Loads the offline page as the service worker would serve it, at the given path */
const openOffline = (path: string, browserLanguage = "en-GB"): void => {
  window.history.replaceState(null, "", path);
  Object.defineProperty(navigator, "language", {
    configurable: true,
    value: browserLanguage,
  });
  document.documentElement.innerHTML = new DOMParser().parseFromString(
    html,
    "text/html",
  ).documentElement.innerHTML;
  // Same code as public/offline.js, run in this document
  new Function(script)();
};

describe("Offline page", () => {
  beforeEach(() => window.history.replaceState(null, "", "/"));

  it("speaks the language of the page that could not open", () => {
    openOffline("/pt");
    expect(document.documentElement.lang).toBe("pt");
    expect(document.getElementById("title")).toHaveTextContent(
      "Sem ligação ao universo",
    );
    expect(document.getElementById("retry")).toHaveTextContent(
      "Tentar novamente",
    );
  });

  it("speaks the language of the page it was sent from", () => {
    openOffline("/offline.html?from=%2Ffr%23timeline");
    expect(document.documentElement.lang).toBe("fr");
  });

  it("falls back to the browser language, then English", () => {
    openOffline("/somewhere", "de-DE");
    expect(document.documentElement.lang).toBe("de");
    openOffline("/somewhere", "ja-JP");
    expect(document.documentElement.lang).toBe("en");
  });

  it("is not indexed by search engines and loads no inline script", () => {
    expect(html).toMatch(/<meta name="robots" content="noindex"/);
    // The CSP allows only scripts from the site itself
    expect(html).not.toMatch(/<script>(?!\s*<\/script>)/);
    expect(html).toMatch(/<script src="\/offline\.js" defer><\/script>/);
  });
});
