# Debugging report

**Repo:** interview-built-by-a-clanker · **Session:** 2026-12-03, 65 min · **Merged PRs:** 20 · **Found:** 22 bugs and 11 minor findings · **Fixed:** 20

## Summary

| Bug | Severity | Symptom | Root cause | PR | Proof |
|---|---|---|---|---|---|
| BUG-035 | medium | Main's CI is red: the check job runs Node 20, but jsdom 31 and vitest 5 need Node 22 or newer, so the first web component test crashes the vitest worker at start | `.github/workflows/ci.yml:14 (also :28)` | [#20](https://github.com/patch321/interview-built-by-a-clanker/pull/20) | test-only |
| BUG-004 | critical | Any signed-in user can delete another user's cart line: DELETE /cart/:itemId checks existence but not ownership (PUT does check at cart.ts:64; ids are sequential cart-N) | `apps/api/src/routes/cart.ts:77` | [#17](https://github.com/patch321/interview-built-by-a-clanker/pull/17) | PROVEN at `70f26e1` |
| BUG-014 | critical | Passwords use an unsalted 32-bit string hash, so different passwords collide ("Aaaaaa" and "BBaaaa" both log in) | `apps/api/src/routes/auth.ts:8` | [#4](https://github.com/patch321/interview-built-by-a-clanker/pull/4) | PROVEN at `1ac9782` |
| BUG-012 | critical | Sign out clears React state but leaves the token in localStorage, so a reload signs the user back in | `apps/web/src/lib/auth.tsx:55` | [#6](https://github.com/patch321/interview-built-by-a-clanker/pull/6) | PROVEN at `2fc6aaa` |
| BUG-025 | critical | Sign out doesn't clear the query cache, so the next user sees the previous user's cart and favorites for up to 60s | `apps/web/src/lib/auth.tsx:55 (queryClient at apps/web/src/lib/queryClient.ts:3)` | [#18](https://github.com/patch321/interview-built-by-a-clanker/pull/18) | PROVEN at `f171601` |
| BUG-008 | high | Auth middleware skips JWT verification unless ENFORCE_AUTH is set (nothing sets it), so request.user stays null and cart, favorites, checkout and /auth/me throw | `apps/api/src/middleware/auth.ts:9` | [#5](https://github.com/patch321/interview-built-by-a-clanker/pull/5) | PROVEN at `8c86e14` |
| BUG-002 | high | CORS allow-list has GET, POST, PUT, OPTIONS but no DELETE, so browser deletes (remove from cart, unfavorite) may fail preflight | `apps/api/src/index.ts:15` | [#7](https://github.com/patch321/interview-built-by-a-clanker/pull/7) | PROVEN at `bc173d4` |
| BUG-034 | high | Remove from cart and unfavorite still fail after CORS allows DELETE: the client sends `Content-Type: application/json` with no body and Fastify answers 400 FST_ERR_CTP_EMPTY_JSON_BODY | `apps/web/src/lib/api.ts:22` | [#16](https://github.com/patch321/interview-built-by-a-clanker/pull/16) | PROVEN at `f679793` |
| BUG-011 | high | Persona cards show the price times 100 ($4999.00 for a $49.99 persona) | `apps/web/src/components/PersonaCard.tsx:63` | [#8](https://github.com/patch321/interview-built-by-a-clanker/pull/8) | PROVEN at `f60d6bf` |
| BUG-023 | high | Browse query key is ["personas"] with no search params, so changing search, filters or sort within the 60s stale time shows the old results | `apps/web/src/routes/index.tsx:43` | [#12](https://github.com/patch321/interview-built-by-a-clanker/pull/12) | PROVEN at `95a7546` |
| BUG-021 | high | Heart toggle on the persona page is inverted: when not favorited it sends DELETE, when favorited it sends POST | `apps/web/src/routes/personas/$personaId.tsx:43` | [#9](https://github.com/patch321/interview-built-by-a-clanker/pull/9) | PROVEN at `7f76e2f` |
| BUG-022 | high | Query key ["favorites"] caches two shapes (id array on the persona page, {favorites: Persona[]} on the favorites page), so visiting one then the other crashes `.includes` or shows an empty list | `apps/web/src/routes/personas/$personaId.tsx:23 (also apps/web/src/routes/favorites.tsx:17)` | [#22](https://github.com/patch321/interview-built-by-a-clanker/pull/22) | PROVEN at `de27599` |
| BUG-009 | high | Checkout creates the order but never clears the cart (clearForUser has no caller), so a second checkout duplicates the order | `apps/api/src/routes/checkout.ts:50 (clearForUser at apps/api/src/db.ts:445)` | [#19](https://github.com/patch321/interview-built-by-a-clanker/pull/19) | PROVEN at `3ac2bf5` |
| BUG-036 | high | Clicking plus twice quickly on a cart line saves 2 instead of 3: each click sends the absolute quantity from the last render, with no pending state or optimistic update | `apps/web/src/routes/cart.tsx:93 (button at apps/web/src/components/CartItem.tsx:51)` | [#21](https://github.com/patch321/interview-built-by-a-clanker/pull/21) | PROVEN at `381068b` |
| BUG-024 | medium | Cart badge never updates after add, remove, quantity change or checkout: it uses key ["cart-count"] and every mutation invalidates only ["cart"] | `apps/web/src/routes/__root.tsx:16` | [#10](https://github.com/patch321/interview-built-by-a-clanker/pull/10) | PROVEN at `456c676` |
| BUG-013 | medium | Login response omits username (register and the shared User type include it), so the header shows a blank name after login | `apps/api/src/routes/auth.ts:62` | [#14](https://github.com/patch321/interview-built-by-a-clanker/pull/14) | PROVEN at `6b1bd33` |
| BUG-026 | medium | Validation errors come back as an object and the client puts it in Error.message, so forms can show "[object Object]" | `apps/web/src/lib/api.ts:40 (object from apps/api/src/routes/cart.ts:40, apps/api/src/routes/auth.ts:22)` | [#11](https://github.com/patch321/interview-built-by-a-clanker/pull/11) | PROVEN at `3c7468b` |
| BUG-016 | medium | Cart minus button has no floor at 1, so it sends quantity 0 and gets a 400 | `apps/web/src/components/CartItem.tsx:41` | [#13](https://github.com/patch321/interview-built-by-a-clanker/pull/13) | PROVEN at `6bfca1c` |
| BUG-010 | medium | Min-price filter keeps personas cheaper than the minimum (uses `<=`) | `apps/api/src/db.ts:365` | [#15](https://github.com/patch321/interview-built-by-a-clanker/pull/15) | PROVEN at `a22c816` |
| BUG-001 | low | Web typecheck fails (baseline): TS4023, route tree exports IndexRoute using an unexported `SearchParams` | `apps/web/src/routeTree.gen.ts:45 (type lives in apps/web/src/routes/index.tsx)` | [#3](https://github.com/patch321/interview-built-by-a-clanker/pull/3) | PROVEN at `514223e` |

## Fixed

### BUG-035: Main's CI is red: the check job runs Node 20, but jsdom 31 and vitest 5 need Node 22 or newer, so the first web component test crashes the vitest worker at start
- **Root cause:** `.github/workflows/ci.yml:14 (also :28)`
- **Fix:** CI's two jobs now run Node 24 instead of 20, which every test dependency's engines range accepts, so the web component tests start on GitHub and main's checks pass.
- **Test:** CI only: no proof applies (PR's own check and e2e pass on Node 24) · proof: test-only
- **PR:** [#20](https://github.com/patch321/interview-built-by-a-clanker/pull/20) · found: regression #1

### BUG-004: Any signed-in user can delete another user's cart line: DELETE /cart/:itemId checks existence but not ownership (PUT does check at cart.ts:64; ids are sequential cart-N)
- **Root cause:** `apps/api/src/routes/cart.ts:77`
- **Fix:** DELETE /cart/:itemId now checks that the line belongs to the token's user, like PUT already did, and answers the same 404 for another user's line as for an unknown one.
- **Test:** apps/api/src/routes/cart.ownership.test.ts · proof: PROVEN at `70f26e1` · mutation 100% (6 of 6)
- **PR:** [#17](https://github.com/patch321/interview-built-by-a-clanker/pull/17) · found: kickoff

### BUG-014: Passwords use an unsalted 32-bit string hash, so different passwords collide ("Aaaaaa" and "BBaaaa" both log in)
- **Root cause:** `apps/api/src/routes/auth.ts:8`
- **Fix:** Passwords are now hashed with salted scrypt and compared in constant time (timingSafeEqual), replacing the unsalted 32-bit string hash.
- **Test:** apps/api/src/routes/auth.password.test.ts · proof: PROVEN at `1ac9782` · mutation 95% (18 of 19)
- **PR:** [#4](https://github.com/patch321/interview-built-by-a-clanker/pull/4) · found: kickoff

### BUG-012: Sign out clears React state but leaves the token in localStorage, so a reload signs the user back in
- **Root cause:** `apps/web/src/lib/auth.tsx:55`
- **Fix:** Sign-out now removes the token from localStorage as well as clearing React state, so a reload stays signed out.
- **Test:** apps/web/src/lib/auth.logout.test.tsx · proof: PROVEN at `2fc6aaa` · mutation 100% (1 of 1)
- **PR:** [#6](https://github.com/patch321/interview-built-by-a-clanker/pull/6) · found: kickoff

### BUG-025: Sign out doesn't clear the query cache, so the next user sees the previous user's cart and favorites for up to 60s
- **Root cause:** `apps/web/src/lib/auth.tsx:55 (queryClient at apps/web/src/lib/queryClient.ts:3)`
- **Fix:** Sign-in and sign-out now clear the shared query cache before the new user is set, so no cached cart or favorites carry over between users.
- **Test:** apps/web/src/lib/auth.cache.test.tsx · proof: PROVEN at `f171601` · mutation 100% (2 of 2)
- **PR:** [#18](https://github.com/patch321/interview-built-by-a-clanker/pull/18) · found: kickoff

### BUG-008: Auth middleware skips JWT verification unless ENFORCE_AUTH is set (nothing sets it), so request.user stays null and cart, favorites, checkout and /auth/me throw
- **Root cause:** `apps/api/src/middleware/auth.ts:9`
- **Fix:** Removed the ENFORCE_AUTH switch, so the middleware always verifies the JWT and answers 401 for a missing or bad token.
- **Test:** apps/api/src/middleware/auth.test.ts · proof: PROVEN at `8c86e14` · mutation 100% (5 of 5)
- **PR:** [#5](https://github.com/patch321/interview-built-by-a-clanker/pull/5) · found: kickoff

### BUG-002: CORS allow-list has GET, POST, PUT, OPTIONS but no DELETE, so browser deletes (remove from cart, unfavorite) may fail preflight
- **Root cause:** `apps/api/src/index.ts:15`
- **Fix:** Added DELETE to the CORS allowed methods, with the options moved into their own module and pinned by a test.
- **Test:** apps/api/src/cors.test.ts · proof: PROVEN at `bc173d4`
- **PR:** [#7](https://github.com/patch321/interview-built-by-a-clanker/pull/7) · found: kickoff

### BUG-034: Remove from cart and unfavorite still fail after CORS allows DELETE: the client sends `Content-Type: application/json` with no body and Fastify answers 400 FST_ERR_CTP_EMPTY_JSON_BODY
- **Root cause:** `apps/web/src/lib/api.ts:22`
- **Fix:** The client sets Content-Type only when a request has a body, so body-less DELETEs reach the server instead of failing JSON parsing (the server's contract is unchanged).
- **Test:** apps/web/src/lib/api.test.ts · proof: PROVEN at `f679793`
- **PR:** [#16](https://github.com/patch321/interview-built-by-a-clanker/pull/16) · found: review

### BUG-011: Persona cards show the price times 100 ($4999.00 for a $49.99 persona)
- **Root cause:** `apps/web/src/components/PersonaCard.tsx:63`
- **Fix:** The persona card shows the stored dollar price as is, instead of multiplying it by 100.
- **Test:** apps/web/src/components/PersonaCard.test.tsx · proof: PROVEN at `f60d6bf`
- **PR:** [#8](https://github.com/patch321/interview-built-by-a-clanker/pull/8) · found: kickoff

### BUG-023: Browse query key is ["personas"] with no search params, so changing search, filters or sort within the 60s stale time shows the old results
- **Root cause:** `apps/web/src/routes/index.tsx:43`
- **Fix:** The browse query key now includes the search string, so each search, filter and sort has its own cache entry.
- **Test:** apps/web/src/routes/index.browse.test.tsx · proof: PROVEN at `95a7546`
- **PR:** [#12](https://github.com/patch321/interview-built-by-a-clanker/pull/12) · found: kickoff

### BUG-021: Heart toggle on the persona page is inverted: when not favorited it sends DELETE, when favorited it sends POST
- **Root cause:** `apps/web/src/routes/personas/$personaId.tsx:43`
- **Fix:** The heart button now sends POST when the persona isn't a favorite and DELETE when it is.
- **Test:** apps/web/src/personaFavorite.test.tsx · proof: PROVEN at `7f76e2f`
- **PR:** [#9](https://github.com/patch321/interview-built-by-a-clanker/pull/9) · found: kickoff

### BUG-022: Query key ["favorites"] caches two shapes (id array on the persona page, {favorites: Persona[]} on the favorites page), so visiting one then the other crashes `.includes` or shows an empty list
- **Root cause:** `apps/web/src/routes/personas/$personaId.tsx:23 (also apps/web/src/routes/favorites.tsx:17)`
- **Fix:** Both pages now cache the raw favorites response under one key, and the persona page derives the id list with `select`.
- **Test:** apps/web/src/favoritesCache.test.tsx · proof: PROVEN at `de27599`
- **PR:** [#22](https://github.com/patch321/interview-built-by-a-clanker/pull/22) · found: kickoff

### BUG-009: Checkout creates the order but never clears the cart (clearForUser has no caller), so a second checkout duplicates the order
- **Root cause:** `apps/api/src/routes/checkout.ts:50 (clearForUser at apps/api/src/db.ts:445)`
- **Fix:** Checkout now clears the user's own cart right after saving the order, so a second checkout finds an empty cart.
- **Test:** apps/api/src/routes/checkout.test.ts · proof: PROVEN at `3ac2bf5` · mutation 100% (1 of 1)
- **PR:** [#19](https://github.com/patch321/interview-built-by-a-clanker/pull/19) · found: kickoff

### BUG-036: Clicking plus twice quickly on a cart line saves 2 instead of 3: each click sends the absolute quantity from the last render, with no pending state or optimistic update
- **Root cause:** `apps/web/src/routes/cart.tsx:93 (button at apps/web/src/components/CartItem.tsx:51)`
- **Fix:** Every cart quantity stepper is disabled while a quantity update and its refetch are pending, so a quick second click can't resend a stale quantity.
- **Test:** apps/web/src/components/CartItem.rapidplus.test.tsx · proof: PROVEN at `381068b`
- **PR:** [#21](https://github.com/patch321/interview-built-by-a-clanker/pull/21) · found: review

### BUG-024: Cart badge never updates after add, remove, quantity change or checkout: it uses key ["cart-count"] and every mutation invalidates only ["cart"]
- **Root cause:** `apps/web/src/routes/__root.tsx:16`
- **Fix:** The cart badge reads the same ["cart"] query as the cart page, so every cart change that refreshes the cart refreshes the badge.
- **Test:** apps/web/src/routes/__root.cartbadge.test.tsx · proof: PROVEN at `456c676`
- **PR:** [#10](https://github.com/patch321/interview-built-by-a-clanker/pull/10) · found: kickoff

### BUG-013: Login response omits username (register and the shared User type include it), so the header shows a blank name after login
- **Root cause:** `apps/api/src/routes/auth.ts:62`
- **Fix:** The login response now returns the full shared user shape (id, username, email), matching register and /auth/me.
- **Test:** apps/api/src/routes/auth.login.test.ts · proof: PROVEN at `6b1bd33` · mutation 100% (1 of 1)
- **PR:** [#14](https://github.com/patch321/interview-built-by-a-clanker/pull/14) · found: kickoff

### BUG-026: Validation errors come back as an object and the client puts it in Error.message, so forms can show "[object Object]"
- **Root cause:** `apps/web/src/lib/api.ts:40 (object from apps/api/src/routes/cart.ts:40, apps/api/src/routes/auth.ts:22)`
- **Fix:** The client turns a validation-error object into a readable message (the first field error, or the form error), so forms no longer show [object Object].
- **Test:** apps/web/src/lib/api.test.ts · proof: PROVEN at `3c7468b`
- **PR:** [#11](https://github.com/patch321/interview-built-by-a-clanker/pull/11) · found: kickoff

### BUG-016: Cart minus button has no floor at 1, so it sends quantity 0 and gets a 400
- **Root cause:** `apps/web/src/components/CartItem.tsx:41`
- **Fix:** The minus button is disabled at quantity 1, so it can no longer send quantity 0.
- **Test:** apps/web/src/components/CartItem.test.tsx · proof: PROVEN at `6bfca1c`
- **PR:** [#13](https://github.com/patch321/interview-built-by-a-clanker/pull/13) · found: kickoff

### BUG-010: Min-price filter keeps personas cheaper than the minimum (uses `<=`)
- **Root cause:** `apps/api/src/db.ts:365`
- **Fix:** The minimum-price filter now keeps personas priced at or above the minimum (`>=` instead of `<=`).
- **Test:** apps/api/src/db.price-filter.test.ts · proof: PROVEN at `a22c816`
- **PR:** [#15](https://github.com/patch321/interview-built-by-a-clanker/pull/15) · found: kickoff

### BUG-001: Web typecheck fails (baseline): TS4023, route tree exports IndexRoute using an unexported `SearchParams`
- **Root cause:** `apps/web/src/routeTree.gen.ts:45 (type lives in apps/web/src/routes/index.tsx)`
- **Fix:** Exported the browse page's SearchParams type, so the generated route tree typechecks.
- **Test:** typecheck (type-only fix) · proof: PROVEN at `514223e`
- **PR:** [#3](https://github.com/patch321/interview-built-by-a-clanker/pull/3) · found: kickoff

## Found but not fixed

| Bug | Severity | Symptom | Status |
|---|---|---|---|
| BUG-033 | high | After the API restarts, a signed-in user's old token resolves to whoever registers next with the same reused id, so Alice's reload shows Bob's account and cart | candidate |
| BUG-020 | medium | Email lookup is case-sensitive and usernames aren't unique | queued (below the line) |
| BUG-015 | medium | JWT secret is hardcoded and tokens never expire | queued (below the line) |
| BUG-031 | low | Cart quantity and remove mutations have no onError, so a failed update does nothing silently | queued (below the line) |
| BUG-027 | low | Browse page has no error branch: a failed request shows "No personas found" | queued (below the line) |
| BUG-032 | low | Cart and favorites pages show "Your cart is empty" and "You haven't favorited any personas yet" when the server returns an error | queued (below the line) |
| BUG-019 | low | Persona search parses the query string raw (personaFilterSchema is never applied), so minPrice=abc becomes NaN and returns nothing | queued (below the line) |
| BUG-017 | low | Cart quantity schemas have no upper bound | queued (below the line) |
| BUG-018 | low | POST /favorites with no body throws (500 instead of 400) | queued (below the line) |
| BUG-029 | low | Persona page fetches /favorites with no `enabled` guard, so anonymous visitors fire an authed request | queued (below the line) |
| BUG-030 | low | Every StarRating uses the same SVG gradient id "half", so half-star fills on a page all take the first card's gradient | queued (below the line) |
| BUG-028 | low | AuthProvider never gates on isLoading, so a hard refresh on cart, checkout or favorites flashes "Sign in to…" | queued (below the line) |
| BUG-007 | low | Apps import @acme/shared from built dist/, so a source fix in shared does nothing until shared is rebuilt; `turbo dev` has no dependsOn and shared has no watch (stale-build trap) | queued (below the line) |

Closed without a fix: BUG-003 (wont-fix (scan miss: endpoint exists, generic `app.put<...>(` form)); BUG-005 (wont-fix (scan miss: endpoint exists, generic `app.delete<...>(` form)); BUG-006 (wont-fix (scan miss: endpoint exists, generic `app.get<...>(` form)).

## Hardening notes

- apps/web/src/lib/auth.tsx:35-39 the /auth/me effect has no cleanup, so signing out before it answers puts the user back in React state (no token; gone on reload); pre-existing (from review of #6)
- apps/web/src/lib/auth.tsx:24 with apps/web/src/lib/api.ts:14 no `storage` listener: sign out in one tab and in as B, and a second open tab still shows A while its requests go out as B (traced, two tabs) (from review of #6)
- apps/api/src/routes/auth.ts:12,18 password hashing uses scryptSync on the event loop (~37 ms per call), so a burst of logins stalls other routes; async `scrypt` would move it to the threadpool (from review of #4)
- apps/web/src/routes/__root.cartbadge.test.tsx (and index.browse.test.tsx in #12) test files inside routes/ make the router generator warn "does not export a Route" on every build and dev start; route tree unchanged; a `-` prefix or routeFileIgnorePattern would quiet it (from review of #10)
- apps/api/src/cors.ts:1-4 three surviving mutants (origin, credentials, a method string): no test pins the CORS options (from checkpoint at 9feafe5)
- apps/api/src/routes/auth.ts:19 surviving mutant (length check → true): only a malformed stored hash reaches it, which the app never writes; timingSafeEqual would throw a 500 instead of a 401 (from checkpoint at 9feafe5)
- apps/api/src/routes/personas.ts:11 `query.minPrice ? …` treats minPrice=0 as unset; harmless today since 0 means no minimum (from the fixer of #15)
- apps/api/src/routes/auth.login.test.ts:36 the login test parses the response through the shared user schema, which drops extra keys, so it would not catch a password hash added to the response; the handler builds the user explicitly today (from review of #14)
- package.json lint: only @acme/shared has a lint task (its tsc build); apps/api and apps/web have no lint script, so `pnpm lint` checks nothing in either app (from the test run on main at d50fda8)
- apps/web/src/routes/cart.tsx:28 if a quantity PUT succeeds but both refetch attempts fail, the line shows the old quantity and the next plus sends a stale value; `setQueryData` from the PUT response would close it; bad-network only (from review of #21)
- apps/web/src/routes/cart.tsx:28 two surviving mutants (the invalidate key `["cart"]` replaced by `{}` or `[]`): invalidating every query still refreshes the cart, so no test can tell; harmless (from checkpoint at 243ca6f)
- apps/web/src/lib/api.ts:17-27 five surviving mutants in the error-message parser: the tests cover a string error and field errors, but not every branch (an object error with no field errors, a non-string message list), so a regression there would show "Request failed" instead of the server's text (from the last-call checkpoint at 9be562a)
- apps/web/src/routes/index.tsx:43 surviving mutant (the key name "personas" replaced by ""): the key still varies with the search, so no test can tell; harmless (from the last-call checkpoint at 9be562a)

## Found while fixing

29 rows at triage; 4 added during fixing: 2 new finds (review 2), 1 exposed by a fix, 0 follow-ups, 1 regressions from our own fixes (1 fixed).

## Fixed without proof

- BUG-035 [#20](https://github.com/patch321/interview-built-by-a-clanker/pull/20): no PROVEN record

## Verification

6 checkpoints ran on merged main (6 passed). Last: final check PASS at `9be562a`, 47 tests, end-to-end passing.
Mutation testing: 87% on code the unit tests run (the tests caught 87 of 100 deliberate faults). Another 4 were in screens and hooks only the browser tests reach; Stryker runs unit tests only, so those are covered by the browser tests instead.

| Check | At the start | Now |
|---|---|---|
| install | PASS | PASS |
| build | PASS | PASS |
| tests | SKIPPED | PASS (47 passed) |
| typecheck | FAIL | PASS |
| lint | PASS | PASS |
| end-to-end (Playwright) | NONE (no browser tests) | PASS (2 passed) |
| fresh clone (install, build, tests) | NONE (not checked) | PASS (install, build, tests) |

## Test infrastructure added

Playwright, fast-check and Stryker with CI, in PR #1 (merged).

## Systemic recommendations

- **Cache keys and shapes drifted between screens** (BUG-022, BUG-023, BUG-024, BUG-025): define each query once with a shared `queryOptions` helper per resource, key user data by user, and clear the cache on any user change.
- **Security switched off by default or left to each route** (BUG-004, BUG-008, BUG-014): make ownership a shared helper every cart and favorites route calls, enforce auth with no environment switch, and add a cross-user test for each data route.
- **Client and server disagree on the request contract** (BUG-002, BUG-013, BUG-026, BUG-034): one contract test that drives the real web client against the in-process API for every endpoint, including DELETE and the error shapes.
- **CI hid its own failures** (BUG-001, BUG-035): pin Node in one place that matches the dependencies' engines, and add a lint script to the web and API apps, since `pnpm lint` checks nothing in either today.

## How AI was used

| Role | Runs | Models |
|---|---|---|
| Lead | 1 | Opus |
| Test runner | 13 | – |
| Reviewer | 24 | Opus, Sonnet |
| Fixer | 20 | – |
| Test setup | 1 | – |
| QA explorer | 2 | – |
| Bug hunter | 3 | – |
| Mapper | 3 | – |

Reviews: 22 approved, 2 sent back for changes. The guard refused 8 command(s).
Gates (plain scripts, no AI): the red-to-green proof before any PR, the guard on every command, the risk tier on every PR, checkpoints on merged main. Every merge was approved by the human by PR number.

## Where the time went

- Kickoff: 8 min of 8
- Sweep: 6 min of 10
- Triage: 4 min of 5
- Fix: 46 min of 45
- Verify: 1 min of 5
- Report: 0 min of 8
