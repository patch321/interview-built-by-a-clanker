// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup, fireEvent } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";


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

import { Route } from "./routes/personas/$personaId";
import { queryClient } from "~/lib/queryClient";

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

function setup(favoriteIds: string[]) {
  api.get.mockImplementation(async (path: string) => {
    if (path !== "/favorites") return persona;
    await new Promise((r) => setTimeout(r, 30)); // favorites arrive after the persona
    return { favorites: favoriteIds.map((id) => ({ ...persona, id })) };
  });
  api.post.mockResolvedValue({});
  api.delete.mockResolvedValue({});
  const Page = (Route as unknown as { component: () => React.ReactElement }).component;
  render(
    <QueryClientProvider client={queryClient}>
      <Page />
    </QueryClientProvider>,
  );
}

async function clickHeart() {
  await screen.findByText("Add to Cart");
  const buttons = screen.getAllByRole("button");
  fireEvent.click(buttons[buttons.length - 1]);
}

describe("persona page favorite toggle (BUG-021)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryClient.clear();
  });
  afterEach(cleanup);

  it("POSTs /favorites with the personaId when not favorited", async () => {
    setup([]);
    await clickHeart();
    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/favorites", { personaId: "p-001" }));
    expect(api.delete).not.toHaveBeenCalled();
  });

  it("DELETEs /favorites/:id when already favorited", async () => {
    setup(["p-001"]);
    await screen.findByText("Add to Cart");
    await waitFor(() => {
      const buttons = screen.getAllByRole("button");
      const heart = buttons[buttons.length - 1].querySelector("svg");
      expect(heart?.getAttribute("fill")).toBe("currentColor");
    });
    await clickHeart();
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith("/favorites/p-001"));
    expect(api.post).not.toHaveBeenCalled();
  });
});
