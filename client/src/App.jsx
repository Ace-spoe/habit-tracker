import { Suspense, lazy, useCallback, useEffect } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { MotionConfig } from "framer-motion";
import { Toaster, toast } from "sonner";
import { AuthProvider } from "./context/AuthContext";
import {
  QUERY_CACHE_MAX_AGE_MS,
  queryClient,
  resumePausedMutationsSafely,
  setReplayUnauthorizedHandler,
} from "./lib/queryClient";
import { createIDBPersister } from "./lib/queryPersister";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicRoute from "./components/PublicRoute";
import Nav from "./components/Nav";
import ErrorBoundary from "./components/ErrorBoundary";
import SwUpdatePrompt from "./components/pwa/SwUpdatePrompt";
import InstallPrompt from "./components/pwa/InstallPrompt";
import IosInstallGuide from "./components/pwa/IosInstallGuide";

const Home = lazy(() => import("./pages/Home"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Overview = lazy(() => import("./pages/Overview"));
const Profile = lazy(() => import("./pages/Profile"));
const NotFound = lazy(() => import("./pages/NotFound"));

const persister = createIDBPersister();

const RouteFallback = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="w-8 h-8 border-3 border-teal-400 border-t-transparent rounded-full animate-spin" />
  </div>
);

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
          <Nav />
          <ErrorBoundary>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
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
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <Dashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/overview"
                  element={
                    <ProtectedRoute>
                      <Overview />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <Profile />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
          <Toaster richColors position="bottom-right" />
          <SwUpdatePrompt />
          <InstallPrompt />
          <IosInstallGuide />
        </BrowserRouter>
      </AuthProvider>
    </PersistQueryClientProvider>
    </MotionConfig>
  );
};

export default App;
