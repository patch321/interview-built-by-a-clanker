// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import type { ReactNode } from "react";
import type { AuthResponse } from "@acme/shared";
import { AuthProvider, useAuth } from "./auth";

const wrapper = ({ children }: { children: ReactNode }) => (
  <AuthProvider>{children}</AuthProvider>
);

const response = {
  token: "tok-a",
  user: { id: "u1", email: "a@example.com" },
} as unknown as AuthResponse;

describe("logout (BUG-012)", () => {
  beforeEach(() => localStorage.clear());

  it("removes the stored token so a reload stays signed out", () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    act(() => result.current.login(response));
    expect(localStorage.getItem("auth_token")).toBe("tok-a");

    act(() => result.current.logout());

    expect(localStorage.getItem("auth_token")).toBeNull();
    expect(result.current.token).toBeNull();
    expect(result.current.user).toBeNull();
  });
});
