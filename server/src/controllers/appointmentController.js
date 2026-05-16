const supabase = require("../config/supabase");

// ─── helpers ────────────────────────────────────────────────────────────────

/**
 * The DB schema only has: id, user_id, lawyer_id, document_id,
 * appointment_date, duration, status, meeting_link, notes, created_at, updated_at
 *
 * We pack extra fields (time_slot, purpose, userNotes) into the notes column
 * as a JSON string so we don't need schema changes.
 */
const packNotes = ({
  timeSlot = "",
  purpose = "General Consultation",
  userNotes = "",
}) => {
  return JSON.stringify({ timeSlot, purpose, userNotes });
};

const unpackNotes = (raw) => {
  if (!raw)
    return { timeSlot: "", purpose: "General Consultation", userNotes: "" };
  try {
    const parsed = JSON.parse(raw);
    return {
      timeSlot: parsed.timeSlot || "",
      purpose: parsed.purpose || "General Consultation",
      userNotes: parsed.userNotes || "",
    };
  } catch {
    // plain text note (legacy rows)
    return { timeSlot: "", purpose: "General Consultation", userNotes: raw };
  }
};

/** Map a raw Supabase row → shape the frontend expects */
const mapAppointment = (row) => {
  const { timeSlot, purpose, userNotes } = unpackNotes(row.notes);
  return {
    _id: row.id,
    id: row.id,
    status: row.status,
    scheduledDate: row.appointment_date,
    date: row.appointment_date,
    duration: row.duration,
    meetingLink: row.meeting_link,
    notes: { userNotes },
    message: userNotes,
    purpose,
    type: purpose,
    timeSlot: { startTime: timeSlot },
    time: timeSlot,
    createdAt: row.created_at,
    user: row.user
      ? {
          id: row.user.id,
          name: row.user.name,
          email: row.user.email,
          phone: row.user.phone || "",
          avatar: row.user.avatar,
        }
      : null,
    lawyer: row.lawyer
      ? { id: row.lawyer.id, user: row.lawyer.lawyer_user || null }
      : null,
    lawyerId: row.lawyer_id,
    userId: row.user_id,
  };
};

// ─── controllers ────────────────────────────────────────────────────────────

// @desc  Create appointment
// @route POST /api/appointments
// @access Private (user)
exports.createAppointment = async (req, res) => {
  try {
    if (!supabase)
      return res
        .status(500)
        .json({ success: false, message: "Database not configured" });

    const {
      lawyerId,
      scheduledDate,
      timeSlot,
      type,
      purpose,
      notes,
      duration,
    } = req.body;

    if (!lawyerId || !scheduledDate) {
      return res.status(400).json({
        success: false,
        message: "lawyerId and scheduledDate are required",
      });
    }

    // Verify lawyer exists
    const { data: lawyer, error: lawyerErr } = await supabase
      .from("lawyers")
      .select("id")
      .eq("id", lawyerId)
      .single();

    if (lawyerErr || !lawyer) {
      return res
        .status(404)
        .json({ success: false, message: "Lawyer not found" });
    }

    // notes may arrive as a plain string OR as { userNotes: string } from old client code
    const userNotesText =
      typeof notes === "object" && notes !== null
        ? notes.userNotes || ""
        : notes || "";

    const packedNotes = packNotes({
      timeSlot: timeSlot?.startTime || timeSlot || "",
      purpose: purpose || type || "General Consultation",
      userNotes: userNotesText,
    });

    const { data: appointment, error } = await supabase
      .from("appointments")
      .insert({
        user_id: req.user.id,
        lawyer_id: lawyerId,
        appointment_date: new Date(scheduledDate).toISOString(),
        notes: packedNotes,
        duration: duration || 60,
        status: "pending",
      })
      .select()
      .single();

    if (error) throw error;

    // Notify lawyer's dashboard in real-time
    const io = req.app.get("io");
    if (io)
      io.emit("newAppointment", { appointmentId: appointment.id, lawyerId });

    res.status(201).json({ success: true, data: mapAppointment(appointment) });
  } catch (error) {
    console.error("createAppointment error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error creating appointment",
    });
  }
};

// @desc  Get appointments for the logged-in user or lawyer
// @route GET /api/appointments
// @access Private
exports.getAppointments = async (req, res) => {
  try {
    if (!supabase)
      return res
        .status(500)
        .json({ success: false, message: "Database not configured" });

    const { status, upcoming, page = 1, limit = 50 } = req.query;

    let query;

    if (req.user.role === "lawyer") {
      const { data: lawyerProfile } = await supabase
        .from("lawyers")
        .select("id")
        .eq("user_id", req.user.id)
        .single();

      if (!lawyerProfile) {
        return res.status(200).json({ success: true, count: 0, data: [] });
      }

      query = supabase
        .from("appointments")
        .select("*, user:user_id ( id, name, email, phone, avatar )")
        .eq("lawyer_id", lawyerProfile.id);
    } else {
      query = supabase
        .from("appointments")
        .select(
          "*, lawyer:lawyer_id ( id, lawyer_user:user_id ( id, name, email, avatar ) )",
        )
        .eq("user_id", req.user.id);
    }

    if (status) query = query.eq("status", status);

    if (upcoming === "true") {
      query = query
        .gte("appointment_date", new Date().toISOString())
        .in("status", ["pending", "confirmed"]);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    query = query
      .order("appointment_date", { ascending: false })
      .range(skip, skip + parseInt(limit) - 1);

    const { data, error } = await query;
    if (error) throw error;

    const mapped = (data || []).map(mapAppointment);

    res.status(200).json({ success: true, count: mapped.length, data: mapped });
  } catch (error) {
    console.error("getAppointments error:", error);
    res
      .status(500)
      .json({ success: false, message: error.message || "Server error" });
  }
};

// @desc  Get single appointment
// @route GET /api/appointments/:id
// @access Private
exports.getAppointment = async (req, res) => {
  try {
    if (!supabase)
      return res
        .status(500)
        .json({ success: false, message: "Database not configured" });

    const { data: appointment, error } = await supabase
      .from("appointments")
      .select(
        "*, user:user_id ( id, name, email, phone, avatar ), lawyer:lawyer_id ( id, lawyer_user:user_id ( id, name, email, avatar ) )",
      )
      .eq("id", req.params.id)
      .single();

    if (error || !appointment) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }

    let authorized =
      req.user.role === "admin" || appointment.user_id === req.user.id;
    if (!authorized && req.user.role === "lawyer") {
      const { data: lp } = await supabase
        .from("lawyers")
        .select("id")
        .eq("user_id", req.user.id)
        .single();
      if (lp && lp.id === appointment.lawyer_id) authorized = true;
    }

    if (!authorized)
      return res
        .status(403)
        .json({ success: false, message: "Not authorized" });

    res.status(200).json({ success: true, data: mapAppointment(appointment) });
  } catch (error) {
    console.error("getAppointment error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// @desc  Update appointment status (Lawyer)
// @route PUT /api/appointments/:id/status
// @access Private (Lawyer)
exports.updateAppointmentStatus = async (req, res) => {
  try {
    if (!supabase)
      return res
        .status(500)
        .json({ success: false, message: "Database not configured" });

    const { status, meetingLink, notes } = req.body;
    if (!status)
      return res
        .status(400)
        .json({ success: false, message: "status is required" });

    const { data: lawyerProfile } = await supabase
      .from("lawyers")
      .select("id")
      .eq("user_id", req.user.id)
      .single();

    if (!lawyerProfile)
      return res
        .status(403)
        .json({ success: false, message: "Lawyer profile not found" });

    const { data: existing, error: fetchErr } = await supabase
      .from("appointments")
      .select("id, lawyer_id, status")
      .eq("id", req.params.id)
      .single();

    if (fetchErr || !existing)
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });

    if (existing.lawyer_id !== lawyerProfile.id) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to update this appointment",
      });
    }

    const updates = { status, updated_at: new Date().toISOString() };
    if (meetingLink) updates.meeting_link = meetingLink;

    const { data: updated, error: updateErr } = await supabase
      .from("appointments")
      .update(updates)
      .eq("id", req.params.id)
      .select()
      .single();

    if (updateErr) throw updateErr;

    // Broadcast to all connected clients
    const io = req.app.get("io");
    if (io)
      io.emit("appointmentUpdate", {
        appointmentId: req.params.id,
        status,
        lawyerId: lawyerProfile.id,
      });

    res.status(200).json({ success: true, data: mapAppointment(updated) });
  } catch (error) {
    console.error("updateAppointmentStatus error:", error);
    res
      .status(500)
      .json({ success: false, message: error.message || "Server error" });
  }
};

// @desc  Cancel appointment
// @route PUT /api/appointments/:id/cancel
// @access Private
exports.cancelAppointment = async (req, res) => {
  try {
    if (!supabase)
      return res
        .status(500)
        .json({ success: false, message: "Database not configured" });

    const { data: appointment, error: fetchErr } = await supabase
      .from("appointments")
      .select("id, user_id, lawyer_id, status")
      .eq("id", req.params.id)
      .single();

    if (fetchErr || !appointment)
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });

    let authorized = appointment.user_id === req.user.id;
    if (!authorized && req.user.role === "lawyer") {
      const { data: lp } = await supabase
        .from("lawyers")
        .select("id")
        .eq("user_id", req.user.id)
        .single();
      if (lp && lp.id === appointment.lawyer_id) authorized = true;
    }

    if (!authorized)
      return res
        .status(403)
        .json({ success: false, message: "Not authorized" });

    if (["completed", "cancelled"].includes(appointment.status)) {
      return res
        .status(400)
        .json({ success: false, message: "Cannot cancel this appointment" });
    }

    const { data: updated, error: updateErr } = await supabase
      .from("appointments")
      .update({ status: "cancelled", updated_at: new Date().toISOString() })
      .eq("id", req.params.id)
      .select()
      .single();

    if (updateErr) throw updateErr;

    const io = req.app.get("io");
    if (io)
      io.emit("appointmentUpdate", {
        appointmentId: req.params.id,
        status: "cancelled",
      });

    res.status(200).json({ success: true, data: mapAppointment(updated) });
  } catch (error) {
    console.error("cancelAppointment error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
