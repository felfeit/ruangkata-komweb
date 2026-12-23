const prisma = require("../config/prisma");
const { createError } = require("../utils/httpError.util");

async function validatePublishedArticle(articleId) {
  const article = await prisma.article.findFirst({
    where: { id: articleId, status: "PUBLISHED" },
    select: { id: true },
  });

  if (!article) {
    throw createError("Article not found", 404);
  }

  return article;
}

async function createLike(userId, articleId) {
  await validatePublishedArticle(articleId);

  try {
    return await prisma.like.create({
      data: { userId, articleId },
    });
  } catch (error) {
    if (error.code === "P2002") {
      throw createError("You have already liked this article", 409);
    }
    throw error;
  }
}

async function deleteLike(userId, articleId) {
  await validatePublishedArticle(articleId);

  await prisma.like.deleteMany({
    where: { userId, articleId },
  });

  return { articleId, isLiked: false };
}

async function getLikeCount(articleId) {
  await validatePublishedArticle(articleId);

  const totalLikes = await prisma.like.count({
    where: { articleId },
  });

  return { articleId, totalLikes };
}

async function getLikeStatus(userId, articleId) {
  await validatePublishedArticle(articleId);

  const like = await prisma.like.findUnique({
    where: { userId_articleId: { userId, articleId } },
    select: { id: true },
  });

  return { articleId, isLiked: Boolean(like) };
}

module.exports = {
  createLike,
  deleteLike,
  getLikeCount,
  getLikeStatus,
};
