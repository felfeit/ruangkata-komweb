const prisma = require("../config/prisma");

const { uploadImage, deleteImage } = require("./storage.service");

function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// Mengubah judul menjadi URL-friendly slug
function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Memastikan slug belum digunakan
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

async function createArticle(userId, data) {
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

  if (topicId !== undefined && topicId !== null) {
    if (typeof topicId !== "string") {
      throw createError("Invalid topic ID");
    }

    const topic = await prisma.topic.findUnique({
      where: { id: topicId },
      select: { id: true },
    });

    if (!topic) {
      throw createError("Topic not found", 404);
    }
  }

  const slug = await generateUniqueSlug(normalizedTitle);

  try {
    const article = await prisma.article.create({
      data: {
        userId,
        topicId: topicId || null,
        title: normalizedTitle,
        subtitle: normalizedSubtitle,
        slug,
        contentMarkdown: normalizedContent,
        status: articleStatus,
        publishedAt: articleStatus === "PUBLISHED" ? new Date() : null,
      },
      include: {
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
    });

    return article;
  } catch (error) {
    if (error.code === "P2002") {
      throw createError("Article slug already exists", 409);
    }

    throw error;
  }
}

function parsePagination(query = {}) {
  const page = parsePaginationInteger(query.page, 1);
  const limit = parsePaginationInteger(query.limit, 10);

  if (!Number.isSafeInteger(page) || page < 1) {
    throw createError("Page must be a positive integer");
  }

  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
    throw createError("Limit must be between 1 and 50");
  }

  const skip = (page - 1) * limit;

  if (!Number.isSafeInteger(skip)) {
    throw createError("Invalid pagination parameters");
  }

  return {
    page,
    limit,
    skip,
  };
}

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

  const where = {
    userId: author.id,
    status: "PUBLISHED",
  };
  const [articles, total] = await prisma.$transaction([
    prisma.article.findMany({
      where,
      include: {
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
      orderBy: [
        { publishedAt: "desc" },
        { createdAt: "desc" },
        { id: "asc" },
      ],
      skip,
      take: limit,
    }),
    prisma.article.count({ where }),
  ]);

  return {
    articles,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

function parsePaginationInteger(value, defaultValue) {
  const input = value ?? defaultValue;

  if (typeof input === "string") {
    if (/^[0-9]+$/.exec(input)?.[0] !== input) {
      return Number.NaN;
    }
  } else if (typeof input !== "number") {
    return Number.NaN;
  }

  return Number(input);
}

function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, "\\$&");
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

  const where = {
    status: "PUBLISHED",
  };

  if (query.search !== undefined) {
    if (typeof query.search !== "string") {
      throw createError("Invalid search parameter");
    }

    const search = query.search.trim();

    if (search.length > 100) {
      throw createError("Search must not exceed 100 characters");
    }

    if (search) {
      where.title = {
        contains: escapeLikePattern(search),
        mode: "insensitive",
      };
    }
  }

  if (query.topicId !== undefined) {
    where.topicId = query.topicId;
  }

  const [articles, total] = await prisma.$transaction([
    prisma.article.findMany({
      where,
      include: {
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
      skip,
      take: limit,
    }),
    prisma.article.count({ where }),
  ]);

  return {
    articles,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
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
    where: {
      status: "PUBLISHED",
      OR: conditions,
    },
    include: {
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
  });

  if (!article) {
    throw createError("Article not found", 404);
  }

  return article;
}

async function getMyArticles(userId, query = {}) {
  const { page, limit, skip } = parsePagination(query);

  const where = {
    userId,
  };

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
        topic: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
      orderBy: {
        updatedAt: "desc",
      },
      skip,
      take: limit,
    }),
    prisma.article.count({ where }),
  ]);

  return {
    articles,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async function updateArticle(articleId, userId, data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw createError("Invalid request body");
  }

  const { title, subtitle, contentMarkdown, topicId, status } = data;

  const existingArticle = await prisma.article.findFirst({
    where: {
      id: articleId,
      userId,
    },
    select: {
      id: true,
      status: true,
      publishedAt: true,
    },
  });

  if (!existingArticle) {
    throw createError("Article not found", 404);
  }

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

  if (topicId !== undefined) {
    if (topicId === null) {
      updateData.topicId = null;
    } else {
      if (typeof topicId !== "string") {
        throw createError("Invalid topic ID");
      }

      const topic = await prisma.topic.findUnique({
        where: { id: topicId },
        select: { id: true },
      });

      if (!topic) {
        throw createError("Topic not found", 404);
      }

      updateData.topicId = topicId;
    }
  }

  if (status !== undefined) {
    if (!["DRAFT", "PUBLISHED"].includes(status)) {
      throw createError("Invalid article status");
    }

    updateData.status = status;
  }

  // Mengatur tanggal publikasi berdasarkan perubahan status
  const nextStatus = updateData.status ?? existingArticle.status;

  if (nextStatus === "PUBLISHED" && existingArticle.status === "DRAFT") {
    updateData.publishedAt = new Date();
  }

  if (nextStatus === "DRAFT" && existingArticle.status === "PUBLISHED") {
    updateData.publishedAt = null;
  }

  try {
    return await prisma.article.update({
      where: {
        id: articleId,
      },
      data: updateData,
      include: {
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
    where: {
      id: articleId,
      userId,
    },
    select: {
      id: true,
      coverImagePath: true,
    },
  });

  if (!article) {
    throw createError("Article not found", 404);
  }

  // Hapus cover image terlebih dahulu.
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
    where: {
      id: articleId,
      userId,
    },
  });

  if (result.count === 0) {
    throw createError("Article not found", 404);
  }

  return {
    id: articleId,
  };
}

async function updateCoverImage(articleId, userId, file) {
  if (!file) {
    throw createError("Cover image is required");
  }

  const article = await prisma.article.findFirst({
    where: {
      id: articleId,
      userId,
    },
    select: {
      id: true,
      coverImagePath: true,
    },
  });

  if (!article) {
    throw createError("Article not found", 404);
  }

  // Upload cover image baru.
  const uploadedImage = await uploadImage(file, "article", articleId);

  let updatedArticle;

  try {
    updatedArticle = await prisma.article.update({
      where: {
        id: articleId,
      },
      data: {
        coverImagePath: uploadedImage.path,
      },
      select: {
        id: true,
        title: true,
        slug: true,
        coverImagePath: true,
        updatedAt: true,
      },
    });
  } catch (error) {
    // Bersihkan gambar baru jika update database gagal.
    try {
      await deleteImage(uploadedImage.path, "article", articleId);
    } catch (cleanupError) {
      console.error("Failed to clean up uploaded cover image:", cleanupError);
    }

    throw error;
  }

  // Hapus cover image lama setelah database berhasil diperbarui.
  if (article.coverImagePath) {
    try {
      await deleteImage(article.coverImagePath, "article", articleId);
    } catch (error) {
      console.error("Failed to delete old cover image:", error);
    }
  }

  return {
    ...updatedArticle,
    coverImageUrl: uploadedImage.url,
    imageSize: uploadedImage.size,
  };
}

async function deleteCoverImage(articleId, userId) {
  const article = await prisma.article.findFirst({
    where: {
      id: articleId,
      userId,
    },
    select: {
      id: true,
      coverImagePath: true,
    },
  });

  if (!article) {
    throw createError("Article not found", 404);
  }

  if (!article.coverImagePath) {
    throw createError("Cover image not found", 404);
  }

  await prisma.article.update({
    where: {
      id: articleId,
    },
    data: {
      coverImagePath: null,
    },
  });

  try {
    await deleteImage(article.coverImagePath, "article", articleId);
  } catch (error) {
    console.error("Failed to delete cover image from storage:", error);
  }

  return {
    id: articleId,
  };
}

async function getFeaturedArticle() {
  return prisma.article.findFirst({
    where: {
      status: "PUBLISHED",
    },
    include: {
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
  });
}

async function getRankedPublishedArticles(query = {}, period = "all") {
  const { page, limit, skip } = parsePagination(query);

  const where = {
    status: "PUBLISHED",
  };

  let search = null;

  if (query.search !== undefined) {
    if (typeof query.search !== "string") {
      throw createError("Invalid search parameter");
    }

    search = query.search.trim();

    if (search.length > 100) {
      throw createError("Search must not exceed 100 characters");
    }

    if (!search) search = null;
  }

  const searchPattern = search === null ? null : escapeLikePattern(search);

  if (searchPattern) {
    where.title = {
      contains: searchPattern,
      mode: "insensitive",
    };
  }

  const topicId = period === "all" ? query.topicId ?? null : null;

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
      where: {
        id: {
          in: articleIds,
        },
      },
      include: {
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
    })
    : [];

  // findMany tidak menjamin urutan ID sesuai hasil query ranking.
  const articleMap = new Map(articles.map((article) => [article.id, article]));
  const orderedArticles = articleIds
    .map((id) => articleMap.get(id))
    .filter(Boolean);

  return {
    articles: orderedArticles,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async function getTrendingArticles(query = {}) {
  return getRankedPublishedArticles(query, "trending");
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
