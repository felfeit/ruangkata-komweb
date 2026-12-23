const { after, before, beforeEach, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET = "test-access-secret-for-unit-tests-only";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-for-unit-tests-only";
process.env.SUPABASE_URL = "https://test-project.supabase.co";
process.env.SUPABASE_SECRET_KEY = "test-supabase-secret-key";
process.env.SUPABASE_ARTICLE_IMAGE_STORAGE_BUCKET = "article-images";
process.env.SUPABASE_PROFILE_IMAGE_STORAGE_BUCKET = "profile-images";
process.env.CLIENT_URL = "http://localhost:5173";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_USER_ID = "22222222-2222-4222-8222-222222222222";
const OLD_IMAGE_PATH =
  `users/${USER_ID}/33333333-3333-4333-8333-333333333333.webp`;
const NEW_IMAGE_PATH =
  `users/${USER_ID}/44444444-4444-4444-8444-444444444444.webp`;

let userRecord;
let searchUsers;
let articleRows;
let articleTotal;
let authenticated;
let duplicateUsername;
let userUpdateError;
let storageDeleteError;
let prismaCalls;
let userFindUniqueArgs;
let userFindFirstArgs;
let userUpdateArgs;
let articleFindManyArgs;
let articleCountArgs;
let uploadCalls;
let deletedImagePaths;
let operationSequence;
let consoleErrors;

function selectFields(record, select = {}) {
  return Object.fromEntries(
    Object.entries(select)
      .filter(([, selected]) => selected === true)
      .map(([field]) => [field, record[field]]),
  );
}

const prismaModulePath = require.resolve("../src/config/prisma");
const mockPrisma = {
  user: {
    findUnique: async (args) => {
      prismaCalls += 1;
      userFindUniqueArgs.push(args);
      const { where, select } = args;
      const matches =
        (where.id && where.id === userRecord.id) ||
        (where.username &&
          where.username.toLowerCase() === userRecord.username.toLowerCase());
      return matches ? selectFields(userRecord, select) : null;
    },
    findFirst: async (args) => {
      prismaCalls += 1;
      userFindFirstArgs.push(args);
      if (
        duplicateUsername &&
        args.where.username === duplicateUsername &&
        args.where.id?.not === USER_ID
      ) {
        return { id: OTHER_USER_ID };
      }

      return null;
    },
    findMany: async () => {
      prismaCalls += 1;
      return searchUsers;
    },
    update: async (args) => {
      prismaCalls += 1;
      userUpdateArgs.push(args);
      operationSequence.push({
        operation: "database-update",
        profileImagePath: args.data.profileImagePath,
      });
      const error =
        typeof userUpdateError === "function"
          ? userUpdateError(args)
          : userUpdateError;
      if (error) {
        throw error;
      }

      Object.assign(userRecord, args.data);
      return selectFields(userRecord, args.select);
    },
  },
  article: {
    findMany: async (args) => {
      prismaCalls += 1;
      articleFindManyArgs.push(args);
      return articleRows;
    },
    count: async (args) => {
      prismaCalls += 1;
      articleCountArgs.push(args);
      return articleTotal;
    },
  },
  topic: {
    findMany: async () => {
      prismaCalls += 1;
      return [];
    },
  },
  $transaction: async (operations) => {
    prismaCalls += 1;
    return Promise.all(operations);
  },
};

require.cache[prismaModulePath] = {
  id: prismaModulePath,
  filename: prismaModulePath,
  loaded: true,
  exports: mockPrisma,
};

const storageServicePath = require.resolve("../src/services/storage.service");
const mockStorageService = {
  uploadImage: async (file, type, ownerId) => {
    uploadCalls.push({ file, type, ownerId });
    return {
      path: NEW_IMAGE_PATH,
      url: `https://images.example/${NEW_IMAGE_PATH}`,
      size: 1200,
      mimetype: "image/webp",
    };
  },
  deleteImage: async (path, type, ownerId) => {
    deletedImagePaths.push({ path, type, ownerId });
    operationSequence.push({ operation: "storage-delete", path });
    if (storageDeleteError) {
      throw storageDeleteError;
    }

    return { message: "Image deleted successfully" };
  },
  getImagePublicUrl: (path, type) =>
    path ? `https://images.example/${type}/${path}` : null,
};

require.cache[storageServicePath] = {
  id: storageServicePath,
  filename: storageServicePath,
  loaded: true,
  exports: mockStorageService,
};

const authMiddlewarePath = require.resolve("../src/middlewares/auth.middleware");
require.cache[authMiddlewarePath] = {
  id: authMiddlewarePath,
  filename: authMiddlewarePath,
  loaded: true,
  exports: (req, res, next) => {
    if (!authenticated) {
      return res.status(401).json({
        success: false,
        message: "Authentication token is required",
      });
    }

    req.user = {
      id: USER_ID,
      username: userRecord.username,
      email: userRecord.email,
    };
    return next();
  },
};

const app = require("../src/app");
const server = http.createServer(app);
let serverPort;

function invokeApp(method, url, options = {}) {
  return new Promise((resolve, reject) => {
    const body =
      options.body === undefined
        ? null
        : Buffer.isBuffer(options.body)
          ? options.body
          : Buffer.from(options.body);
    const headers = { ...(options.headers || {}) };
    if (body && !headers["content-length"]) {
      headers["content-length"] = String(body.length);
    }

    const req = http.request(
      {
        host: "127.0.0.1",
        port: serverPort,
        method,
        path: url,
        headers,
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          const bodyText = Buffer.concat(chunks).toString("utf8");
          try {
            resolve({
              status: res.statusCode,
              body: JSON.parse(bodyText),
            });
          } catch (error) {
            reject(error);
          }
        });
      },
    );
    req.on("error", reject);
    if (body) {
      req.end(body);
    } else {
      req.end();
    }
  });
}

function jsonRequest(body) {
  return {
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

function imageRequest(contentType = "image/jpeg") {
  const boundary = "ruangkata-profile-image-boundary";
  const body = Buffer.from(
    [
      `--${boundary}`,
      'Content-Disposition: form-data; name="image"; filename="avatar.jpg"',
      `Content-Type: ${contentType}`,
      "",
      "test-image-content",
      `--${boundary}--`,
      "",
    ].join("\r\n"),
  );

  return {
    headers: {
      "content-type": `multipart/form-data; boundary=${boundary}`,
    },
    body,
  };
}

describe("User profile API", () => {
  before(async () => {
    await new Promise((resolve) => {
      server.listen(0, "127.0.0.1", () => {
        serverPort = server.address().port;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  });

  beforeEach((t) => {
    consoleErrors = [];
    t.mock.method(console, "error", (...args) => consoleErrors.push(args));

    userRecord = {
      id: USER_ID,
      name: "Example Writer",
      username: "writer",
      email: "writer@example.com",
      passwordHash: "never-return-this-hash",
      bio: "A short bio",
      profileImagePath: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-02T00:00:00.000Z"),
      refreshTokens: [{ tokenHash: "never-return-this-token" }],
    };
    searchUsers = [];
    articleRows = [];
    articleTotal = 0;
    authenticated = true;
    duplicateUsername = undefined;
    userUpdateError = undefined;
    storageDeleteError = undefined;
    prismaCalls = 0;
    userFindUniqueArgs = [];
    userFindFirstArgs = [];
    userUpdateArgs = [];
    articleFindManyArgs = [];
    articleCountArgs = [];
    uploadCalls = [];
    deletedImagePaths = [];
    operationSequence = [];
  });

  it("requires authentication for every /me profile and image operation", async () => {
    authenticated = false;
    const responses = await Promise.all([
      invokeApp("GET", "/api/v1/users/me"),
      invokeApp("PATCH", "/api/v1/users/me", jsonRequest({ name: "Writer" })),
      invokeApp("POST", "/api/v1/users/me/profile-image"),
      invokeApp("DELETE", "/api/v1/users/me/profile-image"),
    ]);

    assert.deepEqual(
      responses.map((response) => response.status),
      [401, 401, 401, 401],
    );
    assert.equal(prismaCalls, 0);
  });

  it("returns the authenticated user's profile without confusing /me for a username", async () => {
    userRecord.profileImagePath = OLD_IMAGE_PATH;

    const response = await invokeApp("GET", "/api/v1/users/me");

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, {
      success: true,
      data: {
        id: USER_ID,
        name: "Example Writer",
        username: "writer",
        email: "writer@example.com",
        bio: "A short bio",
        profileImageUrl: `https://images.example/profile/${OLD_IMAGE_PATH}`,
        createdAt: userRecord.createdAt.toISOString(),
        updatedAt: userRecord.updatedAt.toISOString(),
      },
    });
    assert.equal("passwordHash" in response.body.data, false);
    assert.equal("refreshTokens" in response.body.data, false);
    assert.equal("profileImagePath" in response.body.data, false);
    assert.deepEqual(userFindUniqueArgs[0].where, { id: USER_ID });
  });

  it("returns a null profile image URL when the user has no profile image", async () => {
    const response = await invokeApp("GET", "/api/v1/users/me");

    assert.equal(response.status, 200);
    assert.equal(response.body.data.profileImageUrl, null);
    assert.equal("profileImagePath" in response.body.data, false);
  });

  it("updates only supplied profile fields and normalizes name and username", async () => {
    const response = await invokeApp(
      "PATCH",
      "/api/v1/users/me",
      jsonRequest({
        name: "  Updated Writer ",
        username: " NewWriter_2 ",
        bio: "  Updated bio  ",
      }),
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.data.name, "Updated Writer");
    assert.equal(response.body.data.username, "newwriter_2");
    assert.equal(response.body.data.bio, "Updated bio");
    assert.equal(response.body.data.email, "writer@example.com");
    assert.equal(userUpdateArgs[0].where.id, USER_ID);
    assert.deepEqual(userUpdateArgs[0].data, {
      name: "Updated Writer",
      username: "newwriter_2",
      bio: "Updated bio",
    });
    assert.equal("profileImagePath" in response.body.data, false);
  });

  it("allows clearing bio with null and rejects invalid profile inputs", async () => {
    const cleared = await invokeApp(
      "PATCH",
      "/api/v1/users/me",
      jsonRequest({ bio: null }),
    );
    assert.equal(cleared.status, 200);
    assert.equal(cleared.body.data.bio, null);

    const invalidBodies = [
      {},
      { name: "A" },
      { username: "bad-name" },
      { username: "Me" },
      { bio: 123 },
      { bio: "x".repeat(501) },
      { email: "changed@example.com" },
    ];

    for (const body of invalidBodies) {
      const response = await invokeApp(
        "PATCH",
        "/api/v1/users/me",
        jsonRequest(body),
      );
      assert.equal(response.status, 400, JSON.stringify(body));
      assert.equal(response.body.success, false);
    }
  });

  it("returns a conflict when the requested username is already used", async () => {
    duplicateUsername = "taken";

    const response = await invokeApp(
      "PATCH",
      "/api/v1/users/me",
      jsonRequest({ username: "Taken" }),
    );

    assert.equal(response.status, 409);
    assert.equal(userUpdateArgs.length, 0);
  });

  it("validates and normalizes username test matrix consistently", async () => {
    const validCases = [
      ["arya", "arya"],
      ["arya123", "arya123"],
      ["arya_dzikra", "arya_dzikra"],
      ["Arya", "arya"],
      ["  Arya  ", "arya"],
      ["arya_", "arya_"],
      ["123", "123"],
    ];

    for (const [input, expected] of validCases) {
      const response = await invokeApp(
        "PATCH",
        "/api/v1/users/me",
        jsonRequest({ username: input }),
      );
      assert.equal(response.status, 200, `Expected 200 for ${input}`);
      assert.equal(response.body.data.username, expected);
    }

    const invalidCases = [
      "ar",
      "arya-dzikra",
      "arya dzikra",
      "arya.dzikra",
      "a".repeat(31),
    ];

    for (const input of invalidCases) {
      const response = await invokeApp(
        "PATCH",
        "/api/v1/users/me",
        jsonRequest({ username: input }),
      );
      assert.equal(response.status, 400, `Expected 400 for ${input}`);
      assert.equal(response.body.success, false);
    }
  });

  it("reserves the /me username during registration", async () => {
    const response = await invokeApp(
      "POST",
      "/api/v1/auth/register",
      jsonRequest({
        name: "Example Writer",
        username: "Me",
        email: "new-writer@example.com",
        password: "password123",
      }),
    );

    assert.equal(response.status, 400);
    assert.equal(response.body.message, "Username me is reserved");
    assert.equal(prismaCalls, 0);
  });

  it("maps a concurrent username uniqueness conflict to HTTP 409", async () => {
    userUpdateError = { code: "P2002" };

    const response = await invokeApp(
      "PATCH",
      "/api/v1/users/me",
      jsonRequest({ username: "newwriter" }),
    );

    assert.equal(response.status, 409);
    assert.equal(response.body.success, false);
  });

  it("returns a public profile to guests without private fields or storage paths", async () => {
    authenticated = false;
    userRecord.profileImagePath = OLD_IMAGE_PATH;

    const response = await invokeApp("GET", "/api/v1/users/WRITER");

    assert.equal(response.status, 200);
    assert.deepEqual(response.body.data, {
      id: USER_ID,
      name: "Example Writer",
      username: "writer",
      bio: "A short bio",
      profileImageUrl: `https://images.example/profile/${OLD_IMAGE_PATH}`,
      createdAt: userRecord.createdAt.toISOString(),
    });
    for (const field of [
      "email",
      "passwordHash",
      "refreshTokens",
      "profileImagePath",
    ]) {
      assert.equal(field in response.body.data, false);
    }
    assert.equal(userFindUniqueArgs[0].where.username, "writer");
  });

  it("returns 404 for a public profile that does not exist", async () => {
    const response = await invokeApp("GET", "/api/v1/users/unknown-user");

    assert.equal(response.status, 404);
    assert.deepEqual(response.body, {
      success: false,
      message: "User not found",
    });
  });

  it("returns only published author articles with standard pagination and ordering", async () => {
    authenticated = false;
    articleRows = [{ id: "article-1", status: "PUBLISHED" }];
    articleTotal = 3;

    const response = await invokeApp(
      "GET",
      "/api/v1/users/WRITER/articles?page=2&limit=1",
    );

    assert.equal(response.status, 200);
    assert.deepEqual(response.body.data, articleRows);
    assert.deepEqual(response.body.pagination, {
      page: 2,
      limit: 1,
      total: 3,
      totalPages: 3,
    });
    assert.deepEqual(articleFindManyArgs[0].where, {
      userId: USER_ID,
      status: "PUBLISHED",
    });
    assert.deepEqual(articleCountArgs[0].where, articleFindManyArgs[0].where);
    assert.deepEqual(articleFindManyArgs[0].orderBy, [
      { publishedAt: "desc" },
      { createdAt: "desc" },
      { id: "asc" },
    ]);
    assert.equal(articleFindManyArgs[0].skip, 1);
    assert.equal(articleFindManyArgs[0].take, 1);
  });

  it("rejects invalid author-article pagination and returns 404 for unknown authors", async () => {
    const invalid = await invokeApp(
      "GET",
      "/api/v1/users/writer/articles?page=0",
    );
    assert.equal(invalid.status, 400);
    assert.equal(articleFindManyArgs.length, 0);

    userRecord.username = "other-writer";
    const missing = await invokeApp(
      "GET",
      "/api/v1/users/writer/articles",
    );
    assert.equal(missing.status, 404);
    assert.equal(articleFindManyArgs.length, 0);
  });

  it("returns a public image URL instead of profileImagePath in search results", async () => {
    authenticated = false;
    searchUsers = [
      {
        id: USER_ID,
        name: "Example Writer",
        username: "writer",
        bio: "A short bio",
        profileImagePath: OLD_IMAGE_PATH,
      },
    ];

    const response = await invokeApp(
      "GET",
      "/api/v1/search?q=writer",
    );

    assert.equal(response.status, 200);
    assert.deepEqual(response.body.data.users, [
      {
        id: USER_ID,
        name: "Example Writer",
        username: "writer",
        bio: "A short bio",
        profileImageUrl: `https://images.example/profile/${OLD_IMAGE_PATH}`,
      },
    ]);
    assert.equal("profileImagePath" in response.body.data.users[0], false);
    assert.equal("email" in response.body.data.users[0], false);
    assert.equal("passwordHash" in response.body.data.users[0], false);
  });

  it("replaces a profile image successfully and deletes the old image after the database update", async () => {
    userRecord.profileImagePath = OLD_IMAGE_PATH;

    const response = await invokeApp(
      "POST",
      "/api/v1/users/me/profile-image",
      imageRequest(),
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal("profileImagePath" in response.body.data, false);
    assert.equal(
      response.body.data.profileImageUrl,
      `https://images.example/profile/${NEW_IMAGE_PATH}`,
    );
    assert.equal(userRecord.profileImagePath, NEW_IMAGE_PATH);
    assert.equal(uploadCalls[0].type, "profile");
    assert.equal(uploadCalls[0].ownerId, USER_ID);
    assert.deepEqual(deletedImagePaths, [
      { path: OLD_IMAGE_PATH, type: "profile", ownerId: USER_ID },
    ]);
    assert.deepEqual(operationSequence, [
      { operation: "database-update", profileImagePath: NEW_IMAGE_PATH },
      { operation: "storage-delete", path: OLD_IMAGE_PATH },
    ]);
  });

  it("cleans up the uploaded image and rethrows the database error when replace update fails", async () => {
    userRecord.profileImagePath = OLD_IMAGE_PATH;
    userUpdateError = new Error("Database unavailable");

    const response = await invokeApp(
      "POST",
      "/api/v1/users/me/profile-image",
      imageRequest(),
    );

    assert.equal(response.status, 500);
    assert.equal(response.body.success, false);
    assert.equal(userRecord.profileImagePath, OLD_IMAGE_PATH);
    assert.deepEqual(deletedImagePaths, [
      { path: NEW_IMAGE_PATH, type: "profile", ownerId: USER_ID },
    ]);
    assert.equal(operationSequence[0].operation, "database-update");
    assert.deepEqual(operationSequence[1], {
      operation: "storage-delete",
      path: NEW_IMAGE_PATH,
    });
    assert.ok(
      consoleErrors.some(
        ([error]) =>
          error instanceof Error && error.message === "Database unavailable",
      ),
    );
  });

  it("keeps the new image active and returns success if old-image cleanup fails", async () => {
    userRecord.profileImagePath = OLD_IMAGE_PATH;
    storageDeleteError = new Error("Storage unavailable");

    const response = await invokeApp(
      "POST",
      "/api/v1/users/me/profile-image",
      imageRequest(),
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(userRecord.profileImagePath, NEW_IMAGE_PATH);
    assert.deepEqual(
      userUpdateArgs.map(({ data }) => data.profileImagePath),
      [NEW_IMAGE_PATH],
    );
    assert.deepEqual(deletedImagePaths, [
      { path: OLD_IMAGE_PATH, type: "profile", ownerId: USER_ID },
    ]);
    assert.ok(
      consoleErrors.some(([message]) =>
        message.includes("Failed to delete old profile image"),
      ),
    );
  });

  it("does not change the database path if Storage deletion fails", async () => {
    userRecord.profileImagePath = OLD_IMAGE_PATH;
    storageDeleteError = new Error("Storage unavailable");

    const response = await invokeApp(
      "DELETE",
      "/api/v1/users/me/profile-image",
    );

    assert.equal(response.status, 500);
    assert.equal(response.body.success, false);
    assert.equal(userRecord.profileImagePath, OLD_IMAGE_PATH);
    assert.equal(userUpdateArgs.length, 0);
    assert.deepEqual(operationSequence, [
      { operation: "storage-delete", path: OLD_IMAGE_PATH },
    ]);
  });

  it("deletes the current profile image successfully", async () => {
    userRecord.profileImagePath = OLD_IMAGE_PATH;

    const response = await invokeApp(
      "DELETE",
      "/api/v1/users/me/profile-image",
    );

    assert.equal(response.status, 200);
    assert.deepEqual(response.body.data, { id: USER_ID });
    assert.equal(userRecord.profileImagePath, null);
    assert.deepEqual(deletedImagePaths, [
      { path: OLD_IMAGE_PATH, type: "profile", ownerId: USER_ID },
    ]);
  });

  it("returns HTTP 500 when Storage deletion succeeds but the database update fails", async () => {
    userRecord.profileImagePath = OLD_IMAGE_PATH;
    userUpdateError = new Error("Database unavailable");

    const response = await invokeApp(
      "DELETE",
      "/api/v1/users/me/profile-image",
    );

    assert.equal(response.status, 500);
    assert.equal(response.body.success, false);
    assert.equal(userRecord.profileImagePath, OLD_IMAGE_PATH);
    assert.deepEqual(operationSequence, [
      { operation: "storage-delete", path: OLD_IMAGE_PATH },
      { operation: "database-update", profileImagePath: null },
    ]);
    assert.ok(
      consoleErrors.some(([message]) =>
        message.includes(
          "Profile image was deleted from Storage but its database reference could not be cleared",
        ),
      ),
    );
  });

  it("rejects missing and unsupported profile image uploads", async () => {
    const missing = await invokeApp(
      "POST",
      "/api/v1/users/me/profile-image",
    );
    assert.equal(missing.status, 400);

    const unsupported = await invokeApp(
      "POST",
      "/api/v1/users/me/profile-image",
      imageRequest("text/plain"),
    );
    assert.equal(unsupported.status, 400);
    assert.equal(uploadCalls.length, 0);
  });
});
