import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { server } from "../../../test/mocks/server";
import CalendarFeedCard from "../CalendarFeedCard";

function renderWithQuery(ui) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("CalendarFeedCard", () => {
  test("generates, copies, rotates, and revokes the calendar feed URL", async () => {
    const user = userEvent.setup();
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    let callCount = 0;
    let revokeCalled = false;

    server.use(
      http.post("*/api/v1/calendar/token", () => {
        callCount += 1;
        const token = callCount === 1 ? "a".repeat(64) : "b".repeat(64);
        return HttpResponse.json({
          token,
          feedPath: `/api/v1/calendar/${token}.ics`,
        });
      }),
      http.delete("*/api/v1/calendar/token", () => {
        revokeCalled = true;
        return HttpResponse.json({ message: "Calendar feed token revoked" });
      })
    );

    renderWithQuery(<CalendarFeedCard />);

    await user.click(screen.getByRole("button", { name: "Generate calendar link" }));

    const urlInput = await screen.findByLabelText("Calendar feed URL");
    const firstExpectedUrl = `${window.location.origin}/api/v1/calendar/${"a".repeat(64)}.ics`;
    expect(urlInput).toHaveValue(firstExpectedUrl);

    await user.click(screen.getByRole("button", { name: "Copy URL" }));
    expect(writeTextMock).toHaveBeenCalledWith(firstExpectedUrl);
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Rotate link" }));
    const secondExpectedUrl = `${window.location.origin}/api/v1/calendar/${"b".repeat(64)}.ics`;
    await waitFor(() => {
      expect(screen.getByLabelText("Calendar feed URL")).toHaveValue(secondExpectedUrl);
    });

    await user.click(screen.getByRole("button", { name: "Revoke link" }));
    await waitFor(() => {
      expect(revokeCalled).toBe(true);
      expect(screen.queryByLabelText("Calendar feed URL")).not.toBeInTheDocument();
    });
    expect(screen.getByText("Calendar feed link revoked.")).toBeInTheDocument();
  });
});
