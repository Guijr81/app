import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useState, useEffect, createContext, useContext, useCallback, useMemo } from "react";
import axios from "axios";
import { Toaster } from "./components/ui/sonner";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import AcquiredAssetsPage from "./pages/AcquiredAssetsPage";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

// Custom hook for authentication logic
const useAuthState = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(() => sessionStorage.getItem("token"));

  const checkAuth = useCallback(async () => {
    const savedToken = sessionStorage.getItem("token");
    if (!savedToken) {
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get(`${API}/auth/me`, {
        headers: { Authorization: `Bearer ${savedToken}` },
        withCredentials: true,
      });
      setUser(response.data);
      setToken(savedToken);
    } catch (err) {
      console.error("Auth check failed:", err);
      sessionStorage.removeItem("token");
      setUser(null);
      setToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = useCallback(async (email, password) => {
    const response = await axios.post(
      `${API}/auth/login`,
      { email, password },
      { withCredentials: true }
    );
    const { token: newToken, user: userData } = response.data;
    sessionStorage.setItem("token", newToken);
    setToken(newToken);
    setUser(userData);
    return userData;
  }, []);

  const register = useCallback(async (data) => {
    const response = await axios.post(`${API}/auth/register`, data, {
      withCredentials: true,
    });
    const { token: newToken, user: userData } = response.data;
    sessionStorage.setItem("token", newToken);
    setToken(newToken);
    setUser(userData);
    return userData;
  }, []);

  const logout = useCallback(async () => {
    try {
      await axios.post(`${API}/auth/logout`, {}, { withCredentials: true });
    } catch (err) {
      console.error("Logout error:", err);
    }
    sessionStorage.removeItem("token");
    setToken(null);
    setUser(null);
  }, []);

  const updateBalance = useCallback((newBalance) => {
    setUser((prev) => (prev ? { ...prev, balance: newBalance } : null));
  }, []);

  return {
    user,
    token,
    loading,
    login,
    register,
    logout,
    updateBalance,
    isAuthenticated: !!user,
  };
};

// Auth Provider Component
const AuthProvider = ({ children }) => {
  const auth = useAuthState();
  const contextValue = useMemo(() => auth, [auth]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

// Protected Route Component
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();
  const redirectState = useMemo(() => ({ from: location }), [location]);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#050B14]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-[#48CAE4] border-t-transparent rounded-full animate-spin"></div>
          <span className="text-[#94A3B8]">Carregando...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={redirectState} replace />;
  }

  return children;
};

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ativos-adquiridos"
            element={
              <ProtectedRoute>
                <AcquiredAssetsPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Toaster position="top-right" />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;

export { API, BACKEND_URL };
