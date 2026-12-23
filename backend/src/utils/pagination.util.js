const { createError } = require("./httpError.util");

function parsePaginationInteger(value, defaultValue) {
  const input = value ?? defaultValue;

  if (typeof input === "string") {
    if (/^[0-9]+$/.exec(input)?.[0] !== input) {
      return Number.NaN;
    }
  } else if (typeof input !== "number") {
    return Number.NaN;
  }

  return Number(input);
}

function parsePagination(query = {}, options = {}) {
  const maxLimit = options.maxLimit ?? 50;
  const page = parsePaginationInteger(query.page, 1);
  const limit = parsePaginationInteger(query.limit, 10);

  if (!Number.isSafeInteger(page) || page < 1) {
    throw createError(
      options.invalidPageMessage || "Page must be a positive integer",
    );
  }

  if (!Number.isSafeInteger(limit) || limit < 1 || limit > maxLimit) {
    throw createError(
      options.invalidLimitMessage || `Limit must be between 1 and ${maxLimit}`,
    );
  }

  const skip = (page - 1) * limit;

  if (!Number.isSafeInteger(skip)) {
    throw createError("Invalid pagination parameters");
  }

  return { page, limit, skip };
}

function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, "\\$&");
}

function buildPaginationMeta(page, limit, total) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

module.exports = {
  parsePaginationInteger,
  parsePagination,
  escapeLikePattern,
  buildPaginationMeta,
};
