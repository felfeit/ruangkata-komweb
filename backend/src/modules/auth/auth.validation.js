const { createError } = require("../../utils/httpError.util");

function validateRegisterInput(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw createError("Invalid request body");
  }

  const { name, username, email, password } = data;

  if (
    typeof name !== "string" ||
    typeof username !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string"
  ) {
    throw createError("All fields are required and must be strings");
  }

  const normalizedName = name.trim();
  const normalizedUsername = username.trim().toLowerCase();
  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedName || !normalizedUsername || !normalizedEmail || !password) {
    throw createError("All fields are required");
  }

  if (normalizedUsername === "me") {
    throw createError("Username me is reserved");
  }

  if (normalizedName.length < 2 || normalizedName.length > 100) {
    throw createError("Name must be between 2 and 100 characters");
  }

  if (
    normalizedUsername.length < 3 ||
    normalizedUsername.length > 30 ||
    !/^[a-z0-9_]+$/.test(normalizedUsername)
  ) {
    throw createError(
      "Username must be 3-30 characters and contain only lowercase letters, numbers, and underscores",
    );
  }

  if (
    normalizedEmail.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
  ) {
    throw createError("Invalid email address");
  }

  if (password.length < 8) {
    throw createError("Password must be at least 8 characters");
  }

  if (Buffer.byteLength(password, "utf8") > 72) {
    throw createError("Password must not exceed 72 bytes");
  }

  return {
    name: normalizedName,
    username: normalizedUsername,
    email: normalizedEmail,
    password,
  };
}

function validateLoginInput(identifier, password) {
  if (
    typeof identifier !== "string" ||
    typeof password !== "string" ||
    !identifier.trim() ||
    !password
  ) {
    throw createError("Email/username and password are required");
  }

  if (identifier.trim().length > 254) {
    throw createError("Invalid credentials", 401);
  }

  if (Buffer.byteLength(password, "utf8") > 72) {
    throw createError("Invalid credentials", 401);
  }

  return {
    identifier: identifier.trim().toLowerCase(),
    password,
  };
}

module.exports = {
  validateRegisterInput,
  validateLoginInput,
};
