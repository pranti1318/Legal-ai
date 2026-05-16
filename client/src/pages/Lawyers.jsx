import React, { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Filter,
  Star,
  MapPin,
  Briefcase,
  Clock,
  CheckCircle,
  ChevronDown,
  User,
  Crosshair,
  Map as MapIcon,
  Grid,
  RefreshCw,
  Navigation,
  ExternalLink,
  Users,
  Wifi,
  WifiOff,
  AlertCircle,
  X,
  Globe,
} from "lucide-react";
import api from "../services/api";
import supabase from "../services/supabase";
import { useSocket } from "../context/SocketContext";
import toast from "react-hot-toast";
import "./Lawyers.css";

// ─────────────────────────────────────────────────────────────────────────────
// Helper: render star rating
// ─────────────────────────────────────────────────────────────────────────────
const StarRating = ({ value, count }) => {
  const safeVal = parseFloat(value) || 0;
  const full = Math.floor(safeVal);
  const half = safeVal - full >= 0.5 ? 1 : 0;
  const empty = 5 - full - half;
  return (
    <span className="rating" title={`${safeVal.toFixed(1)} out of 5`}>
      {"★".repeat(full)}
      {half ? "½" : ""}
      {"☆".repeat(empty)}
      <span className="rating-val">{safeVal.toFixed(1)}</span>
      {count != null && <small>({count})</small>}
    </span>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Helper: source badge
// ─────────────────────────────────────────────────────────────────────────────
const SourceBadge = ({ lawyer }) => {
  if (lawyer.isGoogleResult) {
    return (
      <span className="source-badge badge-google" title="From Google Places">
        <Globe size={10} /> Google
      </span>
    );
  }
  if (lawyer.isGeoapifyResult) {
    return (
      <span className="source-badge badge-nearby" title="From Geoapify">
        <Navigation size={10} /> Nearby
      </span>
    );
  }
  if (lawyer.isVerified) {
    return (
      <span className="source-badge badge-verified" title="Verified lawyer">
        <CheckCircle size={10} /> Verified
      </span>
    );
  }
  return (
    <span className="source-badge badge-registered" title="Registered lawyer">
      <User size={10} /> Registered
    </span>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Helper: avatar background per source
// ─────────────────────────────────────────────────────────────────────────────
const avatarClass = (lawyer) => {
  if (lawyer.isGoogleResult) return "lawyer-avatar avatar-google";
  if (lawyer.isGeoapifyResult) return "lawyer-avatar avatar-nearby";
  if (lawyer.isVerified) return "lawyer-avatar avatar-verified";
  return "lawyer-avatar avatar-registered";
};

// ─────────────────────────────────────────────────────────────────────────────
// Helper: directions URL
// ─────────────────────────────────────────────────────────────────────────────
const directionsUrl = (lawyer) => {
  if (lawyer.googlePlaceId) {
    return `https://www.google.com/maps/place/?q=place_id:${lawyer.googlePlaceId}`;
  }
  const addr =
    lawyer.location?.address || lawyer.vicinity || lawyer.location?.city || "";
  return `https://maps.google.com/?q=${encodeURIComponent(addr)}`;
};

// ─────────────────────────────────────────────────────────────────────────────
// Dummy / fallback lawyers shown when DB is empty or API is unreachable
// ─────────────────────────────────────────────────────────────────────────────
const DUMMY_LAWYERS = [
  {
    _id: "dummy_1",
    isDummy: true,
    isVerified: true,
    user: { name: "Adv. Priya Sharma", avatar: null },
    specializations: ["Corporate Law", "Contract Law"],
    experience: 12,
    hourlyRate: 3000,
    location: {
      city: "New Delhi",
      state: "Delhi",
      address: "Connaught Place, New Delhi",
    },
    rating: { average: 4.8, count: 156 },
    bio: "Helping businesses navigate contracts without the headaches. Worked with 200+ startups on everything from NDAs to partnership agreements.",
  },
  {
    _id: "dummy_2",
    isDummy: true,
    isVerified: true,
    user: { name: "Adv. Rajesh Kumar", avatar: null },
    specializations: ["Criminal Law", "Civil Litigation"],
    experience: 15,
    hourlyRate: 2500,
    location: { city: "Mumbai", state: "Maharashtra", address: "Fort, Mumbai" },
    rating: { average: 4.6, count: 89 },
    bio: "Defending clients for 15 years. I believe everyone deserves a fair shot, and I fight hard to make sure they get it.",
  },
  {
    _id: "dummy_3",
    isDummy: true,
    isVerified: true,
    user: { name: "Adv. Ananya Gupta", avatar: null },
    specializations: ["Family Law", "Real Estate"],
    experience: 8,
    hourlyRate: 2000,
    location: {
      city: "Bangalore",
      state: "Karnataka",
      address: "MG Road, Bangalore",
    },
    rating: { average: 4.9, count: 203 },
    bio: "Family matters are tough. I help people through divorces, custody battles, and property disputes with empathy and straight talk.",
  },
  {
    _id: "dummy_4",
    isDummy: true,
    isVerified: true,
    user: { name: "Adv. Vikram Singh", avatar: null },
    specializations: ["Intellectual Property", "Tax Law"],
    experience: 10,
    hourlyRate: 3500,
    location: {
      city: "New Delhi",
      state: "Delhi",
      address: "Nehru Place, New Delhi",
    },
    rating: { average: 4.7, count: 124 },
    bio: "Protecting creative work and helping businesses with tax strategy. I make IP law less confusing and more actionable.",
  },
  {
    _id: "dummy_5",
    isDummy: true,
    isVerified: false,
    user: { name: "Adv. Meera Patel", avatar: null },
    specializations: ["Employment Law", "Corporate Law"],
    experience: 7,
    hourlyRate: 1800,
    location: {
      city: "Ahmedabad",
      state: "Gujarat",
      address: "CG Road, Ahmedabad",
    },
    rating: { average: 4.5, count: 67 },
    bio: "Workplace issues? I've seen it all — wrongful termination, harassment, contract disputes. Fair solutions for employees and employers.",
  },
  {
    _id: "dummy_6",
    isDummy: true,
    isVerified: true,
    user: { name: "Adv. Arjun Reddy", avatar: null },
    specializations: ["Immigration Law"],
    experience: 9,
    hourlyRate: 2200,
    location: {
      city: "Hyderabad",
      state: "Telangana",
      address: "Banjara Hills, Hyderabad",
    },
    rating: { average: 4.8, count: 145 },
    bio: "Helping families reunite and professionals build careers abroad. Immigration is complex, but I make the process clear and manageable.",
  },
  {
    _id: "dummy_7",
    isDummy: true,
    isVerified: true,
    user: { name: "Adv. Sunita Iyer", avatar: null },
    specializations: ["Banking & Finance", "Corporate Law"],
    experience: 14,
    hourlyRate: 4000,
    location: {
      city: "Chennai",
      state: "Tamil Nadu",
      address: "Anna Salai, Chennai",
    },
    rating: { average: 4.7, count: 98 },
    bio: "Specialising in banking regulations, loan restructuring, and corporate finance for over a decade. Trusted by leading banks and NBFCs.",
  },
  {
    _id: "dummy_8",
    isDummy: true,
    isVerified: false,
    user: { name: "Adv. Rohan Desai", avatar: null },
    specializations: ["Civil Litigation", "Real Estate"],
    experience: 5,
    hourlyRate: 1500,
    location: { city: "Pune", state: "Maharashtra", address: "FC Road, Pune" },
    rating: { average: 4.3, count: 41 },
    bio: "Young, sharp, and driven. I handle civil disputes and property matters with attention to detail and relentless follow-through.",
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────
const SPECIALIZATIONS = [
  "Corporate Law",
  "Criminal Law",
  "Family Law",
  "Real Estate",
  "Intellectual Property",
  "Tax Law",
  "Employment Law",
  "Immigration Law",
  "Civil Litigation",
  "Contract Law",
];

const INDIAN_CITIES = {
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

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────
const Lawyers = () => {
  // ── State ──────────────────────────────────────────────────────────────────
  const [lawyers, setLawyers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState(false);
  const [viewMode, setViewMode] = useState("grid"); // 'grid' | 'map'
  const [selectedLawyer, setSelectedLawyer] = useState(null);
  const [mapLoading, setMapLoading] = useState(false);
  const [mapInstance, setMapInstance] = useState(null);
  const [markers, setMarkers] = useState([]);

  const [filters, setFilters] = useState({
    specialization: "",
    city: "",
    minRating: "",
    maxRate: "",
    lat: null,
    lng: null,
    radius: 50,
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // Nearby
  const [locationLoading, setLocationLoading] = useState(false);
  const [nearbyActive, setNearbyActive] = useState(false);

  // Realtime
  const [realtimeActive, setRealtimeActive] = useState(false);
  const realtimeChannelRef = useRef(null);

  // DB lawyer count (before location mixing)
  const [dbCount, setDbCount] = useState(0);

  // Socket
  const { socket } = useSocket();

  // ── Fetch Lawyers ──────────────────────────────────────────────────────────
  const fetchLawyers = useCallback(
    async (showToastOnEmpty = true) => {
      setLoading(true);
      setApiError(false);
      try {
        const params = new URLSearchParams();
        if (filters.specialization)
          params.append("specialization", filters.specialization);
        if (filters.city) params.append("city", filters.city);
        if (filters.minRating) params.append("minRating", filters.minRating);
        if (filters.maxRate) params.append("maxRate", filters.maxRate);
        if (filters.lat != null && filters.lng != null) {
          params.append("lat", filters.lat);
          params.append("lng", filters.lng);
          params.append("radius", filters.radius);
        }

        const response = await api.get(`/lawyers?${params.toString()}`);
        const data = response.data?.data || response.data || [];
        const lawyersArray = Array.isArray(data) ? data : [];

        // Count DB lawyers (non-google, non-geoapify)
        const dbLawyers = lawyersArray.filter(
          (l) => !l.isGoogleResult && !l.isGeoapifyResult,
        );
        setDbCount(dbLawyers.length);
        // If DB returned nothing, show dummy lawyers as placeholders
        setLawyers(lawyersArray.length > 0 ? lawyersArray : DUMMY_LAWYERS);

        if (
          lawyersArray.length === 0 &&
          showToastOnEmpty &&
          (filters.lat || filters.city)
        ) {
          toast("No lawyers found in that area. Try adjusting your filters.", {
            icon: "🔍",
            id: "no-lawyers",
          });
        }
      } catch (err) {
        console.error("[Lawyers] Fetch error:", err);
        setApiError(true);
        // API unreachable — show dummy lawyers so page isn't blank
        setLawyers(DUMMY_LAWYERS);
        setDbCount(0);
      } finally {
        setLoading(false);
      }
    },
    [filters],
  );

  // Fetch on mount + whenever filters change
  useEffect(() => {
    fetchLawyers();
  }, [fetchLawyers]);

  // ── Supabase Realtime ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!supabase) {
      // Supabase not configured — skip gracefully
      return;
    }

    let channel;
    try {
      channel = supabase
        .channel("lawyers-channel")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "lawyers" },
          (payload) => {
            if (payload.eventType === "INSERT") {
              toast.success("A new lawyer just joined!", {
                icon: "🎉",
                duration: 4000,
              });
              fetchLawyers(false);
            } else if (payload.eventType === "UPDATE") {
              toast("Lawyer profile updated", {
                icon: "✏️",
                duration: 3000,
              });
              fetchLawyers(false);
            } else if (payload.eventType === "DELETE") {
              fetchLawyers(false);
            }
          },
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            setRealtimeActive(true);
          } else {
            setRealtimeActive(false);
          }
        });

      realtimeChannelRef.current = channel;
    } catch (err) {
      console.warn("[Lawyers] Supabase realtime setup failed:", err);
      setRealtimeActive(false);
    }

    return () => {
      if (realtimeChannelRef.current) {
        try {
          supabase.removeChannel(realtimeChannelRef.current);
        } catch (_) {}
        realtimeChannelRef.current = null;
      }
      setRealtimeActive(false);
    };
    // We only want this to run once (on mount / unmount)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Socket.IO listener ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!socket) return;
    const handleLawyerUpdated = () => {
      fetchLawyers(false);
    };
    socket.on("lawyerUpdated", handleLawyerUpdated);
    return () => {
      socket.off("lawyerUpdated", handleLawyerUpdated);
    };
  }, [socket, fetchLawyers]);

  // ── Map init ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (viewMode === "map" && !mapInstance) {
      initMap();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

  useEffect(() => {
    if (viewMode === "map" && mapInstance) {
      updateMapMarkers(filteredLawyers);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lawyers, viewMode, mapInstance]);

  const initMap = async () => {
    setMapLoading(true);
    try {
      if (!document.getElementById("leaflet-css")) {
        const link = document.createElement("link");
        link.id = "leaflet-css";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }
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
      const map = L.map("lawyers-map-container").setView([20.5937, 78.9629], 5);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 18,
      }).addTo(map);
      setMapInstance(map);

      if (filters.city && INDIAN_CITIES[filters.city]) {
        const { lat, lng } = INDIAN_CITIES[filters.city];
        map.setView([lat, lng], 12);
      }
    } catch (err) {
      console.error("[Lawyers] Map init error:", err);
      toast.error("Failed to load map", { id: "map-load-failed" });
    } finally {
      setMapLoading(false);
    }
  };

  const updateMapMarkers = (data) => {
    if (!mapInstance || !data.length) return;
    try {
      const L = window.L;
      markers.forEach((m) => m.remove());
      const newMarkers = [];

      data.forEach((lawyer) => {
        let lat, lng;
        if (lawyer.location?.coordinates?.coordinates) {
          [lng, lat] = lawyer.location.coordinates.coordinates;
        } else if (
          lawyer.location?.coordinates?.lat &&
          lawyer.location?.coordinates?.lng
        ) {
          lat = lawyer.location.coordinates.lat;
          lng = lawyer.location.coordinates.lng;
        } else if (filters.lat && filters.lng) {
          lat = filters.lat + (Math.random() - 0.5) * 0.1;
          lng = filters.lng + (Math.random() - 0.5) * 0.1;
        } else if (filters.city && INDIAN_CITIES[filters.city]) {
          lat = INDIAN_CITIES[filters.city].lat + (Math.random() - 0.5) * 0.1;
          lng = INDIAN_CITIES[filters.city].lng + (Math.random() - 0.5) * 0.1;
        } else {
          lat = 20.5937 + (Math.random() - 0.5) * 10;
          lng = 78.9629 + (Math.random() - 0.5) * 10;
        }

        const pinClass = lawyer.isGoogleResult
          ? "google"
          : lawyer.isGeoapifyResult
            ? "nearby"
            : lawyer.isVerified
              ? "verified"
              : "registered";

        const icon = L.divIcon({
          className: "custom-lawyer-marker",
          html: `<div class="lawyer-marker-pin pin-${pinClass}"><span>${lawyer.user?.name?.charAt(0) || "L"}</span></div>`,
          iconSize: [40, 40],
          iconAnchor: [20, 40],
          popupAnchor: [0, -40],
        });

        const marker = L.marker([lat, lng], { icon })
          .addTo(mapInstance)
          .bindPopup(
            `<div class="lawyer-popup">
              <h4>${lawyer.user?.name || lawyer.name || "Lawyer"}</h4>
              <p class="lawyer-popup-spec">${(lawyer.specializations || []).slice(0, 2).join(", ") || "General Practice"}</p>
              <p class="lawyer-popup-location">📍 ${lawyer.location?.city || lawyer.location?.address || lawyer.vicinity || "N/A"}</p>
              <p class="lawyer-popup-rating">⭐ ${(lawyer.rating?.average || lawyer.rating || 0).toFixed?.(1) || "N/A"} (${lawyer.rating?.count || 0})</p>
              ${lawyer._id && !lawyer.isGoogleResult && !lawyer.isGeoapifyResult ? `<a href="/lawyers/${lawyer._id}" class="lawyer-popup-link">View Profile</a>` : `<a href="${directionsUrl(lawyer)}" target="_blank" rel="noreferrer" class="lawyer-popup-link">Get Directions</a>`}
            </div>`,
            { maxWidth: 250 },
          )
          .on("click", () => setSelectedLawyer(lawyer));

        newMarkers.push(marker);
      });

      setMarkers(newMarkers);
      if (newMarkers.length > 0) {
        const group = L.featureGroup(newMarkers);
        mapInstance.fitBounds(group.getBounds().pad(0.1));
      }
    } catch (err) {
      console.error("[Lawyers] Map marker error:", err);
    }
  };

  // ── Nearby / Geolocation ───────────────────────────────────────────────────
  const handleNearbySearch = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by your browser.", {
        id: "geo-unsupported",
      });
      return;
    }
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFilters((prev) => ({
          ...prev,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          city: "",
        }));
        setNearbyActive(true);
        setLocationLoading(false);
        toast.success("Location found! Searching within 50 km…", {
          icon: "📍",
        });
        if (viewMode === "map") setMapInstance(null);
      },
      (err) => {
        console.warn("[Lawyers] Geolocation error:", err);
        toast.error(
          err.code === 1
            ? "Location access denied. Please allow location in your browser."
            : "Unable to get your location. Try again.",
          { id: "geo-failed" },
        );
        setLocationLoading(false);
      },
      { timeout: 10000, maximumAge: 60000 },
    );
  };

  const clearLocation = () => {
    setFilters((prev) => ({ ...prev, lat: null, lng: null }));
    setNearbyActive(false);
    if (viewMode === "map") setMapInstance(null);
  };

  // ── Filters ────────────────────────────────────────────────────────────────
  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    if (viewMode === "map") setMapInstance(null);
  };

  const handleCitySelect = (cityName) => {
    handleFilterChange("city", cityName);
  };

  // ── Client-side search ─────────────────────────────────────────────────────
  const filteredLawyers = lawyers.filter((lawyer) => {
    if (!searchTerm) return true;
    const s = searchTerm.toLowerCase();
    const name = (lawyer.user?.name || lawyer.name || "").toLowerCase();
    const specs = (lawyer.specializations || []).map((x) => x.toLowerCase());
    const city = (lawyer.location?.city || lawyer.vicinity || "").toLowerCase();
    return (
      name.includes(s) || specs.some((sp) => sp.includes(s)) || city.includes(s)
    );
  });

  // ── Empty-state logic ──────────────────────────────────────────────────────
  const isLocationSet = filters.lat != null && filters.lng != null;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="lawyers-page">
      {/* ── HEADER ─────────────────────────────────────────────────────────── */}
      <div className="lawyers-header">
        <div className="container">
          <div className="lawyers-header-top">
            <h1>Find a Lawyer Who Gets It</h1>
            {realtimeActive && (
              <span className="live-indicator" title="Live updates active">
                <span className="live-dot" />
                Live
              </span>
            )}
          </div>
          <p>
            Real lawyers with real experience — browse our full directory or
            find one near you
          </p>

          {/* ── Search bar ───────────────────────────────────────────────── */}
          <div className="search-bar">
            <Search size={20} />
            <input
              type="text"
              placeholder="Search by name, specialization, or city…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />

            {/* Nearby chip inside search bar */}
            {isLocationSet && (
              <span className="filter-badge">
                <MapPin size={12} />
                Nearby (within {filters.radius} km)
                <button
                  onClick={clearLocation}
                  aria-label="Clear location filter"
                >
                  ×
                </button>
              </span>
            )}

            {/* Location button */}
            <button
              className={`location-btn ${isLocationSet ? "active" : ""}`}
              onClick={isLocationSet ? clearLocation : handleNearbySearch}
              title={isLocationSet ? "Clear location" : "Use my location"}
              disabled={locationLoading}
            >
              {locationLoading ? (
                <div className="spinner-sm" />
              ) : (
                <Crosshair size={20} />
              )}
            </button>

            {/* Filters toggle */}
            <button
              className="filter-toggle"
              onClick={() => setShowFilters((v) => !v)}
            >
              <Filter size={16} />
              Filters
              <ChevronDown size={14} className={showFilters ? "rotated" : ""} />
            </button>

            {/* View toggle */}
            <div className="view-toggle">
              <button
                className={`view-btn ${viewMode === "grid" ? "active" : ""}`}
                onClick={() => setViewMode("grid")}
                title="Grid view"
              >
                <Grid size={16} />
              </button>
              <button
                className={`view-btn ${viewMode === "map" ? "active" : ""}`}
                onClick={() => setViewMode("map")}
                title="Map view"
              >
                <MapIcon size={16} />
              </button>
            </div>
          </div>

          {/* ── Filters panel ────────────────────────────────────────────── */}
          <AnimatePresence>
            {showFilters && (
              <motion.div
                className="filters-panel"
                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                animate={{ opacity: 1, height: "auto", marginTop: "1.5rem" }}
                exit={{ opacity: 0, height: 0, marginTop: 0 }}
                transition={{ duration: 0.2 }}
              >
                <div className="filter-group">
                  <label>Specialization</label>
                  <select
                    value={filters.specialization}
                    onChange={(e) =>
                      handleFilterChange("specialization", e.target.value)
                    }
                  >
                    <option value="">All Specializations</option>
                    {SPECIALIZATIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="filter-group">
                  <label>City</label>
                  <select
                    value={filters.city}
                    onChange={(e) => handleCitySelect(e.target.value)}
                    disabled={isLocationSet}
                  >
                    <option value="">All Cities</option>
                    {Object.keys(INDIAN_CITIES).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  {isLocationSet && (
                    <small
                      style={{
                        color: "var(--text-muted)",
                        fontSize: "0.8rem",
                        marginTop: "0.25rem",
                        display: "block",
                      }}
                    >
                      Clear location to search by city
                    </small>
                  )}
                </div>

                <div className="filter-group">
                  <label>Min Rating</label>
                  <select
                    value={filters.minRating}
                    onChange={(e) =>
                      handleFilterChange("minRating", e.target.value)
                    }
                  >
                    <option value="">Any Rating</option>
                    <option value="3">3+ Stars</option>
                    <option value="4">4+ Stars</option>
                    <option value="4.5">4.5+ Stars</option>
                  </select>
                </div>

                <div className="filter-group">
                  <label>Max Rate (₹/hr)</label>
                  <input
                    type="number"
                    placeholder="e.g. 5000"
                    value={filters.maxRate}
                    onChange={(e) =>
                      handleFilterChange("maxRate", e.target.value)
                    }
                  />
                </div>

                {isLocationSet && (
                  <div className="filter-group">
                    <label>Search Radius (km)</label>
                    <input
                      type="number"
                      value={filters.radius}
                      min="1"
                      max="500"
                      onChange={(e) =>
                        handleFilterChange("radius", e.target.value)
                      }
                    />
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ── MAIN CONTENT ──────────────────────────────────────────────────── */}
      <div className="lawyers-content">
        <div className="container">
          {/* ── Find Nearby button + Stats bar ───────────────────────────── */}
          <div className="toolbar-row">
            {/* Nearby CTA */}
            {!isLocationSet ? (
              <button
                className="nearby-btn"
                onClick={handleNearbySearch}
                disabled={locationLoading}
              >
                {locationLoading ? (
                  <div className="spinner-sm" />
                ) : (
                  <Navigation size={16} />
                )}
                {locationLoading
                  ? "Detecting location…"
                  : "Find Nearby Lawyers (50 km)"}
              </button>
            ) : (
              <button
                className="nearby-btn nearby-btn--active"
                onClick={clearLocation}
              >
                <X size={14} />
                Clear Nearby Search
              </button>
            )}

            {/* Refresh */}
            <button
              className="refresh-btn"
              onClick={() => fetchLawyers(false)}
              title="Refresh list"
              disabled={loading}
            >
              <RefreshCw size={15} className={loading ? "spin" : ""} />
            </button>
          </div>

          {/* Stats bar */}
          <div className="stats-bar">
            <div className="stats-item">
              <Users size={15} />
              <span>
                <strong>{dbCount}</strong> registered lawyers in DB
              </span>
            </div>
            <div className="stats-separator" />
            <div className="stats-item">
              {realtimeActive ? (
                <Wifi size={15} className="stats-online" />
              ) : (
                <WifiOff size={15} className="stats-offline" />
              )}
              <span
                className={realtimeActive ? "stats-online" : "stats-offline"}
              >
                {realtimeActive ? "Live updates on" : "No live updates"}
              </span>
            </div>
            <div className="stats-separator" />
            <div className="stats-item">
              <span>
                Showing <strong>{filteredLawyers.length}</strong> lawyer
                {filteredLawyers.length !== 1 ? "s" : ""}
                {isLocationSet && " within 50 km"}
              </span>
            </div>
            {apiError && (
              <>
                <div className="stats-separator" />
                <div className="stats-item stats-error">
                  <AlertCircle size={14} />
                  <span>API unreachable — results may be outdated</span>
                </div>
              </>
            )}
          </div>

          {/* ── Loading ───────────────────────────────────────────────────── */}
          {loading ? (
            <div className="loading-state">
              <div className="spinner" />
              <p>Loading lawyers…</p>
            </div>
          ) : viewMode === "map" ? (
            /* ── MAP VIEW ───────────────────────────────────────────────── */
            <div className="map-view-container">
              <div id="lawyers-map-container" className="lawyers-map" />
              {mapLoading && (
                <div className="map-loading-overlay">
                  <div className="spinner" />
                  <p>Loading map…</p>
                </div>
              )}
              {selectedLawyer && (
                <div className="lawyer-preview-card">
                  <div className="preview-header">
                    <div className={avatarClass(selectedLawyer)}>
                      {(selectedLawyer.user?.name || selectedLawyer.name || "L")
                        .charAt(0)
                        .toUpperCase()}
                    </div>
                    <div className="preview-info">
                      <h4>
                        {selectedLawyer.user?.name || selectedLawyer.name}
                      </h4>
                      <span className="preview-rating">
                        <Star size={13} fill="currentColor" />
                        {(
                          selectedLawyer.rating?.average ||
                          selectedLawyer.rating ||
                          0
                        ).toFixed?.(1) || "N/A"}
                      </span>
                    </div>
                    <button
                      className="preview-close"
                      onClick={() => setSelectedLawyer(null)}
                    >
                      ×
                    </button>
                  </div>
                  <p className="preview-location">
                    <MapPin size={13} />
                    {selectedLawyer.location?.city ||
                      selectedLawyer.vicinity ||
                      "Location not specified"}
                  </p>
                  <div className="preview-tags">
                    {(selectedLawyer.specializations || [])
                      .slice(0, 2)
                      .map((sp, i) => (
                        <span key={i} className="spec-tag">
                          {sp}
                        </span>
                      ))}
                  </div>
                  <div className="preview-actions">
                    {selectedLawyer._id &&
                    !selectedLawyer.isGoogleResult &&
                    !selectedLawyer.isGeoapifyResult ? (
                      <Link
                        to={`/lawyers/${selectedLawyer._id}`}
                        className="btn btn-secondary btn-sm"
                      >
                        View Profile
                      </Link>
                    ) : (
                      <a
                        href={directionsUrl(selectedLawyer)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-secondary btn-sm"
                      >
                        Get Directions
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : filteredLawyers.length === 0 ? (
            /* ── EMPTY STATE ────────────────────────────────────────────── */
            <div className="empty-state">
              <User size={52} />
              {isLocationSet ? (
                <>
                  <h3>No lawyers found within 50 km</h3>
                  <p>
                    Try a larger radius or clear the location filter to browse
                    all registered lawyers.
                  </p>
                  <button
                    className="btn btn-secondary"
                    onClick={clearLocation}
                    style={{ marginTop: "1rem" }}
                  >
                    Show All Lawyers
                  </button>
                </>
              ) : apiError ? (
                <>
                  <h3>Could not load lawyers</h3>
                  <p>Check your connection and try again.</p>
                  <button
                    className="btn btn-primary"
                    onClick={() => fetchLawyers(false)}
                    style={{ marginTop: "1rem" }}
                  >
                    Retry
                  </button>
                </>
              ) : (
                <>
                  <h3>No lawyers registered yet</h3>
                  <p>
                    Be the first!{" "}
                    <Link to="/register" className="link-accent">
                      Register as a lawyer
                    </Link>
                  </p>
                </>
              )}
            </div>
          ) : (
            /* ── GRID VIEW ──────────────────────────────────────────────── */
            <div className="lawyers-grid">
              {filteredLawyers.map((lawyer, index) => {
                const name = lawyer.user?.name || lawyer.name || "Unknown";
                const rating =
                  typeof lawyer.rating === "object"
                    ? lawyer.rating?.average
                    : lawyer.rating;
                const ratingCount =
                  typeof lawyer.rating === "object"
                    ? lawyer.rating?.count
                    : undefined;
                const city =
                  lawyer.location?.city ||
                  lawyer.vicinity ||
                  lawyer.location?.address ||
                  null;
                const isExternal =
                  lawyer.isGoogleResult || lawyer.isGeoapifyResult;
                const isDummy = lawyer.isDummy === true;
                const hasRealId = lawyer._id && !isExternal && !isDummy;

                return (
                  <motion.div
                    key={
                      lawyer._id || lawyer.googlePlaceId || `lawyer-${index}`
                    }
                    className="lawyer-card"
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      delay: Math.min(index * 0.04, 0.4),
                      duration: 0.3,
                    }}
                    layout
                  >
                    {/* ── Card header ─────────────────────────────────── */}
                    <div className="lawyer-header">
                      <div className={avatarClass(lawyer)}>
                        {name.charAt(0).toUpperCase()}
                      </div>
                      <div className="lawyer-info">
                        <div className="lawyer-name-row">
                          <h3>{name}</h3>
                          {isDummy ? (
                            <span className="source-badge badge-demo">
                              Demo
                            </span>
                          ) : (
                            <SourceBadge lawyer={lawyer} />
                          )}
                        </div>
                        <div className="lawyer-meta">
                          <StarRating value={rating} count={ratingCount} />
                          {lawyer.distance != null && (
                            <span className="distance-badge">
                              <Navigation size={11} />
                              {typeof lawyer.distance === "number"
                                ? `${lawyer.distance.toFixed(1)} km`
                                : lawyer.distance}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* ── Bio ─────────────────────────────────────────── */}
                    {(lawyer.bio || lawyer.editorial_summary?.overview) && (
                      <p className="lawyer-bio">
                        {lawyer.bio || lawyer.editorial_summary?.overview}
                      </p>
                    )}

                    {/* ── Specialization tags ──────────────────────────── */}
                    {(lawyer.specializations || []).length > 0 && (
                      <div className="lawyer-tags">
                        {lawyer.specializations.slice(0, 3).map((sp, i) => (
                          <span key={i} className="spec-tag">
                            {sp}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* ── Details row ─────────────────────────────────── */}
                    <div className="lawyer-details">
                      {city && (
                        <div className="detail-item">
                          <MapPin size={14} />
                          <span>{city}</span>
                        </div>
                      )}
                      {!isExternal && lawyer.experience > 0 && (
                        <div className="detail-item">
                          <Briefcase size={14} />
                          <span>{lawyer.experience} yrs exp</span>
                        </div>
                      )}
                      {!isExternal && lawyer.hourlyRate > 0 && (
                        <div className="detail-item">
                          <Clock size={14} />
                          <span>₹{lawyer.hourlyRate}/hr</span>
                        </div>
                      )}
                    </div>

                    {/* ── Actions ────────────────────────────────────────────────── */}
                    <div className="lawyer-actions">
                      {isDummy && (
                        <span className="dummy-action-note">
                          Register to see real profiles &amp; book
                        </span>
                      )}
                      {hasRealId && (
                        <Link
                          to={`/lawyers/${lawyer._id}`}
                          className="btn btn-secondary btn-sm"
                        >
                          View Profile
                        </Link>
                      )}
                      {isExternal && (
                        <a
                          href={directionsUrl(lawyer)}
                          target="_blank"
                          rel="noreferrer"
                          className="directions-btn"
                        >
                          <Navigation size={14} />
                          Get Directions
                          <ExternalLink size={12} />
                        </a>
                      )}
                      {hasRealId && (
                        <Link
                          to={`/book/${lawyer._id}`}
                          className="btn btn-primary btn-sm"
                        >
                          Book Consultation
                        </Link>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Inline styles for map & marker components ─────────────────────── */}
      <style>{`
        .lawyers-map {
          height: 600px;
          border-radius: var(--radius-lg);
          border: 1px solid var(--border-color);
        }
        .custom-lawyer-marker { background: none; border: none; }
        .lawyer-marker-pin {
          width: 40px; height: 40px;
          border-radius: 50% 50% 50% 0;
          display: flex; align-items: center; justify-content: center;
          color: white; font-weight: bold; font-size: 14px;
          transform: rotate(-45deg);
          box-shadow: 0 2px 8px rgba(0,0,0,0.3);
          border: 2px solid white;
          background: var(--accent-primary);
        }
        .lawyer-marker-pin.pin-verified { background: #10b981; }
        .lawyer-marker-pin.pin-google   { background: #4285f4; }
        .lawyer-marker-pin.pin-nearby   { background: #f97316; }
        .lawyer-marker-pin.pin-registered { background: #6366f1; }
        .lawyer-marker-pin span { transform: rotate(45deg); }
        .lawyer-popup { font-family: inherit; }
        .lawyer-popup h4 { margin: 0 0 4px; color: var(--text-primary); }
        .lawyer-popup-spec  { margin: 0 0 4px; color: var(--accent-primary); font-size: 0.85rem; }
        .lawyer-popup-location,
        .lawyer-popup-rating { margin: 4px 0; font-size: 0.85rem; color: var(--text-secondary); }
        .lawyer-popup-link {
          display: inline-block; margin-top: 8px; padding: 5px 10px;
          background: var(--accent-primary); color: white;
          border-radius: 4px; text-decoration: none; font-size: 0.8rem;
        }
        .map-view-container { position: relative; }
        .map-loading-overlay {
          position: absolute; inset: 0;
          background: rgba(255,255,255,0.88);
          display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          z-index: 1000; border-radius: var(--radius-lg);
        }
        .map-loading-overlay .spinner { margin-bottom: 0.75rem; }
        .lawyer-preview-card {
          position: absolute; bottom: 20px; left: 20px; right: 20px;
          background: var(--bg-card); border-radius: var(--radius-lg);
          padding: 1rem; box-shadow: var(--shadow-lg);
          z-index: 1001; border: 1px solid var(--border-color);
        }
        .preview-header { display: flex; align-items: center; gap: 1rem; margin-bottom: 0.75rem; }
        .preview-info { flex: 1; }
        .preview-info h4 { margin: 0; font-size: 1rem; }
        .preview-rating { display: flex; align-items: center; gap: 0.25rem; color: #f59e0b; font-size: 0.85rem; }
        .preview-close { background: none; border: none; font-size: 1.5rem; color: var(--text-muted); cursor: pointer; line-height: 1; }
        .preview-location { display: flex; align-items: center; gap: 0.5rem; color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 0.75rem; }
        .preview-tags { display: flex; gap: 0.5rem; margin-bottom: 1rem; }
        .preview-actions { display: flex; gap: 0.75rem; }
        .preview-actions .btn { flex: 1; }
        .view-toggle { display: flex; gap: 0.25rem; }
        .view-btn {
          width: 34px; height: 34px; border-radius: var(--radius-md);
          background: var(--bg-tertiary); border: 1px solid var(--border-color);
          color: var(--text-muted); cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          transition: all var(--transition-fast);
        }
        .view-btn:hover { border-color: var(--accent-primary); color: var(--accent-primary); }
        .view-btn.active { background: var(--accent-primary); border-color: var(--accent-primary); color: white; }
        .refresh-btn {
          background: none; border: none; color: var(--text-muted);
          cursor: pointer; padding: 0.35rem;
          display: flex; align-items: center; transition: color var(--transition-fast);
          border-radius: var(--radius-sm);
        }
        .refresh-btn:hover { color: var(--accent-primary); }
        .refresh-btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .spin { animation: spin 1s linear infinite; }
        .leaflet-container { font-family: inherit; }
        .link-accent { color: var(--accent-primary); text-decoration: underline; }
      `}</style>
    </div>
  );
};

export default Lawyers;
