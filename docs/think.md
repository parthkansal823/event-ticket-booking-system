# Thinking and Decisions

A record of the decisions made on this project: what we chose, what else we considered, why, and what it costs us. The details are in [requirements.md](requirements.md), [DBdesign.md](DBdesign.md) and [api.md](api.md).

**Decided by** shows where each decision came from:

- **Parth:** made by the project owner.
- **Parth, from options:** Claude gave options and a recommendation, and Parth chose.
- **Claude, proposed:** suggested by Claude and not yet individually confirmed by Parth.

New decisions are added at the end with the next number. If a decision changes, keep the old entry and add a note that says what replaced it and why.

## Decisions

### 1. Technology stack

- **Decided by:** Parth
- **Choice:** FastAPI, SQLAlchemy, Alembic and PostgreSQL for the backend. React, Vite, TypeScript and Tailwind for the frontend.
- **Why it is good:** The spec allows all of it. PostgreSQL has the row locks and constraints that ticket booking needs. FastAPI validates input from type hints.
- **Cost:** PostgreSQL needs a running server, so setup takes more work than SQLite.

### 2. Tests run against real PostgreSQL

- **Decided by:** Parth
- **Choice:** A separate test database, `tickets_test`, on port 5433.
- **Other option:** SQLite for tests, which is faster and needs no setup.
- **Why it is good:** SQLite ignores `SELECT ... FOR UPDATE`, so tests on it could pass while the real application oversells.
- **Cost:** Tests are slower and need Docker.
- **Updated by decisions 27 and 28:** where PostgreSQL runs, and how tests are kept away from the development database.

### 3. Strict TDD with a stop after each step

- **Decided by:** Parth
- **Choice:** Red, green and refactor, with a review after each step and one behaviour per test.
- **Why it is good:** The spec asks for a visible red-green-refactor history. Stopping each time means Parth reviews and understands every change the AI makes.
- **Cost:** Slower than writing a whole feature at once.

### 4. An event with bookings cannot be deleted

- **Decided by:** Parth, from options
- **Choice:** Return 409 if the event has any booking, even a cancelled one.
- **Other options:** Soft delete, which hides the event but keeps its row. Cascade delete, which removes the bookings too.
- **Why it is good:** The spec says every successful booking must be stored, and cascade delete would break that. Soft delete would mean filtering out deleted events in every query.
- **Cost:** An admin cannot remove an event once someone has booked it.
- **Reviewed:** Parth's first draft of `api.md` blocked deletion only for confirmed bookings. We kept "any booking", because cancelled bookings are also rows that point to the event, so the database would refuse the delete anyway.

### 5. A root role above admin

- **Decided by:** Parth. Claude had suggested a seeded admin, and Parth replaced that with a root account.
- **Choice:** Three roles: root, admin and user. Root is seeded from `.env` and decides who is an admin.
- **Other options:** A seeded admin only, choosing a role at registration, or making the first user an admin.
- **Why it is good:** The spec does not say how someone becomes an admin. With root, admins can be added or removed inside the application, and nobody can make themselves an admin.
- **Cost:** Extra endpoints, an extra page and extra tests that the spec does not ask for.
- **Updated by decision 18:** root does not have admin powers.

### 6. Store only the seats available

- **Decided by:** Parth, from options
- **Choice:** One `seats_available` column.
- **Other option:** Also store `total_seats`.
- **Why it is good:** It matches the spec, and there is no second number to keep in step.
- **Cost:** The interface cannot show "40 of 100 left" without a schema change.

### 7. Lock the event row when booking

- **Decided by:** Claude, proposed
- **Choice:** Every operation that changes an existing event or its bookings locks the event row first with `SELECT ... FOR UPDATE`.
- **Other options:** One conditional `UPDATE` that reduces seats only if enough are left. Or a version column, with a retry when two requests clash.
- **Why it is good:** Two people cannot both buy the last seat. Once the row is locked, the code can check each rule in turn and return the right error. Always locking the event first avoids deadlocks between these operations.
- **Cost:** Bookings for the same event wait for each other. Bookings for different events do not.
- **Status:** Not proven yet. It needs a test with simultaneous bookings.

### 8. Rules in both the application and the database

- **Decided by:** Claude, proposed
- **Choice:** The application checks every rule, and the database also enforces the ones it can, such as unique codes and seats never below 0.
- **Why it is good:** The application gives clear errors. The database still protects the data if the code has a bug.
- **Cost:** Some rules exist in two places. Rules about time can only be in the application, because a `CHECK` cannot safely depend on the current time.

### 9. Store the total price, not the ticket price, on a booking

- **Decided by:** Claude, proposed
- **Choice:** Save `total_price` when booking and never recalculate it.
- **Other option:** Also store the ticket price at that time.
- **Why it is good:** The spec asks for the total at the time of booking, so later price changes must not affect it. The ticket price can still be found by dividing the total by the number of tickets.
- **Cost:** If discounts are added later, the booking will need more columns.

### 10. Editing an event does not change its seats

- **Decided by:** Claude proposed it, and Parth confirmed it in `api.md`
- **Choice:** `PUT` ignores seats. They change only through booking, cancelling and adding seats.
- **Why it is good:** Suppose an admin opens the edit form at 50 seats, someone books 2, and the admin then saves. If the form included seats, it would set them back to 50 and those 2 would be sold again.
- **Cost:** The spec has no endpoint for removing seats, so an admin cannot reduce them.

### 11. Read the role from the database, not the JWT

- **Decided by:** Claude, proposed
- **Choice:** The JWT identifies the user. The role is looked up on every request.
- **Other option:** Put the role in the JWT, which saves a query.
- **Why it is good:** When root removes an admin, that person loses access immediately instead of when the token expires.
- **Cost:** One small query on each request.

### 12. Event codes and emails ignore upper and lower case

- **Decided by:** Claude, proposed
- **Choice:** Save codes in uppercase and emails in lowercase.
- **Why it is good:** `abc1` and `ABC1` look like the same event to a person, so allowing both would weaken the unique code rule.
- **Cost:** A code is displayed in uppercase even if the admin typed it in lowercase.

### 13. Fixed category list

- **Decided by:** Claude, proposed
- **Choice:** The spec's four examples plus `other`.
- **Other options:** Free text, or a separate categories table.
- **Why it is good:** Filtering stays reliable, because "Concert" and "concerts" cannot both exist. A separate table is not needed for five values.
- **Cost:** Adding a category needs a migration.

### 14. Keep the spec and our requirements separate

- **Decided by:** Claude suggested it, and Parth agreed
- **Choice:** `spec.md` holds the assignment. `requirements.md` holds our interpretation, with an ID for each item. It also showed a source for each item until Parth accepted them all.
- **Why it is good:** Anyone can see what was asked and what we added. The test plan can refer to the IDs.
- **Cost:** Two files to keep consistent.

### 15. Short access token with a refresh token

- **Decided by:** Parth. Claude had suggested one 60-minute JWT because it is simpler and the spec asks only for token-based authentication. Parth chose refresh tokens for better security.
- **Choice:** A 15-minute access token and a refresh token that lasts 1 day from login. Claude proposed the details: the refresh token is in an `HttpOnly` cookie, and only its hash is in the database.
- **Other option:** One longer-lived JWT.
- **Why it is good:** A stolen access token stops working within 15 minutes. JavaScript cannot read the refresh token, so a malicious script cannot copy it. Because it is stored on the server, logging out really ends the session.
- **Cost:** An extra table, two more endpoints, and refresh logic in the frontend. An access token still works for up to 15 minutes after logout.
- **Deployment:** `SameSite=Strict` means the frontend and API must be on the same site. If they are hosted on different domains, the frontend host has to forward `/api` to the backend.

### 16. The refresh token is not replaced on each use

- **Decided by:** Claude, proposed
- **Choice:** The same refresh token works until it expires or the user logs out.
- **Other option:** Rotation, which issues a new refresh token each time and can detect when an old one is reused.
- **Why it is good:** With rotation, two tabs refreshing at the same moment can log the user out by mistake. The `HttpOnly` cookie and the fixed 1-day limit already reduce the risk.
- **Cost:** If a refresh token is stolen, the thief can use it until it expires or the user logs out, and we would not detect it.

### 17. Use 409 for every conflict with current data

- **Decided by:** Claude suggested it, and Parth agreed
- **Choice:** 409 for not enough seats, event started, already cancelled, duplicates and similar cases. 422 is for invalid input.
- **Other option:** Parth's first draft used 400 for some of these and 409 for others.
- **Why it is good:** One simple rule: 422 means the request itself is wrong, and 409 means the request is fine but the current data does not allow it. A separate error code says exactly what happened.
- **Cost:** The frontend has to read the error code, because the status alone is not enough.

### 18. Root only manages users

- **Decided by:** Parth. Claude had recommended giving root all admin powers as well.
- **Choice:** Root can list users and change a user to admin or back. It cannot view, manage or book events.
- **Other option:** Root can do everything an admin can, plus manage roles.
- **Why it is good:** Each role has one clear job. Nobody needs the root account for daily work, and someone who gets into it cannot directly change events or bookings.
- **Cost:** This limits mistakes more than attacks, because root can still make another account an admin. A new setup also needs extra steps before the first event can be added: seed root, register a user, then have root make that user an admin.
- **Effect on the build order:** Role management has to be built before the application can be used from start to finish.

### 19. A separate API path for root

- **Decided by:** Parth
- **Choice:** Root's endpoints are under `/api/root`. The frontend shows the user management page only when root is logged in.
- **Other option:** `/api/users`, next to the other endpoints.
- **Why it is good:** The role check can be applied once to the whole path, so a new root endpoint cannot be added without it by mistake. Users and admins never see a page they cannot use.
- **Cost:** Not showing the page is for convenience, not security. The role check in the backend is what protects these endpoints.

### 20. Build the required features first and the refresh token last

- **Decided by:** Claude suggested the order, and Parth agreed to add the refresh token as an extra
- **Choice:** Build in this order:
  1. Register and login, with the access token only
  2. Root and roles
  3. Events and search
  4. Booking and cancellation
  5. Frontend for all of the above
  6. Refresh token and logout
- **Why it is good:** Everything the spec requires is finished before time is spent on an extra.
- **Cost:** Until step 6, users have to log in again every 15 minutes. If the project stops before step 6, the access token should last 60 minutes instead.

### 21. Return events and bookings in pages

- **Decided by:** Parth. Claude had listed pagination as out of scope. Claude proposed the details, and Parth confirmed the page sizes.
- **Choice:** The event list, event search and My Bookings take `page` and `page_size` (default 20, at most 100) and return `items`, `total`, `page` and `page_size`.
- **Other options:** Return every event in one response. Or cursor pagination, which continues from the last event seen.
- **Why it is good:** Responses stay small however many events there are. Page numbers are simple, and the total lets the dashboard show how many pages there are.
- **Cost:** The spec asks for a list of all upcoming events, so the dashboard needs page controls to reach them all. If an event is added or starts while someone is browsing, an event can repeat or be missed between pages. Very high page numbers are slower.
- **My Bookings:** Paginated from the start, in step 4, because the page logic already exists by then and changing the response later would break the frontend. The index `bookings(user_id, booked_at)` already supports it.
- **Later:** Parth plans to add pages to root's user list too. It is built in step 2, before the page logic exists, so for now it returns everything. The primary key of `users` is the only index it needs. Its response will change from a list to a page object, so the frontend has to change at the same time.
- **Updated by decision 24:** the parameters are `limit` and `offset`, not `page` and `page_size`.

### 22. Indexes for name and venue search

- **Decided by:** Parth. Claude had suggested leaving them until the events table grows.
- **Choice:** Trigram indexes (`pg_trgm`) on the event name and venue, and an index on `starts_at, id` for the pages.
- **Other option:** No index on name and venue, so each search reads all upcoming events.
- **Why it is good:** Search matches any part of the text, which a normal index cannot speed up.
- **Cost:** A PostgreSQL extension, and slightly slower event changes. With few events PostgreSQL does not use these indexes, so there is no visible gain at this project's size.
- **Replaces:** The earlier target of 500 ms with 1,000 events. Claude had made up those numbers, and nothing in the spec supports them.

### 23. One session at a time

- **Decided by:** Parth moved support for several devices to later. Claude proposed one session until then, and Parth agreed.
- **Choice:** Logging in deletes the user's earlier refresh token.
- **Other option:** One refresh token for each device, which was the earlier design.
- **Why it is good:** One simple rule, and no expired tokens to clean up separately.
- **Cost:** Logging in on a phone logs out the laptop within 15 minutes, when its access token expires.
- **Later:** To support several devices, login deletes only expired tokens. The table does not change.

### 24. Limit and offset instead of page numbers

- **Decided by:** Parth, in the pagination test rules
- **Choice:** Requests take `limit` (1 to 100, default 20) and `offset` (default 0). Responses have exactly `items`, `total`, `limit` and `offset`.
- **Other option:** `page` and `page_size`, which was the first version of decision 21.
- **Why it is good:** The values match the database query directly. Previous and Next only subtract or add `limit`.
- **Cost:** To show "Page 2 of 3", the frontend has to calculate it.

### 25. Sorting events

- **Decided by:** Parth asked for sorting. Claude proposed the details.
- **Choice:** One `sort` parameter with four allowed values: `starts_at`, `-starts_at`, `price` and `-price`. A minus sign means descending, and ties are ordered by ID.
- **Other options:** Separate `sort_by` and `order` parameters. Or sorting in the frontend, which would sort only the events on the current page.
- **Why it is good:** One parameter fits one dropdown. The fixed list of values means user input never becomes part of the SQL.
- **Cost:** Sorting by price has no index, which is fine at this size. My Bookings is always newest first.

### 26. No coverage percentages or requirement IDs in tests

- **Decided by:** Parth
- **Choice:** The requirement is that every business rule and error code has a test, which can be checked by reading the code. Requirement IDs are only in the test plan.
- **Other option:** Targets of 90% for the backend and 80% for the frontend, with a requirement ID in each test.
- **Why it is good:** A percentage shows which lines ran, not whether the rules are tested. Clear test names do not need an ID.
- **Cost:** The test plan has to be kept up to date, because it is the only link between requirements and tests. The coverage report still runs, because the spec asks for high coverage, but it has no fixed target.

### 27. PostgreSQL runs in Docker on the host

- **Decided by:** Parth
- **Choice:** Two databases in Docker on Parth's machine: `tickets` on port 5432 for development and `tickets_test` on port 5433 for tests. The links are in `backend/.env`, as `DATABASE_URL` and `TEST_DATABASE_URL`.
- **Other options:** Running PostgreSQL in the sandbox's own Docker, which was the first plan in `CLAUDE.md`. Or both databases on one server on port 5432, which Claude suggested so there would be only one port to open.
- **Why it is good:** The data is on Parth's machine, so it does not depend on the sandbox. Separate ports make it harder to mix up the two databases.
- **Cost:** The sandbox firewall has to allow the ports, and the sandbox must use `host.docker.internal` instead of `localhost`.
- **Status:** On 2026-12-11 the tests ran from the sandbox against `tickets_test` on port 5433 and passed. The app also connected to `tickets` on port 5432, which has no tables yet.

### 28. Tests can only reach the test database

- **Decided by:** Parth asked for it. Claude proposed how.
- **Choice:** `tests/conftest.py` sets `DATABASE_URL` to the value of `TEST_DATABASE_URL` before any test imports the app. If `TEST_DATABASE_URL` is missing, the tests stop.
- **Other option:** Let the app choose a database from a "testing" setting.
- **Why it is good:** The app code has no special case for tests. A missing setting stops the tests instead of letting them run on development data.
- **Cost:** The order matters: nothing in `conftest.py` may import the app before that line.
- **Updated by decision 30:** API tests also override `get_db`.

### 29. Naming convention for constraints

- **Decided by:** Parth. Claude corrected the placeholders.
- **Choice:** A `NAMING_CONVENTION` on the SQLAlchemy `Base`. The names are listed in `DBdesign.md`.
- **Other option:** Let PostgreSQL choose the names.
- **Why it is good:** Alembic needs a constraint's name to change or drop it. The code can also tell which rule failed, such as `uq_users_email` for a duplicate email.
- **Cost:** Every `CHECK` must be given a name. Constraints on several columns use only the first column in the name, so two of them starting with the same column need explicit names.

### 30. API tests override `get_db`

- **Decided by:** Parth
- **Choice:** The test client replaces `get_db` with a session on `tickets_test`, using FastAPI's `dependency_overrides`. Replacing `DATABASE_URL` (decision 28) stays, because the engine, the migrations and the tests that do not use the API need it.
- **Other option:** Only replace `DATABASE_URL`. Claude's check showed that this already sends `get_db` to the test database.
- **Why it is good:** It is the usual FastAPI way and is easy to see in the code. There are two separate protections, so one mistake does not reach development data.
- **Cost:** API tests do not run the real `get_db`. `test_get_db_closes_the_session` covers it.

### 31. Empty the tables with one TRUNCATE

- **Decided by:** Parth
- **Choice:** Before each API test, one `TRUNCATE ... RESTART IDENTITY CASCADE` on every table except `alembic_version`. Before anything runs, `conftest.py` checks that the database is `tickets_test`, and stops if it is not.
- **Other options:** A `DELETE` for each table, in foreign key order. Or a rolled-back transaction, which does not work for the simultaneous booking tests.
- **Why it is good:** The order of the tables does not matter, and IDs start from 1 in every test. The table names come from the database, so new tables are included automatically.
- **Cost:** It is destructive if it runs on the wrong database, which is why the name is checked first.

### 32. The register response has no `created_at`

- **Decided by:** Parth, from options
- **Choice:** The response has only `id`, `name`, `email` and `role`. The test compares the whole body.
- **Other option:** Also return `created_at`.
- **Why it is good:** The frontend does not need it. Comparing the whole body means an extra field, such as the password hash, makes the test fail.
- **Cost:** Adding a field later means changing the test.

### 33. The "only one root" index waits for its test

- **Decided by:** Claude proposed it. Parth agreed and asked for a comment in the code.
- **Choice:** The first migration creates `users` without the partial unique index on root. It comes in its own migration in Step 2, after `test_database_rejects_second_root` fails. A comment above `role` in `app/models.py` says so.
- **Other option:** Add the index now, because it is already in `DBdesign.md`.
- **Why it is good:** With the index already there, that test would pass the first time and never be seen to fail.
- **Cost:** One more migration. Until then the database allows two roots, but nothing in the application can create one yet.

### 34. Registering with a `role` is rejected

- **Decided by:** Parth
- **Choice:** The register request forbids extra fields (`extra="forbid"`), so sending `role` gives 422.
- **Other option:** Ignore the field and create a normal user, which was the first version of the test plan.
- **Why it is good:** The client is told its request is wrong, instead of getting a 201 and an account without the role it asked for. Misspelled field names are also caught.
- **Cost:** A client that sends any harmless extra field is rejected too. This applies only to registering for now.
- **Changed by decision 96:** every request body now forbids extra fields, and `api.md` says so.

### 35. The error code for a used email is `EMAIL_ALREADY_REGISTERED`

- **Decided by:** Parth
- **Choice:** 409 `EMAIL_ALREADY_REGISTERED`, replacing `EMAIL_TAKEN` in `api.md` and the test plan.
- **Other option:** Keep `EMAIL_TAKEN`, which has the same pattern as `EVENT_CODE_TAKEN`.
- **Why it is good:** The code says exactly what happened without reading the message.
- **Cost:** The two "already used" codes now have different patterns.

### 36. The database decides whether an email is already used

- **Decided by:** Claude proposed it. Parth agreed.
- **Choice:** Insert the user and turn a `uq_users_email` error into 409 `EMAIL_ALREADY_REGISTERED`. Any other database error is passed on unchanged.
- **Other option:** Look for the email first, and insert only if it is not there.
- **Why it is good:** Two people registering the same email at the same moment could both pass a check made first. The unique constraint lets only one through. It is also one query instead of two.
- **Cost:** The code depends on the constraint's name, which is why the naming convention (decision 29) matters. The password is hashed even when the email turns out to be used.

### 37. One test per red-green cycle

- **Decided by:** Parth
- **Choice:** Each cycle adds one test. The next test is written only after the current one passes.
- **Other option:** One test or a small group of related tests, which was the first version of the test plan.
- **Why it is good:** Each commit shows one behaviour failing and then passing, so the history is easy to review.
- **Cost:** More steps and more commits.

### 38. No separate test that the password is not returned

- **Decided by:** Claude proposed it. Parth agreed.
- **Choice:** Remove `test_register_does_not_return_password` from the test plan.
- **Other option:** Keep it as its own test.
- **Why it is good:** `test_register_returns_created_user` compares the whole body (decision 32), so it already fails if a password or hash is returned.
- **Cost:** The test name does not mention the password. The test plan says so instead.

### 39. `httpx2` instead of `httpx` for tests

- **Decided by:** Parth
- **Choice:** Use `httpx2` as the test dependency.
- **Other option:** Keep `httpx`, which still worked but gave a deprecation warning in every test run.
- **Why it is good:** Starlette's `TestClient` now asks for `httpx2`. With no known warnings in the output, a new one is easy to notice.
- **Cost:** None for the tests. They use only `TestClient`, so no test code changed.

### 40. Validation errors name the field but not the value

- **Decided by:** Parth asked for the standard format. Claude proposed the message, and Parth agreed.
- **Choice:** One handler turns every 422 into `VALIDATION_ERROR`. The message lists each field with its reason, such as `email: Field required`.
- **Other options:** FastAPI's default format, or one general message such as "Invalid input".
- **Why it is good:** FastAPI's default sends the request back, so registering without an email returned the password in the response. Naming the field still tells the user what to fix.
- **Cost:** The reasons are Pydantic's English texts. The frontend cannot tell which field failed without reading the message, so it has to check its forms itself.

### 41. Check emails with `EmailStr`

- **Decided by:** Claude proposed it. Parth agreed.
- **Choice:** Use Pydantic's `EmailStr`, which needs the `email-validator` package.
- **Other option:** Our own regular expression.
- **Why it is good:** Email rules have many edge cases that a short expression gets wrong. It also rejects emails over 254 characters, so they always fit in `VARCHAR(255)`.
- **Cost:** Two more packages. Reserved domains such as `.test` and `.local` are rejected, so test data uses `example.com`.

### 42. One fixed co-author line

_Replaced by decision 85: the address is now `noreply@anthropic.com`._

- **Decided by:** Parth
- **Choice:** Every commit made with AI ends with `Co-authored-by: Claude <AI@users.noreply.github.com>`. The rule is in `CLAUDE.md`.
- **Other option:** The line Claude suggested before, with the model name and an Anthropic address.
- **Why it is good:** It follows the format in the spec, and it stays the same if the model changes.
- **Cost:** Earlier commits have the old line or none.

### 43. The API checks every database limit

- **Decided by:** Parth found the gap. Claude added `users.name`.
- **Choice:** Every stored value is checked before saving and gets 422 if it does not fit: user name 100, event code 50, name and venue 200, price at most 99999999.99 with two decimals. The full list is in `api.md`.
- **Other option:** Let the database reject it.
- **Why it is good:** The database error would reach the client as a 500 with no clear message.
- **Cost:** Each limit is written twice, in the migration and in the schema, so they must be changed together.

### 44. At most 100000 seats or tickets

- **Decided by:** Parth. Claude pointed out that adding seats several times could pass the limit.
- **Choice:** `seats_available`, `seats` in add-seats and `tickets` are at most 100000. A value over that in a request gets 422. Adding seats that would make the total more than 100000 gets 409 `SEATS_LIMIT_EXCEEDED` (FR-EVT-22).
- **Other option:** Only the database's `INTEGER` limit, about 2.1 billion.
- **Why it is good:** Numbers stay realistic, and the total can never get close to the database limit. The total check is 409 because the request is valid but conflicts with the current seats.
- **Cost:** A very large venue cannot be listed. 100000 is a business rule, not a database limit, so it is written in the docs as one.

### 45. Started events cannot be updated or given seats, but can be deleted

> **Changed by decision 64:** started events can no longer be deleted either.

- **Decided by:** Parth, from options
- **Choice:** Updating an event that has started (FR-EVT-20) and adding seats to it (FR-EVT-21) get 409 `EVENT_STARTED`. Deleting has no time rule: an event with no bookings can be deleted even after it starts.
- **Other options:** Change FR-EVT-06 to mean this, which Parth suggested first. Claude pointed out that two tests already link to FR-EVT-06 for "the start must be in the future", so the rule got its own ID. For deleting, also block started events.
- **Why it is good:** A past event's details and seats no longer matter, and changing them could make booking history wrong. Deleting a past event with no bookings removes nothing that anyone needs.
- **Cost:** Two more checks, which also lock the event row.

### 46. The access level for users and admins is called "member"

- **Decided by:** Parth
- **Choice:** In `api.md`, the access level for endpoints that both users and admins can use is `member`. `user` is now only the name of a role.
- **Other option:** Keep `user` for both meanings.
- **Why it is good:** "Access: user" could be read as "only the user role", which would wrongly exclude admins.
- **Cost:** None.

### 47. Roles and error codes are defined in one place

- **Decided by:** Parth
- **Choice:** The roles are listed only in `requirements.md`, and the status and error codes only in `api.md`. The other docs link to them.
- **Other option:** A copy in each doc, which was how the docs were written first.
- **Why it is good:** A change in one copy could be missed in the others, and the docs would disagree.
- **Cost:** The reader has to follow a link.

### 48. All input limits in one module

- **Decided by:** Claude proposed it. Parth asked for one module for every limit.
- **Choice:** `app/limits.py` holds every limit, such as the name length and the password length. The models and the request schemas both use it. Event limits will go there too.
- **Other option:** Write each number where it is used.
- **Why it is good:** The model and the schema cannot drift apart, which was the cost of decision 43.
- **Cost:** Migrations still write the numbers, because an old migration must never change.

### 49. The `Value error, ` prefix stays until the frontend

- **Decided by:** Claude proposed it. Parth agreed and asked for a note in the test plan.
- **Choice:** Leave Pydantic's `Value error, ` prefix in 422 messages for now. The test plan says to remove it before the frontend shows the messages.
- **Other option:** Remove it now.
- **Why it is good:** Only people read `message`, and no person sees it until the frontend exists.
- **Cost:** API messages look a little untidy until then.
- **Changed by decision 89:** the prefix was removed during Step 3, before the frontend.

### 50. Tests use their own JWT secret

- **Decided by:** Claude proposed it. Parth agreed.
- **Choice:** `tests/conftest.py` sets `JWT_SECRET` to a fixed test value before the app is imported. The real secret stays only in `backend/.env`.
- **Other option:** Let tests read the real secret from `.env`.
- **Why it is good:** Tests give the same result on every machine, and a failing test can never print the real secret.
- **Cost:** The test value is in the repository, so it must never be used outside tests.

### 51. The app does not start without a strong JWT secret

- **Decided by:** Parth
- **Choice:** Loading the settings fails if `JWT_SECRET` is missing or shorter than 32 characters, so the app stops at startup.
- **Other option:** Fail only when the first token is made, or accept any secret.
- **Why it is good:** A missing secret is found at once instead of at the first login. A short secret can be guessed by trying many values against a token, because HS256 is only as strong as its key.
- **Cost:** Every environment needs a 32 character secret, including local development.

### 52. Login does not reuse the register rules

- **Decided by:** Parth
- **Choice:** The login request has no length rules. Anything wrong with the email or password gets 401 `INVALID_CREDENTIALS`.
- **Other option:** Reuse the register rules, so a short or very long password gets 422.
- **Why it is good:** A 422 would tell an attacker something about the password rules, and a user typing a wrong password gets one clear answer.
- **Cost:** Login does a database lookup even for a value that could never be valid.

### 53. `verify_password` owns the 72 byte rule

- **Decided by:** Parth. Claude found that login gave 500 for a password over 72 bytes.
- **Choice:** `verify_password` returns `False` for a password over 72 bytes instead of calling bcrypt. Login, and the check made when the email is unknown, both use it.
- **Other option:** Check the length in each caller.
- **Why it is good:** bcrypt raises an error for such a password. One function decides what happens, so every path gives the same 401.
- **Cost:** None.

### 54. Time tests do not wait

- **Decided by:** Parth
- **Choice:** The expiry test reads `exp - iat` from a real token and expects 900. The expired token test makes a token with a `now` 16 minutes in the past, using an argument of `create_access_token`.
- **Other option:** Sleep for 15 minutes, or change the clock.
- **Why it is good:** The tests are fast and give the same result every time.
- **Cost:** `create_access_token` has a `now` argument that only tests use.

### 55. A token error says which login is needed

- **Decided by:** Claude proposed it. Parth agreed.
- **Choice:** Every 401 `INVALID_TOKEN` has the header `WWW-Authenticate: Bearer`.
- **Other option:** Only the error body, which the frontend reads anyway.
- **Why it is good:** The HTTP standard asks for this header on a 401, so other clients and tools know a bearer token is needed.
- **Cost:** One header. Login's 401 `INVALID_CREDENTIALS` does not have it, because login does not use a token.

### 56. A token must have every claim, and only HS256

- **Decided by:** Parth. Claude added the missing `iat` case.
- **Choice:** `read_access_token` accepts a token only if it is signed with HS256 and has `sub`, `exp` and `iat`, and `sub` is a number. Anything else gives 401 `INVALID_TOKEN`. All PyJWT token errors are caught through their common parent `jwt.InvalidTokenError`.
- **Why:** Before this, a token without `exp` was accepted for ever (200), and a token without `sub`, with a `sub` like `abc`, or with `alg: none` crashed with 500.
- **How it is tested:** one parametrized test, `test_me_rejects_invalid_token`. Each case changes one thing in an otherwise valid token, and first checks that the untouched token gives 200.
- **Cost:** The cases `wrong_secret` and `malformed` repeated two older tests, `test_me_rejects_token_with_wrong_signature` and `test_me_rejects_malformed_token`. Parth agreed to remove those two in the refactor after the GREEN.

### 57. Frontend design agreed, except the live timer

- **Decided by:** Parth, on 2026-12-12, from the questions in `docs/frontend-design.md`. Claude gave a suggestion for each; Parth took them all.
- **Agreed:** The whole design in `docs/frontend-design.md`, including the assumptions for its other questions (Q4, Q5, Q8, Q9, Q11 to Q15).
- **Still pending:** The live timer, `useNow`, that disables Book when an event starts while the page is open. Decide before that test is written.
- **How it was made:** One agent wrote the design. A second agent audits it, and the findings go back to the first. Any product choice comes to Parth.

### 58. The frontend uses react-router-dom

- **Decided by:** Parth (Q1).
- **Why:** The app has several pages and each role lands on a different one. React Router is the usual way to do this. Added to the stack in `CLAUDE.md`.

### 59. Book and Edit are dialogs, not pages

- **Decided by:** Parth (Q2).
- **Choice:** Book, Edit, Add seats and Delete open as dialogs on the list.
- **Other option:** Their own pages, which need a new `GET /events/{id}` so the page can load its event after a reload.
- **Why:** The list already has every field the dialogs need, so no new endpoint.

### 60. After registering, the user logs in

- **Decided by:** Parth (Q3).
- **Choice:** Register opens the login page with the email filled in.
- **Other option:** Log in automatically. Register returns no token, so that needs a second request with the password still kept in the form.

### 61. Two actions ask for confirmation

- **Decided by:** Parth (Q6, Q7).
- **Choice:** Cancelling a booking asks first, because it cannot be undone. Root removing admin rights asks first. Giving admin rights does not.
- **Cost:** The planned test "Cancelling shows the booking as cancelled" gets one more step: confirm.

### 62. Prices are shown in rupees

- **Decided by:** Parth (Q10).
- **Choice:** ₹ (INR), set in one constant in the frontend. The price is formatted from the decimal string the API sends, never through `Number`, so no value is ever rounded by floating point (NFR-DATA-04).
- **Later:** Parth may change where this comes from later (he mentioned a CDN). For now it is a constant.

### 63. Known limitation: a started event cannot be deleted from the UI

> **Replaced by decision 64**, the same day: instead of accepting the limitation, started events became read-only.

- **Decided by:** Parth (C1).
- **Problem:** FR-EVT-11 lets an admin delete a started event that has no bookings. But list and search return only upcoming events (FR-EVT-07, FR-SRCH-06), so the UI never shows a started event.
- **Choice:** Accept it. The rule works through the API and is tested there. An admin view of past events can come later.

### 64. Started events are read-only

- **Decided by:** Parth, on 2026-12-12, after the design agent found conflict C1.
- **Choice:** FR-EVT-11 (same ID) now says an admin can delete an event only if it has not started and has no bookings. Deleting a started event gets 409 `EVENT_STARTED`. It is checked before `EVENT_HAS_BOOKINGS`, the same order as for updating.
- **Other option:** Keep decision 45 and accept that the UI can never delete a started event (decision 63).
- **Why it is good:** List and search show only upcoming events, so the UI never shows a started event. A rule the UI can never use was only a back door through the API. Now every change to a started event is refused the same way: update, add seats and delete.
- **Cost:** One more check, inside the same row lock as the other delete checks. The test `test_admin_deletes_started_event_without_bookings` is replaced by `test_delete_event_rejects_started_event`.
- **Later:** An admin view of past events is a possible future improvement.

### 65. The started check runs every 30 seconds

- **Decided by:** Parth, from the audit's comparison. This settles the live timer left open in decision 57.
- **Choice:** `useNow(30_000)`: the page checks the time every 30 seconds, and disables Book (and Confirm in an open booking dialog) for an event that has started.
- **Other options:** A timer that wakes at the soonest start. It is exact to about a second, but it needs scheduling, re-scheduling and splitting of waits over 24.8 days. Or no live update at all, which breaks FR-UI-06.
- **Why it is good:** It meets FR-UI-06 with one `setInterval`, and a test only needs `advanceTimersByTime(30_000)`. For the few seconds it can be late, the server's 409 `EVENT_STARTED` gives a clear message.

### 66. Rupees use Indian grouping

- **Decided by:** Parth (Q16).
- **Choice:** Prices use Indian grouping, as `en-IN` does: ₹99,99,99,999.99. `money.ts` formats the decimal string by hand, so it never goes through `Number` (decision 62).

### 67. Tailwind v4

- **Decided by:** Parth (Q17).
- **Choice:** Tailwind v4, the current version. Its theme is set in CSS with `@theme`, and it has no `tailwind.config.ts`. Its colours are OKLCH, so the contrast ratios in the design must be checked again when the theme is built. Added to `CLAUDE.md`.

### 68. A role change shows on screen after the next login

- **Decided by:** Parth (Q18).
- **Choice:** The screen does not ask for the role on every page change. A user who is made admin sees the admin controls after they log in again. An admin who is made a user gets 403 from the API on the next admin action. The screen then shows "You no longer have permission for this action." and calls `GET /auth/me` once for the current role, so the page shows the right controls or sends the person to their home page. This is what `frontend-design.md` section 5 says (Q8, decision 57).
- **Other option:** Call `/auth/me` on every page change. More requests for a rare event.
- **Changed:** The first version left out the `/auth/me` call after a 403, which section 5 already had. Parth asked for the two to match.
- **Safe because:** The API reads the role from the database on every request (decision 11), so the old role is never trusted.

### 69. Every error order has a test

- **Decided by:** Parth. Claude found that `api.md` lists the error order but no test checked it.
- **Choice:** Six tests, one per order, in Steps 3 and 4: update, add seats, book, two for cancel, and delete. Each sends a request that breaks two rules and checks that the first one in `api.md` wins.
- **General order:** Parth added two tests on `POST /events` in Step 3: no token with a bad body gives 401, and a user with a bad body gives 403. Both check that 422 does not come first. The 404 part of the order is not tested yet.

### 70. Seeding root follows the register rules and never promotes

- **Decided by:** Parth, from Claude's questions.
- **Choice:**
  - The seed script checks `ROOT_NAME`, `ROOT_EMAIL` and `ROOT_PASSWORD` with the register rules, and stops with a clear error if one is wrong or missing.
  - The email is saved in lowercase, the same way register saves it.
  - If root already exists, the script changes nothing.
  - If `ROOT_EMAIL` already belongs to a user or admin, the script stops with an error and changes nothing.
  - **Order of checks (Parth):** first, does any root exist? Then print "Nothing changed" and stop, even if `ROOT_EMAIL` is different. Next, is the email taken? Then stop with an error. Otherwise create root. "A root exists" is checked by role, not by catching `EmailAlreadyRegistered`, because a different `ROOT_EMAIL` would not raise that error.
- **Why it never promotes:** Anyone can register. If the script turned an existing account into root, someone could register the root email first, wait for the seed, and become root.
- **Reuse:** Parth asked to reuse `normalize_email` and `hash_password`. They do not exist yet: register lowercases and hashes inline. So a refactor moves them into functions first, and then the seed uses them.
- **`.env.example`:** has the three names with empty values. The real values are only in `backend/.env`.

### 71. The one-root index is named `uq_users_one_root`

- **Decided by:** Claude proposed it. Parth agreed and asked for the naming rule in `DBdesign.md`.
- **Choice:** The partial unique index that allows only one root is named by hand, `uq_users_one_root`.
- **Other option:** The naming convention's index name, `ix_users_role`, which hides that it is a uniqueness rule.
- **Why it is good:** The name says what the rule does. Error messages and tests can match it.

### 72. Root's user list is in id order

- **Decided by:** Parth, from Claude's suggestion.
- **Choice:** `GET /root/users` returns users ordered by `id`, oldest first. Root, made by the seed, is first.
- **Why:** `api.md` named no order, so a test could pass or fail depending on the database. A fixed order also keeps the frontend list stable.

### 73. No separate test for hashes in the user list

- **Decided by:** Parth, from Claude's suggestion.
- **Choice:** `test_user_list_does_not_contain_password_hashes` is removed from the plan. `test_root_lists_users` checks the whole body with `==`, so any extra field, a hash included, fails it. NFR-SEC-01 is now linked to that test, as it is for `test_register_returns_created_user`.
- **Why:** The separate test could never fail when the first one passes.

### 74. The role change request takes any text until its own test

- **Decided by:** Claude, during GREEN for `test_root_makes_user_an_admin`.
- **Choice:** `RoleChangeRequest.role` is a plain `str` for now. The plan in chat said `Literal["admin", "user"]`. The limit comes with `test_change_role_rejects_root_as_new_role`.
- **Why:** Strict TDD: the first test only sends `admin`, so the limit is not needed yet. Adding it now would make the 422 test pass at once, and it would never be seen failing. Until then `root` or an unknown role reaches the database, where the one-root index or the `ck_users_role_valid` check stops it with a 500.

### 75. Ruff checks and formats the backend

- **Decided by:** Parth asked for ruff. Claude chose the settings.
- **Choice:** `ruff` is a dev dependency. `[tool.ruff]` in `pyproject.toml` sets only `line-length = 100`, the width the code already used. The rules are ruff's defaults. `AppError.headers` is now `ClassVar[dict[str, str]]`, because ruff warns about a mutable value shared by every instance (RUF012). Nothing changes it, so behaviour stays the same.
- **Why:** The code had no linter, and small format slips (extra blank lines, one line too long) went unnoticed. Check with `uv run ruff check .` and `uv run ruff format --check .` in `backend`.

### 76. One parametrized test for changing a role

- **Decided by:** Parth, from Claude's suggestion.
- **Choice:** `test_root_makes_user_an_admin` and `test_root_makes_admin_a_user` are now one test, `test_root_changes_role`, with two cases: user to admin and admin to user.
- **Why:** Both check one rule, that root sets the role it is sent. Only the input differs, and CLAUDE.md asks for one parametrized test then. The second case passed at once, so it was checked on a copy of the code that always saved `admin`: the admin to user case failed there.

### 77. One test for every role root cannot set

- **Decided by:** Parth, from Claude's suggestion.
- **Choice:** `test_change_role_rejects_root_as_new_role` became `test_change_role_rejects_invalid_new_role`, with four cases: `root`, an unknown role (`manager`), the wrong case (`Admin`) and an empty role. Each gets 422 `VALIDATION_ERROR`, and the role stays `user`. `api.md` now lists this among the 422 causes.
- **Why:** They all break one rule: the new role is `admin` or `user`. Testing only `root` would let an unknown role still reach the database and give 500 (decision 74).

### 78. The events table gets its database checks from the start

- **Decided by:** Parth, from Claude's suggestion.
- **Choice:** The migration that creates `events` also adds `uq_events_code` and the checks `ck_events_code_uppercase`, `ck_events_category_valid`, `ck_events_price_not_negative` and `ck_events_seats_available_not_negative`. They do not each wait for a failing test. The indexes for listing and search come later, each in its own migration with its step.
- **Why:** The checks are the database design in `DBdesign.md`, a second line of defence, not behaviour the API shows. The users table got its checks the same way. Every rule the API returns as an error still comes with its own test.

### 79. Responses convert date-times to UTC

- **Decided by:** Parth asked that `starts_at` always comes back in UTC with `Z`, whatever the database's time zone. Claude chose where.
- **Choice:** The response schema converts every date-time to UTC. The connection's time zone is not set. `test_create_event_returns_utc_when_database_time_zone_differs` runs the API with a database session in `Asia/Kolkata` and expects `Z`. NFR-DATA-05 and `DBdesign.md` now say this.
- **Why:** PostgreSQL returns a `TIMESTAMPTZ` in the connection's time zone. The test database is in UTC, so without this test a server in another time zone would return `+05:30` and no test would notice. Converting in the response covers every source in one place: values read from the database, and also a `+05:30` time the request sent (`test_create_event_returns_start_in_utc`). Setting the connection to UTC would cover only the first, and only for connections made by our engine.
- **Cost:** Every response schema with a date-time must use the converting type.

### 80. A repository test for database errors other than a duplicate code

- **Decided by:** Parth, from Claude's suggestion.
- **Choice:** `test_add_event_passes_on_other_database_errors` calls `events.add_event` directly with the lowercase code `rock-01` and expects the `IntegrityError` for `ck_events_code_uppercase`.
- **Why:** `add_event` turns only `uq_events_code` into `EVENT_CODE_TAKEN` and raises every other database error as it is. Once the API validates its input, no request can reach that line, so only a direct call can test it. The test also shows that the uppercase check from decision 78 works. It passed at once. On a copy that turned every `IntegrityError` into `EventCodeTaken`, it failed with `EventCodeTaken`.

### 81. Event text is trimmed, and only spaces counts as empty

- **Decided by:** Parth, from Claude's suggestion.
- **Choice:** Event `code`, `name` and `venue` lose the spaces at both ends before they are checked and saved. A value that is empty or only spaces gets 422. `api.md` says this in its Limits table.
- **Why:** It is the rule user names already follow. `"   "` is no more a name than `""`. Trimming also stops `"ROCK-01 "` from being saved as a different code from `"ROCK-01"`.
- **Cost:** `" Rock Night "` is saved as `"Rock Night"`, so the API does not keep spaces at the ends that an admin typed.

### 82. Trimming has its own tests

- **Decided by:** Parth, from Claude's suggestion.
- **Choice:** `test_create_event_trims_text` (code, name and venue) and `test_register_trims_name` check that spaces at both ends are removed from what is saved and returned.
- **Why:** The blank tests only check that a value of spaces is rejected. A validator that rejected blank values but saved the rest untrimmed would pass them. Both tests passed at once. On a copy with exactly that validator, all eight blank cases still passed and all four trim cases failed, such as `'  ROCK-01  ' == 'ROCK-01'`.

### 83. Test the unknown category before the five known ones

- **Decided by:** Parth, from Claude's suggestion.
- **Choice:** `test_create_event_rejects_unknown_category` now comes before `test_create_event_accepts_each_category` in the plan.
- **Why:** While category accepts any text, the test for the five categories would pass at once and drive no code. Rejecting unknown categories first brings in the fixed list. The five-category test then checks that no category was left out of it.

### 84. Claude commits each step

- **Decided by:** Parth.
- **Choice:** From `a703567` (test: add failing test for a negative event price) on, Claude runs `git commit` after every step, with only that step's files and the co-author trailer. Claude never pushes. Before this, Claude only wrote the commit messages and Parth committed from the host. The author is set in this repository's own git config, not the global one.
- **Why:** Parth was copying every message by hand, and twice a RED was left uncommitted until after its GREEN. With direct mode the commits land in the host repository at once. Pushing stays with Parth, because it publishes the work.

### 85. The co-author line uses Anthropic's address

- **Decided by:** Parth.
- **Choice:** From the commit after `fd46919` (feat: reject a negative event price) on, every commit ends with `Co-authored-by: Claude <noreply@anthropic.com>`, not `Co-authored-by: Claude <AI@users.noreply.github.com>` (decision 42). `CLAUDE.md` says this. On 2026-12-12 Parth then rewrote the whole history with `git filter-branch`, so every earlier commit that had the old line now has the new one, and `origin` has the rewritten history. The 15 earliest commits never had a co-author line and still have none.
- **Why:** `noreply@anthropic.com` is the address Claude's commits use, so GitHub can link the co-author to Claude. The spec's example address is a placeholder next to "AI Tool Name", and the spec only asks that the AI is named as a co-author.
- **Cost:** The rewrite changed every commit hash, so hashes written in the docs before it pointed nowhere. They were replaced, and the docs now give each commit's subject next to its hash, so a commit can be found even if its hash changes again (rule in `CLAUDE.md`).

### 86. Validation and error tests run without stopping

- **Decided by:** Parth.
- **Choice:** Tests that only check validation, limits or an error response go RED, commit, GREEN, commit, and on to the next, without waiting for Parth between steps. Claude still stops when a test needs a design choice, fails for an unexpected reason, something could be improved, or a section of the test plan ends. Parth added the stop for improvements after the first two cycles. A test that passes at once is still checked on a temporary copy of the code that breaks its rule. Both rules are in `CLAUDE.md`.
- **Why:** These tests follow the plan and `api.md` closely, so stopping after each step added waiting without adding decisions. Each step is still its own commit, so every step can be reviewed in the history.
- **Changed by decision 104:** every test now runs without stopping when it follows the plan.

### 87. Eight added frontend tests and two backend tests from the frontend review

- **Decided by:** Parth, from the suggestions in `frontend-design.md` section 10 and section 11.
- **Choice:** Of the suggested frontend tests, these eight stay: money multiplied from strings, a local date-time sent with a time zone, a 401 logging out before Step 6, returning to the page after login, root sent from `/` to `/users`, a message for every error code, a network failure message, and a reversed range not sent. The others are dropped. The backend plan gets `test_validation_error_message_has_no_value_error_prefix` (gap C2) and `test_search_accepts_date_to_with_milliseconds` (Q14).
- **Why:** The eight cover money, time, sessions and error handling, where a mistake is easy and hard to see. Each of the two backend tests checks something the frontend depends on: plain messages it can show, and the `23:59:59.999` end of a day it sends.
- **Cost:** Some designed behaviour now has no planned test, such as focus returning after a dialog closes. The role reload after a 403 was dropped here too.
- **Changed by decision 88:** the 403 reload test is back, so nine added tests stay, and all nine are in the test plan.

### 88. The 403 reload test comes back, and the added frontend tests join the test plan

- **Decided by:** Parth, after Claude pointed out that decision 68 depends on a test that decision 87 dropped.
- **Choice:** "A 403 reloads the current user and hides controls the role lost" is kept, so nine added frontend tests stay. All nine are now in `test-plan.md` Step 5 under "Added from the frontend design", so the plan lists every test we will write.
- **Why:** Decision 68 accepts that a new role shows only after the next login, because a demoted admin's first 403 reloads the role. Without a test, nothing checks that this reload happens. A test only in `frontend-design.md` is easy to miss when working from the plan.

### 89. The `Value error, ` prefix goes before the event list

- **Decided by:** Parth.
- **Choice:** `test_validation_error_message_has_no_value_error_prefix` and its fix were done right after the create-event tests, not at the start of Step 5. The API's validation handler removes the prefix with `removeprefix`, so `password: Value error, must be at most 72 bytes` becomes `password: must be at most 72 bytes`. The test stays listed under Step 5 in the plan, marked done.
- **Why:** The create-event tests added a second message with the prefix (`starts_at: Value error, must be in the future`), and every new validator would add another. Fixing it once now keeps all later messages clean.
- **Other option:** Raise `PydanticCustomError` in each validator. That needs every validator to remember it, while the handler covers them all in one place.
- **RED:** `'password: Value error, must be at most 72 bytes' == 'password: must be at most 72 bytes'`.

### 90. The first list test saves events straight to the database and checks the whole page

- **Decided by:** Parth chose to check all four page fields. Claude chose the helper.
- **Choice:** `test_list_returns_only_upcoming_events` saves a past and an upcoming event with a new helper, `save_event(code, starts_at)`, then lists as a user. It checks the codes in `items` and that the rest of the page is exactly `total` 1, `limit` 20, `offset` 0. Commits: `26b10ea` (test: add failing test for listing only upcoming events), `97c053b` (feat: list upcoming events one page at a time).
- **Why the helper:** The API refuses a start in the past, so a past event can only be saved directly. `token_for_role` always registers the same email, so one test cannot get both an admin token to create events and a user token to list them.
- **Why all four fields:** `CLAUDE.md` says lists return exactly `items`, `total`, `limit` and `offset`. The first test fixes that shape, so later tests only check what they are about.
- **GREEN:** `EventPage` schema, `PAGE_LIMIT_DEFAULT = 20` in `limits.py`, and two repository functions: one lists events with `starts_at > now`, one counts them. The service takes `now` once and passes the same value to both, so the list and the total agree. `offset` is fixed at 0 until a test asks for it.
- **Later (Parth):** when the booking tests need two users, `token_for_role` gets an email parameter in a refactor step.

### 91. Root is kept out of the event list only with its own test

- **Decided by:** Parth, from Claude's recommendation.
- **Choice:** The list route only needs a logged-in person for now, through `dependencies=[Depends(get_current_user)]`. Root is refused when `test_list_rejects_root` is written and fails, as `require_admin` came with its own test in create event.
- **Why:** Adding the role check in the first GREEN would be code no failing test asked for.
- **Style:** The check sits in `dependencies=[...]`, like the create route, instead of an unused `user` parameter.

### 92. Order by start time comes before the index

- **Decided by:** Parth. Claude had planned the index commit first.
- **Choice:** `test_list_is_ordered_by_start_time` is done before the index. The index then gets its own commit of type `perf:`, with `EXPLAIN` run once with `enable_seqscan = off`, because PostgreSQL reads a small table without the index.
- **Why:** Before the query has `ORDER BY`, `EXPLAIN` could only show the index used for `starts_at > now`. After it, one `EXPLAIN` shows the index both filtering and giving the order, with no separate sort step.
- **RED:** `['LATE-01', 'SOON-01', 'NEXT-01'] == ['SOON-01', 'NEXT-01', 'LATE-01']`, in `4c297b3` (test: add failing test for listing events by start time). The events are saved in an order that differs from start order, so the order they were saved in cannot pass the test.
- **GREEN:** `.order_by(Event.starts_at)` in `list_upcoming_events`, in `3ea6605` (feat: list events soonest first).
- **Not yet:** Ties ordered by `id` (`api.md`) wait for `test_sort_orders_ties_by_id`. The GREEN orders by `starts_at` only.
- **Index name:** `ix_events_starts_at`, from the naming convention `ix_<table>_<first column>` in `DBdesign.md`.
- **Index:** `0398b35` (perf: index events by start time for the upcoming list). Migration `0004` and an `Index` on the model. `alembic check` found no differences, and downgrade to `0003` and upgrade to head both worked.
- **EXPLAIN** of the list query on `tickets_test`, with `enable_seqscan = off`:
  - Without the index: `Limit` → `Sort` (key `starts_at`) → `Seq Scan on events` with the `starts_at > now` filter.
  - With the index: `Limit` → `Index Scan using ix_events_starts_at`, with `starts_at > now` as the index condition and no `Sort`.
  - With the index, PostgreSQL used it even with `enable_seqscan = on`, because the emptied test table has no statistics. With real data and few rows it can still choose a sequence scan, so the check in the test plan keeps `enable_seqscan = off`.

### 93. Only users and admins can list events, by an allowlist

- **Decided by:** Parth, from Claude's recommendation.
- **Choice:** A new dependency, `require_member`, lets in a person whose role is `user` or `admin` and refuses everyone else with 403. It names the roles allowed (`role in ("user", "admin")`), not the one refused (`role != "root"`). The name comes from the "member" access level in `api.md`.
- **Why:** Deny by default. A role added later gets no access until someone decides it should, instead of getting in because it is not `root`.
- **`test_admin_can_list_events`:** `797133f` (test: check an admin can list events). It passed at once, because the route only needed a login. On a copy that let only `user` in, it failed with `403 == 200`. The test also checks the admin sees the event, not only 200.
- **`test_list_rejects_root`:** RED `200 == 403` in `54dfd25` (test: add failing test for root listing events). GREEN in `7f29ce7` (feat: let only users and admins list events): `require_member` in `dependencies.py`, used by the list route in place of `get_current_user`.
- **`test_list_rejects_missing_token`:** `fbe7f45` (test: check listing events needs a token). It passed at once. On a copy of the route with no login check, it failed with `200 == 401`, and the root test with `200 == 403`.

### 94. Search uses `require_member` from the start

- **Decided by:** Parth. Claude had suggested using only `get_current_user` on the search route first, so that `test_search_rejects_root` would fail.
- **Choice:** The search route gets `require_member` when it is created. Its root and missing token tests may then pass at once, and are checked on a copy of the code that breaks the rule, as `CLAUDE.md` says.
- **Why:** Writing weaker code on purpose only to get a RED is not "minimum code". The rule already exists, and the check on a copy proves the test can fail just as well.

### 95. The test plan shows which tests are done

- **Decided by:** Parth asked for the plan to be kept up to date. Claude chose the form.
- **Choice:** Every test table in `test-plan.md` has a **Status** column, which says "Done" when the test is written and passing. It is updated with each test's commit.
- **How it was filled:** The test names in `backend/tests` were compared with the plan. All 77 are in the plan and were marked. No test in the code is missing from the plan.

### 96. Every request body rejects unknown fields, and updating an event with seats gets 422

- **Decided by:** Parth, from Claude's recommendation.
- **Found by:** Claude, while drafting the update event tests. The plan said seats sent to `PUT /events/{id}` are ignored, but every request schema in the code uses `extra="forbid"`: register, login, role change and create event. `api.md` and decision 34 still said only registering does.
- **Choice:** `PUT /events/{id}` with `seats_available` in the body gets 422, and the seats stay the same. The test is now `test_update_event_rejects_seats`. `api.md` says extra fields in any request body get 422.
- **Why:** The same rule on every endpoint. An admin who sends seats learns they were not changed and that Add seats is the way to change them. Ignoring them would look like the change worked.
- **Other option:** Ignore the field, with `extra="ignore"` on this one schema. Quiet, and different from every other request.
- **Also:** `test_create_event_rejects_unknown_field` is added. The create schema already forbade extra fields, but no test checked it. Behaviour in the code needs a test. `bb97762` (test: check creating an event rejects an unknown field): it passed at once, and on a copy with `extra="ignore"` it failed with `201 == 422`.

### 97. The update lock is checked by review, and tested with booking

- **Decided by:** Parth, from Claude's recommendation.
- **Choice:** Updating an event locks its row first (`SELECT ... FOR UPDATE`), as `CLAUDE.md` says. No update test checks the lock. It is checked by reading the code.
- **Why:** The real race is in booking, where two requests can take the last seats. The simultaneous booking tests in Step 4 use the same repository function, so they will cover the lock.
- **Cost:** Until Step 4, removing the lock would not fail any test.

### 98. The update schema is the create schema without seats

- **Decided by:** Claude, in the GREEN of `test_admin_updates_event`. Parth agreed to the plan.
- **RED:** `7c1c749` (test: add failing test for an admin updating an event) failed with `404 == 200`. Claude had expected 405, but no route had a path like `/events/{id}` yet, so FastAPI gave its own 404 (`{"detail": "Not Found"}`).
- **GREEN:** `9190e9a` (feat: let an admin update an event's details). `EventUpdateRequest` holds the details and the start time check. `EventCreateRequest` inherits it and adds only `seats_available`, so the limits and checks are written once. The repository's `get_event_for_update` reads the event with `FOR UPDATE` (decision 97). The service sets each field and stores the code in uppercase.
- **Comes with later tests:** a missing event (404), a started event (409 `EVENT_STARTED`) and a code another event uses (409). Until then they give 500.
- **Pass at once later:** because of the shared schema, the update tests for a past start, values over limits and `seats_available` will pass when written. As decision 94 says, they are checked on a copy of the code that breaks the rule, not made to fail with weaker code.

### 99. A missing path or wrong method gets the standard error format

- **Decided by:** Parth, from Claude's finding.
- **Found:** The update RED showed that a path the API does not have gets FastAPI's `{"detail": "Not Found"}`, not `{"error": {"code", "message"}}`. A wrong method gets `{"detail": "Method Not Allowed"}` in the same way.
- **Choice:** A handler for Starlette's `HTTPException` returns 404 `NOT_FOUND` and 405 `METHOD_NOT_ALLOWED` in the standard format. Two tests, in a new section after the update event tests. `api.md` lists `METHOD_NOT_ALLOWED`, and the frontend shows the general message for it.
- **Why:** Every error from the API has one format, so the frontend can always read `error.code`. It also means a 404 test must check `NOT_FOUND`, not only the status, or a mistyped route would pass it.

### 100. The update event tests, one by one

- **Decided by:** Parth agreed the order and that access, validation and error tests run without stopping.
- **Helpers:** `save_event` now returns the event's id and starts in 30 days by default, so a test without an admin token still has an event to change. `saved_event(id)` reads an event from the database, so a refused request can be shown to have left it alone. `update_details()` in the test file is the create request without seats, with a new name.
- **Docs in the same commit:** from here, each test's commit also marks it Done in the test plan and adds its line below.

Each test, with its commit and how it was shown to fail:
- `test_update_event_rejects_other_roles` (user, root): passed at once. On a copy of the route without `require_admin`, both cases failed with `200 == 403`.
- `test_update_event_rejects_missing_token`: passed at once. On a copy of the route without `require_admin`, it failed with `200 == 401`.
- `test_update_event_rejects_code_of_another_event`: RED `UniqueViolation` on `uq_events_code`, a 500, in `5edccfb` (test: add failing test for updating an event to another event's code). GREEN in `d2e0b6e` (feat: reject updating an event to another event's code): the flush and its `IntegrityError` check moved from `add_event` into `save_changes`, which create and update both use.
- `test_update_event_can_keep_its_own_code` (`ROCK-01`, `rock-01`): passed at once, because the unique constraint never compares a row with itself. On a copy that refused any event with the new code, itself included, both cases failed with `409 == 200`. The lower case case also checks that the code is saved in uppercase.
- `test_update_event_rejects_seats`: first failed with `200 == 422` because of the helper bug (see Mistakes), fixed in `5613d0d` (test: let update_details send seats_available when asked). After that it passed at once, and on a copy whose update schema had `extra="ignore"` it failed with `200 == 422`. It also checks seats and name stayed the same.
- `test_update_event_rejects_past_start`: passed at once, because the update schema has the start time check. On a copy whose check never raised, it failed with `200 == 422`.
- `test_update_event_rejects_started_event`: RED `200 == 409` in `e0e1167` (test: add failing test for updating an event that has started). GREEN in `0d782a6` (feat: reject updating an event that has started): `EventStarted` (409 `EVENT_STARTED`) in `errors.py`, and the service refuses an event whose `starts_at` is now or earlier. The check runs after the row lock, so the start time cannot change while it runs.
- `test_update_started_event_checks_start_before_code`: passed at once. On a copy that checked the start after saving the code, it failed with `'EVENT_CODE_TAKEN' == 'EVENT_STARTED'`. On the same copy `test_update_event_rejects_started_event` failed too (`200 == 409`), because the check then read the new start time. So that test also makes sure the check uses the saved start.
- `test_update_event_rejects_values_over_limits` (code 51, name 201, venue 201, price over the maximum, three decimals): passed at once, because the update schema has the limits. On a copy with every limit one step higher, all five failed: four with the database's own errors (`StringDataRightTruncation`, `NumericValueOutOfRange`), which would be a 500, and three decimals with `200 == 422`, because `NUMERIC(10,2)` rounds it without an error.
- `test_update_unknown_event`: RED `AttributeError: 'NoneType' object has no attribute 'starts_at'`, a 500, in `5c83a2e` (test: add failing test for updating an event that does not exist). GREEN in `61fc091` (feat: give 404 when updating an event that does not exist): the service raises `NotFound` when there is no such event. The test checks the `NOT_FOUND` code, so a route that does not exist (FastAPI's own 404) cannot pass it (decision 99).

### 101. Every error the API sends uses the standard format

- **Decided by:** Parth, from Claude's options. Parth chose the code names and added the 500 handler.
- **Choice:** A handler for Starlette's `HTTPException` gives 404 `NOT_FOUND`, 405 `METHOD_NOT_ALLOWED`, and for any other status keeps the status with the code `HTTP_ERROR`. A handler for any other exception gives 500 `INTERNAL_ERROR` with a fixed message and no traceback or exception text.
- **Why `HTTP_ERROR`:** `UNKNOWN_ERROR` is already the frontend's client-only code for a code it does not know. A different name keeps the two apart.
- **Other option:** Change only 404 and 405 and leave other statuses in FastAPI's format. Then the frontend could still get a body without `error.code`.
- **How the tests cause the errors:** The other-status and 500 tests replace a service function with one that raises (`monkeypatch`). The 500 test uses a `TestClient` with `raise_server_exceptions=False`, because by default the test client raises the server's exception instead of returning the 500 response.
- **Each test drives one branch:** the first GREEN handles only 404 and passes other statuses to FastAPI's own handler, so the 405 and `HTTP_ERROR` tests each fail first.

Each test, with its commit and how it was shown to fail:
- `test_unknown_path_uses_standard_error_format`: RED `{'detail': 'Not Found'}` in `c808714` (test: add failing test for the error format of an unknown path). The first draft failed with a bare `KeyError: 'error'`, so an `assert "error" in body, body` was added first to show the body. GREEN in `8068870` (feat: give an unknown path the standard 404 error): a handler for Starlette's `HTTPException` gives `NotFound` for 404 and passes other statuses to FastAPI's own handler.
- `test_wrong_method_uses_standard_error_format`: RED `{'detail': 'Method Not Allowed'}` in `2f58506` (test: add failing test for the error format of a wrong method). GREEN in `5f179ae` (feat: give a wrong method the standard 405 error): `MethodNotAllowed` (405 `METHOD_NOT_ALLOWED`) in `errors.py`, and the handler gives it for 405. It keeps Starlette's headers, `Allow` included, until the `Allow` test (decision 102).
- `test_wrong_method_lists_allowed_methods`: RED `{'POST'} == {'GET', 'POST'}` in `20761f0` (test: add failing test for the methods listed on a 405). GREEN in `f021e70` (feat: list every allowed method on a 405): `allowed_methods` in `main.py` (decision 102).
- `test_other_http_error_uses_standard_error_format`: the test replaces the list service with one that raises Starlette's `HTTPException(400)`. RED `{'detail': 'Bad Request'}` in `315f9c2` (test: add failing test for the error format of another HTTP error). GREEN in `b2b0d6f` (feat: give any other HTTP error the standard format): the handler's last line gives `HTTP_ERROR` with the same status and headers, in place of FastAPI's own handler. A first version used an `HttpError` class built on `AppError`, but it had no `status_code`, so raising it would have crashed the `AppError` handler. The code and message are written in the handler instead, as the validation handler does.
- `test_unexpected_error_gives_internal_error_without_details`: the list service is replaced with one that raises `RuntimeError("database password is hunter2")`. RED `'text/plain; charset=utf-8' == 'application/json'`, Starlette's plain `Internal Server Error`, in `d44b3c7` (test: add failing test for the error format of an unexpected error). GREEN in `9268e08` (feat: give unexpected errors a 500 without details): a handler for `Exception` gives 500 `INTERNAL_ERROR` with a fixed message. The test compares the whole body, so any exception text in it fails the test. Starlette raises the exception again after sending the response, so the server log still has the traceback.

### 102. A 405 lists every method the path accepts

- **Decided by:** Parth chose to build the full `Allow` header, if it took no more than 15 to 20 lines. Otherwise the header would be dropped and this entry would say that the RFC's MUST is broken.
- **Found:** A probe showed `DELETE /api/events` got `Allow: POST`, though `GET` works too. Starlette's router builds `Allow` from the first route whose path matches, and the list and create routes are separate routes. RFC 9110 says a 405 MUST list the methods the resource supports.
- **Choice:** `allowed_methods(request)` tries `GET`, `POST`, `PUT`, `PATCH` and `DELETE` on the request's path with each route's `matches()`, and lists those that fully match. The function is 14 lines with its docstring, so the header is kept and the RFC is followed.
- **First try:** Claude's first version looped over the routes and joined the `methods` of each partial match. It failed with `AttributeError: '_IncludedRouter' object has no attribute 'methods'`: in FastAPI 0.167, `include_router` wraps a router's routes in a private `_IncludedRouter`. Reading its private attributes would break on a FastAPI update, so the second version uses only the public `matches()`.
- **Limit:** Only these five methods are tried. No API route offers `HEAD` or `OPTIONS`, so they are never listed.

### 103. The delete event tests, and one function for the checks before any change

- **Decided by:** Parth.
- **Choice:** Delete gets `require_admin` and the row lock from its first GREEN. After the GREEN of `test_delete_event_rejects_started_event`, a REFACTOR step moves the lock, the `NotFound` check and the `EventStarted` check into one service function, `get_event_to_change(db, event_id)`, used by update and delete. Add seats uses it from its first GREEN.
- **Why then:** Before that, only update has the checks. After it, the same three checks would otherwise be written a second time, and a third time in add seats.
- **Not here:** deleting an event that has bookings waits for the bookings table in Step 4.

Each test, with its commit and how it was shown to fail:
- `test_admin_deletes_event_without_bookings`: RED `405 == 204` in `ace7927` (test: add failing test for an admin deleting an event), since `/events/{id}` had only `PUT`. GREEN in `04e8ce4` (feat: let an admin delete an event): `DELETE /events/{id}` with status 204 and an empty body, `require_admin`, the row lock from `get_event_for_update`, and `delete_event` in the repository.
- `test_delete_event_rejects_started_event`: RED `204 == 409` in `750497b` (test: add failing test for deleting an event that has started). GREEN in `ba36f94` (feat: reject deleting an event that has started): the delete service checks the start after the lock, the same check as update.
- `test_delete_unknown_event`: done before the refactor, out of plan order, so that the refactor would not change behaviour (a missing event gave 500 before it). RED `AttributeError: 'NoneType' object has no attribute 'starts_at'` in `ec1055a` (test: add failing test for deleting an event that does not exist). GREEN in `8380c0f` (feat: give 404 when deleting an event that does not exist): the delete service raises `NotFound`.
- **REFACTOR:** `get_event_to_change(db, event_id)` in the events service locks the row, raises `NotFound` and raises `EventStarted`. Update and delete call it. All 149 tests stayed green. It came after `test_delete_unknown_event`, not straight after the started test as planned: before that, delete had no `NotFound` check, so moving it into the shared function would have changed delete's behaviour in a refactor.
- `test_delete_event_rejects_other_roles` (user, root): passed at once. On a copy of the route without `require_admin`, both failed with `204 == 403`.
- `test_delete_event_rejects_missing_token`: passed at once. On the same copy it failed with `204 == 401`.

### 104. Whole sections run without stopping

- **Decided by:** Parth, during the delete event section.
- **Choice:** When a test's RED and GREEN follow the test plan and the docs, Claude does not stop between steps or tests, and works through the whole section. Claude stops only for a design question, a conflict between docs, or a test that fails or passes for an unexpected reason. An improvement Claude wants to suggest counts as a design question. Each section ends with a summary. `CLAUDE.md` says so in place of the old rule of stopping after each RED and GREEN.
- **Why:** Most stops in Step 3 ended with "go" and no change. The decisions came from the design questions, the doc conflicts and the unexpected failures, so those are the stops that stay.
- **Still the same:** one test per cycle, every failure shown, a commit after each step, and a check on a copy of the code for a test that passes at once.

### 105. The add seats tests

- **Decided by:** the test plan and `api.md`. Nothing needed a new choice.
- **Plan:** `POST /events/{id}/add-seats` with `{ "seats": n }`. The request schema forbids extra fields and takes `seats` as a strict whole number from 1 to `SEATS_MAX`, so `"5"` and `2.5` get 422. The service starts with `get_event_to_change` (decision 103), so the started and missing event tests pass at once and are checked on a copy of the code. A new total over `SEATS_MAX` gets 409 `SEATS_LIMIT_EXCEEDED`.

Each test, with its commit and how it was shown to fail:
- `test_admin_adds_seats`: RED `404 == 200` in `dcbd6bd` (test: add failing test for an admin adding seats), since the path did not exist. GREEN in `b4bc29c` (feat: let an admin add seats to an event): `AddSeatsRequest` with `seats: int` and extra fields forbidden, the service starting with `get_event_to_change`, and `POST /events/{id}/add-seats` with `require_admin`. The 1 to 100000 and strict int rules wait for `test_add_seats_rejects_invalid_number`.
- `test_add_seats_rejects_other_roles` (user, root): passed at once. On a copy of the route without `require_admin`, both failed with `200 == 403`.
- `test_add_seats_rejects_missing_token`: passed at once. On the same copy it failed with `200 == 401`.
- `test_add_seats_rejects_invalid_number` (`0`, `-1`, `2.5`, `"5"`, `100001`, missing): RED in `5a8438f` (test: add failing test for an invalid number of seats to add), GREEN in `cd32087` (feat: accept only a whole number from 1 to 100000 seats to add): four cases failed with `200 == 422`. `2.5` and a missing `seats` already got 422 from `int` and the required field. GREEN: `seats` is `Field(strict=True, ge=1, le=SEATS_MAX)`.
- `test_add_seats_rejects_started_event`: passed at once, because add seats starts with `get_event_to_change`. On a copy that only locked the row, it failed with `200 == 409`.
- `test_add_seats_rejects_total_over_100000`: RED `200 == 409` in `63dccbf` (test: add failing test for adding seats past 100000 in total), GREEN in `b1fcdf2` (feat: reject adding seats past 100000 in total): 120 + 99881 = 100001 seats were saved. GREEN: `SeatsLimitExceeded` (409 `SEATS_LIMIT_EXCEEDED`), checked after `get_event_to_change`, so after the lock and the start check.
- `test_add_seats_to_started_event_checks_start_before_limit`: passed at once. On a copy that checked the seats limit before the start, it failed with `'SEATS_LIMIT_EXCEEDED' == 'EVENT_STARTED'`.
- `test_add_seats_accepts_total_of_100000`: passed at once. On a copy whose check was `>=` instead of `>`, it failed with `409 == 200`.
- `test_add_seats_to_unknown_event`: passed at once. On the copy that only locked the row, it failed with `AttributeError: 'NoneType' object has no attribute 'seats_available'`, a 500.

### 106. Search: wildcards, blank text and dates without a time zone

- **Decided by:** Parth, from three gaps Claude found before the search section. Parth added the backslash case and the trimming.
- **Wildcards:** `ILIKE` treats `%` and `_` as wildcards and `\` as its escape character. The search escapes all three, so each matches only itself. `test_search_treats_percent_sign_as_text` became `test_search_treats_wildcards_as_text`, with a case for each. Parth added `\`: if it were not escaped, a search for `\` would escape the `%` after it, and match names that contain `%` instead. A classic bug.
- **Blank text:** spaces at both ends of `name` and `venue` are removed, and an empty value is no filter. New test: `test_search_treats_blank_text_as_no_filter`. Without trimming, `"   "` would search for three spaces.
- **Dates without a time zone:** `date_from` and `date_to` must have one (`CLAUDE.md`: date-times always have a time zone), so a date-time without one gets 422. New test: `test_search_rejects_date_without_time_zone`, because behaviour in the code needs a test.
- **Plan for the section:** the route has `require_member` from the start (decision 94), results are ordered by start time, and the page is 20 from 0 until the pages section. The trigram indexes come in a `perf:` commit after the venue test, with `EXPLAIN` and `enable_seqscan = off`. When search without filters is the list's query, the list calls search (FR-SRCH-06).

Each test, with its commit and how it was shown to fail:
- `test_search_by_part_of_name`: RED `405 == 200` in `450d018` (test: add failing test for searching events by part of the name), GREEN in `2e36498` (feat: search upcoming events by part of the name), because `/events/search` matched `/events/{event_id}`, which has only `PUT` and `DELETE`. GREEN: `EventSearchQuery` read from the query string with `Query()`, `GET /events/search` with `require_member`, and `search_conditions` in the repository with `ILIKE` on the name. The search route comes before the `/{event_id}` routes. `save_event` now takes other fields too.
- `test_search_by_part_of_venue`: RED `['ROCK-01', 'JAZZ-01'] == ['JAZZ-01']` in `5759835` (test: add failing test for searching events by part of the venue), GREEN in `e460dfe` (feat: search upcoming events by part of the venue), because the venue was ignored. GREEN: a `venue` filter. The repository now takes the whole `EventSearchQuery`, since more filters are coming.
- **Trigram indexes:** `1c61c9a` (perf: trigram indexes for searching event name and venue). Migration `0005` enables `pg_trgm` and adds GIN indexes `ix_events_name` and `ix_events_venue` with `gin_trgm_ops`, and the model has the same indexes. `alembic check` found no differences, and downgrade to `0004` and upgrade to head both worked. `EXPLAIN` with `enable_seqscan = off`:
  - Name search: `Bitmap Index Scan on ix_events_name` with the `ILIKE` as the index condition. Without the index, the same query used `ix_events_starts_at` and filtered the names row by row.
  - Venue search with the start time condition: PostgreSQL chose `ix_events_starts_at` both with and without the venue index. The emptied test table has no statistics, so the choice rests on guesses. A query with only the venue condition used `Bitmap Index Scan on ix_events_venue`, so the index works and PostgreSQL can choose it when it is cheaper.
  - A search of one or two characters has no trigram to look up, so it gains nothing from these indexes (`DBdesign.md`).
- `test_search_treats_wildcards_as_text` (`%`, `_`, `\`): RED in `688f449` (test: add failing test for search wildcards treated as text), GREEN in `d21eef6` (feat: match search wildcards as plain text). `%` and `_` returned every event. `\` returned no event: the pattern `%\%` escaped its last `%`, so it looked for names ending in `%`. Claude had expected names containing `%`, but either way the cause is the unescaped `\`. GREEN: `contains()` in the repository escapes `\` first, then `%` and `_`, and `ILIKE` gets `escape="\"`. Escaping `\` first keeps the backslashes added for `%` and `_` single.
- `test_search_treats_blank_text_as_no_filter` (name, venue; empty, spaces): RED in `4aff085` (test: add failing test for blank search text), GREEN in `f28b17c` (feat: treat blank search text as no filter): the two spaces cases failed with `[] == ['ROCK-01', 'JAZZ-01']`, because they searched for three spaces. The empty cases already passed, since `ILIKE '%%'` matches every name. GREEN: a `field_validator` on `name` and `venue` strips the text and turns empty text into `None`. Its first version also had an `if text is None` branch, which coverage showed never runs: Pydantic does not validate a default, and a query string cannot send `None`. It was removed before the commit.
- `test_search_by_category`: RED `['ROCK-01', 'TALK-01'] == ['TALK-01']` in `6fdd350` (test: add failing test for searching events by category). GREEN in `f16efda` (feat: search upcoming events by category): `category` in `EventSearchQuery` uses the same `EventCategory` type as create, and `SearchFilters.category` is an exact match.
- `test_search_rejects_unknown_category` (`festival`, `Concert`): passed at once, because search uses `EventCategory`. On a copy where `category` was any text, both failed with `200 == 422`.
- `test_search_by_date_range_includes_both_ends`: RED `['EARLY-01', …, 'LATE-01'] == ['FROM-01', 'TO-01']` in `01491ed` (test: add failing test for searching events by date range), GREEN in `965ae05` (feat: search upcoming events by date range). Events one second outside each end show the ends are exact. GREEN: `date_from` and `date_to` as `AwareDatetime`, and `>=` and `<=` on `starts_at`.
- `test_search_rejects_date_without_time_zone` (`date_from`, `date_to`): passed at once, because both are `AwareDatetime`. On a copy where they were plain `datetime`, both failed with `200 == 422`: PostgreSQL would have read the time in the session's time zone.
- `test_search_accepts_date_to_with_milliseconds`: passed at once. On a copy that accepted only whole seconds in `date_to`, it failed with the 422 `date_to: must be whole seconds`. An event one second after the end is left out, so the end is still exact.
- `test_search_by_price_range_includes_both_ends`: RED `['CHEAP-01', …, 'DEAR-01'] == ['MIN-01', 'MAX-01']` in `3f9cb6e` (test: add failing test for searching events by price range), GREEN in `7003948` (feat: search upcoming events by price range). Prices one cent outside each end show the ends are exact. GREEN: `price_min` and `price_max` as `Decimal`, and `>=` and `<=` on `price`.
- `test_search_accepts_one_end_of_a_range` (`date_from`, `date_to`, `price_min`, `price_max`): passed at once, because each end is its own condition. On a copy that used a range only when both ends were given, all four failed with both events returned. The milliseconds test failed too, since it sends only `date_to`. The two tests with both ends still passed.
- `test_search_rejects_reversed_range` (dates, prices): RED `200 == 422` in `b4a750b` (test: add failing test for a reversed search range). GREEN in `0e43375` (feat: reject a reversed search range): a `model_validator` on `EventSearchQuery` refuses a low end after the high end. Equal ends are allowed. It checks `is not None`, because a `price_min` of 0 is falsy in Python and would otherwise be skipped. The 422 message reads `body: price_min must not be after price_max`: the handler labels an error with no field as `body`, though this one is in the query string. Left for Parth to decide (API message).
- `test_search_combines_filters`: passed at once, because every condition goes into one `WHERE` and SQLAlchemy joins them with `AND`. On a copy that joined the filters with `OR`, it failed with all three events returned.
- `test_search_leaves_out_past_events`: passed at once, because `search_conditions` always starts with `starts_at > now`. On a copy without that condition, it failed with `['PAST-01', 'SOON-01'] == ['SOON-01']`.
- **REFACTOR:** `f3b4038` (refactor: list upcoming events as a search with no filters). The list service calls `upcoming_page` with empty `SearchFilters`, the same function search uses, and the repository's own list and count functions are gone. All 192 tests stayed green.
- `test_search_without_filters_returns_all_upcoming_events`: passed at once, because after the refactor the list is a search with no filters. It checks the codes and that the whole page equals `GET /events`. On a copy where a search with no filters returned an empty page, it failed with `[] == ['SOON-01', 'LATE-01']`, and the blank text test failed too, since blank text is no filter.
- `test_search_without_matches_returns_empty_list`: passed at once, and checks the whole page. On a copy that raised `NotFound` when nothing matched, it failed with the 404 `NOT_FOUND` body.
- `test_search_rejects_root`: passed at once, because the route had `require_member` from the start (decision 94). On a copy without it, it failed with `200 == 403`.
- `test_search_rejects_missing_token`: passed at once. On the same copy it failed with `200 == 401`.

### 107. The frontend is built in parallel, on its own branch

- **Decided by:** Parth, during the search section. Claude gave the conditions.
- **Choice:** The frontend starts now, alongside Steps 3 and 4, on a `frontend` branch in its own git worktree, which Parth sets up and later merges into `main`. It starts with the parts whose API is finished: auth (register, login, logout), the session, the API client, `errorMessages` and the root users page. The dashboard (list, search, pages) and bookings wait until their backend sections are done.
- **Why parallel works:** Frontend tests mock the API modules, and `api.md` fixes the contract, so the frontend does not need a running backend.
- **Why these parts first:** their endpoints are built and tested. Search, pages and bookings can still change, and building against them now could mean doing the work twice.
- **Why a separate worktree:** two people committing in one working tree can mix each other's changes into a commit, and can collide on git's `index.lock`. On OneDrive, git has already shown one passing error (decision 105 section).
- **Also:** from now on Claude's `git add` names each file, never a whole folder. `CLAUDE.md` says so.
- **Cost:** the build order in `CLAUDE.md` no longer runs strictly one step after another, so it now says how the frontend fits in.

### 108. The repository gets its own search filters, and which choices Claude asks about

- **Decided by:** Parth, after Claude listed the choices it had made alone in the search section.
- **Layers:** the router reads `EventSearchQuery` from the query string. The service builds a `SearchFilters` dataclass from it, and the repository takes only `SearchFilters`. The database layer should not know the API's request schema. Done as a refactor in `c1f8b2f` (refactor: give the repository its own search filters), with all 176 tests green. Until then the repository imported `EventSearchQuery`, from `e460dfe` (feat: search upcoming events by part of the venue).
- **Which choices Claude asks about:** only those about layers, the API, the docs, data or security. Claude makes smaller choices itself, such as a helper's shape or which validator to use, and lists them in the section summary. `CLAUDE.md` says so.
- **Why:** Claude had made a layer choice (the repository taking an API schema) without asking, while asking about small things would slow every section down.

### 109. Two fixes after the search section

- **Decided by:** Parth, from two questions in the search summary.
- **Where a whole-request error is:** an error that belongs to no single field, such as a reversed range, was labelled `body:` even when it came from the query string. The handler now uses the error's own location (`query` or `body`) in that case. Errors in a body read the same as before. Test: `test_reversed_range_message_names_the_query`.
- **Price filters:** `price_min` and `price_max` take the event price rules: 0 to 99999999.99, at most two decimals. `frontend-design.md` Q15 already expects this. One parametrized test: `test_search_rejects_price_filter_over_limits`.
- **Text filters:** Q15 also gives `name` and `venue` a 200 character limit. Claude asked, and Parth agreed: the same limit as an event's name and venue, counted after trimming. One parametrized test: `test_search_rejects_text_over_limit`.

Each test, with its commit and how it was shown to fail:
- `test_reversed_range_message_names_the_query`: RED `'body: price_min must not be after price_max' == 'query: …'` in `6145d2f` (test: add failing test for the location in a whole-query error). GREEN in `03047d0` (feat: label a whole-query error with query, not body): the validation handler labels an error with no field by its location, `loc[0]`, instead of the fixed word `body`. A whole-body error has `loc[0] == "body"`, so it reads as before.
- `test_search_rejects_price_filter_over_limits` (`price_min`, `price_max`; negative, over the maximum, three decimals): RED in `466348b` (test: add failing test for price filters over the limits), GREEN in `9611118` (feat: apply the event price rules to price filters): all six failed with `200 == 422`. GREEN: one type, `EventPrice`, for an event's price and both price filters, so the rules are written once.
- `test_search_rejects_text_over_limit` (`name`, `venue`): RED in `a6e0b62` (test: add failing test for search text over the length limit), GREEN in `2687321` (feat: limit search text to the event name and venue length): both failed with `200 == 422`. GREEN: types `SearchName` and `SearchVenue`, with the event limits and `strip_whitespace`, but no minimum length. The constraints now do the trimming, so the blank text validator only turns an empty string into `None`.

### 110. One list of frontend tests

- **Decided by:** Parth. He and ChatGPT wrote a frontend checklist (16 sections, 0 Scaffold to 15 Extras). Claude matched it against the docs and suggested changes. Parth agreed to all of them.
- **What changed from the checklist:**
  - Sort order and "Book becomes disabled when the event starts while the page is open" moved out of Extras, into Dashboard and Booking. They are requirements (FR-UI-11, FR-UI-13, FR-UI-06), not extras.
  - "Moving to the next page keeps the filters" also keeps the sort order (FR-UI-11).
  - `INTERNAL_ERROR` keeps its own message, "Something went wrong on our side. Please try again.", as decided with decision 101. Only `METHOD_NOT_ALLOWED` and `HTTP_ERROR` get the general message.
  - "Every error code has its own message" became "maps to a message", since some codes share the general one.
  - Lines with two behaviours were split: the parsed body and 204; loading, "only root" and error on the users page; an admin sees the controls and a user does not; Next/Previous loading and being disabled; the local start time on the dashboard; the 403 message and the 403 reload. The last keeps "hides the controls the role lost", which Parth had asked to keep before.
  - Step 6's four frontend tests are section 16 of Step 5. Step 6 only points there.
- **Kept from the checklist and new to the plan:** several 401s log out once, no token in the console, the Not found page, `/login` sends a logged-in person home, and the `lib` tests.
- **Where the list lives:** `test-plan.md` Step 5 is the only list. The checklist is not committed, and Parth deletes it. `frontend-design.md` section 10 keeps its component mapping with a note that points to the plan.
- **Who changes it:** from now on only the frontend session changes the Step 5 rows. The backend session does not touch them, so the `main` and `frontend` branches do not conflict in `test-plan.md`.

### 111. Pages section

- **Tests run for the list and search:** a `url` fixture with two params, so each test in `tests/test_event_pages.py` runs once for `GET /events` and once for `GET /events/search`, as the plan says.

Each test, with its commit and how it was shown to fail:
- `test_page_has_exactly_the_agreed_keys`: passed at once, because `EventPage` was built with the four keys in the list section. On a copy with an extra `page` key it failed for both URLs with `{…, 'page'} == {…}`.
- `test_page_uses_defaults_without_parameters`: passed at once, because the fixed page of the list section used `PAGE_LIMIT_DEFAULT` and offset 0. On a copy with a default of 10 it failed with `(10, 0) == (20, 0)`.
- `test_default_page_is_first_20_events`: passed at once, for the same reason. On a copy without `.limit(limit)` it failed for both URLs: all 25 events came back.
- `test_last_page_returns_remaining_events`: RED in `06e9979` (test: add failing test for the last page of events), GREEN in `c6ccdae` (feat: read limit and offset for the event list and search): `offset` was not read, so the first page came back. GREEN: `EventPageQuery` (`limit`, `offset`) is read for the list, and `EventSearchQuery` extends it; the service passes the page to `upcoming_page`. No limits yet: the next tests add them. The two fake services in `test_error_format.py` took only `db` and broke on the new argument. They now take `*args`. The `crash` one had even kept passing, because the `TypeError` also gave a 500: a pass for the wrong reason.
- `test_limit_of_1_returns_one_event`: passed at once, after the GREEN above. On a copy where the query always used 20, it failed with both events on the page.
- `test_limit_of_100_is_accepted`: passed at once, since there was no maximum yet. It guards the edge of the maximum the next test adds. On a copy with `lt=100` it failed with a 422 (`limit: Input should be less than 100`).
- `test_page_rejects_invalid_limit` (`0`, `-1`, `101`, `2.5`, `abc`, empty): RED in `8f9c501` (test: add failing test for an invalid page limit), GREEN in `c2973bb` (feat: allow a page limit from 1 to 100): `0` and `101` gave `200 == 422`, and `-1` reached the database, which raised `LIMIT must not be negative` (a 500 in the app). `2.5`, `abc` and empty were already 422, because they are not whole numbers. GREEN: `limit` is `Field(ge=1, le=PAGE_LIMIT_MAX)`, with `PAGE_LIMIT_MAX = 100` in `limits.py`.
- `test_page_rejects_invalid_offset` (`-1`, `2.5`, `abc`, empty): RED in `ce25235` (test: add failing test for an invalid page offset), GREEN in `6d33f50` (feat: refuse a negative page offset): `-1` reached the database, which raised `OFFSET must not be negative`. The other three were already 422. GREEN: `offset` is `Field(ge=0)`.
- `test_offset_equal_to_total_is_empty`: passed at once, because the database returns no rows past the end. On a copy that raised `NotFound` for a page past the end, it failed with the 404 body.
- `test_offset_past_total_is_empty` (`4`, and `2**63`, one past the largest bigint): RED in `1d3d65d` (test: add failing test for an offset too large for the database), GREEN in `7817770` (feat: give an empty page past the end without asking the database): `4` passed, but `2**63` reached the database, which raised `bigint out of range` (a 500 in the app). GREEN: `upcoming_page` counts first and asks for the items only when `offset < total`. A page past the end is empty without a query, so no offset, however large, reaches PostgreSQL. Claude chose this over a maximum `offset`, because api.md says any offset past the end gives 200.
- **Found while writing `test_pages_show_each_event_once`:** `get_page` registers a user on every call, so a second call in one test failed inside `token_for_role` with a bare `AssertionError` (the registration got 409). `token_for_role` now shows the response when registration or login fails. Committed alone, all tests green, before the test that needed it.
- `test_pages_show_each_event_once`: passed at once, though the query orders only by `starts_at`. The reason: PostgreSQL reads through `ix_events_starts_at (starts_at, id)`, which gives tied rows in ID order. The test rewrites the even IDs first, so they are stored after the odd ones (`1, 3 … 25, 2, 4 … 24` by `ctid`), and it still passed, because the plan was an Index Scan (EXPLAIN in the scratchpad). On a copy that turned off index and bitmap scans it failed with `'EV-03' != 'EV-01'`; the same copy with `Event.id` added to the order passed. Claude stopped and asked, because the pass had a reason the plan did not expect. **Parth chose A:** keep the test, change no code now, and add `id` after every sort column in `test_sort_orders_ties_by_id`, where ties on price (no index) give a real RED. Until then the ID order of ties depends on the planner choosing the index.
- `test_total_leaves_out_past_events`: passed at once, because the count uses the same conditions as the items, `starts_at > now` first. On a copy whose count left out that first condition, it failed with `3 == 2`.
- `test_page_without_events_is_empty`: passed at once. On a copy that raised `NotFound` when nothing was upcoming, it failed with the 404 body.
- `test_missing_token_is_rejected_before_parameters_are_checked`: passed at once, because `require_member` is a route dependency, and FastAPI runs dependencies before it raises the query errors it collected. On a copy that checked the token in the route body instead, after the query was checked, it failed with `422 == 401`.
- `test_search_total_counts_only_matching_events`: passed at once, because the count and the items use the same `search_conditions`. On a copy whose count used only the time condition, it failed with `6 == 3`. A helper, `save_in_turn`, saves matching and other events one after another by start time.
- `test_search_second_page_keeps_filters`: passed at once. On a copy whose items query used only the time condition, page two started at the 21st event of either kind: `'ROCK-11' != 'ROCK-21'` at index 0, with Jazz events in the page.
- `test_search_pages_work_with_combined_filters`: passed at once. Each round has a match and three events that miss one filter each (name, category, price by one paisa). On a copy whose items query kept only the time and name conditions, it failed with `'SPORT-01' != 'ROCK-02'` at index 1.

### 112. Sort section

- **Shared test helpers:** `get_pages`, `get_page`, `codes`, `SEARCH_URL` and `store_even_ids_last` moved to `tests/helpers.py`, and the `url` fixture (list and search) to `conftest.py`, because the sort tests need them too.

- **Plans after the tie-break (EXPLAIN with seq scans off, in the scratchpad):** `starts_at, id` is a plain Index Scan on `ix_events_starts_at`, with no sort. `-starts_at, id` reads the index backwards and adds an Incremental Sort, which only orders rows with the same time. `price, id` sorts every matching row, because `price` has no index. That is fine at this size; an index on `(price, id)` can come later if the price sort gets slow.

Each test, with its commit and how it was shown to fail:
- `test_sort_orders_events` (`starts_at`, `-starts_at`, `price`, `-price`; list and search): RED in `89067c2` (test: add failing test for sorting events), GREEN in `17ec83d` (feat: sort the event list and search by start time or price): `sort` was not read, so six of the eight cases got the start order. GREEN: `sort` in `EventPageQuery` is a `Literal` of the four values, default `starts_at`. The service turns it into the repository's own `SortOrder(column, descending)`, as decision 108 did for filters, and the repository maps the column name to the model column. The `Literal` already refuses other values; `test_sort_rejects_unknown_value` will check that on a copy.
- `test_sort_orders_ties_by_id` (all four sorts; list and search): RED in `c1bdc39` (test: add failing test for sorting tied events by id), GREEN in `0624025` (feat: order tied events by id in every sort), with all events at the same time and price and the even IDs stored last. As decision 111 expected: `starts_at` passed through the index; `-starts_at` read the index backwards and gave `EV-10` first; `price` and `-price` gave storage order, `'EV-03' != 'EV-02'`. GREEN: `Event.id` after the sort column, always ascending. This also settles the tie order that `test_pages_show_each_event_once` relied on the index for.
- `test_sort_continues_on_next_page`: passed at once. Price order is the reverse of start order, with pages of three. On a copy that dropped the sort after the first page, page two was `['EV-04', 'EV-05', 'EV-06']` instead of `['EV-03', 'EV-02', 'EV-01']`.
- `test_sort_rejects_unknown_value` (`seats`, empty): passed at once, because `sort` was a `Literal` from its GREEN. On a copy where `sort` was any text, all four cases failed with `200 == 422`: the value was taken. With no events the items query is skipped, so the column lookup that would raise `KeyError` never ran.
- `test_search_sorts_only_matching_events`: passed at once. Rock and Jazz events are mixed, with the dearest event a Jazz one. On a copy whose items query used only the time condition, it failed with `'JAZZ-01' != 'ROCK-02'` at index 0.

### 113. CORS on main

- **Decided by:** Parth, after Claude asked who does the two CORS tests that were in Step 5.
- **Where:** Claude does them on `main`. The rows moved from Step 5 to a new "CORS" section at the end of Step 3, so Step 5 holds only frontend tests.
- **Preflight test (Parth):** a preflight `OPTIONS` with `Authorization` must get 200, so that our 405 handler (decision 101) never blocks it. Claude made it one parametrized test over every method the frontend sends: `GET`, `POST`, `PUT`, `DELETE` and `PATCH`, each asking for `Authorization` and `Content-Type`.
- **Origin from the environment (Parth):** `FRONTEND_ORIGIN`, read by `load_settings` like `JWT_SECRET`. Claude chose to stop the app when it is missing, as for `JWT_SECRET`, instead of a default, so a deploy never allows a wrong address by accident. Tests set `http://localhost:5173` in `conftest.py`, so they never depend on `.env`. **Parth must add `FRONTEND_ORIGIN=http://localhost:5173` to `backend/.env`;** Claude does not read or write `.env`.
- **Not yet:** credentials for the refresh cookie (frontend-design C3) come with Step 6.

Each test, with its commit and how it was shown to fail:
- `test_cors_allows_frontend_address`: RED in `189e8dd` (test: add failing test for CORS from the frontend address), GREEN in `d900232` (feat: allow browser requests from the frontend address): `None == 'http://localhost:5173'`. GREEN: `Settings.frontend_origin` from `FRONTEND_ORIGIN`, and `CORSMiddleware` with only that origin. Methods and headers are left at their defaults until the preflight test asks for them.
- `test_cors_does_not_allow_other_addresses`: passed at once, because the middleware lists only the frontend address. On a copy with `allow_origins=["*"]` it failed: the response had `access-control-allow-origin: *`.
- `test_cors_allows_preflight_with_authorization` (`GET`, `POST`, `PUT`, `DELETE`, `PATCH`): RED in `d55aa7e` (test: add failing test for a CORS preflight with Authorization), GREEN in `28d59d2` (feat: allow CORS preflights for the API methods and headers): the middleware answered 400 `Disallowed CORS headers` for `GET` and `Disallowed CORS method, headers` for the rest, because only its defaults were allowed. It never reached our 405 handler: the middleware answers a preflight before routing. GREEN: `allow_methods` lists the five methods the API uses and `allow_headers` lists `Authorization` and `Content-Type`.
- `test_settings_reject_missing_frontend_origin` (missing, empty): RED in `c57231c` (test: add failing test for settings without the frontend address), GREEN in `ef83c03` (feat: stop the app when the frontend address is not set): `DID NOT RAISE RuntimeError` for both. GREEN: `load_settings` raises when `FRONTEND_ORIGIN` is missing or empty, naming the variable, as it does for `JWT_SECRET`. The GREEN commit holds only `config.py`: the script that marks the plan did not find this row, whose name is followed by its file, so this docs commit came after.

### 114. Step 4: booking

- **`token_for_role` takes an email (Parth, asked during List events):** booking tests need two people, such as someone cancelling another person's booking. The helper registers and logs in with the given email and sets that person's role. Done as a refactor before the first booking test, all tests green.

Each test, with its commit and how it was shown to fail:
- `test_booking_returns_created_booking`: RED in `024e079` (test: add failing test for booking an event), GREEN in `b027fa4` (feat: book tickets for an event): 404, the path did not exist. GREEN: migration `0006` creates `bookings` as `DBdesign.md` says (foreign keys `ON DELETE RESTRICT`; checks `tickets >= 1`, `total_price >= 0`, `status IN (...)`), checked with downgrade, upgrade and `alembic check`. A new router, service and repository for bookings, so events code stays apart. `POST /events/{id}/book` locks the event row and saves the booking with `price × tickets`. The response nests a `BookedEvent` (id, code, name, venue, start). Still missing on purpose, for their own tests: seats going down, the 404 for an unknown event, ticket limits, and the started and not-enough-seats checks. The indexes on `bookings` come as `perf:` commits in their sections.
- `test_booking_is_stored_for_logged_in_user`: passed at once. It is the first test to use `token_for_role` with an email: another person registers first, and another event is saved first, so neither the booker nor the event has ID 1. On a copy that saved user 1 it failed with `('someone.els...ample.com', 2) == ('ananya@example.com', 2)`; on a copy that booked event 1, with `('ananya@example.com', 1) == ('ananya@example.com', 2)`.
- `test_booking_reduces_seats`: RED in `fbee547` (test: add failing test for booking reducing seats), GREEN in `75547aa` (feat: take booked tickets off the seats available): `10 == 7`. GREEN: the service takes the tickets off `seats_available` on the locked event row, in the same transaction as the booking.
- `test_admin_can_book`: passed at once, because `require_member` lets in users and admins. On a copy that let in only users it failed with the 403 `FORBIDDEN` body.
- `test_booking_rejects_root`: passed at once. On a copy where root counted as a member it failed with `201 == 403`.
- `test_booking_rejects_missing_token`: passed at once. On a copy that booked for the first user in the database instead of checking the token, the first version of the test failed only with `AttributeError`, because there was no user. The test now registers a user and sends no token, and the copy fails with `201 == 401`: the booking went through without a token.
- `test_booking_rejects_invalid_ticket_number` (`0`, `-1`, `2.5`, `"2"`, `100001`, missing): RED in `bc98fba` (test: add failing test for an invalid number of tickets), GREEN in `01da5f6` (feat: allow 1 to 100000 tickets, as whole numbers only): `0` and `-1` were stopped only by the database check `ck_bookings_tickets_positive`, and `100001` by `ck_events_seats_available_not_negative` (each a 500 in the app); `"2"` was booked (`201 == 422`). `2.5` and missing were already 422. GREEN: `tickets` is `Field(strict=True, ge=1, le=TICKETS_MAX)`, with `TICKETS_MAX = 100000` in `limits.py`, the same way `AddSeatsRequest` refuses text.
- `test_invalid_ticket_number_does_not_change_seats`: passed at once, because the request schema refuses bad tickets before the service runs. It uses `-1`, which would add a seat. On a copy that saved the seat change first and checked the tickets after, it failed with `11 == 10`.
- `test_booking_rejects_more_tickets_than_seats`: RED in `4c33529` (test: add failing test for booking more tickets than seats), GREEN in `638dbaf` (feat: refuse a booking with more tickets than seats): only the database check `ck_events_seats_available_not_negative` stopped the booking, a 500 in the app. GREEN: `NotEnoughSeats(available)`, whose message gives the seats left, as api.md shows; the service checks it on the locked row before taking the seats.
- `test_booking_too_many_tickets_does_not_change_seats`: passed at once, because the check comes before the seats change and nothing is committed on an error. On a copy that took the seats off (clamped at 0), committed, and checked after, it failed with `0 == 5`.
- `test_booking_all_remaining_seats`: passed at once. Claude moved it after `test_booking_rejects_more_tickets_than_seats`, so its copy could be the real off-by-one: with `>=` instead of `>`, booking the last 5 of 5 seats failed with the 409 `NOT_ENOUGH_SEATS` body.
- `test_lock_reads_fresh_seats_when_event_already_loaded` (decision 116): the first version passed at once, which Claude did not expect. A script showed why: the test loaded the event only inside an `assert`, and the session holds objects weakly, so the unused object was dropped and the lock built a new one. With the event kept in a variable, the script and the test both showed the old value: RED in `386c04a` (test: add failing test for a lock on an event already loaded), `10 == 3`. GREEN in `c219e0e` (fix: read the event row fresh when locking it): `get_event_for_update` passes `populate_existing=True`.
- `test_not_enough_seats_message_gives_seats_left` (5, 1 and 0 seats; decision 115): RED in `e90a244` (test: add failing test for the seats-left message), GREEN in `b56abff` (feat: word the seats-left message for one seat and none): `'Only 1 seats are available.'` and `'Only 0 seats are available.'`; 5 already passed. GREEN: `NotEnoughSeats` words 0 and 1 seat apart.
- `test_booking_rejects_started_event`: RED in `ebeb224` (test: add failing test for booking a started event): `201 == 409`. GREEN in `8436cf5` (feat: refuse to book an event that has started): the service raises `EventStarted` on the locked row when `starts_at <= now`, before the seats check, as api.md orders them.
- `test_booking_started_event_checks_start_before_seats`: passed at once, because the GREEN above put the start check first. On a copy with the two checks swapped it failed with `'NOT_ENOUGH_SEATS' == 'EVENT_STARTED'`.
- `test_booking_unknown_event`: RED in `5f75a8e` (test: add failing test for booking an unknown event), GREEN in `62acc1c` (feat: book through the shared lock and checks, giving 404 for an unknown event): `AttributeError: 'NoneType' object has no attribute 'starts_at'`, a 500 in the app. GREEN: `book_event` calls the events service's `get_event_to_change` (lock, then `NotFound`, then `EventStarted`), the function update, delete and add seats use, and its own start check is gone. The started and order tests above stayed green, so they now guard the shared function too.
- `test_total_price_is_price_times_tickets`: passed at once. A copy using float maths **also passed**: `99.99 × 3` gives `299.97000000000003`, `NUMERIC(20,2)` rounds it to `299.97`, and the response is read back from the database after the commit. Within the limits (price up to 99999999.99, tickets up to 100000, so totals under 10^13) a float is off by less than 0.002, so rounding to paise always lands right: no API test can see the float mistake. NFR-DATA-04 on the backend rests on `Decimal` in the code (review) and the `NUMERIC` column; the frontend tests `lib/money`. This test guards the formula: on a copy that cut the price to whole rupees it failed with `'297.00' == '299.97'`.
- `test_price_change_does_not_affect_existing_booking`: passed at once, because the total is stored and nothing recomputes it. The price changes through the real `PUT` by an admin made with `token_for_role(..., email=...)`, and the test reads the stored row, since no endpoint shows a booking yet. On a copy where updating an event also recomputed its bookings' totals, it failed with `Decimal('10000.00') == Decimal('9000.00')`.
- `test_user_can_book_same_event_twice`: passed at once, because each booking is a new row. On a copy that added a second booking of the same event to the first, it failed with `1 != 1`: both responses were the same booking.
- `test_failed_booking_rolls_back_seats`: passed at once, because the seats and the booking are committed together, and the request's session rolls back on an error. The test makes the repository's `add_booking` raise and uses `TestClient(raise_server_exceptions=False)` to get the 500. On a copy that committed the seats before saving the booking, it failed with `8 == 10`.
- **Book section done.** Parth then asked Claude again to keep looking for improvements and to write that into CLAUDE.md so it is not forgotten. CLAUDE.md "Working with me" now says to check, at each GREEN and copy check, concurrency, data leaks, docs, frontend use and test speed, and to stop when something feels off.
- `test_app_hashes_passwords_with_12_rounds` (decision 117): passed at once, because bcrypt's default cost is 12. On a copy hashing with cost 10 it failed with `['$2b$10$', '$2b$10$'] == ['$2b$12$', '$2b$12$']`. Committed before the change, so it guards the cost while the tests switch to 4.

### 115. Four improvements from the booking work

- **Decided by:** Parth, "Charon haan", after he asked Claude to look for improvements. Claude had worked through Step 4 without suggesting any, which CLAUDE.md asks for.
- **1. My Bookings index with `id`:** api.md orders bookings by `booked_at`, then `id`, both newest first, but DBdesign planned `bookings(user_id, booked_at)`. Bookings saved in one transaction share `booked_at`, so, as with events (decision 111), the tie order must not depend on the plan. The index is `ix_bookings_user_id`: `(user_id, booked_at DESC, id DESC)`. It comes as a `perf:` commit in the My Bookings section.
- **2. Someone else's booking is 404, not 403, for admins too.** This closes an IDOR (insecure direct object reference) leak. Booking IDs count up, so with 403 anyone logged in could try IDs one by one: 403 would say "this booking exists, it is someone else's" and 404 "no such booking". That tells how many bookings there are and which IDs are real, which a stranger has no right to know. With 404 for both, the answer gives nothing away. The owner check still happens; only the status changes. An admin gets 404 too: admins manage events, not other people's bookings, and FR-CANC-02 already refused them. The UI never shows another person's booking ID, so no honest user sees this 404. Changed: FR-CANC-02, api.md (403 and 404 rows, cancel error order), frontend-design 4.5, and two cancel tests renamed.
- **3. `NOT_ENOUGH_SEATS` message:** "Only 1 seats are available." and "Only 0 seats are available." read badly in the frontend's second line. Now: "Only N seats are available.", "Only 1 seat is available." or "No seats are left.". Test: `test_not_enough_seats_message_gives_seats_left`.
- **4. Alembic loads `.env`:** `migrations/env.py` calls `load_dotenv(override=False)`, so `uv run alembic upgrade head` works without `--env-file`. `override=False` keeps a `DATABASE_URL` that is already set, so the tests still migrate `tickets_test`. Added to CLAUDE.md's commands. Committed as a `chore:` with no test, since it is tooling: checked by running `alembic current` without `--env-file` and without `DATABASE_URL` set (it read the dev database, at `0004`), and by the full test run, which migrates `tickets_test` through the same `env.py`.
- **Not suggested:** an Idempotency-Key against double bookings. The disabled submit button (NFR-UX-05) covers double clicks, and retries are out of scope.

### 116. The lock reads the row fresh

- **Found by Claude, agreed by Parth:** `db.get(Event, id, with_for_update=True)` always sends `SELECT ... FOR UPDATE` (SQLAlchemy skips its identity map when `with_for_update` is given; checked in `Session._get_impl`). But if the event is already in the session, the new row does not overwrite the object's old values without `populate_existing=True`. The code would hold the lock and still read the old `seats_available`, and a change made meanwhile by another request would be lost.
- **Why it matters:** not a bug today, because each request has a new session and no flow loads the event before locking it. Cancel is where it could start: it finds the booking first, and touching `booking.event` before the lock would load the event early. DBdesign's "re-read the booking" step needs the same fresh read.
- **Change:** `get_event_for_update` passes `populate_existing=True`. Test: `test_lock_reads_fresh_seats_when_event_already_loaded`, which loads the event, changes it from another connection, then locks it. The simultaneous-request tests cannot catch this, because each request there has its own session.

### 117. Fast password hashing in tests only

- **Found by Claude, agreed by Parth:** almost every test calls `token_for_role`, which hashes a password at register and checks it at login. With bcrypt's cost 12 that is about 550 ms each time, most of a 3 minute run. Cost 4 takes about 2 ms.
- **How:** `BCRYPT_ROUNDS = 12` in `limits.py`, used by `hash_password`. `conftest.py` sets it to 4 before any test imports the app, so the dummy hash for unknown emails (which keeps login time the same for known and unknown emails) is made with the same cost as the test hashes.
- **Why not an env setting:** production must never hash with a low cost by mistake. With a constant changed only in `conftest.py`, there is no switch to set wrongly in `.env`.
- **The check:** `test_app_hashes_passwords_with_12_rounds` runs a fresh Python process, which `conftest.py` cannot touch, and checks that both a password hash and the dummy hash start with `$2b$12$`.
- **Times, in `0402927` (perf: hash passwords with 4 bcrypt rounds in tests only), full run without coverage on the same machine:** before, 313 tests in 189.36 s. After, 314 tests in 43.60 s, about 4.3 times faster (47.05 s with coverage). On a copy with `BCRYPT_ROUNDS = 11` in `limits.py`, the fresh-process test failed with `['$2b$11$', '$2b$11$'] == ['$2b$12$', '$2b$12$']`, so it guards the constant itself.

### 118. Simultaneous requests

- **Draft agreed by Parth, with one more assert:** the stored bookings must hold 5 tickets in all, not only 5 rows.
- **Making the race real:** ten requests in threads overlap only by chance, so a test could pass without the lock and its copy check would prove nothing. The test makes `add_booking` wait 0.2 s, after the seat check and before saving, and starts all ten threads together with a `threading.Barrier`. Each thread has its own `TestClient`. `pool.map(..., timeout=30)` makes a deadlock fail instead of hang.
- **Copy checks, each run three times so a failure is not luck:** without `FOR UPDATE`, and with the lock taken but the seats checked from a read made before it.
- **Added (Claude, agreed):** `test_simultaneous_booking_and_add_seats_keep_both`. Add seats also locks the row; if it ever stopped, a booking and an add could overwrite each other's seat count, which the booking test would not see.
- **Cancel:** `test_simultaneous_cancels_return_seats_once` waits for the Cancel section, which builds the endpoint.
- **`.git/index.lock`:** commits failed twice on a lock that was gone a moment later. Parth turned off VS Code's git auto-refresh on the host. Claude reports it if it happens again; the repo inside OneDrive is the other likely cause.

Each test, with its commit and how it was shown to fail:
- `test_simultaneous_bookings_do_not_oversell`: passed at once, three runs out of three (about 1.5 to 2.5 s each, since the five bookings that win wait 0.2 s each, one after another, behind the lock). On a copy without `FOR UPDATE`, and on a copy that took the lock but used seats read before it, all ten bookings went through, three runs out of three each: `Counter({201: 10}) == {201: 5, 409: 5}`, ten tickets sold for five seats.
- `test_simultaneous_booking_and_add_seats_keep_both` (decision 118): passed at once, three runs out of three. The first version sent the add with the bookings, and its copy without the lock in `add_seats` failed only two runs out of three (`15 == 10`, `14 == 10`): when the add read the seats before any booking had locked the row, the sums came out right by luck. The add now waits 0.1 s, so it always arrives while the first booking holds the row. Then the copy failed five runs out of five with `15 == 10`: the add wrote back a count read before the bookings, and their five tickets vanished from the seats (a lost update).

### 119. My Bookings section

- **Added test (Claude, from api.md):** api.md says My Bookings' `limit` and `offset` follow the event rules, which include any offset past the end giving 200. The plan had no test for an offset too large for the database, so `test_my_bookings_offset_past_total_is_empty` was added, like `test_offset_past_total_is_empty` for events.
- **Planned as decision 115 said:** a `perf:` commit for the index `(user_id, booked_at DESC, id DESC)`, and the event of each booking loaded with `selectinload`, so a page of bookings needs two queries, not one per booking.

Each test, with its commit and how it was shown to fail:
- `test_my_bookings_returns_only_own_bookings`: RED in `7bdd618` (test: add failing test for My Bookings showing only own bookings), GREEN in `2505161` (feat: list the logged-in user's own bookings): 404, the path did not exist. GREEN: `GET /bookings/me` for members; `PageQuery` (`limit`, `offset`) became the base that `EventPageQuery` adds `sort` to, since My Bookings has a fixed order; `BookingPage`; the repository filters by the logged-in user and counts the same way. Not yet: the order, the event loaded with `selectinload`, and the skip past the end. A new helper, `save_booking`, saves a booking for a registered email with a chosen time and status.
- `test_my_bookings_includes_cancelled_bookings`: passed at once, because the query filters only by user. On a copy that listed only confirmed bookings it failed with `['confirmed'] == ['cancelled', 'confirmed']`.
- `test_my_bookings_includes_event_details`: passed at once, because My Bookings uses the same `BookingResponse` with its nested `BookedEvent`. On a copy whose `BookedEvent` left out `venue` it failed: the expected event "contains 1 more item".
- `test_my_bookings_is_newest_first`: RED in `23d6e15` (test: add failing test for My Bookings newest first), GREEN in `c2185be` (feat: show My Bookings newest first): `[1, 2, 3] == [2, 1, 3]`, storage order. GREEN: `order_by(booked_at desc)`. The ID tie-break waits for the next test.
- `test_my_bookings_stay_newest_first_across_pages`: RED in `7dc8e04` (test: add failing test for My Bookings order when times tie), GREEN in `d09cbf6` (feat: order My Bookings with the same time by id, newest first): six bookings with one booking time came back as `[2, 1, 3, 4, 5, 6]` over three pages, not `[6, 5, 4, 3, 2, 1]`. GREEN: `Booking.id.desc()` after `booked_at.desc()`, as api.md orders them. The first draft used `get_pages`, which registers its own user, too late for bookings saved first; the test has its own `get_my_pages`.
- **Index, a change to decision 115 (Claude):** decision 115 planned `(user_id, booked_at DESC, id DESC)`. Both columns go the same way, so PostgreSQL can read a plain `(user_id, booked_at, id)` index backwards for the same order; a plain index also keeps the model and `alembic check` simple. EXPLAIN with seq scans off, before: Seq Scan, then Sort on `booked_at DESC, id DESC`. After: `Index Scan Backward using ix_bookings_user_id`, no Sort. Migration `0007` checked with downgrade, upgrade and `alembic check`.
- **N+1 (decision 115):** a script counted the SQL statements for one page of 5 bookings on 5 events, including the response's serialisation. Before: 7 (the page, one per event, and the count); a page of 20 would send 22. After `selectinload(Booking.event)`: 3, whatever the page size. A `perf:` commit with no test, since it changes no behaviour; the count is the evidence.
- `test_my_bookings_second_page_has_only_own_bookings`: passed at once. On a copy whose page query lost the user filter it failed with `[4, 3] == [1]`: the second page showed the other person's bookings.
- `test_my_bookings_total_counts_only_own_bookings`: passed at once. On a copy whose count had no user filter it failed with `5 == 2`.
- `test_my_bookings_page_has_exactly_the_agreed_keys`: passed at once, because `BookingPage` has the four fields. On a copy with an extra `has_more` field it failed: "Extra items in the left set".
- `test_my_bookings_uses_defaults_without_parameters`: passed at once, because My Bookings uses the shared `PageQuery`. On a copy with `PAGE_LIMIT_DEFAULT = 10` it failed with `(10, 0) == (20, 0)`, and on a copy whose `offset` defaulted to 1 with `(20, 1) == (20, 0)`.
- `test_my_bookings_limit_sets_number_of_bookings`: passed at once. On a copy whose query ignored `limit` it failed with `(3, 1, 3) == (1, 1, 3)`.
- `test_my_bookings_rejects_invalid_limit_or_offset`: one parametrized test with the values the event page tests use. Passed at once, ten cases, because My Bookings uses the shared `PageQuery`. On a copy whose `limit` and `offset` were plain `int` with no range, the four range cases failed (`limit` `0`, `-1`, `101`, `offset` `-1`); `2.5`, `abc` and empty stayed 422, since the `int` type itself rejects them.
- `test_my_bookings_offset_equal_to_total_is_empty`: passed at once. On a copy whose offset was one short it failed: the page held the oldest booking instead of nothing.
- `test_my_bookings_offset_past_total_is_empty` (decision 119): RED in `fc96772` (test: add failing test for My Bookings with an offset too large for the database), GREEN in `005cc64` (fix: give an empty My Bookings page for any offset past the total): the `past_total` case passed, and `2**63` failed with `bigint out of range`, a 500. GREEN: `my_bookings` counts first and asks for the page only when `offset < total`, as `upcoming_page` does for events.
- `test_my_bookings_rejects_root`: passed at once, through `require_member`. On a copy whose My Bookings route took any logged-in user it failed with `200 == 403`. (This commit also writes the GREEN hash of the offset fix into think.md.)
- `test_my_bookings_rejects_missing_token`: passed at once. The test saves a user with a booking first, so its copy fails for the right reason (the book section's copy once failed only because no user existed). On a copy whose route took the first user in the database without a token it failed with `200 == 401`.
- **Section findings, Parth's answers:**
  - The comment on skipping a page past the end sat above `sort` in `upcoming_page`; moved above the check in `8d50ec9` (refactor: put the past-the-end comment above the check it explains). Agreed.
  - "Count first, then the page" is in two places, `upcoming_page` and `my_bookings`. No shared helper yet: two places, both tested. Agreed.
  - One full run took 64 s; the rerun took 36.56 s, with the same slowest tests, so it was the machine. Agreed.
- **Count and page can disagree (accepted, not fixed):** `my_bookings` and `upcoming_page` both count in one statement and read the page in another. A booking or event saved or removed in between can make `total` differ by one from what the page holds, for example an empty page with `total` above 0. The frontend already handles that case: an empty page with `total` above 0 loads the last page that has items (frontend-design.md). Parth: do not fix it with `count(*) OVER ()` in the page query, because a page past the end has no rows, so it would lose `total` exactly when the frontend needs it.

### 120. Examples in api.md

- **Parth** wrote request and response examples for every endpoint, an "About the examples" section and error examples, and asked Claude to fix mistakes and put them in api.md.
- **How Claude checked them:** a script sent the examples to the app on tickets_test and printed what came back: register (trimmed name, lowercase email, duplicate, two problems), login, `/auth/me` without a token, `/root/users` as a user, `DELETE /api/events`, an unknown path, a reversed price range, and booking with `0`, `2.5`, `"2"`, no `tickets` and too many tickets. The other messages were read from `app/errors.py` and `app/main.py`.
- **Right as written:** shapes, status codes, UTC times, the `Allow: GET, POST` header, `query: price_min must not be after price_max`, `starts_at: must be in the future`, the joined 422 message, and the `NOT_ENOUGH_SEATS` text.
- **Fixed, six messages that the API does not send.** They were the frontend's own texts from frontend-design.md:

  | Code | Example had | The API sends |
  |---|---|---|
  | `INVALID_CREDENTIALS` | The email or password is wrong. | Email or password is incorrect. |
  | `INVALID_TOKEN` | The access token is missing, invalid or expired. | Log in again. |
  | `FORBIDDEN` | You are not allowed to do this. | You do not have permission for this action. |
  | `ROOT_ROLE_LOCKED` | The root account's role cannot be changed. | Root's role cannot be changed. |
  | `METHOD_NOT_ALLOWED` | Method not allowed. | This path does not accept this method. |
  | `INTERNAL_ERROR` | Something went wrong. | Something went wrong on the server. |

- **Fixed, the booking 422:** one message was shown for `0`, `-1`, `2.5`, `"2"` and a missing `tickets`. Only `0` and `-1` get "greater than or equal to 1"; `2.5` and `"2"` get "Input should be a valid integer", and a missing field gets "Field required".
- **Added by Claude:**
  - "About the examples" now says the messages are the ones the API sends today, and that the frontend shows its own texts per code.
  - Examples for parts not built yet are marked planned (cancel, delete with bookings) or Step 6 (refresh, logout).
  - The register example sends `"  Asha "`, so the trimming it describes can be seen.
  - The search example explains `%2B`.
  - An `HTTP_ERROR` example.
  - A heading, "Which error comes first", for the error order.
- **Parth's correction:** the first wording said the frontend shows its own texts, not the API's. In fact it adds the server's `message` for `VALIDATION_ERROR` and `NOT_ENOUGH_SEATS`; the line now says so.
- **Not changed:** the code's messages. Messages are for people and may change; the frontend maps codes to its own texts, so the API texts do not need to match them.

### 121. Seat limit counts booked tickets, and the cancel design

- **Found by Claude before Cancel:** api.md says `seats_available` is never more than 100000, but cancelling could break it. An event made with 100000 seats, a booking of 10 (99990 left), 10 seats added (100000, allowed), then the booking cancelled: 100010. The database checks only `>= 0`, so nothing would stop it.
- **Options:** (A) add seats checks the seats available plus the confirmed tickets, the event's capacity; (B) cancel stops at 100000, which loses tickets; (C) allow over 100000 after a cancel, which makes the add-seats limit meaningless. **Parth chose A.**
- **What changes:** add seats adds up the event's confirmed tickets after locking the event, so no booking or cancel can change them meanwhile. Cancelled bookings are not counted, because their tickets are already back in the seats. `ix_bookings_event_id` moves here from the Delete section, for that sum. requirements FR-EVT-22, api.md, DBdesign.md and a note in frontend-design.md (the page cannot see booked tickets, so it can still get 409) are updated.
- **Frontend (for the frontend session, not changed here):** test-plan Step 5 rows on the seats-to-add limit still say "new total at most 100000"; the frontend check stays as a quick check, and 409 is the real guard.
- **Cancel design (agreed with Parth's additions):**
  - Find the booking by ID **and** user ID in one query, so an unknown booking and someone else's reach the same 404 by the same path.
  - Lock the event with the repository's `get_event_for_update`, not `get_event_to_change`, which would give `EVENT_STARTED` before `ALREADY_CANCELLED`.
  - Re-read the booking with `populate_existing` after the lock, then check confirmed, then started.
  - `test_simultaneous_cancels_return_seats_once`: each cancel waits between finding the booking and locking the event. Copy checks, three runs each: the re-read without `populate_existing`, and no re-read. In both, the seats must come back twice.

- **Parth's corrections to the plan:**
  - The add-seats test must also hold a cancelled booking that the limit does not count, or a GREEN that adds up every booking would pass too. One request cannot show both, so the test sends two at the edge: with 99980 seats, 10 confirmed and 10 cancelled tickets, adding 11 must fail (confirmed tickets count) and adding 10 must succeed (cancelled ones do not). The two planned rows became one, `test_add_seats_limit_counts_confirmed_tickets_only`.
  - Order: the test and GREEN, then a `perf:` commit for `ix_bookings_event_id` with EXPLAIN.
  - Cancel has no 404 branch for a missing event after the lock: `bookings.event_id` is a RESTRICT foreign key, so the event of an existing booking cannot be gone. The branch would never run.

Each test, with its commit and how it was shown to fail:
- `test_add_seats_limit_counts_confirmed_tickets_only`: RED in `aa1e755` (test: add failing test for the seat limit counting confirmed tickets), GREEN in `772a6ff` (feat: count confirmed tickets in the seat limit): adding 11 got `200 == 409`. GREEN: `confirmed_tickets` adds up the confirmed bookings' tickets after the lock, and add seats checks seats + booked + new against 100000. On a copy that added up every booking, as Parth warned, adding 10 failed with `409 == 200`. The plan row first said adding 10 "gives 100000"; it gives 99990 seats, which with 10 confirmed tickets make 100000.
- **`ix_bookings_event_id`:** EXPLAIN of the confirmed-tickets sum, with seq scans off. Before: Seq Scan on bookings with a filter on event and status. After: `Index Scan using ix_bookings_event_id`, `Index Cond: (event_id = 7)`, status as a filter. Only the event's own bookings are read. Migration `0008` checked with downgrade, upgrade and `alembic check`. An index on `(event_id, status)` was not used: an event has few bookings, and the delete check needs every status.
- `test_owner_cancels_booking`: RED in `88a3504` (test: add failing test for an owner cancelling a booking), GREEN in `e528631` (feat: let a member cancel their own booking): 404, no route. GREEN: `POST /bookings/{id}/cancel` for members. The service finds the booking by ID and user ID in one query (`find_user_booking`), locks the event, re-reads the booking with `populate_existing` (`reread_booking`) and sets it cancelled. The lock and re-read are in the first GREEN because the code rules make every change to an event's bookings lock the event; the race test checks them. Seats are not returned yet. No 404 branch after the lock, as Parth asked.
- `test_cancel_returns_seats`: RED in `ed1aa61` (test: add failing test for cancelling returning the seats), GREEN in `395a503` (feat: return the tickets of a cancelled booking to the seats): `7 == 10`. GREEN: the locked event gets the booking's tickets back. The test checks the booking took the seats first (10 to 7).
- `test_cancel_booking_of_someone_else_is_not_found` (user and admin): passed at once, because the booking is found by ID and user ID together. On a copy that found it by ID only, both cases failed with `200 == 404`: another user and an admin could cancel it. The test also checks the seats stay taken (8 of 10).
- `test_cancel_rejects_root`: passed at once, through `require_member`. On a copy whose cancel route took any role it failed with `404 == 403`: root reached the service and was told the booking does not exist, instead of being refused for its role.
- `test_cancel_rejects_missing_token`: passed at once. A user with a booking exists first, so the copy fails for the right reason. On a copy whose route took the first user without a token it failed with `200 == 401`.
- `test_cancel_rejects_started_event`: RED in `8d44fc2` (test: add failing test for cancelling a booking of a started event), GREEN in `e5748db` (feat: refuse to cancel a booking once its event has started): `200 == 409`. GREEN: after the lock and re-read, a started event gives `EVENT_STARTED`. The booking is saved straight to the database by a helper, `started_event_with_booking`, because the API cannot book a started event.
- `test_cancel_twice_is_rejected`: RED in `002ebad` (test: add failing test for cancelling a booking twice), GREEN in `fa5b293` (feat: refuse to cancel a booking twice): `200 == 409`. GREEN: `AlreadyCancelled` (409 `ALREADY_CANCELLED`), checked on the re-read booking and before the start check, as api.md orders the errors. The order test that follows therefore passes at once and gets a copy check.
- `test_cancel_twice_returns_seats_once`: passed at once. On a copy without the already-cancelled check it failed with `12 == 10`: the second cancel gave the seats back again.
- `test_cancel_someone_elses_cancelled_booking_gives_404`: passed at once, because nothing is checked before the booking is found by ID and user ID. On a copy that checked the status before ownership it failed with `409 == 404`: `ALREADY_CANCELLED` would tell a stranger the booking exists.
- `test_cancel_cancelled_booking_of_started_event_gives_already_cancelled`: passed at once, because the GREEN of `test_cancel_twice_is_rejected` put the status check first. On a copy with the start checked first it failed with `'EVENT_STARTED' == 'ALREADY_CANCELLED'`.
- `test_cancel_unknown_booking`: passed at once. On a copy without the 404 for a booking that is not found, it crashed with `AttributeError: 'NoneType' object has no attribute 'event_id'`, which the API would turn into a 500.
- `test_simultaneous_cancels_return_seats_once` (decision 121): passed at once, three runs out of three. Each cancel waits 0.2 s after finding the booking and before locking the event, so both find it confirmed. Copies, three runs each, as Parth asked: the re-read without `populate_existing`, and no re-read. Both failed every time with `[200, 200] == [200, 409]`. Because that assert stops first, a temporary test with only the seat assert was run on each copy, three runs each: `12 == 10` every time, the 2 tickets returned twice. It passed on the real code and was deleted.
- **Race test for the limit (Claude's suggestion, agreed):** `test_simultaneous_booking_and_add_seats_keep_the_limit`. Add seats must add up the confirmed tickets after the lock. If it read them before, a booking that commits meanwhile would be missed, and the capacity could pass 100000. With 99990 seats, a booking of 10 and adding 11: read after the lock, 99980 + 10 + 11 = 100001, so 409. Read before, 99980 + 0 + 11 = 99991, accepted. Parth: send the add 0.1 s late, so the booking always takes the lock first; otherwise the copy could pass by luck.
- **New rule from Parth:** copy checks run only after the code under test is committed, on a clean working tree, so restoring with `git checkout` can never lose code. For a test that passes at once: commit the test, run the copy, restore, then commit the plan's Done and this file's line.
- `test_simultaneous_booking_and_add_seats_keep_the_limit`: committed in `26f7cf4` (test: check a booking and adding seats at once keep the seat limit) after passing three runs out of three. Then, on a clean tree as Parth's new rule says, a copy that added up the confirmed tickets before the lock failed five runs out of five with `200 == 409`: it counted 0 booked tickets while the booking of 10 was still uncommitted, so the capacity would reach 100001.
- `test_delete_event_with_confirmed_booking_is_rejected`: RED in `43068b7` (test: add failing test for deleting an event with a booking), GREEN in `9c41afe` (feat: refuse to delete an event that has bookings): the RESTRICT foreign key refused the delete with `ForeignKeyViolation`, which the API would send as a 500. GREEN: after the lock, `event_has_bookings` (an EXISTS query, using `ix_bookings_event_id`) gives 409 `EVENT_HAS_BOOKINGS`. The foreign key stays as the database's own guard.
- `test_delete_event_with_only_cancelled_booking_is_rejected`: committed in `b9f0023` (test: check an event with only a cancelled booking cannot be deleted) after passing at once. On a clean tree, a copy that counted only confirmed bookings let the delete through to the database, where the RESTRICT foreign key refused it with `ForeignKeyViolation`, a 500 instead of 409.
- `test_delete_started_event_with_bookings_checks_start_first`: committed in `0c27f45` (test: check deleting a started event with bookings gives EVENT_STARTED first) after passing at once, because the bookings are checked after `get_event_to_change`. On a clean tree, a copy that checked bookings first failed with `'EVENT_HAS_BOOKINGS' == 'EVENT_STARTED'`.

### 122. Database rules section

- **Approach (agreed):** each test writes straight to the database, skipping the API, and expects the database to refuse.
- **Parth's additions:** every test checks the constraint's name as well as `IntegrityError`, or a refusal for another reason (such as a foreign key) would pass the test and the copy check would prove nothing. The `NULL` case checks for `NotNullViolation` on `tickets`.
- **Copy checks:** inside one transaction on tickets_test, drop the constraint, bind `SessionLocal` to that connection, and call the test function (its own commits become savepoints). The test must fail because nothing refused. Then roll back, and `alembic check` confirms the schema is unchanged.
- **Grep of every constraint (Parth: add a row only where the constraint is the only guard):**
  - Already tested by name: `uq_users_one_root` (test_seed_root), `ck_events_code_uppercase` (test_create_event).
  - The only guard, and tested through the API: `uq_users_email` and `uq_events_code`. The app catches their `IntegrityError` to give 409; without them the duplicate tests fail.
  - A backup behind the app's own checks, so no row: `email_lowercase`, `role_valid`, `category_valid`, `price_not_negative`, `total_price_not_negative` (follows from a price of at least 0 and at least 1 ticket), the bookings foreign keys on insert.
  - **The only guard, with no test:** `ck_bookings_status_valid`. A status never comes from input; the code writes it. Only the constraint would stop a typo such as `"canceled"`. New row: `test_database_rejects_unknown_booking_status`.

Each test, with its commit and how it was shown to fail:
- `test_database_rejects_duplicate_event_code`: committed in `983fe3a` (test: check the database refuses a duplicate event code) after passing at once. Copy, in a rolled-back transaction without `uq_events_code`: `Failed: DID NOT RAISE IntegrityError`. The same harness with nothing removed passed, so the failure comes from the missing rule. `alembic check` after: no differences.
- `test_database_rejects_negative_seats`: committed in `5e762c5` (test: check the database refuses negative seats) after passing at once. Copy without `ck_events_seats_available_not_negative`: `Failed: DID NOT RAISE IntegrityError`. `alembic check` after: no differences.
- `test_database_rejects_booking_without_tickets` (null, zero): committed in `35943f4` (test: check the database refuses a booking without tickets) after passing at once. Each case checks the kind of refusal and what it names. Copies: without `NOT NULL` on `tickets`, the null case gave `DID NOT RAISE IntegrityError` (the check passes a NULL); without `ck_bookings_tickets_positive`, the zero case did the same. The harness with nothing removed passed. `alembic check` after: no differences.
- `test_database_rejects_deleting_event_with_booking`: committed in `8eb76b9` (test: check the database refuses deleting an event with a booking) after passing at once. Copy without `fk_bookings_event_id_events`: `DID NOT RAISE IntegrityError`, the event was deleted under its booking. `alembic check` after: no differences.
- `test_database_rejects_unknown_booking_status` (new, decision 122): committed in `5c51fbc` (test: check the database refuses an unknown booking status) after passing at once. Copy without `ck_bookings_status_valid`: `DID NOT RAISE IntegrityError`, a `canceled` booking was saved. `alembic check` after: no differences.
- **api.md after Step 4:** the cancel and delete-with-bookings examples lost their "planned" labels, now that both are built. Their messages were compared with `app/errors.py` and match (`This booking is already cancelled.`, `This event has bookings and cannot be deleted.`). Only refresh and logout stay planned.

### 123. Postman smoke test

- **Parth** wrote a Postman collection (16 requests: root login, register, promote to admin, add an event, search, book, refuse too many tickets, My Bookings, cancel, cancel again, seats back, delete refused, root refused, no token) and a local environment, and asked Claude to check them and add what was missing.
- **Check:** Claude replayed the 16 requests on tickets_test with every `pm.test` condition in Python: 40 of 40 passed, including the space in the searched name (`%20`), JavaScript's `toISOString()` with milliseconds, and a second run's event not matching the first run's search. No mistakes found.
- **Notes for Parth, not mistakes:** `base_url` is `127.0.0.1:8000`, which reaches a server in the sandbox only once port 8000 is published to the host. Each run leaves users and one event with a cancelled booking, which cannot be deleted. Running one request alone reuses the last run's names, so a lone register gets 409.
- **Added by Claude (Parth asked to add whatever was missing), 21 requests, 37 in all:** a duplicate email in capitals (409), a wrong password (401), root's user list, root's own role locked (409), a second plain user who cannot add an event (403) and cannot cancel someone else's booking (404, the IDOR rule), a duplicate event code (409), a start in the past (422 with the field in the message), the page shape with `limit=1`, zero tickets (422), the other user's empty My Bookings, a price change that leaves the booking's total at 9000.00, adding 30 seats, deleting an event without bookings (204) and again (404), a wrong method (405 with `Allow: GET, POST`) and an unknown path (404). Started-event rules cannot be reached: the API refuses an event in the past.
- **How it was run:** `newman` needed npm from the registry, which was not allowed. Instead a small runner sent each request through the app on tickets_test and ran each `pm` script in Node with a minimal `pm` shim. Two runs on the same database: 170 of 170 `pm.test`s passed. The runner was checked on a broken copy (one wrong number, one JavaScript syntax error); it reported both.
- **Files:** `postman/event-ticket-booking.postman_collection.json` and `postman/local.postman_environment.json`, with `root_email` and `root_password` empty. They must never be committed filled in.

### 124. GitHub Actions CI

- **Parth asked for** `.github/workflows/ci.yml` with three jobs: backend (Postgres service `tickets_test`, `pytest --cov`, ruff), frontend (only when `frontend/package.json` exists), and smoke (migrate, seed, uvicorn in the background, then Newman on the Postman collection). Test-only values sit in the workflow; the real `.env` never does. Draft first.
- **Claude's corrections to the request, agreed:** the collection is in `postman/`, not `docs/postman`. `npm run build` is already `tsc -b && vite build`, so there is no separate `tsc -b` step. `frontend/package.json` is only on the `frontend` branch, and `hashFiles()` cannot be used in a job-level `if`, so the first step checks for the file and the rest run only if it is there.
- **Decisions, agreed:** smoke `needs: backend`; Node 24 (no `engines` or `.nvmrc`); actions pinned by tag, not SHA (Parth's choice); no `--cov-fail-under` (Parth: against decision 26). Postgres 15, the version tickets_test runs.
- **Found by Parth:** uvicorn was not a dependency, so the smoke job would have failed with "program not found". Nothing in the project could run the server until then. Added in `c8a67bd` (build: add uvicorn to run the API server), plain `uvicorn` without `[standard]`.
- **Checked in the sandbox:**
  - YAML parses: three jobs, the triggers, smoke after backend.
  - A clean copy made with `git archive HEAD`, without `.env`, and a fresh `postgres:15` container with `tickets_test` and `tickets`. With the workflow's values:
    - Backend job: `uv sync --locked`, ruff clean, 365 passed, 99% coverage.
    - Smoke job: `alembic upgrade head` (0008), seed ("Root account created."), uvicorn answering 401 on `/api/auth/me` after 3 s, then the collection over real HTTP: 37 requests, 85 of 85 `pm.test`s passed.
  - Newman itself could not run here (npm download not allowed). A small HTTP runner with the same `pm` shim stood in.
  - The frontend job was not run here.
  - The first real run on GitHub, after Parth pushes, is the actual proof.

### 125. /doctor cleanup of CLAUDE.md

- **/doctor findings:** one native install at the latest version (2.1.346), all settings files parse, no broken agent or skill files, hooks are async and light. Unused MCP connections (`mcp-gateway` and the claude.ai connectors) are left for Parth to turn off with `/mcp`. Auto mode was not proposed: the sandbox image keeps `bypassPermissions` on purpose.
- **Contradiction noted, not edited:** the sandbox's global `~/.claude/CLAUDE.md` says to push from the sandbox; this project's CLAUDE.md says never push. The project rule wins here; the global file is shared by every project and is left alone.
- **Removed from the root CLAUDE.md (Parth agreed), because other files already say it:**
  - `Backend: Python 3.12, FastAPI, SQLAlchemy 2.0, Alembic, PostgreSQL, PyJWT, bcrypt, uv.` (in `backend/pyproject.toml`)
  - `Frontend: React + Vite + TypeScript + Tailwind v4 + react-router-dom.`
  - `Frontend tests: Vitest + RTL.`
  - `Run frontend tests: cd frontend && npm test`
  - The last three are in `frontend/CLAUDE.md`, which loads when working in `frontend/`.

### 126. Health endpoint

- **Parth asked for** `GET /api/health`, for a keep-alive ping after deploy, after checking it did not exist already. It did not: no route, test or doc mentioned it.
- **Rules (Parth):** no token, 200 with `{"status": "ok"}`, and no SQL during the request. Two tests. The SQL count listens to `before_cursor_execute` on the `Engine` class, so any engine counts, as the N+1 count in decision 119 did. Its copy check is a copy whose route runs `SELECT 1`. Then the CI readiness check calls `/api/health` instead of expecting 401 from `/api/auth/me`.
- **Why no database check:** a keep-alive ping arrives often. Touching the database each time would cost a connection for nothing and could keep a sleeping free-tier database awake. The endpoint says the server runs; a failing database still shows in every real request.
- **Docs:** NFR-OPS-01 in requirements.md (new "Operations" heading), a Health section in api.md, a Health section in the test plan.

Each test, with its commit and how it was shown to fail:
- `test_health_returns_ok_without_token`: RED in `da4fb69` (test: add failing test for the health endpoint without a token), GREEN in `9f930d1` (feat: add a public health endpoint): 404, no route. GREEN: `app/routers/health.py`, a `GET /health` with no dependencies, included under `/api`. Parth renamed both tests before the RED commit.
- `test_health_sends_no_database_query`: committed in `e3d89c0` (test: check the health endpoint sends no database query) after passing at once. On a clean tree, a copy whose route took a session and ran `SELECT 1` failed with `['SELECT 1'] == []`, which also shows the listener on the `Engine` class sees the app's statements.
- **CI readiness:** the smoke job now waits for `curl -sf http://127.0.0.1:8000/api/health` instead of a 401 from `/api/auth/me`. The step was run in the sandbox against a live uvicorn whose `DATABASE_URL` pointed nowhere: ready after 3 s with `{"status":"ok"}`, which shows readiness no longer depends on the database. The steps before it (migrate, seed) and the collection after it still prove the database works. The server was stopped by its PID; a `pgrep -f` check afterwards matched its own shell and reported a false "still running", ruled out with `ps` and a closed port.
- **Postman (Parth agreed):** the collection now starts with "1. The server is up", `GET /health` expecting 200 and exactly `{"status": "ok"}`. 38 requests in all; the other names moved down by one. Run twice on tickets_test: 174 of 174 `pm.test`s passed.
<!-- end of decision 126 -->

### 127. Access token lasts 60 minutes, Step 6 is future work

- **Decided by:** Parth. Step 6 (refresh token and logout) moves to future work, so decision 20's fallback applies now: the access token lasts 60 minutes instead of 15.
- **Why:** without a refresh token, a 15-minute token logs the user out four times an hour and loses any open form. 60 minutes is the trade decision 20 accepted: a stolen token works for longer, but it still expires, and nothing else changes.
- **What stays:** the token is in memory only (NFR-SEC-07), so a reload still means logging in again. Step 6 would fix that and bring the token back to 15 minutes.
- **Docs:** NFR-SEC-02, the api.md token table, frontend-design (the before-Step-6 table and the 401 notes), two test-plan rows. The README's Future work section will list Step 6 and the reload; the README does not exist yet.
- **Tests:** `test_access_token_expires_after_60_minutes` (3600 s) and `test_me_rejects_expired_token` with a token made 61 minutes ago.

Each test, with its commit and how it was shown to fail:
- `test_me_rejects_expired_token`: moved from 16 to 61 minutes first, in `914c92e` (test: reject a token made 61 minutes ago), so the GREEN would not break it. It passed at once, as a 15-minute token made 61 minutes ago is expired too. On a clean tree after the GREEN, a copy with a 120-minute lifetime failed with `200 == 401`.
- `test_access_token_expires_after_60_minutes`: RED in `a579c6b` (test: add failing test for a 60-minute access token), `exp - iat` was 900. GREEN in `64a9c76` (feat: make the access token last 60 minutes), 367 passed.
<!-- end of decision 127 -->

### 128. Deploy: Vercel, Render, Neon

- **Decided by:** Parth, after Claude's list of what the three services need.
- **One origin through a rewrite:** Vercel rewrites `/api/*` to the Render URL, and the Vite dev server proxies `/api` locally, so the frontend calls `/api` in both places. The browser sees one origin: the planned `SameSite=Strict` refresh cookie of Step 6 keeps working, and Vercel preview URLs need no CORS entry. Cost: each API call passes through Vercel, a little slower. The rewrite and the proxy are frontend files (`vercel.json`, `vite.config.ts`), for the frontend session.
- **`pool_pre_ping=True`:** Neon suspends after 5 idle minutes and closes the connections, so a pooled connection can be dead when the next request takes it. The pool now checks each connection before use and replaces a dead one (NFR-OPS-02). The app and the tests build their engines with the same helper, so the tests run with the same setting. Cost: one tiny round trip per checkout.
- **Neon:** Postgres 15, the version tickets_test and CI run. The URL needs the `postgresql+psycopg://` scheme and keeps `sslmode=require`. Migrations use the direct URL; the app may use the pooled one.
- **Render:** start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Free instances sleep after 15 idle minutes, so an outside monitor pings `/api/health` (decision 126) about every 10 minutes; health does not touch the database, so Neon can still sleep. Secrets go in Render's dashboard only. Auto-deploy only after CI passes. Root is seeded once, from Parth's machine, against the direct Neon URL.
- **Future, with Step 6:** uvicorn `--proxy-headers` behind Render's proxy, so `Secure` cookies and HTTPS are seen correctly.
- **Docs:** this entry now; the README's Deploy section when the deploy is done.

Each test, with its commit and how it was shown to fail:
- Refactor first, in `126b572` (refactor: build the app and test engines with one helper): `make_engine` in `app/database.py`, used by the app, `test_engine` and the Kolkata engine. 367 passed.
- `test_request_survives_a_closed_pooled_connection`: the first version passed at once, before any GREEN. It imported `test_engine` with `from tests.conftest import ...`; pytest loads conftest as `conftest`, so that import ran the file again and made a second engine. The test closed a connection of that second engine, which no request used (a pool log showed no checkout by the request; `same engine as the override: False`). Caught before any commit. Fixed with a `database_engine` fixture, and Parth added the rule to CLAUDE.md in `ee49521` (docs: add the rule that tests get shared objects from fixtures). RED in `0211b26` (test: add failing test for a request after the database closes a pooled connection): `OperationalError (psycopg.errors.AdminShutdown) terminating connection due to administrator command`. GREEN in `663eb86` (feat: check pooled database connections before use), 368 passed.
- **Test time:** the check costs a round trip on every checkout. Whole suite, measured alternately on a clean tree: against tickets_test on Parth's machine, 60.8 s and 64.7 s with it, 50.0 s and 46.5 s without; against a `postgres:15` container in the sandbox (as in CI), 44.7 s with it, 37.1 s without.
<!-- end of decision 128 -->

### 129. README and PLAN.md

- **Parth asked for** a README with the full outline: Project, Setup (backend), Running tests, Postman smoke test, Deploy, My AI Usage, Future work. The backend parts and Future work are filled in now. The frontend parts, the screenshots, the Deploy section and the reflection in My AI Usage are left as marked gaps.
- **Facts checked before writing:**
  - The app does not load `.env` itself; only Alembic does. So the seed and uvicorn commands use `uv run --env-file .env`.
  - The latest test count is 368 passed, with 99% coverage. The one uncovered line is in `app/seed.py`.
  - The collection has 38 requests, and its environment variables are `base_url`, `root_email` and `root_password`.
- **My AI Usage:** the facts of how Claude Code was run: the `sbx` sandbox, CLAUDE.md's rules, the two sessions, and Parth's review and push. The models used and Parth's reflection are left for Parth.
- **PLAN.md:** Parth's own file, from `5a3c01e`, had three setup steps: the sandbox command, specs and requirements, and Postgres in Docker. Claude first overwrote it without reading it, and caught that before any commit from the "updated" note of the write. Parth's lines were put back, with two heading typos fixed. Each setup step now says how it was done, and after them comes how every build step was done, with the decisions behind it.

## Mistakes and corrections

What each of us got wrong, how it was found and what we changed.

| Who | Mistake | How it was found | Correction |
|---|---|---|---|
| Claude | Said the PostgreSQL ports looked open | An unused port gave the same result, because the sandbox proxy accepts every connection | Check for a real PostgreSQL reply, not just an open port |
| Claude | The first setup used Python 3.14 and SQLAlchemy 2.1 | Compared with the stack in `CLAUDE.md` | Pinned Python 3.12 and SQLAlchemy 2.0 |
| Claude | Set up the backend project and wrote the first test without discussing them first | Parth asked whether it was OK | Discuss the test before writing it |
| Claude | Told Parth to activate the virtual environment | Parth pointed out that `uv run` does it | Always use `uv run` |
| Claude | The first test used `app.database` with nothing to keep it off the development database | Parth noticed | Decision 28 |
| Claude | Read `backend/.env`, with passwords hidden, after Parth had added a rule against it | Claude read the updated `CLAUDE.md` afterwards | Do not open `.env`. Ask Parth for variable names |
| Claude | The first version of the bcrypt test did not check that registering worked, and a plain password would have failed it with an unclear `Invalid salt` error | Parth reviewed the test before it was saved | Check for 201 first, then that the stored value is not the password, then `checkpw` |
| Claude | Ran the tests with full error output while the test database was down. psycopg printed the connection details, including the test database password, into the session | Claude read the output | Filter test output so connection details are hidden. Check session exports for `password=` before committing them |
| Claude | Said bcrypt silently cuts passwords longer than 72 bytes | Claude tried it before planning the test: bcrypt 5.1 raises an error, so registering with such a password gives 500 | The 72 byte test expects 422 instead of the 500 |
| Claude | The first docs did not check database limits in the API, had no rule for updating a started event, did not say in `api.md` that a past start gets 422, used `user` for both a role and an access level, and copied the roles and error codes into several docs | Parth reviewed the docs | Decisions 43 to 47 |
| Parth | Suggested changing FR-EVT-06 to mean "started events cannot be updated", which would have left two tests linked to the wrong rule | Claude checked which tests use FR-EVT-06 | New ID FR-EVT-20 |
| Parth | Used `column_name` and `column_label` in the naming convention | Running it gave `KeyError: 'column_name'` | `column_0_name` and `column_0_label` |
| Parth | The session test checked `is_active`, which stays true after a session is closed | Claude ran it with a `get_db` that never closes, and it did not notice | Check `in_transaction()` after `get_db` ends |
| Parth | Thought the `get_db` test would use the development database | Claude ran the tests with port 5432 down and they passed. Without the `DATABASE_URL` line in `conftest.py`, Parth would have been right | None needed, but decision 30 adds a second protection |
| Parth | Called the `db_session` fixture unused | Claude searched the tests and found that one used it | Removed the fixture. That test now opens `SessionLocal` itself |
| Parth | Thought a required field also rejects an empty name | Claude ran the schema: a missing name gives 422, but `""` and `"   "` are accepted | Keep the blank name test |
| Parth | Put the failing test and the code for blank names in one commit (`96d37e5`, test: add failing test for a blank name), and left the AI co-author line out of several commits | Claude read the git history | Not fixed yet. One commit per step, with the co-author line |
| Parth | Used `localhost` in the links, which inside the sandbox means the sandbox itself | Claude checked the links | Use `host.docker.internal` |
| Claude | Called catching `jwt.InvalidTokenError` a refactor. It changes behaviour: some tokens go from 500 to 401, and a token without `exp` was even accepted with 200 | Parth | Treated as a new rule: one parametrized test first (decision 56) |
| Parth | Decision 45 let an admin delete a started event, but the UI shows only upcoming events, so the UI could never do it | The frontend design agent (C1) | Started events are read-only (decision 64) |
| Claude | Made started events read-only (decision 64) but left two `api.md` lines that still said a started event can be deleted | The frontend audit agent | Removed one line and fixed the other. Searched every doc for the old rule |
| Parth | Asked to reuse `normalize_email` and `hash_password`, which do not exist yet | Claude searched the code | A refactor adds them before the seed's GREEN (decision 70) |
| Parth | Committed the chat exports as `6226ae7` with the message "Implement code changes to enhance functionality and improve performance", which has no code, and without the co-author trailer | Claude checked the commit | Already pushed, so left as it is. Commits should say what they contain |
| Claude | Wrote `test_root_lists_users` so that Ananya registered before root was made, but expected root first in `id` order. The RED failed with 404, which hid the wrong order | The GREEN run failed on the order, not on the code | The test makes root first, as the seed does. A copy that listed newest first still failed the test |
| Claude | Left extra or missing blank lines in `app/errors.py` and `app/security.py`, and one line over 100 characters in `tests/test_seed_root.py` | The first `ruff format --check` | Fixed with `ruff format` in a separate chore commit (decision 75) |
| Claude | Drafted `test_demoted_admin_cannot_create_event_with_same_token` so that the admin's token was first used after the demotion. It passed even on a copy that cached the user per token, because nothing was cached yet. The next copy failed, but with `DetachedInstanceError`, not on the role | Running the test against copies that should fail, and reading why they failed | The token now creates an event before the demotion. The cache copy keeps the user out of the session and fails with `201 == 403`. A failure only counts when its reason is the rule under test |
| Claude | Planned the index commit before the ordering test, so its `EXPLAIN` would show the index only for the filter and would have to be run again later | Parth | Ordering test first, then one `perf:` commit (decision 92) |
| Claude | Called the index `ix_events_starts_at_id`, which does not follow the naming convention | Claude checked `DBdesign.md` before writing the migration | `ix_events_starts_at` |
| Claude | Suggested leaving `require_member` off the search route at first, only so that its root test would fail | Parth | Use `require_member` from the start and check pass-at-once tests on a copy (decision 94) |
| Claude | Wrote `update_details` so that it applied the changes first and then removed `seats_available`, so `update_details(seats_available=5)` sent no seats. `test_update_event_rejects_seats` got 200 and failed before any copy of the code was made | The test was expected to pass at once and did not, so Claude stopped and found the reason in the helper, not the app | The helper removes seats first and adds the changes after. Fixed in its own commit, before the test |
| Claude | Took the RED commit's hash as "the latest commit" when writing think.md, so the blank text line named `9d84406` (docs: add frontend rules for Claude Code), a commit Parth made in between | Claude checked the history after an unknown commit appeared | Fixed to `4aff085`. With work going on in parallel, hashes are taken from the commit itself, not from `git log -1` later |
| Claude | In decision 111, wrote the failure of a copy check into think.md before running it, and guessed wrong (`'JAZZ-11' != 'ROCK-21'`) | The run showed `'ROCK-11' != 'ROCK-21'` | Fixed in the next commit. Failures are copied from the run, never written ahead. Claude did it again in decision 112 (`test_sort_rejects_unknown_value`: wrote `KeyError`, the run gave `200 == 422`) and fixed it the same way. Now the mark script runs only after the copy's output is read |
| Claude | When a commit failed on a stray `.git/index.lock`, the script still wrote `git rev-parse HEAD` into think.md as the GREEN hash, which was the RED commit `c1bdc39` | `git status` after the failed commit; the lock had already gone | Undone before the commit. The hash is now written only if `git log -1` shows the commit just made |
| Claude | Wrote the check that stops the app without `FRONTEND_ORIGIN` in the GREEN of the first CORS test, with no test for it | Coverage showed the `raise` line never ran | Taken out before the commit. It gets its own RED and GREEN: `test_settings_reject_missing_frontend_origin` |
| Claude | Told Parth to run `cd backend && uv run alembic upgrade head` on the dev database. `&&` does not work in his PowerShell 5, and without `--env-file .env` Alembic has no `DATABASE_URL` (`KeyError`), because `migrations/env.py` does not load `.env` | Parth ran it and pasted the errors | The command is `uv run --env-file .env alembic upgrade head`, run from `backend/`, as `app/seed.py` already says for the seed. Commands for Parth are given one per line, for PowerShell |
| Claude | Split three booking access tests into one commit each by cutting the file, but left the `root_token` import in the first one, `930ad88` (test: check an admin can book), where it is unused. Ruff fails on that commit alone | Claude noticed while listing improvements for Parth | The next commit uses it, so the branch is clean. When a file is cut into commits, ruff runs on each cut first |
| Parth | api.md examples showed six error messages the API does not send, copied from the frontend's texts, and one booking 422 message for five different inputs | Claude sent the examples to the app with a script and compared (decision 120) | The examples show what the API sends; the frontend keeps its own texts |
| Claude | Restored a copy check with `git checkout` on `repositories/bookings.py` while the file held the uncommitted GREEN, so the new `confirmed_tickets` function was lost too | `git status` after the copy showed the file unchanged, though the GREEN had not been committed | Wrote the function again and reran all tests (342 passed). A copy of a file with uncommitted changes is now made from a backup in the scratchpad, and restored from it |
| Claude | Stopped the sandbox uvicorn with `pkill -f` and a pattern that was also in the running shell's own command line, so the shell killed itself (exit 144) before the cleanup lines ran | The exit code, and the cleanup messages missing from the output | Cleaned up in a separate call: the container and copy removed, no uvicorn left. Next time stop a background server by its PID (`$!`) |

## Still open

Nothing in `requirements.md`. Parth accepted all the remaining proposed items on 2026-12-11, and we removed three that repeated others: NFR-SEC-04 (covered by FR-AUTH-06 and the role requirements), FR-SRCH-07 (covered by FR-EVT-18) and NFR-TEST-03 (merged into NFR-TEST-02).

## Frontend decisions

Decisions are in the table. The record of each test (its RED reason, commits and copy check) is in the Frontend test log below it. Both keep their F-numbers, so older references still work (F-50).

| No. | Decision | Why |
|---|---|---|
| F-1 | The frontend works step by step: Claude stops after every RED, every GREEN and every REFACTOR, and waits for Parth's "go". This replaces the root `CLAUDE.md` rule "do not stop between tests" for the frontend only. Written in `frontend/CLAUDE.md`, Workflow | Parth wants to review each frontend step before the next one (2026-12-12) |
| F-2 | The app's name is "Event Ticket Booking". The header shows it, and the browser tab title ends with it, such as "My bookings · Event Ticket Booking". `frontend-design.md` section 8 said "· Tickets" and now uses the full name | Decided by Parth in the previous frontend session (2026-12-12). One name everywhere, the same as the system's name in the docs |
| F-3 | Frontend tests run in the `Asia/Kolkata` time zone, set as `TZ` in `src/test/setup.ts` | Decided by Parth (2026-12-12). A fixed zone makes date tests give the same result on every machine (`frontend-design.md` section 5). Kolkata is the users' own zone, and its +05:30 offset is not a whole hour, so a date test cannot pass by mistake when the zone is wrongly ignored |
| F-4 | The scaffold has one smoke test, added to `test-plan.md` Step 5 in a new "Scaffold" table: the app starts and shows its name in the header | Decided by Parth (2026-12-12). It proves that Vite, React, TypeScript, Vitest, jsdom and RTL work together before the first real test. It has no requirement ID, because it checks the tools, not a feature |
| F-5 | Node.js 24 LTS (24.23.0) is installed in the sandbox from the Docker Hardened Images apt repository (`nodejs-24`). That package has no npm, so npm 12.2.3 was installed from the npm registry into `/usr/local/share/npm-global`, which is already on `PATH` | Decided by Parth (2026-12-12): the sandbox had no Node. 24 is the current LTS. **Cost:** the install lives only in this sandbox; a new sandbox needs the same two steps |
| F-6 | The scaffold follows today's `create-vite` React TypeScript template: Vite 8, TypeScript 7, and `oxlint` for `npm run lint` instead of ESLint. Only its config files were copied; its demo `App.tsx`, CSS and images were not. `strict` is set explicitly in `tsconfig.app.json` | Claude's choice, open for Parth to change: it is the template's default and `frontend/CLAUDE.md` only asks that `npm run lint` passes. Copying only the config keeps app code out of the RED commit |
| F-7 | In the sandbox, `frontend/node_modules` is a bind mount of a folder on the sandbox's Linux disk (`~/.cache/event-ticket-frontend/node_modules`). `frontend/scripts/sandbox-node-modules.sh` installs `mount` if needed, makes the mount, and runs `npm ci` when the folder is empty. Run it after every sandbox restart | `C:\dev` is a Windows mount where symlinks are not allowed, and npm failed with `EPERM ... symlink ... node_modules/.bin/jiti`. Parth chose this over `--no-bin-links` (ugly scripts) and clone mode (a new sandbox) (2026-12-12). It also keeps Linux native binaries (esbuild, rolldown, oxlint) apart from a Windows install on the host. **Cost:** the mount is lost on restart, so the script must be run again |
| F-8 | Type check with `npx tsc -b`, not `npx tsc --noEmit`. Tests and `src/test/` have their own `tsconfig.test.json` with Node types; `tsconfig.app.json` excludes them and has no Node types | `tsc --noEmit` reads the root `tsconfig.json`, which has `files: []` and only references, so it checked nothing: a file with `const x: number = "a"` passed it with exit 0 and failed `tsc -b` with exit 1. The separate config lets `setup.ts` use `process.env.TZ` while app code still cannot use Node globals: a probe with `process` in `src/` fails `tsc -b` |
| F-10 | The money test is split into three, built in this order: formatting (₹ and Indian grouping), price × tickets, and comparing two prices. Claude stops after each step | Decided by Parth (2026-12-12), after Claude pointed out that the one row "formatted and multiplied" checked two behaviours. Parth added the compare test, which `money.ts` needs for the price range filter, so it is tested on its own and not only through the search form |
| F-13 | `main` merged into `frontend` by Claude, at Parth's request, in `a38c3da` (Merge origin/main into frontend: the one list of frontend tests). `test-plan.md` Step 5 is `main`'s new list (decision 110), which replaces F-10's three money rows. The compare RED was reverted in `c9cd509` (Revert "test: add failing test for comparing two prices as cents"), because the new plan checks the price range with its own rows. In `000552a` (test: make each money plan row one named case), format and multiply stay one parametrized test each, one rule per test, and each plan row is one case with an `id` named after the row. The largest format case is now `"99999999.99"` -> "₹9,99,99,999.99", the largest event price, and the extra `"123456.78"` case, which is in no row, is gone. After the merge `frontend/CLAUDE.md` still stops after every RED, GREEN and REFACTOR (F-1): `main` never had that rule, so the merge did not touch it | Decided by Parth (2026-12-12). The new `"99999999.99"` case passed at once. On a copy that grouped in threes after the last three digits, it failed with `₹99,999,999.99`, and so did the `"4500000.00"` case with `₹4,500,000.00` |
| F-16 | New Step 5 row in `lib/money`: typed prices with no or one decimal are compared as cents, `"500"` vs `"499.99"` and `"10.5"` vs `"10.49"`, both "min is after max". `toCents` must take 0 to 2 decimals | Decided by Parth (2026-12-12), option (a) of Claude's question. The design's price pattern `^\d{1,8}(\.\d{1,2})?$` lets a person type `"500"` or `"10.5"`, but `toCents` assumed two decimals: `"500"` would throw on `BigInt("500undefined")`, and `"10.5"` would become 105 cents instead of 1050. Option (b), padding in the form first, would leave `money.ts` wrong for such input |
| F-20 | Decided by Parth after the `lib/money` section (2026-12-12): (1) a `lib/validation` row for the event price range, 0 to 99999999.99 with at most two decimals; (2) `frontend-design.md` section 10 maps the `lib/money` rows to its five functions instead of F-10's three rows; (3) `lib/dates` takes the locale as a parameter, by default the browser's language, and tests pass `"en-IN"`; (4) the `isValidPrice` test also covers `"-5"`, `"1e3"`, `"10."` and `""` | (1) Nothing tested the price limit, and `isValidPrice` accepts `"100000000"`. (3) `Intl` text depends on the machine's language, so a test that used the default would pass on one machine and fail on another. (4) Inputs that `Number` would accept, or that are half typed |
| F-22 | The local time text is what `Intl` really gives in `en-IN`, "Fri, 15 Jan, 2027, 7:00 pm", with a comma after the month. The test checks it with a regex for the needed parts in order, `/Fri.*15\sJan.*2027.*7:00\spm/` (`15\sJan` since `006596d`, see F-30), not the exact string. `test-plan.md` and `frontend-design.md` (text and the two drawings) use the new text | Decided by Parth (2026-12-12), option (a). Node 24 (ICU 78.3) gave "Fri, 15 Jan, 2027, 7:00 pm", not the plan's "Fri, 15 Jan 2027, 7:00 pm". Building the text by hand from `formatToParts` would break other languages, and `dateStyle` drops the weekday. Commas and spaces can change between ICU versions (some put U+202F before "pm"; `\s` matches it), so an exact string would break on another Node or browser. The regex still fails if the time zone is ignored: UTC would give 1:30 pm |
| F-25 | Merging: Claude merges `origin/main` into `frontend` at the end of each frontend section, so the backend's new work and docs keep arriving. `frontend` goes into `main` only once, at the end, as a GitHub pull request with "Create a merge commit" (F-114 proposed a middle merge too; cancelled). Parth pushes and opens it from the host; Claude never pushes. Written in `frontend/CLAUDE.md`, Git | Decided by Parth (2026-12-12), option (a). Before, Parth merged `main` into `frontend`. **Closed:** opening the pull request needs a push, which Claude never does. Parth first said Claude would open it, then decided (same day) to push and open it himself, so Claude does not ask about it. **Cost:** the sandbox cannot fetch, so a merge only brings what Parth last fetched on the host |
| F-30 | The date regex checks `15\sJan`, not `15 Jan`, so a different space between day and month (such as a no-break space in another ICU) still passes | Asked by Parth (2026-12-12). The test still passes; on a copy that formatted in UTC it failed (1:30 pm) |
| F-35 | The password minimum counts characters (code points), like the API, with a new Step 5 row: `"😀"` x 4 is too short | Decided by Parth (2026-12-12), option (a). Otherwise the form would send a password the server rejects with 422, which goes against checking the limits before sending |
| F-40 | REFACTOR in `31aedf6` (refactor: check the user's name with the trimmed text helper): `validateName` calls `checkTrimmedText(name, NAME_MAX, 'Enter your name.')`, so the trim and length check live in one place. All 50 tests stayed green. Also decided: no UI agent for now. After `lib/validation`, an agent gets `components/`, and it stops after every step too | Decided by Parth (2026-12-12). Two agents must not commit in the same folder at once (decision 107: mixed commits and `index.lock`) |
| F-42 | After every step Claude looks for improvements in the code, tests, docs and way of working, and lists each in the reply with a recommendation. None is applied without Parth's decision. Written in `frontend/CLAUDE.md`, Workflow | Decided by Parth (2026-12-12). Several gaps were found only because Claude happened to look, such as `.length` against Python's `len` (F-35) |
| F-44 | `validateEmail` counts UTF-8 bytes, like the API, and says "This email is too long." (also for 255 ASCII characters). New Step 5 row | Decided by Parth (2026-12-12), option (a). The backend's `email-validator` 2.4.0, tried in a scratch venv: 254 ASCII characters pass, but 254 characters with 10 "é" (264 bytes) get "The email address is too long". `.length` and `charCount` would both let it through. RED in `3cdfea4` (test: add failing test for counting an email's bytes): the 264 byte case got `undefined`, the 255 character case the old text. GREEN in `5c86e29` (feat: count an email's bytes like the API): `validateEmail` counts `new TextEncoder().encode(email).length` against `EMAIL_MAX` |
| F-45 | REFACTOR in `ee9406f` (refactor: count bytes in one helper and name the email limit in bytes): a private `byteCount(text)` next to `charCount`, used by `validatePassword` and `validateEmail`; `EMAIL_MAX` is renamed `EMAIL_MAX_BYTES`, like `PASSWORD_MAX_BYTES`. All 61 tests stayed green. Older rows keep the old name, as it was then | Decided by Parth (2026-12-12), improvements 1 and 2 after F-44: counting bytes was written twice, and the name did not say the limit is in bytes |
| F-46 | Tickets test (1 to the seats left; "Only N seats are left." or "Only 1 seat is left." above them; "Book at most 100000 tickets." over the cap with 150000 seats left; "Enter a whole number of tickets, at least 1." for 0, a fraction or nothing): RED in `903a784` (test: add failing test for tickets up to the seats left) and the cap case in `47955dd` (test: add the 100000 ticket cap case with more seats left), all failing with `TypeError: validateTickets is not a function`. GREEN in `085edaf` (feat: check tickets against the seats left and the 100000 cap): `TICKETS_MAX = 100000` in `limits.ts`; `validateTickets(tickets, seatsLeft)` checks the number, then the seats left, then the cap | Decided by Parth (2026-12-12): keep the cap although seats left never pass 100000 today (seats are at most 100000, also after adding), note it in the plan row, and test it with 150000 seats left. Claude chose the cap's own text, because "Only 100000 seats are left." would be wrong with 150000 left |
| F-47 | REFACTOR in `94305c2` (refactor: read whole numbers in one helper): a private `wholeNumber(text): number \| undefined` returns the number when the text is only digits, and `validateEventSeats` and `validateTickets` use it. All 70 tests stayed green. The seats to add check is built on it too | Decided by Parth (2026-12-12), the improvement after F-46: the pattern and `Number` were written twice |
| F-49 | Large numbers in messages use Indian grouping, from one helper. `formatCount(count)` in the new `src/lib/numbers.ts` uses `Intl.NumberFormat("en-IN")`: RED in `1f18a8a` (test: add failing test for showing a count with Indian grouping), GREEN in `bc43b34` (feat: show a count with Indian grouping). The old tests, the plan row and the design's two seat limit messages changed in `f2ea051` (test: expect large numbers in messages with Indian grouping), where ten cases failed on the old text. GREEN: the seats, tickets and seats to add messages call `formatCount` ("1,00,000"), and the price message calls `formatMoney` ("₹0 to ₹9,99,99,999.99") | Decided by Parth (2026-12-12): one style for numbers, as money already uses. Claude's choices: a separate `numbers.ts`, since counts are not money; `Intl` is safe for counts, which are whole and small; the locale is fixed to `en-IN`, unlike dates, so the grouping matches money. The price message is money, so it shows ₹ |

| F-50 | think.md keeps frontend decisions in the table and moves test records to a "Frontend test log" list, each with its F-number. A row that holds both a decision and a record stays in the table. `frontend/CLAUDE.md` says where new records go | Decided by Parth (2026-12-12), improvement 4 after F-42, done at the end of `lib/validation`: 49 rows mixed decisions with test records, so a decision was hard to find |
| F-51 | `frontend/CLAUDE.md` now says `INTERNAL_ERROR` has its own message, "Something went wrong on our side. Please try again."; only `METHOD_NOT_ALLOWED` and `HTTP_ERROR` get the general one | Decided by Parth (2026-12-12). The rule still listed `INTERNAL_ERROR` with the general message, against decision 110, the `errorMessages` rows of Step 5 and `frontend-design.md` section 5 |
| F-53 | `src/vite-env.d.ts` types `VITE_API_BASE_URL` as an optional string and turns on Vite's `strictImportMetaEnv`, so a misspelt env name is a type error. `tsconfig.test.json` includes the file too | Decided by Parth (2026-12-12), improvement 2 after F-52. A first version without `strictImportMetaEnv` still compiled `VITE_API_BASE_UR`, because Vite types every key as `any`; the probe caught it. With it, `tsc -b` gives TS2551 "Did you mean 'VITE_API_BASE_URL'?". Optional, because the client must handle a missing value |
| F-58 | At every GREEN, Claude runs the whole frontend suite and `npx tsc -b`, not only the test file being worked on. Lint and the build stay at the end of each section. `frontend/CLAUDE.md` also lists `numbers` and `validation` in the `lib/` step | Decided by Parth (2026-12-12), improvements 7 and 9 of the review after `0891d32`. Claude had already been running the whole suite at every GREEN, against the old rule; it takes seconds and catches a change that breaks another file |
| F-60 | Three findings of the review are written into `frontend-design.md` for their own sections, not fixed now: the search form checks each price with `isValidPrice` before `isMinPriceAfterMax`, and leaves out an empty date before any date helper runs (4.3); the register and login forms rely on the browser's `required` check for an empty email, so they must not use `noValidate` without their own message (4.1). A fourth, `hasStarted` treating an invalid date as not started, needs nothing, because the API always sends a valid ISO time | Decided by Parth (2026-12-12), findings 2, 3, 5 and 6 of the review after `0891d32`. A probe showed `isMinPriceAfterMax("abc", "10")` throws `SyntaxError`, and `startOfLocalDay("")` and `localInputToIso("")` throw `RangeError`. The forms that call them do not exist yet, so the fix belongs to their tests |
| F-61 | The frontend follows `frontend-design.md` section 5 on `error.message`: it never decides anything from `message`, but shows it after the mapped text for `VALIDATION_ERROR` and as a second line for `NOT_ENOUGH_SEATS`. Parth will have the backend session reword the api.md line ("About the examples") that says the frontend shows its own texts, not these | Decided by Parth (2026-12-12). Claude found the api.md line disagreeing with design section 5 while checking api.md for the client. The frontend never edits api.md. **Closed:** `main` reworded the line, and it reached `frontend` in the merge `0647629` (Merge remote-tracking branch 'origin/main' into frontend); api.md now says the frontend adds `message` only for these two codes |
| F-63 | When Parth is wrong (a fact, a doc, or a request built on a wrong assumption), Claude says so plainly in the reply, with the proof, before acting on it, and adds a "Parth" row to Frontend mistakes. Claude's own mistakes go there too. A mistake Parth asks to leave out is left out | Asked by Parth (2026-12-12) after the parsed body GREEN. The root `CLAUDE.md` asks for both sides' mistakes in think.md, but only one Parth row had been written; four more were found and added. The `63a0801` refactor is left out, as Parth asked |
| F-64 | One text per code. `FORBIDDEN` is always "You no longer have permission for this action.", in `errorMessages` and the 403 handler; the handler adds only the `GET /auth/me` reload. `SEATS_LIMIT_EXCEEDED` is "The total cannot be more than 1,00,000 seats." in all three places (the client check, `errorMessages`, and the add-seats dialog, which no longer has its own text), built with `formatCount(SEATS_MAX)` | Decided by Parth (2026-12-12) before the `errorMessages` section. The UI never offers a control outside the person's role, so a 403 means the role changed and the default `FORBIDDEN` text was never shown. `SEATS_LIMIT_EXCEEDED` had three texts, one with "100,000" against F-49; the 409 comes only when the client check was passed, such as when seats were added at the same time, so the same text reads right |
| F-66 | A new row in "4. API client", right after the ApiError row: "Sends the method and a JSON body with Content-Type: application/json, and keeps Authorization". Its test sends a token and a body in the same request and checks the method, the body, `Content-Type` and `Authorization`, so a GREEN that builds new headers for the body cannot drop the token | Decided by Parth (2026-12-12) after the 204 GREEN. Claude found that `apiRequest` could send only GET with no body, so register, login, logout and DELETE could not be built on it. The row comes before errorMessages and before the console row, which needs a body to check. The backend already allows `Content-Type` and `Authorization` in CORS preflights (decision 113). The test books, `POST /events/7/book` with `{ tickets: 2 }`, as Parth chose: booking is the real case with a token (login has none), and it also checks that `tickets` goes as a JSON number (`frontend-design.md` 4.4) |
| F-68 | Merging `origin/main`: in `frontend-design.md`, where the two sides changed different things, both are kept; where they say the same thing differently, Claude stops and asks Parth. The other files keep the rule in F-25. Written in `frontend/CLAUDE.md`, Git | Decided by Parth (2026-12-12), for every merge, after his accidental merge of `aa1e755`. Changes from `main` in that file come from backend decisions (such as decision 121), so keeping only the frontend side would lose them. The first case is the Seats to add row: "1,00,000" (F-64) against "100,000" is the same thing said differently, so Claude will ask, while decision 121's new sentence is kept |
| F-69 | The UNKNOWN_ERROR row is renamed and parametrized: an error body not in the error format throws `UNKNOWN_ERROR` and keeps the status, for 502 with JSON of another shape and 502 with text that is not JSON | Decided by Parth (2026-12-12), improvement 1 after `f29a85a` (feat: throw ApiError from the error body). Today the first gives a `TypeError` on `body.error.code` and the second a `SyntaxError` from `response.json()`. Both break the same rule, so one parametrized test. Keeping the status lets a later log say what the server or proxy sent |
| F-72 | On the dashboard and My Bookings, only the newest request's answer is shown. `useEventsPage` and My Bookings' page load set an `ignore` flag in the `useEffect` cleanup, so an older answer that arrives after a newer request is dropped. Requests are not aborted. Written in `frontend-design.md` 6 (Paging); one test row each in the Dashboard and My Bookings sections of the test plan | Decided by Parth (2026-12-12) after the NETWORK_ERROR GREEN. Claude had suggested a line saying an `AbortError` must not become `NETWORK_ERROR`; Parth said no, because aborting is not planned. The real risk is the one aborting would have solved: with a slow network, Next then Next again, or a new search, could show an older page last. The flag solves it without aborting, so the client needs no change |
| F-74 | A new row in "4. API client", after the UNKNOWN_ERROR row: a success body that is not JSON throws `UNKNOWN_ERROR` and keeps the status (200 with an HTML page). Its own test, because it is a different rule from the error body one. Written in `frontend-design.md` 5, point 6 | Decided by Parth (2026-12-12) after the UNKNOWN_ERROR RED, from Claude's improvement. Today `response.json()` on such a body gives a raw `SyntaxError`, so a page shows no general message. Two real causes: a captive portal (a Wi-Fi login page answers 200 with HTML before the person has logged in to the network), and a `VITE_API_BASE_URL` that points at the frontend, where Vite answers 200 with `index.html` |
| F-76 | `SEATS_LIMIT_EXCEEDED` has a new text, in all three places of F-64 (the client check, `errorMessages`, and the add-seats dialog): "An event can have at most 1,00,000 seats, including booked ones.", still built with `formatCount(SEATS_MAX)`. It replaces F-64's "The total cannot be more than 1,00,000 seats." `lib/validation` changes in its own RED/GREEN, because its test checks the old text | The text was suggested by a reviewer and decided by Parth (2026-12-12) for the merge of `origin/main`, where `frontend-design.md` had "1,00,000" on the frontend side and "100,000" on `main`. Since decision 121 the server also counts booked tickets, which the page cannot see, so a number the client check accepts can still get 409; "including booked ones" tells the person why |
| F-79 | For the "5. errorMessages" section only, Claude works through the whole section without stopping between steps, as backend decision 104 does: each test still gets its own RED and GREEN commit, with every failure shown and a copy check for a test that passes at once. Claude stops only for a design question, an unexpected failure, or anything that looks wrong or could be better, and gives a summary at the end. F-1 (stop after every step) applies again from the next section | Decided by Parth (2026-12-13), after the API client section. F-1 is not changed and `frontend/CLAUDE.md` keeps it, because the exception is for this one section |
| F-80 | Three choices for `errorMessages`. (1) The test "Every error code in api.md maps to a message" reads the codes from the error table in `docs/api.md` and first checks that they are exactly the same set as the codes in the test's own table of texts; then each code gets its text. A broken table format or an empty parse fails the test instead of passing quietly, and a new code from `main` fails it with that code's name. (2) A new row after "An unknown code gets the general message": `NETWORK_ERROR` gets "We could not reach the server. Check your connection and try again.", because that text had no test. (3) Claude's choice: `errorLines(error)` takes the `code` and `message` of an `ApiError` and returns `string[]`, one line each, so a page shows each line in its own element with no `\n` or CSS | (1) and (2) decided by Parth (2026-12-13) before the section's first RED; the set check was his addition. (1) Option B over a list typed by hand, which would not notice a new code in api.md. (2) `NETWORK_ERROR` is client only, so the api.md test does not cover it |
| F-89 | For the "6. Session and routes" section only, Claude stops once per test, after its GREEN (or after a test that passed at once and its copy check), instead of after every step. The report gives the RED's failure reason, both commits and the copy check if any. RED and GREEN are still separate commits. Claude still stops at once for a design question, an unexpected failure, or anything that looks wrong or could be better. Before the first RED, Claude shows the 401 design for Parth to approve | Decided by Parth (2026-12-13) after the errorMessages section (F-79). F-1 and `frontend/CLAUDE.md` are not changed, because this is for one section |
| F-90 | The 401 design before Step 6, written in `frontend-design.md` 5: `sessionStore` holds the token and one listener (`setOnExpired`); the client calls `expireSession(sentWith)` on 401 `INVALID_TOKEN` with the token the request was sent with; `expireSession` does nothing when that token is `null` or no longer the store's token, and otherwise clears the token and the user in the store at once, then calls the listener; `SessionProvider` sets the listener, re-renders from the now empty store and opens `/login` with `{ from, reason: 'INVALID_TOKEN' }`, and the login page shows `errorLines({ code: reason })`. Two new rows in section 6: the client reports `INVALID_TOKEN` with its token, but not `INVALID_CREDENTIALS` or a request without a token; and a 401 from a request sent before a new login is ignored | Parth proposed the listener, the Provider and the stale-token check, which makes several 401s log out once; approved on 2026-12-13. Claude changed two things, which Parth accepted: only `INVALID_TOKEN` with a token starts it, because a wrong password is a 401 sent with no token and `null === null` would log out on the login page; and the store clears the token itself before the listener, so the once-only rule does not wait for a React render. A first version of this row said the Provider clears the user; the user lives in the store with the token (`frontend-design.md` 5), so the store clears both. Fixed before any code. The client row was missing: without it rows 9 and 10 could pass while the real client never reports a 401. The text travels as a code, not as text, so `errorMessages` stays its only home (F-64) |
| F-91 | Logging in is `useSession().login({ access_token, user })` in `SessionProvider`: it puts the token and user into `sessionStore`. **Changed by F-101:** it no longer navigates; `GuestRoute` on `/login` opens `location.state.from` if it is a plain path, or else the role's home page. (First version: `login` itself opened `from` if it started with `/` and not `//`, or else the role's home page.) `LoginPage` (section 8) only calls `auth.login` and passes the response on. Section 6's tests log in through `useSession().login`; the storage test's mapping in `frontend-design.md` 10 changes from `LoginPage` to `SessionProvider` | Decided by Parth (2026-12-13), option A, before section 6's first RED. The design mapped the storage test through `LoginPage`, which is built in section 8, after section 6, and row 3 (return after login) also needs a login. Keeping the redirect in one place means section 6 tests the code that really stores the token. Option B, building the login page first, would have changed the build order |
| F-95 | `App.tsx` holds only the header and the routes. `main.tsx` puts it inside `BrowserRouter` and `SessionProvider`, in that order, because the Provider reads `useLocation`. Tests use `test/renderWithProviders.tsx` (already in `frontend-design.md` 9): it renders what it is given inside a `MemoryRouter` at a given address and a `SessionProvider`. It also holds two test parts: `LogInButton`, which calls `useSession().login` and stands in for the login form until section 8, and `CurrentAddress`, which shows the router's path and query so a test can check where the app went | Decided by Parth (2026-12-13), option A, before row 3: its test must log in, and a button outside `App` cannot reach a Provider inside it. Option B, a working login form now, would have pulled section 8's work forward without its tests. Parth asked for the shared wrapper so no test repeats it |
| F-97 | After row 3, three changes. (1) The return address is used only if its first character is `/` and its second is neither `/` nor `\`; the row 4 test is parametrized over `//evil.com`, `https://evil.com`, `evil.com` and `/\evil.com`, and each must end on the home page. `frontend-design.md` 2 and `frontend/CLAUDE.md` say so. (2) Login opens the return address with `replace`, so Back does not lead to `/login`; a new row after row 4 tests it. (3) The return test matches the whole address, and the older tests use `renderWithProviders` | Decided by Parth (2026-12-13). (1) Browsers read `/\evil.com` as `//evil.com`, so "not `//`" alone would let it through; Parth added the backslash and the four cases. (2) and (3) were Claude's improvements after F-96. Parth also asked for `replace` on `ProtectedRoute`'s redirect to `/login`; it was already there |
| F-100 | Three choices before row 5. (1) `npm run lint` is `oxlint --deny-warnings`, so a warning fails it. (2) Row 5 is parametrized over user and admin, who go to `/`, and root, who goes to `/users`. (3) `renderWithProviders` takes a `user` option, so a test starts logged in and opens `/login` directly. For that, the user moves into `sessionStore` beside the token, as `frontend-design.md` 5 already says, and `SessionProvider` starts from the store | Decided by Parth (2026-12-13) after F-99. (1) After Claude's mistake in `2772356`, where a warning passed with exit 0. Checked on a copy: with the warning back, lint exits 1. (2) Parth added admin. (3) Claude had planned to reach `/login` with Back, but after F-99 both redirects replace, so `/login` is no longer in history; Parth caught it before any code. The store change is a refactor with its own commit, before row 5's RED |
| F-101 | After login there is one navigation, from `routes/GuestRoute.tsx` around `/login`: a logged-in person goes to `location.state.from` if `isPlainPath` allows it, or else to `roleHome(role)`, with `replace`. `useSession().login` only changes the session. `isPlainPath` moves to `routes/isPlainPath.ts`. Root with a return address of `/bookings` gets no special code here: row 6's route check sends root on to `/users` | Decided by Parth (2026-12-13), option B, after row 5's first GREEN broke row 3. `login` set the user at once, while React Router's `navigate(from)` ran as a lower-priority transition; React rendered `/login` with the user first, so `GuestRoute` sent them to `/`, and that won. Claude proved it with a probe: setting the user inside `startTransition` made all route tests pass (option A). Option A would depend on React Router's inner use of transitions; B removes the race, sends root straight to `/users` after an unsafe return address, and sends a login with no return address home with no extra code |
| F-103 | `ProtectedRoute` takes a required `roles` allowlist, like the backend's `require_member` ("a new role gets no access by default"): a visitor goes to `/login`, and a logged-in person whose role is not listed goes to `roleHome(role)`. `/` and `/bookings` list `user` and `admin` (`MEMBERS` in `App.tsx`). Row 6 has a third case: root who logs in after being sent from `/bookings` ends on `/users` | Decided by Parth (2026-12-13) before row 6. The third case checks what F-101 said: `GuestRoute` returns root to `/bookings`, and this role check, not special login code, sends root on |
| F-106 | The Not found page shows the heading "Page not found", the line "This page does not exist." and a link "Go to the home page" to `/`, for everyone; the route checks send a visitor on to `/login` and root on to `/users`. The no-alert check for the `/users` test is noted under section 9 of the test plan, to be added with that section's first alert | Decided by Parth (2026-12-13) before row 8. `frontend-design.md` 2 only said "Not found, with a link home"; Claude suggested the texts. One link to `/` avoids a role check on this page |
| F-109 | When a 401 ends the session, login keeps the current address as `from`, so logging in again returns to the same page through `GuestRoute` (F-101). A new row after row 10 tests it: "After a session ends, logging in again returns to the same page". The session-ended text is an info alert, `role="status"` (design 4.2 and 7), shown only when `state.reason` is `INVALID_TOKEN`, with the text from `errorLines` | Decided by Parth (2026-12-13) before row 10. Without the new row, the listener could drop `from` and no test would notice. Claude's proposal had said `role="alert"`; the design says info, so `role="status"` |
| F-110 | When a 401 ends the session, the listener in `SessionProvider` does not navigate. It only re-renders from the emptied store and keeps `endReason: 'INVALID_TOKEN'`, which the context gives to the routes. Log out sets it back to `null`, not login: `ProtectedRoute` reads it only when no one is logged in, and only a 401 or a log out leaves no one logged in. Test plan section 9's log out row checks it: a 401, a new login, then log out shows no session-ended text. `ProtectedRoute` sends the visitor to `/login` as before, with `state` `{ from, reason: endReason }`. This replaces design 5's earlier bullet, where the Provider opened `/login` itself and kept `from` in a ref from `useLocation`. If row 11 ("After a session ends, logging in again returns to the same page") passes at once, its copy check takes `from` out of `ProtectedRoute` | Decided by Parth (2026-12-13), option B, the F-101 rule: one navigation from one place. Row 10's first GREEN had the listener clear the user and call `navigate('/login', { state: { reason } })`; the address became `/login` but the text did not show. Claude's probes: the login page received `{"from":"/bookings"}`, so `ProtectedRoute`'s `Navigate` ran on the cleared user and won over the listener's `navigate`, which React Router runs as a transition. Clearing the user inside `startTransition` made both tests pass (option A), but that is the path F-101 left, because it depends on React Router's inner use of transitions. B also removes the ref and the Provider's `useNavigate`. A 401 always arrives inside a `ProtectedRoute`, because only protected pages send a token. The reset moved from login to log out after row 11, decided by Parth on Claude's suggestion: the design said `login` resets it, but no test could fail without that, and the only case where a stale reason shows is a log out after a new login |
| F-114 | **Cancelled (2026-12-13):** there is no middle pull request; F-25 stands, and `frontend` goes into `main` only once, at the very end. Parth's message said "frontend ko main mein ek beech ka merge … (PR se, merge commit)", which Claude wrote down as a pull request into `main`; Parth meant only merging `origin/main` into `frontend`, as F-25 already says. Cancelled before any push. *Was:* Changes F-25: before the final merge, `frontend` also goes into `main` once in the middle, through a GitHub pull request with "Create a merge commit". It was done on 2026-12-13, after row 12 of test plan section 6 ("Several 401s at once log out only once"), with `origin/main` at `2323038` (docs: mark cancel and delete with bookings as built in api.md) already merged into `frontend`. Parth pushes and opens the PR from the host; Claude never pushes. After it, the work goes on as in F-25: `origin/main` is merged into `frontend` at the end of each section, and the last merge into `main` still comes at the very end. Written in `frontend/CLAUDE.md`, Git | Decided by Parth (2026-12-13), after row 12, at the end checks. The middle merge carries section 6 only in part: the stale-token check (row 13) and the 403 rows are not built yet, and the 401 flow ignores only a token already cleared. It also carries `.gitignore`'s Vite lines, the frontend's changes to `frontend-design.md`, `test-plan.md` (Step 5) and `think.md` (Frontend sections), and the `prompts/` transcripts. Because `origin/main` was fully merged into `frontend` first, the pull request should have no conflicts |
| F-115 | Decision 128 on the frontend, done after test plan section 6 in separate `chore` commits: (1) `vite.config.ts` proxies `/api` to the address in `API_PROXY_TARGET`, read by the config in Node, with no `VITE_` prefix so it never reaches the browser bundle; default `http://localhost:8000`, and in the sandbox `http://host.docker.internal:8000`, because the backend runs on the host. (2) `.env.example` sets `VITE_API_BASE_URL=/api`; `client.ts` does not change, because `fetch` takes a relative URL. (3) `vercel.json` has two rewrites, in this order: `/api/*` to the Render URL, then every other path to `/index.html`, so a reload on `/bookings` opens the app instead of Vercel's 404. (4) Test plan section 16's heading becomes "Future work (decision 127)". Design 5 point 1 and section 9's folder list are updated with them | Decided by Parth (2026-12-13) after the merge of `origin/main` at `093a13b` (docs: add the README and explain each step in PLAN.md). Claude had proposed `localhost:8000` as a fixed proxy target; Parth corrected it, since the backend runs on the host, not in the frontend's sandbox. The `/index.html` fallback is Claude's addition: decision 128 named only the `/api` rewrite. The Render URL comes from Parth. **Done (2026-12-13):** `5d76566` (chore: proxy /api in the dev server to API_PROXY_TARGET), checked with a stub server (the variable's target got `/api/health`, the default gave a 502 proxy error, the variable is not in the built bundle); `da04b9d` (chore: call the API on the app's own address, /api); `be1481d` (chore: add vercel.json with the /api rewrite and the index.html fallback), with `https://REPLACE-WITH-RENDER-URL.onrender.com` until Parth has the Render URL; the section 16 heading with F-124 |
| F-117 | 403 `FORBIDDEN`, as for 401: the page or dialog that sent the request shows the text with `errorLines` in a `role="alert"` alert, and there is no global 403 alert. The client calls `reportForbidden(sentWith)` in `sessionStore`, which calls the listener from `setOnForbidden` only when `sentWith` is the store's token now. `SessionProvider` sets that listener; it calls `GET /auth/me` through `api/auth.ts` and stores the returned user, so the routes and controls follow the new role. Section 6's row "A 403 shows 'You no longer have permission for this action.'" moves to section 12 (Admin controls). Section 6's other 403 row becomes one parametrized test: with the current token the role changes, with an older token nothing is reloaded. Several 403s at once each call `/auth/me`, left as it is for now | Decided by Parth (2026-12-13), option A, before section 6's 403 rows. Design 5 said what the app does on a 403 but not who shows the text or who calls `/auth/me`. In Step 5's "Now" pages a 403 cannot happen: only root's users page exists, and root's role never changes (`ROOT_ROLE_LOCKED`), so the text row waits for the admin dialogs, where a real 403 can happen. The text mapping is already checked by F-81's test. Option B, a global alert from the Provider, would show the error twice next to a dialog's own alert, or make every dialog skip 403. The `sentWith === token` rule is Parth's addition, as a case of the reload row |
| F-119 | Two changes after the 403 reload row. (1) A new section 6 row, "If /auth/me fails after a 403, the role stays and nothing crashes": the `.catch` on `getMe()` comes with its own RED, the rejection that nothing catches. (2) `frontend/CLAUDE.md`, Tests: only the session's 401 and 403 tests stub `fetch`, because they check the whole path from the client through the session store to the Provider; other component tests still mock the `api/` modules | Decided by Parth (2026-12-13) at the 403 row's GREEN. Claude had planned the `.catch` inside that GREEN without a test; Parth asked for the GREEN without it and a row of its own. Claude pointed out that rows 10 and 15's Provider tests stub `fetch`, against `frontend/CLAUDE.md`'s rule; mocking `api/` there would take out the client, whose 401 and 403 checks are what is tested |
| F-121 | The 403 listener keeps the token `getMe()` is sent with and stores the answer only if the store still holds that token. A new section 6 row, parametrized: (A) a 401 ends the session while `/auth/me` is on its way; (B) a new login (Asha) happens meanwhile. In both, the session stays as that change left it | Decided by Parth (2026-12-13), after Claude found it at row 16's GREEN. Without it, in (A) the old user came back with no token: the page looked logged in, every request went without a token, and their 401 ended nothing (`sentWith` is `null`), so the person never reached login. In (B) Asha's token would carry Ravi's name and role. Same rule as F-90 and F-117: an answer counts only for the session that asked |
| F-123 | Step 5 section headings in the test plan say "(Done)" once every row is Done: sections 0 to 6 and 3b now. `PLAN.md`'s "Step 5: Frontend" gets a table of the frontend sections with their row counts and status, which the frontend session keeps up to date; it changes nothing else in `PLAN.md`. Written in `frontend/CLAUDE.md` | Asked by Parth (2026-12-13) at the end of section 6: "(Now)" on finished sections no longer said anything. `PLAN.md` is Parth's file and `main` changes it too, so the frontend touches only that one table, to keep merges small |
| F-124 | **Replaced by F-131 (2026-12-13).** *Was:* For test plan sections 7 to 10 (Register page, Login page, Header and log out, Root users page), Claude stops once per test, after its GREEN, or after a test that passed at once and its copy check, as F-89 did for section 6. The report gives the RED's failure reason, both commits and the copy check if any. RED and GREEN stay separate commits. Claude still stops at once for a design question, an unexpected failure, or anything that looks wrong or could be better. F-1 and `frontend/CLAUDE.md` are not changed, because this is for these four sections | Decided by Parth (2026-12-13) after section 6, where F-89's way worked |
| F-126 | Every `api/` module gets a small test of its own, with a `fetch` stub, as the client tests have: each function's method, path, query and exact body. First `api/auth.test.ts`, as a new section 7 row: `register` sends POST `/auth/register` with exactly name, email and password, and `getMe` sends GET `/auth/me`. `events.ts`, `bookings.ts` and `users.ts` get theirs as the first row of the section that adds them. Written in `frontend/CLAUDE.md`, Tests | Decided by Parth (2026-12-13) after row 1 of section 7. Component tests mock `api/`, so nothing checked that `register` really posts only those three fields to the right path; a wrong path or an extra field would reach the API untested and get 404 or 422 |
| F-129 | Five additions to section 7, in this order after row 3: (1) row 2 gets an empty email case. Its copy check adds `noValidate`; if the test still passes, jsdom is not stopping the form, and the case checks `toBeRequired()` on the email field and no `noValidate` on the form instead. Then rows 4 and 5, then (2) the password hint "At least 8 characters." is always shown and is itself the short-password error, one element in `aria-describedby`, with only `aria-invalid` changing, so the same line never shows twice; the 72-byte message stays separate. (3) A field's error goes away when that field changes; new errors come on the next submit. (4) After a submit with errors, focus moves to the first field with an error. (5) Not a row: in section 8, when the login form uses the same pattern, the field markup moves into a `TextField` component as a refactor | Decided by Parth (2026-12-13) after row 2, from Claude's five suggestions. The copy check rule for the email case is Parth's |
| F-131 | From row 3 of section 7 on, Claude works through each frontend section without stopping between tests, and stops only for a flaw: a bug, docs that disagree, a gap in the design, or an unexpected failure. UX and refactor suggestions are collected and listed with the section-end summary, each with a recommendation. Improvements already agreed keep their rows in the plan and are built in order; two more rows from row 3's suggestions: the 409 alert's "Log in" link opens /login with the email filled in, and the server's alert goes away when the form is sent again. Replaces F-124, and F-1's stop after every RED, GREEN and REFACTOR; `frontend/CLAUDE.md`, Workflow, is changed with it | Decided by Parth (2026-12-13) after row 3 of section 7. Stopping after each test cost a round trip per test, while most tests followed the plan and the design with nothing to decide |
| F-140 | Theme: minimal, orange and white, in design 7. Page background `orange-50` to white (`bg-linear-to-b`); cards, dialogs and header white with a `slate-200` border and `shadow-sm`; main buttons `orange-700` with white text, hover `orange-800`; links and the active nav underline `orange-700`; focus ring `orange-600`; a 3 px `orange-500` to `amber-400` strip on top of the header and a logo mark with no letters, both decorative. "Only 5 seats left" becomes `red-700` on `red-50`, and "Started" a neutral `slate-700` on `slate-100` badge. Colours have names in `@theme`: `--color-brand`, `--color-brand-hover`, `--color-brand-soft`, and Claude's addition `--color-brand-ring` for the focus ring. Every pair's ratio in design 7 is computed with the WCAG formula from Tailwind v4's own OKLCH values. Danger buttons (`red-600`) appear only in confirm dialogs, never next to a primary button, and name their action. Built in code with section 8's `TextField` and `Button` refactor; the strip's two colours became the tokens `--color-accent-start` and `--color-accent-end` there, so no component names an orange shade | Asked by Parth (2026-12-13), with the rest left to Claude. Orange-600 and 500 cannot carry white text: computed, white on them is 3.59:1 and 2.89:1, so text buttons use `orange-700` (5.23:1; v4's `orange-700` is #CA3500, not v3's #C2410C). Links stay readable on the tinted top of the page (4.93:1 on `orange-50`). Amber for few seats would look like the brand, not a warning. The gradient's colours are 2.89:1 and 1.72:1 on white, so no text, the app name included, sits on it. `red-600` and `orange-700` are close in hue, so a danger button must never stand where a primary one could be expected. Ratios replace design 7's earlier "approximate" ones, which came from v3 hex values (decision 67 asked for this check) |
| F-141 | From the section 7 list: (1) `TextField` and `Button` components, built in section 8 with the theme (F-140); (2) a `PasswordField` with a Show button, on register and login; (3) one parametrized row for the links between register and login; (4) one parametrized row for register's 422 and network messages; (5) no required mark on each label: a form says "All fields are required." once above its fields, because our forms have either every field required or none; design 7 and 4.1/4.2 are updated; (6) the styling comes with the refactor. The new rows go in section 8, under "Added after section 7". Vitest's `vmThreads` pool is not tried: 12.7 s is fine | Decided by Parth (2026-12-13) at the end of section 7. A mark on every label of a form where every field is required repeats the same thing three times |

### Frontend test log

- **F-9.** Scaffold smoke test, `src/App.test.tsx`: RED in `40c9320` (test: add failing smoke test for the frontend scaffold), GREEN in `0d8b275` (feat: show the app name in the header). RED failed with `Failed to resolve import "./App"`. GREEN is an `App` whose `<header>` holds the name, plus `index.html`, `main.tsx` and `index.css` (`@import "tailwindcss"`). The tsconfig fix is `chore` commit `634d38f` (chore: type-check tests in their own tsconfig with Node types). The test TZ was checked with a throwaway test: Node reports `Asia/Calcutta`, ICU's old name for `Asia/Kolkata`, so date tests check offsets and formatted text, never the zone's name *Why:* Section summary. End checks all pass: `npm test`, `npm run lint`, `npx tsc -b`, `npm run build`
- **F-11.** Money format test, `src/lib/money.test.ts` (99.99, 4500.00, 123456.78, 4500000.00, 999999999.99): RED in `57f47bb` (test: add failing test for showing money with Indian grouping), failing with `Failed to resolve import "./money"`. Test data fixed in `67266ec` (test: fix the largest amount in the money format test). GREEN in `e045237` (feat: show money with ₹ and Indian grouping): `formatMoney` in `src/lib/money.ts` splits the string at the dot and groups the whole part by hand (last three digits, then pairs), with `CURRENCY_SYMBOL` in front. No `Number`, so no amount loses precision *Why:* The first of the three money tests (F-10)
- **F-12.** Money multiply test (`"99.99"` × 3 = `"299.97"`, and the largest total the API allows, `"99999999.99"` × 100000 = `"9999999999000.00"`): RED in `2681b83` (test: add failing test for exact price × tickets), failing with `TypeError: multiplyMoney is not a function`. GREEN: `multiplyMoney` turns the price into `BigInt` cents, multiplies by the tickets and writes the cents back as a two-decimal string *Why:* The second case stops a GREEN that only returns `"299.97"`, and takes its values from api.md's Limits, not from outside the plan. No test can catch a float here: even the largest total is below 2^53 cents, so `Number` with `toFixed(2)` would pass both cases. The "no floats" rule is kept by the code rules and review
- **F-14.** Free event price test (`"0.00"` -> "Free", `"4500.00"` -> "₹4,500.00"): RED in `fce7529` (test: add failing test for showing a free event price), failing with `TypeError: formatEventPrice is not a function`. GREEN: `formatEventPrice` shows "Free" when the price is 0 cents, and otherwise calls `formatMoney` *Why:* Claude's choices: a separate `formatEventPrice`, because only an event's price shows "Free" (`frontend-design.md` section 5) and a booking total still uses `formatMoney`. The "paid event" case stops a GREEN that always returns "Free". Zero is checked as `BigInt` cents, not as the text `"0.00"`
- **F-15.** Min after max test, one case so far (`"500.00"` vs `"499.99"` -> `true`): RED in `d40968f` (test: add failing test for a min price after the max price), failing with `TypeError: isMinPriceAfterMax is not a function`. GREEN in `896e7d3` (feat: say when a min price is after the max price): `isMinPriceAfterMax` compares the two prices as `BigInt` cents. The rows "equal min and max" and "typed prices with no or one decimal" become more cases of the same test *Why:* Claude's choice of name and shape: the search form only needs yes or no
- **F-17.** Equal min and max case (`"500.00"` vs `"500.00"` -> `false`), added to the `isMinPriceAfterMax` test: passed at once, because the GREEN uses `>`. On a copy that used `>=`, it failed with `true` instead of `false` *Why:* The copy check the rules ask for, for money
- **F-18.** Typed price cases (`"500"` vs `"499.99"`, `"10.5"` vs `"10.49"`, both `true`), added to the `isMinPriceAfterMax` test: RED in `d1a751f` (test: add failing test for typed prices with no or one decimal). `"500"` failed with `SyntaxError: Cannot convert 500undefined to a BigInt`; `"10.5"` failed with `expected false to be true`, because it was read as 105 cents. GREEN in `a082a93` (feat: read typed prices with no or one decimal as cents): `toCents` takes a missing fraction as empty and pads it to two digits, so `"500"` is 50000 cents and `"10.5"` is 1050 *Why:* Row added by F-16. The format, multiply and Free tests also use `toCents` and stayed green
- **F-19.** Price decimals test (`"10"`, `"10.5"`, `"10.01"` valid; `"10.001"` not): RED in `82f23f0` (test: add failing test for a price with at most two decimals), failing with `isValidPrice is not a function`. GREEN: `isValidPrice` checks `^\d+(\.\d{1,2})?$`. The design's full pattern also limits the whole part to 8 digits, but no test asks for that yet, so it is not in the minimum code *Why:* Last row of `lib/money`. GREEN in `33e1753` (feat: accept a price with at most two decimals). Step 5 had no test for the price range 0 to 99999999.99; F-20 adds a `lib/validation` row
- **F-21.** `isValidPrice` cases `"-5"`, `"1e3"`, `"10."` and `""` (F-20), added to its test: all passed at once, because the regex allows only digits, then a dot with one or two digits. On a copy that used `Number.isFinite(Number(price))` and only refused three decimals, all four failed with `true` *Why:* The copy check the rules ask for, for money
- **F-23.** Local time test: RED in `0f47685` (test: add failing test for showing an API time in local time), failing with `Failed to resolve import "./dates"`. GREEN in `8e139f0` (feat: show an API time in local time with Intl): `formatDateTime(iso, locale?)` formats with `Intl.DateTimeFormat` (short weekday, day, short month, year, hour, 2-digit minute) *Why:* Claude's choice: `locale` is optional instead of defaulting to `navigator.language`. Without a locale, `Intl` already uses the browser's language (F-20), and the module does not need `navigator`
- **F-24.** datetime-local test: RED in `290ceee` (test: add failing test for sending a local date-time with Z), failing with `TypeError: localInputToIso is not a function`. GREEN in `6e31641` (feat: send a local date-time as ISO with Z): `localInputToIso` returns `new Date(value).toISOString()`; JavaScript reads a date-time without a zone as local time *Why:* Checked as an exact string, because `toISOString()` does not depend on ICU
- **F-26.** Start of a local day test: RED in `7bc7774` (test: add failing test for the start of a local day), failing with `TypeError: startOfLocalDay is not a function`. GREEN in `3d88575` (feat: give the start of a local day for date_from): `startOfLocalDay` splits the day into year, month and date and returns `new Date(year, month - 1, date).toISOString()` *Why:* `new Date("2027-01-15")` reads a date-only string as UTC midnight and would give `"2027-01-15T00:00:00.000Z"`, so the parts are passed one by one to get local midnight. `Number` is fine here: these are calendar parts, not money
- **F-27.** End of a local day test: RED in `c34154e` (test: add failing test for the end of a local day), failing with `TypeError: endOfLocalDay is not a function`. GREEN in `247e6d4` (feat: give the end of a local day for date_to): `endOfLocalDay` builds `new Date(year, month - 1, date, 23, 59, 59, 999)`, the last millisecond of that local day *Why:* The backend accepts milliseconds in `date_to` (decision 87, Q14)
- **F-28.** REFACTOR after the end of day test: `startOfLocalDay` and `endOfLocalDay` call one private helper, `localTimeOnDay(day, hours, minutes, seconds, ms)`, which splits the day and builds the local `Date`. All 25 tests stayed green *Why:* Asked by Parth (2026-12-12): both functions repeated the same split line
- **F-29.** Has started test (now equal to the start -> `true`, one second before -> `false`): RED in `90c1c30` (test: add failing test for when an event has started), failing with `TypeError: hasStarted is not a function`. GREEN: `hasStarted(startsAt, now)` returns `Date.parse(startsAt) <= now.getTime()`, with the clock passed in *Why:* Last row of `lib/dates`. `<=` matches the backend: list and search show only `starts_at > now` as upcoming, so an event has started when `starts_at <= now`. GREEN in `670e2a2` (feat: say when an event has started, with the clock passed in)
- **F-31.** Name required test (`""` and `"   "` -> "Enter your name.", `"  Asha  "` -> no error): RED in `34cfef7` (test: add failing test for a required name after trimming), failing with `Failed to resolve import "./validation"`. GREEN in `c54d6a5` (feat: require a name after trimming spaces): `validateName` returns the message when the trimmed name is empty *Why:* Claude's choices: one function per field, returning the message for the field or `undefined`; and the text "Enter your name.", since the design gives none
- **F-32.** Name length test (100 characters ok, also with spaces around them; 101 -> "Use at most 100 characters."): RED in `c24c031` (test: add failing test for a name of at most 100 characters), where only the 101 case failed, with `undefined`. GREEN in `656dd08` (feat: limit a name to 100 characters after trimming): `src/lib/limits.ts` starts with `NAME_MAX = 100` from api.md, and `validateName` checks the trimmed length against it. The message takes its number from `NAME_MAX` *Why:* The two 100 character cases guard against a wrong limit and against counting before trimming. Claude chose the text "Use at most 100 characters."
- **F-33.** Email length test (254 characters accepted, 255 -> "Use at most 254 characters."): RED in `41665e9` (test: add failing test for an email of at most 254 characters), failing with `TypeError: validateEmail is not a function`. GREEN in `b453694` (feat: limit an email to 254 characters): `EMAIL_MAX = 254` in `limits.ts`, and `validateEmail` checks only the length *Why:* Parth asked for both the 254 and the 255 case. The email is not trimmed, because api.md trims only name, code and venue. The browser's `type="email"` checks the format (`frontend-design.md` 4.1)
- **F-34.** Password minimum test (7 characters -> "At least 8 characters.", 8 -> no error): RED in `3d6c5d7` (test: add failing test for a password of at least 8 characters), failing with `TypeError: validatePassword is not a function`. GREEN: `PASSWORD_MIN = 8` in `limits.ts`, and `validatePassword` checks `password.length`, without trimming *Why:* The message is the design's password hint, so hint and error read the same. `.length` counts UTF-16 units, so four emoji count as 8, while the backend (`StringConstraints(min_length=8)`, Python `len`) counts 4 and rejects them. GREEN in `0ee708f` (feat: require a password of at least 8 characters). F-35 closes this
- **F-36.** Password characters test (`"😀"` x 4 -> "At least 8 characters."): RED in `23d8e7e` (test: add failing test for counting a password's characters), failing with `undefined`, because `.length` counted 8. GREEN in `d9f5e57` (feat: count a password's characters like the API): a private helper `charCount(text)` returns `[...text].length`, the number of code points, and `validatePassword` uses it. Parth asked for the helper to be used for the name too, with its own emoji case and a new Step 5 row *Why:* Decided by Parth (2026-12-12). The name has the same gap: 100 emoji are 100 characters for the API but 200 for `.length`
- **F-37.** Name characters test (`"😀"` x 100 accepted): RED in `907f6b8` (test: add failing test for counting a name's characters), failing with "Use at most 100 characters." instead of no error, because `.length` counted 200. GREEN in `20d2886` (feat: count a name's characters like the API): `validateName` counts the trimmed name with `charCount` *Why:* Second use of the helper from F-36
- **F-38.** Password bytes test (`"क"` x 24 = 72 bytes accepted; x 25 = 75 bytes -> "This password is too long."): RED in `260a5b9` (test: add failing test for a password over 72 bytes), where only the 75 byte case failed. GREEN in `c12d9e0` (feat: reject a password over 72 bytes): `PASSWORD_MAX_BYTES = 72` in `limits.ts`, and `validatePassword` counts bytes with `TextEncoder`, after the minimum check *Why:* The text is the design's (4.1). The backend checks `len(password.encode()) > 72` the same way
- **F-39.** Event text test (code 1 to 50, event name and venue 1 to 200, after trimming; three cases each): RED in `1809dad` (test: add failing test for event code, name and venue lengths), all nine failing with `TypeError: check is not a function`. GREEN: `EVENT_CODE_MAX = 50` and `EVENT_TEXT_MAX = 200` in `limits.ts`, a private `checkTrimmedText(value, max, emptyMessage)` that trims, counts with `charCount` and gives the message, and `validateEventCode`, `validateEventName` and `validateVenue` on top of it *Why:* Claude's choices: the messages "Enter a code.", "Enter the event name.", "Enter the venue." and "Use at most N characters.", since the design gives none. GREEN in `c095595` (feat: check event code, name and venue lengths after trimming). `validateName` does the same work; F-40 moves it onto the helper
- **F-41.** Event price test (`"0"` and `"99999999.99"` accepted; `"100000000.00"` and `"10.001"` refused with one message): RED in `922b869` (test: add failing test for the event price range), all four failing with `TypeError: validateEventPrice is not a function`. GREEN in `f503a2a` (feat: check the event price range with BigInt cents): `PRICE_MAX = '99999999.99'` in `limits.ts`, as a string, and `validateEventPrice` refuses a price that fails `isValidPrice` or is above `PRICE_MAX` by `isMinPriceAfterMax`, both on `BigInt` cents *Why:* Claude's choices: one message, "Enter a price from 0 to 99999999.99, with at most two decimals.", and reusing `lib/money` instead of a new compare. `isMinPriceAfterMax(price, PRICE_MAX)` reads oddly outside the search form; a more general name is a possible refactor
- **F-43.** Event seats test (`"0"` and `"100000"` accepted; `"100001"`, `"-1"`, `"2.5"` and `""` refused with "Enter a whole number from 0 to 100000."): RED in `5c3f262` (test: add failing test for event seats from 0 to 100000), all six failing with `TypeError: validateEventSeats is not a function`. GREEN in `d28ae32` (feat: check event seats are a whole number from 0 to 100000): `SEATS_MAX = 100000` in `limits.ts`; `validateEventSeats` needs `^\d+$` and then `Number(seats) <= SEATS_MAX` *Why:* `Number` is fine here: seats are not money, and after the pattern the text is a whole number. Parth kept the name `isMinPriceAfterMax` (F-41) and moved the think.md split to the end of the section
- **F-48.** Seats to add test (1 up to a total of 100000; "The total cannot be more than 100,000 seats." above it, also on an empty event; "Enter a whole number of seats, at least 1." for 0, a fraction or nothing): RED in `89137e2` (test: add failing test for seats to add keeping the total at most 100000), all seven failing with `TypeError: validateSeatsToAdd is not a function`. GREEN: `validateSeatsToAdd(seats, seatsNow)` reads the count with `wholeNumber`, needs at least 1, then `seatsNow + count <= SEATS_MAX`. GREEN in `aaa8f1d` (feat: keep the total at most 100000 when adding seats) *Why:* The total message is the design's (4.6). Last row of `lib/validation`
- **F-52.** API base URL test, `src/api/client.test.ts`: `apiRequest("/events")` calls `fetch` with `http://api.test/api/events` when `VITE_API_BASE_URL` is stubbed to `http://api.test/api`. RED in `ae41ca0` (test: add failing test for building API URLs from VITE_API_BASE_URL), failing with `Failed to resolve import "./client"`. GREEN in `fe1819f` (feat: build API URLs from VITE_API_BASE_URL): `apiRequest(path)` reads the base URL on each call and calls `fetch` with it and an empty options object. *Why:* A test address, not the one in `.env.example`, so the code cannot pass by hard-coding the real one. The URL is read per call so `vi.stubEnv` works. Claude chose the name `apiRequest`.
- **F-54.** Missing base URL test (missing and empty): `apiRequest` rejects with "VITE_API_BASE_URL is not set" and does not call `fetch`. RED in `37a2042` (test: add failing test for a missing or empty VITE_API_BASE_URL), where both cases resolved instead of rejecting. GREEN in `51d317b` (feat: refuse to call the API without VITE_API_BASE_URL): `apiRequest` throws before `fetch` when the base URL is falsy; the message also says to copy `.env.example` to `.env`. *Why:* Improvement 1 after F-52, decided by Parth. An empty value would send requests to the frontend's own address, so it counts as missing.
- **F-55.** Authorization test (a token gives `Bearer <token>`, no token gives no header): RED in `dfc4ac4` (test: add failing test for the Authorization header from the session), failing with `Failed to resolve import "../session/sessionStore"`, which also stopped the file's three older tests from loading. GREEN in `62dbb04` (feat: send the session's token as a Bearer header): `src/session/sessionStore.ts` keeps the token in a module variable with `getToken` and `setToken`, and `apiRequest` adds the header only when there is a token. *Why:* Parth chose option (a): the client reads the store, as `frontend-design.md` section 5 says. The store has only what this test needs; the rest comes with the session section. The fetch mock is typed as `fetch` so its calls can be read.
- **F-56.** Query test: `{ name: 'rock', venue: '', category: undefined, price_min: null, limit: 20, offset: 0 }` gives `?name=rock&limit=20&offset=0`. RED in `c9e5927` (test: add failing test for leaving out empty query values), failing with no query in the URL. GREEN in `0891d32` (feat: leave out empty query values but keep 0): `apiRequest(path, options)` builds the query with `URLSearchParams`, leaving out `''`, `undefined` and `null`, and adds no `?` when nothing is left. *Why:* `offset: 0` stops a GREEN that drops every falsy value. The client does not trim: the search form trims (`frontend-design.md` 4.3).
- **F-57.** Trailing slash test: with `VITE_API_BASE_URL` `http://api.test/api/`, `apiRequest("/events")` calls `http://api.test/api/events`. RED in `9631bd0` (test: add failing test for a base URL ending in a slash), which called `.../api//events`. GREEN in `0e0128a` (feat: remove trailing slashes from the API base URL): the client removes trailing slashes from the base URL before the missing check, so a base URL of only "/" also counts as missing. *Why:* Improvement 4 of the review, decided by Parth. api.md and `.env.example` have no trailing slash, but one typed by hand is an easy mistake.
- **F-59.** Typed price display test (`"500"` -> "₹500.00", `"10.5"` -> "₹10.50", `"4500"` -> "₹4,500.00"): RED in `4bc17ac` (test: add failing test for showing typed prices with two decimals), which gave "₹500.undefined", "₹10.5" and "₹4,500.undefined". GREEN in `34cc2a6` (feat: show typed prices with two decimals): `formatMoney` passes the amount through `toCents` and `fromCents` first, so it always has two decimals. *Why:* Improvement 1 of the review, decided by Parth: a probe showed "₹500.undefined", which a form showing a typed price would have put on screen. Still BigInt, never `Number`.
- **F-62.** Parsed body test: with `fetch` returning `{ id: 7, name: 'Rock Night', price: '4500.00' }`, `apiRequest("/events/7")` resolves to it. RED in `5267a5d` (test: add failing test for returning the parsed body), which resolved to `undefined`. GREEN in `d7bea03` (feat: return the parsed response body): `apiRequest<T = unknown>` returns `response.json()` as `T`. *Why:* `T` is trusted, not checked at run time, because the API and api.md are ours; no schema library (frontend/CLAUDE.md asks before any new library). 204 is the next row.
- **F-65.** 204 test: `fetch` returns `new Response(null, { status: 204 })`, and `apiRequest("/auth/logout")` resolves to `undefined`. RED in `655d0bb` (test: add failing test for returning nothing for 204), which rejected with "SyntaxError: Unexpected end of JSON input", the reason Parth asked for. GREEN: `apiRequest` returns `undefined` for status 204 before reading the body. *Why:* `stubFetch` now takes a whole `Response` and returns a clone on each call, as Parth decided, because `Response.json` cannot make a 204 and a body can be read only once.
- **F-67.** ApiError test: `fetch` returns 409 `{ error: { code: 'NOT_ENOUGH_SEATS', message: 'Only 3 seats are available.' } }` (api.md's example), and `apiRequest("/events/7/book")` rejects with an `ApiError` with status 409, that code and that message. RED in `14fbb51` (test: add failing test for throwing ApiError from the error body), which resolved with the error body instead: `expected { error: { …(2) } } to be an instance of ApiError`. The RED commit also added `src/api/errors.ts` with only the class (`status`, `code`, `message`, `name = 'ApiError'`), so the test failed on the behaviour and not on a missing import. GREEN in `f29a85a` (feat: throw ApiError from the error body): after the 204 check, `apiRequest` reads the body and, when `response.ok` is false, throws `new ApiError(status, body.error.code, body.error.message)`. *Why:* a body not in the error format is the UNKNOWN_ERROR row, so it is not handled here.
- **F-70.** Method and body test (F-66): with the token `abc.def.ghi`, `apiRequest('/events/7/book', { method: 'POST', body: { tickets: 2 } })` sends method `POST`, body `'{"tickets":2}'`, `Content-Type: application/json` and `Authorization: Bearer abc.def.ghi`. RED in `3b982f6` (test: add failing test for sending the method and a JSON body), which failed with `expected undefined to be 'POST'`. GREEN in `735cc15` (feat: send the method and a JSON body with Content-Type): `RequestOptions` gets `method` (only the five methods api.md uses; left out means GET) and `body` (`unknown`, sent with `JSON.stringify`). `Content-Type` is added to the headers next to `Authorization`, and only when there is a body. *Why:* as Parth decided, `Content-Type` describes the body, so a GET or DELETE does not send it; no separate test pins this, and the code comment gives the reason. Comparing the body as the exact string checks that `tickets` goes as a number, not `"2"`. `tsc -b` failed on the RED commit, because `RequestOptions` had no `method` or `body`; Vitest does not type-check, so the test still failed on the behaviour.
- **F-71.** Network failure test: `fetch` rejects with `TypeError('Failed to fetch')`, and `apiRequest('/events')` rejects with an `ApiError` with status 0 and code `NETWORK_ERROR`. RED in `17c1b8d` (test: add failing test for NETWORK_ERROR when the server cannot be reached), which got the `TypeError` itself: `expected TypeError: Failed to fetch to be an instance of ApiError`. GREEN in `75da96d` (feat: throw NETWORK_ERROR when the server cannot be reached): the try/catch holds only the `fetch` call and throws `new ApiError(0, 'NETWORK_ERROR', 'The server could not be reached.')`. *Why:* status 0 because the server sent nothing (Parth agreed). Only `fetch` is inside the try, as Parth asked, so an unreadable body or a bug in our code never becomes `NETWORK_ERROR`; the UNKNOWN_ERROR test's non-JSON case will check this. The message is not tested, because people see the `errorMessages` text. A CORS block also reaches here as a `TypeError`, and the browser gives no more detail. The missing base URL check stays before the try, so it keeps its own error.
- **F-73.** UNKNOWN_ERROR test (F-69), parametrized: a 502 with `{ detail: 'Bad Gateway' }`, and a 502 with `<html>502 Bad Gateway</html>`, each give an `ApiError` with status 502 and code `UNKNOWN_ERROR`. RED in `594c366` (test: add failing test for UNKNOWN_ERROR from an error body not in the error format): the first got `TypeError: Cannot read properties of undefined`, the second `SyntaxError: Unexpected token '<'`, which also showed that the `fetch` try/catch does not catch body errors. GREEN in `ad62044` (feat: throw UNKNOWN_ERROR for an error body not in the error format): when `response.ok` is false, `errorFrom(response)` reads the body as `unknown` inside its own try, and `isErrorBody` checks that `error.code` and `error.message` are strings. If they are, the `ApiError` takes them; if not, the code is `UNKNOWN_ERROR` with the status kept. The success path is `response.json()` again. *Why:* each try holds only the call that may fail for an expected reason, so a bug in `isErrorBody` is not hidden. A type guard instead of a schema library (no new library without asking).
- **F-75.** Success body test (F-74): a 200 with `<html>Log in to the Wi-Fi</html>` and `Content-Type: text/html` gives an `ApiError` with status 200 and code `UNKNOWN_ERROR`. RED in `f81d762` (test: add failing test for UNKNOWN_ERROR from a success body that is not JSON), which got `SyntaxError: Unexpected token '<'`. GREEN in `c701cee` (feat: throw UNKNOWN_ERROR for a success body that is not JSON): on success, `response.json()` has its own try, and a parse failure throws `new ApiError(response.status, 'UNKNOWN_ERROR', 'The server sent a body that is not JSON.')`. *Why:* as Parth decided, a failed parse is the only signal; `Content-Type` is not read, so a JSON body with a wrong header still works and an HTML body with a JSON header is still caught. The test's `text/html` only makes it look like a real captive portal. A portal's 302 is followed by `fetch`, so it ends as the same 200 with HTML.
- **F-77.** Console test, parametrized over a 201 success and a 409 error: with the token `abc.def.ghi`, `apiRequest('/events/7/book', { method: 'POST', body: { tickets: 2 } })` writes neither the token nor `tickets` through `console.log`, `info`, `warn`, `error` or `debug`. Each call is rendered with Node's `util.format`, as the console would print it, so a logged object counts too. It passed at once, because the client logs nothing. Copy checks on `client.ts`, restored afterwards: `console.log('request', headers)` failed both cases with `expected 'request {\n  Authorization: \'Bearer …' not to contain 'abc.def.ghi'`, and `console.debug('request', options.body)` failed both with `expected 'request { tickets: 2 }' not to contain 'tickets'`. A third probe, `console.error(..., response.status, ...)`, was placed before `response` existed and broke every test, so it proved nothing and is not counted. *Why:* the spies silence the console and `vi.restoreAllMocks()` in `afterEach` puts it back after every test, as Parth asked. The 201 body has no `tickets`, so only the request body can fail the second check.
- **F-78.** Seats limit text (F-76), in the existing `validateSeatsToAdd` test: `TOTAL_MESSAGE` became "An event can have at most 1,00,000 seats, including booked ones." RED in `8548bd1` (test: expect the seats limit text that counts booked seats): only the two total cases failed, receiving "The total cannot be more than 1,00,000 seats." GREEN in `b63d85f` (feat: say the seats limit counts booked seats): `validateSeatsToAdd` returns the new text, still built with `formatCount(SEATS_MAX)`, with a comment on why it says "including booked ones". *Why:* the plan row "Seats to add keep the new total at most 100000" was already Done and its rule did not change, so no new row; `errorMessages` and the add-seats dialog take the same text when they are built.
- **F-81.** api.md codes test (F-80): the test reads the code column of the error table in `docs/api.md`, checks the codes are exactly the codes of its own table of 17 texts, then checks the first line of `errorLines` for each. RED in `b563d2e` (test: add failing test for a message for every error code in api.md): the set check passed with 17 codes, and the texts failed at `INVALID_CREDENTIALS: expected undefined to be 'The email or password is wrong.'`. The RED commit also added `errorMessages.ts` with an empty `errorLines`, so the test failed on the behaviour, not on a missing import. Before that commit, the first run failed for a wrong reason, `TypeError: The URL must be of scheme file`: under jsdom `import.meta.url` is not a `file:` URL. The test file now runs in Vitest's Node environment (`// @vitest-environment node`), since it needs no DOM. GREEN: `errorLines` returns `[MESSAGES[code]]` from one table of the design's texts; `SEATS_LIMIT_EXCEEDED` is built with `formatCount(SEATS_MAX)`, and `METHOD_NOT_ALLOWED` and `HTTP_ERROR` use the general text. The set check was shown to fail on temporary copies, each restored: a code taken out of the test's table, a header the parse cannot find (`expected Set{} to deeply equal …`), and a new code added to api.md. That last failure said only `Set{ 'INVALID_CREDENTIALS', …(17) }`, without the new code's name, which F-80 promised. REFACTOR: the check compares sorted lists instead of Sets, the same rule, and the new code check then showed `+ "NEW_CODE"` in the diff.
- **F-82.** Unknown code test, parametrized: `SOMETHING_NEW` and the client's `UNKNOWN_ERROR` each give only `['Something went wrong. Please try again.']`. RED in `8553cae` (test: add failing test for the general message for an unknown code), which received `[ undefined ]` for both. GREEN in `8336cef` (feat: give an unknown error code the general message): `errorLines` returns `[MESSAGES[code] ?? GENERAL]`. *Found at this GREEN:* `MESSAGES` is a plain object, so a code that names one of `Object.prototype`'s properties (`toString`, `constructor`, `hasOwnProperty`) gets a function, and `__proto__` an object, instead of the general text; checked in Node. Raised with Parth before going on.
- **F-83.** Property-named codes, decided by Parth after F-82: `toString` and `__proto__` were added to the same parametrized test, because they break the same rule. RED in `cdb3d74` (test: add failing cases for codes named like object properties): `expected [ [Function toString] ]` and `expected [ { …(12) } ]`, while the other two cases still passed. GREEN in `b5af9e0` (feat: keep error messages in a Map so object property names are unknown codes): `MESSAGES` is a `Map` built from the same table, and `errorLines` uses `MESSAGES.get(code) ?? GENERAL`. *Why:* a `Map` has no inherited keys; Parth chose it over `Object.hasOwn` because it reads more plainly.
- **F-84.** NETWORK_ERROR test (F-80): `errorLines` for `NETWORK_ERROR` gives only "We could not reach the server. Check your connection and try again." RED in `7635fac` (test: add failing test for the NETWORK_ERROR message), which received the general text. GREEN in `849d713` (feat: tell people when the server could not be reached): `NETWORK_ERROR` joins the `MESSAGES` table, marked client only. The api.md test does not break, because its set check compares api.md with the test's own table, not with `MESSAGES`.
- **F-85.** METHOD_NOT_ALLOWED and HTTP_ERROR test, parametrized: each gives exactly `['Something went wrong. Please try again.']`, with the server's `Method Not Allowed` not added. It passed at once: the api.md test's GREEN already mapped both to the general text. It still adds a check, because the api.md test looks only at the first line. Copy check on `errorMessages.ts`, restored afterwards: returning `[GENERAL, error.message]` for these two codes failed both cases. A second copy also changed the fallback, so it broke seven tests and proved nothing more; it is not counted.
- **F-86.** INTERNAL_ERROR test: it gives exactly "Something went wrong on our side. Please try again." (decision 110, F-51). It passed at once, from the api.md test's GREEN. Copy check on `errorMessages.ts`, restored afterwards: mapping `INTERNAL_ERROR` to the general text, the mistake F-51 fixed in `frontend/CLAUDE.md`, failed this test and the api.md test.
- **F-87.** VALIDATION_ERROR test, with api.md's joined example (`name: String should have at least 1 character; password: String should have at least 8 characters`): `errorLines` gives "Some details are not valid:", then each problem as its own line. RED in `1d6e5b5` (test: add failing test for VALIDATION_ERROR lines), which received only the default text. GREEN in `330a151` (feat: show each VALIDATION_ERROR problem on its own line): for `VALIDATION_ERROR` only, `errorLines` adds `message.split('; ')` after the default text. *Why:* only the server says which field failed (frontend-design.md 5); `; ` is the separator api.md gives. The test checks the server's text here on purpose, because adding it is this function's job; page tests still check only the mapped text.
- **F-88.** NOT_ENOUGH_SEATS test, with api.md's "Only 3 seats are available.": `errorLines` gives the default text, then the server's message as the second line. RED in `e5ba374` (test: add failing test for the NOT_ENOUGH_SEATS second line), which received only the default text. GREEN in `db64960` (feat: add the server's seats left as a second line for NOT_ENOUGH_SEATS): for `NOT_ENOUGH_SEATS` only, `errorLines` returns `[text, message]`. *Why:* only the server knows how many seats are left (frontend-design.md 5); the message is one sentence, so it is not split.
- **F-92.** Storage test (F-91): inside a `MemoryRouter` and `SessionProvider`, a button that calls `useSession().login(ASHA_LOGIN)` logs in; then `getToken()` is `'abc.def.ghi'`, and `localStorage` and `sessionStorage` both have length 0. RED in `7e48174` (test: add failing test for keeping the token only in memory after login), which failed with `expected null to be 'abc.def.ghi'`: `login` did nothing. The RED commit also added the pieces the test imports: `api/types.ts` (`Role`, `User`, `LoginResponse` from api.md), `test/fixtures.ts` (Asha from api.md's login example), `sessionContext.ts`, `useSession.ts` (throws outside a Provider) and a `SessionProvider` whose `login` did nothing. GREEN in `fd6e5d5` (feat: keep the token only in the in-memory store on login): `login` calls `setToken(response.access_token)`; the user and the redirect wait for their own tests. The storage checks had passed in the RED too, so they were checked on copies, each restored: `login` also writing the token to `localStorage`, then to `sessionStorage`, failed with `expected Storage{ token: 'abc.def.ghi' } to have a length of +0 but got 1`. *Why:* the token check comes first, so empty storage proves something only after a real login.
- **F-93.** Cookie check, added to the storage test as Parth agreed after F-92: after login, `document.cookie` is `''` too, because NFR-SEC-07 and `frontend/CLAUDE.md` also forbid a JavaScript cookie. Same rule, so the same test; the row is renamed "After login, localStorage, sessionStorage and cookies stay empty". It passed at once. Copy check, restored afterwards: `login` also setting `document.cookie = 'token=…'` failed with `expected 'token=abc.def.ghi' to be ''`.
- **F-94.** Visitor test: `App` inside a `MemoryRouter` at `/bookings?offset=20`, with no one logged in, shows the "Log in" heading. RED in `32a6193` (test: add failing test for sending a visitor on a protected page to login), which failed with `Unable to find an accessible element with the role "heading" and name "Log in"`: the app had no routes. The same commit wraps the scaffold test's `App` in a `MemoryRouter`, so the GREEN changes no old test. GREEN: `App` keeps its header and adds `Routes` with `/login` (a `LoginPage` that is only its heading for now) and `/bookings` (a `ProtectedRoute`); `ProtectedRoute` always sends to `/login` with `replace`; `main.tsx` wraps `App` in a `BrowserRouter`. *Why:* the minimum for this test. The logged-in path, the `from` state and `SessionProvider` in `App` wait for "After login the visitor returns to the page they were sent from", which needs all three. The `BrowserRouter` has no test of its own; the build and the app's start check it.
- **F-96.** Return after login test: with `renderWithProviders` at `/bookings?offset=20`, the app shows "Log in"; after `LogInButton` is clicked it shows "My bookings", and `CurrentAddress` shows `/bookings?offset=20`. RED in `404dffb` (test: add failing test for returning to the page and query after login), which failed with `Unable to find an accessible element with the role "heading" and name "My bookings"`: login did not leave the login page. The RED commit added `test/renderWithProviders.tsx` (F-95). GREEN in `7138c5a` (feat: return to the page and query after login): the session has `user`; `login` also sets the user and, when `location.state.from` is set, opens it; `ProtectedRoute` shows its page to a logged-in person and sends a visitor to `/login` with `state.from` = path + query; `/bookings` shows a `MyBookingsPage` that is only its heading for now; `main.tsx` adds `SessionProvider` inside `BrowserRouter`. The visitor test now renders through `renderWithProviders`, because `App` has no Provider of its own (F-95); what it checks did not change. `renderWithProviders` disables oxlint's `only-export-components` on its one function line, with the reason: only tests load the file. The query was checked on a copy, restored afterwards: `from` holding only the path failed the test at the address check. *Not yet as the design says:* the user is in the Provider's React state, not in `sessionStore`; it moves there with `expireSession`, whose test needs the store to clear it. Without `from`, `login` stays on the page; the role's home page comes with its own test.
- **F-98.** Return address test (F-97), parametrized over `//evil.com`, `https://evil.com`, `evil.com` and `/\evil.com`: `/login` opened with `state.from` set to each, then `LogInButton`; the address must be exactly `/`. RED in `2772356` (test: add failing test for ignoring a return address that is not a plain path): for `//evil.com`, `https://evil.com` and `/\evil.com`, React Router's `MemoryRouter` threw `External navigation is not allowed` and the address stayed `/login`; `evil.com` was read as a relative path and the app went to `/evil.com`. The RED commit also let `renderWithProviders` take a location `state`. GREEN in `becccbc` (feat: ignore a return address that is not a plain path and go home): `isPlainPath(from)` is true only for a string whose first character is `/` and whose second is neither `/` nor `\`; `login` opens `from` if it passes and `/` if not. Copy checks, each restored: without the `\` clause the `/\evil.com` case failed, and without the `/` clause the `//evil.com` case failed, so each clause has its case. *Why:* `from` is typed `unknown`, because `location.state` can hold anything. With no `from` at all, `login` still stays on the page; going home then comes with the login page's own test.
- **F-99.** Back after login test (F-97): history `/`, then `/bookings?offset=20`; `ProtectedRoute` sends to `/login`, `LogInButton` logs in, then a test `BackButton` (`navigate(-1)`) must land on `/`. RED in `05f6b69` (test: add failing test for Back after login skipping the login page), which landed on `/login`: login added a history entry. The RED commit let `renderWithProviders` take `before` addresses and added `BackButton`. GREEN in `c2217b6` (feat: replace the login page in history when login opens the next page): `login` opens the return address, or `/`, with `replace: true`. *Why:* `ProtectedRoute` already replaces the protected address with `/login`, so with both replacing, history keeps only the page before and the page after.
- **F-102.** Logged-in on `/login` test, parametrized: user and admin end on `/`, root on `/users`. Each starts logged in through `renderWithProviders`'s new `user` option and opens `/login` directly (F-100). Before the RED, a refactor `577cf9d` (refactor: keep the user in the session store beside the token) moved the user into `sessionStore`, made `SessionProvider` start from it, and made `test/setup.ts` clear the token and user after every test. RED in `8c28113` (test: add failing test for sending a logged-in person from /login to their home), which stayed on `/login` for all three; it also added `ADMIN` and `ROOT` fixtures. First GREEN, not committed: `roleHome.ts` and a `GuestRoute` around `/login` that sent a logged-in person to `roleHome`. Row 5 passed, but row 3 failed with `Unable to find … heading "My bookings"` and `No routes matched location "/"`: the race in F-101. GREEN in `a85a88b` (feat: send a logged-in person from /login to the return address or their home), as decided in F-101: `GuestRoute` opens `from` if `isPlainPath` allows it, or `roleHome(role)`, with `replace`; `login` only changes the session; `isPlainPath` is in `routes/isPlainPath.ts`. All route tests pass, including rows 3 and 4 and the Back row. The earlier copy checks were run again on the moved code, each restored: `GuestRoute` without `replace` failed the Back test; `isPlainPath` without the `\` clause failed `/\evil.com`, and without the `/` clause failed `//evil.com`.
- **F-104.** Root test (F-103), parametrized: root logged in who opens `/`, root logged in who opens `/bookings`, and root sent from `/bookings` to `/login` who then logs in with `ROOT_LOGIN`; each must end on exactly `/users`. RED in `76307ab` (test: add failing test for sending root from / and /bookings to /users), which ended on `/`, `/bookings` and `/bookings`. GREEN in `dfe781f` (feat: let only listed roles into a protected page and send others home): `ProtectedRoute` checks `roles` and sends a role not listed to `roleHome(role)`; `/` shows a `DashboardPage` that is only its "Upcoming events" heading, and `/` and `/bookings` let in `MEMBERS`. *Why:* `/users` has no page yet; the address is enough here, and the users page comes with row 7.
- **F-105.** `/users` test, parametrized over a user and an admin: each opens `/users` logged in and ends on exactly `/`, with the "Upcoming events" heading. RED in `4be6f5d` (test: add failing test for sending a user or admin from /users to the dashboard), which stayed on `/users`: there was no route. GREEN in `87d50ef` (feat: let only root open /users and send others to their home): `/users` shows a `UsersPage` that is only its "Users" heading, behind `ProtectedRoute` with `ROOT_ONLY = ['root']`. *Why:* the design also says no message is shown, so the page's existence stays hidden (decision 19). The test does not check for an alert, because nothing in the app can show one yet, so that check could not fail; the header and 403 rows will add alerts, and the no-message rule can be checked then. The route tests no longer print `No routes matched`.
- **F-107.** Not found test (F-106), parametrized over a visitor and a logged-in user: each opens `/nope`, sees the "Page not found" heading, clicks "Go to the home page" and ends on exactly `/login` (visitor) or `/` (user). RED in `2837395` (test: add failing test for the Not found page and its link home): no route matched `/nope`, so there was no heading. GREEN in `0a644b1` (feat: show a Not found page with a link home on unknown addresses): `features/layout/NotFoundPage.tsx` with the heading, the line and a `Link` to `/`, on the route `*`. The route checks do the rest, so the page has no role code.
- **F-108.** 401 test in `client.test.ts` (F-90), parametrized, checked through the real listener from `setOnExpired` and `getToken()`, with no spy (Parth): `INVALID_TOKEN` with a token ends the session (listener called once, token `null`); `INVALID_CREDENTIALS` with a token keeps it (not called, token kept); `INVALID_TOKEN` without a token ends nothing. RED in `c2d2818` (test: add failing test for ending the session only on a 401 INVALID_TOKEN sent with a token): `setOnExpired is not a function`, as the store had no listener yet. GREEN: `sessionStore` has `setOnExpired` and `expireSession(sentWith)`, which returns on `null` and otherwise clears the token and calls the listener; `client.ts` calls `expireSession` with the token the request was sent with on `INVALID_TOKEN`, then throws as before; `test/setup.ts` also clears the listener after each test. The last two cases would pass with only the store, so copy checks, each restored: the client on any 401 failed the `INVALID_CREDENTIALS` case; `expireSession` without its `null` check failed the case without a token. *Left for later rows, on purpose:* Claude first also wrote the stale-token check (`sentWith !== token`), but no test here needs it, so it was taken out before the commit; row 12 adds it with its RED. Clearing the user comes with row 10, whose test needs it.
- **F-111.** Session-ended test (F-109, F-110): `App` at `/bookings` with Asha logged in, every `fetch` answering 401 `INVALID_TOKEN`; after one `apiRequest('/auth/me')`, the address is exactly `/login`, the text "Your session has ended. Please log in again." has `role="status"`, and `getUser()` is `null`. RED in `2308756` (test: add failing test for opening login when a 401 ends the session), which stayed on `/bookings`: nothing listened yet. First GREEN, not committed: `expireSession` also cleared the user, the Provider's listener re-rendered and called `navigate('/login', { replace, state: { reason } })`, and `LoginPage` showed the reason. The address became `/login` but the text did not show; probes showed the login page received `{"from":"/bookings"}`, the F-101 race (F-110). GREEN, as decided in F-110: `expireSession` clears the user too; the listener sets the Provider's user from the store and `endReason` to `'INVALID_TOKEN'`, with no navigation; the context gives `endReason` (type `EndReason` in `sessionContext.ts`); `ProtectedRoute` sends a visitor with `state` `{ from, reason: endReason }`; `LoginPage` shows `errorLines` for `INVALID_TOKEN` in a `role="status"` line. All 133 tests pass, lint and `tsc -b` are clean. *Left for a test that needs it:* the design says `login` sets `endReason` back to `null`; no test fails without it yet, so it is not written. Parth then moved the reset to log out, with its check in the log out row (F-110).
- **F-112.** Return after a session ends test (F-109): `App` at `/bookings?offset=20` with Asha logged in, every `fetch` answering 401 `INVALID_TOKEN`; after one `apiRequest('/auth/me')`, `LogInButton` logs in again, and the address is exactly `/bookings?offset=20` with the "My bookings" heading. It passed at once, as F-110 expected: `ProtectedRoute` already puts `from` in the state, and `GuestRoute` returns to it (F-101). Copy check on `ProtectedRoute.tsx`, restored afterwards and compared with `cmp`: the state without `from` (`{ reason: endReason }`) failed the test with the address `/`, because `GuestRoute` then sent Asha home. *Why:* it keeps the reason F-109 added the row for: if the 401 path ever stops carrying `from`, a test fails.
- **F-113.** Two 401s at once test, in `client.test.ts` as Parth asked: with the token `abc.def.ghi`, two `apiRequest` calls run under `Promise.allSettled`, every `fetch` answering 401 `INVALID_TOKEN`; both reject, and the listener from `setOnExpired` is called once. RED in `4c59e5f` (test: add failing test for ending the session only once on two 401s at once): `expected "vi.fn()" to be called 1 times, but got 2 times`, because `expireSession` returned only on a `null` `sentWith`. Parth had expected the test to pass at once and asked for a copy check without the "token already cleared" check, but that check did not exist yet (F-108 left it out), so the RED itself showed it. GREEN: `expireSession` also returns when the store's token is already `null`. All 135 tests pass and `tsc -b` is clean. Copy check anyway, as Parth asked, restored afterwards and compared with `cmp`: without `token === null` the test failed again with 2 calls. *Why:* `Promise.allSettled`, not `Promise.all`, because `Promise.all` settles at the first rejection, so the test could end before the second 401 runs and count 1 call even with the bug. `token === null` and not the design's `sentWith !== token`: the second would also make row 13 (a 401 from before a new login is ignored) pass at once, so row 13 brings it with its own RED.
- **F-116.** Stale-token test, in `client.test.ts`: a request is sent with `old.token` and its `fetch` waits; meanwhile a new login sets `new.token` and Asha; then the answer is 401 `INVALID_TOKEN`. The request rejects with that code, the listener is not called, and the token and user are still the new ones. RED in `f1fb9d8` (test: add failing test for ignoring a 401 from a request sent before a new login): `expected "vi.fn()" to not be called at all, but actually been called 1 times`, because the old token's 401 ended the new session. GREEN: `expireSession` returns when `sentWith` is `null` or is not the store's token, as design 5 says; the `token === null` check of F-113 is part of the new one. All 136 tests pass and `tsc -b` is clean. Copy checks on `sessionStore.ts`, each restored and compared with `cmp`: without `sentWith !== token`, this test and row 12's failed ("called 1 times" and "called 2 times"); without `sentWith === null`, F-108's case without a token failed ("called +0 times, but got 1 times"), because `null !== null` is false when no one is logged in. *Why:* both clauses, since `sentWith !== token` alone would let a 401 sent without a token end a session that does not exist and open login.
- **F-118.** 403 reload test (F-117), in `SessionProvider.test.tsx`, parametrized: Ravi is logged in as admin; `POST /events` waits, then answers 403 `FORBIDDEN`, and `/auth/me` answers Ravi as a user. Sent with the current token, `/auth/me` is called once and the session's role becomes `user`; sent with an older token (the store holds `new.token` before the answer), `/auth/me` is not called and the role stays `admin`. The role is read from a test `CurrentRole` component. RED in `555f08c` (test: add failing test for reloading the role on a 403 sent with the current token): the first case failed with `expected +0 to be 1`, as nothing handled a 403; the second passed. GREEN: `api/auth.ts` with `getMe()`; `sessionStore` has `setOnForbidden` and `reportForbidden(sentWith)`, which returns when `sentWith` is not the store's token; `client.ts` calls it on `FORBIDDEN` and throws as before; `SessionProvider` sets the listener next to the 401 one, calls `getMe()` and stores the user in the store and its state; `test/setup.ts` clears the listener after each test. No `.catch` on `getMe()`, as Parth asked: the next row brings it with its RED. All 138 tests pass, lint and `tsc -b` are clean. Copy check on `sessionStore.ts`, restored and compared with `cmp`: without `sentWith !== token`, the older-token case failed with `expected 1 to be +0`. *Why:* `sentWith !== token` alone, without a `null` clause as in 401: a 403 always comes with a token, since the server knew who asked. Both requests use `fetch` stubs, because the client's 403 check is part of what is tested.
- **F-120.** Failed reload test (F-119), parametrized: after a 403 for Ravi the admin, `/auth/me` cannot be reached (`fetch` rejects) or answers 500 `INTERNAL_ERROR`. The test listens to Node's `unhandledRejection` (in the browser it would be `unhandledrejection`), waits one task after the second `fetch`, and expects no uncaught rejection and the role still `admin`. RED in `d427bbe` (test: add failing test for a failed /auth/me after a 403 leaving the role and nothing uncaught): both cases failed with `expected "vi.fn()" to not be called at all, but actually been called 1 times`, with `ApiError: The server could not be reached.` and `ApiError: Boom.`. GREEN: the listener's `getMe()` has `.catch(() => undefined)`, with a comment on why: the page shows its own error, and a 401 has already ended the session through the client. All 140 tests pass, lint and `tsc -b` are clean. The RED stopped at the first assert, so the role check was shown to fail on a copy, restored and compared with `cmp`: `.catch(() => setUserState(null))` failed both cases at the role, with empty text. *Why:* listening to the event makes the failure the test's own, instead of only Vitest's report of an unhandled error after the run.
- **F-122.** Late `/auth/me` test (F-121), parametrized: Ravi the admin gets a 403, so `/auth/me` is sent and waits; meanwhile (A) `/bookings/me` gets 401 `INVALID_TOKEN` and ends the session, or (B) `LogInButton` logs Asha in; then `/auth/me` answers Ravi as a user. The store's user must be `null` in (A) and Asha in (B), and a test `CurrentName` component must show nothing and "Asha". The name, not the role, because Asha and the demoted Ravi are both users. RED in `1574e91` (test: add failing test for ignoring an /auth/me answer after the session changed): both cases received Ravi (`expected { id: 3, name: 'Ravi', …(2) } to deeply equal null`, and the same against Asha). GREEN: the 403 listener keeps `getToken()` before `getMe()` and stores the answer only if the store still holds it. All 142 tests pass, lint and `tsc -b` are clean. Both cases failed in the RED, so no copy check was needed.
- **F-125.** Register body test, in `features/auth/RegisterPage.test.tsx` with `api/auth` mocked: `App` at `/register`; typing "  Asha  ", `asha@example.com` and `secret123`, then **Create account**, calls `register` once with exactly `{ name: 'Asha', email: 'asha@example.com', password: 'secret123' }`, compared with `toStrictEqual`, so an extra field fails too. RED in `61716f1` (test: add failing test for sending exactly the trimmed name, email and password on register): `Unable to find a label with the text of: Name`, as `/register` had no page. The RED commit added `RegisterRequest` to `api/types.ts` and a `register` in `api/auth.ts` that only rejected, so the test failed on the page, not on an import. GREEN: `features/auth/RegisterPage.tsx` with the "Create an account" heading and labelled Name, Email and Password fields (`autocomplete` as in design 4.1, `required`, no `noValidate`, F-60), which calls `register({ name: name.trim(), email, password })`; `/register` behind `GuestRoute` in `App.tsx`; `register` in `api/auth.ts` builds the body field by field and posts it to `/auth/register`. All 143 tests pass, lint and `tsc -b` are clean. The RED stopped before the form existed, so two copies of `RegisterPage.tsx`, each restored and compared with `cmp`: without `trim()` the test received `"name": "  Asha  "`; with an extra `role: 'user'` it received `+ "role": "user"`. *Not covered by a test:* `register` in `api/auth.ts`, because component tests mock `api/` (raised with Parth; F-126 adds `api/auth.test.ts`).
- **F-127.** `api/auth` test (F-126), parametrized, with a `fetch` stub: `register` sends POST to `http://api.test/api/auth/register` with a JSON body that is exactly `{ name, email, password }` (`toStrictEqual`), and `getMe` sends GET to `http://api.test/api/auth/me` with no body. It passed at once, because both functions existed. Copies of `auth.ts`, each restored and compared with `cmp`: an extra `role: 'user'` in the body failed with `+ "role": "user"`; PUT instead of POST failed with `Expected: "POST"`, `Received: "PUT"`; `getMe` on `/me` failed with the URL `http://api.test/api/me`.
- **F-128.** Register field errors test, parametrized over a name of only spaces ("Enter your name."), a name of 101 characters ("Use at most 100 characters."), a valid email of 255 bytes ("This email is too long."), a password of 7 characters ("At least 8 characters.") and one of 37 "é", 74 bytes ("This password is too long."). The other fields get valid values; values are pasted, so long ones stay fast. After **Create account**, the field has `aria-invalid="true"` and the message as its accessible description, and `register` is not called. RED in `5a059e0` (test: add failing test for register field errors that send nothing): all five failed at `aria-invalid`, as the page had no checks. GREEN: on submit the page runs `validateName`, `validateEmail` and `validatePassword`, keeps the messages, and returns before `register` if any is set; each field gets `aria-invalid` and `aria-describedby` pointing at its message. The browser still checks `required` and the email format first. All 150 tests pass, lint and `tsc -b` are clean. The RED stopped at the first assert, so two copies of `RegisterPage.tsx`, each restored and compared with `cmp`: without the early `return`, all five failed with `register` called once; without `aria-describedby`, all five failed with an empty accessible description.
- **F-130.** Register 409 test: `register` rejects with `ApiError(409, 'EMAIL_ALREADY_REGISTERED', 'This email is already registered.')`; after a valid submit, the `role="alert"` text is exactly "An account with this email already exists." and "Log in" (a regex anchored at both ends, so the server's message cannot slip in), and the alert's "Log in" link goes to `/login`. The link text is Claude's choice; design 4.1 says only "with a link to login". RED in `646ba8c` (test: add failing test for the register 409 message with a link to log in): `Unable to find role="alert"`. GREEN: `submit` awaits `register`, keeps an `ApiError` it throws (anything else is thrown again), and shows `errorLines` in a `role="alert"` alert, with a "Log in" link for `EMAIL_ALREADY_REGISTERED`. All 151 tests pass, lint and `tsc -b` are clean. The RED stopped before the alert existed, so three copies of `RegisterPage.tsx`, each restored and compared with `cmp`: showing the server's message too failed with `An account with this email already exists.This email is already registered.Log in`; no link failed at the text; a link to `/` failed at `href`.
- **F-132.** Empty email test (F-60, F-129): the form filled with a valid name and password and an empty email; after **Create account**, `register` is not called. A test of its own, not a case of row 2's, because row 2's cases check a message of ours and here there is none: the browser's `required` stops the form. It passed at once. Copy check, as Parth asked, restored and compared with `cmp`: the form with `noValidate` failed with `register` called once, so jsdom does stop a form on `required`, and the test stays as written, without the `toBeRequired()` fallback.
- **F-133.** Register success test: `register` resolves with Asha; after a valid submit the address is exactly `/login`, the login page's Email field holds `asha@example.com`, and "Your account is ready. Please log in." has `role="status"`. RED in `d6965c2` (test: add failing test for opening login with the email and the account-ready message after register): the address stayed `/register`. GREEN: after `register`, the page opens `/login` with `location.state` `{ email, registered: true }` (the shape is Claude's choice). `LoginPage` gets its Email field now (`type="email"`, `autocomplete="username"`, `required`, design 4.2), filled from `state.email` when it is a string, and shows the success note in `role="status"` when `state.registered` is `true`; the password, the button and the request come with section 8. All 153 tests pass, lint and `tsc -b` are clean. The RED stopped at the address, so three copies of `RegisterPage.tsx`, each restored and compared with `cmp`: no `email` in the state failed at the field's value; no `registered` failed with `Unable to find an element with the text: Your account is ready. Please log in.`; the email in the query (`/login?email=…`) failed at the exact address.
- **F-134.** 409 link test (F-131): after a 409, the alert's "Log in" link opens exactly `/login` with the Email field holding `asha@example.com`, and without "Your account is ready. Please log in.", as no account was made. RED in `bf42516` (test: add failing test for the 409 login link carrying the email): the field was empty. GREEN: the link passes `state` `{ email }`. All 154 tests pass, lint and `tsc -b` are clean. The RED stopped at the field, so a copy whose link also passed `registered: true`, restored and compared with `cmp`, failed at the missing note check.
- **F-135.** Register button test: `register` waits; after a valid submit the button is "Creating account…" and disabled; when the request fails with a 409 it is "Create account" and enabled again. The row now says "only while the request runs": a button that never came back would pass the first half and leave a person who got a 409 unable to send again. RED in `c38506f` (test: add failing test for disabling the register button only while the request runs): `Unable to find an accessible element with the role "button" and name "Creating account…"`. GREEN: `submitting` is set before `register` and cleared in `finally`; the button is disabled and changes its text while it is set. All 155 tests pass, lint and `tsc -b` are clean. The RED stopped before the second half, so a copy without the `finally`, restored and compared with `cmp`, failed with `Unable to find … name "Create account"`.
- **F-136.** Password hint test (F-129): before any submit the Password field's accessible description is "At least 8 characters." and it has no `aria-invalid`; after a submit with `short12` it has `aria-invalid="true"`, the same description, and the text appears once on the page. Row 2's 74-byte case now expects the description "At least 8 characters. This password is too long.", because the hint stays next to a message of its own. RED in `5766475` (test: add failing test for the password hint that is also the short-password error): both failed for the missing hint (empty description, and "This password is too long." alone). GREEN: `PASSWORD_HINT` in `lib/validation.ts`, which `validatePassword` returns for a short password, so the hint and the error cannot differ; the page always shows the hint and puts it first in `aria-describedby`, and adds a line of its own only for another message. All 156 tests pass, lint and `tsc -b` are clean. The RED stopped at the first description, so a copy that also showed a short password's message as its own line, restored and compared with `cmp`, failed with the description doubled.
- **F-137.** Error goes on change test (F-129), parametrized over Name, Email and Password: after a submit with that field wrong and another field wrong too, one more key that leaves the value still wrong removes the field's `aria-invalid`, the other field keeps its own, and the next submit shows the message again. RED in `84f9fe7` (test: add failing test for a register field error going away when the field changes), then only for Name: the field kept `aria-invalid`. GREEN: each field's `onChange` clears only its own error; nothing is checked while typing. At the GREEN Claude saw that a test of Name alone would pass with Email's or Password's clearing removed, so the test became parametrized over the three fields, one rule, in the GREEN commit. All 159 tests pass, lint and `tsc -b` are clean. Copies of `RegisterPage.tsx`, each restored and compared with `cmp`: without each field's `clearError`, only that field's case failed; clearing every error on any change failed all three at the other field's check.
- **F-138.** Server alert test (F-131): a first submit gets a 409 and its alert; a second submit, whose request waits, shows no alert while it runs; the request then fails with `NETWORK_ERROR` so the test ends cleanly. RED in `937e54b` (test: add failing test for the register server alert going away on the next send): the 409 alert was still there. GREEN: `submit` clears the server error first, before the field checks, so a send stopped by a field error also drops the old answer (Claude's choice). All 160 tests pass, lint and `tsc -b` are clean. The RED checked the whole rule, so no copy check.
- **F-139.** Focus test (F-129), parametrized: Name and Password wrong focuses Name; Email and Password wrong focuses Email; only Password wrong focuses Password. RED in `94086c7` (test: add failing test for focusing the first register field with an error): all three failed `toHaveFocus()`. GREEN: a ref per field, and `submit` focuses the first field in form order whose check failed before it returns. All 163 tests pass, lint and `tsc -b` are clean. Each case needs a different field, and all three failed in the RED, so no copy check.
- **F-142.** `api/auth` login case (F-126), added to the parametrized test before the login form: `login` sends POST to `http://api.test/api/auth/login` with exactly `{ email, password }`. RED in `6ea862e` (test: add failing case for the login API function's method, path and body): `login is not built yet.`, from the stub the RED commit added with `LoginRequest`. GREEN: `login` builds the body field by field and posts it. All 164 tests pass and `tsc -b` is clean. The RED stopped before any assert, so copies of `auth.ts`, each restored and compared with `cmp`: an extra `name` in the body failed with `+ "name": "x"`, and the path `/auth/logins` failed at the URL.

**Frontend mistakes**

| Who | Mistake | How it was found | Correction |
|---|---|---|---|
| Claude | Started `npm install` on the Windows mount without checking that symlinks work there. Only the packages without a `.bin` entry were installed, and the first test run failed with `Cannot find package '@tailwindcss/vite'`, not with the RED's reason | Read the npm log: `EPERM` on a symlink, then checked with `ln -s` | F-7. Stopped and asked Parth instead of committing a RED that failed for the wrong reason |
| Parth | Asked to replace ESLint with oxlint in `CLAUDE.md`, but no `CLAUDE.md` mentions ESLint | Claude searched every `CLAUDE.md` and the docs | Added oxlint to the Stack in `frontend/CLAUDE.md`. The root `CLAUDE.md` is left alone, because `main` shares it |
| Claude | The RED commit's `src/test/setup.ts` used `process` under a tsconfig without Node types, so `tsc -b` and `npm run build` failed. Vitest does not type-check, so the test run did not show it | The end-of-section checks after GREEN | F-8: `tsconfig.test.json`, in its own `chore` commit after the GREEN |
| Claude | The RED's largest case was `"9999999999.99"` (ten digits) but expected the design's nine digit text "₹99,99,99,999.99". The GREEN run failed only on that case, with `₹9,99,99,99,999.99` | Claude checked both numbers with Node's `en-IN` format, which agreed with the code | Stopped and asked. Parth said to follow the test plan, so the input became `"999999999.99"` in its own commit, `67266ec`, and no case outside the plan and design was added |
| Claude | Said `EmailStr` counts an email's characters like Python's `len`, and suggested `charCount` for the email (improvement 1 after F-42), without checking | Before the RED, Claude ran the backend's `email-validator` 2.4.0 in a scratch venv: it counts UTF-8 bytes | Stopped and asked. F-44: count bytes. Check a claim about the backend before suggesting a change built on it |
| Claude | Ran `uv run` inside `backend/` to check `email-validator`. `uv` began creating `backend/.venv` and failed on a symlink, which leaves a folder in `backend/`, which the frontend must never touch | Claude read the error | Deleted the half-made `backend/.venv` at once (it is git-ignored, so git saw no change). Checks on backend libraries run in a scratch venv outside the repo |
| Parth | Sent requests meant for the backend session to the frontend session, twice: rewriting the test plan with a CORS list and Step 6 "Later", and "CORS tum karo main pe… Phir Step 4" | Claude saw they asked for work on `main` and `backend/`, which the frontend never touches, and declined | Parth confirmed: "for backend tha my bad". Nothing was changed |
| Parth | Suggested the date regex `/Fri.*15 Jan.*2027.*7:00\spm/`, which used `\s` before "pm" but a plain space in "15 Jan", so a different space from ICU there would fail the test | Parth noticed it himself | F-30: the regex checks `15\sJan` |
| Parth | Answered "a frontend → main" for the merge direction, though the work needed main → frontend so the backend's new work and docs reach the frontend | Parth corrected it in his next message | F-25: `origin/main` is merged into `frontend`; `frontend` goes to `main` only once, at the end, through a pull request |
| Parth | Asked, for the parsed body cycle's REFACTOR, that `stubFetch` return a real `new Response(...)` if it faked the response. It already returned `Response.json(body)`, a real `Response` | Claude checked in Node: `instanceof Response` is true, with status 200 and `content-type: application/json` | No refactor. Claude suggested that the 204 RED let `stubFetch` take a whole `Response`, since `Response.json` cannot make a 204 |
| Parth | Started a merge of `origin/main` (`aa1e755`, a RED commit) into `frontend` by mistake, in the middle of the ApiError RED. It stopped on a conflict in `frontend-design.md`. Claude then ran `git add` for the RED files without looking at `git status`, so they went into the merge's index | `git commit` refused: "you have unmerged files". Claude found `MERGE_HEAD` and took only its two files out of the index | Parth aborted the merge. Claude commits the RED after it. Claude merges at the end of each section (F-25) and runs `git status` before every `git add` |
| Parth | Proposed that the client call the logout listener on any 401 when the request's token is still the current one. Login with a wrong password is a 401 sent with no token, so `null === null` would have logged out and opened `/login` from the login page, showing "Your session has ended" instead of "The email or password is wrong." | Claude checked the proposal against `frontend-design.md` 5 ("Only `INVALID_TOKEN` starts this") and the login request, which has no token | F-90: only 401 `INVALID_TOKEN` on a request sent with a token. Parth agreed it was his mistake |
| Parth | Asked to add `replace` to `ProtectedRoute`'s redirect to `/login`, so Back would not loop. It was already there, since the visitor test's GREEN `1389a36` (feat: send a visitor on a protected page to the login page) | Claude read `ProtectedRoute.tsx` line 9 before changing it | Nothing to change; F-97 |
| Claude | In `2772356` (test: add failing test for ignoring a return address that is not a plain path), put a new comment line between `oxlint-disable-next-line` and `renderWithProviders`, so the disable no longer reached the function and the fast refresh warning came back. Lint only warns, so its exit code stayed 0 and the GREEN `becccbc` did not show it | Read the file before the Back test's RED, then ran lint and saw the warning | The option comments moved into an `Options` interface, and the disable is again the line right above the function, in `05f6b69`. At each GREEN, read lint's output, not only its exit code. Then F-100: `npm run lint` uses `--deny-warnings`, so a warning fails it |
| Claude | Wrote row 10's first GREEN as design 5 said, with the Provider's listener calling `navigate('/login')`. That bullet was written in F-90, before F-101 showed that a `navigate` from the session loses to a route's `Navigate`; when F-101 was decided, Claude did not check design 5 for the same pattern | The test: the address became `/login` without the text; probes showed the state was `ProtectedRoute`'s `{ from }` | F-110. When a decision changes how something works, search the design for every other place that does the same thing |
| Claude | The F-131 docs commit first went in without `docs/think.md`: the script looked up "F-130" in the decisions table, but F-130 is a test log entry, so it stopped after writing `frontend/CLAUDE.md` and the test plan, and the commit ran anyway in the same command | The script's `ValueError` in the output, and `git show --stat` listing two files | Fixed at once by writing think.md and amending that commit, `6d85c4d` (docs: work through each frontend section and stop only for a flaw (F-131)), before anything else. Commit in a separate step after a script that edits several files, or chain it with `&&` |
