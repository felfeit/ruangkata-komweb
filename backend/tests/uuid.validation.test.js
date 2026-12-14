const { describe, it, before, after, beforeEach, mock } = require("node:test");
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
const EXISTING_ARTICLE_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const MISSING_UUID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const SLUG_ARTICLE = {
  id: EXISTING_ARTICLE_ID,
  userId: USER_ID,
  title: "Example Article",
  subtitle: null,
  slug: "example-article-slug",
  contentMarkdown: "# Hello",
  coverImagePath: null,
  status: "PUBLISHED",
  publishedAt: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  author: { id: USER_ID, name: "Owner", username: "owner" },
  topic: null,
};

let dbQueryCount = 0;

const prismaModulePath = require.resolve("../src/config/prisma");
const mockPrisma = {
  user: {
    findUnique: async ({ where }) => {
      if (where.id === USER_ID) {
        return { id: USER_ID, username: "owner", email: "owner@example.com" };
      }
      return null;
    },
  },
  article: {
    findFirst: async ({ where }) => {
      dbQueryCount += 1;
      const matchesSlug =
        Array.isArray(where.OR) &&
        where.OR.some((cond) => cond.slug === SLUG_ARTICLE.slug);
      const matchesId =
        where.id === EXISTING_ARTICLE_ID ||
        (Array.isArray(where.OR) &&
          where.OR.some((cond) => cond.id === EXISTING_ARTICLE_ID));
      if (matchesSlug || matchesId) {
        return SLUG_ARTICLE;
      }
      return null;
    },
    findMany: async () => {
      dbQueryCount += 1;
      return [];
    },
    count: async () => {
      dbQueryCount += 1;
      return 0;
    },
    $queryRaw: async () => [],
  },
  comment: {
    findFirst: async () => {
      dbQueryCount += 1;
      return null;
    },
    findMany: async () => {
      dbQueryCount += 1;
      return [];
    },
    count: async () => {
      dbQueryCount += 1;
      return 0;
    },
  },
  bookmark: {
    findUnique: async () => {
      dbQueryCount += 1;
      return null;
    },
    findMany: async () => {
      dbQueryCount += 1;
      return [];
    },
    count: async () => {
      dbQueryCount += 1;
      return 0;
    },
  },
  like: {
    findUnique: async () => {
      dbQueryCount += 1;
      return null;
    },
    count: async () => {
      dbQueryCount += 1;
      return 3;
    },
  },
  $queryRaw: async () => [],
  $transaction: async (queries) => Promise.all(queries),
};

require.cache[prismaModulePath] = {
  id: prismaModulePath,
  filename: prismaModulePath,
  loaded: true,
  exports: mockPrisma,
};

const { generateAccessToken } = require("../src/utils/token.util");
const app = require("../src/app");

function invokeApp(method, url, headers = {}, bodyPayload = null) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    const chunks = [];
    socket.on("data", (chunk) => chunks.push(chunk));

    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    const normalizedHeaders = Object.fromEntries(
      Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]),
    );

    if (bodyPayload !== null) {
      const json = JSON.stringify(bodyPayload);
      normalizedHeaders["content-type"] = "application/json";
      normalizedHeaders["content-length"] = String(Buffer.byteLength(json));
      req.headers = normalizedHeaders;
      req.push(json);
    } else {
      req.headers = normalizedHeaders;
    }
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

describe("UUID route parameter validation (S3)", () => {
  let token;

  before(() => {
    token = generateAccessToken(USER_ID);
  });

  after(() => {
    mock.restoreAll();
  });

  beforeEach(() => {
    dbQueryCount = 0;
  });

  it("returns HTTP 400 without querying Prisma for invalid :articleId across article, comment, bookmark, and like routes", async () => {
    const invalidId = "not-a-valid-uuid";
    const endpoints = [
      { method: "PUT", path: `/api/v1/articles/${invalidId}`, auth: true },
      { method: "DELETE", path: `/api/v1/articles/${invalidId}`, auth: true },
      {
        method: "POST",
        path: `/api/v1/articles/${invalidId}/cover-image`,
        auth: true,
      },
      {
        method: "DELETE",
        path: `/api/v1/articles/${invalidId}/cover-image`,
        auth: true,
      },
      {
        method: "POST",
        path: `/api/v1/comments/articles/${invalidId}`,
        auth: true,
      },
      {
        method: "GET",
        path: `/api/v1/comments/articles/${invalidId}`,
        auth: false,
      },
      {
        method: "POST",
        path: `/api/v1/bookmarks/articles/${invalidId}`,
        auth: true,
      },
      {
        method: "DELETE",
        path: `/api/v1/bookmarks/articles/${invalidId}`,
        auth: true,
      },
      {
        method: "GET",
        path: `/api/v1/bookmarks/articles/${invalidId}`,
        auth: true,
      },
      {
        method: "POST",
        path: `/api/v1/likes/articles/${invalidId}`,
        auth: true,
      },
      {
        method: "DELETE",
        path: `/api/v1/likes/articles/${invalidId}`,
        auth: true,
      },
      {
        method: "GET",
        path: `/api/v1/likes/articles/${invalidId}/me`,
        auth: true,
      },
      {
        method: "GET",
        path: `/api/v1/likes/articles/${invalidId}`,
        auth: false,
      },
    ];

    for (const endpoint of endpoints) {
      const headers = endpoint.auth ? { Authorization: `Bearer ${token}` } : {};
      const { status, body } = await invokeApp(
        endpoint.method,
        endpoint.path,
        headers,
      );

      assert.equal(
        status,
        400,
        `Expected 400 for ${endpoint.method} ${endpoint.path}, got ${status}`,
      );
      assert.deepEqual(body, {
        success: false,
        message: "Invalid articleId format",
      });
    }

    assert.equal(dbQueryCount, 0);
  });

  it("returns HTTP 400 without querying Prisma for invalid :commentId routes", async () => {
    const invalidId = "12345";
    const endpoints = [
      { method: "PUT", path: `/api/v1/comments/${invalidId}` },
      { method: "DELETE", path: `/api/v1/comments/${invalidId}` },
    ];

    for (const endpoint of endpoints) {
      const { status, body } = await invokeApp(endpoint.method, endpoint.path, {
        Authorization: `Bearer ${token}`,
      });

      assert.equal(status, 400);
      assert.deepEqual(body, {
        success: false,
        message: "Invalid commentId format",
      });
    }

    assert.equal(dbQueryCount, 0);
  });

  it("preserves static routes and slug-based GET /articles/:articleId lookup", async () => {
    const staticChecks = [
      { path: "/api/v1/articles/featured", auth: false },
      { path: "/api/v1/articles/trending", auth: false },
      { path: "/api/v1/articles/my", auth: true },
      { path: "/api/v1/bookmarks/my", auth: true },
    ];

    for (const check of staticChecks) {
      const headers = check.auth ? { Authorization: `Bearer ${token}` } : {};
      const { status, body } = await invokeApp("GET", check.path, headers);
      assert.equal(status, 200, `Expected 200 for ${check.path}`);
      assert.equal(body.success, true);
    }

    const slugResult = await invokeApp(
      "GET",
      `/api/v1/articles/${SLUG_ARTICLE.slug}`,
    );
    assert.equal(slugResult.status, 200);
    assert.equal(slugResult.body.data.slug, SLUG_ARTICLE.slug);
  });

  it("passes valid UUIDs through and returns HTTP 404 for nonexistent records", async () => {
    const notFoundChecks = [
      {
        method: "DELETE",
        path: `/api/v1/articles/${MISSING_UUID}`,
        auth: true,
        message: "Article not found",
      },
      {
        method: "GET",
        path: `/api/v1/comments/articles/${MISSING_UUID}`,
        auth: false,
        message: "Article not found",
      },
      {
        method: "PUT",
        path: `/api/v1/comments/${MISSING_UUID}`,
        auth: true,
        message: "Comment not found",
      },
      {
        method: "DELETE",
        path: `/api/v1/comments/${MISSING_UUID}`,
        auth: true,
        message: "Comment not found",
      },
      {
        method: "GET",
        path: `/api/v1/likes/articles/${MISSING_UUID}`,
        auth: false,
        message: "Article not found",
      },
      {
        method: "GET",
        path: `/api/v1/bookmarks/articles/${MISSING_UUID}`,
        auth: true,
        message: "Article not found",
      },
    ];

    for (const check of notFoundChecks) {
      const headers = check.auth ? { Authorization: `Bearer ${token}` } : {};
      const { status, body } = await invokeApp(
        check.method,
        check.path,
        headers,
      );

      assert.equal(
        status,
        404,
        `Expected 404 for ${check.method} ${check.path}, got ${status}`,
      );
      assert.deepEqual(body, {
        success: false,
        message: check.message,
      });
    }
  });

  it("allows valid UUIDs for existing records to succeed", async () => {
    const likeRes = await invokeApp(
      "GET",
      `/api/v1/likes/articles/${EXISTING_ARTICLE_ID}`,
    );
    assert.equal(likeRes.status, 200);
    assert.deepEqual(likeRes.body, {
      success: true,
      data: {
        articleId: EXISTING_ARTICLE_ID,
        totalLikes: 3,
      },
    });

    const commentsRes = await invokeApp(
      "GET",
      `/api/v1/comments/articles/${EXISTING_ARTICLE_ID}`,
    );
    assert.equal(commentsRes.status, 200);
    assert.equal(commentsRes.body.success, true);
    assert.deepEqual(commentsRes.body.data, []);
  });
});
