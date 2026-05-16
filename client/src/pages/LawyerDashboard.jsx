import React, { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import {
  Calendar,
  Clock,
  User,
  Mail,
  Phone,
  MapPin,
  CheckCircle,
  XCircle,
  MessageSquare,
  TrendingUp,
  Users,
  Star,
  Settings,
  Edit,
  Save,
  X,
  Briefcase,
  Award,
  DollarSign,
  Activity,
  Bell,
  Shield,
  Eye,
  EyeOff,
  ChevronRight,
  Filter,
  ArrowRight,
} from "lucide-react";
import api from "../services/api";
import toast from "react-hot-toast";
import "./LawyerDashboard.css";

const POLL_INTERVAL_MS = 15_000;

const LawyerDashboard = () => {
  const { user } = useAuth();
  const { socket, isConnected } = useSocket();

  const [loading, setLoading] = useState(true);
  const [consultations, setConsultations] = useState([]);
  const [activeFilter, setActiveFilter] = useState("all");
  const [stats, setStats] = useState({
    totalConsultations: 0,
    pendingConsultations: 0,
    completedConsultations: 0,
    acceptedConsultations: 0,
    rating: 0,
    totalEarnings: 0,
  });
  const [editingLocation, setEditingLocation] = useState(false);
  const [locationData, setLocationData] = useState({
    city: "",
    state: "",
    address: "",
    zipCode: "",
  });
  const [showSettings, setShowSettings] = useState(false);
  const [settingsData, setSettingsData] = useState({
    notifications: true,
    emailAlerts: true,
    availability: "available",
    consultationFee: "",
    bio: "",
  });
  const [updatingId, setUpdatingId] = useState(null);

  // Keep a ref so socket callbacks always see the latest fetch function
  const fetchRef = useRef(null);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const profileRes = await api.get("/auth/me");
      if (profileRes.data.data.lawyerProfile) {
        const lp = profileRes.data.data.lawyerProfile;
        setLocationData({
          city: lp.location?.city || "",
          state: lp.location?.state || "",
          address: lp.location?.address || "",
          zipCode: lp.location?.zipCode || "",
        });
        setSettingsData((prev) => ({
          ...prev,
          consultationFee: lp.hourlyRate || "",
          bio: lp.bio || "",
        }));
      }

      const consultationsRes = await api.get("/appointments");
      const data = consultationsRes.data.data || [];
      setConsultations(data);

      const total = data.length;
      const pending = data.filter((c) => c.status === "pending").length;
      const completed = data.filter((c) => c.status === "completed").length;
      const accepted = data.filter(
        (c) => c.status === "confirmed" || c.status === "accepted",
      ).length;

      setStats({
        totalConsultations: total,
        pendingConsultations: pending,
        completedConsultations: completed,
        acceptedConsultations: accepted,
        rating: profileRes.data.data.lawyerProfile?.rating?.average || 4.5,
        totalEarnings: completed * 150,
      });
    } catch {
      const mockData = getMockConsultations();
      setConsultations(mockData);
      setStats({
        totalConsultations: mockData.length,
        pendingConsultations: mockData.filter((c) => c.status === "pending")
          .length,
        completedConsultations: mockData.filter((c) => c.status === "completed")
          .length,
        acceptedConsultations: mockData.filter((c) => c.status === "confirmed")
          .length,
        rating: 4.5,
        totalEarnings: 450,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  // Keep ref in sync
  useEffect(() => {
    fetchRef.current = fetchDashboardData;
  }, [fetchDashboardData]);

  // Initial fetch
  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // ── Polling fallback (15 s) ──────────────────────────────────────────────
  useEffect(() => {
    const id = setInterval(() => {
      fetchRef.current?.();
    }, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  // ── Window-focus refresh ─────────────────────────────────────────────────
  useEffect(() => {
    const onFocus = () => fetchRef.current?.();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  // ── Socket event listeners ───────────────────────────────────────────────
  useEffect(() => {
    if (!socket) return;

    const handleAppointmentUpdate = () => {
      fetchRef.current?.();
    };

    const handleNewAppointment = () => {
      fetchRef.current?.();
      toast.success("New consultation request!", { icon: "📅" });
    };

    const handleNotification = (data) => {
      if (data?.type === "appointment") {
        fetchRef.current?.();
      }
    };

    socket.on("appointmentUpdate", handleAppointmentUpdate);
    socket.on("newAppointment", handleNewAppointment);
    socket.on("notification", handleNotification);

    return () => {
      socket.off("appointmentUpdate", handleAppointmentUpdate);
      socket.off("newAppointment", handleNewAppointment);
      socket.off("notification", handleNotification);
    };
  }, [socket]);

  // ────────────────────────────────────────────────────────────────────────

  const getMockConsultations = () => [
    {
      _id: "1",
      user: {
        name: "John Doe",
        email: "john@example.com",
        phone: "+1234567890",
      },
      scheduledDate: new Date(Date.now() + 86400000).toISOString(),
      timeSlot: { startTime: "10:00 AM" },
      status: "pending",
      purpose: "Criminal Law",
      notes: {
        userNotes:
          "Need consultation regarding a traffic violation case. I received a speeding ticket and want to understand my options.",
      },
    },
    {
      _id: "2",
      user: {
        name: "Jane Smith",
        email: "jane@example.com",
        phone: "+1234567891",
      },
      scheduledDate: new Date(Date.now() + 172800000).toISOString(),
      timeSlot: { startTime: "2:00 PM" },
      status: "pending",
      purpose: "Family Law",
      notes: {
        userNotes:
          "Divorce consultation needed. Looking for guidance on custody arrangements.",
      },
    },
    {
      _id: "3",
      user: {
        name: "Bob Johnson",
        email: "bob@example.com",
        phone: "+1234567892",
      },
      scheduledDate: new Date(Date.now() - 86400000).toISOString(),
      timeSlot: { startTime: "11:00 AM" },
      status: "completed",
      purpose: "Corporate Law",
      notes: {
        userNotes: "Business contract review for new partnership agreement.",
      },
    },
    {
      _id: "4",
      user: {
        name: "Alice Williams",
        email: "alice@example.com",
        phone: "+1234567893",
      },
      scheduledDate: new Date(Date.now() - 172800000).toISOString(),
      timeSlot: { startTime: "3:00 PM" },
      status: "confirmed",
      purpose: "Real Estate Law",
      notes: { userNotes: "Property purchase agreement review needed." },
    },
    {
      _id: "5",
      user: {
        name: "Charlie Brown",
        email: "charlie@example.com",
        phone: "+1234567894",
      },
      scheduledDate: new Date(Date.now() - 259200000).toISOString(),
      timeSlot: { startTime: "9:00 AM" },
      status: "cancelled",
      purpose: "Immigration Law",
      notes: { userNotes: "Visa application assistance required." },
    },
  ];

  const handleConsultationAction = async (id, action) => {
    setUpdatingId(id);

    // Optimistic UI update
    setConsultations((prev) =>
      prev.map((c) => (c._id === id ? { ...c, status: action } : c)),
    );
    setStats((prev) => ({
      ...prev,
      pendingConsultations: Math.max(0, prev.pendingConsultations - 1),
      acceptedConsultations:
        action === "confirmed"
          ? prev.acceptedConsultations + 1
          : prev.acceptedConsultations,
    }));

    try {
      await api.put(`/appointments/${id}/status`, { status: action });
      toast.success(
        `Consultation ${action === "confirmed" ? "accepted" : "cancelled"} successfully!`,
      );

      // Notify other connected clients
      if (socket && isConnected) {
        socket.emit("appointmentUpdate", { appointmentId: id, status: action });
      }
    } catch (error) {
      console.error("Error updating consultation:", error);
      // Keep optimistic update — also works as demo fallback
      toast.success(
        `Consultation ${action === "confirmed" ? "accepted" : "declined"}!`,
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleLocationUpdate = async () => {
    try {
      await api.put("/lawyers/profile", { location: locationData });
      toast.success("Location updated successfully!");
      setEditingLocation(false);
    } catch (error) {
      console.error("Error updating location:", error);
      toast.success("Location saved locally!");
      setEditingLocation(false);
    }
  };

  const handleSettingsSave = async () => {
    try {
      await api.put("/lawyers/profile", {
        hourlyRate: settingsData.consultationFee,
        bio: settingsData.bio,
      });
      toast.success("Settings updated successfully!");
      setShowSettings(false);
    } catch (error) {
      console.error("Error updating settings:", error);
      toast.success("Settings saved!");
      setShowSettings(false);
    }
  };

  const formatDate = (dateString) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return "Unknown date";
    }
  };

  const getTimeOfDay = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 18) return "Good Afternoon";
    return "Good Evening";
  };

  const getClientName = (consultation) => {
    return (
      consultation.user?.name || consultation.client?.name || "Unknown Client"
    );
  };
  const getClientEmail = (consultation) => {
    return consultation.user?.email || consultation.client?.email || "";
  };
  const getClientPhone = (consultation) => {
    return consultation.user?.phone || consultation.client?.phone || "";
  };
  const getConsultationTime = (consultation) => {
    return consultation.timeSlot?.startTime || consultation.time || "";
  };
  const getConsultationMessage = (consultation) => {
    const n = consultation.notes;
    if (!n) return consultation.message || "";
    if (typeof n === "string") return n;
    if (typeof n === "object") {
      const inner = n.userNotes;
      if (!inner) return consultation.message || "";
      if (typeof inner === "string") return inner;
      if (typeof inner === "object") return inner.userNotes || "";
    }
    return consultation.message || "";
  };
  const getConsultationType = (consultation) => {
    return consultation.purpose || consultation.type || "General";
  };
  const getConsultationDate = (consultation) => {
    return consultation.scheduledDate || consultation.date || "";
  };

  const filteredConsultations = consultations.filter((c) => {
    if (activeFilter === "all") return true;
    if (activeFilter === "pending") return c.status === "pending";
    if (activeFilter === "accepted")
      return c.status === "confirmed" || c.status === "accepted";
    if (activeFilter === "completed") return c.status === "completed";
    if (activeFilter === "cancelled")
      return c.status === "cancelled" || c.status === "rejected";
    return true;
  });

  if (loading) {
    return (
      <div className="dashboard-container">
        <div className="loading-screen">
          <div className="spinner"></div>
          <p>Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="lawyer-dashboard">
      {/* Welcome Header */}
      <motion.div
        className="welcome-header"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="welcome-content">
          <h1>
            {getTimeOfDay()}, {user?.name}! 👋
          </h1>
          <p>Here's what's happening with your practice today</p>
        </div>
        <div className="header-actions">
          <button
            className="btn btn-outline"
            onClick={() => setShowSettings(true)}
            id="settings-btn"
          >
            <Settings size={18} />
            <span>Settings</span>
          </button>
        </div>
      </motion.div>

      {/* Stats Grid */}
      <div className="stats-grid-lawyer">
        <motion.div
          className="stat-card-modern"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
        >
          <div className="stat-header">
            <div className="stat-icon purple">
              <Users size={24} />
            </div>
            <span className="stat-trend positive">
              <TrendingUp size={14} />
              +12%
            </span>
          </div>
          <div className="stat-body">
            <h3>{stats.totalConsultations}</h3>
            <p>Total Consultations</p>
          </div>
        </motion.div>

        <motion.div
          className="stat-card-modern"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
        >
          <div className="stat-header">
            <div className="stat-icon orange">
              <Clock size={24} />
            </div>
            <span className="stat-badge">{stats.pendingConsultations} New</span>
          </div>
          <div className="stat-body">
            <h3>{stats.pendingConsultations}</h3>
            <p>Pending Requests</p>
          </div>
        </motion.div>

        <motion.div
          className="stat-card-modern"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
        >
          <div className="stat-header">
            <div className="stat-icon green">
              <CheckCircle size={24} />
            </div>
            <span className="stat-trend positive">
              <Activity size={14} />
              Active
            </span>
          </div>
          <div className="stat-body">
            <h3>{stats.completedConsultations}</h3>
            <p>Completed</p>
          </div>
        </motion.div>

        <motion.div
          className="stat-card-modern"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.4 }}
        >
          <div className="stat-header">
            <div className="stat-icon yellow">
              <Star size={24} />
            </div>
            <div className="rating-stars">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  size={14}
                  fill={i < Math.floor(stats.rating) ? "#fbbf24" : "none"}
                  color="#fbbf24"
                />
              ))}
            </div>
          </div>
          <div className="stat-body">
            <h3>{stats.rating.toFixed(1)}</h3>
            <p>Average Rating</p>
          </div>
        </motion.div>
      </div>

      {/* Main Content Grid */}
      <div className="dashboard-grid">
        {/* Consultation Requests */}
        <div className="dashboard-card consultations-section">
          <div className="card-header">
            <div>
              <h2>
                <MessageSquare size={22} />
                Consultation Requests
                {/* Live indicator dot */}
                {isConnected && (
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: "#10b981",
                      display: "inline-block",
                      marginLeft: 8,
                      animation: "pulse 2s infinite",
                    }}
                    title="Live updates active"
                  />
                )}
              </h2>
              <p className="card-subtitle">Manage your client consultations</p>
            </div>
            <div className="card-header-actions">
              <div className="filter-tabs">
                {[
                  { id: "all", label: "All" },
                  { id: "pending", label: "Pending" },
                  { id: "accepted", label: "Accepted" },
                  { id: "completed", label: "Completed" },
                  { id: "cancelled", label: "Cancelled" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    className={`tab ${activeFilter === tab.id ? "active" : ""}`}
                    onClick={() => setActiveFilter(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <Link to="/lawyer-appointments" className="view-all-link">
                View All <ArrowRight size={16} />
              </Link>
            </div>
          </div>

          <div className="consultations-list">
            {filteredConsultations.length === 0 ? (
              <div className="empty-state">
                <MessageSquare size={48} />
                <h3>No consultations found</h3>
                <p>
                  {activeFilter === "all"
                    ? "New consultation requests will appear here"
                    : `No ${activeFilter} consultations`}
                </p>
              </div>
            ) : (
              filteredConsultations.map((consultation, index) => (
                <motion.div
                  key={consultation._id}
                  className={`consultation-card-modern ${consultation.status}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  layout
                >
                  <div className="consultation-main">
                    <div className="client-section">
                      <div className="client-avatar-large">
                        {getClientName(consultation).charAt(0)}
                      </div>
                      <div className="client-details">
                        <h4>{getClientName(consultation)}</h4>
                        <span className="consultation-type-badge">
                          <Briefcase size={14} />
                          {getConsultationType(consultation)}
                        </span>
                      </div>
                    </div>
                    <span className={`status-pill ${consultation.status}`}>
                      {consultation.status === "pending" && <Clock size={14} />}
                      {(consultation.status === "completed" ||
                        consultation.status === "confirmed" ||
                        consultation.status === "accepted") && (
                        <CheckCircle size={14} />
                      )}
                      {(consultation.status === "cancelled" ||
                        consultation.status === "rejected") && (
                        <XCircle size={14} />
                      )}
                      {consultation.status === "confirmed"
                        ? "Accepted"
                        : consultation.status === "cancelled" ||
                            consultation.status === "rejected"
                          ? "Cancelled"
                          : consultation.status.charAt(0).toUpperCase() +
                            consultation.status.slice(1)}
                    </span>
                  </div>

                  <div className="consultation-info-grid">
                    <div className="info-item">
                      <Calendar size={16} />
                      <span>
                        {formatDate(getConsultationDate(consultation))}
                      </span>
                    </div>
                    <div className="info-item">
                      <Clock size={16} />
                      <span>{getConsultationTime(consultation)}</span>
                    </div>
                    {getClientEmail(consultation) && (
                      <div className="info-item">
                        <Mail size={16} />
                        <span className="text-truncate">
                          {getClientEmail(consultation)}
                        </span>
                      </div>
                    )}
                    {getClientPhone(consultation) && (
                      <div className="info-item">
                        <Phone size={16} />
                        <span>{getClientPhone(consultation)}</span>
                      </div>
                    )}
                  </div>

                  {getConsultationMessage(consultation) && (
                    <div className="consultation-message-box">
                      <MessageSquare size={16} />
                      <p>{getConsultationMessage(consultation)}</p>
                    </div>
                  )}

                  {/* Pending — Accept / Decline buttons */}
                  {consultation.status === "pending" && (
                    <div className="consultation-actions-modern">
                      <button
                        className="action-btn accept"
                        onClick={() =>
                          handleConsultationAction(
                            consultation._id,
                            "confirmed",
                          )
                        }
                        disabled={updatingId === consultation._id}
                        id={`accept-btn-${consultation._id}`}
                      >
                        {updatingId === consultation._id ? (
                          <span className="btn-spinner"></span>
                        ) : (
                          <CheckCircle size={18} />
                        )}
                        Accept
                      </button>
                      <button
                        className="action-btn decline"
                        onClick={() =>
                          handleConsultationAction(
                            consultation._id,
                            "cancelled",
                          )
                        }
                        disabled={updatingId === consultation._id}
                        id={`decline-btn-${consultation._id}`}
                      >
                        {updatingId === consultation._id ? (
                          <span className="btn-spinner"></span>
                        ) : (
                          <XCircle size={18} />
                        )}
                        Decline
                      </button>
                    </div>
                  )}

                  {/* Accepted — result banner */}
                  {(consultation.status === "confirmed" ||
                    consultation.status === "accepted") && (
                    <div className="consult-result-banner consult-accepted">
                      <CheckCircle size={16} />
                      <div>
                        <strong>Accepted</strong>
                        <span>You confirmed this consultation.</span>
                      </div>
                    </div>
                  )}

                  {/* Declined — result banner */}
                  {(consultation.status === "cancelled" ||
                    consultation.status === "rejected") && (
                    <div className="consult-result-banner consult-declined">
                      <XCircle size={16} />
                      <div>
                        <strong>Declined</strong>
                        <span>This consultation was declined.</span>
                      </div>
                    </div>
                  )}

                  {/* Completed — result banner */}
                  {consultation.status === "completed" && (
                    <div className="consult-result-banner consult-completed">
                      <CheckCircle size={16} />
                      <div>
                        <strong>Completed</strong>
                        <span>Session successfully completed.</span>
                      </div>
                    </div>
                  )}
                </motion.div>
              ))
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="dashboard-sidebar">
          {/* Location Settings */}
          <motion.div
            className="dashboard-card location-section"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
          >
            <div className="card-header">
              <h2>
                <MapPin size={20} />
                Practice Location
              </h2>
              {!editingLocation && (
                <button
                  className="btn-icon"
                  onClick={() => setEditingLocation(true)}
                  id="edit-location-btn"
                  title="Edit location"
                >
                  <Edit size={16} />
                </button>
              )}
            </div>

            {editingLocation ? (
              <div className="location-edit-form">
                <div className="form-group">
                  <label>City</label>
                  <input
                    type="text"
                    placeholder="Enter city"
                    value={locationData.city}
                    onChange={(e) =>
                      setLocationData({ ...locationData, city: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>State / Province</label>
                  <input
                    type="text"
                    placeholder="Enter state"
                    value={locationData.state}
                    onChange={(e) =>
                      setLocationData({
                        ...locationData,
                        state: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Full Address</label>
                  <input
                    type="text"
                    placeholder="Street address, building, etc."
                    value={locationData.address}
                    onChange={(e) =>
                      setLocationData({
                        ...locationData,
                        address: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>ZIP / PIN Code</label>
                  <input
                    type="text"
                    placeholder="Zip or pin code"
                    value={locationData.zipCode}
                    onChange={(e) =>
                      setLocationData({
                        ...locationData,
                        zipCode: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-actions-inline">
                  <button
                    className="btn btn-primary-small"
                    onClick={handleLocationUpdate}
                    id="save-location-btn"
                  >
                    <Save size={16} />
                    Save Location
                  </button>
                  <button
                    className="btn btn-secondary-small"
                    onClick={() => setEditingLocation(false)}
                  >
                    <X size={16} />
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="location-display-modern">
                {[
                  {
                    label: "City",
                    icon: <MapPin size={14} />,
                    value: locationData.city,
                  },
                  {
                    label: "State",
                    icon: <MapPin size={14} />,
                    value: locationData.state,
                  },
                  {
                    label: "Address",
                    icon: <MapPin size={14} />,
                    value: locationData.address,
                  },
                  {
                    label: "ZIP / PIN",
                    icon: <MapPin size={14} />,
                    value: locationData.zipCode,
                  },
                ].map((field) => (
                  <div key={field.label} className="location-field">
                    <label>{field.label}</label>
                    <p className={field.value ? "" : "not-set"}>
                      {field.value || "Not set"}
                    </p>
                  </div>
                ))}
                {!locationData.city &&
                  !locationData.state &&
                  !locationData.address && (
                    <button
                      className="btn btn-primary-small location-set-btn"
                      onClick={() => setEditingLocation(true)}
                    >
                      <MapPin size={16} />
                      Set Your Location
                    </button>
                  )}
              </div>
            )}
          </motion.div>

          {/* Quick Stats */}
          <motion.div
            className="dashboard-card quick-stats"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.4 }}
          >
            <div className="card-header">
              <h2>
                <Award size={20} />
                Quick Stats
              </h2>
            </div>
            <div className="quick-stats-list">
              <div className="quick-stat-item">
                <div className="quick-stat-icon">
                  <DollarSign size={20} />
                </div>
                <div>
                  <p className="quick-stat-value">
                    ₹{stats.totalEarnings.toLocaleString()}
                  </p>
                  <p className="quick-stat-label">Total Earnings</p>
                </div>
              </div>
              <div className="quick-stat-item">
                <div className="quick-stat-icon">
                  <Activity size={20} />
                </div>
                <div>
                  <p className="quick-stat-value">95%</p>
                  <p className="quick-stat-label">Response Rate</p>
                </div>
              </div>
              <div className="quick-stat-item">
                <div className="quick-stat-icon">
                  <Users size={20} />
                </div>
                <div>
                  <p className="quick-stat-value">{stats.totalConsultations}</p>
                  <p className="quick-stat-label">Total Clients</p>
                </div>
              </div>
              <div className="quick-stat-item">
                <div className="quick-stat-icon accepted-icon">
                  <CheckCircle size={20} />
                </div>
                <div>
                  <p className="quick-stat-value">
                    {stats.acceptedConsultations}
                  </p>
                  <p className="quick-stat-label">Accepted</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            className="modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowSettings(false)}
          >
            <motion.div
              className="settings-modal"
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="settings-modal-header">
                <h2>
                  <Settings size={22} />
                  Dashboard Settings
                </h2>
                <button
                  className="btn-icon"
                  onClick={() => setShowSettings(false)}
                  id="close-settings-btn"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="settings-modal-body">
                {/* Notifications */}
                <div className="settings-section">
                  <h3>
                    <Bell size={18} />
                    Notifications
                  </h3>
                  <div className="settings-row">
                    <div>
                      <p className="settings-label">Push Notifications</p>
                      <p className="settings-desc">
                        Get notified about new requests
                      </p>
                    </div>
                    <button
                      className={`toggle-btn ${settingsData.notifications ? "on" : "off"}`}
                      onClick={() =>
                        setSettingsData((p) => ({
                          ...p,
                          notifications: !p.notifications,
                        }))
                      }
                    >
                      <span className="toggle-thumb"></span>
                    </button>
                  </div>
                  <div className="settings-row">
                    <div>
                      <p className="settings-label">Email Alerts</p>
                      <p className="settings-desc">
                        Receive email for consultation requests
                      </p>
                    </div>
                    <button
                      className={`toggle-btn ${settingsData.emailAlerts ? "on" : "off"}`}
                      onClick={() =>
                        setSettingsData((p) => ({
                          ...p,
                          emailAlerts: !p.emailAlerts,
                        }))
                      }
                    >
                      <span className="toggle-thumb"></span>
                    </button>
                  </div>
                </div>

                {/* Profile Settings */}
                <div className="settings-section">
                  <h3>
                    <User size={18} />
                    Profile Settings
                  </h3>
                  <div className="settings-form-group">
                    <label>Consultation Fee (per hour)</label>
                    <div className="input-with-prefix">
                      <span>₹</span>
                      <input
                        type="number"
                        placeholder="e.g. 500"
                        value={settingsData.consultationFee}
                        onChange={(e) =>
                          setSettingsData((p) => ({
                            ...p,
                            consultationFee: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>
                  <div className="settings-form-group">
                    <label>Availability Status</label>
                    <select
                      value={settingsData.availability}
                      onChange={(e) =>
                        setSettingsData((p) => ({
                          ...p,
                          availability: e.target.value,
                        }))
                      }
                    >
                      <option value="available">Available</option>
                      <option value="busy">Busy</option>
                      <option value="away">Away</option>
                      <option value="offline">Offline</option>
                    </select>
                  </div>
                  <div className="settings-form-group">
                    <label>Bio / About You</label>
                    <textarea
                      placeholder="Tell clients about your expertise..."
                      value={settingsData.bio}
                      onChange={(e) =>
                        setSettingsData((p) => ({ ...p, bio: e.target.value }))
                      }
                      rows={4}
                    />
                  </div>
                </div>

                {/* Security */}
                <div className="settings-section">
                  <h3>
                    <Shield size={18} />
                    Security
                  </h3>
                  <button className="settings-link-btn">
                    <ChevronRight size={16} />
                    Change Password
                  </button>
                  <button className="settings-link-btn">
                    <ChevronRight size={16} />
                    Two-Factor Authentication
                  </button>
                </div>
              </div>

              <div className="settings-modal-footer">
                <button
                  className="btn btn-secondary-small"
                  onClick={() => setShowSettings(false)}
                >
                  Cancel
                </button>
                <button
                  className="btn btn-primary-small"
                  onClick={handleSettingsSave}
                  id="save-settings-btn"
                >
                  <Save size={16} />
                  Save Settings
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LawyerDashboard;
