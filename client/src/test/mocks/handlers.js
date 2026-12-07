import { http, HttpResponse } from "msw";

const BASE_URL = "http://localhost:3000";

export const handlers = [
  http.get(`${BASE_URL}/api/auth/me`, () => {
    return HttpResponse.json(
      { success: false, message: "Unauthorized user" },
      { status: 401 }
    );
  }),

  http.post(`${BASE_URL}/api/auth/login`, async ({ request }) => {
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
          profilePicture: { url: "", public_id: "" },
        },
      });
    }
    return HttpResponse.json(
      { success: false, message: "Invalid Email or password" },
      { status: 401 }
    );
  }),
];
