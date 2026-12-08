import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";

const app = createApp();

describe("API basics", () => {
  it("GET /health returns ok", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("rejects protected routes without a token", async () => {
    const res = await request(app).get("/api/titles/trending");
    expect(res.status).toBe(401);
  });

  it("rejects an invalid registration body before touching the database", async () => {
    const res = await request(app).post("/api/auth/register").send({ email: "nope", password: "short" });
    expect(res.status).toBe(400);
  });

  it("returns 404 JSON for unknown routes", async () => {
    const res = await request(app).get("/nothing-here");
    expect(res.status).toBe(404);
  });
});
