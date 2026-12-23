const prisma = require("../config/prisma");
const { createError } = require("../utils/httpError.util");
const {
  parsePaginationInteger,
  buildPaginationMeta,
} = require("../utils/pagination.util");
const {
  formatBookmark,
} = require("../modules/bookmarks/bookmark.formatter");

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

async function createBookmark(userId, articleId) {
  await validatePublishedArticle(articleId);

  try {
    return await prisma.bookmark.create({
      data: { userId, articleId },
    });
  } catch (error) {
    if (error.code === "P2002") {
      throw createError("You have already bookmarked this article", 409);
    }
    throw error;
  }
}

async function deleteBookmark(userId, articleId) {
  await validatePublishedArticle(articleId);

  await prisma.bookmark.deleteMany({
    where: { userId, articleId },
  });

  return { articleId, isBookmarked: false };
}

async function getMyBookmarks(userId, query = {}) {
  const page = parsePaginationInteger(query.page, 1);
  const limit = parsePaginationInteger(query.limit, 10);

  if (
    !Number.isSafeInteger(page) ||
    !Number.isSafeInteger(limit) ||
    page < 1 ||
    limit < 1 ||
    limit > 50
  ) {
    throw createError("Invalid pagination parameters");
  }

  const skip = (page - 1) * limit;
  if (!Number.isSafeInteger(skip)) {
    throw createError("Invalid pagination parameters");
  }

  const [bookmarks, total] = await prisma.$transaction([
    prisma.bookmark.findMany({
      where: { userId, article: { status: "PUBLISHED" } },
      include: {
        article: {
          include: {
            author: { select: { id: true, name: true, username: true } },
            topic: true,
            _count: { select: { likes: true, comments: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.bookmark.count({
      where: { userId, article: { status: "PUBLISHED" } },
    }),
  ]);

  return {
    bookmarks: bookmarks.map(formatBookmark),
    pagination: buildPaginationMeta(page, limit, total),
  };
}

async function checkBookmarkStatus(userId, articleId) {
  await validatePublishedArticle(articleId);

  const bookmark = await prisma.bookmark.findUnique({
    where: { userId_articleId: { userId, articleId } },
    select: { id: true },
  });

  return { articleId, isBookmarked: Boolean(bookmark) };
}

module.exports = {
  createBookmark,
  deleteBookmark,
  getMyBookmarks,
  checkBookmarkStatus,
};
