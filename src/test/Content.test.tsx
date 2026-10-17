import { describe, expect, it } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import { renderApp } from "./renderApp";
import Papers from "../sections/Papers/Papers";
import Epilogue from "../sections/Epilogue/Epilogue";
import ConnectionNotice from "../components/ConnectionNotice";
import data from "../data/data.json";
import { NOBEL_URL, PAPERS } from "../data/papers";

describe("Theories (papers) section", () => {
  it("explains every exhibit: theory, idea, equation, symbols and source", () => {
    render(<Papers />);
    const exhibits = screen.getAllByRole("article");
    expect(exhibits).toHaveLength(PAPERS.length);
    const massEnergy =
      exhibits[PAPERS.findIndex((p) => p.key === "massEnergy")];
    expect(
      within(massEnergy).getByRole("heading", {
        name: "Mass–Energy Equivalence",
      }),
    ).toBeInTheDocument();
    // E = mc² with a real superscript, and one meaning per symbol
    expect(
      within(massEnergy).getAllByText("2", { selector: "sup" }).length,
    ).toBeGreaterThan(0);
    expect(
      within(massEnergy).getByText("mass of the body"),
    ).toBeInTheDocument();
    // The two dates are kept apart: published, then confirmed by an experiment
    expect(within(massEnergy).getByText("1932")).toBeInTheDocument();
    expect(
      within(massEnergy).getByText("Cockcroft & Walton"),
    ).toBeInTheDocument();
    for (const [i, paper] of PAPERS.entries()) {
      expect(within(exhibits[i]).getAllByRole("definition")).toHaveLength(
        paper.symbols.length,
      );
      // Two sources: the theory and its confirmation, opened safely in a new tab
      const links = within(exhibits[i]).getAllByRole("link");
      expect(links.map((link) => link.getAttribute("href"))).toEqual([
        paper.sources.theory.url,
        paper.sources.confirmation.url,
      ]);
      links.forEach((link) =>
        expect(link).toHaveAttribute("rel", "noopener noreferrer"),
      );
    }
    const urls = PAPERS.flatMap(({ sources }) => [
      sources.theory.url,
      sources.confirmation.url,
    ]);
    expect(new Set(urls).size).toBe(urls.length);
    expect(
      within(massEnergy).getByText("Mass has a rest energy"),
    ).toBeInTheDocument();
    // Plain labels only: no original German titles or journals
    expect(screen.queryByText(/Annalen der Physik/)).not.toBeInTheDocument();
  });

  it("is reachable from the page", { timeout: 20000 }, async () => {
    renderApp("/en");
    expect(document.getElementById("papers")).toBeInTheDocument();
    expect(
      await screen.findByRole(
        "heading",
        { name: /changed physics/i },
        { timeout: 15000 },
      ),
    ).toBeInTheDocument();
  });
});

describe("Legacy section", () => {
  it("shows the Nobel Prize with a safe link and Einstein in everyday life", async () => {
    render(<Epilogue />);
    const link = screen.getByRole("link", {
      name: /learn more on nobelprize\.org/i,
    });
    expect(link).toHaveAttribute("href", NOBEL_URL);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    for (const title of [
      "GPS and maps",
      "Lasers",
      "Phone cameras",
      "Medical scans",
      "Nuclear power",
    ]) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }
    expect(screen.getByText("Es-99")).toBeInTheDocument();
    // Every everyday example cites where its facts come from
    expect(screen.getByRole("link", { name: /NIST/ })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
    // The official motivation: the quotation marks come from the page, once, the same in
    // every language (never typed again inside a translation)
    const quote = screen.getByRole("blockquote");
    expect(quote).toHaveTextContent(/law of the photoelectric effect/);
    expect(quote.textContent?.match(/[“”]/g)).toHaveLength(2);
  });
});

describe("Timeline", () => {
  it("renders every milestone with its photo", async () => {
    renderApp("/en");
    await screen.findByAltText(
      "The Miracle Year (1905)",
      {},
      { timeout: 15000 },
    );
    const timeline = document.getElementById("timeline")!;
    expect(within(timeline).getAllByRole("listitem")).toHaveLength(
      data.events.length,
    );
    // Every milestone has its photo, loaded lazily
    const compass = within(timeline).getByAltText("The Compass (1884)");
    expect(compass).toHaveAttribute("loading", "lazy");
    expect(compass).toHaveAttribute("src", "/assets/images/timeline/1884.webp");
    // Licences that ask for attribution get it
    expect(within(timeline).getByText(/ESO\/Y\. Beletsky/)).toBeInTheDocument();
  });
});

describe("Connection notice", () => {
  it("tells the visitor when the connection drops and comes back", () => {
    render(<ConnectionNotice />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "No connection to the universe",
    );

    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(screen.getByRole("status")).toHaveTextContent("Connection restored");
  });
});
