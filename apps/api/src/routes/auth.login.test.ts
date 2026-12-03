import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import jwt from "@fastify/jwt";
import { userSchema } from "@acme/shared";
import { authRoutes } from "./auth.js";

let app: FastifyInstance;

beforeAll(async () => {
  app = Fastify();
  await app.register(jwt, { secret: "test-secret" });
  await app.register(authRoutes);
  await app.ready();
});

afterAll(() => app.close());

describe("login response (BUG-013)", () => {
  it("returns the full User shape including username", async () => {
    const reg = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: { username: "loginuser", email: "login13@example.com", password: "secret-pass" },
    });
    expect(reg.statusCode).toBe(201);

    const res = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { email: "login13@example.com", password: "secret-pass" },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.token).toBeTruthy();
    expect(userSchema.parse(body.user)).toEqual({
      id: reg.json().user.id,
      username: "loginuser",
      email: "login13@example.com",
    });
  });
});
