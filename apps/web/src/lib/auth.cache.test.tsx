// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor, cleanup } from "@testing-library/react";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { AuthResponse } from "@acme/shared";
import { AuthProvider, useAuth } from "./auth";
import { queryClient } from "./queryClient";

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>{children}</AuthProvider>
  </QueryClientProvider>
);

const as = (id: string) =>
  ({ token: `tok-${id}`, user: { id, email: `${id}@example.com` } }) as unknown as AuthResponse;

// Stands in for the API: each user's data is what their token would fetch.
const fetchFor = (key: string) => async () => {
  const token = localStorage.getItem("auth_token"); // read when the request is sent
  await new Promise((r) => setTimeout(r, 20));
  return `${key} of ${token}`;
};

function useScreens() {
  const auth = useAuth();
  const enabled = !!auth.token;
  const cart = useQuery({
    queryKey: ["cart"],
    queryFn: fetchFor("cart"),
    enabled,
  });
  const favorites = useQuery({
    queryKey: ["favorites"],
    queryFn: fetchFor("favorites"),
    enabled,
  });
  return { auth, cart: cart.data, favorites: favorites.data };
}

describe("query cache across users (BUG-025)", () => {
  afterEach(cleanup);
  beforeEach(() => {
    localStorage.clear();
    queryClient.clear();
  });

  it("never shows A's cart or favorites to B after A signs out and B signs in", async () => {
    const { result } = renderHook(() => useScreens(), { wrapper });

    act(() => result.current.auth.login(as("a")));
    await waitFor(() => expect(result.current.cart).toBe("cart of tok-a"));
    await waitFor(() =>
      expect(result.current.favorites).toBe("favorites of tok-a"),
    );

    act(() => result.current.auth.logout());
    expect(result.current.cart).toBeUndefined();
    expect(result.current.favorites).toBeUndefined();

    act(() => result.current.auth.login(as("b")));
    // Loading state or B's data, never A's.
    expect(result.current.cart).not.toBe("cart of tok-a");
    expect(result.current.favorites).not.toBe("favorites of tok-a");
    await waitFor(() => expect(result.current.cart).toBe("cart of tok-b"));
    await waitFor(() =>
      expect(result.current.favorites).toBe("favorites of tok-b"),
    );
  });

  it("clears A's data when B signs in without an explicit sign-out", async () => {
    const { result } = renderHook(() => useScreens(), { wrapper });

    act(() => result.current.auth.login(as("a")));
    await waitFor(() => expect(result.current.cart).toBe("cart of tok-a"));

    act(() => result.current.auth.login(as("b")));
    expect(result.current.cart).not.toBe("cart of tok-a");
    await waitFor(() => expect(result.current.cart).toBe("cart of tok-b"));
  });
});
