# Thinking and Decisions

A record of the decisions made on this project: what we chose, what else we considered, why, and what it costs us. The details are in [requirements.md](requirements.md) and [DBdesign.md](DBdesign.md).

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
- **Choice:** A separate test database on port 5433.
- **Other option:** SQLite for tests, which is faster and needs no setup.
- **Why it is good:** SQLite ignores `SELECT ... FOR UPDATE`, so tests on it could pass while the real application oversells.
- **Cost:** Tests are slower and need Docker.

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

### 5. A root role above admin

- **Decided by:** Parth. Claude had suggested a seeded admin, and Parth replaced that with a root account.
- **Choice:** Three roles: root, admin and user. Root is seeded from `.env` and decides who is an admin.
- **Other options:** A seeded admin only, choosing a role at registration, or making the first user an admin.
- **Why it is good:** The spec does not say how someone becomes an admin. With root, admins can be added or removed inside the application, and nobody can make themselves an admin.
- **Cost:** Extra endpoints, an extra page and extra tests that the spec does not ask for.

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

- **Decided by:** Claude, proposed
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
- **Choice:** `spec.md` holds the assignment. `requirements.md` holds our interpretation, with an ID and a source for each item.
- **Why it is good:** Anyone can see what was asked and what we added. Tests can refer to the IDs.
- **Cost:** Two files to keep consistent.

## Still open

- Confirm or change the items marked **Proposed** in `requirements.md`.
- Compare Parth's own plan with the requirements once it is available in `spec.md`.
- Define the endpoints for listing users and changing roles in `api.md`.
