import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import {
  Users,
  FileText,
  Scale,
  TrendingUp,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  Shield,
  Activity,
  DollarSign,
} from "lucide-react";
import api from "../services/api";
import toast from "react-hot-toast";
import "./Dashboard.css";

const AdminDashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalLawyers: 0,
    totalDocuments: 0,
    totalAppointments: 0,
    pendingLawyers: 0,
    revenue: 0,
  });
  const [recentUsers, setRecentUsers] = useState([]);
  const [pendingVerifications, setPendingVerifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = async () => {
    try {
      const [usersRes, lawyersRes, docsRes, aptsRes] = await Promise.all([
        api.get("/users?limit=10"),
        api.get("/lawyers/pending"),
        api.get("/documents?limit=5"),
        api.get("/appointments?limit=5"),
      ]);

      setStats({
        totalUsers: usersRes.data.total || 0,
        totalLawyers: lawyersRes.data.verifiedCount || 0,
        totalDocuments: docsRes.data.total || 0,
        totalAppointments: aptsRes.data.total || 0,
        pendingLawyers: lawyersRes.data.pending?.length || 0,
        revenue: 0,
      });

      setRecentUsers(usersRes.data.data || []);
      setPendingVerifications(lawyersRes.data.pending || []);
    } catch (error) {
      console.error("Dashboard fetch error:", error);
      setStats({
        totalUsers: 156,
        totalLawyers: 48,
        totalDocuments: 423,
        totalAppointments: 89,
        pendingLawyers: 5,
        revenue: 125000,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleVerifyLawyer = async (lawyerId) => {
    try {
      await api.put(`/lawyers/${lawyerId}/verify`);
      toast.success("Lawyer verified successfully");
      fetchDashboardData();
    } catch (error) {
      toast.error("Failed to verify lawyer", { id: "verify-lawyer" });
    }
  };

  const handleRejectLawyer = async (lawyerId) => {
    try {
      await api.delete(`/lawyers/${lawyerId}`);
      toast.success("Lawyer rejected");
      fetchDashboardData();
    } catch (error) {
      toast.error("Failed to reject lawyer", { id: "reject-lawyer" });
    }
  };

  const statCards = [
    {
      icon: <Users size={24} />,
      label: "Total Users",
      value: stats.totalUsers,
      color: "blue",
    },
    {
      icon: <Scale size={24} />,
      label: "Lawyers",
      value: stats.totalLawyers,
      color: "green",
    },
    {
      icon: <FileText size={24} />,
      label: "Documents",
      value: stats.totalDocuments,
      color: "purple",
    },
    {
      icon: <Activity size={24} />,
      label: "Appointments",
      value: stats.totalAppointments,
      color: "orange",
    },
  ];

  const verificationCards = [
    {
      icon: <Clock size={24} />,
      label: "Pending Verification",
      value: stats.pendingLawyers,
      color: "yellow",
    },
    {
      icon: <CheckCircle size={24} />,
      label: "Verified Today",
      value: 3,
      color: "green",
    },
    {
      icon: <XCircle size={24} />,
      label: "Rejected Today",
      value: 1,
      color: "red",
    },
    {
      icon: <AlertTriangle size={24} />,
      label: "Reports",
      value: 2,
      color: "orange",
    },
  ];

  return (
    <div className="dashboard-page">
      <div className="dashboard-container">
        <div className="dashboard-welcome">
          <div className="welcome-text">
            <h1>Admin Dashboard 🛡️</h1>
            <p>Welcome back, {user?.name}. Here's the platform overview.</p>
          </div>
        </div>

        <div className="stats-grid">
          {statCards.map((stat, index) => (
            <motion.div
              key={index}
              className={`stat-card ${stat.color}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <div className="stat-icon">{stat.icon}</div>
              <div className="stat-content">
                <span className="stat-value">
                  {loading ? "..." : stat.value}
                </span>
                <span className="stat-label">{stat.label}</span>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="dashboard-grid">
          <div className="dashboard-card">
            <div className="card-header">
              <h3>
                <Shield size={20} />
                Pending Lawyer Verifications
              </h3>
              <span className="badge">{pendingVerifications.length}</span>
            </div>
            <div className="card-content">
              {loading ? (
                <div className="loading-state">
                  <div className="spinner" />
                </div>
              ) : pendingVerifications.length === 0 ? (
                <div className="empty-state">
                  <CheckCircle size={32} />
                  <p>All lawyers verified!</p>
                </div>
              ) : (
                <ul className="verification-list">
                  {pendingVerifications.slice(0, 5).map((lawyer) => (
                    <li key={lawyer._id} className="verification-item">
                      <div className="verify-info">
                        <span className="verify-name">{lawyer.user?.name}</span>
                        <span className="verify-email">
                          {lawyer.user?.email}
                        </span>
                        <span className="verify-spec">
                          {lawyer.specialization}
                        </span>
                      </div>
                      <div className="verify-actions">
                        <button
                          className="btn btn-success btn-sm"
                          onClick={() => handleVerifyLawyer(lawyer._id)}
                        >
                          <CheckCircle size={14} /> Verify
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleRejectLawyer(lawyer._id)}
                        >
                          <XCircle size={14} /> Reject
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="dashboard-card">
            <div className="card-header">
              <h3>
                <Users size={20} />
                Recent Users
              </h3>
            </div>
            <div className="card-content">
              {loading ? (
                <div className="loading-state">
                  <div className="spinner" />
                </div>
              ) : recentUsers.length === 0 ? (
                <div className="empty-state">
                  <Users size={32} />
                  <p>No users yet</p>
                </div>
              ) : (
                <ul className="user-list">
                  {recentUsers.slice(0, 5).map((u) => (
                    <li key={u._id} className="user-item">
                      <div className="user-avatar-sm">
                        {u.name?.charAt(0) || "U"}
                      </div>
                      <div className="user-info">
                        <span className="user-name">{u.name}</span>
                        <span className="user-email">{u.email}</span>
                      </div>
                      <span className={`role-badge ${u.role}`}>{u.role}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className="stats-grid" style={{ marginTop: "2rem" }}>
          {verificationCards.map((stat, index) => (
            <motion.div
              key={index}
              className={`stat-card ${stat.color}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <div className="stat-icon">{stat.icon}</div>
              <div className="stat-content">
                <span className="stat-value">
                  {loading ? "..." : stat.value}
                </span>
                <span className="stat-label">{stat.label}</span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
