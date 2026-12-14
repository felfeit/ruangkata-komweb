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

let topicRows;
let findManyArgs;
let prismaCallCount;
let authMiddlewareCallCount;
let prismaError;

const prismaModulePath = require.resolve("../src/config/prisma");
const mockPrisma = {
  topic: {
    findMany: async (args) => {
      prismaCallCount += 1;
      findManyArgs = args;

      if (prismaError) {
        throw prismaError;
      }

      return topicRows;
    },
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
  exports: (_req, res) => {
    authMiddlewareCallCount += 1;
    res.status(401).json({
      success: false,
      message: "Authentication required",
    });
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

describe("GET /api/v1/topics", () => {
  beforeEach(() => {
    topicRows = [];
    findManyArgs = undefined;
    prismaCallCount = 0;
    authMiddlewareCallCount = 0;
    prismaError = undefined;
  });

  it("is publicly accessible and returns the standard success response", async () => {
    topicRows = [
      {
        id: "topic-1",
        name: "Technology",
        slug: "technology",
        _count: { articles: 2 },
      },
    ];

    const response = await invokeApp("GET", "/api/v1/topics");

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, {
      success: true,
      data: [
        {
          id: "topic-1",
          name: "Technology",
          slug: "technology",
          publishedArticleCount: 2,
        },
      ],
    });
    assert.equal(authMiddlewareCallCount, 0);
  });

  it("counts only published articles using a filtered relation count", async () => {
    topicRows = [
      {
        id: "topic-1",
        name: "Technology",
        slug: "technology",
        _count: { articles: 2 },
      },
    ];

    await invokeApp("GET", "/api/v1/topics");

    assert.deepEqual(findManyArgs.select._count, {
      select: {
        articles: {
          where: { status: "PUBLISHED" },
        },
      },
    });
  });

  it("includes topics with no published articles and reports a zero count", async () => {
    topicRows = [
      {
        id: "topic-empty",
        name: "Writing",
        slug: "writing",
        _count: { articles: 0 },
      },
    ];

    const response = await invokeApp("GET", "/api/v1/topics");

    assert.equal(response.status, 200);
    assert.deepEqual(response.body.data, [
      {
        id: "topic-empty",
        name: "Writing",
        slug: "writing",
        publishedArticleCount: 0,
      },
    ]);
  });

  it("orders topics by name and then id ascending", async () => {
    topicRows = [
      {
        id: "topic-a",
        name: "Alpha",
        slug: "alpha",
        _count: { articles: 0 },
      },
      {
        id: "topic-b",
        name: "Beta",
        slug: "beta",
        _count: { articles: 0 },
      },
    ];

    const response = await invokeApp("GET", "/api/v1/topics");

    assert.deepEqual(findManyArgs.orderBy, [
      { name: "asc" },
      { id: "asc" },
    ]);
    assert.deepEqual(
      response.body.data.map((topic) => topic.name),
      ["Alpha", "Beta"],
    );
  });

  it("returns an empty data array when no topics exist", async () => {
    const response = await invokeApp("GET", "/api/v1/topics");

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, {
      success: true,
      data: [],
    });
    assert.equal(prismaCallCount, 1);
  });

  it("forwards Prisma errors to the standard error handler", async (t) => {
    prismaError = new Error("Database unavailable");
    t.mock.method(console, "error", () => {});

    const response = await invokeApp("GET", "/api/v1/topics");

    assert.equal(response.status, 500);
    assert.deepEqual(response.body, {
      success: false,
      message: "Internal server error",
    });
  });
});
