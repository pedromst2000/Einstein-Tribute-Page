import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp } from "./renderApp";

describe("Languages", () => {
  it("uses the language from the URL", async () => {
    renderApp("/pt");
    expect(await screen.findByText("Físico Teórico")).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("pt");
  });

  it("redirects / to the default English page", () => {
    renderApp("/");
    expect(screen.getByText("Theoretical Physicist")).toBeInTheDocument();
  });

  it("switches language from the selector", async () => {
    const user = userEvent.setup();
    renderApp("/en");
    await user.click(screen.getByRole("button", { name: /^language/i }));
    await user.click(screen.getByRole("button", { name: /français/i }));
    expect(await screen.findByText("Physicien Théoricien")).toBeInTheDocument();
  });

  it.each([
    ["/de", "Theoretischer Physiker"],
    ["/it", "Fisico Teorico"],
  ])("supports %s", async (path, occupation) => {
    renderApp(path);
    expect(await screen.findByText(occupation)).toBeInTheDocument();
    expect(document.documentElement.lang).toBe(path.slice(1));
  });
});
