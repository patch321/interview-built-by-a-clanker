// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { AuthProvider } from "~/lib/auth";
import { routeTree } from "../routeTree.gen";

afterEach(cleanup);

it("refetches personas when a filter changes the search params (BUG-023)", async () => {
  const urls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify([]), { status: 200, headers: { "Content-Type": "application/json" } });
    }),
  );
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: false } } });
  const router = createRouter({
    routeTree,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );

  await waitFor(() => expect(urls.some((u) => u.endsWith("/personas"))).toBe(true));
  fireEvent.click(await screen.findByRole("button", { name: "Security" }));
  await waitFor(() => expect(urls.some((u) => u.endsWith("/personas?specialty=Security"))).toBe(true));
});
