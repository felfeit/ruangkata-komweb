const { createError } = require("../../utils/httpError.util");

const MAX_BIO_LENGTH = 500;

function validateProfileUpdate(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw createError("Invalid request body");
  }

  const allowedFields = ["name", "username", "bio"];
  const providedFields = Object.keys(data);

  if (!providedFields.length) {
    throw createError("At least one profile field is required");
  }

  if (providedFields.some((field) => !allowedFields.includes(field))) {
    throw createError("Only name, username, and bio can be updated");
  }

  const updates = {};

  if (Object.hasOwn(data, "name")) {
    if (typeof data.name !== "string") {
      throw createError("Name must be a string");
    }

    updates.name = data.name.trim();

    if (updates.name.length < 2 || updates.name.length > 100) {
      throw createError("Name must be between 2 and 100 characters");
    }
  }

  if (Object.hasOwn(data, "username")) {
    if (typeof data.username !== "string") {
      throw createError("Username must be a string");
    }

    updates.username = data.username.trim().toLowerCase();

    if (
      updates.username.length < 3 ||
      updates.username.length > 30 ||
      !/^[a-z0-9_]+$/.test(updates.username)
    ) {
      throw createError(
        "Username must be 3-30 characters and contain only lowercase letters, numbers, and underscores",
      );
    }

    if (updates.username === "me") {
      throw createError("Username me is reserved");
    }
  }

  if (Object.hasOwn(data, "bio")) {
    if (data.bio !== null && typeof data.bio !== "string") {
      throw createError("Bio must be a string or null");
    }

    updates.bio =
      typeof data.bio === "string" ? data.bio.trim() || null : null;

    if (updates.bio && updates.bio.length > MAX_BIO_LENGTH) {
      throw createError(`Bio must not exceed ${MAX_BIO_LENGTH} characters`);
    }
  }

  return updates;
}

module.exports = {
  validateProfileUpdate,
};
