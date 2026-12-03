import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import jwt from "@fastify/jwt";
import { cartRoutes } from "./cart.js";
import { authRoutes } from "./auth.js";

describe("DELETE /cart/:itemId ownership (BUG-004)", () => {
  let app: FastifyInstance;
  let tokenA: string;
  let tokenB: string;

  const bearer = (t: string) => ({ authorization: `Bearer ${t}` });

  async function register(name: string) {
    const res = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: { username: name, email: `${name}@example.com`, password: "password123" },
    });
    return res.json().token as string;
  }

  async function addLine(token: string) {
    const res = await app.inject({
      method: "POST",
      url: "/cart",
      headers: bearer(token),
      payload: { personaId: "p-001", quantity: 1 },
    });
    return res.json().items[0].id as string;
  }

  beforeAll(async () => {
    app = Fastify();
    await app.register(jwt, { secret: "test-secret" });
    await app.register(authRoutes);
    await app.register(cartRoutes);
    await app.ready();
    tokenA = await register("ownera");
    tokenB = await register("ownerb");
  });

  afterAll(() => app.close());

  it("refuses another user's delete with 404 and keeps the line", async () => {
    const itemId = await addLine(tokenA);

    const res = await app.inject({
      method: "DELETE",
      url: `/cart/${itemId}`,
      headers: bearer(tokenB),
    });
    expect(res.statusCode).toBe(404);

    const cart = await app.inject({ method: "GET", url: "/cart", headers: bearer(tokenA) });
    expect(cart.json().items.map((i: { id: string }) => i.id)).toContain(itemId);
  });

  it("lets the owner delete their own line", async () => {
    const itemId = await addLine(tokenA);

    const res = await app.inject({
      method: "DELETE",
      url: `/cart/${itemId}`,
      headers: bearer(tokenA),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().items.map((i: { id: string }) => i.id)).not.toContain(itemId);
  });

  it("returns 404 for an unknown item", async () => {
    const res = await app.inject({
      method: "DELETE",
      url: "/cart/cart-does-not-exist",
      headers: bearer(tokenA),
    });
    expect(res.statusCode).toBe(404);
  });
});
