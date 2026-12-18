const { rateLimit } = require("express-rate-limit");

const RATE_LIMIT_MESSAGE = "Too many requests. Please try again later.";

function createAuthRateLimiter(windowMs, limit) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message: RATE_LIMIT_MESSAGE,
      });
    },
  });
}

module.exports = {
  registerRateLimiter: createAuthRateLimiter(60 * 60 * 1000, 5),
  loginRateLimiter: createAuthRateLimiter(15 * 60 * 1000, 10),
  refreshRateLimiter: createAuthRateLimiter(60 * 1000, 60),
  logoutRateLimiter: createAuthRateLimiter(60 * 1000, 30),
};
