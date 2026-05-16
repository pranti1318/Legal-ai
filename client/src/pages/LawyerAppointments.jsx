import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar,
  Clock,
  User,
  Mail,
  Phone,
  CheckCircle,
  XCircle,
  MessageSquare,
  Filter,
  Users,
  TrendingUp,
  Briefcase,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import api from "../services/api";
import toast from "react-hot-toast";
import "./LawyerAppointments.css";

const POLL_INTERVAL_MS = 15_000;

const LawyerAppointments = () => {
  const { user } = useAuth();
  const { socket, isConnected } = useSocket();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState("all");
  const [updatingId, setUpdatingId] = useState(null);

  // Keep a stable ref so socket/interval callbacks always call the latest version
  const fetchRef = useRef(null);

  const fetchAppointments = useCallback(async () => {
    setLoading(true);
    try {
      // Always fetch all appointments so stats stay accurate; filter client-side
      const response = await api.get("/appointments");
      setAppointments(response.data.data || []);
    } catch (error) {
      console.error("Error fetching appointments:", error);
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Keep ref in sync with the latest callback
  useEffect(() => {
    fetchRef.current = fetchAppointments;
  }, [fetchAppointments]);

  // Initial fetch
  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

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

  const handleAction = async (id, action) => {
    setUpdatingId(id);

    // Optimistic update
    setAppointments((prev) =>
      prev.map((apt) => (apt._id === id ? { ...apt, status: action } : apt)),
    );

    try {
      await api.put(`/appointments/${id}/status`, { status: action });
      toast.success(
        `Appointment ${action === "confirmed" ? "accepted" : "cancelled"} successfully!`,
      );

      // Notify other connected clients
      if (socket && isConnected) {
        socket.emit("appointmentUpdate", { appointmentId: id, status: action });
      }
    } catch (error) {
      console.error("Error updating appointment:", error);
      toast.error("Failed to update appointment", { id: "update-apt" });
      // Revert optimistic update on error
      fetchRef.current?.();
    } finally {
      setUpdatingId(null);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const formatTime = (timeString) => {
    if (!timeString) return "";
    const [hours, minutes] = timeString.split(":");
    const hour = parseInt(hours, 10);
    const ampm = hour >= 12 ? "PM" : "AM";
    const hour12 = hour % 12 || 12;
    return `${hour12}:${minutes} ${ampm}`;
  };

  // ── Field helpers (matching server schema variants) ──────────────────────
  const getClientName = (apt) =>
    apt.user?.name || apt.client?.name || "Unknown Client";
  const getClientEmail = (apt) => apt.user?.email || apt.client?.email || "";
  const getClientPhone = (apt) => apt.user?.phone || apt.client?.phone || "";
  const getTime = (apt) => apt.timeSlot?.startTime || apt.time || "";
  const getMessage = (apt) => {
    const n = apt.notes;
    if (!n) return apt.message || "";
    if (typeof n === "string") return n;
    if (typeof n === "object") {
      const inner = n.userNotes;
      if (!inner) return apt.message || "";
      if (typeof inner === "string") return inner;
      if (typeof inner === "object") return inner.userNotes || "";
    }
    return apt.message || "";
  };
  const getType = (apt) => apt.purpose || apt.type || "General";

  // ── Status display helper ────────────────────────────────────────────────
  const getStatusLabel = (status) => {
    if (status === "confirmed") return "Accepted";
    if (status === "cancelled" || status === "rejected") return "Cancelled";
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  // ── Filtered list (client-side from full appointments array) ─────────────
  const filteredAppointments =
    activeFilter === "all"
      ? appointments
      : appointments.filter((apt) => {
          if (activeFilter === "accepted")
            return apt.status === "confirmed" || apt.status === "accepted";
          if (activeFilter === "cancelled")
            return apt.status === "cancelled" || apt.status === "rejected";
          return apt.status === activeFilter;
        });

  // ── Stats recomputed from the fresh full appointments list ───────────────
  const stats = {
    total: appointments.length,
    pending: appointments.filter((a) => a.status === "pending").length,
    accepted: appointments.filter(
      (a) => a.status === "confirmed" || a.status === "accepted",
    ).length,
    completed: appointments.filter((a) => a.status === "completed").length,
  };

  return (
    <div className="lawyer-appointments-page">
      <div className="lawyer-appointments-container">
        {/* Page header — with live/offline indicator */}
        <div className="page-header">
          <div className="header-content">
            <h1>
              Consultation History
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  color: isConnected ? "#10b981" : "#94a3b8",
                  marginLeft: "12px",
                  verticalAlign: "middle",
                }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    background: isConnected ? "#10b981" : "#94a3b8",
                    display: "inline-block",
                    animation: isConnected ? "pulse 2s infinite" : "none",
                  }}
                />
                {isConnected ? "Live" : "Offline"}
              </span>
            </h1>
            <p>View and manage all your client consultations</p>
          </div>
        </div>

        {/* Stats — recomputed from fresh data after every fetch */}
        <div className="stats-grid">
          <motion.div
            className="stat-card"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
          >
            <div className="stat-icon purple">
              <Users size={24} />
            </div>
            <div className="stat-body">
              <h3>{stats.total}</h3>
              <p>Total Consultations</p>
            </div>
          </motion.div>

          <motion.div
            className="stat-card"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 }}
          >
            <div className="stat-icon orange">
              <Clock size={24} />
            </div>
            <div className="stat-body">
              <h3>{stats.pending}</h3>
              <p>Pending Requests</p>
            </div>
          </motion.div>

          <motion.div
            className="stat-card"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3 }}
          >
            <div className="stat-icon green">
              <CheckCircle size={24} />
            </div>
            <div className="stat-body">
              <h3>{stats.accepted}</h3>
              <p>Accepted</p>
            </div>
          </motion.div>

          <motion.div
            className="stat-card"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4 }}
          >
            <div className="stat-icon blue">
              <TrendingUp size={24} />
            </div>
            <div className="stat-body">
              <h3>{stats.completed}</h3>
              <p>Completed</p>
            </div>
          </motion.div>
        </div>

        {/* Filter tabs */}
        <div className="filter-section">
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
        </div>

        {/* List / loading / empty states */}
        {loading ? (
          <div className="loading-state">
            <div className="spinner" />
            <p>Loading consultations...</p>
          </div>
        ) : filteredAppointments.length === 0 ? (
          <div className="empty-state">
            <MessageSquare size={64} />
            <h3>No consultations found</h3>
            <p>
              {activeFilter !== "all"
                ? `No ${activeFilter} consultations`
                : "New consultation requests will appear here"}
            </p>
          </div>
        ) : (
          <div className="appointments-list">
            <AnimatePresence>
              {filteredAppointments.map((apt, index) => (
                <motion.div
                  key={apt._id}
                  className={`appointment-card ${apt.status}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -100 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <div className="appointment-main">
                    <div className="client-section">
                      <div className="client-avatar">
                        {getClientName(apt).charAt(0)}
                      </div>
                      <div className="client-info">
                        <h3>{getClientName(apt)}</h3>
                        <span className="consultation-type">
                          <Briefcase size={14} />
                          {getType(apt)}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`status-pill ${apt.status === "confirmed" || apt.status === "accepted" ? "confirmed" : apt.status === "cancelled" || apt.status === "rejected" ? "cancelled" : apt.status}`}
                    >
                      {(apt.status === "confirmed" ||
                        apt.status === "accepted") && <CheckCircle size={14} />}
                      {(apt.status === "cancelled" ||
                        apt.status === "rejected") && <XCircle size={14} />}
                      {apt.status === "pending" && <Clock size={14} />}
                      {apt.status === "completed" && <TrendingUp size={14} />}
                      {getStatusLabel(apt.status)}
                    </span>
                  </div>

                  <div className="appointment-details">
                    <div className="detail-item">
                      <Calendar size={16} />
                      <span>{formatDate(apt.scheduledDate)}</span>
                    </div>
                    <div className="detail-item">
                      <Clock size={16} />
                      <span>{formatTime(getTime(apt))}</span>
                    </div>
                    {getClientEmail(apt) && (
                      <div className="detail-item">
                        <Mail size={16} />
                        <span>{getClientEmail(apt)}</span>
                      </div>
                    )}
                    {getClientPhone(apt) && (
                      <div className="detail-item">
                        <Phone size={16} />
                        <span>{getClientPhone(apt)}</span>
                      </div>
                    )}
                  </div>

                  {getMessage(apt) && (
                    <div className="message-box">
                      <MessageSquare size={16} />
                      <p>{getMessage(apt)}</p>
                    </div>
                  )}

                  {/* Pending — show Accept / Decline buttons */}
                  {apt.status === "pending" && (
                    <div className="action-buttons">
                      <button
                        className="btn accept"
                        onClick={() => handleAction(apt._id, "confirmed")}
                        disabled={updatingId === apt._id}
                      >
                        {updatingId === apt._id ? (
                          <span className="btn-spinner" />
                        ) : (
                          <CheckCircle size={18} />
                        )}
                        Accept
                      </button>
                      <button
                        className="btn decline"
                        onClick={() => handleAction(apt._id, "cancelled")}
                        disabled={updatingId === apt._id}
                      >
                        {updatingId === apt._id ? (
                          <span className="btn-spinner" />
                        ) : (
                          <XCircle size={18} />
                        )}
                        Decline
                      </button>
                    </div>
                  )}

                  {/* Accepted — result banner */}
                  {(apt.status === "confirmed" ||
                    apt.status === "accepted") && (
                    <div className="result-banner accepted-banner">
                      <CheckCircle size={18} />
                      <div>
                        <strong>Consultation Accepted</strong>
                        <span>You confirmed this consultation request.</span>
                      </div>
                    </div>
                  )}

                  {/* Declined / Cancelled — result banner */}
                  {(apt.status === "cancelled" ||
                    apt.status === "rejected") && (
                    <div className="result-banner declined-banner">
                      <XCircle size={18} />
                      <div>
                        <strong>Consultation Declined</strong>
                        <span>
                          This consultation was declined or cancelled.
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Completed — result banner */}
                  {apt.status === "completed" && (
                    <div className="result-banner completed-banner">
                      <TrendingUp size={18} />
                      <div>
                        <strong>Consultation Completed</strong>
                        <span>
                          This session has been successfully completed.
                        </span>
                      </div>
                    </div>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
};

export default LawyerAppointments;
