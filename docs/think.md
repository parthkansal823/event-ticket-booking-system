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
- **Changed in decision 137:** the health route takes `HEAD`, so `HEAD` is tried too and listed on `/api/health`. `OPTIONS` is still never listed.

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
- **Done in decision 140:** after the frontend's refresh section, the token lasts 15 minutes again.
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
- **Neon:** Postgres 15, the version tickets_test and CI run. The URL needs the `postgresql+psycopg://` scheme and keeps `sslmode=require`. Migrations use the direct URL; the app may use the pooled one. **Changed by decision 134:** one start script runs migrations and the app with one `DATABASE_URL`, so both use Neon's direct URL.
- **Render:** start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Free instances sleep after 15 idle minutes, so an outside monitor pings `/api/health` (decision 126) about every 10 minutes; health does not touch the database, so Neon can still sleep. Secrets go in Render's dashboard only. Auto-deploy only after CI passes. Root is seeded once, from Parth's machine, against the direct Neon URL.
- **Future, with Step 6:** uvicorn `--proxy-headers` behind Render's proxy, so `Secure` cookies and HTTPS are seen correctly. **Dropped in decision 139:** `Secure` comes from a setting, not from the request's scheme.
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

### 130. Audit of the test plan against NFR-TEST-02

- **Parth asked:** does every FR and NFR ID, and every error code in api.md, have at least one Done row in the test plan?
- **How:** a script read every ID in requirements.md (100) and every code in api.md's error table (16), then compared them with the Done rows. It counted ranges such as "FR-EVT-01 to FR-EVT-23", and kept the "Checked without automated tests" section apart.
- **Result:**
  - Every backend ID has a Done row or a manual check.
  - Not Done: Step 6 (FR-AUTH-07, 08, 09, 11, NFR-SEC-06, FR-UI-10), which is future work, and the frontend rows (FR-UI-01 to 09, 11 to 13, NFR-SEC-07, NFR-UX-05). These were not Done on `origin/frontend` either (last push `c34154e`), so the frontend session is to be asked.
  - Manual checks: NFR-DATA-03, PERF-01, UX-01, 02, 04, TEST-01, 02, 04, MAINT-01 to 03.
  - Error codes: `INVALID_REFRESH_TOKEN` belongs to Step 6. `FORBIDDEN` was checked by 13 tests, but their rows said only "403". Each of the 13 was confirmed to assert the code, and the rows now say "403 `FORBIDDEN`" (Parth agreed).

### 131. Demo seed

- **Parth asked for** `python -m app.seed_demo`, separate from the root seed, because the database is empty and a new user cannot add events. It is needed for screenshots and the deploy.
- **Agreed design:**
  - 7 events in each of the five categories. Each starts 7 to 90 days after the run, at 19:00 India time. A fixed +05:30 offset is used (India has no daylight saving), so no time-zone database is needed in a slim image.
  - Codes such as `DEMO-CONCERT-01`. Events are made by the `create_event` service, so every API rule applies.
  - Two events are sold out (0 seats).
  - `demo.user@example.com` (user) and `demo.admin@example.com` (admin). Passwords come only from `DEMO_USER_PASSWORD` and `DEMO_ADMIN_PASSWORD`, are checked with the register rules, and have no default in the code. The deployed app is public, so an admin password in the repository would let anyone delete events. The demo user's password may go in the README; Parth sends the admin's to the reviewer separately.
  - The demo user gets 3 bookings, 1 cancelled, made with the book and cancel services, so the seats agree (Parth).
- **Running it again:**
  - An event whose code exists is skipped, so dates are never moved. Old events may have bookings.
  - An account whose email exists is never changed: no new role, no new password (as decision 70 does for root).
  - Bookings are made only in the run that creates the demo user. So they are never doubled, and an account someone else registered with that email gets none (Claude's choice).
- **Docs:** NFR-OPS-03, a Demo seed section in the test plan, and the README's Demo data section, which says the events are 7 to 90 days ahead and that a rerun does not move them.

Each test, with its commit and how it was shown to fail:
- `test_seed_demo_creates_demo_accounts`: RED in `c5e4c4f` (test: add failing test for the demo seed accounts), `ModuleNotFoundError`. Before it, `b13b362` (chore: tell ruff which packages are our own), so the import of a module that does not exist yet sorts as first-party. GREEN: `app/seed_demo.py` registers both accounts and makes the admin with `change_role`, 370 passed.
- `test_seed_demo_creates_upcoming_events_in_every_category`: RED in `82cbfeb` (test: add failing test for upcoming demo events in every category), `Counter()`. GREEN: 35 made-up events, 7 per category, 7 to 90 days ahead at 19:00 +05:30, through `create_event`, 371 passed.
- `test_seed_demo_includes_sold_out_events`: RED in `8485631` (test: add failing test for sold-out demo events), `0 == 2`. GREEN: "Jazz by the Bay" and "Pottery Workshop" get 0 seats, 372 passed.
- `test_seed_demo_books_for_the_demo_user`: RED in `97cce6a` (test: add failing test for the demo user bookings), `[] == [...]`. GREEN: 3 bookings through `book_event` (2, 1 and 4 tickets), the last cancelled through `cancel_booking`, so the seats agree, 373 passed.
- `test_seed_demo_twice_changes_nothing`: RED in `4defb74` (test: add failing test for running the demo seed twice), `UniqueViolation` on `uq_users_email`. GREEN: the seed catches `EmailAlreadyRegistered` and `EventCodeTaken` from the services (the database decides, as in decision 36), rolls back and moves on; bookings only in the run that made the demo user. 374 passed. Two guards for a demo user that is new while its events already exist were dropped before the commit: no test covers that case, and it happens only if the user is deleted by hand.
- `test_seed_demo_leaves_an_existing_account_alone`: committed in `c2b5028` (test: check the demo seed leaves an existing account alone) after passing at once, since the previous GREEN already leaves existing accounts alone. On a clean tree, a copy that promoted the existing account failed with `'admin' == 'user'`, and a copy that reset its password failed with `401 == 200`.
- `test_seed_demo_rejects_missing_or_weak_password`: RED in `a026dcc` (test: add failing test for a missing or weak demo password): `KeyError` for a missing setting, `DID NOT RAISE SystemExit` for an empty or short one. GREEN: both passwords are read with the root seed's `read_setting` and checked with `RegisterRequest` before anything is written; the message names the setting and the reason, never the value. 379 passed.
<!-- end of decision 131 -->

### 132. Docker Compose for the database and the API

- **Parth asked for** `docker-compose.yml` with the database and the backend, running migrations, the root seed and the demo seed, all with one command. There was none.
- **Files:**
  - `backend/Dockerfile`: `python:3.12-slim` with uv 0.13.13 (the sandbox's version), `uv sync --locked --no-dev`. Only `app/`, `migrations/` and `alembic.ini` go in.
  - `backend/.dockerignore`: keeps `.env`, `.venv`, tests and caches out of the image.
  - `docker-compose.yml` at the root:
    - `db` is `postgres:15` with a volume and a health check.
    - `backend` waits for a healthy `db`, then runs `alembic upgrade head`, `python -m app.seed`, `python -m app.seed_demo` and `uvicorn`, on port 8000.
- **Local-only defaults (Parth agreed):** every setting has a `local-only-...` default, so `docker compose up --build` needs no setup. A `.env` next to the compose file, which git ignores, can change any of them. A deploy sets its own.
- **No database port on the host,** so the stack never clashes with Parth's containers on 5432 and 5433.
- **Checked in the sandbox** (project `tickets-compose-check`, removed afterwards with its volume and image):
  - Health answered after 2 s. The log showed "Root account created." and "35 demo events added".
  - The demo admin logged in as admin. The demo user saw 35 upcoming events, two of them sold out, the first at 19:00 India time 8 days ahead, and 3 bookings, 1 cancelled.
  - The Postman collection passed 87 of 87 checks.
  - After restarting the backend, the log said root and both demo accounts were left unchanged and "0 demo events added, 35 already there". The database still had 35 demo events and one root, at migration 0008.

### 133. The CI smoke test runs on Docker Compose

- **Parth decided:** instead of a separate `docker build` step, the smoke job starts the app with `docker compose up -d --build`, waits for `/api/health`, then runs Newman. CI then tests the path a reviewer takes, and the hand-written steps go: Postgres service, uv, migrate, seed, uvicorn in the background, `uvicorn.log`.
- **Values:** the job's `env` holds test-only values (`POSTGRES_PASSWORD`, `ROOT_*`, `DEMO_*`). Compose reads them before its local defaults, and Newman gets the same `ROOT_*`. The workflow's `JWT_SECRET` and `FRONTEND_ORIGIN` reach compose too. The demo seed now runs on every push as well.
- **Wait:** a curl loop on `/api/health`, up to 60 s. `--wait` with a healthcheck was not used: the slim image has no curl, so it would need a Python check and a change to the compose file. On failure, `docker compose logs` shows both containers.
- **Checked in the sandbox** (project `ci-smoke-check`, removed with its volume and image afterwards). The start and wait steps were taken word for word from the YAML, with the workflow's env:
  - **Pass:** the steps ended with exit 0 after 25 s. The collection passed 87 of 87 checks; the HTTP runner stood in for Newman. Root in the database was `root@ci.example.com`, so the CI values replaced the compose defaults.
  - **Fail:** with `DEMO_ADMIN_PASSWORD=short`, the backend container exited with 1 and the steps failed after 66 s. The logs showed `DEMO_ADMIN_PASSWORD: String should have at least 8 characters`, without the value.
- **Seen:** on that failure the loop still waits the full 60 s, though the backend exited within seconds. The loop could stop as soon as the container has exited; left as it is for now.

### 134. One start script for Docker Compose and Render, and the Neon URL

- **Parth asked for** a start script in the image that migrates, seeds root, seeds the demo data and starts uvicorn on `${PORT:-8000}`, used by both Render and Compose so they stay alike. He also asked to prove that a Neon URL (`postgresql+psycopg://...?sslmode=require`) works in both the app and Alembic.
- **`backend/start.sh`:** `set -e`, then `alembic upgrade head`, `python -m app.seed`, the demo seed if `SEED_DEMO` is `true`, and `exec uvicorn` on `${PORT:-8000}` (Render sets `PORT`). The Dockerfile runs it with `CMD ["sh", "start.sh"]`, so it needs no executable bit, which Windows and OneDrive drop. Compose lost its own `command` and uses the image's.
- **`SEED_DEMO` (Parth's idea):**
  - The script's default is `false`, so an image started without the setting makes no demo accounts and needs no `DEMO_*` passwords.
  - Compose sets `${SEED_DEMO:-true}`, so a reviewer and CI still get the demo data.
  - Only `true` or `false` is accepted; anything else stops the container, so a typo cannot skip the demo data silently.
- **`.gitattributes`:** `*.sh text eol=lf`. Otherwise a Windows checkout could give `start.sh` CRLF endings, and `sh` would fail on `set -e\r`. Neither `origin/frontend` nor the local `frontend` branch has a `.gitattributes` in any commit, so the merge will not conflict. The fetch failed in the sandbox (no GitHub token), so only what was last fetched could be checked.
- **Alembic and the app share one engine:** `migrations/env.py` uses `app.database.engine`, not a URL in `alembic.ini`. So a URL that works for the app works for Alembic, including `pool_pre_ping`, with no `ConfigParser` `%` problem.
- **One URL, Neon's direct one:** decision 128 planned the direct URL for migrations and the pooled one for the app. One script now runs both with one `DATABASE_URL`, so it is the direct URL. One free instance does not need the pooler, and this avoids PgBouncer's transaction mode with prepared statements. Neon gives `postgresql://`; it must be changed to `postgresql+psycopg://` by hand, or SQLAlchemy looks for psycopg2. The code does not rewrite it, so a wrong URL fails at once and visibly.
- **Checked in the sandbox** with the real image, on a Docker network, against `postgres:15` with SSL on (the image's snakeoil certificate) and one with SSL off. The URL was Neon-style: `?sslmode=require&channel_binding=require`.
  - **A (SSL server, `PORT=9000`, `SEED_DEMO=true`):** health on 9000 after 17 s. Alembic reached 0008, root and 35 demo events were added, and the demo user logged in. `pg_stat_ssl` showed the app's connections with `ssl = true`, TLSv1.3.
  - **B (server without SSL, same URL):** the container exited with 1 at `alembic upgrade head`: "server does not support SSL, but SSL was required". No table was made. So `sslmode` reaches Alembic's connection.
  - **C (`SEED_DEMO=false`, no `DEMO_*`):** the app started, the log said "SEED_DEMO is not true. Demo data skipped.", and there were 0 demo events and 0 demo accounts. With `SEED_DEMO` not set at all, the same.
  - **D (`SEED_DEMO=yes`):** the container exited with 1 after "SEED_DEMO must be true or false."
  - **Compose through the script:** health after 11 s, root and 35 demo events added, and the Postman collection passed 87 of 87 checks. Everything was removed afterwards.
- **On Render:**
  - Set `DATABASE_URL`, `JWT_SECRET`, `ROOT_*` and `FRONTEND_ORIGIN`, plus `SEED_DEMO=true` and `DEMO_*` for the demo. The health check path is `/api/health`.
  - Each deploy or restart runs the seeds again. They are safe to repeat; the demo seed spends two bcrypt hashes each time, about a second on a small CPU.
  - After the demo data exists, `SEED_DEMO` can go back to `false`.

### 135. README Deploy section

- **Parth asked for** the Deploy section: Render (Docker, root `backend`, Singapore, the health path, After CI Checks Pass), Neon's direct URL and the `postgresql+psycopg://` change, the environment variables without values, when `SEED_DEMO` is true or false, UptimeRobot and why health does not touch the database, the free plan limits, and the live URL.
- **Live API:** https://event-ticket-booking-system-n72x.onrender.com/api. The sandbox could not reach it yet: its firewall asked Parth to approve the host.
- **Free plan limits** were taken from the providers' own pages in December 2026, not from memory:
  - Render: spins down after 15 idle minutes, up to a minute to start, 750 instance hours a month per workspace, 512 MB and 0.1 CPU, ephemeral filesystem.
  - Neon: 1 GB storage, 100 CU-hours a month per project, suspends after 5 idle minutes, which cannot be turned off. Older Neon pages still say 0.5 GB and 50 CU-hours.
- **Added by Claude:** an always-awake service needs about 744 hours in a 31-day month, just under Render's 750, so it must be the only free service in the workspace.
- **Gaps left:** the frontend's Vercel address, Vercel's limits, and the demo user's deployed password.

### 136. Fixes from the backend review

- **Parth chose** from Claude's read-only review of the whole backend. Each fix gets its own commit and a full test run.
- **Order:** 1, 2, 5, 6 and 7, then 4, 8, 9, 10 and 12, then 3 last. Then 14, only the requirement-ID comments; the decision numbers stay.
- **Not done (Parth):** 11 (services return response schemas), 13 (shared page helper) and 15 (register hashes before the email check).
- **Rule for 3:** no API response or error message may change. Where an enum would change Pydantic's message, the schema keeps a `Literal` that takes its values from `vocab.py`.

What each step did:
- 1. `test_add_seats_limit_message_names_the_limit`: RED in `69e02a0` (test: add failing test for a seat limit message that names the limit), the message said 100000 while the limit was 150. GREEN: `SeatsLimitExceeded` takes the limit, as `NotEnoughSeats` takes the seats left; the service passes `SEATS_MAX`. The real message is unchanged.
- 2. `VALIDATION_ERROR`, `HTTP_ERROR` and `INTERNAL_ERROR` moved from `main.py` into `errors.py` as `ValidationFailed`, `HttpError` and `InternalError`, so every code and fixed message is in one file. The handlers read them; no response changed. Also marks the step 1 test Done in the plan.
- 5. The comment about the five lowercase categories moved from above `EventPrice` to above `EventCategory`, which it describes.
- 6. The `get_event_to_change` docstring no longer says every change starts there: cancelling locks the event itself, to check `ALREADY_CANCELLED` before `EVENT_STARTED`.
- 7. The `RootEmailTaken` docstring now says `create_root` raises it, and only the seed script calls `create_root`.
- 4. `API_METHODS` in `main.py` replaces the two copies of the method list, in the CORS settings and in `allowed_methods`.
- 8. `create_event` and `update_event` take `request`, like `add_seats` and `book_event`, instead of `details`.
- 9. `count_search_upcoming_events` in the events repository is now `count_upcoming_events`.
- 10. `seed_demo.py` names each demo account once, in `DEMO_USER` and `DEMO_ADMIN` (`DemoAccount`: name, email, password setting, role), instead of writing the name and email twice each.
- 12. `read_setting` moved from `app/seed.py` to `app/config.py`, so `seed_demo.py` no longer imports one script from another. Both seeds already loaded `app.config` through `security.py`, so no new setting is needed.
- 3. `app/vocab.py` holds `Role`, `Category` and `BookingStatus` as `StrEnum`s. Models, dependencies, services, repositories and the demo seed use the members instead of bare strings; the models build their CHECK constraints from them with `sql_list`. The schemas keep a `Literal` of the values: Claude checked that an enum field changes the error type from `literal_error` to `enum`, the role message (it would list root) and the OpenAPI schema. Checked before and after: the validation messages, the whole OpenAPI schema, the three CHECK constraints SQL, the root index and the server defaults are identical. Left as strings: the migrations (never changed), the demo seed event rows (checked by `EventCreateRequest` anyway) and the tests, which test the API contract.
- 14. The requirement IDs `FR-ROLE-06` and `NFR-OPS-01` were taken out of two app comments; the sentences stay. The decision number in `security.py` stays, as Parth chose.
<!-- end of decision 136 -->

### 137. Health answers HEAD too

- **Found by Parth:** UptimeRobot sends `HEAD /api/health` and got 405, because FastAPI routes, unlike plain Starlette routes, do not add `HEAD` to a `GET` route.
- **Parth asked for:** a short TDD cycle. `HEAD /api/health` gets 200 with an empty body, the no-SQL test also runs on `HEAD`, and the 405 `Allow` test is checked again.
- **Only health:** the other `GET` routes still refuse `HEAD`. Nothing else is pinged.
- **The `Allow` header (Parth, from Claude's options):** once health takes `HEAD`, a 405 on `/api/health` must list it, because RFC 9110 says `Allow` lists every method the resource supports (decision 102). `allowed_methods` tried only the five methods of `API_METHODS`, so `HEAD` is added there. The other paths keep their `Allow`, as no other route matches `HEAD`. CORS also allows `HEAD` now, which changes nothing: `HEAD` is a CORS-safelisted method and never needs a preflight. The other option was to leave `Allow` without `HEAD` and write here that the RFC's MUST is broken on health.
- **Found by Claude after the GREEN:** one `api_route` with two methods gave both the same `operationId`, `health_api_health_get`, and FastAPI warned "Duplicate Operation ID". OpenAPI requires each to be unique, and `/docs` and client generators rely on it. A test on every operation's ID, not only health's, so a later route cannot repeat it.
- **Decision 102 changes:** its limit, "No API route offers `HEAD`", no longer holds. `OPTIONS` is still never listed.

What each step did:
- `test_health_answers_head_without_body`: committed in `68723c9` (test: add failing test for HEAD on the health route), but that run failed on the database connection (both host Postgres ports closed every connection at once), not on 405. Once Parth started them again, the rerun showed the real RED: `assert 405 == 200`. See Mistakes.
- GREEN: the health route is `api_route` with `GET` and `HEAD`. The test client and uvicorn both drop the body of a HEAD answer.
- `test_health_sends_no_database_query` is parametrized over `GET` and `HEAD`. The HEAD case passed at once, because the GREEN routes both methods to the same function; the copy check is below. Also marks the HEAD test Done in the plan.
- `test_wrong_method_on_health_lists_head`: RED `assert {'GET'} == {'GET', 'HEAD'}` in `e87d1ee` (test: add failing test for HEAD in the Allow header of health). GREEN: `HEAD` added to `API_METHODS`. `test_wrong_method_lists_allowed_methods` still passes: `DELETE /api/events` gets exactly `GET` and `POST`.
- `test_every_operation_has_its_own_id`: RED `assert ['health_api_health_head'] == []` in `6d327e9` (test: add failing test for a unique operation ID on every route). GREEN: the health route uses `@router.get` and `@router.head` instead of one `api_route`, so the IDs are `health_api_health_get` and `health_api_health_head`.
- Docs: NFR-OPS-01, the api.md Health table and note, the README UptimeRobot line and decision 102 name `HEAD`; the last two plan rows are Done. Checked by hand: `POST /api/health` gets `Allow: GET, HEAD`, other paths keep theirs (`DELETE /api/events` `GET, POST`, `GET /api/events/1` `PUT, DELETE`, `HEAD /api/events` 405 `GET, POST`), and uvicorn sends 0 body bytes for HEAD and 15 for GET.
<!-- end of decision 137 -->

### 138. A fuller .env.example

- **Parth asked** to update `backend/.env.example`.
- **Added:** each setting's format and limits (the URLs as in the README, `JWT_SECRET` 32 characters, passwords at least 8 characters and at most 72 bytes), which command reads which settings, and `SEED_DEMO=false`, which was missing. Values that are secrets stay empty.
- **Said in the file:** Docker Compose does not read `backend/.env`. It has its own local-only defaults and reads a `.env` next to `docker-compose.yml`, so a reader does not expect a change in `backend/.env` to reach the containers.

### 139. Step 6 backend: refresh token and logout

- **Decided by:** Parth, from Claude's draft. All five of Claude's suggestions, plus the 14th test and `Cache-Control`.
- **One session, kept by the database:** `UNIQUE(user_id)` on `refresh_tokens`, and login replaces the row with `INSERT ... ON CONFLICT (user_id) DO UPDATE`. DBdesign had a plain index and "delete, then insert": two logins at the same moment would both delete, then both insert, and leave two sessions. Several devices later need one migration that drops the `UNIQUE`. New test: `test_database_allows_one_refresh_token_per_user`.
- **`COOKIE_SECURE`:** the cookie is `Secure` unless the setting is exactly `false`, so a missing or mistyped value fails safe. `.env.example`, Docker Compose, CI and the tests set `false`, because they run over HTTP; Render sets nothing. The tests need it: httpx never sends a `Secure` cookie back over `http://testserver`.
- **No `--proxy-headers`:** `Secure` comes from the setting, not the request's scheme. Decision 128's future note is dropped.
- **Access token stays 60 minutes:** until the frontend refreshes on a 401. Then it goes back to 15 as its own small change. NFR-SEC-02 says so.
- **No CORS credentials (decision 128):** the browser sees one origin through the Vercel rewrite and the Vite proxy, and a same-origin `fetch` sends cookies by default. api.md says so. frontend-design (Q9, C3, its point 7 about `credentials: "include"`) belongs to the frontend session; Parth tells it.
- **`Cache-Control: no-store` (Parth):** login and refresh answers carry a token, and in production they pass through Vercel's CDN. New test: `test_token_responses_are_not_cached`.
- **Small choices (Claude):** the cookie is set and cleared in the router, since it is HTTP; the service returns the token. `InvalidRefreshToken` has no `WWW-Authenticate` header, as a cookie is not Bearer. An expired row is not deleted on refresh; the next login replaces it. A refresh racing a logout can still give one access token, which lives no longer than any other.

What each step did:
- `test_login_sets_refresh_cookie`: RED in `747e677` (test: add failing test for the refresh cookie at login), the login answer had no `set-cookie` header. GREEN: `new_refresh_token` (256 bits) and `REFRESH_TOKEN_LIFETIME` in `security.py`; the login service returns the refresh token too; the router sets the cookie (`HttpOnly`, `SameSite=Strict`, `Path=/api/auth`, `Max-Age=86400`). Nothing is stored yet.
- `test_refresh_cookie_is_secure_in_production`: RED in `9612247` (test: add failing test for a Secure refresh cookie in production), `assert '' is True`. GREEN: `cookie_secure` in `Settings`, from `COOKIE_SECURE` (Secure unless exactly `false`); the router reads `config.settings` at each request, so the test can swap the settings. conftest, `.env.example` and Docker Compose set `false`; CI uses conftest and Compose, so it needs no change.
- `test_database_stores_only_hash_of_refresh_token`: RED in `13b5250` (test: add failing test for storing only the refresh token's hash), `relation "refresh_tokens" does not exist`. GREEN: migration `0009` (the table as DBdesign has it, with `UNIQUE(user_id)` and `UNIQUE(token_hash)`), the `RefreshToken` model, `hash_refresh_token` (SHA-256 hex) in `security.py`, and login stores the hash with an expiry one day ahead. A first GREEN that only inserted failed 6 older tests, all on `uq_refresh_tokens_user_id`: they log the same user in twice. So the minimum is `replace_user_token`, one `INSERT ... ON CONFLICT (user_id) DO UPDATE`. That means `test_login_replaces_earlier_refresh_token` will pass at once and needs a copy check.
- `test_database_allows_one_refresh_token_per_user`: passed at once, because migration `0009` already has `uq_refresh_tokens_user_id`; the copy check is in the next line. `alembic check` against tickets_test after `0009`: no differences. Also marks the first three Step 6 tests Done.
- Copy check of `test_database_allows_one_refresh_token_per_user`, on a clean tree after `d61292b` (test: check the database keeps one refresh token per user), with the decision 122 harness: inside one rolled-back transaction, without `uq_refresh_tokens_user_id`, it failed `DID NOT RAISE IntegrityError`; the same harness with nothing dropped passed; `alembic check` after: no differences.
- `test_refresh_returns_working_access_token`: RED in `3ff1d8f` (test: add failing test for getting an access token by refresh), 404. GREEN: `POST /auth/refresh` reads the `refresh_token` cookie, `auth.refresh` finds the row by the hash (`find_token`) and returns a new access token as `RefreshResponse`. A missing or unknown token is not handled yet.
- `test_refresh_rejects_missing_cookie`: RED in `dad3ead` (test: add failing test for refresh without a cookie), 422 `VALIDATION_ERROR` because the cookie was a required parameter. GREEN: `InvalidRefreshToken` (401 `INVALID_REFRESH_TOKEN`, "Please log in again.", no `WWW-Authenticate`) in `errors.py`; the cookie is optional and the service raises it when the cookie is missing.
- `test_refresh_rejects_unknown_token`: RED in `0b870c2` (test: add failing test for refresh with an unknown token), `AttributeError: 'NoneType' object has no attribute 'user_id'`: the cookie reached the server, but no row had its hash. GREEN: no row gives `InvalidRefreshToken`.
- `test_refresh_rejects_expired_token`: RED in `cb78f0e` (test: add failing test for refresh with an expired token), an expired token got 200. GREEN: `find_token` became `find_valid_token`, which matches only rows whose `expires_at` is after now.
- `test_refresh_does_not_extend_expiry`: passed at once, as refresh writes nothing. It also checks that refresh sets no new cookie, which would extend the day in the browser (plan row updated). Copy check below. Also marks four refresh tests Done.
- Copy checks of `test_refresh_does_not_extend_expiry`, on a clean tree after `bb49e4f` (test: check that refresh does not extend the refresh token): a copy where refresh moves `expires_at` a day ahead failed on the two dates; a copy where refresh sets the cookie again failed on `'set-cookie' not in Headers(...)`. Both restored with `git checkout`.
- `test_token_responses_are_not_cached` (`login`, `refresh`): RED in `0ffdf73` (test: add failing test for token responses that are never cached), no `cache-control` header on either. GREEN: `no_store(response)` in the auth router, called by login and refresh. Written by Claude out of the plan order (after test 8 instead of test 4), once both endpoints existed.
- `test_login_replaces_earlier_refresh_token`: passed at once, because the upsert of `a5f7940` (feat: store the hash of each refresh token, one per user) already replaces the row. Copy check below. Also marks the no-extension and no-store tests Done.
- Copy check of `test_login_replaces_earlier_refresh_token`, on a clean tree after `dca9da2` (test: check that a new login replaces the earlier refresh token): with `on_conflict_do_nothing`, so the earlier row stays, it failed `assert 200 == 401`. Restored with `git checkout`.
- `test_login_keeps_refresh_tokens_of_other_users`: passed at once, because the upsert touches only the row of the user who logs in. Copy check below.
- Copy check of `test_login_keeps_refresh_tokens_of_other_users`, on a clean tree after `fd612d1` (test: check that a login keeps the refresh tokens of other users): with login deleting every row first, it failed `assert 401 == 200`. Restored with `git checkout`.
- Refactor: `refresh_cookie` and `REFRESH_URL` moved from `test_refresh.py` to `tests/helpers.py`, for the logout tests.
- Refactor in its own commit; the suite stays green.
- `test_logout_clears_cookie`: RED in `8aa4b5d` (test: add failing test for logout clearing the refresh cookie), 404. GREEN: `POST /auth/logout` gives 204 and deletes the cookie with the login path and flags (empty value, `Max-Age=0`). The row stays for now.
- `test_refresh_after_logout_is_rejected`: RED in `5116ada` (test: add failing test for refresh after logout), the old cookie sent again got 200. GREEN: logout reads the cookie and `auth.logout` deletes the row with its hash (`delete_token`). The cookie is still a required parameter.
- `test_logout_without_cookie_succeeds`: RED in `2262342` (test: add failing test for logout without a cookie), 422 `VALIDATION_ERROR`. GREEN: the logout cookie is optional, and `auth.logout` does nothing without one. Marks the last five Step 6 rows Done.
- Refactor: both cookie parameters use `Cookie(alias=REFRESH_COOKIE)`, so the cookie name is written once.
- Docs at the end: api.md (token table, cookie settings with `COOKIE_SECURE`, `Cache-Control`, one session in the database, the endpoint table, the login example with its headers, the refresh and logout examples, the 60 minutes after logout), the README (`COOKIE_SECURE` in both settings tables, Future work now lists only the frontend's Step 6 part, several devices). frontend-design is left to the frontend session.
- **For Parth:** the frontend session should know three things: login now sets a cookie; `credentials: "include"` is not needed on one origin; and the Postman collection has no refresh or logout request yet.
- Postman (Parth asked): three requests after "11. Log in as the second user", whose cookie the collection run holds: "12. Refresh gives a new access token" (200, only `access_token`, `Cache-Control: no-store`, no new cookie; it stores the new `member_token`), "13. Log out" (204, cookie cleared with `Max-Age=0` and `Path=/api/auth`), "14. Refresh after logout is refused" (401 `INVALID_REFRESH_TOKEN`). The later requests are renumbered 15 to 41. Run as CI does, in the sandbox: `docker compose up` with the CI values, health after 10 s, Newman 6 (Docker image) 41 requests and 95 checks, none failed. The stack, its volume and image were removed afterwards.
<!-- end of decision 139 -->

### 140. Access token back to 15 minutes

- **Decided by:** Parth, after the frontend's refresh section (refresh once on a 401, and at start). This keeps decision 127's promise: 60 minutes only while nothing refreshed.
- **Why now:** a stolen access token works for at most 15 minutes again. The user notices nothing: on a 401 the frontend refreshes with the cookie, which lasts a day (decision 139).
- **Order of deploys (Claude):** the backend must not reach Render before the frontend's refresh reaches Vercel, or every user is sent to login every 15 minutes. When this was written, `origin/frontend` had no `auth/refresh` call in `frontend/src` and section 16 of the test plan was not Done there.
- **Tests:** `test_access_token_expires_after_60_minutes` becomes `test_access_token_expires_after_15_minutes` (900 s). `test_me_rejects_expired_token` moves from 61 back to 16 minutes ago, so it sits just past the new limit.

What each step did:
- `test_access_token_expires_after_15_minutes`: RED in `0e9cde0` (test: add failing test for a 15-minute access token), `assert 3600 == 900`. The first run showed only `(exp - iat) == 900` with raw timestamps, so the guard did not commit; the test now names `lifetime` first, so the failure reads `3600 == 900`. GREEN: `ACCESS_TOKEN_LIFETIME = timedelta(minutes=15)`.
- `test_me_rejects_expired_token`: moved from 61 to 16 minutes ago, just past the new limit. It passed at once; copy check below. Also marks the 15-minute test Done.
- Copy check of `test_me_rejects_expired_token`, on a clean tree after `9321ae1` (docs: describe the 15-minute access token): with a 60-minute lifetime it failed `assert 200 == 401`. Restored with `git checkout`.
- Docs in `9321ae1`: the api.md token table and the logout note, NFR-SEC-02, DBdesign, and the README (the security line, and two Future work items removed: the frontend refresh and staying logged in after a reload). frontend-design still says 60 minutes in its before-Step-6 notes; it belongs to the frontend session.
- The full suite took 15 min 42 s for this step instead of about 2 min: the host's PostgreSQL was slow. All 400 passed.
- PLAN.md brought up to date (Parth asked): the Step 6 paragraph ("Designed but not built") now says what was built and how; the build table has Step 6 Done with 15 tests, Step 3 at 112 rows, After 4 at 12, and 400 pytest cases; After Step 4 lists the 41 Postman requests, `HEAD` on health and decisions 135, 136 and 138; the 60-minute line says Step 6 brought it back to 15. The README's test report says 400 passed. frontend-design and PLAN.md's Step 5 paragraph are left to the frontend session.
<!-- end of decision 140 -->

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
| Claude | Wrote in the README (`093a13b`, docs: add the README and explain each step in PLAN.md) that the one uncovered line was the "root already exists" message in `app/seed.py`. It is the `main()` call under `if __name__ == "__main__":` | A coverage report with `term-missing` while building the demo seed | The test report now names both uncovered lines, in `app/seed.py` and `app/seed_demo.py`. A claim about coverage is checked with `term-missing` before it is written |
| Claude | Committed the RED of `test_health_answers_head_without_body` in `68723c9` (test: add failing test for HEAD on the health route) although the run failed on the database connection, not on the expected 405: the command committed whenever its last `grep` matched, and the host's Postgres containers had stopped. | Claude read the output after the commit. | The commit stays; its test code is right. The RED is shown again once the databases are back, and only then the GREEN. Commands that commit a RED now check the expected failure text first. |

## Still open

Nothing in `requirements.md`. Parth accepted all the remaining proposed items on 2026-12-11, and we removed three that repeated others: NFR-SEC-04 (covered by FR-AUTH-06 and the role requirements), FR-SRCH-07 (covered by FR-EVT-18) and NFR-TEST-03 (merged into NFR-TEST-02).