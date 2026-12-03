import { describe, it, expect } from "vitest";
import Fastify from "fastify";
import cors from "@fastify/cors";
import { corsOptions } from "./cors.js";

async function preflight(method: string) {
  const app = Fastify();
  await app.register(cors, corsOptions);
  app.delete("/cart/x", async () => ({ ok: true }));
  const res = await app.inject({
    method: "OPTIONS",
    url: "/cart/x",
    headers: {
      origin: "http://localhost:5173",
      "access-control-request-method": method,
    },
  });
  await app.close();
  return res;
}

describe("CORS preflight (BUG-002)", () => {
  it("allows DELETE from the web origin", async () => {
    const res = await preflight("DELETE");
    const allowed = String(res.headers["access-control-allow-methods"]).split(/,\s*/);
    expect(allowed).toContain("DELETE");
  });

  it("still allows GET, POST and PUT", async () => {
    const res = await preflight("POST");
    const allowed = String(res.headers["access-control-allow-methods"]).split(/,\s*/);
    expect(allowed).toEqual(expect.arrayContaining(["GET", "POST", "PUT"]));
  });
});
