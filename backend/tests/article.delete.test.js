const { describe, it, before, after, beforeEach, mock } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { PassThrough } = require("node:stream");

// Set isolated test environment variables before loading app/config modules.
process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET = "test-access-secret-for-unit-tests-only";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-for-unit-tests-only";
process.env.SUPABASE_URL = "https://test-project.supabase.co";
process.env.SUPABASE_SECRET_KEY = "test-supabase-secret-key";
process.env.SUPABASE_ARTICLE_IMAGE_STORAGE_BUCKET = "article-images";
process.env.SUPABASE_PROFILE_IMAGE_STORAGE_BUCKET = "profile-images";
process.env.CLIENT_URL = "http://localhost:5173";

const prismaModulePath = require.resolve("../src/config/prisma");
const mockPrisma = {
  user: {
    findUnique: async () => null,
  },
  article: {
    findFirst: async () => null,
    deleteMany: async () => ({ count: 0 }),
  },
};
require.cache[prismaModulePath] = {
  id: prismaModulePath,
  filename: prismaModulePath,
  loaded: true,
  exports: mockPrisma,
};

const { supabase } = require("../src/config/supabase");
const { generateAccessToken } = require("../src/utils/token.util");
const { deleteImage } = require("../src/services/storage.service");
const app = require("../src/app");

const OWNER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_USER_ID = "22222222-2222-4222-8222-222222222222";
const ARTICLE_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const MISSING_ARTICLE_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const usersById = new Map([
  [
    OWNER_ID,
    { id: OWNER_ID, username: "owner", email: "owner@example.com" },
  ],
  [
    OTHER_USER_ID,
    { id: OTHER_USER_ID, username: "other", email: "other@example.com" },
  ],
]);

let articlesById;
let storageObjects;
let removeBehavior;
let removeCalls;

function pickSelected(row, select) {
  if (!select) return { ...row };
  const result = {};
  for (const [key, enabled] of Object.entries(select)) {
    if (enabled) result[key] = row[key];
  }
  return result;
}

function invokeApp(method, url, headers = {}) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    const chunks = [];
    socket.on("data", (chunk) => chunks.push(chunk));

    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = Object.fromEntries(
      Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]),
    );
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

describe("DELETE /api/v1/articles/:articleId (F2)", () => {
  before(() => {
    mock.method(mockPrisma.user, "findUnique", async ({ where, select }) => {
      const user = usersById.get(where.id) || null;
      return user ? pickSelected(user, select) : null;
    });

    mock.method(mockPrisma.article, "findFirst", async ({ where, select }) => {
      const article = articlesById.get(where.id);
      if (!article) return null;
      if (where.userId && article.userId !== where.userId) return null;
      return pickSelected(article, select);
    });

    mock.method(mockPrisma.article, "deleteMany", async ({ where }) => {
      const article = articlesById.get(where.id);
      if (!article) return { count: 0 };
      if (where.userId && article.userId !== where.userId) return { count: 0 };
      articlesById.delete(where.id);
      return { count: 1 };
    });

    mock.method(supabase.storage, "from", (bucket) => ({
      remove: async (paths) => {
        removeCalls.push({ bucket, paths });
        return removeBehavior(bucket, paths);
      },
    }));
  });

  after(() => {
    mock.restoreAll();
  });

  beforeEach(() => {
    articlesById = new Map();
    storageObjects = new Set();
    removeCalls = [];
    removeBehavior = (bucket, paths) => {
      assert.equal(bucket, "article-images");
      for (const filePath of paths) {
        storageObjects.delete(filePath);
      }
      return { data: [], error: null };
    };
  });

  async function requestDelete(articleId, userId = OWNER_ID) {
    const token = generateAccessToken(userId);
    return invokeApp("DELETE", `/api/v1/articles/${articleId}`, {
      Authorization: `Bearer ${token}`,
    });
  }

  it("deletes an article without a cover image successfully", async () => {
    articlesById.set(ARTICLE_ID, {
      id: ARTICLE_ID,
      userId: OWNER_ID,
      coverImagePath: null,
    });

    const { status, body } = await requestDelete(ARTICLE_ID, OWNER_ID);

    assert.equal(status, 200);
    assert.deepEqual(body, {
      success: true,
      message: "Article deleted successfully",
      data: { id: ARTICLE_ID },
    });
    assert.equal(articlesById.has(ARTICLE_ID), false);
    assert.equal(removeCalls.length, 0);
  });

  it("deletes both the Storage object and database record for an article with a valid cover image", async () => {
    const coverPath = `articles/${ARTICLE_ID}/33333333-3333-4333-8333-333333333333.webp`;
    articlesById.set(ARTICLE_ID, {
      id: ARTICLE_ID,
      userId: OWNER_ID,
      coverImagePath: coverPath,
    });
    storageObjects.add(coverPath);

    const { status, body } = await requestDelete(ARTICLE_ID, OWNER_ID);

    assert.equal(status, 200);
    assert.deepEqual(body, {
      success: true,
      message: "Article deleted successfully",
      data: { id: ARTICLE_ID },
    });
    assert.equal(articlesById.has(ARTICLE_ID), false);
    assert.equal(storageObjects.has(coverPath), false);
    assert.deepEqual(removeCalls, [
      { bucket: "article-images", paths: [coverPath] },
    ]);
  });

  it("returns HTTP 500 and preserves the database article when Storage deletion fails", async () => {
    const coverPath = `articles/${ARTICLE_ID}/44444444-4444-4444-8444-444444444444.webp`;
    articlesById.set(ARTICLE_ID, {
      id: ARTICLE_ID,
      userId: OWNER_ID,
      coverImagePath: coverPath,
    });
    storageObjects.add(coverPath);

    removeBehavior = () => ({
      data: null,
      error: { message: "Supabase storage unavailable" },
    });

    const consoleSpy = mock.method(console, "error", () => {});
    try {
      const { status, body } = await requestDelete(ARTICLE_ID, OWNER_ID);

      assert.equal(status, 500);
      assert.deepEqual(body, {
        success: false,
        message: "Internal server error",
      });
      assert.equal(articlesById.has(ARTICLE_ID), true);
      assert.equal(storageObjects.has(coverPath), true);
      assert.equal(removeCalls.length, 1);
      assert.ok(consoleSpy.mock.callCount() >= 1);
    } finally {
      consoleSpy.mock.restore();
    }
  });

  it("rejects an invalid Storage path and preserves the database article", async () => {
    const invalidPath = `articles/${OTHER_USER_ID}/stolen.webp`;
    articlesById.set(ARTICLE_ID, {
      id: ARTICLE_ID,
      userId: OWNER_ID,
      coverImagePath: invalidPath,
    });
    storageObjects.add(invalidPath);

    const consoleSpy = mock.method(console, "error", () => {});
    try {
      const { status, body } = await requestDelete(ARTICLE_ID, OWNER_ID);

      assert.equal(status, 500);
      assert.deepEqual(body, {
        success: false,
        message: "Internal server error",
      });
      assert.equal(articlesById.has(ARTICLE_ID), true);
      assert.equal(storageObjects.has(invalidPath), true);
      assert.equal(removeCalls.length, 0);
      assert.ok(consoleSpy.mock.callCount() >= 1);
    } finally {
      consoleSpy.mock.restore();
    }
  });

  it("prevents a user from deleting another user's article", async () => {
    const coverPath = `articles/${ARTICLE_ID}/55555555-5555-4555-8555-555555555555.webp`;
    articlesById.set(ARTICLE_ID, {
      id: ARTICLE_ID,
      userId: OWNER_ID,
      coverImagePath: coverPath,
    });
    storageObjects.add(coverPath);

    const { status, body } = await requestDelete(ARTICLE_ID, OTHER_USER_ID);

    assert.equal(status, 404);
    assert.deepEqual(body, {
      success: false,
      message: "Article not found",
    });
    assert.equal(articlesById.has(ARTICLE_ID), true);
    assert.equal(storageObjects.has(coverPath), true);
    assert.equal(removeCalls.length, 0);
  });

  it("returns HTTP 404 when deleting a non-existent article", async () => {
    const { status, body } = await requestDelete(MISSING_ARTICLE_ID, OWNER_ID);

    assert.equal(status, 404);
    assert.deepEqual(body, {
      success: false,
      message: "Article not found",
    });
    assert.equal(removeCalls.length, 0);
  });

  it("rejects path traversal in coverImagePath and preserves the database article", async () => {
    const traversalPath = `articles/${ARTICLE_ID}/../../users/${OTHER_USER_ID}/33333333-3333-4333-8333-333333333333.webp`;
    articlesById.set(ARTICLE_ID, {
      id: ARTICLE_ID,
      userId: OWNER_ID,
      coverImagePath: traversalPath,
    });

    const consoleSpy = mock.method(console, "error", () => {});
    try {
      const { status, body } = await requestDelete(ARTICLE_ID, OWNER_ID);

      assert.equal(status, 500);
      assert.deepEqual(body, {
        success: false,
        message: "Internal server error",
      });
      assert.equal(articlesById.has(ARTICLE_ID), true);
      assert.equal(removeCalls.length, 0);
    } finally {
      consoleSpy.mock.restore();
    }
  });
});

describe("storage.service deleteImage path validation", () => {
  let removeCalls;

  before(() => {
    mock.method(supabase.storage, "from", (bucket) => ({
      remove: async (paths) => {
        removeCalls.push({ bucket, paths });
        return { data: [], error: null };
      },
    }));
  });

  after(() => {
    mock.restoreAll();
  });

  beforeEach(() => {
    removeCalls = [];
  });

  it("accepts valid article path and selects article-images bucket", async () => {
    const validPath = `articles/${ARTICLE_ID}/33333333-3333-4333-8333-333333333333.webp`;
    const result = await deleteImage(validPath, "article", ARTICLE_ID);

    assert.deepEqual(result, { message: "Image deleted successfully" });
    assert.deepEqual(removeCalls, [
      { bucket: "article-images", paths: [validPath] },
    ]);
  });

  it("accepts valid profile path and selects profile-images bucket", async () => {
    const validPath = `users/${OWNER_ID}/44444444-4444-4444-8444-444444444444.webp`;
    const result = await deleteImage(validPath, "profile", OWNER_ID);

    assert.deepEqual(result, { message: "Image deleted successfully" });
    assert.deepEqual(removeCalls, [
      { bucket: "profile-images", paths: [validPath] },
    ]);
  });

  it("rejects traversal, backslashes, extra segments, non-UUID filenames, and wrong prefixes without calling Storage", async () => {
    const uuidFile = "55555555-5555-4555-8555-555555555555.webp";
    const invalidCases = [
      {
        path: `articles/${ARTICLE_ID}/../${OTHER_USER_ID}/${uuidFile}`,
        type: "article",
        ownerId: ARTICLE_ID,
      },
      {
        path: `articles/${ARTICLE_ID}\\${uuidFile}`,
        type: "article",
        ownerId: ARTICLE_ID,
      },
      {
        path: `articles/${ARTICLE_ID}/nested/${uuidFile}`,
        type: "article",
        ownerId: ARTICLE_ID,
      },
      {
        path: `articles/${ARTICLE_ID}/not-a-uuid.webp`,
        type: "article",
        ownerId: ARTICLE_ID,
      },
      {
        path: `articles/${ARTICLE_ID}/55555555-5555-4555-8555-555555555555.png`,
        type: "article",
        ownerId: ARTICLE_ID,
      },
      {
        path: `users/${ARTICLE_ID}/${uuidFile}`,
        type: "article",
        ownerId: ARTICLE_ID,
      },
      {
        path: `articles/${OWNER_ID}/${uuidFile}`,
        type: "profile",
        ownerId: OWNER_ID,
      },
      {
        path: `users/${OTHER_USER_ID}/${uuidFile}`,
        type: "profile",
        ownerId: OWNER_ID,
      },
    ];

    const consoleSpy = mock.method(console, "error", () => {});
    try {
      for (const testCase of invalidCases) {
        await assert.rejects(
          () => deleteImage(testCase.path, testCase.type, testCase.ownerId),
          { message: "You are not allowed to delete this image" },
        );
      }
      assert.equal(removeCalls.length, 0);
    } finally {
      consoleSpy.mock.restore();
    }
  });
});
