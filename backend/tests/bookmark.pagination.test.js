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
const bookmarkRows = [{ id: "bookmark-1" }];
let prismaCallCount;
let findManyArgs;
let countArgs;

const prismaModulePath = require.resolve("../src/config/prisma");
const mockPrisma = {
  bookmark: {
    findMany: async (args) => {
      prismaCallCount += 1;
      findManyArgs = args;
      return bookmarkRows;
    },
    count: async (args) => {
      prismaCallCount += 1;
      countArgs = args;
      return 23;
    },
  },
  $transaction: async (operations) => {
    prismaCallCount += 1;
    return Promise.all(operations);
  },
};

require.cache[prismaModulePath] = {
  id: prismaModulePath,
  filename: prismaModulePath,
  loaded: true,
  exports: mockPrisma,
};

const authMiddlewarePath =
  require.resolve("../src/middlewares/auth.middleware");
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

function invokeApp(url) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    const chunks = [];
    socket.on("data", (chunk) => chunks.push(chunk));

    const req = new http.IncomingMessage(socket);
    req.method = "GET";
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

describe("GET /api/v1/bookmarks/my pagination (F6)", () => {
  beforeEach(() => {
    prismaCallCount = 0;
    findManyArgs = undefined;
    countArgs = undefined;
  });

  it("uses page 1 and limit 10 when pagination parameters are omitted", async () => {
    const response = await invokeApp("/api/v1/bookmarks/my");

    assert.equal(response.status, 200);
    assert.deepEqual(findManyArgs, {
      where: {
        userId: USER_ID,
        article: { status: "PUBLISHED" },
      },
      include: {
        article: {
          include: {
            author: {
              select: { id: true, name: true, username: true },
            },
            topic: true,
            _count: {
              select: {
                likes: true,
                comments: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: 0,
      take: 10,
    });
    assert.deepEqual(countArgs.where, findManyArgs.where);
    assert.deepEqual(response.body.pagination, {
      page: 1,
      limit: 10,
      total: 23,
      totalPages: 3,
    });
    assert.equal(prismaCallCount, 3);
  });

  it("uses the requested page and limit to calculate query and response metadata", async () => {
    const response = await invokeApp("/api/v1/bookmarks/my?page=2&limit=5");

    assert.equal(response.status, 200);
    assert.equal(findManyArgs.skip, 5);
    assert.equal(findManyArgs.take, 5);
    assert.deepEqual(response.body.pagination, {
      page: 2,
      limit: 5,
      total: 23,
      totalPages: 5,
    });
    assert.equal(prismaCallCount, 3);
  });

  it("accepts the maximum limit of 50", async () => {
    const response = await invokeApp("/api/v1/bookmarks/my?limit=50");

    assert.equal(response.status, 200);
    assert.equal(findManyArgs.skip, 0);
    assert.equal(findManyArgs.take, 50);
    assert.equal(response.body.pagination.limit, 50);
  });

  it("returns HTTP 400 for invalid parameters without calling Prisma", async (t) => {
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
      const response = await invokeApp(`/api/v1/bookmarks/my${query}`);

      assert.equal(response.status, 400, `Expected 400 for ${query}`);
      assert.deepEqual(response.body, {
        success: false,
        message: "Invalid pagination parameters",
      });
    }

    assert.equal(prismaCallCount, 0);
  });
});
