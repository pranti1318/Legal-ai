const supabase = require("../config/supabase");
const geoapifyMapsService = require("../services/googleMapsService"); // Reusing existing services
const googlePlacesService = require("../services/googlePlacesService");

// @desc    Get all verified lawyers (with filters)
// @route   GET /api/lawyers
// @access  Public
exports.getLawyers = async (req, res) => {
  try {
    const {
      specialization,
      city,
      minRating,
      maxRate,
      minExperience,
      page = 1,
      limit = 10,
      sortBy = "rating_average",
      order = "desc",
    } = req.query;

    if (!supabase) {
      return res
        .status(500)
        .json({ success: false, message: "Supabase not configured" });
    }

    // Geospatial search - support both coordinates and city name
    let { lat, lng, radius = 50 } = req.query; // radius in km
    let geoapifyResults = [];
    let googleResults = [];

    // If city is provided but no coordinates, geocode the city first
    if (city && !lat && !lng) {
      try {
        let geocoded = await googlePlacesService.geocodeCity(city);
        if (!geocoded) geocoded = await geoapifyMapsService.geocodeCity(city);

        if (geocoded) {
          lat = geocoded.lat;
          lng = geocoded.lng;
        }
      } catch (err) {
        console.error("Geocoding error:", err);
      }
    }

    if (lat && lng) {
      try {
        googleResults = await googlePlacesService.findLawyersNearby(
          lat,
          lng,
          parseFloat(radius) * 1000,
        );
      } catch (err) {}
      try {
        geoapifyResults = await geoapifyMapsService.findLawyersNearby(
          lat,
          lng,
          parseFloat(radius) * 1000,
        );
      } catch (err) {}
    }

    // Build Supabase query
    let query = supabase.from("lawyers").select(
      `
                *,
                user:user_id (id, name, email, avatar, phone)
            `,
      { count: "exact" },
    );

    // No is_verified filter — return all registered lawyers

    if (specialization) {
      // Postgres array contains operator
      query = query.contains("specializations", [specialization]);
    }

    /*
     * Since location is stored as JSONB with a 'city' key: location->>'city'
     */
    if (city && !lat && !lng) {
      query = query.ilike("location->>city", `%${city}%`);
    }

    if (minRating) {
      query = query.gte("rating_average", parseFloat(minRating));
    }

    if (maxRate) {
      query = query.lte("hourly_rate", parseFloat(maxRate));
    }

    if (minExperience) {
      query = query.gte("experience", parseInt(minExperience));
    }

    // In a real app we might use PostGIS for location based query.
    // We will skip complicated DB sorting by distance for now, and rely on google/geoapify

    const skip = (parseInt(page) - 1) * parseInt(limit);

    let sortColumn = sortBy === "rating.average" ? "rating_average" : sortBy;
    query = query.order(sortColumn, { ascending: order === "asc" });
    query = query.range(skip, skip + parseInt(limit) - 1);

    const { data: dbLawyersData, count, error } = await query;
    let dbLawyers = dbLawyersData || [];

    // We need to map Supabase fields to the current frontend UI structure
    // UI expects: _id, user.name, specializations, experience, hourlyRate, rating.average, rating.count
    dbLawyers = dbLawyers.map((l) => ({
      _id: l.id,
      user: l.user,
      specializations: l.specializations || [],
      experience: l.experience || 0,
      hourlyRate: l.hourly_rate || 0,
      location: {
        city: l.city || l.location?.city || "",
        state: l.state || l.location?.state || "",
        country: l.country || "India",
        address: l.formatted_address || l.location?.address || "",
        coordinates:
          l.latitude && l.longitude
            ? {
                lat: l.latitude,
                lng: l.longitude,
              }
            : null,
      },
      rating: { average: l.rating_average || 0, count: l.rating_count || 0 },
      bio: l.bio || "",
      isVerified: l.is_verified,
      barNumber: l.bar_number,
      languages: l.languages || [],
      education: l.education || [],
      isSupabaseResult: true,
    }));

    let allLawyers = dbLawyers;
    if (parseInt(page) === 1) {
      allLawyers = [...dbLawyers, ...googleResults, ...geoapifyResults];
    }

    const combinedTotal =
      (count || 0) + googleResults.length + geoapifyResults.length;

    res.status(200).json({
      success: true,
      count: allLawyers.length,
      total: combinedTotal,
      totalPages: Math.ceil(combinedTotal / parseInt(limit)),
      currentPage: parseInt(page),
      data: allLawyers,
    });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ success: false, message: "Server error fetching lawyers" });
  }
};

// @desc    Get single lawyer
// @route   GET /api/lawyers/:id
exports.getLawyer = async (req, res) => {
  try {
    if (!supabase)
      return res
        .status(500)
        .json({ success: false, message: "Database not configured" });

    const lawyerId = req.params.id;

    // Supabase requires UUID. If it's a mongoid length (24), it will error, but we'll try catching
    if (lawyerId.length !== 36 && !lawyerId.includes("-")) {
      return res
        .status(404)
        .json({ success: false, message: "Lawyer not found" });
    }

    const { data: lawyer, error } = await supabase
      .from("lawyers")
      .select(
        `
                *,
                user:user_id (id, name, email, avatar, phone)
            `,
      )
      .eq("id", lawyerId)
      .single();

    if (error || !lawyer) {
      return res
        .status(404)
        .json({ success: false, message: "Lawyer not found" });
    }

    const mappedLawyer = {
      _id: lawyer.id,
      user: lawyer.user,
      specializations: lawyer.specializations || [],
      experience: lawyer.experience || 0,
      hourlyRate: lawyer.hourly_rate || 0,
      location: lawyer.location || {},
      rating: {
        average: lawyer.rating_average || 0,
        count: lawyer.rating_count || 0,
      },
      bio: lawyer.bio || "",
      isVerified: lawyer.is_verified,
      barNumber: lawyer.bar_number,
      education: lawyer.education || [],
      languages: lawyer.languages || [],
      availability: lawyer.availability || [],
    };

    // Reviews would be mapped similarly when reviews table is queried

    res.status(200).json({
      success: true,
      data: {
        ...mappedLawyer,
        reviews: [], // Replace with review fetching if needed
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// @desc    Update lawyer profile
// @route   PUT /api/lawyers/profile
exports.updateProfile = async (req, res) => {
  try {
    const allowedUpdates = [
      "specializations",
      "barNumber",
      "experience",
      "bio",
      "education",
      "hourlyRate",
      "languages",
      "location",
    ];

    const updates = {};
    for (const field of allowedUpdates) {
      if (req.body[field] !== undefined) {
        let dbField = field;
        if (field === "barNumber") dbField = "bar_number";
        if (field === "hourlyRate") dbField = "hourly_rate";

        updates[dbField] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "No fields provided" });
    }

    const { data: lawyer, error } = await supabase
      .from("lawyers")
      .update(updates)
      .eq("user_id", req.user.id)
      .select()
      .single();

    if (error) throw error;

    // map back
    const mappedData = {
      _id: lawyer.id,
      specializations: lawyer.specializations,
      experience: lawyer.experience,
      hourlyRate: lawyer.hourly_rate,
      location: lawyer.location,
      bio: lawyer.bio,
      barNumber: lawyer.bar_number,
      languages: lawyer.languages,
      education: lawyer.education,
    };

    // Broadcast real-time update to all connected clients
    const io = req.app.get("io");
    if (io) {
      io.emit("lawyerUpdated", { lawyerId: lawyer.id });
    }

    res.status(200).json({ success: true, data: mappedData });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// @desc    Update availability
exports.updateAvailability = async (req, res) => {
  try {
    const { data: lawyer, error } = await supabase
      .from("lawyers")
      .update({ availability: req.body.availability })
      .eq("user_id", req.user.id)
      .select()
      .single();

    if (error) throw error;

    res.status(200).json({ success: true, data: lawyer.availability });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// @desc    Get lawyer's own profile
exports.getMyProfile = async (req, res) => {
  try {
    const { data: lawyer, error } = await supabase
      .from("lawyers")
      .select(
        `
                *,
                user:user_id (id, name, email, avatar, phone)
            `,
      )
      .eq("user_id", req.user.id)
      .single();

    if (error || !lawyer) {
      return res
        .status(404)
        .json({ success: false, message: "Lawyer profile not found" });
    }

    const mappedData = {
      _id: lawyer.id,
      user: lawyer.user,
      specializations: lawyer.specializations,
      experience: lawyer.experience,
      hourlyRate: lawyer.hourly_rate,
      location: lawyer.location,
      bio: lawyer.bio,
      barNumber: lawyer.bar_number,
      languages: lawyer.languages,
      education: lawyer.education,
      availability: lawyer.availability,
      isVerified: lawyer.is_verified,
      rating: { average: lawyer.rating_average, count: lawyer.rating_count },
    };

    res.status(200).json({ success: true, data: mappedData });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

exports.getSpecializations = async (req, res) => {
  const specializations = [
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
    "Banking & Finance",
    "Environmental Law",
    "Other",
  ];
  res.status(200).json({ success: true, data: specializations });
};
