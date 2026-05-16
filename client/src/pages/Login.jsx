import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Scale, Mail, Lock, Eye, EyeOff, ArrowRight, Zap } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";
import "./Auth.css";

const Login = () => {
  const navigate = useNavigate();
  const { login, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [errors, setErrors] = useState({});

  const validateForm = () => {
    const newErrors = {};

    if (!email) {
      newErrors.email = "Email is required";
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = "Please enter a valid email";
    }

    if (!password) {
      newErrors.password = "Password is required";
    } else if (password.length < 6) {
      newErrors.password = "Password must be at least 6 characters";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    try {
      const user = await login(email, password);
      if (user?.role === "lawyer") {
        navigate("/lawyer-dashboard");
      } else if (user?.role === "admin") {
        navigate("/admin-dashboard");
      } else {
        navigate("/dashboard");
      }
    } catch (error) {
      // Error already shown via toast in AuthContext
    }
  };

  const handleDemoLogin = async () => {
    try {
      const user = await login("demo@legalai.com", "demo123");
      toast.success("Logged in as demo user");
      if (user?.role === "lawyer") {
        navigate("/lawyer-dashboard");
      } else {
        navigate("/dashboard");
      }
    } catch {
      toast.error("Demo login failed. Please try again.", {
        id: "demo-login-failed",
      });
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-card">
          <div className="auth-header">
            <Link to="/" className="auth-logo">
              <Scale />
            </Link>
            <h1>Welcome Back</h1>
            <p>Sign in to continue to your dashboard</p>
          </div>

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            <div className="form-group">
              <label htmlFor="email">Email Address</label>
              <div className={`input-wrapper ${errors.email ? "error" : ""}`}>
                <input
                  type="email"
                  id="email"
                  className="form-control"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors({ ...errors, email: "" });
                  }}
                  disabled={loading}
                  autoComplete="email"
                />
                <Mail size={18} className="input-icon" />
              </div>
              {errors.email && (
                <span className="input-error">{errors.email}</span>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <div
                className={`input-wrapper ${errors.password ? "error" : ""}`}
              >
                <input
                  type={showPassword ? "text" : "password"}
                  id="password"
                  className="form-control"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors({ ...errors, password: "" });
                  }}
                  disabled={loading}
                  autoComplete="current-password"
                />
                <Lock size={18} className="input-icon" />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.password && (
                <span className="input-error">{errors.password}</span>
              )}
            </div>

            <div className="form-options">
              <label className="checkbox-wrapper">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  disabled={loading}
                />
                <span>Remember me</span>
              </label>
              <Link to="/forgot-password" className="forgot-link">
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              className={`btn-auth ${loading ? "loading" : ""}`}
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spinner"></span>
                  Signing in...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          <div className="auth-divider">
            <span>or</span>
          </div>

          <button
            onClick={handleDemoLogin}
            className="btn-demo"
            disabled={loading}
          >
            <Zap size={18} />
            Try Demo Account
          </button>

          <div className="auth-footer">
            <p>
              Don't have an account? <Link to="/register">Create one now</Link>
            </p>
          </div>
        </div>

        <div className="auth-visual">
          <div className="visual-content">
            <h2>AI-Powered Legal Analysis</h2>
            <p>
              Upload documents, get instant insights, and connect with verified
              lawyers - all in one platform.
            </p>
            <div className="visual-features">
              <div className="visual-feature">
                <span className="check">✓</span>
                Instant document analysis
              </div>
              <div className="visual-feature">
                <span className="check">✓</span>
                500+ verified lawyers
              </div>
              <div className="visual-feature">
                <span className="check">✓</span>
                Secure & confidential
              </div>
              <div className="visual-feature">
                <span className="check">✓</span>
                24/7 AI support
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
