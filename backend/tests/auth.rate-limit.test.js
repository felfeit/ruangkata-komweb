const { after, before, describe, it } = require("node:test");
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

async function postAuth(endpoint, body = "{}") {
  const response = await fetch(`${baseUrl}/api/v1/auth/${endpoint}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });

  return {
    status: response.status,
    body: await response.json(),
    headers: response.headers,
  };
}

describe("Authentication endpoint rate limits (S1)", () => {
  it(
    "limits auth endpoints independently and returns the standard 429 response",
    async (t) => {
      t.mock.method(console, "error", () => {});

      const policies = [
        { endpoint: "login", limit: 10, expectedStatus: 400 },
        {
          endpoint: "register",
          limit: 5,
          expectedStatus: 400,
          alreadyUsed: 1,
        },
        { endpoint: "refresh", limit: 60, expectedStatus: 401 },
        { endpoint: "logout", limit: 30, expectedStatus: 200 },
      ];

      for (const policy of policies) {
        for (
          let requestNumber = policy.alreadyUsed || 0;
          requestNumber < policy.limit;
          requestNumber += 1
        ) {
          const response = await postAuth(
            policy.endpoint,
            policy.endpoint === "login" && requestNumber === 0 ? "{" : "{}",
          );
          assert.equal(
            response.status,
            policy.expectedStatus,
            `${policy.endpoint} request ${requestNumber + 1} should reach its handler`,
          );
          if (policy.endpoint === "login" && requestNumber === 0) {
            assert.deepEqual(response.body, {
              success: false,
              message: "Invalid JSON request body",
            });
          }
          assert.ok(
            response.headers.has("ratelimit") ||
              response.headers.has("ratelimit-policy"),
            `${policy.endpoint} should include standard rate-limit headers`,
          );
        }

        const limitedResponse = await postAuth(policy.endpoint);
        assert.equal(limitedResponse.status, 429);
        assert.deepEqual(limitedResponse.body, {
          success: false,
          message: "Too many requests. Please try again later.",
        });
        assert.ok(
          limitedResponse.headers.has("retry-after"),
          `${policy.endpoint} should include a retry-after header`,
        );

        if (policy.endpoint === "login") {
          const registrationResponse = await postAuth("register");
          assert.equal(
            registrationResponse.status,
            400,
            "exhausting the login limit must not consume registration's limit",
          );
        }
      }
    },
  );
});
