import { defineConfig } from "vitest/config";
import path from "path";

// Unit tests live next to the code (*.test.ts / *.test.tsx). A web test that needs the DOM
// opts in with `// @vitest-environment jsdom` on its first line.
// @acme/shared resolves to its dist/, so build it first (`pnpm test` does).
export default defineConfig({
  resolve: {
    alias: { "~": path.resolve(__dirname, "apps/web/src") },
  },
  test: {
    include: ["packages/*/src/**/*.test.{ts,tsx}", "apps/*/src/**/*.test.{ts,tsx}"],
    exclude: ["**/node_modules/**", "**/dist/**", ".claude/**", ".stryker-tmp/**"],
  },
});
