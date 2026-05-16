const express = require("express");
const { body } = require("express-validator");
const { validationResult } = require("express-validator");
const router = express.Router();

const {
  register,
  login,
  getMe,
  updateDetails,
  updatePassword,
} = require("../controllers/authController");

const { protect } = require("../middleware/auth");
const { asyncHandler, ValidationError } = require("../middleware/errorHandler");

const registerValidation = [
  body("name").trim().notEmpty().withMessage("Name is required"),
  body("email").isEmail().withMessage("Please provide a valid email"),
  body("password")
    .isLength({ min: 6 })
    .withMessage("Password must be at least 6 characters"),
];

const loginValidation = [
  body("email").isEmail().withMessage("Please provide a valid email"),
  body("password").notEmpty().withMessage("Password is required"),
];

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ValidationError("Validation failed", errors.array());
  }
  next();
};

router.post("/register", registerValidation, validate, asyncHandler(register));
router.post("/login", loginValidation, validate, asyncHandler(login));
router.get("/me", protect, asyncHandler(getMe));
router.put("/updatedetails", protect, asyncHandler(updateDetails));
router.put("/updatepassword", protect, asyncHandler(updatePassword));

module.exports = router;
