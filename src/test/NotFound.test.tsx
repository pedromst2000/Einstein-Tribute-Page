import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderApp } from "./renderApp";

describe("Not found page", () => {
  it("renders the 404 page for unknown routes", async () => {
    renderApp("/black-hole/unknown");
    expect(
      await screen.findByRole("heading", { name: /lost in space-time/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /return home/i })).toHaveAttribute(
      "href",
      "/",
    );
  });
});
