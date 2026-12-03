import { describe, it, expect } from "vitest";
import { db } from "./db.js";

const prices = db.personas.getAll().map((p) => p.price);

describe("persona search price filter (BUG-010)", () => {
  it("minPrice excludes personas cheaper than the minimum", () => {
    const results = db.personas.search({ minPrice: 60 });
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((p) => p.price >= 60)).toBe(true);
  });

  it("minPrice is inclusive", () => {
    const results = db.personas.search({ minPrice: 59.99, maxPrice: 59.99 });
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((p) => p.price === 59.99)).toBe(true);
  });

  it("min greater than max returns nothing", () => {
    expect(db.personas.search({ minPrice: 100, maxPrice: 50 })).toEqual([]);
  });

  // Property over every (min, max) pair drawn from the seeded prices and
  // values just beside them: results are exactly the personas in [min, max].
  it("every result's price is within [min, max] and none are dropped", () => {
    const bounds = [0, ...prices, ...prices.map((p) => p - 0.01), ...prices.map((p) => p + 0.01)];
    for (const min of bounds) {
      for (const max of bounds) {
        const results = db.personas.search({ minPrice: min, maxPrice: max });
        const expected = prices.filter((p) => p >= min && p <= max);
        expect(results.map((p) => p.price).sort()).toEqual([...expected].sort());
      }
    }
  });
});
