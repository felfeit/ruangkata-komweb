const prisma = require("../config/prisma");
const { getImagePublicUrl } = require("./storage.service");

function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function searchAll(query = {}) {
  if (typeof query.q !== "string" || !query.q.trim()) {
    throw createError("Search query is required");
  }

  const keyword = query.q.trim();

  if (keyword.length > 100) {
    throw createError("Search query must not exceed 100 characters");
  }

  const [articles, topics, users] = await Promise.all([
    prisma.article.findMany({
      where: {
        status: "PUBLISHED",
        OR: [
          { title: { contains: keyword, mode: "insensitive" } },
          { subtitle: { contains: keyword, mode: "insensitive" } },
          { contentMarkdown: { contains: keyword, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        title: true,
        subtitle: true,
        slug: true,
        coverImagePath: true,
        publishedAt: true,
        author: {
          select: {
            id: true,
            name: true,
            username: true,
          },
        },
        topic: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 10,
    }),

    prisma.topic.findMany({
      where: {
        OR: [
          { name: { contains: keyword, mode: "insensitive" } },
          { slug: { contains: keyword, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        name: true,
        slug: true,
      },
      orderBy: { name: "asc" },
      take: 10,
    }),

    prisma.user.findMany({
      where: {
        OR: [
          { name: { contains: keyword, mode: "insensitive" } },
          { username: { contains: keyword, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        name: true,
        username: true,
        bio: true,
        profileImagePath: true,
      },
      orderBy: { name: "asc" },
      take: 10,
    }),
  ]);

  return {
    articles,
    topics,
    users: users.map(({ profileImagePath, ...user }) => ({
      ...user,
      profileImageUrl: getImagePublicUrl(profileImagePath, "profile"),
    })),
  };
}

module.exports = {
  searchAll,
};
