// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@tanstack/react-router", () => ({
  createRootRoute: (options: unknown) => ({ options }),
  Link: ({ children, to }: { children?: unknown; to: string }) => (
    <a href={to}>{children as never}</a>
  ),
  Outlet: () => null,
  useRouter: () => ({ navigate: vi.fn() }),
}));
vi.mock("~/lib/auth", () => ({
  useAuth: () => ({ user: { id: "u1", username: "pat" }, logout: vi.fn() }),
}));
vi.mock("~/lib/api", () => ({ api: { get: vi.fn() } }));

import { api } from "~/lib/api";
import { Route } from "./__root";

const cartOf = (...quantities: number[]) => ({
  items: quantities.map((quantity, i) => ({ id: `i${i}`, quantity })),
});

afterEach(cleanup);

describe("root layout cart badge (BUG-024)", () => {
  it("updates when the cart query is invalidated, as every cart mutation does", async () => {
    const get = vi.mocked(api.get);
    get.mockResolvedValue(cartOf(1, 2));
    const client = new QueryClient();
    const RootLayout = (Route as unknown as { options: { component: () => React.JSX.Element } })
      .options.component;

    render(
      <QueryClientProvider client={client}>
        <RootLayout />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("3")).toBeTruthy();

    get.mockResolvedValue(cartOf(1, 2, 4));
    await act(async () => {
      await client.invalidateQueries({ queryKey: ["cart"] });
    });
    expect(await screen.findByText("7")).toBeTruthy();
  });
});
