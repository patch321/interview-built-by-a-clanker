import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import jwt from "@fastify/jwt";
import { cartRoutes } from "../routes/cart.js";
import { favoriteRoutes } from "../routes/favorites.js";
import { authRoutes } from "../routes/auth.js";

describe("authenticate middleware (BUG-008)", () => {
  let app: FastifyInstance;
  let token: string;

  beforeAll(async () => {
    app = Fastify();
    await app.register(jwt, { secret: "test-secret" });
    await app.register(authRoutes);
    await app.register(cartRoutes);
    await app.register(favoriteRoutes);
    await app.ready();

    const res = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: { username: "authtest", email: "authtest@example.com", password: "password123" },
    });
    token = res.json().token;
  });

  afterAll(() => app.close());

  const bearer = (t: string) => ({ authorization: `Bearer ${t}` });

  it("accepts a valid token on GET /cart", async () => {
    const res = await app.inject({ method: "GET", url: "/cart", headers: bearer(token) });
    expect(res.statusCode).toBe(200);
  });

  it("accepts a valid token on GET /auth/me", async () => {
    const res = await app.inject({ method: "GET", url: "/auth/me", headers: bearer(token) });
    expect(res.statusCode).toBe(200);
    expect(res.json().email).toBe("authtest@example.com");
  });

  it("accepts a valid token on GET /favorites", async () => {
    const res = await app.inject({ method: "GET", url: "/favorites", headers: bearer(token) });
    expect(res.statusCode).toBe(200);
  });

  it("rejects a missing token with 401", async () => {
    const res = await app.inject({ method: "GET", url: "/cart" });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ error: "Unauthorized" });
  });

  it("rejects a garbage token with 401", async () => {
    const res = await app.inject({ method: "GET", url: "/cart", headers: bearer("garbage") });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ error: "Unauthorized" });
  });

  it("rejects a garbage token on POST /favorites with 401", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/favorites",
      headers: bearer("garbage"),
      payload: { personaId: "x" },
    });
    expect(res.statusCode).toBe(401);
  });
});
