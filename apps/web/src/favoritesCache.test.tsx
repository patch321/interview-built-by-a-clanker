// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock("~/lib/api", () => ({ api }));
vi.mock("~/lib/auth", () => ({ useAuth: () => ({ user: { id: "u-1" } }) }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (opts: { component: unknown }) => ({
    ...opts,
    useParams: () => ({ personaId: "p-001" }),
  }),
  Link: ({ children }: { children: unknown }) => <a>{children as never}</a>,
}));

import { Route as PersonaRoute } from "./routes/personas/$personaId";
import { Route as FavoritesRoute } from "./routes/favorites";

const persona = {
  id: "p-001",
  name: "Ada",
  tier: "Pro",
  tagline: "t",
  rating: 4,
  reviewCount: 1,
  price: 10,
  specialty: "s",
  description: "d",
  capabilities: [],
  avatarUrl: "",
};

const page = (r: unknown) =>
  (r as { component: () => React.ReactElement }).component;

function show(client: QueryClient, route: unknown) {
  const Page = page(route);
  const view = render(
    <QueryClientProvider client={client}>
      <Page />
    </QueryClientProvider>,
  );
  return view;
}

describe("favorites query cache is shared by persona and favorites pages (BUG-022)", () => {
  let client: QueryClient;
  beforeEach(() => {
    vi.clearAllMocks();
    client = new QueryClient({
      defaultOptions: { queries: { staleTime: 60_000, retry: false } },
    });
    api.get.mockImplementation(async (path: string) =>
      path === "/favorites" ? { favorites: [persona] } : persona,
    );
  });
  afterEach(cleanup);

  it("persona page then favorites page lists the favorite", async () => {
    const first = show(client, PersonaRoute);
    await screen.findByText("Add to Cart");
    await vi.waitFor(() => expect(api.get).toHaveBeenCalledWith("/favorites"));
    first.unmount();
    show(client, FavoritesRoute);
    expect(await screen.findByText("Ada")).toBeTruthy();
    expect(screen.queryByText(/haven't favorited/)).toBeNull();
  });

  it("favorites page then persona page renders without crashing", async () => {
    const first = show(client, FavoritesRoute);
    await screen.findByText("Ada");
    first.unmount();
    show(client, PersonaRoute);
    expect(await screen.findByText("Add to Cart")).toBeTruthy();
  });
});
