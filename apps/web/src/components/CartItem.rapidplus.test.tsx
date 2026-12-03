// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: unknown }) => <a>{children as never}</a>,
  useNavigate: () => vi.fn(),
  createFileRoute: () => (opts: { component: unknown }) => ({ component: opts.component }),
}));
vi.mock("~/lib/auth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));

// Fake server: PUT and GET both take time; PUT stores the absolute quantity it was sent.
const server = { q: { c1: 1, c2: 1 } as Record<string, number>, puts: [] as string[] };
const line = (id: string, name: string) => ({
  id,
  personaId: id,
  quantity: server.q[id],
  persona: { id, name, tagline: "t", avatarUrl: "x", price: 10 },
});
vi.mock("~/lib/api", () => ({
  api: {
    get: async () => {
      const items = [line("c1", "Rex"), line("c2", "Ada")];
      await new Promise((r) => setTimeout(r, 100));
      return { items, total: 0 };
    },
    put: async (url: string, body: { quantity: number }) => {
      const id = url.split("/").pop()!;
      server.puts.push(`${id}=${body.quantity}`);
      await new Promise((r) => setTimeout(r, 50));
      server.q[id] = body.quantity;
      return {};
    },
    delete: async () => ({}),
  },
}));

import { queryClient } from "~/lib/queryClient";
import { Route } from "~/routes/cart";

const tick = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pluses = () => screen.getAllByRole("button", { name: "+" }) as HTMLButtonElement[];

async function renderCart() {
  const Page = (Route as unknown as { component: () => React.ReactElement }).component;
  render(
    <QueryClientProvider client={queryClient}>
      <Page />
    </QueryClientProvider>,
  );
  await screen.findAllByRole("button", { name: "+" });
}

beforeEach(() => {
  server.q = { c1: 1, c2: 1 };
  server.puts = [];
});

afterEach(() => {
  cleanup();
  queryClient.clear();
});

describe("cart plus button clicked again before the update lands (BUG-036)", () => {
  it("refuses a second click on the same line instead of saving a stale quantity", async () => {
    await renderCart();
    fireEvent.click(pluses()[0]);
    await tick(5);
    fireEvent.click(pluses()[0]);
    await waitFor(() => expect(screen.getByText("Rex x2")).toBeTruthy());
    expect(server.puts).toEqual(["c1=2"]);
    await waitFor(() => expect(pluses()[0].disabled).toBe(false));
    fireEvent.click(pluses()[0]);
    await waitFor(() => expect(screen.getByText("Rex x3")).toBeTruthy());
    expect(server.q.c1).toBe(3);
  });

  it("keeps the first line refused while another line's update is pending", async () => {
    await renderCart();
    fireEvent.click(pluses()[0]);
    await tick(5);
    fireEvent.click(pluses()[1]);
    await tick(5);
    fireEvent.click(pluses()[0]);
    await waitFor(() => expect(screen.getByText("Rex x2")).toBeTruthy());
    expect(server.puts).toEqual(["c1=2"]);
  });

  it("stays disabled after the PUT finishes until the refetch lands", async () => {
    await renderCart();
    fireEvent.click(pluses()[0]);
    await waitFor(() => expect(server.q.c1).toBe(2)); // PUT done, GET (100ms) in flight
    expect(pluses()[0].disabled).toBe(true);
    fireEvent.click(pluses()[0]);
    await waitFor(() => expect(screen.getByText("Rex x2")).toBeTruthy());
    expect(server.puts).toEqual(["c1=2"]);
  });
});
