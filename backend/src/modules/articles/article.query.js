const prisma = require("../../config/prisma");
const {
  parsePagination,
  escapeLikePattern,
  buildPaginationMeta,
} = require("../../utils/pagination.util");
const {
  ARTICLE_AUTHOR_SELECT,
  ARTICLE_TOPIC_SELECT,
  ARTICLE_COUNT_SELECT,
  formatPublishedArticle,
} = require("./article.formatter");
const { slugify, validateSearchQuery } = require("./article.validation");

async function generateUniqueSlug(title) {
  const baseSlug = slugify(title) || "artikel";
  let slug = baseSlug;
  let counter = 1;

  while (await prisma.article.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${counter}`;
    counter++;
  }

  return slug;
}

async function getRankedPublishedArticles(query = {}, period = "all") {
  const { page, limit, skip } = parsePagination(query);
  const where = { status: "PUBLISHED" };
  const search = validateSearchQuery(query.search);
  const searchPattern = search === null ? null : escapeLikePattern(search);

  if (searchPattern) {
    where.title = { contains: searchPattern, mode: "insensitive" };
  }

  const topicId = period === "all" ? (query.topicId ?? null) : null;
  if (topicId !== null) {
    where.topicId = topicId;
  }

  const since =
    period === "trending"
      ? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      : null;

  const rankedArticles = await prisma.$queryRaw`
    SELECT
      a.id,
      (
        COALESCE(l.total, 0) +
        COALESCE(c.total, 0) +
        COALESCE(b.total, 0)
      ) AS score
    FROM articles a
    LEFT JOIN (
      SELECT article_id, COUNT(*) AS total
      FROM likes
      WHERE (${since}::timestamptz IS NULL OR created_at >= ${since})
      GROUP BY article_id
    ) l ON l.article_id = a.id
    LEFT JOIN (
      SELECT article_id, COUNT(*) AS total
      FROM comments
      WHERE (${since}::timestamptz IS NULL OR created_at >= ${since})
      GROUP BY article_id
    ) c ON c.article_id = a.id
    LEFT JOIN (
      SELECT article_id, COUNT(*) AS total
      FROM bookmarks
      WHERE (${since}::timestamptz IS NULL OR created_at >= ${since})
      GROUP BY article_id
    ) b ON b.article_id = a.id
    WHERE
      a.status = 'PUBLISHED'
      AND (
        ${searchPattern}::text IS NULL OR
        a.title ILIKE '%' || ${searchPattern} || '%' ESCAPE E'\\\\'
      )
      AND (${topicId}::uuid IS NULL OR a.topic_id = ${topicId}::uuid)
    ORDER BY
      score DESC,
      a.published_at DESC,
      a.created_at DESC,
      a.id ASC
    LIMIT ${limit}
    OFFSET ${skip}
  `;

  const total = await prisma.article.count({ where });
  const articleIds = rankedArticles.map((article) => article.id);

  const articles = articleIds.length
    ? await prisma.article.findMany({
        where: { id: { in: articleIds } },
        include: {
          author: { select: ARTICLE_AUTHOR_SELECT },
          topic: { select: ARTICLE_TOPIC_SELECT },
          _count: ARTICLE_COUNT_SELECT,
        },
      })
    : [];

  const articleMap = new Map(articles.map((article) => [article.id, article]));
  const orderedArticles = articleIds
    .map((id) => articleMap.get(id))
    .filter(Boolean)
    .map(formatPublishedArticle);

  return {
    articles: orderedArticles,
    pagination: buildPaginationMeta(page, limit, total),
  };
}

module.exports = {
  generateUniqueSlug,
  getRankedPublishedArticles,
};
