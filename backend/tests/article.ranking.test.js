const { beforeEach, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { PassThrough } = require("node:stream");

process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET = "test-access-secret-for-unit-tests-only";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-for-unit-tests-only";
process.env.SUPABASE_URL = "https://test-project.supabase.co";
process.env.SUPABASE_SECRET_KEY = "test-supabase-secret-key";
process.env.SUPABASE_ARTICLE_IMAGE_STORAGE_BUCKET = "article-images";
process.env.SUPABASE_PROFILE_IMAGE_STORAGE_BUCKET = "profile-images";
process.env.CLIENT_URL = "http://localhost:5173";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const TOPIC_A_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TOPIC_B_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const TOPIC_WITHOUT_ARTICLES_ID =
  "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const ARTICLE_IDS = [
  "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
];
const rankedRows = [
  { id: ARTICLE_IDS[0], score: 2 },
  { id: ARTICLE_IDS[1], score: 0 },
  { id: ARTICLE_IDS[2], score: 0 },
];
const articleRows = ARTICLE_IDS.map((id, index) => ({
  id,
  title: `Article ${id}`,
  topicId: index < 2 ? TOPIC_A_ID : TOPIC_B_ID,
  coverImagePath:
    index === 0 ? `articles/${id}/11111111-1111-4111-8111-111111111111.webp` : null,
  _count: {
    likes: index === 0 ? 2 : 0,
    comments: index === 1 ? 3 : 0,
  },
}));
const articlesById = new Map(articleRows.map((article) => [article.id, article]));

let prismaCallCount;
let articleFindManyArgs;
let articleCountArgs;
let rawQueries;

const prismaModulePath = require.resolve("../src/config/prisma");
const mockPrisma = {
  article: {
    findMany: async (args) => {
      prismaCallCount += 1;
      articleFindManyArgs.push(args);

      const requestedIds = args.where.id?.in;
      if (requestedIds) {
        return requestedIds
          .slice()
          .reverse()
          .map((id) => articlesById.get(id))
          .filter(Boolean);
      }

      return articleRows
        .filter(
          (article) =>
            args.where.topicId === undefined ||
            article.topicId === args.where.topicId,
        )
        .slice(args.skip, args.skip + args.take);
    },
    count: async (args) => {
      prismaCallCount += 1;
      articleCountArgs.push(args);
      return articleRows.filter(
        (article) =>
          args.where.topicId === undefined ||
          article.topicId === args.where.topicId,
      ).length;
    },
  },
  $transaction: async (operations) => {
    prismaCallCount += 1;
    return Promise.all(operations);
  },
  $queryRaw: async (strings, ...values) => {
    prismaCallCount += 1;
    rawQueries.push({ sql: strings.join("?"), values });

    const limit = values.at(-2);
    const skip = values.at(-1);
    const topicId = values.find((value) =>
      [TOPIC_A_ID, TOPIC_B_ID, TOPIC_WITHOUT_ARTICLES_ID].includes(value),
    );
    const matchingRows = topicId
      ? rankedRows.filter(
          (row) => articlesById.get(row.id)?.topicId === topicId,
        )
      : rankedRows;
    return matchingRows.slice(skip, skip + limit);
  },
};

require.cache[prismaModulePath] = {
  id: prismaModulePath,
  filename: prismaModulePath,
  loaded: true,
  exports: mockPrisma,
};

const authMiddlewarePath = require.resolve("../src/middlewares/auth.middleware");
require.cache[authMiddlewarePath] = {
  id: authMiddlewarePath,
  filename: authMiddlewarePath,
  loaded: true,
  exports: (req, _res, next) => {
    req.user = { id: USER_ID };
    next();
  },
};

const app = require("../src/app");

function invokeApp(method, url) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    const chunks = [];
    socket.on("data", (chunk) => chunks.push(chunk));

    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = {};
    req.push(null);

    const res = new http.ServerResponse(req);
    res.assignSocket(socket);

    res.on("finish", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      const headerSeparator = raw.indexOf("\r\n\r\n");
      const bodyText =
        headerSeparator !== -1 ? raw.slice(headerSeparator + 4) : raw;
      try {
        resolve({
          status: res.statusCode,
          body: JSON.parse(bodyText),
        });
      } catch (error) {
        reject(error);
      }
    });

    app(req, res, reject);
  });
}

describe("Article ranking and pagination (F3)", () => {
  beforeEach(() => {
    prismaCallCount = 0;
    articleFindManyArgs = [];
    articleCountArgs = [];
    rawQueries = [];
  });

  it("uses default page 1 and limit 10 for published articles", async () => {
    const response = await invokeApp("GET", "/api/v1/articles");

    assert.equal(response.status, 200);
    assert.deepEqual(articleFindManyArgs[0].where, {
      status: "PUBLISHED",
    });
    assert.equal(articleFindManyArgs[0].skip, 0);
    assert.equal(articleFindManyArgs[0].take, 10);
    assert.deepEqual(response.body.pagination, {
      page: 1,
      limit: 10,
      total: 3,
      totalPages: 1,
    });
  });

  it("accepts the maximum limit of 50", async () => {
    const response = await invokeApp("GET", "/api/v1/articles?limit=50");

    assert.equal(response.status, 200);
    assert.equal(articleFindManyArgs[0].skip, 0);
    assert.equal(articleFindManyArgs[0].take, 50);
    assert.equal(response.body.pagination.limit, 50);
  });

  it("rejects invalid pagination with HTTP 400 before any Prisma query", async (t) => {
    t.mock.method(console, "error", () => {});

    const invalidQueries = [
      "?page=0",
      "?limit=0",
      "?page=",
      "?limit=",
      "?page=-1",
      "?limit=-1",
      "?page=invalid",
      "?limit=invalid",
      "?page=1.5",
      "?limit=10.5",
      "?page=9007199254740992",
      "?limit=9007199254740992",
      "?page=9007199254740991.1",
      "?limit=51",
      "?page=900719925474101",
    ];

    for (const query of invalidQueries) {
      const response = await invokeApp("GET", `/api/v1/articles${query}`);

      assert.equal(response.status, 400, `Expected 400 for ${query}`);
      assert.equal(response.body.success, false);
    }

    for (const path of [
      "/api/v1/articles/my?page=0",
      "/api/v1/articles?sort=popular&page=0",
      "/api/v1/articles/trending?page=0",
    ]) {
      const response = await invokeApp("GET", path);
      assert.equal(response.status, 400, `Expected 400 for ${path}`);
    }

    assert.equal(prismaCallCount, 0);
  });

  it("ranks popular articles across all time with stable ordering and keeps zero-score rows", async () => {
    const response = await invokeApp(
      "GET",
      "/api/v1/articles?sort=popular",
    );

    assert.equal(response.status, 200);
    assert.deepEqual(rawQueries[0].values.slice(0, 6), Array(6).fill(null));
    assert.deepEqual(rawQueries[0].values.slice(-2), [10, 0]);
    assert.match(
      rawQueries[0].sql.replace(/\s+/g, " "),
      /ORDER BY score DESC, a\.published_at DESC, a\.created_at DESC, a\.id ASC/,
    );
    assert.match(rawQueries[0].sql, /LEFT JOIN/);
    assert.match(rawQueries[0].sql, /COALESCE\(l\.total, 0\)/);
    assert.deepEqual(articleFindManyArgs[0].where.id.in, ARTICLE_IDS);
    assert.deepEqual(
      response.body.data.map((article) => article.id),
      ARTICLE_IDS,
    );
    assert.deepEqual(response.body.pagination, {
      page: 1,
      limit: 10,
      total: 3,
      totalPages: 1,
    });
  });

  it("uses rolling seven-day trending, binds literal search patterns, and paginates results", async () => {
    const search = "%_\\";
    const encodedSearch = encodeURIComponent(search);
    const response = await invokeApp(
      "GET",
      `/api/v1/articles/trending?page=2&limit=1&search=${encodedSearch}`,
    );

    assert.equal(response.status, 200);

    const { sql, values } = rawQueries[0];
    const sinceValues = values.slice(0, 6);
    const expectedSearchPattern = "\\%\\_\\\\";
    const expectedWindowMs = 7 * 24 * 60 * 60 * 1000;

    assert.ok(sinceValues.every((value) => value instanceof Date));
    assert.equal(new Set(sinceValues.map((value) => value.getTime())).size, 1);
    const observedWindowMs = Date.now() - sinceValues[0].getTime();
    assert.ok(observedWindowMs >= expectedWindowMs);
    assert.ok(observedWindowMs < expectedWindowMs + 1000);
    assert.equal(values[6], expectedSearchPattern);
    assert.equal(values[7], expectedSearchPattern);
    assert.deepEqual(values.slice(-2), [1, 1]);
    assert.ok(sql.includes("ESCAPE E'\\\\'"));
    assert.equal(sql.includes(search), false);
    assert.deepEqual(articleCountArgs[0].where, {
      status: "PUBLISHED",
      title: {
        contains: expectedSearchPattern,
        mode: "insensitive",
      },
    });
    assert.deepEqual(articleFindManyArgs[0].where.id.in, [ARTICLE_IDS[1]]);
    assert.deepEqual(
      response.body.data.map((article) => article.id),
      [ARTICLE_IDS[1]],
    );
    assert.deepEqual(response.body.pagination, {
      page: 2,
      limit: 1,
      total: 3,
      totalPages: 3,
    });
  });

  it("escapes wildcard characters consistently for Prisma list and count filters", async () => {
    const search = "%_\\";
    const response = await invokeApp(
      "GET",
      `/api/v1/articles?search=${encodeURIComponent(search)}`,
    );
    const expectedSearchPattern = "\\%\\_\\\\";

    assert.equal(response.status, 200);
    assert.deepEqual(articleFindManyArgs[0].where.title, {
      contains: expectedSearchPattern,
      mode: "insensitive",
    });
    assert.deepEqual(articleCountArgs[0].where.title, {
      contains: expectedSearchPattern,
      mode: "insensitive",
    });
  });

  it("filters latest articles by topic and paginates only matching results", async () => {
    const response = await invokeApp(
      "GET",
      `/api/v1/articles?topicId=${TOPIC_A_ID}&page=2&limit=1`,
    );

    assert.equal(response.status, 200);
    assert.deepEqual(articleFindManyArgs[0].where, {
      status: "PUBLISHED",
      topicId: TOPIC_A_ID,
    });
    assert.deepEqual(articleCountArgs[0].where, {
      status: "PUBLISHED",
      topicId: TOPIC_A_ID,
    });
    assert.deepEqual(
      response.body.data.map((article) => article.id),
      [ARTICLE_IDS[1]],
    );
    assert.deepEqual(response.body.pagination, {
      page: 2,
      limit: 1,
      total: 2,
      totalPages: 2,
    });
  });

  it("filters popular ranking and total by topic", async () => {
    const response = await invokeApp(
      "GET",
      `/api/v1/articles?sort=popular&topicId=${TOPIC_B_ID}`,
    );

    assert.equal(response.status, 200);
    assert.match(rawQueries[0].sql, /a\.topic_id = \?::uuid/);
    assert.equal(
      rawQueries[0].values.filter((value) => value === TOPIC_B_ID).length,
      2,
    );
    assert.deepEqual(articleCountArgs[0].where, {
      status: "PUBLISHED",
      topicId: TOPIC_B_ID,
    });
    assert.deepEqual(articleFindManyArgs[0].where.id.in, [ARTICLE_IDS[2]]);
    assert.deepEqual(
      response.body.data.map((article) => article.id),
      [ARTICLE_IDS[2]],
    );
    assert.deepEqual(response.body.pagination, {
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    });
  });

  it("returns an empty page for a valid topic with no published articles", async () => {
    const response = await invokeApp(
      "GET",
      `/api/v1/articles?topicId=${TOPIC_WITHOUT_ARTICLES_ID}`,
    );

    assert.equal(response.status, 200);
    assert.deepEqual(response.body.data, []);
    assert.deepEqual(response.body.pagination, {
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0,
    });
  });

  it("rejects an invalid topic UUID before querying Prisma", async () => {
    const response = await invokeApp(
      "GET",
      "/api/v1/articles?topicId=not-a-uuid",
    );

    assert.equal(response.status, 400);
    assert.deepEqual(response.body, {
      success: false,
      message: "Invalid topicId format",
    });
    assert.equal(prismaCallCount, 0);
  });

  it("formats coverImageUrl, likeCount, and commentCount and omits coverImagePath", async () => {
    const response = await invokeApp("GET", "/api/v1/articles");

    assert.equal(response.status, 200);
    assert.deepEqual(articleFindManyArgs[0].include._count, {
      select: {
        likes: true,
        comments: true,
      },
    });
    assert.equal(
      response.body.data[0].coverImageUrl,
      `https://test-project.supabase.co/storage/v1/object/public/article-images/articles/${ARTICLE_IDS[0]}/11111111-1111-4111-8111-111111111111.webp`,
    );
    assert.equal("coverImagePath" in response.body.data[0], false);
    assert.equal("_count" in response.body.data[0], false);
    assert.equal(response.body.data[0].likeCount, 2);
    assert.equal(response.body.data[0].commentCount, 0);
    assert.equal(response.body.data[1].coverImageUrl, null);
    assert.equal(response.body.data[1].likeCount, 0);
    assert.equal(response.body.data[1].commentCount, 3);
  });
});
