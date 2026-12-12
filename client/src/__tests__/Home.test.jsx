import { beforeAll, describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Home from "../pages/Home";

beforeAll(() => {
  globalThis.IntersectionObserver = class IntersectionObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

describe("Home page sample preview", () => {
  test("labels the hero chart clearly as sample preview data with accessible labels", () => {
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    expect(screen.getByText(/sample preview/i)).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /sample weekly habit consistency chart/i })
    ).toBeInTheDocument();
  });
});
