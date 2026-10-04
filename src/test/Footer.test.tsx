import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderApp } from "./renderApp";

describe("Footer", () => {
  it("links to Wikipedia, LinkedIn and GitHub in a new tab", () => {
    renderApp("/en");
    const footer = screen.getByRole("contentinfo");

    const wikipedia = within(footer).getByRole("link", { name: /wikipedia/i });
    expect(wikipedia).toHaveAttribute(
      "href",
      "https://en.wikipedia.org/wiki/Albert_Einstein",
    );
    expect(wikipedia).toHaveAttribute("target", "_blank");
    expect(
      within(footer).getByRole("link", { name: /linkedin/i }),
    ).toBeInTheDocument();
    expect(
      within(footer).getByRole("link", { name: /github/i }),
    ).toBeInTheDocument();
  });
});
