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
const { verifyTrustedOrigin } = require("../middlewares/csrfOrigin.middleware");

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
  verifyTrustedOrigin,
  parseJsonBody,
  authController.refresh,
);
router.post(
  "/logout",
  logoutRateLimiter,
  verifyTrustedOrigin,
  parseJsonBody,
  authController.logout,
);

module.exports = router;
