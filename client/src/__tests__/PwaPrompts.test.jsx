import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockUseRegisterSW = vi.fn();

vi.mock("virtual:pwa-register/react", () => ({
  useRegisterSW: (...args) => mockUseRegisterSW(...args),
}));

import SwUpdatePrompt from "../components/pwa/SwUpdatePrompt";
import InstallPrompt from "../components/pwa/InstallPrompt";
import IosInstallGuide from "../components/pwa/IosInstallGuide";

describe("T-13 PWA Prompts", () => {
  const originalUserAgent = navigator.userAgent;
  const originalStandalone = navigator.standalone;

  beforeEach(() => {
    window.localStorage.clear();
    mockUseRegisterSW.mockReset();
    mockUseRegisterSW.mockReturnValue({
      needRefresh: [false, vi.fn()],
      offlineReady: [false, vi.fn()],
      updateServiceWorker: vi.fn(),
    });
  });

  afterEach(() => {
    Object.defineProperty(navigator, "userAgent", {
      value: originalUserAgent,
      configurable: true,
    });
    Object.defineProperty(navigator, "standalone", {
      value: originalStandalone,
      configurable: true,
    });
  });

  describe("SwUpdatePrompt", () => {
    test("is hidden when needRefresh is false", () => {
      render(<SwUpdatePrompt />);
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /reload|update/i })).not.toBeInTheDocument();
    });

    test("renders when needRefresh is true and invokes updateServiceWorker(true) on reload", async () => {
      const user = userEvent.setup();
      const setNeedRefresh = vi.fn();
      const updateServiceWorker = vi.fn().mockResolvedValue(undefined);
      mockUseRegisterSW.mockReturnValue({
        needRefresh: [true, setNeedRefresh],
        offlineReady: [false, vi.fn()],
        updateServiceWorker,
      });

      render(<SwUpdatePrompt />);

      expect(screen.getByText(/new version available/i)).toBeInTheDocument();
      const reloadBtn = screen.getByRole("button", { name: /^reload$/i });
      expect(reloadBtn).toBeInTheDocument();

      await user.click(reloadBtn);
      expect(updateServiceWorker).toHaveBeenCalledWith(true);

      const dismissBtn = screen.getByRole("button", { name: /^later$/i });
      await user.click(dismissBtn);
      expect(setNeedRefresh).toHaveBeenCalledWith(false);
    });

    test("checks for service worker updates when registered and on tab visibility/online", () => {
      const update = vi.fn().mockResolvedValue(undefined);
      let registeredCb = null;
      mockUseRegisterSW.mockImplementation((options) => {
        registeredCb = options?.onRegisteredSW;
        return {
          needRefresh: [false, vi.fn()],
          offlineReady: [false, vi.fn()],
          updateServiceWorker: vi.fn(),
        };
      });

      const { unmount } = render(<SwUpdatePrompt />);
      expect(typeof registeredCb).toBe("function");

      registeredCb("/sw.js", { update });
      expect(update).toHaveBeenCalledTimes(1);

      fireEvent(window, new Event("online"));
      expect(update).toHaveBeenCalledTimes(2);

      Object.defineProperty(document, "visibilityState", {
        value: "visible",
        configurable: true,
      });
      fireEvent(document, new Event("visibilitychange"));
      expect(update).toHaveBeenCalledTimes(3);

      unmount();
    });
  });

  describe("InstallPrompt", () => {
    test("renders on beforeinstallprompt, triggers prompt(), and hides on dismiss or appinstalled", async () => {
      const user = userEvent.setup();
      render(<InstallPrompt />);

      expect(screen.queryByRole("button", { name: /install/i })).not.toBeInTheDocument();

      const promptMock = vi.fn().mockResolvedValue(undefined);
      const event = new Event("beforeinstallprompt", { cancelable: true });
      event.prompt = promptMock;
      event.userChoice = Promise.resolve({ outcome: "accepted" });

      act(() => {
        window.dispatchEvent(event);
      });

      expect(event.defaultPrevented).toBe(true);
      const installBtn = screen.getByRole("button", { name: /^install$/i });
      expect(installBtn).toBeInTheDocument();

      await user.click(installBtn);
      expect(promptMock).toHaveBeenCalledTimes(1);
      expect(window.localStorage.getItem("habitflow-pwa-installed")).toBe("true");
      expect(screen.queryByRole("button", { name: /^install$/i })).not.toBeInTheDocument();

      // Fresh mount to test dismiss persistence
      window.localStorage.clear();
      const { unmount: unmountDismiss } = render(<InstallPrompt />);
      const event2 = new Event("beforeinstallprompt", { cancelable: true });
      event2.prompt = vi.fn();
      event2.userChoice = Promise.resolve({ outcome: "dismissed" });
      act(() => {
        window.dispatchEvent(event2);
      });

      const dismissBtn = screen.getByRole("button", { name: /^not now$/i });
      await user.click(dismissBtn);
      expect(screen.queryByRole("button", { name: /^install$/i })).not.toBeInTheDocument();
      expect(window.localStorage.getItem("habitflow-pwa-install-dismissed")).toBe("true");

      // Stays suppressed on subsequent beforeinstallprompt once dismissed
      const event3 = new Event("beforeinstallprompt", { cancelable: true });
      event3.prompt = vi.fn();
      event3.userChoice = Promise.resolve({ outcome: "accepted" });
      act(() => {
        window.dispatchEvent(event3);
      });
      expect(screen.queryByRole("button", { name: /^install$/i })).not.toBeInTheDocument();
      unmountDismiss();

      // Fresh mount also persists suppression when appinstalled fires
      window.localStorage.clear();
      const { unmount } = render(<InstallPrompt />);
      act(() => {
        fireEvent(window, new Event("appinstalled"));
      });
      expect(window.localStorage.getItem("habitflow-pwa-installed")).toBe("true");
      unmount();
    });
  });

  describe("IosInstallGuide", () => {
    const setUA = (ua, standalone = false) => {
      Object.defineProperty(navigator, "userAgent", {
        value: ua,
        configurable: true,
      });
      Object.defineProperty(navigator, "standalone", {
        value: standalone,
        configurable: true,
      });
    };

    test("renders for iOS Safari when not standalone and is dismissible", async () => {
      const user = userEvent.setup();
      setUA(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
        false
      );

      render(<IosInstallGuide />);
      expect(
        screen.getByRole("complementary", { name: /add habitflow to home screen/i })
      ).toBeInTheDocument();

      const dismissBtn = screen.getByRole("button", { name: /^got it$/i });
      await user.click(dismissBtn);
      expect(
        screen.queryByRole("complementary", { name: /add habitflow to home screen/i })
      ).not.toBeInTheDocument();
    });

    test("is hidden when already in standalone mode on iOS", () => {
      setUA(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
        true
      );

      render(<IosInstallGuide />);
      expect(screen.queryByText(/add to home screen/i)).not.toBeInTheDocument();
    });

    test("is hidden on Android Chrome, desktop Chrome, and iOS Chrome/Firefox", () => {
      const nonIosSafariUAs = [
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36",
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/123.0.6312.52 Mobile/15E148 Safari/604.1",
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/124.0 Mobile/15E148 Safari/605.1.15",
      ];

      for (const ua of nonIosSafariUAs) {
        setUA(ua, false);
        const { unmount } = render(<IosInstallGuide />);
        expect(screen.queryByText(/add to home screen/i)).not.toBeInTheDocument();
        unmount();
      }
    });
  });
});
