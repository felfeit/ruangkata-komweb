const { beforeEach, describe, it } = require("node:test");
const assert = require("node:assert/strict");

process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET = "test-access-secret-for-unit-tests-only";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-for-unit-tests-only";
process.env.SUPABASE_URL = "https://test-project.supabase.co";
process.env.SUPABASE_SECRET_KEY = "test-supabase-secret-key";
process.env.SUPABASE_ARTICLE_IMAGE_STORAGE_BUCKET = "article-images";
process.env.SUPABASE_PROFILE_IMAGE_STORAGE_BUCKET = "profile-images";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const IMAGE_PATH =
  `users/${USER_ID}/33333333-3333-4333-8333-333333333333.webp`;
const PROFILE_IMAGE_URL =
  `https://images.example/profile-images/${IMAGE_PATH}`;
const USER_CREATED_AT = new Date("2026-01-01T00:00:00.000Z");

let userRecord;
let refreshTokens;

const prismaModulePath = require.resolve("../src/config/prisma");
const mockPrisma = {
  user: {
    findFirst: async ({ where }) => {
      const matches = where.OR?.some(
        (condition) =>
          condition.email === userRecord.email ||
          condition.username === userRecord.username,
      );
      return matches ? userRecord : null;
    },
    create: async ({ data }) => {
      userRecord = {
        id: USER_ID,
        ...data,
        bio: null,
        profileImagePath: null,
        createdAt: USER_CREATED_AT,
      };
      return userRecord;
    },
  },
  $transaction: async (callback) => callback(transactionClient),
};
const transactionClient = {
  user: {
    create: mockPrisma.user.create,
  },
  refreshToken: {
    create: async ({ data }) => {
      refreshTokens.push(data);
    },
    findUnique: async ({ where }) =>
      refreshTokens.find(({ tokenHash }) => tokenHash === where.tokenHash) ||
      null,
    updateMany: async () => ({ count: 1 }),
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
    getImagePublicUrl: (path, type) =>
      path ? `https://images.example/${type}-images/${path}` : null,
  },
};

const bcryptModulePath = require.resolve("bcryptjs");
require.cache[bcryptModulePath] = {
  id: bcryptModulePath,
  filename: bcryptModulePath,
  loaded: true,
  exports: {
    hash: async (password) => `hashed:${password}`,
    compare: async (password, hash) => hash === `hashed:${password}`,
  },
};

const { generateRefreshToken, hashToken } = require("../src/utils/token.util");
const authController = require("../src/controllers/auth.controller");

function invokeController(handler, req) {
  return new Promise((resolve, reject) => {
    const response = {
      statusCode: 200,
      cookies: [],
      status(statusCode) {
        this.statusCode = statusCode;
        return this;
      },
      cookie(name, value, options) {
        this.cookies.push({ name, value, options });
        return this;
      },
      clearCookie() {
        return this;
      },
      json(body) {
        resolve({ status: this.statusCode, body, cookies: this.cookies });
        return this;
      },
    };

    handler(req, response, reject).catch(reject);
  });
}

function assertProfileImageField(user, expectedUrl) {
  assert.equal(user.profileImageUrl, expectedUrl);
  assert.equal("profileImagePath" in user, false);
}

describe("Auth profile image response fields", () => {
  beforeEach(() => {
    userRecord = {
      id: USER_ID,
      name: "Example Writer",
      username: "writer",
      email: "writer@example.com",
      passwordHash: "hashed:password123",
      bio: null,
      profileImagePath: null,
      createdAt: USER_CREATED_AT,
    };
    refreshTokens = [];
  });

  it("returns profileImageUrl as null on registration when no image exists", async () => {
    const response = await invokeController(authController.register, {
      body: {
        name: "New Writer",
        username: "newwriter",
        email: "newwriter@example.com",
        password: "password123",
      },
    });

    assert.equal(response.status, 201);
    assertProfileImageField(response.body.data.user, null);
  });

  it("returns the public profile image URL on login", async () => {
    userRecord.profileImagePath = IMAGE_PATH;

    const response = await invokeController(authController.login, {
      body: {
        identifier: userRecord.email,
        password: "password123",
      },
    });

    assert.equal(response.status, 200);
    assertProfileImageField(response.body.data.user, PROFILE_IMAGE_URL);
  });

  it("returns the public profile image URL on refresh", async () => {
    userRecord.profileImagePath = IMAGE_PATH;
    const refreshToken = generateRefreshToken(USER_ID);
    refreshTokens.push({
      tokenHash: hashToken(refreshToken),
      userId: USER_ID,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      user: userRecord,
    });

    const response = await invokeController(authController.refresh, {
      cookies: { refreshToken },
    });

    assert.equal(response.status, 200);
    assertProfileImageField(response.body.data.user, PROFILE_IMAGE_URL);
  });
});
