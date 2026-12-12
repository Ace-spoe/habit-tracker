import { cleanupOutdatedCaches, matchPrecache, precacheAndRoute } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST || []);

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

const navigationHandler = async ({ request }) => {
  try {
    return await fetch(request);
  } catch {
    const cachedOffline = await matchPrecache("/offline.html");
    if (cachedOffline) {
      return cachedOffline;
    }
    const fallback = await caches.match("/offline.html");
    return fallback || Response.error();
  }
};

registerRoute(
  new NavigationRoute(navigationHandler, {
    denylist: [/^\/api\//],
  })
);

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function getNotificationDateKey(data = {}, now = new Date()) {
  if (typeof data?.dateKey === "string" && DATE_KEY_RE.test(data.dateKey)) {
    return data.dateKey;
  }
  const timeZone = data?.timeZone || "UTC";
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  }
}

export function buildNotificationPayload(rawPayload = {}) {
  const payload = rawPayload && typeof rawPayload === "object" ? rawPayload : {};
  const habitName = typeof payload.habitName === "string" && payload.habitName.trim()
    ? payload.habitName.trim()
    : "Gentle reminder";
  const minVersion = typeof payload.minVersion === "string" ? payload.minVersion.trim() : "";

  const body = minVersion
    ? `Small step: ${minVersion}`
    : "A gentle nudge for your habit today.";

  return {
    title: habitName,
    options: {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      actions: [
        { action: "done", title: "Done" },
        { action: "skip", title: "Skip" },
      ],
      data: {
        habitId: payload.habitId || null,
        timeZone: payload.timeZone || "UTC",
        dateKey: payload.dateKey || null,
        url: payload.url || "/dashboard",
      },
    },
  };
}

function parsePushData(event) {
  if (!event?.data) return {};
  try {
    if (typeof event.data.json === "function") {
      return event.data.json();
    }
    if (typeof event.data.text === "function") {
      return JSON.parse(event.data.text() || "{}");
    }
  } catch {
    return {};
  }
  return {};
}

export function handlePushEvent(event) {
  const rawPayload = parsePushData(event);
  const { title, options } = buildNotificationPayload(rawPayload);
  const showPromise = self.registration?.showNotification
    ? self.registration.showNotification(title, options)
    : Promise.resolve();
  event.waitUntil(showPromise);
}

export function handleNotificationClick(event) {
  event.notification?.close?.();
  const data = event.notification?.data || {};
  const action = event.action || "";

  if ((action === "done" || action === "skip") && data.habitId) {
    const dateKey = getNotificationDateKey(data);
    const status = action === "done" ? "done" : "skipped";
    const completionPromise = fetch(
      `/api/v1/habits/${data.habitId}/completions/${dateKey}`,
      {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }
    );
    event.waitUntil(completionPromise);
    return;
  }

  const targetUrl = data.url || "/dashboard";
  const openPromise = (async () => {
    if (self.clients?.matchAll) {
      const windowClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const existing = windowClients.find((client) => client.url?.includes("/dashboard"));
      if (existing && typeof existing.focus === "function") {
        await existing.focus();
        return;
      }
      if (windowClients[0] && typeof windowClients[0].focus === "function") {
        await windowClients[0].focus();
        return;
      }
    }
    if (self.clients?.openWindow) {
      await self.clients.openWindow(targetUrl);
    }
  })();

  event.waitUntil(openPromise);
}

self.addEventListener("push", handlePushEvent);
self.addEventListener("notificationclick", handleNotificationClick);
