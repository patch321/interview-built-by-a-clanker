// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import type { Persona } from "@acme/shared";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, className }: { children: unknown; className?: string }) => (
    <a className={className}>{children as never}</a>
  ),
}));

import { PersonaCard } from "./PersonaCard";

const persona = (price: number): Persona => ({
  id: "p1",
  name: "Refactor Rex",
  tagline: "Cleans code",
  description: "d",
  avatarUrl: "http://x/a.png",
  specialty: "Engineering",
  capabilities: ["a", "b"],
  price,
  rating: 4.5,
  reviewCount: 10,
  tier: "Pro",
});

afterEach(cleanup);

describe("PersonaCard price (BUG-011)", () => {
  it.each([
    [49.99, "$49.99/mo"],
    [99.99, "$99.99/mo"],
    [0, "$0.00/mo"],
    [5, "$5.00/mo"],
  ])("renders API price %s as %s", (price, expected) => {
    const { container } = render(<PersonaCard persona={persona(price)} />);
    expect(container.querySelector("p.text-lg")?.textContent).toBe(expected);
  });
});
