import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar,
  Clock,
  User,
  XCircle,
  Search,
  Filter,
  ChevronLeft,
  CheckCircle,
  AlertCircle,
  Phone,
  Mail,
  Briefcase,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import toast from "react-hot-toast";
import "./Appointments.css";

// Safely extract a displayable string from notes regardless of shape:
// Could be: string | { userNotes: string } | { userNotes: { userNotes: string } }
const extractNotes = (notes) => {
  if (!notes) return "";
  if (typeof notes === "string") return notes;
  if (typeof notes === "object") {
    const inner = notes.userNotes;
    if (!inner) return "";
    if (typeof inner === "string") return inner;
    if (typeof inner === "object") return inner.userNotes || "";
  }
  return "";
};

const Appointments = () => {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [cancellingId, setCancellingId] = useState(null);

  const fetchAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") {
        params.append("status", statusFilter);
      }

      const response = await api.get(`/appointments?${params.toString()}`);
      setAppointments(response.data.data || []);
    } catch (error) {
      console.error("Error fetching appointments:", error);
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  const handleCancelAppointment = async (id) => {
    if (!window.confirm("Are you sure you want to cancel this appointment?")) {
      return;
    }

    setCancellingId(id);
    try {
      await api.put(`/appointments/${id}/cancel`);
      setAppointments((prev) =>
        prev.map((apt) =>
          apt._id === id ? { ...apt, status: "cancelled" } : apt,
        ),
      );
      toast.success("Appointment cancelled successfully");
    } catch (error) {
      console.error("Cancel error:", error);
      toast.error("Failed to cancel appointment", { id: "cancel-apt" });
    } finally {
      setCancellingId(null);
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

  const getStatusConfig = (status) => {
    const configs = {
      pending: {
        icon: <AlertCircle size={16} />,
        label: "Pending",
        class: "pending",
      },
      confirmed: {
        icon: <CheckCircle size={16} />,
        label: "Confirmed",
        class: "confirmed",
      },
      completed: {
        icon: <CheckCircle size={16} />,
        label: "Completed",
        class: "completed",
      },
      cancelled: {
        icon: <XCircle size={16} />,
        label: "Cancelled",
        class: "cancelled",
      },
    };
    return configs[status] || configs.pending;
  };

  const filteredAppointments = appointments;

  const stats = {
    total: appointments.length,
    pending: appointments.filter((a) => a.status === "pending").length,
    confirmed: appointments.filter((a) => a.status === "confirmed").length,
    completed: appointments.filter((a) => a.status === "completed").length,
  };

  return (
    <div className="appointments-page">
      <div className="appointments-container">
        <div className="appointments-header">
          <div className="header-content">
            <h1>My Appointments</h1>
            <p>Manage your consultation appointments with lawyers</p>
          </div>
          <Link to="/lawyers" className="btn btn-primary">
            <Calendar size={18} />
            Book New Appointment
          </Link>
        </div>

        <div className="appointments-stats">
          <div className="stat-card">
            <div className="stat-icon total">
              <Calendar size={20} />
            </div>
            <div className="stat-info">
              <span className="stat-value">{stats.total}</span>
              <span className="stat-label">Total</span>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon pending">
              <AlertCircle size={20} />
            </div>
            <div className="stat-info">
              <span className="stat-value">{stats.pending}</span>
              <span className="stat-label">Pending</span>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon confirmed">
              <CheckCircle size={20} />
            </div>
            <div className="stat-info">
              <span className="stat-value">{stats.confirmed}</span>
              <span className="stat-label">Confirmed</span>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon completed">
              <CheckCircle size={20} />
            </div>
            <div className="stat-info">
              <span className="stat-value">{stats.completed}</span>
              <span className="stat-label">Completed</span>
            </div>
          </div>
        </div>

        <div className="appointments-filters">
          <div className="filter-tabs">
            {[
              { id: "all", label: "All" },
              { id: "pending", label: "Pending" },
              { id: "confirmed", label: "Confirmed" },
              { id: "completed", label: "Completed" },
              { id: "cancelled", label: "Cancelled" },
            ].map((tab) => (
              <button
                key={tab.id}
                className={`tab ${statusFilter === tab.id ? "active" : ""}`}
                onClick={() => setStatusFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="loading-state">
            <div className="spinner" />
            <p>Loading appointments...</p>
          </div>
        ) : filteredAppointments.length === 0 ? (
          <div className="empty-state">
            <Calendar size={64} />
            <h3>No appointments found</h3>
            <p>
              {statusFilter !== "all"
                ? `No ${statusFilter} appointments`
                : "Book your first consultation with a lawyer"}
            </p>
            <Link to="/lawyers" className="btn btn-primary">
              <Calendar size={18} />
              Find Lawyers
            </Link>
          </div>
        ) : (
          <div className="appointments-list">
            <AnimatePresence>
              {filteredAppointments.map((apt, index) => {
                const statusConfig = getStatusConfig(apt.status);
                return (
                  <motion.div
                    key={apt._id}
                    className={`appointment-card ${apt.status}`}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -100 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <div className="appointment-date-box">
                      <span className="day">
                        {new Date(apt.scheduledDate).getDate()}
                      </span>
                      <span className="month">
                        {new Date(apt.scheduledDate).toLocaleDateString(
                          "en-IN",
                          { month: "short" },
                        )}
                      </span>
                    </div>

                    <div className="appointment-details">
                      <div className="appointment-header">
                        <h3>
                          {apt.lawyer?.user?.name ||
                            apt.lawyer?.name ||
                            "Unknown Lawyer"}
                        </h3>
                        <span className={`status-badge ${statusConfig.class}`}>
                          {statusConfig.icon}
                          {statusConfig.label}
                        </span>
                      </div>

                      <div className="appointment-info-grid">
                        <div className="info-item">
                          <Briefcase size={16} />
                          <span>
                            {apt.lawyer?.specializations?.[0] ||
                              apt.purpose ||
                              "General"}
                          </span>
                        </div>
                        <div className="info-item">
                          <Clock size={16} />
                          <span>
                            {formatTime(apt.timeSlot?.startTime)} -{" "}
                            {formatTime(apt.timeSlot?.endTime)}
                          </span>
                        </div>
                        {apt.lawyer?.user?.email && (
                          <div className="info-item">
                            <Mail size={16} />
                            <span>{apt.lawyer.user.email}</span>
                          </div>
                        )}
                        {apt.lawyer?.user?.phone && (
                          <div className="info-item">
                            <Phone size={16} />
                            <span>{apt.lawyer.user.phone}</span>
                          </div>
                        )}
                      </div>

                      {extractNotes(apt.notes) && (
                        <div className="appointment-notes">
                          <span className="notes-label">Notes:</span>
                          <p>{extractNotes(apt.notes)}</p>
                        </div>
                      )}
                    </div>

                    {apt.status === "pending" && (
                      <div className="appointment-actions">
                        <button
                          className="btn btn-danger"
                          onClick={() => handleCancelAppointment(apt._id)}
                          disabled={cancellingId === apt._id}
                        >
                          {cancellingId === apt._id ? (
                            <>
                              <span className="btn-spinner" />
                              Cancelling...
                            </>
                          ) : (
                            <>
                              <XCircle size={18} />
                              Cancel
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
};

export default Appointments;
