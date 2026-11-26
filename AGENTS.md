# AGENTS.md

Instructions for AI coding agents working in this repo. Read this first, every session.

## 1. Read before doing anything

| What                                                                                         | Where                                                                      |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| How to run, test and configure the app                                                       | `README.md`                                                                |
| Structure, tech stack, dependency rules, key decisions, extension points                     | `docs/architecture/01-project-structure-and-tech-stack.md`                 |
| The reference feature: scenarios, data model, UI, route contract, error mapping, mock, tests | `docs/architecture/02-commission-quote-feature.md`                         |
| The reference code                                                                           | `src/features/commission-quote/`, `src/app/api/commission-quotes/route.ts` |

Doc 02 is the template for any new feature: follow its structure, naming and level of detail.
If the code and the docs disagree, stop and ask which one is right.

## 2. Workflow: three stages, each one agreed before the next

Never skip a stage and never move on without the user's explicit OK. Approving a plan is not
permission to write code: wait for the user to say "build" (or similar).

### Stage 1: Acceptance criteria deep-dive

Goal: agree _what_ we're building before _how_.

1. Restate the requirement in one user story: **As a** … **I want to** … **so that** ….
2. List the scenarios as Given / When / Then tables, using doc 02 §1 as the format:
   - **Positive (S1, S2, …)**: main flow and its variations.
   - **Negative (E1, E2, …)**: input validation (each field: missing, wrong type, out of range,
     boundary values), double submit, every hop's failures (network, timeout, non-JSON,
     unexpected status, schema mismatch, 401/422/5xx from the vendor), unmount mid-request,
     missing config, recovery/retry.
   - Continue the numbering from existing scenarios when extending a feature.
3. List the exact user-visible messages and which scenarios use them.
4. List **assumptions and open questions** separately (limits, formats, currency, who can do what).
   Ask; don't decide business rules on your own.
5. Call out what is **out of scope**.

Output: the scenario tables in chat. Stop and wait for agreement.

### Stage 2: Design (from the agreed A/C only)

1. Find what already exists and reuse it: `model.ts` schemas, `shared/lib/api-response.ts`,
   `shared/lib/format.ts`, `shared/lib/parse-json.ts`, the API client pattern, the mock's `scenarios.json`.
2. Cover, as relevant (same sections as doc 02): data model (Zod), UI states, app route contract
   (statuses + `{ status, data }` bodies), third-party contract, outcome mapping per hop,
   configuration, mock scenarios and fixtures, file list, test plan.
3. **Map every scenario (S/E) to at least one test** and name the test file and layer.
4. Name trade-offs and alternatives in one line each; recommend one.
5. Every new requirement gets its own new doc, `docs/architecture/NN-<name>.md`, linked from doc 01 §1.
   When it changes an existing feature, the new doc says which doc it extends, continues that doc's
   scenario numbering, marks changed scenarios with `*`, and describes only what changes. Earlier docs
   are not edited.

Output: the design. Stop and wait for agreement.

### Stage 3: Implementation

1. Work layer by layer, inside out: model → vendor client (+ mock fixtures/scenarios) → app route →
   browser action → UI → e2e. Tests go with each layer, not at the end.
2. After each layer: run its tests, show the result, and give a short summary before the next layer.
3. Keep the design doc in step with the code. If the design has to change, say so and agree it first.
4. Done means: `pnpm test` passes, `pnpm exec tsc --noEmit` and `pnpm exec eslint .` are clean,
   `pnpm test:e2e` passes, and every agreed scenario has a test.

## 3. Rules to follow (details in doc 01)

**Structure**

- `src/app/` is routing only; business rules live in the feature's `model.ts`.
- One folder per feature: `src/features/<feature>/{model.ts, <use-case>/, vendor/}`.
- Imports flow `app → features → shared`. `shared/` never imports `features/`.
  A feature never imports another feature's UI or API client (its `model.ts` is fine).
- Import by path with `@/…`. No barrel files (`index.ts`).
- Server-only files start with `import 'server-only'`; browser-only actions with `import 'client-only'`.

**Data and errors**

- One Zod schema per contract in `model.ts`, used by the form, the route and the API client.
- The UI calls an app route (`POST /api/<resource>`) through a small browser action, not a Server Action.
- App routes always answer `{ status: 'success' | 'fail', data }` (`shared/lib/api-response.ts`) with a
  meaningful HTTP status: `400` bad input, `502` vendor failed, `500` our fault. One `try/catch` around the handler.
- Expected failures are values, not exceptions: the vendor client returns `T | null` and logs the reason;
  the browser action returns `ApiResponse<T>` and never throws.
- Never send to the browser: API keys, vendor URLs, vendor error bodies, stack traces.
  Never log secrets. Config is read on the server only and checked at startup.
- The browser timeout must stay longer than the server's vendor timeout.

**UI**

- React Hook Form + `zodResolver` with the shared schema; validate on submit, re-validate on change.
- Don't disable submit for invalid input, only while submitting. Labels, `aria-invalid`, `aria-describedby`.
- Text inputs with `inputMode`, not `type="number"`. Tailwind inline; no `shared/ui` layer until reused.

**Tests** (next to the code)

- `*.test.ts` Vitest (Node) · `*.browser.test.tsx` Vitest browser mode · `*.e2e.ts` Playwright.
- Stub `fetch` with `vi.fn()`; no MSW. Use fake timers for timeouts.
- E2E is one happy path per feature; error paths are covered in unit/browser tests.
- Don't write tests for `mock-api/`; check mock changes by hand with `curl`.

**Mock API**

- New vendor → `mock-api/<name>-api/` with `scenarios.json` + `fixtures/`, served under `/<name>-api`.
- Fixtures only, no logic or state. New error = new fixture + an `errorPool` entry.

## 4. Working style

- Keep it simple: no new layer, dependency or abstraction until it's needed; ask before adding a package.
- Small, reviewable steps; explain _why_ when you make a choice.
- Ask when unsure. Don't invent business rules, limits or messages.
- Don't commit or push unless asked.

## 5. Commands

`pnpm dev` (mock :4010 + app :3000) · `pnpm test` · `pnpm test:e2e` · `pnpm exec tsc --noEmit` ·
`pnpm exec eslint .` · `pnpm exec prettier --check .`
