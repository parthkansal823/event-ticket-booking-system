# Requirements

What the system must do (functional) and how well it must do it (non-functional). The original assignment is in [spec.md](spec.md), the schema is in [DBdesign.md](DBdesign.md), and the endpoints are in [api.md](api.md).

Each requirement has an ID, which the [test plan](test-plan.md) refers to.

## Roles

- **user:** View, search and book events; view and cancel own bookings
- **admin:** Everything a user can, plus add, update and delete events, and add seats
- **root:** Only list users and change a user to admin or back. No access to events or bookings

## Functional requirements

### Authentication

- **FR-AUTH-01:** A visitor can register with a name, email and password. The new account always has the `user` role, and a request that sends a role is rejected.
- **FR-AUTH-02:** Registering with an email that is already in use is rejected, ignoring upper and lower case.
- **FR-AUTH-03:** Registering with an empty name, a name longer than 100 characters, an invalid email, or a password shorter than 8 characters or longer than 72 bytes (the bcrypt limit) is rejected.
- **FR-AUTH-04:** A registered user can log in with email and password and receives a JWT access token and a refresh token.
- **FR-AUTH-05:** A wrong email and a wrong password give the same error, so the response does not reveal which emails are registered.
- **FR-AUTH-06:** Every event, booking and user endpoint rejects a missing, invalid or expired access token.
- **FR-AUTH-07:** A valid refresh token gives a new access token without logging in again.
- **FR-AUTH-08:** A missing, unknown or expired refresh token is rejected, and the user has to log in again.
- **FR-AUTH-09:** Logging out deletes the refresh token, so it cannot be used again.
- **FR-AUTH-10:** A logged-in user can get their own account details.
- **FR-AUTH-11:** A user has one session at a time. Logging in again replaces the earlier refresh token.

The refresh token is an extra, built after all the features the spec requires. It covers FR-AUTH-07 to FR-AUTH-09, FR-AUTH-11, FR-UI-10 and NFR-SEC-06, and the refresh token parts of FR-AUTH-04 and NFR-SEC-02.

### Roles and permissions

- **FR-ROLE-01:** Only an admin can add, update or delete events, or add seats.
- **FR-ROLE-02:** One root account is created by a seed script, using credentials from `.env`. Running the script again changes nothing.
- **FR-ROLE-03:** Root can list users and change a user to admin or back. No one else can.
- **FR-ROLE-04:** The API cannot create a root account or change root's role.
- **FR-ROLE-05:** A role change takes effect on the person's next request, without logging in again.
- **FR-ROLE-06:** Root cannot view, search, manage or book events, or use any booking endpoint.
- **FR-ROLE-07:** Root's endpoints are under their own path, `/api/root`, and check for the root role on every request.

### Events

- **FR-EVT-01:** An admin can add an event with a code, name, venue, category, start date and time, ticket price, and number of seats available.
- **FR-EVT-02:** Adding or updating an event with a code that another event uses is rejected with a clear error.
- **FR-EVT-03:** Event codes ignore upper and lower case: `abc1` and `ABC1` are the same code.
- **FR-EVT-04:** Empty text, an unknown category, a negative price or negative seats are rejected. A price of 0 is allowed.
- **FR-EVT-05:** Category is one of concert, conference, sports, theatre or other.
- **FR-EVT-06:** The start time must be in the future when an event is added or updated.
- **FR-EVT-07:** A user or admin can list all upcoming events.
- **FR-EVT-08:** The list is ordered by start time, soonest first, unless the request asks for another order.
- **FR-EVT-09:** An admin can update an event's details.
- **FR-EVT-10:** Updating an event does not change its seats available. Seats change only through booking, cancelling and adding seats.
- **FR-EVT-11:** An admin can delete an event only if it has not started and has no bookings.
- **FR-EVT-12:** Deleting an event that has any booking, even a cancelled one, is rejected.
- **FR-EVT-13:** An admin can add seats to an event, which increases its seats available by that number.
- **FR-EVT-14:** The number of seats to add must be a whole number from 1 to 100000.
- **FR-EVT-15:** The event list and search return one page of events at a time, with the total number of matching events, so every event can be reached.
- **FR-EVT-16:** `limit` sets how many events are returned: 1 to 100, default 20. `offset` sets how many are skipped: 0 or more, default 0. Any other value is rejected.
- **FR-EVT-17:** Going through the pages shows each event once, even when several events start at the same time.
- **FR-EVT-18:** An offset at or past the total gives an empty page with the correct total, not an error, however high it is.
- **FR-EVT-19:** The event list and search can be sorted by start time or price, in either direction. Events that tie are ordered by ID. Any other sort value is rejected.
- **FR-EVT-20:** Updating an event that has started is rejected.
- **FR-EVT-21:** Adding seats to an event that has started is rejected.
- **FR-EVT-22:** Adding seats is rejected if the seats available plus the tickets of confirmed bookings would be more than 100000. The seats do not change. Counting booked tickets means a later cancellation can never take the seats available over 100000.
- **FR-EVT-23:** When an event is added or updated, the code can have at most 50 characters, the name and venue at most 200, and the price can be at most 99999999.99 with at most two decimal places. When it is added, the seats available can be at most 100000. Anything more is rejected.

The limit of 100000 seats is a business rule, chosen so that numbers stay realistic. The database column could hold more.

### Search

- **FR-SRCH-01:** A user or admin can search events by name, venue, category, date range and price range.
- **FR-SRCH-02:** Name and venue match any part of the text, ignoring upper and lower case.
- **FR-SRCH-03:** When several filters are used, an event must match all of them.
- **FR-SRCH-04:** Date and price ranges include both ends, and either end can be left out.
- **FR-SRCH-05:** A range whose start is greater than its end is rejected.
- **FR-SRCH-06:** Search returns upcoming events only. With no filters, it returns the same events as the list.
- **FR-SRCH-08:** Search filters apply to every page and to the total.

### Booking

- **FR-BOOK-01:** A user or admin can book tickets for an upcoming event, which reduces its seats available by that number.
- **FR-BOOK-02:** The number of tickets must be a whole number from 1 to 100000. Otherwise the booking is rejected and the seats do not change.
- **FR-BOOK-03:** Booking more tickets than the seats available is rejected and the seats do not change.
- **FR-BOOK-04:** Booking an event that has started is rejected.
- **FR-BOOK-05:** Each booking stores the user, event, number of tickets, total price, date and time of booking, and status.
- **FR-BOOK-06:** Total price is the ticket price at the time of booking multiplied by the number of tickets. Later price changes do not affect it.
- **FR-BOOK-07:** A user can book the same event more than once. Each booking is separate.
- **FR-BOOK-08:** A user can view their own bookings, confirmed and cancelled, and nobody else's.
- **FR-BOOK-09:** My Bookings is ordered by booking time, newest first.
- **FR-BOOK-10:** My Bookings returns one page at a time, with the total number of the user's own bookings. `limit` and `offset` work as in FR-EVT-16 to FR-EVT-18.

### Cancellation

- **FR-CANC-01:** A user can cancel their own confirmed booking before the event starts. Its status becomes `cancelled` and its tickets return to the seats available.
- **FR-CANC-02:** Cancelling someone else's booking is rejected with 404, as if it did not exist, so nobody can find out which booking IDs exist. This also applies to an admin.
- **FR-CANC-03:** Cancelling after the event has started is rejected.
- **FR-CANC-04:** Cancelling a booking twice is rejected, and the seats are not returned a second time.

### Frontend

- **FR-UI-01:** Registration and login forms.
- **FR-UI-02:** Anyone logged in can log out.
- **FR-UI-03:** A dashboard that shows all upcoming events.
- **FR-UI-04:** Controls to search and filter events.
- **FR-UI-05:** A Book button on each event that lets the user choose the number of tickets.
- **FR-UI-06:** The Book button is disabled when the event is sold out or has started, including when it starts while the page is open.
- **FR-UI-07:** A My Bookings page, with a Cancel button only on bookings that can still be cancelled.
- **FR-UI-08:** Admin forms to add, update and delete events, and to add seats. Only admins see them.
- **FR-UI-09:** After logging in, root sees only a page to list users and change their roles. Nobody else sees this page.
- **FR-UI-10:** The user stays logged in for up to 1 day, including after a page reload, without noticing the access token being refreshed.
- **FR-UI-11:** The dashboard has Previous and Next buttons. Moving between pages keeps the filters and sort order, and changing either goes back to the first page.
- **FR-UI-12:** My Bookings has Previous and Next buttons.
- **FR-UI-13:** The dashboard has a control to sort events by start time or price.

## Error responses

The status codes, error codes and response format are in [api.md](api.md#errors), so they are defined in one place.

## Non-functional requirements

### Security

- **NFR-SEC-01:** Passwords are stored only as bcrypt hashes. Passwords and hashes never appear in responses or logs.
- **NFR-SEC-02:** Access tokens expire after 60 minutes (decision 127). They go back to 15 minutes once the frontend refreshes on a 401, which is the frontend's Step 6 work (decision 139). Refresh tokens expire 1 day after login, which refreshing does not extend.
- **NFR-SEC-03:** The JWT secret, database URL and root credentials come from environment variables and are never committed. The application refuses to start if the JWT secret is missing or shorter than 32 characters.
- **NFR-SEC-05:** The API accepts browser requests only from the configured frontend address (CORS).
- **NFR-SEC-06:** The refresh token is sent only in an `HttpOnly`, `SameSite=Strict` cookie, which is also `Secure` in production. The database stores only its hash. Responses that carry a token are never cached (`Cache-Control: no-store`).
- **NFR-SEC-07:** The frontend keeps the access token in memory, never in `localStorage`.

### Data integrity

- **NFR-DATA-01:** Simultaneous bookings never sell more seats than are available.
- **NFR-DATA-02:** Booking and cancelling either complete fully or change nothing.
- **NFR-DATA-03:** Data is stored in PostgreSQL and survives a restart.
- **NFR-DATA-04:** Money is calculated with exact decimals, never floating point.
- **NFR-DATA-05:** Date-times sent to the API must include a time zone. The API always returns them in UTC, whatever the database's time zone. The frontend shows them in the user's local time.

### Performance

- **NFR-PERF-01:** Database indexes support listing events by start time and searching by part of a name or venue.

### Usability

- **NFR-UX-01:** The interface is visually appealing and responsive.
- **NFR-UX-02:** Every page works from 360 px wide (phone) to desktop without horizontal scrolling.
- **NFR-UX-03:** Pages show loading, empty and error states. Error messages say what went wrong in plain language.
- **NFR-UX-04:** Forms have labels and can be used with a keyboard alone.
- **NFR-UX-05:** A submit button is disabled while its request is running, so a double click does not book twice.

### Testing

- **NFR-TEST-01:** Tests are written before the code, and the commit history shows red, green and refactor steps.
- **NFR-TEST-02:** Every functional requirement and every error code has at least one test. The test plan shows which, so the tests themselves do not mention requirement IDs.
- **NFR-TEST-04:** Backend tests run against a real PostgreSQL test database, including a test of simultaneous bookings.

### Maintainability

- **NFR-MAINT-01:** Code is clean, readable and follows SOLID principles, with clear names and useful comments.
- **NFR-MAINT-02:** Request handling, business rules and database access are kept in separate layers.
- **NFR-MAINT-03:** Every schema change is an Alembic migration.

### Operations

- **NFR-OPS-01:** `GET /api/health` answers 200 with `{"status": "ok"}`, and `HEAD /api/health` answers 200 with no body, to anyone, without a token, and without touching the database, so a keep-alive ping after deploy and the CI smoke test can call it often and cheaply. It says the server is running, not that the database is reachable.
- **NFR-OPS-02:** A pooled database connection that the database has closed (Neon closes idle connections when it suspends) is replaced before use, so the next request still succeeds (decision 128).
- **NFR-OPS-03:** `python -m app.seed_demo`, separate from the root seed, fills an empty database for demos and screenshots: upcoming events in every category, two of them sold out, a demo user with a few bookings, and a demo admin. Running it again changes nothing (decision 131).

## Deliverables

All from the spec:

- A public Git repository or a Git bundle, with frequent and descriptive commits.
- An AI co-author trailer on every commit where AI was used.
- A `README.md` with a project explanation, local setup steps for backend and frontend, screenshots, and a "My AI Usage" section.
- A test report showing the results of the test suite.
- The complete, unedited AI chat history of every session in `prompts/`.
- Optional: a link to the deployed application.

## Planned for later

Agreed, but not part of the first version:

- Pagination for root's user list.
- Staying logged in on several devices at once.

## Out of scope

The spec does not ask for these: payments and refunds, choosing specific seats, waiting lists, email notifications, password reset, and email verification.
