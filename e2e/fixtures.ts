import { test as base, expect } from "@playwright/test";

type GuardOptions = {
  /** Console error messages this test expects. Anything else fails the test. */
  allowConsoleErrors: RegExp[];
  /** URLs allowed to return 5xx in this test. */
  allowServerErrors: RegExp[];
};

export const test = base.extend<GuardOptions & { guard: void }>({
  allowConsoleErrors: [[], { option: true }],
  allowServerErrors: [[], { option: true }],
  guard: [
    async ({ page, allowConsoleErrors, allowServerErrors }, use) => {
      const problems: string[] = [];
      page.on("console", (m) => {
        if (m.type() === "error" && !allowConsoleErrors.some((r) => r.test(m.text()))) problems.push(`console error: ${m.text()}`);
      });
      page.on("pageerror", (e) => problems.push(`uncaught exception: ${e.message}`));
      page.on("response", (r) => {
        if (r.status() >= 500 && !allowServerErrors.some((re) => re.test(r.url()))) problems.push(`${r.status()} ${r.request().method()} ${r.url()}`);
      });
      await use();
      expect(problems, "console errors or 5xx responses during the test").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
