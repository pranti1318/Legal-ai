import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useDropzone } from "react-dropzone";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import {
  FileText,
  Calendar,
  Clock,
  Upload,
  TrendingUp,
  CheckCircle,
  AlertCircle,
  ArrowRight,
  Search,
  Plus,
  Trash2,
  Loader,
  CloudUpload,
} from "lucide-react";
import api from "../services/api";
import toast from "react-hot-toast";
import "./Dashboard.css";

const Dashboard = () => {
  const { user } = useAuth();
  const { socket } = useSocket();

  const [documents, setDocuments] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [stats, setStats] = useState({
    totalDocuments: 0,
    analyzedDocuments: 0,
    upcomingAppointments: 0,
    completedConsultations: 0,
  });
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  /* ── Real-time socket listeners ──────────────────────────────── */
  useEffect(() => {
    if (!socket) return;

    const handleAnalysisComplete = ({ documentId, analysis }) => {
      setDocuments((prev) =>
        prev.map((doc) =>
          doc.id === documentId || doc._id === documentId
            ? { ...doc, status: "analyzed", analysis }
            : doc,
        ),
      );
      setStats((prev) => ({
        ...prev,
        analyzedDocuments: prev.analyzedDocuments + 1,
      }));
      toast.success("Document analysis complete!", { icon: "📄" });
    };

    const handleAnalysisFailed = ({ documentId }) => {
      setDocuments((prev) =>
        prev.map((doc) =>
          doc.id === documentId || doc._id === documentId
            ? { ...doc, status: "failed" }
            : doc,
        ),
      );
      toast.error("Document analysis failed.", { id: "analysis-failed" });
    };

    const handleDocumentDeleted = ({ documentId }) => {
      setDocuments((prev) =>
        prev.filter((doc) => doc.id !== documentId && doc._id !== documentId),
      );
      setStats((prev) => ({
        ...prev,
        totalDocuments: Math.max(0, prev.totalDocuments - 1),
      }));
    };

    socket.on("documentAnalysisComplete", handleAnalysisComplete);
    socket.on("documentAnalysisFailed", handleAnalysisFailed);
    socket.on("documentDeleted", handleDocumentDeleted);

    return () => {
      socket.off("documentAnalysisComplete", handleAnalysisComplete);
      socket.off("documentAnalysisFailed", handleAnalysisFailed);
      socket.off("documentDeleted", handleDocumentDeleted);
    };
  }, [socket]);

  /* ── Initial data fetch ───────────────────────────────────────── */
  const fetchDashboardData = useCallback(async () => {
    try {
      const [docsRes, appsRes] = await Promise.all([
        api.get("/documents?limit=5"),
        api.get("/appointments?upcoming=true&limit=5"),
      ]);

      const docs = docsRes.data.data || [];
      const apps = appsRes.data.data || [];

      setDocuments(docs);
      setAppointments(apps);
      setStats({
        totalDocuments: docsRes.data.total || docs.length,
        analyzedDocuments: docs.filter((d) => d.status === "analyzed").length,
        upcomingAppointments: apps.length,
        completedConsultations: 0,
      });
    } catch {
      /* silent — socket will push updates anyway */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  /* ── Upload handler ───────────────────────────────────────────── */
  const handleUpload = useCallback(async (acceptedFiles) => {
    if (!acceptedFiles.length) return;
    const file = acceptedFiles[0];

    // Optimistic: add placeholder immediately
    const tempId = `temp-${Date.now()}`;
    const tempDoc = {
      id: tempId,
      _id: tempId,
      original_name: file.name,
      originalName: file.name,
      status: "processing",
      created_at: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      _isTemp: true,
    };
    setDocuments((prev) => [tempDoc, ...prev].slice(0, 5));
    setStats((prev) => ({ ...prev, totalDocuments: prev.totalDocuments + 1 }));
    setUploading(true);
    setUploadProgress(0);

    try {
      const formData = new FormData();
      formData.append("document", file);

      const res = await api.post("/documents/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 60000,
        onUploadProgress: (e) => {
          if (e.total)
            setUploadProgress(Math.round((e.loaded * 100) / e.total));
        },
      });

      const realDoc = res.data.data;
      const realId = realDoc.id || realDoc._id;
      setDocuments((prev) =>
        prev.map((d) =>
          d._id === tempId ? { ...realDoc, _id: realId, id: realId } : d,
        ),
      );
      toast.success("Uploaded! Analyzing in background…", { icon: "📤" });
    } catch {
      setDocuments((prev) => prev.filter((d) => d._id !== tempId));
      setStats((prev) => ({
        ...prev,
        totalDocuments: Math.max(0, prev.totalDocuments - 1),
      }));
      toast.error("Upload failed. Please try again.", { id: "upload-failed" });
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: handleUpload,
    accept: {
      "application/pdf": [".pdf"],
      "image/*": [".png", ".jpg", ".jpeg"],
      "application/msword": [".doc"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        [".docx"],
    },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024,
    disabled: uploading,
  });

  /* ── Delete ───────────────────────────────────────────────────── */
  const handleDeleteDocument = async (id) => {
    if (!window.confirm("Delete this document?")) return;
    // Optimistic remove
    setDocuments((prev) => prev.filter((doc) => (doc.id || doc._id) !== id));
    setStats((prev) => ({
      ...prev,
      totalDocuments: Math.max(0, prev.totalDocuments - 1),
    }));
    try {
      await api.delete(`/documents/${id}`);
      toast.success("Document deleted");
    } catch {
      toast.error("Failed to delete. Refreshing…", { id: "delete-failed" });
      fetchDashboardData();
    }
  };

  /* ── Helpers ──────────────────────────────────────────────────── */
  const formatDate = (dateString) =>
    new Date(dateString).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const getDocName = (doc) =>
    doc.original_name || doc.originalName || "Unnamed";
  const getDocDate = (doc) => doc.created_at || doc.createdAt;
  const getDocId = (doc) => doc.id || doc._id;

  const statCards = [
    {
      icon: <FileText size={24} />,
      label: "Total Documents",
      value: stats.totalDocuments,
      color: "blue",
    },
    {
      icon: <CheckCircle size={24} />,
      label: "Analyzed",
      value: stats.analyzedDocuments,
      color: "green",
    },
    {
      icon: <Calendar size={24} />,
      label: "Upcoming",
      value: stats.upcomingAppointments,
      color: "purple",
    },
    {
      icon: <TrendingUp size={24} />,
      label: "Consultations",
      value: stats.completedConsultations,
      color: "orange",
    },
  ];

  /* ── Render ───────────────────────────────────────────────────── */
  return (
    <div className="dashboard-page">
      <div className="dashboard-container">
        {/* Welcome */}
        <div className="dashboard-welcome">
          <div className="welcome-text">
            <h1>Welcome back, {user?.name?.split(" ")[0]}! 👋</h1>
            <p>Here's an overview of your legal document management</p>
          </div>
          <div className="welcome-actions">
            <Link to="/analyze" className="btn btn-primary">
              <Upload size={20} /> Analyze Document
            </Link>
            <Link to="/lawyers" className="btn btn-secondary">
              <Search size={20} /> Find Lawyer
            </Link>
          </div>
        </div>

        {/* Stats */}
        <div className="stats-grid">
          {statCards.map((stat, i) => (
            <motion.div
              key={i}
              className={`stat-card ${stat.color}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <div className="stat-icon">{stat.icon}</div>
              <div className="stat-content">
                <span className="stat-value">{stat.value}</span>
                <span className="stat-label">{stat.label}</span>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Upload Drop Zone */}
        <div
          {...getRootProps()}
          className={`upload-dropzone${isDragActive ? " drag-active" : ""}${uploading ? " uploading" : ""}`}
        >
          <input {...getInputProps()} />
          {uploading ? (
            <div className="upload-progress-wrap">
              <Loader size={28} className="spin" />
              <span>Uploading… {uploadProgress}%</span>
              <div className="upload-bar">
                <div
                  className="upload-bar-fill"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          ) : isDragActive ? (
            <div className="upload-drop-hint">
              <CloudUpload size={32} />
              <span>Drop it here!</span>
            </div>
          ) : (
            <div className="upload-idle">
              <CloudUpload size={28} />
              <span>
                <strong>Drag & drop</strong> a document or{" "}
                <strong>click to browse</strong>
              </span>
              <small>PDF, DOC, DOCX, PNG, JPG — max 10 MB</small>
            </div>
          )}
        </div>

        <div className="dashboard-grid">
          {/* Recent Documents */}
          <div className="dashboard-card">
            <div className="card-header">
              <h3>
                <FileText size={20} /> Recent Documents
              </h3>
              <Link to="/documents" className="view-all">
                View All <ArrowRight size={16} />
              </Link>
            </div>
            <div className="card-content">
              {loading ? (
                <div className="loading-state">
                  <div className="spinner" />
                </div>
              ) : documents.length === 0 ? (
                <div className="empty-state">
                  <FileText size={32} />
                  <p>No documents yet</p>
                  <Link to="/analyze" className="btn btn-primary btn-sm">
                    <Plus size={16} /> Upload First Document
                  </Link>
                </div>
              ) : (
                <ul className="document-list">
                  <AnimatePresence initial={false}>
                    {documents.map((doc) => (
                      <motion.li
                        key={getDocId(doc)}
                        className="document-item"
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.2 }}
                      >
                        <div className="doc-item-content">
                          <div className="doc-icon">
                            <FileText size={20} />
                          </div>
                          <div className="doc-info">
                            <span className="doc-name">{getDocName(doc)}</span>
                            <span className="doc-date">
                              {formatDate(getDocDate(doc))}
                            </span>
                          </div>
                        </div>
                        <div className="doc-actions">
                          <span className={`status-badge ${doc.status}`}>
                            {doc.status === "analyzed" ? (
                              <>
                                <CheckCircle size={14} /> Analyzed
                              </>
                            ) : doc.status === "processing" ? (
                              <>
                                <Loader size={14} className="spin" /> Processing
                              </>
                            ) : doc.status === "failed" ? (
                              <>
                                <AlertCircle size={14} /> Failed
                              </>
                            ) : (
                              <>
                                <Clock size={14} /> Pending
                              </>
                            )}
                          </span>
                          {!doc._isTemp && (
                            <button
                              className="btn-icon delete-btn"
                              onClick={() =>
                                handleDeleteDocument(getDocId(doc))
                              }
                              title="Delete"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              )}
            </div>
          </div>

          {/* Upcoming Appointments */}
          <div className="dashboard-card">
            <div className="card-header">
              <h3>
                <Calendar size={20} /> Upcoming Appointments
              </h3>
              <Link to="/appointments" className="view-all">
                View All <ArrowRight size={16} />
              </Link>
            </div>
            <div className="card-content">
              {loading ? (
                <div className="loading-state">
                  <div className="spinner" />
                </div>
              ) : appointments.length === 0 ? (
                <div className="empty-state">
                  <Calendar size={32} />
                  <p>No upcoming appointments</p>
                  <Link to="/lawyers" className="btn btn-primary btn-sm">
                    <Plus size={16} /> Book Consultation
                  </Link>
                </div>
              ) : (
                <ul className="appointment-list">
                  {appointments.map((apt) => (
                    <li key={apt._id || apt.id} className="appointment-item">
                      <div className="apt-date">
                        <span className="apt-day">
                          {new Date(
                            apt.scheduledDate || apt.scheduled_date,
                          ).getDate()}
                        </span>
                        <span className="apt-month">
                          {new Date(
                            apt.scheduledDate || apt.scheduled_date,
                          ).toLocaleDateString("en-IN", { month: "short" })}
                        </span>
                      </div>
                      <div className="apt-info">
                        <span className="apt-lawyer">
                          {apt.lawyer?.user?.name || apt.lawyer_name}
                        </span>
                        <span className="apt-time">
                          <Clock size={14} />
                          {apt.timeSlot?.startTime || apt.start_time} -{" "}
                          {apt.timeSlot?.endTime || apt.end_time}
                        </span>
                        <span className="apt-spec">
                          {apt.lawyer?.specializations?.[0] ||
                            apt.specialization}
                        </span>
                      </div>
                      <span className={`status-badge ${apt.status}`}>
                        {apt.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="quick-actions">
          <h3>Quick Actions</h3>
          <div className="actions-grid">
            <Link to="/analyze" className="action-card">
              <Upload size={28} />
              <span>Upload Document</span>
            </Link>
            <Link to="/lawyers" className="action-card">
              <Search size={28} />
              <span>Find Lawyer</span>
            </Link>
            <Link to="/documents" className="action-card">
              <FileText size={28} />
              <span>View Documents</span>
            </Link>
            <Link to="/appointments" className="action-card">
              <Calendar size={28} />
              <span>My Appointments</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
