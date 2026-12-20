import { describe, expect, test, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "../test/mocks/server";
import { apiClient, ApiError, setUnauthorizedHandler } from "../lib/apiClient";

describe("apiClient", () => {
  test("always sends credentials: include and parses JSON responses", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    server.use(
      http.get("*/api/v1/habits", () => {
        return HttpResponse.json({ data: [], pagination: { currentPage: 1, totalPages: 1, totalItems: 0 } });
      })
    );

    const res = await apiClient.get("/api/v1/habits");
    expect(res.data).toEqual([]);
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/v1/habits",
      expect.objectContaining({
        method: "GET",
        credentials: "include",
      })
    );

    fetchSpy.mockRestore();
  });

  test("normalizes server errors to { error: { code, message, details? } }", async () => {
    server.use(
      http.post("*/api/v1/habits", () => {
        return HttpResponse.json(
          { error: { code: "VALIDATION_ERROR", message: "Invalid input", details: { name: "Required" } } },
          { status: 400 }
        );
      })
    );

    await expect(apiClient.post("/api/v1/habits", { name: "" })).rejects.toMatchObject({
      name: "ApiError",
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid input",
      details: { name: "Required" },
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid input",
        details: { name: "Required" },
      },
    });
  });

  test("handles 401 by invoking the registered unauthorized handler and throwing ApiError", async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    server.use(
      http.get("*/api/v1/habits", () => {
        return HttpResponse.json(
          { error: { code: "UNAUTHORIZED", message: "Unauthorized user" } },
          { status: 401 }
        );
      })
    );

    try {
      await expect(apiClient.get("/api/v1/habits")).rejects.toBeInstanceOf(ApiError);
      expect(onUnauthorized).toHaveBeenCalledTimes(1);
    } finally {
      setUnauthorizedHandler(null);
    }
  });

  test("maps empty 502 responses to a friendly user-facing message", async () => {
    server.use(
      http.post("*/api/v1/auth/login", () => new HttpResponse(null, { status: 502 }))
    );

    await expect(apiClient.post("/api/v1/auth/login", {})).rejects.toMatchObject({
      name: "ApiError",
      status: 502,
      message: "Unable to reach the server right now. Please try again in a moment.",
    });
  });
});
