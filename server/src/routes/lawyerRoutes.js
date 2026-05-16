const express = require("express");
const router = express.Router();
const {
  getLawyers,
  getLawyer,
  updateProfile,
  updateAvailability,
  getMyProfile,
  getSpecializations,
} = require("../controllers/lawyerController");
const { protect, authorize } = require("../middleware/auth");
const { asyncHandler } = require("../middleware/errorHandler");
const { cacheMiddleware } = require("../middleware/cache");

// Public routes with caching for faster responses
router.get("/", cacheMiddleware(30000), asyncHandler(getLawyers));
router.get(
  "/specializations",
  cacheMiddleware(300000),
  asyncHandler(getSpecializations),
);
router.get("/:id", cacheMiddleware(60000), asyncHandler(getLawyer));

// Protected lawyer routes
router.get(
  "/profile/me",
  protect,
  authorize("lawyer"),
  asyncHandler(getMyProfile),
);
router.put(
  "/profile",
  protect,
  authorize("lawyer"),
  asyncHandler(updateProfile),
);
router.put(
  "/availability",
  protect,
  authorize("lawyer"),
  asyncHandler(updateAvailability),
);

module.exports = router;
