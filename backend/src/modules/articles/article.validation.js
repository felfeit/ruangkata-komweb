const { createError } = require("../../utils/httpError.util");

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function validateCreateArticleInput(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw createError("Invalid request body");
  }

  const { title, subtitle, contentMarkdown, topicId, status } = data;

  if (typeof title !== "string" || typeof contentMarkdown !== "string") {
    throw createError("Title and content are required");
  }

  const normalizedTitle = title.trim();
  const normalizedContent = contentMarkdown.trim();

  if (!normalizedTitle || !normalizedContent) {
    throw createError("Title and content are required");
  }

  if (normalizedTitle.length > 255) {
    throw createError("Title must not exceed 255 characters");
  }

  let normalizedSubtitle = null;
  if (subtitle !== undefined && subtitle !== null) {
    if (typeof subtitle !== "string") {
      throw createError("Subtitle must be a string");
    }
    normalizedSubtitle = subtitle.trim() || null;
    if (normalizedSubtitle && normalizedSubtitle.length > 200) {
      throw createError("Subtitle must not exceed 200 characters");
    }
  }

  const articleStatus = status || "DRAFT";
  if (!["DRAFT", "PUBLISHED"].includes(articleStatus)) {
    throw createError("Invalid article status");
  }

  if (
    topicId !== undefined &&
    topicId !== null &&
    typeof topicId !== "string"
  ) {
    throw createError("Invalid topic ID");
  }

  return {
    title: normalizedTitle,
    subtitle: normalizedSubtitle,
    contentMarkdown: normalizedContent,
    topicId: topicId ?? null,
    status: articleStatus,
  };
}

function validateUpdateArticleInput(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw createError("Invalid request body");
  }

  const { title, subtitle, contentMarkdown, topicId, status } = data;
  const updateData = {};

  if (title !== undefined) {
    if (typeof title !== "string" || !title.trim()) {
      throw createError("Title cannot be empty");
    }
    if (title.trim().length > 255) {
      throw createError("Title must not exceed 255 characters");
    }
    updateData.title = title.trim();
  }

  if (contentMarkdown !== undefined) {
    if (typeof contentMarkdown !== "string" || !contentMarkdown.trim()) {
      throw createError("Content cannot be empty");
    }
    updateData.contentMarkdown = contentMarkdown.trim();
  }

  if (subtitle !== undefined) {
    if (subtitle === null) {
      updateData.subtitle = null;
    } else {
      if (typeof subtitle !== "string") {
        throw createError("Subtitle must be a string");
      }
      const normalizedSubtitle = subtitle.trim();
      if (normalizedSubtitle.length > 200) {
        throw createError("Subtitle must not exceed 200 characters");
      }
      updateData.subtitle = normalizedSubtitle || null;
    }
  }

  if (
    topicId !== undefined &&
    topicId !== null &&
    typeof topicId !== "string"
  ) {
    throw createError("Invalid topic ID");
  }

  if (status !== undefined) {
    if (!["DRAFT", "PUBLISHED"].includes(status)) {
      throw createError("Invalid article status");
    }
    updateData.status = status;
  }

  return { updateData, topicId };
}

function validateSearchQuery(searchParam) {
  if (searchParam === undefined) return null;
  if (typeof searchParam !== "string") {
    throw createError("Invalid search parameter");
  }
  const trimmed = searchParam.trim();
  if (trimmed.length > 100) {
    throw createError("Search must not exceed 100 characters");
  }
  return trimmed || null;
}

module.exports = {
  slugify,
  validateCreateArticleInput,
  validateUpdateArticleInput,
  validateSearchQuery,
};
