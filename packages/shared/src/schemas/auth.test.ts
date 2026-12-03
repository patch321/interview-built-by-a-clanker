import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { z } from "zod";
import { registerSchema } from "./auth.js";

const zodEmail = fc.emailAddress().filter((e) => z.string().email().safeParse(e).success);

describe("registerSchema", () => {
  it("accepts every valid input", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 3, maxLength: 30 }),
        zodEmail,
        fc.string({ minLength: 6 }),
        (username, email, password) => {
          const r = registerSchema.safeParse({ username, email, password });
          expect(r.success).toBe(true);
        },
      ),
    );
  });

  it("rejects short passwords", () => {
    expect(registerSchema.safeParse({ username: "abc", email: "a@b.co", password: "12345" }).success).toBe(false);
  });
});
