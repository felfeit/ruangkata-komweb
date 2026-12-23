const prisma = require("../config/prisma");
const { deleteImage } = require("./storage.service");
const { createError } = require("../utils/httpError.util");
const {
  ARTICLE_AUTHOR_SELECT,
  ARTICLE_TOPIC_SELECT,
} = require("../modules/articles/article.formatter");
const {
  validateCreateArticleInput,
  validateUpdateArticleInput,
} = require("../modules/articles/article.validation");
const { generateUniqueSlug } = require("../modules/articles/article.query");
const {
  updateCoverImage,
  deleteCoverImage,
} = require("../modules/articles/article.media.service");
const {
  getPublishedArticles,
  getPublishedArticlesByUsername,
  getPublishedArticle,
  getMyArticles,
  getFeaturedArticle,
  getTrendingArticles,
} = require("../modules/articles/article.read.service");

async function ensureTopicExists(topicId) {
  const topic = await prisma.topic.findUnique({
    where: { id: topicId },
    select: { id: true },
  });

  if (!topic) {
    throw createError("Topic not found", 404);
  }
}

async function createArticle(userId, data) {
  const validated = validateCreateArticleInput(data);

  if (validated.topicId !== null) {
    await ensureTopicExists(validated.topicId);
  }

  const slug = await generateUniqueSlug(validated.title);

  try {
    return await prisma.article.create({
      data: {
        userId,
        topicId: validated.topicId || null,
        title: validated.title,
        subtitle: validated.subtitle,
        slug,
        contentMarkdown: validated.contentMarkdown,
        status: validated.status,
        publishedAt: validated.status === "PUBLISHED" ? new Date() : null,
      },
      include: {
        author: { select: ARTICLE_AUTHOR_SELECT },
        topic: { select: ARTICLE_TOPIC_SELECT },
      },
    });
  } catch (error) {
    if (error.code === "P2002") {
      throw createError("Article slug already exists", 409);
    }
    throw error;
  }
}

async function updateArticle(articleId, userId, data) {
  const { updateData, topicId } = validateUpdateArticleInput(data);

  const existingArticle = await prisma.article.findFirst({
    where: { id: articleId, userId },
    select: { id: true, status: true, publishedAt: true },
  });

  if (!existingArticle) {
    throw createError("Article not found", 404);
  }

  if (topicId !== undefined) {
    if (topicId === null) {
      updateData.topicId = null;
    } else {
      await ensureTopicExists(topicId);
      updateData.topicId = topicId;
    }
  }

  const nextStatus = updateData.status ?? existingArticle.status;
  if (nextStatus === "PUBLISHED" && existingArticle.status === "DRAFT") {
    updateData.publishedAt = new Date();
  }
  if (nextStatus === "DRAFT" && existingArticle.status === "PUBLISHED") {
    updateData.publishedAt = null;
  }

  try {
    return await prisma.article.update({
      where: { id: articleId },
      data: updateData,
      include: {
        author: { select: ARTICLE_AUTHOR_SELECT },
        topic: { select: ARTICLE_TOPIC_SELECT },
      },
    });
  } catch (error) {
    if (error.code === "P2025") {
      throw createError("Article not found", 404);
    }
    throw error;
  }
}

async function deleteArticle(articleId, userId) {
  const article = await prisma.article.findFirst({
    where: { id: articleId, userId },
    select: { id: true, coverImagePath: true },
  });

  if (!article) {
    throw createError("Article not found", 404);
  }

  if (article.coverImagePath) {
    try {
      await deleteImage(article.coverImagePath, "article", articleId);
    } catch (error) {
      console.error(
        "Failed to delete article cover image from storage:",
        error,
      );
      throw createError(
        "Failed to delete article cover image. Article was not deleted.",
        500,
      );
    }
  }

  const result = await prisma.article.deleteMany({
    where: { id: articleId, userId },
  });

  if (result.count === 0) {
    throw createError("Article not found", 404);
  }

  return { id: articleId };
}

module.exports = {
  createArticle,
  getPublishedArticles,
  getPublishedArticlesByUsername,
  getPublishedArticle,
  getMyArticles,
  updateArticle,
  deleteArticle,
  updateCoverImage,
  deleteCoverImage,
  getFeaturedArticle,
  getTrendingArticles,
};
