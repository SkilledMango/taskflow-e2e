# TaskFlow E2E — Playwright QA suite

[![E2E (Playwright)](https://github.com/SkilledMango/taskflow-e2e/actions/workflows/e2e.yml/badge.svg)](https://github.com/SkilledMango/taskflow-e2e/actions/workflows/e2e.yml)

End-to-end and API tests for [TaskFlow](https://github.com/SkilledMango/taskflow),
a fullstack task manager (ASP.NET Core 8 API + React/TypeScript frontend).
The suite drives the real stack — browser, Vite dev server, API and SQLite —
exactly the way a user would.

Built as a portfolio project by **Or Shua**, Practical Software Engineer
(Ruppin Technological Center, 2024–2026), to demonstrate production-style
QA automation: page-object model, isolated test data, API-level checks,
accessibility scanning, responsive, keyboard and error-state coverage,
HTML reporting and CI.

## What is covered (42 tests)

| Spec | Covers |
|------|--------|
| `tests/auth.spec.ts` (7) | Sign-in form, UI registration, UI sign-in, wrong-password and duplicate-email errors, sign-out, unauthenticated guard |
| `tests/tasks.spec.ts` (7) | Create (incl. description/priority/status/due date), move To do → In progress → Done, edit, cancel-edit, delete confirm accepted/dismissed |
| `tests/filters.spec.ts` (4) | Status filter, priority filter, combined filters, empty-result state and reset |
| `tests/isolation.spec.ts` (2) | A second user sees an empty board; cross-user API access returns 404 on GET/PUT/DELETE |
| `tests/api.spec.ts` (5) | 201/409 register, identical 401s for wrong password vs unknown email, 401 without token, 400 validation, full CRUD cycle |
| `tests/accessibility.spec.ts` (4) | axe-core scans (WCAG 2.0/2.1 A + AA, zero violations) of sign-in, registration, empty board and board with a task card; full axe JSON attached to the report |
| `tests/responsive.spec.ts` (3) | Mobile viewport (390x844, touch): sign-in fits with no horizontal overflow and registration works by tap, board columns stack vertically, new-task fields stack and the priority filter works |
| `tests/keyboard.spec.ts` (4) | Keyboard-only use: sign-in tab order with visible focus, registration via Tab/Enter, task creation submitted with Enter, advancing a card with Tab + Enter |
| `tests/errors.spec.ts` (6) | Error states via route interception: invalid stored token and 401-on-load sign the user out and clear storage; 500 and network failure on load show an error but keep the session; failed create keeps the typed title; failed status change is reported and the card stays put |

## Design choices worth noting

- **Page-object model** (`pages/`): `AuthPage`, `TasksPage`, and a `TaskCard`
  component object. Locators prefer roles and labels (`getByRole`, `getByLabel`)
  over CSS classes, so tests survive styling changes.
- **Test isolation by construction**: every test registers its own user
  (`fixtures/users.ts`), so tests are independent, order-free and parallel-safe.
  No shared accounts, no cleanup scripts.
- **Fast sign-in for board tests**: the `authedTasksPage` fixture registers
  through the API and seeds the JWT into `localStorage`, so task tests start
  on the board in milliseconds. The UI auth flows themselves are covered
  separately in `auth.spec.ts`.
- **Right level per assertion**: UI specs assert what users see; status-code
  and validation contracts are asserted at API level with Playwright's
  `request` fixture instead of being forced through the browser.
- **Accessibility as a gate, not a report**: the axe scans assert zero
  WCAG 2.1 AA violations. They caught a real defect on first run — muted
  text on the board was 4.41:1 against the page background, below the
  4.5:1 AA minimum — fixed in TaskFlow by darkening the `--muted` token
  rather than weakening the test.
- **Failures are simulated, not hoped for**: `errors.spec.ts` uses
  Playwright route interception to force 401/500/network failures
  deterministically. It caught a real defect on first run — a failed
  card status change was an unhandled rejection with no message to the
  user — fixed in TaskFlow with a board-level error banner (and a
  stale-response guard so overlapping loads cannot overwrite the board).
- **Evidence on failure**: HTML report always; trace, screenshot and video
  retained on failure (uploaded as CI artifacts).

## Running it

Prerequisites: .NET 8 SDK, Node 20+, and a checkout of TaskFlow next to this
repo (`../taskflow` by default; override with `TASKFLOW_DIR`).

```bash
# 1. Install TaskFlow's frontend dependencies (once)
cd ../taskflow/frontend && npm ci && cd ../../taskflow-e2e

# 2. Install the suite and its browser
npm ci
npx playwright install chromium

# 3. Run everything (Playwright starts the API + frontend itself)
npm test

# Useful variants
npm run test:headed   # watch the browser
npm run test:ui       # Playwright UI mode
npm run report        # open the HTML report from the last run
npm run typecheck     # tsc --noEmit over the suite
```

Playwright starts the API on `http://localhost:5000` with a throwaway SQLite
file (`taskflow-e2e.db`, git-ignored) and the frontend on
`http://localhost:5173`. To run against an already-running stack instead:

```bash
SKIP_WEBSERVER=1 npm test
```

Configuration lives in `playwright.config.ts`; see `.env.example` for the
supported overrides (`TASKFLOW_DIR`, `E2E_BASE_URL`, `API_URL`).

## CI

GitHub Actions (`.github/workflows/e2e.yml`) checks out both repositories,
installs .NET 8 + Node 20, typechecks the suite, runs all tests in Chromium,
and uploads the HTML report (plus traces/screenshots on failure) as artifacts.

## Project structure

```
taskflow-e2e/
├── playwright.config.ts   # stack startup, reporters, browser projects
├── pages/
│   ├── AuthPage.ts        # sign-in / registration screen
│   ├── TasksPage.ts       # board: form, filters, columns
│   └── TaskCard.ts        # one task card: advance / edit / delete
├── fixtures/
│   ├── test.ts            # extended test: page objects + signed-in board
│   └── users.ts           # unique-user factory + API helpers
├── tests/
│   ├── auth.spec.ts
│   ├── tasks.spec.ts
│   ├── filters.spec.ts
│   ├── isolation.spec.ts
│   ├── api.spec.ts
│   ├── accessibility.spec.ts
│   ├── responsive.spec.ts
│   ├── keyboard.spec.ts
│   └── errors.spec.ts
└── .github/workflows/     # CI
```

## Scope notes

Deliberate scope, stated plainly: Chromium only for now (adding Firefox/WebKit
projects is a few lines in `playwright.config.ts`); the suite tests the TaskFlow
dev stack (Vite + `dotnet run`), not a production deployment; visual-regression
checks are a natural next addition. TaskFlow's own xUnit suite
(15 unit/integration tests) covers the backend internals — this suite covers
the user-facing behaviour on top of it.

## License

MIT — see [LICENSE](LICENSE).
