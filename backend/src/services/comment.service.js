const prisma = require("../config/prisma");
const { createError } = require("../utils/httpError.util");
const { buildPaginationMeta } = require("../utils/pagination.util");
const {
  validateCommentContent,
} = require("../modules/comments/comment.validation");

const COMMENT_AUTHOR_SELECT = {
  id: true,
  name: true,
  username: true,
};

async function createComment(userId, articleId, data) {
  const content = validateCommentContent(data);

  const article = await prisma.article.findFirst({
    where: { id: articleId, status: "PUBLISHED" },
    select: { id: true, title: true, slug: true },
  });

  if (!article) {
    throw createError("Article not found", 404);
  }

  return prisma.comment.create({
    data: { userId, articleId, content },
    include: {
      author: { select: COMMENT_AUTHOR_SELECT },
      article: { select: { id: true, title: true, slug: true } },
    },
  });
}

async function getComments(articleId, query = {}) {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 10);

  if (!Number.isInteger(page) || page < 1) {
    throw createError("Page must be a positive integer");
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw createError("Limit must be between 1 and 50");
  }

  const article = await prisma.article.findFirst({
    where: { id: articleId, status: "PUBLISHED" },
    select: { id: true },
  });

  if (!article) {
    throw createError("Article not found", 404);
  }

  const skip = (page - 1) * limit;
  const [comments, total] = await prisma.$transaction([
    prisma.comment.findMany({
      where: { articleId },
      include: { author: { select: COMMENT_AUTHOR_SELECT } },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.comment.count({ where: { articleId } }),
  ]);

  return {
    comments,
    pagination: buildPaginationMeta(page, limit, total),
  };
}

async function updateComment(commentId, userId, data) {
  const content = validateCommentContent(data);

  const comment = await prisma.comment.findFirst({
    where: { id: commentId, userId },
    select: { id: true, createdAt: true },
  });

  if (!comment) {
    throw createError("Comment not found", 404);
  }

  const EDIT_LIMIT = 15 * 60 * 1000;
  if (Date.now() - comment.createdAt.getTime() > EDIT_LIMIT) {
    throw createError("Comment can only be edited within 15 minutes", 403);
  }

  return prisma.comment.update({
    where: { id: commentId },
    data: { content },
    include: { author: { select: COMMENT_AUTHOR_SELECT } },
  });
}

async function deleteComment(commentId, userId) {
  const result = await prisma.comment.deleteMany({
    where: { id: commentId, userId },
  });

  if (result.count === 0) {
    throw createError("Comment not found", 404);
  }

  return { id: commentId };
}

module.exports = {
  createComment,
  getComments,
  updateComment,
  deleteComment,
};
