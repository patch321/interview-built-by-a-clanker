import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import jwt from "@fastify/jwt";
import { authRoutes } from "./auth.js";
import { db } from "../db.js";

let app: FastifyInstance;

beforeAll(async () => {
  app = Fastify();
  await app.register(jwt, { secret: "test-secret" });
  await app.register(authRoutes);
  await app.ready();
});

afterAll(() => app.close());

const register = (email: string, password: string) =>
  app.inject({
    method: "POST",
    url: "/auth/register",
    payload: { username: "tester", email, password },
  });
const login = (email: string, password: string) =>
  app.inject({ method: "POST", url: "/auth/login", payload: { email, password } });

describe("password verification (BUG-014)", () => {
  it("rejects a different password that collides under String.hashCode", async () => {
    expect((await register("collide@example.com", "Aaaaaa")).statusCode).toBe(201);
    expect((await login("collide@example.com", "BBaaaa")).statusCode).toBe(401);
    const ok = await login("collide@example.com", "Aaaaaa");
    expect(ok.statusCode).toBe(200);
    expect(ok.json().token).toBeTruthy();
  });

  it("rejects a wrong password and an unknown email", async () => {
    await register("wrong@example.com", "correct-horse");
    expect((await login("wrong@example.com", "correct-horsf")).statusCode).toBe(401);
    expect((await login("nobody@example.com", "correct-horse")).statusCode).toBe(401);
  });

  it("salts: same password gives different stored hashes, and is not stored in clear", async () => {
    await register("salt1@example.com", "same-password");
    await register("salt2@example.com", "same-password");
    const h1 = db.users.getByEmail("salt1@example.com")!.passwordHash;
    const h2 = db.users.getByEmail("salt2@example.com")!.passwordHash;
    expect(h1).not.toBe(h2);
    expect(h1).not.toContain("same-password");
    expect((await login("salt1@example.com", "same-password")).statusCode).toBe(200);
    expect((await login("salt2@example.com", "same-password")).statusCode).toBe(200);
  });
});
