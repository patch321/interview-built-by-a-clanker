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

// Fake server: PUT takes time and stores the absolute quantity it was sent.
const server = { quantity: 1, puts: [] as number[] };
vi.mock("~/lib/api", () => ({
  api: {
    get: async () => ({
      items: [
        {
          id: "c1",
          personaId: "p1",
          quantity: server.quantity,
          persona: { id: "p1", name: "Refactor Rex", tagline: "t", avatarUrl: "x", price: 10 },
        },
      ],
      total: 10 * server.quantity,
    }),
    put: async (_url: string, body: { quantity: number }) => {
      server.puts.push(body.quantity);
      await new Promise((r) => setTimeout(r, 50));
      server.quantity = body.quantity;
      return {};
    },
    delete: async () => ({}),
  },
}));

import { queryClient } from "~/lib/queryClient";
import { Route } from "~/routes/cart";

beforeEach(() => {
  server.quantity = 1;
  server.puts = [];
});

afterEach(() => {
  cleanup();
  queryClient.clear();
});

describe("cart plus button clicked twice quickly (BUG-036)", () => {
  it("never saves a quantity that ignores a click the user saw accepted", async () => {
    const Page = (Route as unknown as { component: () => React.ReactElement }).component;
    render(
      <QueryClientProvider client={queryClient}>
        <Page />
      </QueryClientProvider>,
    );
    const plus = (await screen.findByRole("button", { name: "+" })) as HTMLButtonElement;
    fireEvent.click(plus);
    // a real second click is a separate task, well before the 50ms update finishes
    await new Promise((r) => setTimeout(r, 5));
    fireEvent.click(plus);
    await waitFor(() => expect(screen.getByText("Refactor Rex x2")).toBeTruthy());
    // Two quick clicks may not both count, but then the second must have been refused
    // (stepper disabled while the update is pending), never accepted and silently lost.
    expect(server.puts).toEqual([2]);
    // Once settled, the stepper works again and the next click counts.
    const again = (await screen.findByRole("button", { name: "+" })) as HTMLButtonElement;
    await waitFor(() => expect(again.disabled).toBe(false));
    fireEvent.click(again);
    await waitFor(() => expect(screen.getByText("Refactor Rex x3")).toBeTruthy());
    expect(server.quantity).toBe(3);
  });

  it("disables the stepper while an update is pending", async () => {
    const Page = (Route as unknown as { component: () => React.ReactElement }).component;
    server.quantity = 1;
    server.puts = [];
    render(
      <QueryClientProvider client={queryClient}>
        <Page />
      </QueryClientProvider>,
    );
    const plus = (await screen.findByRole("button", { name: "+" })) as HTMLButtonElement;
    fireEvent.click(plus);
    await waitFor(() => expect(plus.disabled).toBe(true));
  });
});
