import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp } from "./renderApp";

describe("Documentaries", () => {
  it(
    "moves to the next documentary and loads the player on demand",
    { timeout: 20000 },
    async () => {
      const user = userEvent.setup();
      renderApp("/en");
      // A lazy-loaded section: allow for a busy test runner
      expect(
        await screen.findByRole(
          "heading",
          { name: /inside einstein's mind/i },
          { timeout: 15000 },
        ),
      ).toBeInTheDocument();
      expect(document.querySelector("iframe")).toBeNull();

      await user.click(
        screen.getAllByRole("button", { name: "Next documentary" })[0],
      );
      expect(
        await screen.findByRole("heading", { name: /einstein's universe/i }),
      ).toBeInTheDocument();

      await user.click(
        screen.getByRole("button", { name: /^play einstein's universe/i }),
      );
      expect(document.querySelector("iframe")?.getAttribute("src")).toContain(
        "youtube-nocookie.com/embed/",
      );
    },
  );
});
