import { createContext, useContext, useState, useEffect } from "react";
import { apiClient, setUnauthorizedHandler } from "../lib/apiClient";
import { queryClient } from "../lib/queryClient";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const login = (userData) => setUser(userData);
  const logout = () => {
    setUser(null);
    queryClient.clear();
  };
  const updateUser = (updates) =>
    setUser((prev) => {
      if (!prev) return prev;
      if (updates && ("url" in updates || "public_id" in updates)) {
        return { ...prev, profilePicture: updates };
      }
      return { ...prev, ...updates };
    });

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      queryClient.clear();
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    let active = true;
    const checkAuth = async () => {
      try {
        const data = await apiClient.get("/api/v1/auth/me");
        if (active) {
          setUser(data.userData);
        }
      } catch (error) {
        if (active && error?.code === "NETWORK_ERROR") {
          setErr("Unable to Connect to the Internet");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    checkAuth();
    return () => {
      active = false;
    };
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUser, err, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
