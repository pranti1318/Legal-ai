import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Star,
  MapPin,
  Briefcase,
  Clock,
  CheckCircle,
  Phone,
  Mail,
  Globe,
  Calendar,
  Award,
  BookOpen,
  MessageSquare,
  Navigation,
  ExternalLink,
} from "lucide-react";
import api from "../services/api";
import toast from "react-hot-toast";
import "./LawyerProfile.css";

const LawyerProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [lawyer, setLawyer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mapLoading, setMapLoading] = useState(false);
  const [mapInstance, setMapInstance] = useState(null);

  // Indian cities coordinates for fallback
  const indianCitiesCoords = {
    "New Delhi": { lat: 28.6139, lng: 77.209 },
    Mumbai: { lat: 19.076, lng: 72.8777 },
    Bangalore: { lat: 12.9716, lng: 77.5946 },
    Chennai: { lat: 13.0827, lng: 80.2707 },
    Hyderabad: { lat: 17.385, lng: 78.4867 },
    Kolkata: { lat: 22.5726, lng: 88.3639 },
    Pune: { lat: 18.5204, lng: 73.8567 },
    Ahmedabad: { lat: 22.9716, lng: 72.585 },
    Jaipur: { lat: 26.9124, lng: 75.7873 },
    Lucknow: { lat: 26.8467, lng: 80.9462 },
    Chandigarh: { lat: 30.7333, lng: 76.7794 },
    Surat: { lat: 21.1702, lng: 72.8311 },
    Kochi: { lat: 9.9312, lng: 76.2673 },
    Goa: { lat: 15.2993, lng: 74.124 },
  };

  const fetchLawyerProfile = useCallback(async () => {
    setLoading(true);
    try {
      console.log("📡 Fetching lawyer profile:", id);
      const response = await api.get(`/lawyers/${id}`);
      console.log("✅ Lawyer profile:", response.data);
      setLawyer(response.data.data);
    } catch {
      toast.error("Failed to load lawyer profile", {
        id: "load-lawyer-profile",
      });
      if (id.startsWith("geoapify_")) {
        setLawyer(getMockGeoapifyLawyer(id));
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchLawyerProfile();
  }, [fetchLawyerProfile]);

  // Initialize map when lawyer profile is loaded
  useEffect(() => {
    if (lawyer && lawyer.location) {
      initMap();
    }
    return () => {
      if (mapInstance) {
        mapInstance.remove();
      }
    };
  }, [lawyer]);

  const initMap = async () => {
    if (!lawyer?.location) return;

    setMapLoading(true);
    try {
      // Dynamically load Leaflet CSS and JS
      if (!document.getElementById("leaflet-css")) {
        const link = document.createElement("link");
        link.id = "leaflet-css";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }

      // Load Leaflet JS if not already loaded
      if (!window.L) {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
          script.onload = resolve;
          script.onerror = reject;
          document.head.appendChild(script);
        });
      }

      const L = window.L;

      // Destroy existing map
      if (mapInstance) {
        mapInstance.remove();
      }

      // Get coordinates
      let lat, lng;
      if (lawyer.location?.coordinates?.coordinates) {
        lng = lawyer.location.coordinates.coordinates[0];
        lat = lawyer.location.coordinates.coordinates[1];
      } else if (
        lawyer.location?.coordinates?.lat &&
        lawyer.location?.coordinates?.lng
      ) {
        lat = lawyer.location.coordinates.lat;
        lng = lawyer.location.coordinates.lng;
      } else if (
        lawyer.location?.city &&
        indianCitiesCoords[lawyer.location.city]
      ) {
        const coords = indianCitiesCoords[lawyer.location.city];
        lat = coords.lat;
        lng = coords.lng;
      } else {
        // Default to Delhi
        lat = 28.6139;
        lng = 77.209;
      }

      // Initialize map
      const map = L.map("lawyer-profile-map").setView([lat, lng], 14);

      // Add OpenStreetMap tiles
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 18,
      }).addTo(map);

      // Custom marker icon
      const customIcon = L.divIcon({
        className: "lawyer-profile-marker",
        html: `
                    <div class="lawyer-marker-pin-large">
                        <span>${lawyer.user?.name?.charAt(0) || "L"}</span>
                    </div>
                `,
        iconSize: [50, 50],
        iconAnchor: [25, 50],
        popupAnchor: [0, -50],
      });

      // Add marker
      L.marker([lat, lng], { icon: customIcon }).addTo(map).bindPopup(`
                    <div class="profile-popup">
                        <strong>${lawyer.user?.name || "Lawyer"}</strong>
                        <p>${lawyer.location?.address || lawyer.location?.city || "Location"}</p>
                    </div>
                `);

      setMapInstance(map);

      // Add styles for marker
      const style = document.createElement("style");
      style.textContent = `
                .lawyer-profile-marker {
                    background: none !important;
                    border: none !important;
                }
                .lawyer-marker-pin-large {
                    width: 50px;
                    height: 50px;
                    border-radius: 50% 50% 50% 0;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                    font-weight: bold;
                    font-size: 18px;
                    transform: rotate(-45deg);
                    box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
                    border: 3px solid white;
                }
                .lawyer-marker-pin-large span {
                    transform: rotate(45deg);
                }
                .profile-popup {
                    font-family: inherit;
                    text-align: center;
                }
                .profile-popup strong {
                    display: block;
                    margin-bottom: 4px;
                }
            `;
      document.head.appendChild(style);
    } catch (error) {
      console.error("Error initializing map:", error);
    } finally {
      setMapLoading(false);
    }
  };

  const getMockGeoapifyLawyer = (lawyerId) => ({
    _id: lawyerId,
    isGeoapifyResult: true,
    user: {
      name: "Legal Services Provider",
      email: "contact@example.com",
      phone: "+1-234-567-8900",
    },
    specializations: ["General Practice"],
    experience: 0,
    hourlyRate: 0,
    location: {
      city: "Unknown",
      address: "Address from Geoapify",
      coordinates: { type: "Point", coordinates: [0, 0] },
    },
    rating: { average: 0, count: 0 },
    bio: "This is a verified listing from Geoapify Places API. Contact for more information.",
    isVerified: true,
    education: [],
    languages: ["English"],
    availability: {},
  });

  const openInGoogleMaps = () => {
    let lat, lng;

    if (lawyer.location?.coordinates?.coordinates) {
      lng = lawyer.location.coordinates.coordinates[0];
      lat = lawyer.location.coordinates.coordinates[1];
    } else if (
      lawyer.location?.coordinates?.lat &&
      lawyer.location?.coordinates?.lng
    ) {
      lat = lawyer.location.coordinates.lat;
      lng = lawyer.location.coordinates.lng;
    } else if (
      lawyer.location?.city &&
      indianCitiesCoords[lawyer.location.city]
    ) {
      const coords = indianCitiesCoords[lawyer.location.city];
      lat = coords.lat;
      lng = coords.lng;
    } else {
      toast.error("Location coordinates not available", {
        id: "no-coordinates",
      });
      return;
    }

    window.open(
      `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
      "_blank",
    );
  };

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Loading lawyer profile...</p>
      </div>
    );
  }

  if (!lawyer) {
    return (
      <div className="error-screen">
        <h2>Lawyer Not Found</h2>
        <p>The lawyer profile you're looking for doesn't exist.</p>
        <button
          onClick={() => navigate("/lawyers")}
          className="btn btn-primary"
        >
          Back to Lawyers
        </button>
      </div>
    );
  }

  return (
    <div className="lawyer-profile-page">
      {/* Header */}
      <div className="profile-header">
        <div className="container">
          <button onClick={() => navigate("/lawyers")} className="back-btn">
            <ArrowLeft size={20} />
            Back to Lawyers
          </button>

          <motion.div
            className="profile-hero"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="lawyer-avatar-large">
              {lawyer.user?.avatar ? (
                <img src={lawyer.user.avatar} alt={lawyer.user.name} />
              ) : (
                <span>{lawyer.user?.name?.charAt(0).toUpperCase()}</span>
              )}
            </div>

            <div className="lawyer-header-info">
              <div className="name-section">
                <h1>{lawyer.user?.name}</h1>
                {lawyer.isVerified && (
                  <span className="verified-badge">
                    <CheckCircle size={20} />
                    Verified
                  </span>
                )}
                {lawyer.isGeoapifyResult && (
                  <span className="source-badge">
                    <MapPin size={16} />
                    Geoapify
                  </span>
                )}
              </div>

              <div className="rating-section">
                <div className="rating-stars">
                  <Star size={24} fill="currentColor" />
                  <span className="rating-value">
                    {lawyer.rating?.average?.toFixed(1) || "N/A"}
                  </span>
                  <span className="rating-count">
                    ({lawyer.rating?.count || 0} reviews)
                  </span>
                </div>
              </div>

              <div className="specializations-tags">
                {lawyer.specializations?.map((spec, i) => (
                  <span key={i} className="spec-tag">
                    {spec}
                  </span>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Main Content */}
      <div className="profile-content">
        <div className="container">
          <div className="profile-grid">
            {/* Left Column */}
            <div className="profile-main">
              {/* About */}
              <motion.section
                className="profile-section"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
              >
                <h2>About</h2>
                <p>{lawyer.bio || "No bio available."}</p>
              </motion.section>

              {/* Education */}
              {lawyer.education && lawyer.education.length > 0 && (
                <motion.section
                  className="profile-section"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                >
                  <h2>
                    <BookOpen size={20} /> Education
                  </h2>
                  <div className="education-list">
                    {lawyer.education.map((edu, i) => (
                      <div key={i} className="education-item">
                        <h4>{edu.degree}</h4>
                        <p>{edu.institution}</p>
                        <span className="year">{edu.year}</span>
                      </div>
                    ))}
                  </div>
                </motion.section>
              )}

              {/* Contact Info */}
              <motion.section
                className="profile-section"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                <h2>Contact Information</h2>
                <div className="contact-info">
                  {lawyer.phone && (
                    <div className="contact-item">
                      <Phone size={18} />
                      <a href={`tel:${lawyer.phone}`}>{lawyer.phone}</a>
                    </div>
                  )}
                  {lawyer.user?.email && (
                    <div className="contact-item">
                      <Mail size={18} />
                      <a href={`mailto:${lawyer.user.email}`}>
                        {lawyer.user.email}
                      </a>
                    </div>
                  )}
                  {lawyer.website && (
                    <div className="contact-item">
                      <Globe size={18} />
                      <a
                        href={lawyer.website}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Visit Website <ExternalLink size={14} />
                      </a>
                    </div>
                  )}
                </div>
              </motion.section>

              {/* Location Map */}
              <motion.section
                className="profile-section map-section"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
              >
                <h2>
                  <MapPin size={20} />
                  Practice Location
                </h2>
                <div className="map-wrapper">
                  <div id="lawyer-profile-map" className="lawyer-map"></div>
                  {mapLoading && (
                    <div className="map-loading">
                      <div className="spinner" />
                      <p>Loading map...</p>
                    </div>
                  )}
                </div>
                {lawyer.location?.address && (
                  <p className="map-address">
                    <MapPin size={14} />
                    {lawyer.location.address}
                    {lawyer.location.city && `, ${lawyer.location.city}`}
                  </p>
                )}
                <button
                  className="btn btn-secondary btn-sm map-directions-btn"
                  onClick={openInGoogleMaps}
                >
                  <Navigation size={16} />
                  Get Directions on Google Maps
                </button>
              </motion.section>
            </div>

            {/* Right Column - Sidebar */}
            <div className="profile-sidebar">
              {/* Quick Stats */}
              <motion.div
                className="stats-card"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 }}
              >
                <h3>Quick Stats</h3>
                <div className="stat-item">
                  <Briefcase size={20} />
                  <div>
                    <span className="stat-value">
                      {lawyer.experience || 0} years
                    </span>
                    <span className="stat-label">Experience</span>
                  </div>
                </div>
                <div className="stat-item">
                  <Clock size={20} />
                  <div>
                    <span className="stat-value">
                      ₹{lawyer.hourlyRate || "N/A"}/hr
                    </span>
                    <span className="stat-label">Hourly Rate</span>
                  </div>
                </div>
                <div className="stat-item">
                  <MapPin size={20} />
                  <div>
                    <span className="stat-value">
                      {lawyer.location?.city || "Unknown"}
                    </span>
                    <span className="stat-label">Location</span>
                  </div>
                </div>
                {lawyer.distance && (
                  <div className="stat-item">
                    <MapPin size={20} />
                    <div>
                      <span className="stat-value">
                        {(lawyer.distance / 1000).toFixed(1)} km
                      </span>
                      <span className="stat-label">Distance</span>
                    </div>
                  </div>
                )}
              </motion.div>

              {/* Languages */}
              {lawyer.languages && lawyer.languages.length > 0 && (
                <motion.div
                  className="info-card"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 }}
                >
                  <h3>Languages</h3>
                  <div className="tags-list">
                    {lawyer.languages.map((lang, i) => (
                      <span key={i} className="tag">
                        {lang}
                      </span>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* Actions */}
              <motion.div
                className="action-card"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 }}
              >
                <Link
                  to={`/book/${lawyer._id}`}
                  className="btn btn-primary btn-block"
                >
                  <Calendar size={20} />
                  Book Consultation
                </Link>
                <button className="btn btn-secondary btn-block">
                  <MessageSquare size={20} />
                  Send Message
                </button>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LawyerProfile;
