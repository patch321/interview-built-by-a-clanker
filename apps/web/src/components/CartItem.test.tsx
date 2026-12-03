// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { CartItem as CartItemType } from "@acme/shared";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, className }: { children: unknown; className?: string }) => (
    <a className={className}>{children as never}</a>
  ),
}));

import { CartItem } from "./CartItem";

const item = (quantity: number): CartItemType =>
  ({
    id: "c1",
    personaId: "p1",
    quantity,
    persona: {
      id: "p1",
      name: "Refactor Rex",
      tagline: "Cleans code",
      avatarUrl: "http://x/a.png",
      price: 10,
    },
  }) as unknown as CartItemType;

afterEach(cleanup);

describe("CartItem minus button (BUG-016)", () => {
  it("is disabled at quantity 1 and does not update", () => {
    const onUpdate = vi.fn();
    render(<CartItem item={item(1)} onUpdateQuantity={onUpdate} onRemove={vi.fn()} />);
    const minus = screen.getByRole("button", { name: "-" }) as HTMLButtonElement;
    expect(minus.disabled).toBe(true);
    fireEvent.click(minus);
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it("decrements to 1 from quantity 2", () => {
    const onUpdate = vi.fn();
    render(<CartItem item={item(2)} onUpdateQuantity={onUpdate} onRemove={vi.fn()} />);
    const minus = screen.getByRole("button", { name: "-" }) as HTMLButtonElement;
    expect(minus.disabled).toBe(false);
    fireEvent.click(minus);
    expect(onUpdate).toHaveBeenCalledWith(1);
  });
});
