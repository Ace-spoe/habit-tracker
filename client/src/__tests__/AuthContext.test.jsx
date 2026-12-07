import { describe, expect, test } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { server } from "../test/mocks/server";

function AuthProbe() {
  const { user, loading, err } = useAuth();
  if (loading) return <div>loading</div>;
  if (err) return <div>error:{err}</div>;
  return <div>{user ? `user:${user.username}` : "anonymous"}</div>;
}

describe("AuthContext", () => {
  test("sets user when /api/auth/me returns 200", async () => {
    server.use(
      http.get("http://localhost:3000/api/auth/me", () => {
        return HttpResponse.json({
          success: true,
          userData: { _id: "1", username: "alice", email: "alice@example.com" },
        });
      })
    );

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("user:alice")).toBeInTheDocument();
    });
  });

  test("sets anonymous when /api/auth/me returns 401", async () => {
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("anonymous")).toBeInTheDocument();
    });
  });
});
