function normalizeOrigin(value) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  try {
    return new URL(value.trim()).origin;
  } catch {
    return null;
  }
}

/**
 * Validates that cookie-authenticated auth mutations (/refresh, /logout)
 * come from the configured CLIENT_URL origin to mitigate cross-site CSRF
 * when SameSite=None cookies are used in production.
 */
function verifyTrustedOrigin(req, res, next) {
  const isProduction = process.env.NODE_ENV === "production";
  const allowedOrigin = normalizeOrigin(process.env.CLIENT_URL);
  const requestOrigin =
    normalizeOrigin(req.headers.origin) ||
    normalizeOrigin(req.headers.referer);

  if (isProduction) {
    if (!allowedOrigin || !requestOrigin || requestOrigin !== allowedOrigin) {
      return res.status(403).json({
        success: false,
        message: "Invalid request origin",
      });
    }

    return next();
  }

  // In development/test, allow non-browser requests without Origin/Referer
  // (e.g. Postman, curl, unit tests), but still reject mismatched origins.
  if (requestOrigin && allowedOrigin && requestOrigin !== allowedOrigin) {
    return res.status(403).json({
      success: false,
      message: "Invalid request origin",
    });
  }

  return next();
}

module.exports = {
  verifyTrustedOrigin,
  normalizeOrigin,
};
