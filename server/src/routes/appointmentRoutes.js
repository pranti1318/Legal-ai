const express = require("express");
const router = express.Router();

const {
  createAppointment,
  getAppointments,
  getAppointment,
  updateAppointmentStatus,
  cancelAppointment,
} = require("../controllers/appointmentController");
const { protect, authorize } = require("../middleware/auth");
const { asyncHandler } = require("../middleware/errorHandler");
const { cacheMiddleware } = require("../middleware/cache");

router.use(protect);

router.post("/", asyncHandler(createAppointment));
router.get("/", cacheMiddleware(10000), asyncHandler(getAppointments));
router.get("/:id", asyncHandler(getAppointment));
router.put(
  "/:id/status",
  authorize("lawyer"),
  asyncHandler(updateAppointmentStatus),
);
router.put("/:id/cancel", asyncHandler(cancelAppointment));

module.exports = router;
