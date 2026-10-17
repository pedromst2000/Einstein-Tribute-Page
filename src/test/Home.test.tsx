import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderApp } from "./renderApp";

describe("Home page", () => {
  it("renders Einstein's name as the only h1", () => {
    renderApp("/en");
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent(/albert einstein/i);
  });

  it("shows every section in the header navigation", () => {
    renderApp("/en");
    const nav = screen.getAllByRole("navigation", {
      name: /main navigation/i,
    })[0];
    for (const label of [
      "Home",
      "Biography",
      "Timeline",
      "Theories",
      "Documentaries",
      "Legacy",
    ]) {
      expect(
        within(nav).getByRole("link", { name: label }),
      ).toBeInTheDocument();
    }
  });

  it("renders the three biography cards", () => {
    renderApp("/en");
    for (const title of [
      "Revolutionary Thinker",
      "Scientific Genius",
      "Nobel Laureate",
    ]) {
      expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    }
  });

  it(
    "renders the whole timeline with lazy-loaded photos",
    { timeout: 20000 },
    async () => {
      renderApp("/en");
      // The timeline is a lazy chunk: on a busy machine it can take more than a second
      const photo = await screen.findByAltText(
        "The Miracle Year (1905)",
        {},
        { timeout: 15000 },
      );
      expect(photo).toHaveAttribute("loading", "lazy");
      const timeline = within(document.getElementById("timeline")!);
      for (const year of ["1879", "1905", "1915", "1921", "1955"]) {
        expect(
          timeline.getByText(year, { selector: "time" }),
        ).toBeInTheDocument();
      }
    },
  );
});
