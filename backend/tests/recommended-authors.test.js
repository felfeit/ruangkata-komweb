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

const USER_IDS = [
  "11111111-1111-4111-8111-111111111111",
  "22222222-2222-4222-8222-222222222222",
  "33333333-3333-4333-8333-333333333333",
  "44444444-4444-4444-8444-444444444444",
  "55555555-5555-4555-8555-555555555555",
  "66666666-6666-4666-8666-666666666666",
];
let rankedAuthors;
let users;
let groupByArgs;
let userFindManyArgs;
let authMiddlewareCallCount;

const prismaModulePath = require.resolve("../src/config/prisma");
const mockPrisma = {
  article: {
    groupBy: async (args) => {
      groupByArgs = args;
      return rankedAuthors.slice(0, args.take);
    },
  },
  user: {
    findMany: async (args) => {
      userFindManyArgs = args;
      const selectedFields = Object.keys(args.select);

      return users
        .filter((user) => args.where.id.in.includes(user.id))
        .map((user) =>
          Object.fromEntries(
            selectedFields.map((field) => [field, user[field]]),
          ),
        );
    },
  },
};

require.cache[prismaModulePath] = {
  id: prismaModulePath,
  filename: prismaModulePath,
  loaded: true,
  exports: mockPrisma,
};

const storageServicePath = require.resolve("../src/services/storage.service");
require.cache[storageServicePath] = {
  id: storageServicePath,
  filename: storageServicePath,
  loaded: true,
  exports: {
    uploadImage: async () => {},
    deleteImage: async () => {},
    getImagePublicUrl: (path, type) =>
      path ? `https://images.example/${type}/${path}` : null,
  },
};

const authMiddlewarePath = require.resolve("../src/middlewares/auth.middleware");
require.cache[authMiddlewarePath] = {
  id: authMiddlewarePath,
  filename: authMiddlewarePath,
  loaded: true,
  exports: (_req, res) => {
    authMiddlewareCallCount += 1;
    return res.status(401).json({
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

function createUser(id, index) {
  return {
    id,
    name: `Writer ${index}`,
    username: `writer_${index}`,
    email: `writer${index}@example.com`,
    passwordHash: "must-not-be-returned",
    bio: `Bio ${index}`,
    profileImagePath: `users/${id}/avatar.webp`,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    refreshTokens: [{ tokenHash: "must-not-be-returned" }],
  };
}

describe("GET /api/v1/users/recommended", () => {
  beforeEach(() => {
    rankedAuthors = [
      {
        userId: USER_IDS[0],
        _count: { id: 6 },
        _max: { publishedAt: new Date("2026-03-01") },
      },
      {
        userId: USER_IDS[1],
        _count: { id: 5 },
        _max: { publishedAt: new Date("2026-04-02") },
      },
      {
        userId: USER_IDS[2],
        _count: { id: 5 },
        _max: { publishedAt: new Date("2026-04-02") },
      },
      {
        userId: USER_IDS[3],
        _count: { id: 5 },
        _max: { publishedAt: new Date("2026-03-31") },
      },
      {
        userId: USER_IDS[4],
        _count: { id: 2 },
        _max: { publishedAt: new Date("2026-04-03") },
      },
      {
        userId: USER_IDS[5],
        _count: { id: 1 },
        _max: { publishedAt: new Date("2026-04-04") },
      },
    ];
    const draftOnlyUser = createUser(
      "77777777-7777-4777-8777-777777777777",
      7,
    );
    draftOnlyUser.username = "draft_only";
    users = [
      ...USER_IDS.map((id, index) => createUser(id, index + 1)).reverse(),
      draftOnlyUser,
    ];
    groupByArgs = undefined;
    userFindManyArgs = undefined;
    authMiddlewareCallCount = 0;
  });

  it("returns at most five public authors ranked by count, latest publication, then user ID", async () => {
    const response = await invokeApp("GET", "/api/v1/users/recommended");

    assert.equal(response.status, 200);
    assert.deepEqual(
      response.body.data.map((author) => author.id),
      USER_IDS.slice(0, 5),
    );
    assert.equal(response.body.data.length, 5);
    assert.deepEqual(groupByArgs.by, ["userId"]);
    assert.deepEqual(groupByArgs.where, { status: "PUBLISHED" });
    assert.deepEqual(groupByArgs.orderBy, [
      { _count: { id: "desc" } },
      { _max: { publishedAt: "desc" } },
      { userId: "asc" },
    ]);
    assert.equal(groupByArgs.take, 5);
    assert.deepEqual(userFindManyArgs.select, {
      id: true,
      name: true,
      username: true,
      bio: true,
      profileImagePath: true,
      createdAt: true,
    });
    assert.equal(authMiddlewareCallCount, 0);

    for (const author of response.body.data) {
      assert.equal(
        author.profileImageUrl,
        `https://images.example/profile/users/${author.id}/avatar.webp`,
      );
      assert.equal(Object.hasOwn(author, "email"), false);
      assert.equal(Object.hasOwn(author, "passwordHash"), false);
      assert.equal(Object.hasOwn(author, "refreshTokens"), false);
      assert.equal(Object.hasOwn(author, "profileImagePath"), false);
    }

    assert.equal(
      response.body.data.some((author) => author.username === "draft_only"),
      false,
    );
  });

  it("returns an empty list when there are no authors with published articles", async () => {
    rankedAuthors = [];

    const response = await invokeApp("GET", "/api/v1/users/recommended");

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, {
      success: true,
      data: [],
    });
    assert.equal(userFindManyArgs, undefined);
    assert.equal(authMiddlewareCallCount, 0);
  });
});
