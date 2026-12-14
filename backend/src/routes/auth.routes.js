const express = require("express");
const router = express.Router();
const parseJsonBody = express.json();

const authController = require("../controllers/auth.controller");
const {
  registerRateLimiter,
  loginRateLimiter,
  refreshRateLimiter,
  logoutRateLimiter,
} = require("../middlewares/authRateLimit.middleware");

router.post(
  "/register",
  registerRateLimiter,
  parseJsonBody,
  authController.register,
);
router.post("/login", loginRateLimiter, parseJsonBody, authController.login);
router.post(
  "/refresh",
  refreshRateLimiter,
  parseJsonBody,
  authController.refresh,
);
router.post("/logout", logoutRateLimiter, parseJsonBody, authController.logout);

module.exports = router;
