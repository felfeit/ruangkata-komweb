const prisma = require("../config/prisma");

async function getTopics() {
  const topics = await prisma.topic.findMany({
    select: {
      id: true,
      name: true,
      slug: true,
      _count: {
        select: {
          articles: {
            where: { status: "PUBLISHED" },
          },
        },
      },
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });

  return topics.map(({ _count, ...topic }) => ({
    ...topic,
    publishedArticleCount: _count.articles,
  }));
}

module.exports = {
  getTopics,
};
