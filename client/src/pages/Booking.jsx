import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Star,
  MapPin,
  Clock,
  Calendar,
  CheckCircle,
  AlertCircle,
  Loader,
  User,
  Phone,
  Mail,
} from "lucide-react";
import api from "../services/api";
import toast from "react-hot-toast";
import "./Booking.css";

const Booking = () => {
  const { lawyerId } = useParams();
  const navigate = useNavigate();
  const [lawyer, setLawyer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [purpose, setPurpose] = useState("");
  const [notes, setNotes] = useState("");

  const timeSlots = [
    "09:00 AM",
    "10:00 AM",
    "11:00 AM",
    "12:00 PM",
    "01:00 PM",
    "02:00 PM",
    "03:00 PM",
    "04:00 PM",
    "05:00 PM",
  ];

  const purposes = [
    "Consultation",
    "Document Review",
    "Contract Analysis",
    "Legal Advice",
    "Case Discussion",
    "Court Appearance Preparation",
    "Other",
  ];

  const fetchLawyer = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get(`/lawyers/${lawyerId}`);
      setLawyer(response.data.data);
    } catch {
      toast.error("Failed to load lawyer information", { id: "load-lawyer" });
      navigate("/lawyers");
    } finally {
      setLoading(false);
    }
  }, [lawyerId, navigate]);

  useEffect(() => {
    fetchLawyer();
  }, [fetchLawyer]);

  const getMinDate = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split("T")[0];
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!selectedDate || !selectedTime || !purpose) {
      toast.error("Please fill in all required fields", {
        id: "booking-validation",
      });
      return;
    }

    setSubmitting(true);
    try {
      // Convert time to 24-hour format for API
      const [time, period] = selectedTime.split(" ");
      const [hours, minutes] = time.split(":");
      let hour24 = parseInt(hours);
      if (period === "PM" && hour24 !== 12) hour24 += 12;
      if (period === "AM" && hour24 === 12) hour24 = 0;
      const timeSlot = `${hour24.toString().padStart(2, "0")}:${minutes}`;

      const response = await api.post("/appointments", {
        lawyerId: lawyer._id,
        scheduledDate: selectedDate,
        timeSlot: {
          startTime: timeSlot,
          endTime: `${(hour24 + 1).toString().padStart(2, "0")}:${minutes}`,
        },
        purpose,
        notes,
      });

      if (response.data.success) {
        toast.success("Consultation booked successfully!");
        navigate("/appointments");
      } else {
        throw new Error(response.data.message || "Booking failed");
      }
    } catch (error) {
      console.error("Booking error:", error);
      toast.error(
        error.response?.data?.message || "Failed to book consultation",
        { id: "booking-failed" },
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="booking-page">
        <div className="booking-container">
          <div className="loading-state">
            <div className="spinner" />
            <p>Loading booking details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!lawyer) {
    return (
      <div className="booking-page">
        <div className="booking-container">
          <div className="error-state">
            <h2>Lawyer Not Found</h2>
            <p>The lawyer you're trying to book is no longer available.</p>
            <Link to="/lawyers" className="btn btn-primary">
              Back to Lawyers
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="booking-page">
      <div className="booking-container">
        <Link to={`/lawyers/${lawyerId}`} className="back-link">
          <ArrowLeft size={20} />
          Back to Profile
        </Link>

        <div className="booking-layout">
          {/* Left Column - Lawyer Info */}
          <motion.div
            className="booking-lawyer-info"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <div className="lawyer-card-booking">
              <div className="lawyer-avatar-booking">
                {lawyer.user?.name?.charAt(0).toUpperCase()}
              </div>
              <div className="lawyer-details-booking">
                <h2>{lawyer.user?.name}</h2>
                <div className="lawyer-rating-booking">
                  <Star size={18} fill="currentColor" />
                  <span>{lawyer.rating?.average?.toFixed(1) || "N/A"}</span>
                  <span className="review-count">
                    ({lawyer.rating?.count || 0} reviews)
                  </span>
                </div>
                <div className="lawyer-meta-booking">
                  <span>
                    <MapPin size={14} />
                    {lawyer.location?.city}, {lawyer.location?.state}
                  </span>
                  <span>
                    <Clock size={14} />₹{lawyer.hourlyRate || "N/A"}/hr
                  </span>
                </div>
                <div className="lawyer-specializations-booking">
                  {lawyer.specializations?.slice(0, 3).map((spec, i) => (
                    <span key={i} className="spec-tag">
                      {spec}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Map Location */}
            <div className="lawyer-location-map">
              <h3>
                <MapPin size={18} />
                Practice Location
              </h3>
              <div id="booking-map" className="map-container">
                <div className="map-placeholder">
                  <MapPin size={32} />
                  <p>
                    {lawyer.location?.address ||
                      lawyer.location?.city ||
                      "Location not specified"}
                  </p>
                  {lawyer.location?.coordinates && (
                    <small>
                      Coordinates:{" "}
                      {lawyer.location.coordinates.coordinates?.[1]?.toFixed(4)}
                      ,{" "}
                      {lawyer.location.coordinates.coordinates?.[0]?.toFixed(4)}
                    </small>
                  )}
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right Column - Booking Form */}
          <motion.div
            className="booking-form-section"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <div className="booking-header">
              <h1>Book a Consultation</h1>
              <p>Select a date and time that works for you</p>
            </div>

            <form onSubmit={handleSubmit} className="booking-form">
              {/* Date Selection */}
              <div className="form-group">
                <label>
                  <Calendar size={16} />
                  Select Date *
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  min={getMinDate()}
                  required
                />
              </div>

              {/* Time Selection */}
              <div className="form-group">
                <label>
                  <Clock size={16} />
                  Select Time *
                </label>
                <div className="time-slots-grid">
                  {timeSlots.map((time) => (
                    <button
                      key={time}
                      type="button"
                      className={`time-slot ${selectedTime === time ? "selected" : ""}`}
                      onClick={() => setSelectedTime(time)}
                    >
                      {time}
                    </button>
                  ))}
                </div>
              </div>

              {/* Purpose Selection */}
              <div className="form-group">
                <label>
                  <AlertCircle size={16} />
                  Purpose of Consultation *
                </label>
                <select
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  required
                >
                  <option value="">Select purpose...</option>
                  {purposes.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              {/* Notes */}
              <div className="form-group">
                <label>Additional Notes (Optional)</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Briefly describe your legal matter or any specific questions..."
                  rows={4}
                />
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="btn btn-primary btn-block"
                disabled={
                  submitting || !selectedDate || !selectedTime || !purpose
                }
              >
                {submitting ? (
                  <>
                    <Loader size={20} className="spinning" />
                    Booking...
                  </>
                ) : (
                  <>
                    <CheckCircle size={20} />
                    Confirm Booking
                  </>
                )}
              </button>

              <p className="booking-notice">
                By booking, you agree to our terms of service. The lawyer will
                confirm your appointment within 24 hours.
              </p>
            </form>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Booking;
