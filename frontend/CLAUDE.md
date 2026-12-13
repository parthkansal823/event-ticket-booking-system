# Frontend rules (Event Ticket Booking System)

This file is for the frontend session. It adds to the root CLAUDE.md.

Read first:
- docs/frontend-design.md: how the app looks and works
- docs/api.md: the API contract (endpoints, fields, error codes)
- docs/test-plan.md, Step 5: the frontend tests, including "Added from the frontend design"
- the root CLAUDE.md

## Where we work
- This is the `frontend` branch, in its own worktree. The backend is built in parallel
  on `main`. Claude merges `origin/main` into `frontend` at the end of each frontend
  section (see Git, F-25).
- Code: work only in `frontend/`. Never edit `backend/`.
- Keep the docs up to date as the backend does, with these limits so the two
  branches merge cleanly:
  - `docs/think.md`: add frontend decisions only in the "Frontend decisions" section
    at the end of the file (create it if missing), numbered F-1, F-2, ... Never
    change the backend's numbered decisions. Mistakes, Claude's and Parth's, go in
    the "Frontend mistakes" table at the end of the file (F-63).
  - `docs/test-plan.md`: change only Step 5 rows (status, names, new frontend tests).
  - `docs/frontend-design.md`: yours; keep it matching the code.
  - `PLAN.md`: only the section table under "Step 5: Frontend": update a section's
    status when it is done (F-123).
  - `docs/api.md`, `docs/requirements.md`, `docs/DBdesign.md`: the API contract.
    Never change them yourself. If the frontend needs something the API does not
    give, stop and ask Parth.

## What to build now (in this order)
1. Scaffold: Vite, React, TypeScript, Tailwind v4, router, Vitest, one smoke test
2. `lib/`: money, dates, limits, numbers, validation
3. API client and errorMessages
4. Session, Register, Login, Header, Logout, ProtectedRoute
5. Root users page

Do NOT start the dashboard, admin forms, booking or My Bookings yet. Their backend
is still being built. Wait until Parth says so.
Extras (sort, the 30-second clock, filters in the URL) come last, only when asked.

## Workflow (TDD)
- One test, one cycle. RED: write the test, run it, check it fails for the right
  reason, commit `test: ...`. GREEN: minimum code, run the tests, commit `feat: ...`.
  REFACTOR only if needed, tests stay green, commit `refactor: ...`.
- At every GREEN, run the whole suite and `npx tsc -b` (F-58). During a RED, the test
  file you are working on is enough. Run lint and the build at the end of each section.
- A test that passes at once: for auth, session, money and dates, break the code
  in a copy to prove the test can fail, then restore it. Say so in the commit.
- Work through the whole section without stopping between tests (F-131, which replaces
  F-1 and F-124). Stop only for a flaw: a bug, docs that disagree, a gap in the design,
  or an unexpected failure. Collect UX and refactor suggestions as you go and list them
  with the section-end summary. Improvements Parth already agreed get rows in the plan
  and are built in order.
- Always look for improvements (F-42): at every step, check the code, the tests, the
  docs and the way we work. A flaw stops the work at once; other improvements wait for
  the section-end list, each with a recommendation (F-131). Never apply one without
  Parth's decision.
- Also stop and ask for: a design question, docs that disagree, a change that alters
  behaviour or docs, or an unexpected failure.
- When Parth is wrong (a fact, a doc, or a request built on a wrong assumption), say
  so plainly in the reply, with the proof, before acting on it (F-63). Add a "Parth"
  row to Frontend mistakes in think.md, unless he asks to leave it out. Record
  Claude's own mistakes there too, except ones caught before the commit.
- At the end of each section, give a short summary: tests, commits, decisions, what is left.
- Record every test like the backend does: mark it "Done" in the test plan, and write
  in think.md, Frontend test log (F-50), the RED reason, the commit hashes and subjects,
  and for tests that passed at once, how the copy check failed. Decisions go in the
  Frontend decisions table.

## Git
- Commit after every step yourself. Never `git push`: Parth pushes to GitHub.
- `main` -> `frontend` (F-25): at the end of each section, before the summary, merge
  `origin/main` into `frontend`. The sandbox cannot fetch, so first say how far
  `origin/main` goes (its last commit) so Parth can fetch on the host if needed.
  Conflicts: Step 5 rows of `test-plan.md`, the Frontend decisions in `think.md`
  and `frontend/` keep the frontend side; everything else takes `main`, except
  `frontend-design.md` (F-68): where the two sides changed different things, keep
  both; where they say the same thing differently, stop and ask Parth.
  Show the merge commit in the summary.
- `frontend` -> `main`: only once, at the very end. Parth pushes and opens the
  GitHub pull request from the host ("Create a merge commit"). Claude never pushes
  and does not ask about it (F-25).
- `git add` only the files you changed, by name. Never `git add .` or a whole folder.
- Every commit ends with one blank line, then exactly:
  `Co-authored-by: Claude <noreply@anthropic.com>`

## Stack
React, Vite, TypeScript (strict), Tailwind v4 (`@theme`, no config file),
react-router-dom, Vitest, React Testing Library, user-event, jsdom.
Lint: oxlint (`npm run lint`), not ESLint (think.md F-6).
Format: Prettier (`.prettierrc.json`: no semicolons, single quotes, 120 columns; Markdown is left
as written). Run `npm run format` before each commit; CI runs `npm run format:check` (F-159).
No other UI, form, state or date library without asking.

## Structure and layers
Folders as in frontend-design.md section 9.
- `api/` knows HTTP only. `session/` knows who is logged in.
- `features/` holds pages. `components/` and `lib/` never call the API.
- Every request goes through `api/client.ts`. Pages never call `fetch`.

## Tests
- Mock the `api/` modules in component tests. Mock `fetch` only in client tests.
  The one exception: the session's 401 and 403 tests stub `fetch`, because they check the
  whole path, from the client through the session store to the Provider (F-119).
- Every `api/` module (`auth.ts`, `events.ts`, `bookings.ts`, `users.ts`) gets a small test
  with a `fetch` stub: each function's method, path and exact body (F-126).
- Find elements by role and label (`getByRole`, `getByLabelText`), never by class or test id.
- `findBy…` waits only for something that appears after the change, never for something
  already on the page from the start, or it returns at once and the test races (F-149).
- To wait for something to go, use `waitFor(() => expect(…).not.toBeInTheDocument())`, not
  `waitForElementToBeRemoved`: a mock that answers at once may remove it before the wait starts (F-211, F-212).
- No snapshot tests. Test what the user sees and does.
- Check the mapped error text, never the server's `message`.
- Fixed time zone in the test setup. Pass the clock in; never rely on the real time.
- Fake timers only in a test that needs the clock. With user-event, use
  `vi.useFakeTimers({ shouldAdvanceTime: true })` and `userEvent.setup({ advanceTimers: vi.advanceTimersByTime })`:
  plain fake timers stop Testing Library's `asyncWrapper`, so a click never finishes (F-191, F-192).
- Shared sample data in `src/test/fixtures.ts`.

## Code rules
- Money: prices stay strings. Use BigInt cents in `lib/money.ts`.
  Never `Number()` or `parseFloat()` on money. Show ₹ with Indian grouping.
- Dates: show with `Intl` in local time. Send with `toISOString()` (ends in Z).
- Token and user live in memory only. Never localStorage, sessionStorage or a JS cookie.
- Messages come from `error.code` through `api/errorMessages.ts`. Unknown codes
  get the general message. `METHOD_NOT_ALLOWED` and `HTTP_ERROR` also get the general
  message. `INTERNAL_ERROR` has its own: "Something went wrong on our side. Please try
  again." (decision 110, F-51).
- Limits live in `lib/limits.ts` and must match api.md.
- Request bodies send exactly the fields api.md lists (register: name, email,
  password; edit event: no seats). The API rejects any extra field with 422.
- Return address after login only through `location.state`, and only a path whose
  first character is "/" and whose second is neither "/" nor "\" (F-97).
- On 401 `INVALID_TOKEN`: clear the session and open login with
  "Your session has ended. Please log in again."
- On 403: show "You no longer have permission for this action." and reload the
  user with `GET /auth/me`.
- Never `dangerouslySetInnerHTML`. Never log tokens, headers or request bodies.
- Small components, clear names, comments only for "why".

## UI rules
- Tailwind classes only, colours from the design's palette.
- Every field has a visible label. Error alerts use `role="alert"`.
- Visible focus ring on everything. Never `outline-none` without a replacement.
- Disabled buttons keep text that says why ("Sold out", "Started").
- Buttons at least 44px. Mobile first. No sideways scroll at 360px.

## Commands (from frontend/)
- In the sandbox, after every restart and before any npm command:
  `bash scripts/sandbox-node-modules.sh` (think.md F-7).
- `npm test`, `npm run build`, `npm run lint`, `npm run format:check`, `npx tsc -b`: all must
  pass at the end of a section. Not `npx tsc --noEmit`: the root `tsconfig.json` has
  `files: []`, so it checks nothing (think.md F-8).
- Dev server on `0.0.0.0:5173`. API address from `VITE_API_BASE_URL` (`.env.example` has
  `/api`); the dev server proxies `/api` to `API_PROXY_TARGET`, in the sandbox
  `http://host.docker.internal:8000` (F-115).

## History
At the end of every session, Parth runs `/export` into `prompts/`.