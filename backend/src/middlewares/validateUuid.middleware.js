const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Validate that a route parameter is a valid UUID before querying the database.
 */
function validateUuidParam(paramName) {
  return (req, res, next) => {
    const value = req.params[paramName];

    if (typeof value !== "string" || !UUID_REGEX.test(value)) {
      return res.status(400).json({
        success: false,
        message: `Invalid ${paramName} format`,
      });
    }

    return next();
  };
}

function validateUuidQuery(paramName) {
  return (req, res, next) => {
    const value = req.query[paramName];

    if (
      value !== undefined &&
      (typeof value !== "string" || !UUID_REGEX.test(value))
    ) {
      return res.status(400).json({
        success: false,
        message: `Invalid ${paramName} format`,
      });
    }

    return next();
  };
}

module.exports = {
  validateUuidParam,
  validateUuidQuery,
  UUID_REGEX,
};
