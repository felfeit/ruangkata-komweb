const prisma = require("../../config/prisma");
const { createError } = require("../../utils/httpError.util");
const {
  parsePagination,
  escapeLikePattern,
  buildPaginationMeta,
} = require("../../utils/pagination.util");
const {
  ARTICLE_AUTHOR_SELECT,
  ARTICLE_DETAIL_AUTHOR_SELECT,
  ARTICLE_TOPIC_SELECT,
  ARTICLE_COUNT_SELECT,
  formatPublishedArticle,
} = require("./article.formatter");
const { validateSearchQuery } = require("./article.validation");
const { getRankedPublishedArticles } = require("./article.query");

async function getPublishedArticlesByUsername(username, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const normalizedUsername =
    typeof username === "string" ? username.trim().toLowerCase() : "";
  const author = await prisma.user.findUnique({
    where: { username: normalizedUsername },
    select: { id: true },
  });

  if (!author) {
    throw createError("User not found", 404);
  }

  const where = { userId: author.id, status: "PUBLISHED" };
  const [articles, total] = await prisma.$transaction([
    prisma.article.findMany({
      where,
      include: {
        author: { select: ARTICLE_AUTHOR_SELECT },
        topic: { select: ARTICLE_TOPIC_SELECT },
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }, { id: "asc" }],
      skip,
      take: limit,
    }),
    prisma.article.count({ where }),
  ]);

  return {
    articles,
    pagination: buildPaginationMeta(page, limit, total),
  };
}

async function getPublishedArticles(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const sort = query.sort ?? "latest";

  if (!["latest", "popular"].includes(sort)) {
    throw createError("Invalid sort parameter");
  }

  if (sort === "popular") {
    return getRankedPublishedArticles(query, "all");
  }

  const where = { status: "PUBLISHED" };
  const search = validateSearchQuery(query.search);
  if (search) {
    where.title = { contains: escapeLikePattern(search), mode: "insensitive" };
  }
  if (query.topicId !== undefined) {
    where.topicId = query.topicId;
  }

  const [articles, total] = await prisma.$transaction([
    prisma.article.findMany({
      where,
      include: {
        author: { select: ARTICLE_AUTHOR_SELECT },
        topic: { select: ARTICLE_TOPIC_SELECT },
        _count: ARTICLE_COUNT_SELECT,
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      skip,
      take: limit,
    }),
    prisma.article.count({ where }),
  ]);

  return {
    articles: articles.map(formatPublishedArticle),
    pagination: buildPaginationMeta(page, limit, total),
  };
}

async function getPublishedArticle(identifier) {
  if (typeof identifier !== "string" || !identifier.trim()) {
    throw createError("Article identifier is required");
  }

  const conditions = [{ slug: identifier }];
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      identifier,
    );
  if (isUuid) {
    conditions.push({ id: identifier });
  }

  const article = await prisma.article.findFirst({
    where: { status: "PUBLISHED", OR: conditions },
    include: {
      author: { select: ARTICLE_DETAIL_AUTHOR_SELECT },
      topic: { select: ARTICLE_TOPIC_SELECT },
      _count: ARTICLE_COUNT_SELECT,
    },
  });

  if (!article) {
    throw createError("Article not found", 404);
  }

  return formatPublishedArticle(article);
}

async function getMyArticles(userId, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const where = { userId };

  if (query.status !== undefined) {
    if (!["DRAFT", "PUBLISHED"].includes(query.status)) {
      throw createError("Invalid article status");
    }
    where.status = query.status;
  }

  const [articles, total] = await prisma.$transaction([
    prisma.article.findMany({
      where,
      include: {
        topic: { select: ARTICLE_TOPIC_SELECT },
        _count: ARTICLE_COUNT_SELECT,
      },
      orderBy: { updatedAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.article.count({ where }),
  ]);

  return {
    articles: articles.map(formatPublishedArticle),
    pagination: buildPaginationMeta(page, limit, total),
  };
}

async function getFeaturedArticle() {
  const article = await prisma.article.findFirst({
    where: { status: "PUBLISHED" },
    include: {
      author: { select: ARTICLE_DETAIL_AUTHOR_SELECT },
      topic: { select: ARTICLE_TOPIC_SELECT },
      _count: ARTICLE_COUNT_SELECT,
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
  });

  return article ? formatPublishedArticle(article) : null;
}

async function getTrendingArticles(query = {}) {
  return getRankedPublishedArticles(query, "trending");
}

module.exports = {
  getPublishedArticles,
  getPublishedArticlesByUsername,
  getPublishedArticle,
  getMyArticles,
  getFeaturedArticle,
  getTrendingArticles,
};
