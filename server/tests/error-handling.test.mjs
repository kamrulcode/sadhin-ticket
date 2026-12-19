import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { createApp } from "../dist/app.js";
import { ApiError } from "../dist/lib/api-error.js";
import { errorHandler } from "../dist/middleware/error-handler.js";

/**
 * Error-handling tests (Node built-in test runner — no framework added).
 * Run with: npm test   (builds first, then runs these tests against dist/)
 */

function mockRes() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

describe("errorHandler (unit)", () => {
  it("returns 400 with a fixed message for malformed JSON bodies", () => {
    const error = new SyntaxError("Unexpected token < in JSON");
    error.type = "entity.parse.failed";
    error.body = "{not-json-secret-content";

    const res = mockRes();
    errorHandler(error, {}, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.body, {
      success: false,
      message: "Request body contains malformed JSON.",
      data: null,
    });
    const serialized = JSON.stringify(res.body);
    assert.ok(!serialized.includes("Unexpected token"));
    assert.ok(!serialized.includes("SyntaxError"));
    assert.ok(!serialized.includes("not-json-secret-content"));
  });

  it("does not convert unrelated internal errors into 400", () => {
    const res = mockRes();
    errorHandler(new Error("boom: database exploded"), {}, res, () => {});

    assert.equal(res.statusCode, 500);
    assert.equal(res.body.message, "Internal server error.");
    assert.ok(!JSON.stringify(res.body).includes("boom"));
  });

  it("does not convert a plain SyntaxError without parser markers into 400", () => {
    const res = mockRes();
    errorHandler(new SyntaxError("some unrelated parse problem"), {}, res, () => {});

    assert.equal(res.statusCode, 500);
  });

  it("passes ApiError status and message through unchanged", () => {
    const res = mockRes();
    errorHandler(new ApiError(409, "Seat conflict"), {}, res, () => {});

    assert.equal(res.statusCode, 409);
    assert.deepEqual(res.body, {
      success: false,
      message: "Seat conflict",
      data: null,
    });
  });
});

describe("HTTP integration (createApp, no database connected)", () => {
  let server;
  let baseUrl;

  before(async () => {
    const app = createApp({
      env: {
        nodeEnv: "test",
        port: 0,
        mongodbUri: "mongodb://127.0.0.1:27017/unused-in-test",
        betterAuthSecret: "t".repeat(48),
        betterAuthUrl: "http://127.0.0.1",
        clientUrl: "http://localhost:3000",
      },
      auth: null,
    });
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(() => {
    server.close();
  });

  it("malformed JSON body returns HTTP 400 JSON without internal details", async () => {
    const response = await fetch(`${baseUrl}/api/health`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{invalid-json",
    });

    assert.equal(response.status, 400);
    const body = await response.json();
    assert.deepEqual(body, {
      success: false,
      message: "Request body contains malformed JSON.",
      data: null,
    });
  });

  it("unknown API route returns the JSON 404 envelope", async () => {
    const response = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(response.status, 404);
    const body = await response.json();
    assert.equal(body.success, false);
    assert.equal(body.data, null);
  });

  it("health reports degraded (503) while the database is disconnected", async () => {
    const response = await fetch(`${baseUrl}/api/health`);
    assert.equal(response.status, 503);
    const body = await response.json();
    assert.equal(body.success, false);
    assert.equal(body.data.status, "degraded");
    assert.equal(body.data.database.status, "disconnected");
  });
});
