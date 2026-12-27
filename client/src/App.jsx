import { Suspense, lazy, useCallback, useEffect } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { LazyMotion, MotionConfig } from "framer-motion";
import { Toaster, toast } from "sonner";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider, useTheme } from "./context/ThemeContext";
import {
  QUERY_CACHE_MAX_AGE_MS,
  queryClient,
  resumePausedMutationsSafely,
  setReplayUnauthorizedHandler,
} from "./lib/queryClient";
import { createIDBPersister } from "./lib/queryPersister";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicRoute from "./components/PublicRoute";
import AppShell from "./components/AppShell";
import Nav from "./components/Nav";
import SlowServerBanner from "./components/SlowServerBanner";
import ErrorBoundary from "./components/ErrorBoundary";
import { SkeletonCard } from "./components/ui/Skeleton";
import SwUpdatePrompt from "./components/pwa/SwUpdatePrompt";
import InstallPrompt from "./components/pwa/InstallPrompt";
import IosInstallGuide from "./components/pwa/IosInstallGuide";
const CommandPalette = lazy(() => import("./components/CommandPalette"));

const Home = lazy(() => import("./pages/Home"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const MyHabits = lazy(() => import("./pages/MyHabits"));
const Calendar = lazy(() => import("./pages/Calendar"));
const Insights = lazy(() => import("./pages/Insights"));
const Settings = lazy(() => import("./pages/Settings"));
const Profile = lazy(() => import("./pages/Profile"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const NotFound = lazy(() => import("./pages/NotFound"));

const persister = createIDBPersister();
const loadMotionFeatures = () =>
  import("framer-motion").then((m) => m.domAnimation);

const RouteFallback = () => (
  <div
    className="min-h-[60vh] max-w-7xl mx-auto py-8 px-4 sm:px-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
    role="status"
    aria-label="Loading page"
  >
    <SkeletonCard />
    <SkeletonCard />
    <SkeletonCard />
  </div>
);

function PublicLayout() {
  return (
    <>
      <Nav />
      <SlowServerBanner />
      <Suspense fallback={<RouteFallback />}>
        <Outlet />
      </Suspense>
    </>
  );
}

function ProtectedAppLayout() {
  return (
    <ProtectedRoute>
      <AppShell>
        <SlowServerBanner />
        <Suspense fallback={<RouteFallback />}>
          <Outlet />
        </Suspense>
      </AppShell>
    </ProtectedRoute>
  );
}

function NotFoundRoute() {
  const { user } = useAuth();
  if (user) {
    return (
      <AppShell>
        <SlowServerBanner />
        <Suspense fallback={<RouteFallback />}>
          <NotFound />
        </Suspense>
      </AppShell>
    );
  }
  return (
    <>
      <Nav />
      <SlowServerBanner />
      <Suspense fallback={<RouteFallback />}>
        <NotFound />
      </Suspense>
    </>
  );
}

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      theme={resolvedTheme}
      position="bottom-right"
      toastOptions={{
        style: {
          background: "var(--hf-surface)",
          color: "var(--hf-ink)",
          border: "1px solid var(--hf-line-strong)",
          fontFamily: "var(--font-sans)",
        },
      }}
    />
  );
}

function OfflineReplayManager({ onUnauthorized }) {
  useEffect(() => {
    setReplayUnauthorizedHandler(queryClient, onUnauthorized);
    const triggerReplay = () => {
      resumePausedMutationsSafely(queryClient, { onUnauthorized });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        triggerReplay();
      }
    };

    window.addEventListener("online", triggerReplay);
    window.addEventListener("focus", triggerReplay);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("online", triggerReplay);
      window.removeEventListener("focus", triggerReplay);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [onUnauthorized]);

  return null;
}

const App = () => {
  const handleReplayUnauthorized = useCallback(() => {
    toast.error("Session expired. Please sign in again to sync pending changes.");
  }, []);

  return (
    <ThemeProvider>
      <LazyMotion features={loadMotionFeatures}>
        <MotionConfig reducedMotion="user">
          <PersistQueryClientProvider
            client={queryClient}
            persistOptions={{
              persister,
              maxAge: QUERY_CACHE_MAX_AGE_MS,
              buster: "v1",
            }}
            onSuccess={() => {
              resumePausedMutationsSafely(queryClient, {
                onUnauthorized: handleReplayUnauthorized,
              });
            }}
          >
            <AuthProvider>
              <OfflineReplayManager onUnauthorized={handleReplayUnauthorized} />
              <BrowserRouter>
                <ErrorBoundary>
                  <Suspense fallback={<RouteFallback />}>
                    <Routes>
                      <Route element={<PublicLayout />}>
                        <Route path="/" element={<Home />} />
                        <Route
                          path="/login"
                          element={
                            <PublicRoute>
                              <Login />
                            </PublicRoute>
                          }
                        />
                        <Route
                          path="/register"
                          element={
                            <PublicRoute>
                              <Register />
                            </PublicRoute>
                          }
                        />
                        <Route
                          path="/forgot-password"
                          element={
                            <PublicRoute>
                              <ForgotPassword />
                            </PublicRoute>
                          }
                        />
                        <Route
                          path="/reset-password"
                          element={
                            <PublicRoute>
                              <ResetPassword />
                            </PublicRoute>
                          }
                        />
                        <Route path="/privacy" element={<Privacy />} />
                        <Route path="/terms" element={<Terms />} />
                      </Route>

                      <Route path="*" element={<NotFoundRoute />} />

                      <Route element={<ProtectedAppLayout />}>
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/habits" element={<MyHabits />} />
                        <Route path="/calendar" element={<Calendar />} />
                        <Route path="/insights" element={<Insights />} />
                        <Route path="/settings" element={<Settings />} />
                        <Route path="/profile" element={<Profile />} />
                      </Route>

                      <Route
                        path="/overview"
                        element={
                          <ProtectedRoute>
                            <Navigate to="/insights" replace />
                          </ProtectedRoute>
                        }
                      />
                    </Routes>
                  </Suspense>
                </ErrorBoundary>
                <ThemedToaster />
                <Suspense fallback={null}>
                  <CommandPalette />
                </Suspense>
                <SwUpdatePrompt />
                <InstallPrompt />
                <IosInstallGuide />
              </BrowserRouter>
            </AuthProvider>
          </PersistQueryClientProvider>
        </MotionConfig>
      </LazyMotion>
    </ThemeProvider>
  );
};

export default App;
