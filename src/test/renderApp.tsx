import { render, type RenderResult } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../App";

/** Renders the whole app at the given URL */
export const renderApp = (url = "/en"): RenderResult =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <App />
    </MemoryRouter>,
  );
