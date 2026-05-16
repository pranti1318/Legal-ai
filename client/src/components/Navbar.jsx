import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { motion } from "framer-motion";
import {
  Scale,
  Menu,
  X,
  LayoutDashboard,
  LogOut,
  User as UserIcon,
  FileText,
  Calendar,
  Settings,
} from "lucide-react";
import Notifications from "./Notifications";
import ConnectionStatus from "./ConnectionStatus";
import "./Navbar.css";

const Navbar = () => {
  const { theme, toggleTheme } = useTheme();
  const { isAuthenticated, user, logout, loading } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const getDashboardLink = () => {
    if (!user) return "/dashboard";
    switch (user.role) {
      case "admin":
        return "/admin-dashboard";
      case "lawyer":
        return "/lawyer-dashboard";
      default:
        return "/dashboard";
    }
  };

  const getDashboardNavLinks = () => {
    switch (user?.role) {
      case "lawyer":
        return [
          {
            to: "/lawyer-dashboard",
            icon: <LayoutDashboard size={16} />,
            label: "Dashboard",
          },
          {
            to: "/lawyer-appointments",
            icon: <Calendar size={16} />,
            label: "Appointments",
          },
        ];
      case "admin":
        return [
          {
            to: "/admin-dashboard",
            icon: <LayoutDashboard size={16} />,
            label: "Dashboard",
          },
        ];
      default:
        return [
          {
            to: "/dashboard",
            icon: <LayoutDashboard size={16} />,
            label: "Dashboard",
          },
          {
            to: "/documents",
            icon: <FileText size={16} />,
            label: "Documents",
          },
          {
            to: "/appointments",
            icon: <Calendar size={16} />,
            label: "Appointments",
          },
        ];
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const location = useLocation();

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="navbar">
      <div className="navbar-container">
        {/* ── Logo ── */}
        <Link to="/" className="navbar-logo">
          <div className="logo-icon">
            <Scale size={26} />
          </div>
          <span className="logo-text">LegalAI</span>
        </Link>

        {/* ── Centre Nav Links ── */}
        <div className="navbar-links">
          <Link
            to="/"
            className={`nav-link${isActive("/") ? " nav-link--active" : ""}`}
          >
            Home
          </Link>
          <Link
            to="/lawyers"
            className={`nav-link${isActive("/lawyers") ? " nav-link--active" : ""}`}
          >
            Find Lawyers
          </Link>
          <Link
            to="/analyze"
            className={`nav-link${isActive("/analyze") ? " nav-link--active" : ""}`}
          >
            Analyze Document
          </Link>
          <Link
            to="/about"
            className={`nav-link${isActive("/about") ? " nav-link--active" : ""}`}
          >
            About
          </Link>
        </div>

        {/* ── Right-side Actions ── */}
        <div className="navbar-actions">
          {/* Connection status badge */}
          <ConnectionStatus />

          {/* Notification bell (authenticated only) */}
          {isAuthenticated && !loading && <Notifications />}

          {/* Theme toggle */}
          <motion.button
            className="theme-toggle"
            onClick={toggleTheme}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            title="Toggle theme"
          >
            {theme === "dark" ? (
              <span className="icon-sun">☀️</span>
            ) : (
              <span className="icon-moon">🌙</span>
            )}
          </motion.button>

          {/* Authenticated user controls */}
          {isAuthenticated && !loading ? (
            <div className="user-nav-actions">
              {getDashboardNavLinks().map((link, index) => (
                <Link key={index} to={link.to} className="nav-dashboard-link">
                  {link.icon}
                  <span>{link.label}</span>
                </Link>
              ))}
              <div className="user-menu">
                <div className="user-avatar">
                  <UserIcon size={16} />
                </div>
                <span className="user-name">{user?.name || "User"}</span>
                {user?.role && (
                  <span className="user-role-badge">{user.role}</span>
                )}
              </div>
              <button
                className="logout-btn"
                onClick={handleLogout}
                title="Logout"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            /* Guest auth buttons */
            <div className="auth-buttons">
              <Link to="/login" className="btn btn-ghost btn-sm">
                Login
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Get Started
              </Link>
            </div>
          )}

          {/* Hamburger (mobile only) */}
          <button
            className="menu-toggle"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle menu"
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <motion.div
          className="mobile-menu"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
        >
          <Link
            to="/"
            className="mobile-link"
            onClick={() => setMenuOpen(false)}
          >
            Home
          </Link>
          <Link
            to="/lawyers"
            className="mobile-link"
            onClick={() => setMenuOpen(false)}
          >
            Find Lawyers
          </Link>
          <Link
            to="/analyze"
            className="mobile-link"
            onClick={() => setMenuOpen(false)}
          >
            Analyze Document
          </Link>
          <Link
            to="/about"
            className="mobile-link"
            onClick={() => setMenuOpen(false)}
          >
            About
          </Link>

          {isAuthenticated && !loading && (
            <>
              <div className="mobile-divider" />
              {getDashboardNavLinks().map((link, index) => (
                <Link
                  key={index}
                  to={link.to}
                  className="mobile-link mobile-link-dash"
                  onClick={() => setMenuOpen(false)}
                >
                  {link.icon}
                  <span>{link.label}</span>
                </Link>
              ))}
            </>
          )}

          {!isAuthenticated && (
            <div className="mobile-auth">
              <Link
                to="/login"
                className="btn btn-ghost"
                onClick={() => setMenuOpen(false)}
              >
                Login
              </Link>
              <Link
                to="/register"
                className="btn btn-primary"
                onClick={() => setMenuOpen(false)}
              >
                Get Started
              </Link>
            </div>
          )}
        </motion.div>
      )}
    </nav>
  );
};

export default Navbar;
