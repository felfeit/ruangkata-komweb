const { after, afterEach, before, describe, it } = require("node:test");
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

const app = require("../src/app");
const {
  verifyTrustedOrigin,
} = require("../src/middlewares/csrfOrigin.middleware");
const authController = require("../src/controllers/auth.controller");

let server;
let baseUrl;

before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

afterEach(() => {
  process.env.NODE_ENV = "test";
  process.env.CLIENT_URL = "http://localhost:5173";
});

function runMiddleware(middleware, headers = {}) {
  return new Promise((resolve) => {
    let nextCalled = false;
    const req = { headers };
    const res = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        resolve({ nextCalled, status: this.statusCode, body });
        return this;
      },
    };
    middleware(req, res, () => {
      nextCalled = true;
      resolve({ nextCalled, status: res.statusCode, body: null });
    });
  });
}

describe("Production readiness: /health endpoint", () => {
  it("returns HTTP 200 with standard JSON shape without authentication", async () => {
    const response = await fetch(`${baseUrl}/health`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body, {
      success: true,
      data: { status: "ok" },
    });
  });
});

describe("Production readiness: CSRF Origin validation", () => {
  it("allows matching Origin in production", async () => {
    process.env.NODE_ENV = "production";
    process.env.CLIENT_URL = "https://ruangkata.onrender.com";

    const result = await runMiddleware(verifyTrustedOrigin, {
      origin: "https://ruangkata.onrender.com",
    });

    assert.equal(result.nextCalled, true);
  });

  it("allows matching Referer origin in production when Origin is absent", async () => {
    process.env.NODE_ENV = "production";
    process.env.CLIENT_URL = "https://ruangkata.onrender.com";

    const result = await runMiddleware(verifyTrustedOrigin, {
      referer: "https://ruangkata.onrender.com/artikel/contoh",
    });

    assert.equal(result.nextCalled, true);
  });

  it("rejects missing Origin and Referer in production with HTTP 403", async () => {
    process.env.NODE_ENV = "production";
    process.env.CLIENT_URL = "https://ruangkata.onrender.com";

    const result = await runMiddleware(verifyTrustedOrigin, {});

    assert.equal(result.nextCalled, false);
    assert.equal(result.status, 403);
    assert.deepEqual(result.body, {
      success: false,
      message: "Invalid request origin",
    });
  });

  it("rejects untrusted and spoofed origins in production with HTTP 403", async () => {
    process.env.NODE_ENV = "production";
    process.env.CLIENT_URL = "https://ruangkata.onrender.com";

    for (const badOrigin of [
      "https://evil.example.com",
      "https://ruangkata.onrender.com.evil.com",
      "http://ruangkata.onrender.com",
    ]) {
      const result = await runMiddleware(verifyTrustedOrigin, {
        origin: badOrigin,
      });
      assert.equal(result.nextCalled, false, `should reject ${badOrigin}`);
      assert.equal(result.status, 403);
    }
  });

  it("fails closed in production when CLIENT_URL is missing", async () => {
    process.env.NODE_ENV = "production";
    delete process.env.CLIENT_URL;

    const result = await runMiddleware(verifyTrustedOrigin, {
      origin: "https://ruangkata.onrender.com",
    });

    assert.equal(result.nextCalled, false);
    assert.equal(result.status, 403);
  });

  it("rejects mismatched Origin in development/test but allows non-browser requests without Origin", async () => {
    process.env.NODE_ENV = "development";
    process.env.CLIENT_URL = "http://localhost:5173";

    const mismatched = await runMiddleware(verifyTrustedOrigin, {
      origin: "http://evil.local:9999",
    });
    assert.equal(mismatched.nextCalled, false);
    assert.equal(mismatched.status, 403);

    const noOrigin = await runMiddleware(verifyTrustedOrigin, {});
    assert.equal(noOrigin.nextCalled, true);
  });

  it("enforces Origin validation on /api/v1/auth/refresh and /api/v1/auth/logout over HTTP", async () => {
    process.env.CLIENT_URL = "http://localhost:5173";

    for (const endpoint of ["refresh", "logout"]) {
      const res = await fetch(`${baseUrl}/api/v1/auth/${endpoint}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://attacker.example",
        },
        body: "{}",
      });
      assert.equal(
        res.status,
        403,
        `${endpoint} should reject untrusted Origin`,
      );
      const body = await res.json();
      assert.deepEqual(body, {
        success: false,
        message: "Invalid request origin",
      });
    }
  });
});

describe("Production readiness: refresh cookie flags", () => {
  it("uses SameSite=Lax and Secure=false in development/test and SameSite=None + Secure=true in production", async () => {
    const captureClear = async (env) => {
      process.env.NODE_ENV = env;
      return new Promise((resolve, reject) => {
        let cleared = null;
        const res = {
          clearCookie(name, options) {
            cleared = { name, options };
            return this;
          },
          status() {
            return this;
          },
          json() {
            resolve(cleared);
            return this;
          },
        };
        authController.logout({ cookies: {} }, res, reject).catch(reject);
      });
    };

    const devCookie = await captureClear("development");
    assert.equal(devCookie.name, "refreshToken");
    assert.deepEqual(devCookie.options, {
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      path: "/api/v1/auth",
    });

    const prodCookie = await captureClear("production");
    assert.equal(prodCookie.name, "refreshToken");
    assert.deepEqual(prodCookie.options, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      path: "/api/v1/auth",
    });
  });
});
