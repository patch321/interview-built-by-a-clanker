// Stryker for this repo. kit-mutate-diff passes --mutate with only the changed lines,
// so the mutate list here is just a fallback for a manual full run.
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: "vitest",
  plugins: ["@stryker-mutator/vitest-runner"], // pnpm does not hoist plugins, so name it
  coverageAnalysis: "perTest",
  mutate: ["packages/*/src/**/*.ts", "apps/*/src/**/*.{ts,tsx}", "!**/*.test.{ts,tsx}", "!**/*.spec.ts", "!**/routeTree.gen.ts", "!**/*.d.ts"],
  reporters: ["clear-text", "json"],
  // Stryker copies the project into a sandbox for every run. Leave out what isn't the project:
  // the agents' worktrees (one full copy of the repo each), build output and test reports.
  ignorePatterns: [".claude", "dist", "build", "coverage", "reports", "playwright-report", "test-results"],
  timeoutMS: 20000,
  concurrency: 4,
};
