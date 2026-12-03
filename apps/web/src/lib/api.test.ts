// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "./api";

function mockFetch(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: false,
      status,
      json: async () => body,
    }),
  );
}

async function errorOf(): Promise<ApiError> {
  try {
    await api.post("/x", { a: 1 });
  } catch (e) {
    return e as ApiError;
  }
  throw new Error("expected rejection");
}

afterEach(() => vi.unstubAllGlobals());

describe("api error messages", () => {
  it("turns a zod flatten() error into a readable string", async () => {
    mockFetch(400, {
      error: {
        formErrors: [],
        fieldErrors: { username: ["String must contain at least 3 character(s)"] },
      },
    });
    const err = await errorOf();
    expect(err.status).toBe(400);
    expect(err.message).toBe("username: String must contain at least 3 character(s)");
  });

  it("uses a form-level error when there are no field errors", async () => {
    mockFetch(400, { error: { formErrors: ["Bad form"], fieldErrors: {} } });
    expect((await errorOf()).message).toBe("Bad form");
  });

  it("keeps string errors as they are", async () => {
    mockFetch(401, { error: "Invalid credentials" });
    expect((await errorOf()).message).toBe("Invalid credentials");
  });

  it("falls back to a generic message for unknown shapes", async () => {
    mockFetch(500, { error: { weird: true } });
    expect((await errorOf()).message).toBe("Request failed: 500");
    mockFetch(502, {});
    expect((await errorOf()).message).toBe("Request failed: 502");
  });
});
