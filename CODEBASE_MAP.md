# Codebase map

> Every claim cites `file:line`. `UNVERIFIED:` marks what wasn't confirmed in the code.

## Overview

**What this app is**
- Who uses it, and for what: shoppers browse a catalogue of AI "Agentic Personas" and buy monthly subscriptions to them.
- What they do in it: create an account and sign in, browse and filter personas, favorite them, fill a cart, check out.
- How it's built: a React web app talks to a Fastify server that keeps everything in memory, plus a shared package of types and input rules.
- Where a bug would hurt most: sign-in and who-owns-what on the server, money on screen and in the cart, and the search filters.
- Sign-in: the app's own email and password form with a token kept in the browser; no test accounts exist, so we register our own.

- **Packages:** `apps/web` (React 19 SPA, TanStack Router + Query, Tailwind v4, Vite) · `apps/api` (Fastify 5, @fastify/jwt, in-memory Maps) · `packages/shared` (TypeScript types + Zod schemas, consumed from `dist/`)
- **Run:** `pnpm install` · `pnpm build` (builds shared first, turbo.json:3-5) · `pnpm dev` (web :5173 vite.config.ts:15, api :3001 apps/api/src/index.ts:28) · `pnpm typecheck` (fails today in web, BUG-001) · no tests, lint is a no-op (no package defines `lint`)
- **Seed users:** none. Only 15 personas are seeded (apps/api/src/db.ts:31, :319). Users, carts, favorites and orders live in memory and vanish on restart (apps/api/src/db.ts:14-18).

```mermaid
flowchart LR
  subgraph web[apps/web]
    pages[routes/*] --> client[lib/api.ts]
    pages --> authctx[lib/auth.tsx]
  end
  subgraph api[apps/api]
    mw[middleware/auth.ts] --> routes[routes/*]
    routes --> store[(db.ts in-memory Maps)]
  end
  client -->|HTTP + Bearer JWT| mw
  routes -->|Zod schemas, from dist| shared[packages/shared]
  pages -.types only.-> shared
```

## Request flow, end to end
Add to cart, the main money path:
1. `apps/web/src/routes/personas/$personaId.tsx:34` posts `{personaId, quantity: 1}`
2. `apps/web/src/lib/api.ts:50` → `request` adds `Authorization: Bearer <auth_token>` (api.ts:27-29)
3. `apps/api/src/routes/cart.ts:29` preHandler → `apps/api/src/middleware/auth.ts:9` (skips verification unless `ENFORCE_AUTH` is set, BUG-008)
4. `apps/api/src/routes/cart.ts:36` POST /cart → `addToCartSchema` (`packages/shared/src/schemas/cart.ts:13`)
5. `apps/api/src/db.ts:415` `cart.add` merges the same persona into one line
6. `apps/api/src/routes/cart.ts:22` total = Σ price × quantity, rounded to cents at cart.ts:25
7. Web invalidates `["cart"]` only, so the top-bar badge (`["cart-count"]`, `apps/web/src/routes/__root.tsx:16`) stays stale (BUG-024)

All seven user flows with every hop are in `.git/debug-kit/map.json` and on the sidecar `/map`.

## Auth and session lifecycle
- **Register:** `apps/web/src/routes/register.tsx:26` → `apps/api/src/routes/auth.ts:19` → `registerSchema` → 409 on duplicate email (auth.ts:27-29) → `simpleHash` (auth.ts:8, unsalted 32-bit, BUG-014) → `db.users.create` (db.ts:400) → JWT `{id,email}` with no expiry (auth.ts:39, BUG-015).
- **Sign in:** `apps/web/src/routes/login.tsx:25` → `apps/api/src/routes/auth.ts:48` → returns `{token, user:{id,email}}` without username (auth.ts:62-65, BUG-013) → `login()` writes localStorage `auth_token` (apps/web/src/lib/auth.tsx:49-53).
- **Carrying it:** `apps/web/src/lib/api.ts:14` reads the token; `:28` sends it as Bearer.
- **Checking it:** `apps/api/src/middleware/auth.ts:5` `authenticate`; verification runs only when `ENFORCE_AUTH` is set (auth.ts:3, :9), which nothing sets, so `request.user` stays null and protected handlers throw (BUG-008). Ownership: PUT /cart checks it (cart.ts:64), DELETE /cart does not (cart.ts:77, BUG-004).
- **Restore on reload:** `apps/web/src/lib/auth.tsx:29-47` calls `/auth/me` (apps/api/src/routes/auth.ts:70); a 401 removes the token (auth.tsx:42). No `isLoading` gate (BUG-028).
- **Sign out:** client only, `apps/web/src/lib/auth.tsx:55` clears state but not localStorage or the query cache (BUG-012, BUG-025). No server logout or revocation.
- **Secret:** hardcoded at `apps/api/src/index.ts:17`.

## Money, quantities and dates
- Server cart total: `apps/api/src/routes/cart.ts:22` (Σ price × qty), `:25` round to cents.
- Server order total: `apps/api/src/routes/checkout.ts:37`, `:44` round; prices from the server catalogue, not the client.
- Checkout never clears the cart (`apps/api/src/routes/checkout.ts:50`; `clearForUser` at db.ts:445 has no caller, BUG-009).
- Web shows `$` + `toFixed(2)`: CartItem.tsx:35, :59; cart.tsx:113, :121; checkout.tsx:61, :113, :120; $personaId.tsx:125. PersonaCard.tsx:63 multiplies by 100 (BUG-011).
- Quantities: shared `int().min(1)`, no max (`packages/shared/src/schemas/cart.ts:15`, :20). Minus button has no floor (CartItem.tsx:41, BUG-016).
- Price filter: `apps/api/src/routes/personas.ts:11-12` `Number(query.x)` (NaN on junk, BUG-019); `apps/api/src/db.ts:365` minPrice uses `<=` (BUG-010).
- Dates: only `apps/api/src/routes/checkout.ts:47` `new Date().toISOString()` (UTC). None rendered in web.

## Shared code
- `packages/shared/src/index.ts` re-exports `schemas/auth.ts`, `cart.ts`, `order.ts`, `persona.ts`.
- **Apps use `dist/`, not source:** `packages/shared/package.json:6-9` exports `./dist/index.js` and `./dist/index.d.ts`; there are no tsconfig paths or Vite aliases to source. `turbo dev` doesn't build shared first (turbo.json:8) and shared has no watch script, so a fix in shared needs `pnpm --filter @acme/shared build` (BUG-007).
- API imports runtime schemas (registerSchema, loginSchema, addToCartSchema, updateCartItemSchema, checkoutSchema); web imports types only.
- Unused exports: `personaFilterSchema` (persona.ts:41), `orderSchema`, `cartItemSchema`, `PersonaSpecialty`, `PersonaTier`.

## Config and env contract
- Only env read: `ENFORCE_AUTH` (`apps/api/src/middleware/auth.ts:3`), unset anywhere in the repo. No `.env.example`.
- Hardcoded: API base `http://localhost:3001` (apps/web/src/lib/api.ts:1), CORS origin `http://localhost:5173` and methods GET/POST/PUT/OPTIONS with no DELETE (apps/api/src/index.ts:13, :15, BUG-002), JWT secret (index.ts:17), API binds 0.0.0.0:3001 (index.ts:28).
- Query cache: staleTime 60s, retry 1, no refetch on focus (apps/web/src/lib/queryClient.ts:6-8).

## Tests
- None in any package; no runner installed. Baseline: install, build, lint PASS; tests SKIPPED; typecheck FAIL in web (TS4023 at apps/web/src/routeTree.gen.ts:45, BUG-001).
- No CI in the repo (no `.github`), so all evidence is local.

<!-- Mapper sections go below -->

## web (apps/web)
**Purpose:** React 19 SPA storefront for browsing, favoriting, cart and checkout of AI personas, talking to the Fastify API at localhost:3001 with a Bearer JWT.

**Entry points:**
- apps/web/src/main.tsx:10-14 createRouter(routeTree, context queryClient); :22-30 render QueryClientProvider > AuthProvider > RouterProvider
- apps/web/src/routes/__root.tsx:7-9 createRootRoute (RootLayout: nav, cart badge, Outlet)
- apps/web/vite.config.ts:7-17 Vite + TanStack Router plugin + Tailwind; dev server port 5173 (:14-16)

**How it's run and tested:** apps/web/package.json scripts: `dev` (vite), `build` (vite build), `typecheck` (tsc --noEmit), `clean`. No test runner, no test files, no test script in web package.json. Typecheck currently fails: apps/web/.turbo/turbo-typecheck.log shows TS4023 at src/routeTree.gen.ts(45,7) because `interface SearchParams` (routes/index.tsx:9) is not exported but is the return type of `validateSearch` (routes/index.tsx:19).

**Key flows** (web side; API route in brackets):
- Session restore (page load): main.tsx:10 → auth.tsx:22-27 AuthProvider (token from localStorage) → auth.tsx:29-47 effect → api.ts:17-45 request (Bearer at api.ts:27-29) → GET /auth/me [apps/api/src/routes/auth.ts:70]
- Sign in: routes/login.tsx:19-40 handleSubmit → api.ts:50 post /auth/login [auth.ts:48] → auth.tsx:49-53 login() (localStorage set, setUser(response.user)) → login.tsx:30 navigate "/" → auth.tsx:29 effect refetches /auth/me
- Sign up: routes/register.tsx:20-42 handleSubmit → POST /auth/register [auth.ts:19] → auth.tsx:49-53 login() → register.tsx:32 navigate "/"
- Sign out: routes/__root.tsx:83-87 onClick → auth.tsx:55-58 logout() (state only) → __root.tsx:86 navigate "/"
- Browse / search / filter / sort: routes/index.tsx:18-28 validateSearch (URL = filter state) → BrowsePage index.tsx:30-40 builds query string → useQuery index.tsx:42-48 → api.ts:47 get /personas?… [apps/api/src/routes/personas.ts:5, db.ts search]. Search box: components/SearchBar.tsx:15-22 (300ms debounce) → index.tsx:50-63 updateSearch (strips empty keys) → navigate. Filters: components/FilterPanel.tsx:44-45 (specialty toggle), :65 (tier toggle), :80-86 (sort select) → index.tsx:83-90 → updateSearch. Clear: index.tsx:113 navigate search {}; SearchBar.tsx:47-52.
- Persona detail view: routes/personas/$personaId.tsx:13-20 useQuery ["persona",id] → api.ts get /personas/:id [personas.ts:19]; also useQuery ["favorites"] :22-28 → GET /favorites (no `enabled`, so runs for anonymous users)
- Add to cart: personas/$personaId.tsx:32-38 addToCart → api.ts post /cart {personaId,quantity:1} [apps/api/src/routes/cart.ts:36] → invalidate ["cart"] only (:36)
- Toggle favorite: personas/$personaId.tsx:40-48 toggleFavorite → DELETE /favorites/:id or POST /favorites [favorites.ts:41, :24] → invalidate ["favorites"] (:46)
- View cart: routes/cart.tsx:13-21 useQuery ["cart"] (enabled only if user) → GET /cart [cart.ts:31] → components/CartItem.tsx:10-67 rows
- Change quantity: CartItem.tsx:41,50 → cart.tsx:23-29 updateQuantity → PUT /cart/:itemId [cart.ts:54] → invalidate ["cart"]
- Remove from cart: CartItem.tsx:62 → cart.tsx:31-36 removeItem → DELETE /cart/:itemId [cart.ts:73] → invalidate ["cart"]
- Checkout: cart.tsx:124-129 navigate /checkout → routes/checkout.tsx:13-32 (useQuery ["cart"] :20-24; mutation POST /checkout {name,email} [apps/api/src/routes/checkout.ts:9]; onSuccess setOrder + invalidate ["cart"] :28-31) → confirmation view checkout.tsx:50-75
- Favorites page: routes/favorites.tsx:13-28 useQuery ["favorites"] → GET /favorites [favorites.ts:9]; remove: favorites.tsx:22-28,82-85 → DELETE /favorites/:id → invalidate ["favorites"]
- Cart badge: __root.tsx:15-21 useQuery ["cart-count"] → GET /cart; count sum at :21, badge :73-77
- Register/login error display: login.tsx:31-36, register.tsx:33-38 (ApiError.message) → shown :86 / :108

**Where state lives:**
- localStorage "auth_token": api.ts:14 (read), auth.tsx:25 (init), :42 (removed on 401 only), :50 (set on login). Never removed on logout.
- AuthProvider React state: user, token, isLoading (auth.tsx:23-27), exposed via useAuth (auth.tsx:67-71)
- TanStack Query cache (queryClient.ts:3-11, never cleared): ["personas"] index.tsx:43, ["persona", id] $personaId.tsx:18, ["favorites"] $personaId.tsx:23 and favorites.tsx:17, ["cart"] cart.tsx:18 and checkout.tsx:21, ["cart-count"] __root.tsx:16
- URL search params = browse filter state (index.tsx:18-28)
- Component state: SearchBar local (SearchBar.tsx:9), checkout name/email/order (checkout.tsx:16-18), login/register form state

**Money, quantities, dates:**
- No dates are computed or rendered in web (no Date/Intl/toLocale in apps/web/src).
- Prices shown with `$` + toFixed(2), no currency or locale: CartItem.tsx:35 (unit/mo), CartItem.tsx:59 (price*quantity), cart.tsx:113 (line), cart.tsx:121 (total from server cart.total), checkout.tsx:61 (order.total), checkout.tsx:113 (line), checkout.tsx:120 (total), personas/$personaId.tsx:125 (price), PersonaCard.tsx:63 (price*100 - see smell 1).
- Totals are not recomputed client-side; cart total is server-side (apps/api/src/routes/cart.ts:22,25 rounds to cents). Line subtotals are recomputed client-side in 3 places (CartItem.tsx:59, cart.tsx:113, checkout.tsx:113), so they only sum to the total if the server does the same.
- Ratings: StarRating.tsx:12 partial-fill math, :39 rating.toFixed(1); half-star gradient uses the constant id "half" (StarRating.tsx:23).
- Price filter URL params parsed with Number (index.tsx:23-24) and re-stringified (index.tsx:38-39). No price UI exists in FilterPanel.
- Tier colour map duplicated: PersonaCard.tsx:5-9 and personas/$personaId.tsx:73-77.

**Imports from / exported to other packages:**
- Imports only TYPES from @acme/shared (e.g. __root.tsx:5, auth.tsx:9, cart.tsx:7). No runtime import. Types resolve to packages/shared/dist/index.d.ts via packages/shared/package.json exports (types), so a stale shared build means stale web types.
- Talks to apps/api only over HTTP via lib/api.ts. Exports nothing (SPA).

**Config and env:**
- API base hardcoded: lib/api.ts:1 `http://localhost:3001`. No import.meta.env used anywhere in apps/web/src.
- JWT storage key: "auth_token" (api.ts:14, auth.tsx:25,42,50).
- QueryClient defaults: staleTime 60s (queryClient.ts:6), retry 1 (:7), refetchOnWindowFocus false (:8). Router defaultPreloadStaleTime 0 (main.tsx:13).
- Vite: port 5173 (vite.config.ts:15), alias `~` → src (:9-13), TanStack plugin quoteStyle double (:8).
- tsconfig extends ../../tsconfig.base.json; paths ~/* (apps/web/tsconfig.json:9-11).
- API CORS origin only http://localhost:5173 (apps/api/src/index.ts:13) and methods list (:15) — cross-area, see smell 3.

**Tests:** none in apps/web. Nothing covers auth, cart math, filters, or the favorites flow.

**Smells worth a look:**
1. apps/web/src/components/PersonaCard.tsx:63 `${(persona.price * 100).toFixed(2)}` — every browse and favorites card shows the price times 100 (49.99 renders as $4999.00), while the detail page (personas/$personaId.tsx:125) shows $49.99. Wrong money on the main listing. confirm: `git grep -n "price \* 100" -- apps/web/src`
2. apps/web/src/routes/personas/$personaId.tsx:41-44 — mutation is inverted: when NOT favorited it calls DELETE, when favorited it POSTs. Heart toggle does the opposite of what the icon shows. confirm: `git grep -n "isFavorited" -- apps/web/src/routes/personas`
3. apps/api/src/index.ts:15 — CORS `methods` is ["GET","POST","PUT","OPTIONS"], no DELETE, but web calls DELETE at routes/cart.tsx:32, routes/favorites.tsx:24, routes/personas/$personaId.tsx:43. Browser preflight should reject, so Remove from cart, Remove favorite and unfavorite on detail all fail in-browser. Cross-area (API). confirm: `curl -si -X OPTIONS http://localhost:3001/cart/x -H 'Origin: http://localhost:5173' -H 'Access-Control-Request-Method: DELETE'` and check Access-Control-Allow-Methods
4. Query key ["favorites"] is used for two different shapes: personas/$personaId.tsx:22-28 caches an array of ids, routes/favorites.tsx:16-18 caches `{favorites: Persona[]}`. Whichever loads first in the 60s staleTime breaks the other: detail page calls `.includes` on the object (personas/$personaId.tsx:30, TypeError), or the favorites page reads `data?.favorites` from an id array (favorites.tsx:59) and shows the empty state. confirm: open /favorites, then a persona detail within 60s, and watch the console
5. routes/index.tsx:43 queryKey is ["personas"] with no search params, while queryString (index.tsx:34-40) is captured in the closure. Changing q, specialty, tier, sort or price inside the 60s staleTime should not trigger a new fetch, so results look unfiltered (UNVERIFIED in browser). Also index.tsx:42 has no error branch: a failed request yields data=undefined, default [] and the "No personas found" empty state (index.tsx:107). Related API bug: apps/api/src/db.ts:365 minPrice uses `<=` so the minimum-price filter returns cheaper items. confirm: `git grep -n '"personas"' -- apps/web/src/routes/index.tsx` and `sed -n 365p apps/api/src/db.ts`
6. Logout does not clear the session. __root.tsx:84-87 → auth.tsx:55-58 only sets state; localStorage "auth_token" (set at auth.tsx:50) is never removed, so a reload restores the session via /auth/me (auth.tsx:29-47). The query cache (queryClient.ts:3) is not cleared either, so the next user sees the previous user's ["cart"], ["favorites"] and ["cart-count"] for up to 60s. Also AuthProvider never gates render on isLoading (auth.tsx:27; no consumer reads it), so on hard refresh cart.tsx:38-52, checkout.tsx:34 and favorites.tsx:30 flash "Sign in to …". confirm: `git grep -n "removeItem\|queryClient.clear" -- apps/web/src/lib apps/web/src/routes/__root.tsx`
7. Cart badge never updates after mutations. __root.tsx:16 uses key ["cart-count"], but Add to Cart (personas/$personaId.tsx:36), Remove and quantity change (cart.tsx:27,34) and checkout (checkout.tsx:30) only invalidate ["cart"]. Root layout never remounts, so the badge stays stale until reload. confirm: `git grep -n "cart-count" -- apps/web/src`
8. Cart quantity "-" at 1 sends quantity 0: CartItem.tsx:41 calls onUpdateQuantity(item.quantity - 1) and the button has no `disabled` attribute (:40-45) despite the disabled: classes. Shared schema requires min(1) (packages/shared/src/schemas/cart.ts:21), so PUT returns 400, and cart.tsx:23-29 has no onError, so nothing happens silently. The API's validation error is an object (apps/api/src/routes/cart.ts:40); lib/api.ts:40 puts it into Error.message, so login.tsx:33, register.tsx:35 and checkout.tsx:173 can show "[object Object]". confirm: `git grep -n "min(1)" -- packages/shared/src/schemas/cart.ts`

## api
**Purpose:** Fastify 5 REST API on port 3001 serving the storefront: persona catalogue, register/login with JWT, cart, favorites and checkout, all held in in-memory Maps.

**Entry points:**
- Server start: apps/api/src/index.ts:10 (Fastify), :28 (listen 0.0.0.0:3001), :25 (`GET /health`)
- CORS: apps/api/src/index.ts:12-16 (origin localhost:5173 only, methods GET/POST/PUT/OPTIONS)
- JWT plugin: apps/api/src/index.ts:17 (hardcoded secret)
- Route registration: apps/api/src/index.ts:19-23
- Auth middleware: apps/api/src/middleware/auth.ts:5-18 `authenticate`; :20-22 `registerAuthHook` is never called (grep)

**How it's run and tested:** apps/api/package.json: `dev` = `tsx watch src/index.ts`, `start` = `node dist/index.js`, `build`/`typecheck` = `tsc`. No test script, no test files. Turbo `build` depends on `^build` (turbo.json), so @acme/shared must be built first. Env: none read except `ENFORCE_AUTH` (middleware/auth.ts:3).

**Routes (all cited handlers):**
- `GET /personas` apps/api/src/routes/personas.ts:5, public
- `GET /personas/:id` personas.ts:19, public. Not missing: the graph scan missed it, probably because the route uses a generic `app.get<{...}>(` form (personas.ts:19). Same for the next three.
- `POST /auth/register` apps/api/src/routes/auth.ts:19, public
- `POST /auth/login` auth.ts:48, public
- `GET /auth/me` auth.ts:70, preHandler authenticate
- `GET /cart` cart.ts:31, hook authenticate (cart.ts:29)
- `POST /cart` cart.ts:36, auth hook
- `PUT /cart/:itemId` cart.ts:54, auth hook. Exists; graph scan missed it (generic `app.put<...>` form). Web caller cart.tsx:25.
- `DELETE /cart/:itemId` cart.ts:73, auth hook. Exists; web caller cart.tsx:32.
- `POST /checkout` checkout.ts:9, auth hook (checkout.ts:7)
- `GET /favorites` favorites.ts:9, auth hook (favorites.ts:7)
- `POST /favorites` favorites.ts:24, auth hook
- `DELETE /favorites/:personaId` favorites.ts:41, auth hook. Exists; web callers favorites.tsx:24 and personas/$personaId.tsx:43.

**Key flows:**
- Browse personas: index.tsx:46 → GET /personas → personas.ts:5 → (query parsed by hand, personas.ts:6-14) → db.ts:335 `personas.search` → db.ts:343-389
- View persona: personas/$personaId.tsx:19 → GET /personas/:id → personas.ts:19 → db.ts:332 `personas.getById` → 404 at personas.ts:21-23
- Register: register.tsx:26 → POST /auth/register → auth.ts:19 → registerSchema (shared auth.ts:3-7) → db.ts:397 `users.getByEmail` (409 at auth.ts:27-29) → auth.ts:8 `simpleHash` → db.ts:400 `users.create` → auth.ts:39 `app.jwt.sign` → 201 with {token,user} (auth.ts:45)
- Sign in: login.tsx:25 → POST /auth/login → auth.ts:48 → loginSchema (shared auth.ts:9-12) → db.ts:397 → auth.ts:57 compare `simpleHash` → auth.ts:61 sign → 200 returns {token, user:{id,email}} with no username (auth.ts:62-65); 401 for unknown email or bad password (auth.ts:58)
- Current user: lib/auth.tsx:35 (api call) → GET /auth/me → auth.ts:70 → authenticate (middleware/auth.ts:5) → db.ts:394 `users.getById` → auth.ts:79
- Sign out: no API call; web-only (localStorage, api.ts:14). There is no logout route and no token revocation.
- Add to cart: personas/$personaId.tsx:34 → POST /cart {personaId, quantity:1} → cart.ts:36 → addToCartSchema (shared cart.ts:13-16) → cart.ts:45 persona check → db.ts:415 `cart.add` (merges same persona, db.ts:421) → cart.ts:6 `enrichCartItems` → cart.ts:25 round
- View cart: __root.tsx:17, cart.tsx:19, checkout.tsx:22 → GET /cart → cart.ts:31 → cart.ts:6-26 enrichCartItems → db.ts:407 `cart.getByUserId`
- Update cart quantity: cart.tsx:25 → PUT /cart/:itemId → cart.ts:54 → updateCartItemSchema (shared cart.ts:18-20) → cart.ts:63-66 ownership check → db.ts:435 `cart.update` → enrichCartItems
- Remove from cart: cart.tsx:32 → DELETE /cart/:itemId → cart.ts:73 → db.ts:412 getById → db.ts:442 `cart.remove` → enrichCartItems. No ownership check (cart.ts:77-82).
- Checkout: checkout.tsx:27 → POST /checkout {name,email} → checkout.ts:9 → checkoutSchema (shared order.ts:4-7) → checkout.ts:16-21 filter cart by userId, empty → 400 → checkout.ts:26-38 price from server catalogue, total → checkout.ts:40-50 order built, `db._nextOrderId` (db.ts:484) → db.ts:475 `orders.create` → 201 (checkout.ts:52). Cart is NOT cleared (`clearForUser`, db.ts:445, has zero callers).
- List favorites: favorites.tsx:18, personas/$personaId.tsx:25 → GET /favorites → favorites.ts:9-22 → db.ts:455 not used; reads raw `favorites` Map (db.ts:17) directly
- Favorite a persona: personas/$personaId.tsx:44 → POST /favorites → favorites.ts:24 (no zod; body cast at :26, 400 at :28-30) → db.ts:332 getById → db.ts:458 `favorites.add`
- Unfavorite: personas/$personaId.tsx:43, favorites.tsx:24 → DELETE /favorites/:personaId → favorites.ts:41-51 → db.ts:464 `favorites.remove` (scoped by userId, favorites.ts:45)

**Where state lives:** all in-memory, lost on restart. `personas` Map (db.ts:14, seeded 15 personas db.ts:31-317, seeding db.ts:319-325); `users` Map (db.ts:15, not seeded, so no users until register); `cartItems` Map keyed `cart-N` (db.ts:16, ids db.ts:23-25); `favorites` Map userId to Set (db.ts:17); `orders` Map (db.ts:18, `order-N` db.ts:27-29). Counters: userCounter (auth.ts:6), cartItemCounter/orderCounter (db.ts:20-21). Client token: web localStorage `auth_token` (web lib/api.ts:14), sent as Bearer (api.ts:28).

**Money, quantities, dates:**
- Cart total: cart.ts:22 `total += persona.price * entry.quantity`; cart.ts:25 `Math.round(total*100)/100`
- Checkout total: checkout.ts:37 accumulate, checkout.ts:44 round. Price comes from the server catalogue, not the client (good).
- Order timestamp: checkout.ts:47 `new Date().toISOString()` (server UTC)
- Quantity: shared cart.ts:15 `z.number().int().min(1)` (no max); updateCartItemSchema shared cart.ts:19
- Price filters: personas.ts:11-12 `Number(query.x)`; db.ts:364-370
- Persona price/rating are floats (db.ts:46 etc.); no currency field.

**Imports from / exported to other packages:** imports `@acme/shared` from **dist** (packages/shared/package.json:6-8 exports `./dist/index.js`), so the shared package must be built. Imports zod schemas and types only. Exports nothing. Serves apps/web over HTTP; only http://localhost:5173 may call it (index.ts:13).

**Config and env:** `ENFORCE_AUTH` (middleware/auth.ts:3), default off (unset). Nothing in the repo sets it: no .env, no turbo env, no README mention (git grep). Hardcoded: JWT secret index.ts:17, port 3001 index.ts:28, CORS origin index.ts:13, password hash scheme auth.ts:8-16. No `.env.example`. Dist (apps/api/dist) mirrors src for the bugs below (dist/db.js:316, dist/middleware/auth.js:1).

**Auth, ownership and validation:**
- Identity: `authenticate` (middleware/auth.ts:13-17) calls `jwtVerify`; `request.user` is set only then. The handlers read `request.user` as `{id}` (cart.ts:32, 37, 57, 76; checkout.ts:10; favorites.ts:10, 25, 44; auth.ts:74). With the flag off, `request.user` stays null (@fastify/jwt decorates it with null, node_modules/@fastify/jwt/jwt.js:173) and the destructure throws.
- Ownership: PUT checks userId (cart.ts:64). DELETE /cart does not (cart.ts:77-82). Favorites are scoped by userId (favorites.ts:11, 45). Checkout reads only the caller's cart (checkout.ts:17).
- Validation: shared Zod schemas on register/login/cart/checkout (auth.ts:20, 49; cart.ts:38, 58; checkout.ts:11). POST /favorites is hand-checked only (favorites.ts:26-30). Persona filters are hand-parsed; shared `personaFilterSchema` (shared persona.ts:41-50) is unused.
- Error shapes: validation returns `{error: flatten()}` (auth.ts:22, cart.ts:40, checkout.ts:13); other errors return `{error: "string"}`. Fastify default for unhandled throws (e.g. the null user above) is a 500 with Fastify's own body.
- Status codes: register 201 (auth.ts:45), login 200, checkout 201 (checkout.ts:52), cart and favorites mutations 200, 404 for missing persona/item/favorite, 409 duplicate email (auth.ts:28), 401 bad login (auth.ts:58) and `{error:"Unauthorized"}` (middleware/auth.ts:16) only when enforced.

**Password hashing:** `simpleHash` (auth.ts:8-16) is a 32-bit Java-style string hash, unsalted, deterministic, output `hashed_<int>`. No bcrypt/argon/scrypt. Used at auth.ts:36 and auth.ts:57. Token: HS256 via @fastify/jwt, payload {id,email} (auth.ts:39, 61), no `expiresIn` (grep: none in api src).

**Tests:** none in apps/api (no test files; the graph shows 0). Not covered: every route, db, auth, checkout math. Nothing is tested.

**Smells worth a look:**
1. apps/api/src/middleware/auth.ts:3, :9-11 — `ENFORCE_AUTH` is never set anywhere, so auth is a no-op by default. `request.user` stays null and cart.ts:32, checkout.ts:10, favorites.ts:10 and auth.ts:74-75 throw, so sign-in works but every authed call 500s. Confirm: `git grep -n ENFORCE_AUTH` (only auth.ts shows) and run `curl -i localhost:3001/cart` with and without `ENFORCE_AUTH=true`.
2. apps/api/src/routes/cart.ts:77-82 — DELETE /cart/:itemId has no ownership check, so any signed-in user can delete any other user's cart item by id (ids are sequential `cart-N`, db.ts:23-25). PUT at cart.ts:64 does check. Confirm: `git grep -n "item.userId !== userId" apps/api/src`, which matches only cart.ts:64.
3. apps/api/src/index.ts:15 — CORS `methods` omits DELETE, so browser preflight for DELETE /cart/:id (cart.tsx:32) and DELETE /favorites/:id (favorites.tsx:24, personas/$personaId.tsx:43) is refused. Confirm: `curl -i -X OPTIONS -H "Origin: http://localhost:5173" -H "Access-Control-Request-Method: DELETE" http://localhost:3001/cart/cart-1` and check for Access-Control-Allow-Methods.
4. apps/api/src/routes/checkout.ts:50-52 — checkout never clears the cart (`db.cart.clearForUser`, db.ts:445-451, has no callers). A second POST /checkout creates a duplicate order with the same items. Confirm: `git grep -n clearForUser apps/api/src`.
5. apps/api/src/db.ts:364-366 — `minPrice` filter uses `<=`, so it keeps personas cheaper than the minimum (maxPrice at db.ts:368-370 is correct). The web sends minPrice (routes/index.tsx:38). Confirm: `git grep -n "p.price <=" apps/api/src/db.ts`.
6. apps/api/src/index.ts:17 and auth.ts:39, 61 — JWT secret is the hardcoded `agentic-personas-dev-secret`, tokens never expire, and there is no revocation. Anyone who knows the secret can mint a token for any user id (the ids are `user-N`, auth.ts:31), and the server binds 0.0.0.0 (index.ts:28). Confirm: `git grep -n "agentic-personas-dev-secret" -- apps/api`.
7. apps/api/src/routes/auth.ts:8-16, 36, 57 — `simpleHash` is a 32-bit unsalted hash, so distinct passwords collide: "Aaaaaa" and "BBaaaa" both hash to the same value (prefix "Aa" and "BB" both hash to 2112). Confirm: `node -e 'const h=s=>{let x=0;for(const c of s){x=((x<<5)-x+c.charCodeAt(0))|0}return x};console.log(h("Aa")===h("BB"))'` (prints true).
8. apps/api/src/routes/auth.ts:62-65 — login returns `user` without `username`, while register (auth.ts:40-43) and the shared AuthResponse/User type (packages/shared/src/schemas/auth.ts:3-24) include it. Confirm: `git grep -n "username" apps/web/src/lib/auth.tsx apps/web/src/routes/login.tsx`.

Dropped for the cap, still wrong (facts, not leads): POST /favorites with no body throws at favorites.ts:26 (500); quantity has no upper bound (shared cart.ts:15); a non-numeric minPrice becomes NaN (personas.ts:11) and returns nothing; email is case-sensitive (db.ts:397-399) and usernames are not unique.

## shared (packages/shared + root/tooling config)
**Purpose:** Zod schemas and TS types for personas, auth, cart and orders, consumed by apps/api and apps/web as `@acme/shared`.

**Entry points:** packages/shared/src/index.ts:1-35 (barrel); packages/shared/package.json:6-11 (exports → `./dist/index.js`, `./dist/index.d.ts`); apps/api/src/index.ts:10 (Fastify app), :28 (listen 3001); apps/web/vite.config.ts:7 (defineConfig, dev port :15).

**How it's run and tested:**
- Root: package.json:4-9 `build|dev|lint|typecheck|clean` all via turbo.
- shared: packages/shared/package.json:12-15 `build` = `tsc`, `typecheck` = `tsc --noEmit`, `clean`. No `dev` script, so no watcher.
- api: apps/api/package.json:8 `dev` = `tsx watch src/index.ts`, :9 `start` = `node dist/index.js`.
- web: apps/web/package.json:7 `dev` = `vite`, :8 `build` = `vite build`.
- Tests: none. No test files in any package (`git ls-files` lists no *.test.* / *.spec.*). No lint scripts anywhere.

**Key flows** (shared-side only; app-side lines are what I read while checking types):
- Register: apps/web/src/routes/register.tsx → lib/api.ts:50 post → apps/api/src/routes/auth.ts:19 register → shared auth.ts:3-7 registerSchema → db.ts:206 users.create → auth.ts:40-43 AuthResponse
- Sign in: apps/web/src/routes/login.tsx → lib/auth.tsx:49 login → lib/api.ts:50 post → apps/api/src/routes/auth.ts:48 login → shared auth.ts:11-14 loginSchema → auth.ts:57 simpleHash compare → auth.ts:62-65 response (no username, see smell 8)
- Session restore / sign out: lib/auth.tsx:29-47 `/auth/me` on token change → apps/api/src/routes/auth.ts:70-81; sign out is client-only: lib/auth.tsx:55-58 (clears state, does not remove localStorage token)
- Browse with filters: apps/web/src/routes/index.tsx:18-26 validateSearch → :28-40 query string → lib/api.ts:48 get → apps/api/src/routes/personas.ts:5-17 (raw query, no schema parse) → db.ts:141-196 personas.search → shared persona.ts:41-52 personaFilterSchema (exported, never applied)
- View persona: routes/personas/$personaId.tsx → api `/personas/:id` → apps/api/src/routes/personas.ts:19-25 → db.ts:138
- Add to cart: web → lib/api.ts:50 post `/cart` → apps/api/src/routes/cart.ts:36-52 → shared cart.ts:13-16 addToCartSchema → db.ts:221-240 cart.add (merges quantity) → cart.ts:6-26 enrichCartItems → shared cart.ts:26-29 Cart
- Change quantity: routes/cart.tsx:24-25 put → components/CartItem.tsx:41 (decrement, no floor) → apps/api/src/routes/cart.ts:54-71 → shared cart.ts:20-22 updateCartItemSchema → db.ts:241-247
- Remove from cart: components/CartItem.tsx (onRemove) → apps/api/src/routes/cart.ts:73-85 → db.ts:248 cart.remove
- Favorites list/add/remove: routes/favorites.tsx:18 get `/favorites`; :24 delete → apps/api/src/routes/favorites.ts:9-22 (get), :24-39 (post), :41-51 (delete) → db.ts:260-278. Shared: favorites use Persona only.
- Checkout: routes/checkout.tsx → lib/api.ts:50 post `/checkout` → apps/api/src/routes/checkout.ts:9-53 → shared order.ts:4-7 checkoutSchema → checkout.ts:23-48 builds Order (no orderSchema parse) → db.ts:281 orders.create

**Where state lives:** All in-memory Maps in apps/api/src/db.ts: personas (:14, seeded :31-123), users (:15), cartItems (:16), favorites (:17), orders (:18). Counters :20-21 reset on restart. Client: localStorage `auth_token` (lib/api.ts:14, lib/auth.tsx:25, :50). JWT secret hard-coded apps/api/src/index.ts:17.

**Money, quantities, dates:**
- cart.ts:22 `total += persona.price * entry.quantity`; cart.ts:25 `Math.round(total*100)/100`
- checkout.ts:37 same accumulation; checkout.ts:44 same rounding
- db.ts:170-176 minPrice/maxPrice filters (minPrice is inverted, smell 2)
- PersonaCard.tsx:63 `persona.price * 100` display (smell 3)
- CartItem.tsx:35, :59 `toFixed(2)`; routes/cart.tsx:113, :121; routes/checkout.tsx:61, :113, :120 `toFixed(2)`
- __root.tsx:21 cart count = sum of quantities (not money)
- shared persona.ts:33 `price: z.number()` (no min, no sign, no precision); cart.ts:8,15,21 `quantity: int().min(1)` (no max); order.ts:15 `total: z.number()`
- Dates: checkout.ts:47 `new Date().toISOString()`; shared order.ts:18 `createdAt: z.string()` (not datetime). No other date logic in this area.

**Imports from / exported to other packages:** Source of truth is packages/shared/src. Consumers import from the package name, which resolves to `dist/` (shared package.json:6-10). Imports found: api db.ts:1, auth.ts:2, cart.ts:2, checkout.ts:2, favorites.ts:2; web lib/auth.tsx:9, components/CartItem.tsx:2, PersonaCard.tsx:2, routes/__root.tsx:5, cart.tsx:7, checkout.tsx:7, favorites.tsx:7, index.tsx:4, login.tsx:5, register.tsx:5, personas/$personaId.tsx:7. Runtime-value imports: only the API (registerSchema, loginSchema, addToCartSchema, updateCartItemSchema, checkoutSchema). Web imports types only. Unused exports: personaFilterSchema, orderSchema, cartItemSchema, PersonaSpecialty, PersonaTier (grep of apps finds no use).

**Config and env:**
- ENFORCE_AUTH read at apps/api/src/middleware/auth.ts:3, default off (unset in repo; `git grep ENFORCE_AUTH` finds only that file).
- CORS origin hard-coded apps/api/src/index.ts:13 `http://localhost:5173`; API base hard-coded apps/web/src/lib/api.ts:1 `http://localhost:3001`.
- JWT secret literal apps/api/src/index.ts:17.
- tsconfig.base.json:2-16 strict, ES2022, moduleResolution bundler, declaration on. packages/shared/tsconfig.json:4-6 rootDir src → dist.
- pnpm-workspace.yaml:1-3 apps/* and packages/*. Node/pnpm pins: package.json:15 `pnpm@9.15.0`.
- Build chain: turbo.json:3-5 `build` dependsOn `^build`, so shared builds before apps. turbo.json:8-11 `dev` has no dependsOn, so `turbo dev` does not build shared first. `.gitignore` lists dist/, so a fresh clone has no dist and apps fail to resolve @acme/shared until `pnpm build`. Local dist/ exists now (packages/shared/dist/*). Dev servers see shared only through dist: apps/api runs `tsx watch` on src/ but imports dist; shared has no watch script, so source edits in packages/shared need a manual rebuild.
- UNVERIFIED: whether vite serves a rebuilt linked dist without restart.

**Tests:** None in any package. Nothing covers schemas, the API routes, or the filter/price math. Schemas are not exercised at runtime against the seed data.

**Smells worth a look:**
1. apps/api/src/index.ts:15 CORS `methods` omits DELETE, but apps/web/src/lib/api.ts:62 and routes/favorites.tsx:24 send DELETE. Browser preflight fails, so unfavorite breaks in the UI. Confirm: `curl -i -X OPTIONS http://localhost:3001/favorites/p-001 -H 'Origin: http://localhost:5173' -H 'Access-Control-Request-Method: DELETE'` (expect no Access-Control-Allow-Methods containing DELETE).
2. apps/api/src/db.ts:170-172 minPrice filter uses `<=`, so it returns personas cheaper than the minimum. Confirm: `curl 'http://localhost:3001/personas?minPrice=60'` (should return only price ≥ 60; returns 49.99 and others).
3. apps/web/src/components/PersonaCard.tsx:63 `persona.price * 100` shows $4998.99 for a $49.99 persona. Confirm: `git grep -n "price \* 100" -- apps/web`.
4. apps/web/src/components/CartItem.tsx:41 decrement has no floor (no `disabled` at 1), and shared cart.ts:8,15,21 allow any positive integer with no max. Clicking `-` at 1 sends quantity 0 → 400 from cart.ts:58-61 (error shown, no state change). No upper bound lets a user (or script) add arbitrary quantities. Confirm: `curl -X PUT http://localhost:3001/cart/cart-1 -H 'Authorization: Bearer <token>' -H 'Content-Type: application/json' -d '{"quantity":0}'`.
5. apps/api/src/routes/checkout.ts:23-53 never clears the user's cart entries after creating the order (`db.cart.clearForUser` at db.ts:251 is defined but has no caller). Cart keeps items after checkout. Confirm: `git grep -n clearForUser -- apps`.
6. apps/api/src/routes/cart.ts:77-83 DELETE /cart/:itemId checks only that the item exists, not `item.userId === userId` (the PUT handler does check, cart.ts:64). Any authenticated user can delete another user's cart line by id. Confirm: `git grep -n "item.userId" -- apps/api/src/routes/cart.ts` (only line 64 appears).
7. apps/api/src/middleware/auth.ts:9-11 returns without verifying the JWT when ENFORCE_AUTH is unset, so request.user is never set. Cart, favorites and checkout then destructure `request.user` (cart.ts:32, :37, :57; favorites.ts:10, :25; checkout.ts:10), which throws. UNVERIFIED runtime: read from code, not executed. Confirm: `git grep -n ENFORCE_AUTH` (no env file or script sets it).
8. Type drift the compiler misses: apps/api/src/routes/auth.ts:62-65 login response is an untyped literal with no `username` (User requires it, shared auth.ts:18-22; AuthResponse at auth.ts:26-29 is not applied). Web shows a blank username until /auth/me refetch (lib/auth.tsx:49-53 then the token effect). Also apps/api/src/routes/personas.ts:5-17 parses query strings raw, so `personaFilterSchema` (shared persona.ts:41-52) is never applied; `minPrice=abc` yields NaN and filters everything out. Confirm: `curl 'http://localhost:3001/personas?minPrice=abc'`.

No known-documented or possibly-intended tags apply: no design doc in the repo describes these behaviours, and no test asserts them.

