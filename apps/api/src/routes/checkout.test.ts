import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import jwt from "@fastify/jwt";
import { db } from "../db.js";
import { authRoutes } from "./auth.js";
import { cartRoutes } from "./cart.js";
import { checkoutRoutes } from "./checkout.js";

let app: FastifyInstance;

async function signUp(name: string): Promise<{ id: string; auth: { authorization: string } }> {
  const res = await app.inject({
    method: "POST",
    url: "/auth/register",
    payload: { username: name, email: `${name}@example.com`, password: "secret-pass" },
  });
  const body = res.json();
  return { id: body.user.id, auth: { authorization: `Bearer ${body.token}` } };
}

beforeAll(async () => {
  app = Fastify();
  await app.register(jwt, { secret: "test-secret" });
  await app.register(authRoutes);
  await app.register(cartRoutes);
  await app.register(checkoutRoutes);
  await app.ready();
});

afterAll(() => app.close());

describe("checkout clears the cart (BUG-009)", () => {
  it("empties only the buyer's cart and refuses a second checkout", async () => {
    const buyer = await signUp("buyer009");
    const other = await signUp("other009");
    const payload = { name: "Buyer", email: "buyer009@example.com" };

    for (const [u, personaId, quantity] of [
      [buyer, "p-001", 2],
      [buyer, "p-002", 1],
      [other, "p-003", 3],
    ] as const) {
      const add = await app.inject({
        method: "POST",
        url: "/cart",
        headers: u.auth,
        payload: { personaId, quantity },
      });
      expect(add.statusCode).toBeLessThan(300);
    }

    const first = await app.inject({ method: "POST", url: "/checkout", headers: buyer.auth, payload });
    expect(first.statusCode).toBe(201);
    expect(first.json().items).toHaveLength(2);

    const cart = await app.inject({ method: "GET", url: "/cart", headers: buyer.auth });
    expect(cart.json()).toEqual({ items: [], total: 0 });

    const second = await app.inject({ method: "POST", url: "/checkout", headers: buyer.auth, payload });
    expect(second.statusCode).toBe(400);
    expect(db.orders.getByUserId(buyer.id)).toHaveLength(1);

    const otherCart = await app.inject({ method: "GET", url: "/cart", headers: other.auth });
    expect(otherCart.json().items).toHaveLength(1);
    expect(otherCart.json().items[0].quantity).toBe(3);
  });
});
