import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileText,
  Trash2,
  Clock,
  CheckCircle,
  AlertCircle,
  Search,
  Filter,
  Calendar,
  ChevronLeft,
  Eye,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import toast from "react-hot-toast";
import "./Documents.css";

const Documents = () => {
  const { user } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [deletingId, setDeletingId] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append("page", page);
      params.append("limit", 10);
      if (statusFilter !== "all") {
        params.append("status", statusFilter);
      }
      if (searchQuery) {
        params.append("search", searchQuery);
      }

      const response = await api.get(`/documents?${params.toString()}`);
      setDocuments(response.data.data || []);
      setTotalPages(response.data.totalPages || 1);
    } catch (error) {
      console.error("Error fetching documents:", error);
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, searchQuery]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleDeleteDocument = async (id) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this document? This action cannot be undone.",
      )
    ) {
      return;
    }

    setDeletingId(id);
    try {
      await api.delete(`/documents/${id}`);
      setDocuments((prev) => prev.filter((doc) => doc._id !== id));
      toast.success("Document deleted successfully");
    } catch (error) {
      console.error("Delete error:", error);
      toast.error("Failed to delete document", { id: "doc-delete-failed" });
    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      analyzed: {
        icon: <CheckCircle size={14} />,
        label: "Analyzed",
        class: "analyzed",
      },
      processing: {
        icon: <Clock size={14} />,
        label: "Processing",
        class: "processing",
      },
      uploaded: {
        icon: <AlertCircle size={14} />,
        label: "Pending",
        class: "pending",
      },
    };
    return statusConfig[status] || statusConfig.uploaded;
  };

  const filteredDocuments = documents.filter((doc) => {
    if (!searchQuery) return true;
    return doc.originalName?.toLowerCase().includes(searchQuery.toLowerCase());
  });

  return (
    <div className="documents-page">
      <div className="documents-container">
        <div className="documents-header">
          <div className="header-content">
            <h1>My Documents</h1>
            <p>View and manage all your uploaded legal documents</p>
          </div>
          <Link to="/analyze" className="btn btn-primary">
            <FileText size={18} />
            Upload New Document
          </Link>
        </div>

        <div className="documents-filters">
          <div className="search-box">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search documents..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="filter-dropdown">
            <Filter size={18} />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Status</option>
              <option value="analyzed">Analyzed</option>
              <option value="processing">Processing</option>
              <option value="uploaded">Pending</option>
            </select>
          </div>
        </div>

        <div className="documents-stats">
          <div className="stat-item">
            <FileText size={20} />
            <span>{documents.length} Documents</span>
          </div>
          <div className="stat-item analyzed">
            <CheckCircle size={20} />
            <span>
              {documents.filter((d) => d.status === "analyzed").length} Analyzed
            </span>
          </div>
          <div className="stat-item processing">
            <Clock size={20} />
            <span>
              {documents.filter((d) => d.status === "processing").length}{" "}
              Processing
            </span>
          </div>
        </div>

        {loading ? (
          <div className="loading-state">
            <div className="spinner" />
            <p>Loading documents...</p>
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="empty-state">
            <FileText size={64} />
            <h3>No documents found</h3>
            <p>
              {searchQuery || statusFilter !== "all"
                ? "Try adjusting your filters"
                : "Upload your first document to get started"}
            </p>
            <Link to="/analyze" className="btn btn-primary">
              <FileText size={18} />
              Upload Document
            </Link>
          </div>
        ) : (
          <div className="documents-list">
            <AnimatePresence>
              {filteredDocuments.map((doc, index) => {
                const statusInfo = getStatusBadge(doc.status);
                return (
                  <motion.div
                    key={doc._id}
                    className={`document-card ${doc.status}`}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -100 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <div className="document-main">
                      <div className="document-icon">
                        <FileText size={24} />
                      </div>
                      <div className="document-info">
                        <h3>{doc.originalName}</h3>
                        <div className="document-meta">
                          <span className="date">
                            <Calendar size={14} />
                            {formatDate(doc.createdAt)}
                          </span>
                          <span className={`status ${statusInfo.class}`}>
                            {statusInfo.icon}
                            {statusInfo.label}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="document-actions">
                      {doc.status === "analyzed" && (
                        <Link
                          to={`/agent/${doc._id}`}
                          className="btn btn-secondary btn-sm"
                        >
                          <Eye size={16} />
                          View Analysis
                        </Link>
                      )}
                      <button
                        className="btn btn-icon delete-btn"
                        onClick={() => handleDeleteDocument(doc._id)}
                        disabled={deletingId === doc._id}
                        title="Delete document"
                      >
                        {deletingId === doc._id ? (
                          <span className="btn-spinner" />
                        ) : (
                          <Trash2 size={18} />
                        )}
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}

        {totalPages > 1 && (
          <div className="pagination">
            <button
              className="btn btn-icon"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              <ChevronLeft size={18} />
            </button>
            <span className="page-info">
              Page {page} of {totalPages}
            </span>
            <button
              className="btn btn-icon"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              <ChevronLeft size={18} style={{ transform: "rotate(180deg)" }} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Documents;
