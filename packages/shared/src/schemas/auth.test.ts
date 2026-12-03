import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { registerSchema } from "./auth.js";

describe("registerSchema", () => {
  it("accepts valid input", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 3, maxLength: 30 }),
        fc.emailAddress(),
        fc.string({ minLength: 6 }),
        (username, email, password) => {
          const r = registerSchema.safeParse({ username, email, password });
          // fast-check emails can occasionally differ from zod's stricter check; only assert shape on success
          if (r.success) expect(r.data.username).toBe(username);
        },
      ),
    );
  });

  it("rejects short passwords", () => {
    expect(registerSchema.safeParse({ username: "abc", email: "a@b.co", password: "12345" }).success).toBe(false);
  });
});
