# Bug list

## Ground rules
- CI Node version: bump to Node 24 approved by the human (BUG-035)
<!-- The human's answers to the opening questions, one line each. Read before asking again. -->
- Test setup (Playwright, Stryker, fast-check): standard, its own PR (not asked)
- Test accounts: none seeded; the user store starts empty (apps/api/src/db.ts:15, only personas are seeded at apps/api/src/db.ts:319). Sign-in is the app's own register/login form (POST /auth/register, /auth/login) with a JWT kept in localStorage `auth_token` (apps/web/src/lib/api.ts:14). Users live in memory and vanish on API restart. Asked the interviewer.
- CI: none in the repo (no .github); evidence must be local
- Existing tests may be wrong: ? (there are no tests)
- Merging: via /debug-kit:merge <n>

One list for the whole session. Ranked: auth/security › money › data › broken flow › UX.
Status: `candidate → confirmed → queued → in-progress → proven → merged`, or `wont-fix (reason)`.
Rows under the stop line say `queued (below the line)`: logged, fixed only if the human says so.
A `candidate` row is a **lead** (the code looks wrong); `confirmed` means it was made to happen.
Found: where the row came from: `kickoff`, a sweep probe (`browser`, `sign-in`, `contract`,
`edge`, `history`), `review`, `checkpoint`, or one
of these when it's tied to one of our own merged fixes (the board counts them apart):
`regression #<n>` (our fix broke something that worked), `follow-up #<n>` (rare: a correct fix needs a
companion change that is itself high or critical; docs and old data are finished in place, with no row), `exposed by #<n>` (it was already there).
Owner: `fixer <agent id>` while a fixer has it, so findings can go back to the same agent.

| ID | Sev | Area | Symptom | Root cause (file:line) | Test | PR | Owner | Found | Status |
|---|---|---|---|---|---|---|---|---|---|
| BUG-035 | medium | ci | Main's CI is red: the check job runs Node 20, but jsdom 31 and vitest 5 need Node 22 or newer, so the first web component test crashes the vitest worker at start | .github/workflows/ci.yml:14 (also :28) | CI only: no proof applies (PR's own check and e2e pass on Node 24) | [#20](https://github.com/patch321/interview-built-by-a-clanker/pull/20) | fixer a63cc83 | regression #1 | merged |
| BUG-004 | critical | api | Any signed-in user can delete another user's cart line: DELETE /cart/:itemId checks existence but not ownership (PUT does check at cart.ts:64; ids are sequential cart-N) | apps/api/src/routes/cart.ts:77 | apps/api/src/routes/cart.ownership.test.ts | [#17](https://github.com/patch321/interview-built-by-a-clanker/pull/17) | fixer ac1a972 | kickoff | merged |
| BUG-014 | critical | api/auth | Passwords use an unsalted 32-bit string hash, so different passwords collide ("Aaaaaa" and "BBaaaa" both log in) | apps/api/src/routes/auth.ts:8 | apps/api/src/routes/auth.password.test.ts | [#4](https://github.com/patch321/interview-built-by-a-clanker/pull/4) | fixer a04ce7a | kickoff | merged |
| BUG-012 | critical | web/auth | Sign out clears React state but leaves the token in localStorage, so a reload signs the user back in | apps/web/src/lib/auth.tsx:55 | apps/web/src/lib/auth.logout.test.tsx | [#6](https://github.com/patch321/interview-built-by-a-clanker/pull/6) | fixer a09d4a1 | kickoff | merged |
| BUG-025 | critical | web | Sign out doesn't clear the query cache, so the next user sees the previous user's cart and favorites for up to 60s | apps/web/src/lib/auth.tsx:55 (queryClient at apps/web/src/lib/queryClient.ts:3) | apps/web/src/lib/auth.cache.test.tsx | [#18](https://github.com/patch321/interview-built-by-a-clanker/pull/18) | fixer a61858a | kickoff | merged |
| BUG-008 | high | api/auth | Auth middleware skips JWT verification unless ENFORCE_AUTH is set (nothing sets it), so request.user stays null and cart, favorites, checkout and /auth/me throw | apps/api/src/middleware/auth.ts:9 | apps/api/src/middleware/auth.test.ts | [#5](https://github.com/patch321/interview-built-by-a-clanker/pull/5) | fixer a6a6ed9 | kickoff | merged |
| BUG-002 | high | api | CORS allow-list has GET, POST, PUT, OPTIONS but no DELETE, so browser deletes (remove from cart, unfavorite) may fail preflight | apps/api/src/index.ts:15 | apps/api/src/cors.test.ts | [#7](https://github.com/patch321/interview-built-by-a-clanker/pull/7) | fixer a837e73 | kickoff | merged |
| BUG-034 | high | web | Remove from cart and unfavorite still fail after CORS allows DELETE: the client sends `Content-Type: application/json` with no body and Fastify answers 400 FST_ERR_CTP_EMPTY_JSON_BODY | apps/web/src/lib/api.ts:22 | apps/web/src/lib/api.test.ts | [#16](https://github.com/patch321/interview-built-by-a-clanker/pull/16) | fixer a28fdbd | review | merged |
| BUG-011 | high | web | Persona cards show the price times 100 ($4999.00 for a $49.99 persona) | apps/web/src/components/PersonaCard.tsx:63 | apps/web/src/components/PersonaCard.test.tsx | [#8](https://github.com/patch321/interview-built-by-a-clanker/pull/8) | fixer a1df990 | kickoff | merged |
| BUG-023 | high | web | Browse query key is ["personas"] with no search params, so changing search, filters or sort within the 60s stale time shows the old results | apps/web/src/routes/index.tsx:43 | apps/web/src/routes/index.browse.test.tsx | [#12](https://github.com/patch321/interview-built-by-a-clanker/pull/12) | fixer add5833 | kickoff | merged |
| BUG-021 | high | web | Heart toggle on the persona page is inverted: when not favorited it sends DELETE, when favorited it sends POST | apps/web/src/routes/personas/$personaId.tsx:43 | apps/web/src/personaFavorite.test.tsx | [#9](https://github.com/patch321/interview-built-by-a-clanker/pull/9) | fixer a9907c4 | kickoff | merged |
| BUG-022 | high | web | Query key ["favorites"] caches two shapes (id array on the persona page, {favorites: Persona[]} on the favorites page), so visiting one then the other crashes `.includes` or shows an empty list | apps/web/src/routes/personas/$personaId.tsx:23 (also apps/web/src/routes/favorites.tsx:17) | apps/web/src/favoritesCache.test.tsx | [#22](https://github.com/patch321/interview-built-by-a-clanker/pull/22) | fixer a93601f | kickoff | merged |
| BUG-009 | high | api | Checkout creates the order but never clears the cart (clearForUser has no caller), so a second checkout duplicates the order | apps/api/src/routes/checkout.ts:50 (clearForUser at apps/api/src/db.ts:445) | apps/api/src/routes/checkout.test.ts | [#19](https://github.com/patch321/interview-built-by-a-clanker/pull/19) | fixer a9d98b8 | kickoff | merged |
| BUG-033 | high | api/auth | After the API restarts, a signed-in user's old token resolves to whoever registers next with the same reused id, so Alice's reload shows Bob's account and cart | apps/api/src/routes/auth.ts:31 (counter at apps/api/src/routes/auth.ts:6; tokens never expire, BUG-015) | | | | exposed by #5 | candidate |
| BUG-036 | high | web | Clicking plus twice quickly on a cart line saves 2 instead of 3: each click sends the absolute quantity from the last render, with no pending state or optimistic update | apps/web/src/routes/cart.tsx:93 (button at apps/web/src/components/CartItem.tsx:51) | apps/web/src/components/CartItem.rapidplus.test.tsx | [#21](https://github.com/patch321/interview-built-by-a-clanker/pull/21) | fixer aa7a63f | review | merged |
| BUG-024 | medium | web | Cart badge never updates after add, remove, quantity change or checkout: it uses key ["cart-count"] and every mutation invalidates only ["cart"] | apps/web/src/routes/__root.tsx:16 | apps/web/src/routes/__root.cartbadge.test.tsx | [#10](https://github.com/patch321/interview-built-by-a-clanker/pull/10) | fixer a915175 | kickoff | merged |
| BUG-013 | medium | api/auth | Login response omits username (register and the shared User type include it), so the header shows a blank name after login | apps/api/src/routes/auth.ts:62 | apps/api/src/routes/auth.login.test.ts | [#14](https://github.com/patch321/interview-built-by-a-clanker/pull/14) | fixer ad2e8a0 | kickoff | merged |
| BUG-026 | medium | web | Validation errors come back as an object and the client puts it in Error.message, so forms can show "[object Object]" | apps/web/src/lib/api.ts:40 (object from apps/api/src/routes/cart.ts:40, apps/api/src/routes/auth.ts:22) | apps/web/src/lib/api.test.ts | [#11](https://github.com/patch321/interview-built-by-a-clanker/pull/11) | fixer a9bb625 | kickoff | merged |
| BUG-016 | medium | web | Cart minus button has no floor at 1, so it sends quantity 0 and gets a 400 | apps/web/src/components/CartItem.tsx:41 | apps/web/src/components/CartItem.test.tsx | [#13](https://github.com/patch321/interview-built-by-a-clanker/pull/13) | fixer a5daba3 | kickoff | merged |
| BUG-010 | medium | api | Min-price filter keeps personas cheaper than the minimum (uses `<=`) | apps/api/src/db.ts:365 | apps/api/src/db.price-filter.test.ts | [#15](https://github.com/patch321/interview-built-by-a-clanker/pull/15) | fixer a97cb65 | kickoff | merged |
| BUG-001 | low | web | Web typecheck fails (baseline): TS4023, route tree exports IndexRoute using an unexported `SearchParams` | apps/web/src/routeTree.gen.ts:45 (type lives in apps/web/src/routes/index.tsx) | typecheck (type-only fix) | [#3](https://github.com/patch321/interview-built-by-a-clanker/pull/3) | fixer abd3b70 | kickoff | merged |
| BUG-020 | medium | api/auth | Email lookup is case-sensitive and usernames aren't unique | apps/api/src/db.ts:397 | | | | kickoff | queued (below the line) |
| BUG-015 | medium | api/auth | JWT secret is hardcoded and tokens never expire | apps/api/src/index.ts:17 (also apps/api/src/routes/auth.ts:39, :61) | | | | kickoff | queued (below the line) |
| BUG-031 | low | web | Cart quantity and remove mutations have no onError, so a failed update does nothing silently | apps/web/src/routes/cart.tsx:23 | | | | kickoff | queued (below the line) |
| BUG-027 | low | web | Browse page has no error branch: a failed request shows "No personas found" | apps/web/src/routes/index.tsx:42 | | | | kickoff | queued (below the line) |
| BUG-032 | low | web | Cart and favorites pages show "Your cart is empty" and "You haven't favorited any personas yet" when the server returns an error | apps/web/src/routes/cart.tsx:13 (also apps/web/src/routes/favorites.tsx:13) | | | | browser | queued (below the line) |
| BUG-019 | low | api | Persona search parses the query string raw (personaFilterSchema is never applied), so minPrice=abc becomes NaN and returns nothing | apps/api/src/routes/personas.ts:11 | | | | kickoff | queued (below the line) |
| BUG-017 | low | shared | Cart quantity schemas have no upper bound | packages/shared/src/schemas/cart.ts:15 | | | | kickoff | queued (below the line) |
| BUG-018 | low | api | POST /favorites with no body throws (500 instead of 400) | apps/api/src/routes/favorites.ts:26 | | | | kickoff | queued (below the line) |
| BUG-029 | low | web | Persona page fetches /favorites with no `enabled` guard, so anonymous visitors fire an authed request | apps/web/src/routes/personas/$personaId.tsx:22 | | | | kickoff | queued (below the line) |
| BUG-030 | low | web | Every StarRating uses the same SVG gradient id "half", so half-star fills on a page all take the first card's gradient | apps/web/src/components/StarRating.tsx:23 | | | | kickoff | queued (below the line) |
| BUG-028 | low | web/auth | AuthProvider never gates on isLoading, so a hard refresh on cart, checkout or favorites flashes "Sign in to…" | apps/web/src/lib/auth.tsx:27 | | | | kickoff | queued (below the line) |
| BUG-007 | low | shared | Apps import @acme/shared from built dist/, so a source fix in shared does nothing until shared is rebuilt; `turbo dev` has no dependsOn and shared has no watch (stale-build trap) | packages/shared/package.json:6 (also turbo.json:8) | | | | kickoff | queued (below the line) |
| BUG-003 | | api | Scan saw no endpoint for PUT /cart/:id | apps/api/src/routes/cart.ts:54 | | | | kickoff | wont-fix (scan miss: endpoint exists, generic `app.put<...>(` form) |
| BUG-005 | | api | Scan saw no endpoint for DELETE /favorites/:id | apps/api/src/routes/favorites.ts:41 | | | | kickoff | wont-fix (scan miss: endpoint exists, generic `app.delete<...>(` form) |
| BUG-006 | | api | Scan saw no endpoint for GET /personas/:id | apps/api/src/routes/personas.ts:19 | | | | kickoff | wont-fix (scan miss: endpoint exists, generic `app.get<...>(` form) |

## Plan
<!-- Triage fills this: the files each fix will touch, and what it waits for. Two rows that share
a file run one after the other. The board draws the queue from it. -->
Stop line: after BUG-001. Above it: every critical and high bug, the mediums a user would plainly notice, the one-line price-filter fix, and the type error that keeps CI red.
| Bug | Files | Waits for |
|---|---|---|
| BUG-035 | .github/workflows/ci.yml | |
| BUG-004 | apps/api/src/routes/cart.ts | BUG-008 |
| BUG-014 | apps/api/src/routes/auth.ts | |
| BUG-012 | apps/web/src/lib/auth.tsx | |
| BUG-025 | apps/web/src/lib/auth.tsx, apps/web/src/lib/queryClient.ts | BUG-012 |
| BUG-008 | apps/api/src/middleware/auth.ts | |
| BUG-002 | apps/api/src/index.ts | |
| BUG-011 | apps/web/src/components/PersonaCard.tsx | |
| BUG-023 | apps/web/src/routes/index.tsx | BUG-001 |
| BUG-021 | apps/web/src/routes/personas/$personaId.tsx | |
| BUG-022 | apps/web/src/routes/personas/$personaId.tsx, apps/web/src/routes/favorites.tsx | BUG-021 |
| BUG-009 | apps/api/src/routes/checkout.ts | BUG-008 |
| BUG-024 | apps/web/src/routes/__root.tsx | |
| BUG-013 | apps/api/src/routes/auth.ts | BUG-014 |
| BUG-033 | apps/api/src/routes/auth.ts | BUG-014, BUG-013 |
| BUG-036 | apps/web/src/routes/cart.tsx, apps/web/src/components/CartItem.tsx | BUG-016 |
| BUG-026 | apps/web/src/lib/api.ts | |
| BUG-034 | apps/web/src/lib/api.ts | BUG-026 |
| BUG-016 | apps/web/src/components/CartItem.tsx | |
| BUG-010 | apps/api/src/db.ts | |
| BUG-001 | apps/web/src/routes/index.tsx | |

## Hardening notes
<!-- Found during fixing but below the bar for a bug row (not reproduced, or low): one line each.
Reported, not counted as bugs. -->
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

## Notes per bug

### BUG-001
- **Found by:** baseline
- **Repro:** `pnpm typecheck` → `src/routeTree.gen.ts(45,7): error TS4023 ... 'SearchParams' ... cannot be named`
- **Evidence:** baseline at 325f5e5; build passes, typecheck fails in @acme/web only. History probe: `cd apps/web && npx tsc --noEmit` reports exactly this one error; `interface SearchParams` at apps/web/src/routes/index.tsx:9 is not exported but is the return type of validateSearch at :19.
- **Root cause:**
- **Fix:**

### BUG-007
- **Found by:** kickoff; confirmed by history probe
- **Evidence:** packages/shared/package.json:6-10 exports dist only; turbo.json `dev` has no dependsOn; shared has no watch script. Today's dist matches a fresh build of src (nothing stale now). Hazard: a fix in packages/shared/src does nothing until `pnpm --filter @acme/shared build`.

### BUG-010
- **Found by:** kickoff; confirmed by edge probe
- **Repro:** GET /personas?minPrice=60 → 9 personas priced 34.99–59.99; minPrice=60&maxPrice=60 → same 9; minPrice=100&maxPrice=50 → 5 (should be empty)
- **Root cause:** apps/api/src/db.ts:365 uses `p.price <= filters.minPrice`

### BUG-014
- **Found by:** kickoff; confirmed by edge probe
- **Repro:** simpleHash("Aaaaaa") === simpleHash("BBaaaa") === 1953462400 (Java String.hashCode, 32-bit, unsalted); register with one, log in with the other.
- **Root cause:** apps/api/src/routes/auth.ts:8-16, compared at :57

### BUG-030
- **Edge probe (likely, not seen):** every partial star defines `<linearGradient id="half">` (StarRating.tsx:23) and references `url(#half)` (:17); the first one in the document wins. Seed ratings 4.1–4.9 so every card has a partial star. Browser walk owns it.

### BUG-002
- **Found by:** kickoff; confirmed by contract probe
- **Repro:** OPTIONS /cart/x with `Origin: http://localhost:5173` and `Access-Control-Request-Method: DELETE` → `access-control-allow-methods: GET, POST, PUT, OPTIONS`; the browser blocks Remove from cart and unfavorite.

### BUG-008
- **Found by:** kickoff; confirmed by contract probe
- **Repro:** POST /favorites → 500 `Cannot destructure property 'id' of 'request.user' as it is null` (ENFORCE_AUTH unset, middleware returns before jwtVerify). Hides every protected route's real behaviour.
- **Sign-in probe:** GET /auth/me with a valid token → 500 `Cannot read properties of null (reading 'id')`; GET /cart and /favorites → 500 with no token, a garbage token or a valid one. In the browser the user is signed in after login but any reload shows them signed out. Merged: a missing or bad token gives 500 with the raw JS error instead of 401 (same cause).

### BUG-017
- **Contract probe, not reproduced:** read the schema only (no `.max()` at packages/shared/src/schemas/cart.ts:15, :21); POST /cart 500s on BUG-008 before validation. Retry after BUG-008.

### BUG-018
- **Contract probe, not reproduced:** POST /favorites with no body → 500, but from BUG-008 (line 25) before line 26 runs. Retry after BUG-008.

### BUG-019
- **Found by:** kickoff; confirmed by contract probe
- **Repro:** GET /personas?minPrice=abc → 200 `[]` (Number("abc") = NaN filters everything; personaFilterSchema never applied).

### BUG-026
- **Found by:** kickoff; confirmed by contract probe
- **Repro:** POST /auth/login `{"email":"bad"}` → 400 `{"error":{"formErrors":[],"fieldErrors":{...}}}`; the client (apps/web/src/lib/api.ts:40) makes that object the Error message, which login.tsx:33, register.tsx:35 and checkout.tsx:173 render.

### BUG-004
- **Sign-in probe, not reproduced:** blocked by BUG-008 (B's DELETE /cart/:id 500s before the handler body). Retry after BUG-008.

### BUG-012
- **Found by:** kickoff; confirmed by sign-in probe
- **Repro:** sign in as A, click Sign out → `localStorage.auth_token` still set; page stays on `/`. Reload shows signed out only because BUG-008 makes /auth/me 500; once that's fixed the reload signs A back in.

### BUG-013
- **Found by:** kickoff; confirmed by sign-in probe
- **Repro:** POST /auth/login → `{"token":…,"user":{"id":"user-1","email":"kit-a@example.test"}}`, no username (register includes it); nav shows no name after login.

### BUG-015
- **Found by:** kickoff; confirmed by sign-in probe
- **Repro:** decoded JWT payload `{"id":"user-1","email":"kit-a@example.test","iat":…}`: no `exp`. Secret hardcoded (read, not forged).

### BUG-020
- **Found by:** kickoff; confirmed by sign-in probe
- **Repro:** login with "KIT-A@Example.test" → 401; register "KIT-A@example.test" → 201, a second account; register username "kita" again with another email → 201.

### BUG-025
- **Sign-in probe, not reproduced:** cart and favorites queries never succeed (BUG-008), so nothing is cached to leak. Retry after BUG-008.

### BUG-028
- **Sign-in probe, not reproduced:** signed-out /cart shows the prompt correctly; the signed-in reload flash can't be seen while BUG-008 drops the session on reload.

### BUG-029
- **Found by:** kickoff; confirmed by sign-in probe
- **Repro:** anonymous (localStorage cleared), open /personas/p-002 → GET /favorites fires twice, 500 each.

### BUG-011
- **Found by:** kickoff; confirmed by browser probe
- **Repro:** browse page: Refactor Rex `$4999.00/mo` vs API `price: 49.99`; Compliance Carl `$9999.00` vs 99.99; all 15 cards. Detail page shows `$49.99`.

### BUG-021
- **Found by:** kickoff; confirmed by browser probe
- **Repro:** signed in, /personas/p-001, not favorited, first heart click → `DELETE /favorites/p-001` (should be POST).

### BUG-023
- **Found by:** kickoff; confirmed by browser probe
- **Repro:** browse, click Security → URL becomes `?specialty=Security`, still 15 cards, no new /personas request; reloading that URL shows the correct 2.

### BUG-027
- **Found by:** kickoff; confirmed by browser probe
- **Repro:** network offline → browse shows "No personas found matching your criteria" instead of an error.

### BUG-030
- **Found by:** kickoff; confirmed by browser probe
- **Repro:** browse page has 15 `linearGradient` elements, all `id="half"`.

### BUG-032
- **Found by:** browser probe
- **Repro:** with GET /cart and GET /favorites returning 500, /cart shows "Your cart is empty" and /favorites shows "You haven't favorited any personas yet." No error state.

### BUG-009, BUG-016, BUG-022, BUG-024, BUG-031
- **Browser probe, not reproduced:** cart, favorites and checkout never load or save (BUG-008), so the stepper, remove, badge, checkout and favorites cache could not be exercised. Retry after BUG-008.

### Triage reproductions (in-process, ENFORCE_AUTH=true, fastify inject; script in the session scratchpad)
- BUG-004 confirmed: B `DELETE /cart/cart-1` (A's line) → 200; A's cart is then empty.
- BUG-009 confirmed: checkout → 201 order-1; GET /cart still has the line; a second checkout → 201 order-2 with the same items.
- BUG-017 confirmed: POST /cart quantity 1000000000 → 200.
- BUG-018 confirmed: POST /favorites with no body → 500 `Cannot destructure property 'personaId' of 'request.body' as it is undefined`.
- BUG-016 confirmed: PUT /cart/:id quantity 0 → 400; the minus button at quantity 1 sends exactly that (apps/web/src/components/CartItem.tsx:41, no disabled), and the mutation has no onError (BUG-031), so nothing happens.
- Traced (path read end to end, not run): BUG-022 (persona page caches string[] under ["favorites"], favorites page caches {favorites}; `.includes` on the object throws, `data?.favorites` on the array is empty); BUG-024 (["cart-count"] is never invalidated: every mutation invalidates ["cart"] only); BUG-025 (logout never clears the query cache; ["cart"] and ["favorites"] aren't keyed by user, staleTime 60s); BUG-028 (no page reads AuthProvider's isLoading, so `!user` shows the sign-in prompt until /auth/me answers); BUG-031 (cart mutations have no onError).

### Rulings
- BUG-008: the server checks sign-in tokens only when ENFORCE_AUTH=true and nothing sets it. Ranked as a bug: default is to always verify. Asked: (a) always check, remove the switch (b) keep the switch, default on (c) park.
- BUG-026: no documented error contract; default is to keep the API and make the client read the validation object.

### BUG-033
- **Found by:** review of #5 (BUG-008), exposed by it: before #5 every signed-in route returned 500.
- **Repro (reviewer, in-process):** register Alice (user-1), keep her token, restart the API (tsx watch restarts on every save), register Bob (user-1 again), call /auth/me and /cart with Alice's old token → Bob's profile and cart.
- **Cause:** user ids come from a counter that restarts at user-1 (apps/api/src/routes/auth.ts:6, :31); the JWT secret is fixed and tokens have no exp (BUG-015), so old tokens stay valid.
- **Fix idea:** random ids (crypto.randomUUID); BUG-015 (expiry) would narrow it too.

### BUG-034
- **Found by:** review of #7 (BUG-002)
- **Repro (reviewer, live server with the new CORS options):** DELETE /cart/:id or /favorites/:id with `Content-Type: application/json` and no body → 400 "Body cannot be empty when content-type is set to 'application/json'"; the same DELETE without Content-Type → 200. apps/web/src/lib/api.ts:22-23 always sets Content-Type, and api.delete sends no body. The line stays in the cart and the persona stays favorited; BUG-031 makes the failure silent.
- **Fix idea:** set Content-Type only when there is a body.

### BUG-035
- **Found by:** regression #1 (test setup), surfaced by #8, the first jsdom component test on main.
- **Repro:** main CI at 4e1693c: `check` job, step `pnpm test` → "[vitest-pool]: Failed to start forks worker for test files …/PersonaCard.test.tsx. Caused by: TypeError: Cannot read properties of undefined (reading 'bind')". Locally on Node 24 the same suite passes 8/8. ci.yml pins node-version 20 (lines 14, 28); jsdom 31 needs ^22.22.2 || ^24.15.0 || >=26, vitest 5 needs ^22.12 || ^24 || >=26. Hidden in #1's own CI because typecheck failed first and skipped the test step.
- **Fix idea:** node-version 24 in both jobs (config only). The BUG-021 fixer's edit to ci.yml was refused by its permission check as out of scope, so this waits for the human's OK.

### BUG-036
- **Found by:** review of #13 (BUG-016)
- **Evidence:** traced, not yet reproduced: at quantity 1, two quick clicks on plus both send PUT quantity 2 (cart.tsx:93 computes from the rendered item; CartItem.tsx:51 has no pending guard), so the cart saves 2, not 3, when the PUT and refetch outlast the gap between clicks. The fixer makes it happen first; if it won't, it moves to Hardening notes.
