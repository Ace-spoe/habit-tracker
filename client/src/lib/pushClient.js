import { apiClient } from "./apiClient";

export function urlBase64ToUint8Array(base64String) {
  if (typeof base64String !== "string" || base64String.trim() === "") {
    throw new Error("Push notifications are not configured yet (missing VAPID public key).");
  }
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function getNotificationPermission() {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export async function getExistingPushSubscription() {
  if (!isPushSupported()) return null;
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

export async function subscribeToPush({
  vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY,
  api = apiClient,
} = {}) {
  if (!isPushSupported()) {
    throw new Error("Push notifications are not supported in this browser.");
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return { status: permission, subscribed: false, subscription: null };
  }

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    });
  }

  const json = typeof subscription.toJSON === "function" ? subscription.toJSON() : subscription;
  const payload = {
    endpoint: json.endpoint || subscription.endpoint,
    keys: {
      p256dh: json.keys?.p256dh || "",
      auth: json.keys?.auth || "",
    },
    userAgent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
  };

  await api.post("/api/v1/push/subscribe", payload);
  return { status: "granted", subscribed: true, subscription };
}

export async function unsubscribeFromPush({ api = apiClient } = {}) {
  const subscription = await getExistingPushSubscription();
  if (!subscription) {
    return { subscribed: false };
  }

  const endpoint = subscription.endpoint;
  if (endpoint) {
    await api.delete("/api/v1/push/subscribe", { body: { endpoint } });
  }
  if (typeof subscription.unsubscribe === "function") {
    await subscription.unsubscribe();
  }
  return { subscribed: false };
}
