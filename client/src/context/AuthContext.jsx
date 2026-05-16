import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import api from "../services/api";
import toast from "react-hot-toast";

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const checkAuth = useCallback(async () => {
    const token = localStorage.getItem("legalai_token");
    if (token) {
      api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
      try {
        const response = await api.get("/auth/me");
        if (response.data.success) {
          setUserData(response.data.data);
          setIsAuthenticated(true);
        } else {
          localStorage.removeItem("legalai_token");
          localStorage.removeItem("legalai_user");
          delete api.defaults.headers.common["Authorization"];
        }
      } catch {
        localStorage.removeItem("legalai_token");
        localStorage.removeItem("legalai_user");
        delete api.defaults.headers.common["Authorization"];
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = async (email, password) => {
    setLoading(true);
    try {
      const response = await api.post("/auth/login", { email, password });
      if (response.data.success) {
        const { token, user } = response.data;
        localStorage.setItem("legalai_token", token);
        localStorage.setItem("legalai_user", JSON.stringify(user));
        api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
        setUserData(user);
        setIsAuthenticated(true);
        toast.success("Welcome back!");
        return user;
      } else {
        throw new Error(response.data.message || "Login failed");
      }
    } catch (error) {
      console.error("Login error:", error);
      const errorMsg =
        error.response?.data?.message ||
        error.response?.data?.errors?.[0]?.msg ||
        error.message ||
        "Login failed";
      toast.error(errorMsg, { id: "login-error" });
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const register = async (name, email, password, role = "user") => {
    setLoading(true);
    try {
      const response = await api.post("/auth/register", {
        name,
        email,
        password,
        role,
      });
      if (response.data.success) {
        const { token, user } = response.data;
        localStorage.setItem("legalai_token", token);
        localStorage.setItem("legalai_user", JSON.stringify(user));
        api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
        setUserData(user);
        setIsAuthenticated(true);
        toast.success("Account created successfully!");
        return user;
      } else {
        throw new Error(response.data.message || "Registration failed");
      }
    } catch (error) {
      console.error("Register error:", error);
      const errorMsg =
        error.response?.data?.message ||
        error.response?.data?.errors?.[0]?.msg ||
        error.message ||
        "Registration failed";
      toast.error(errorMsg, { id: "register-error" });
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Ignore logout errors
    } finally {
      localStorage.removeItem("legalai_token");
      localStorage.removeItem("legalai_user");
      delete api.defaults.headers.common["Authorization"];
      setUserData(null);
      setIsAuthenticated(false);
      toast.success("Logged out successfully");
    }
  };

  const updateUser = (updates) => {
    const updatedUser = { ...userData, ...updates };
    setUserData(updatedUser);
    localStorage.setItem("legalai_user", JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user: userData,
        loading,
        isAuthenticated,
        login,
        register,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
