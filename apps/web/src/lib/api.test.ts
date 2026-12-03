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

describe("api Content-Type header", () => {
  function okFetch() {
    const fn = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({}) });
    vi.stubGlobal("fetch", fn);
    return fn;
  }
  const headersOf = (fn: ReturnType<typeof vi.fn>) =>
    fn.mock.calls[0][1].headers as Record<string, string>;

  it("sends no Content-Type on a DELETE (no body)", async () => {
    const fn = okFetch();
    await api.delete("/cart/1");
    expect(headersOf(fn)["Content-Type"]).toBeUndefined();
  });

  it("sends no Content-Type on a GET", async () => {
    const fn = okFetch();
    await api.get("/x");
    expect(headersOf(fn)["Content-Type"]).toBeUndefined();
  });

  it("still sends application/json on a POST with a body", async () => {
    const fn = okFetch();
    await api.post("/x", { a: 1 });
    expect(headersOf(fn)["Content-Type"]).toBe("application/json");
  });
});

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
