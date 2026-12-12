import { http, HttpResponse } from "msw";

export const handlers = [
  http.get("*/api/v1/auth/me", () => {
    return HttpResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Unauthorized user" } },
      { status: 401 }
    );
  }),

  http.post("*/api/v1/auth/login", async ({ request }) => {
    const body = await request.json();
    if (body.email === "alice@example.com" && body.password === "Password123!") {
      return HttpResponse.json({
        success: true,
        message: "logged in successfully",
        userData: {
          _id: "user-1",
          username: "alice",
          email: "alice@example.com",
          role: "user",
          timezone: "UTC",
          profilePicture: { url: "", public_id: "" },
        },
      });
    }
    return HttpResponse.json(
      { error: { code: "INVALID_CREDENTIALS", message: "Invalid Email or password" } },
      { status: 401 }
    );
  }),

  http.post("*/api/v1/auth/register", async () => {
    return HttpResponse.json(
      {
        success: true,
        message: "Registered Successfully!",
        userId: "user-1",
      },
      { status: 201 }
    );
  }),

  http.patch("*/api/v1/user/profile", async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({
      success: true,
      message: "Profile updated successfully",
      userData: {
        _id: "user-1",
        username: "alice",
        email: "alice@example.com",
        role: "user",
        timezone: body.timezone || "UTC",
        profilePicture: { url: "", public_id: "" },
      },
    });
  }),
];
