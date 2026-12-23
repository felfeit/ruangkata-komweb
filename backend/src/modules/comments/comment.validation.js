const { createError } = require("../../utils/httpError.util");

function validateCommentContent(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw createError("Invalid request body");
  }

  const { content } = data;

  if (typeof content !== "string" || !content.trim()) {
    throw createError("Comment content cannot be empty");
  }

  if (content.trim().length > 5000) {
    throw createError("Comment must not exceed 5000 characters");
  }

  return content.trim();
}

module.exports = {
  validateCommentContent,
};
