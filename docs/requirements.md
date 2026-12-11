# Requirements

What the system must do (functional) and how well it must do it (non-functional). The original assignment is in [spec.md](spec.md), the schema is in [DBdesign.md](DBdesign.md), and the endpoints are in [api.md](api.md).

Each requirement has an ID so that test cases can refer to it. **Source** shows where it comes from:

- **Spec:** stated in the assignment.
- **Agreed:** decided by the project owner.
- **Proposed:** fills a gap in the spec and still needs confirmation.

## Roles

| Role | Can do |
|---|---|
| user | View, search and book events; view and cancel own bookings |
| admin | Everything a user can, plus add, update and delete events, and add seats |
| root | Only list users and change a user to admin or back. No access to events or bookings |

## Functional requirements

### Authentication

| ID | Requirement | Source |
|---|---|---|
| FR-AUTH-01 | A visitor can register with a name, email and password. The new account always has the `user` role. | Spec / Agreed |
| FR-AUTH-02 | Registering with an email that is already in use is rejected, ignoring upper and lower case. | Agreed |
| FR-AUTH-03 | Registering with an empty name, an invalid email, or a password shorter than 8 characters or longer than 72 bytes (the bcrypt limit) is rejected. | Agreed |
| FR-AUTH-04 | A registered user can log in with email and password and receives a JWT access token and a refresh token. | Spec / Agreed |
| FR-AUTH-05 | A wrong email and a wrong password give the same error, so the response does not reveal which emails are registered. | Proposed |
| FR-AUTH-06 | Every event, booking and user endpoint rejects a missing, invalid or expired access token. | Spec |
| FR-AUTH-07 | A valid refresh token gives a new access token without logging in again. | Agreed |
| FR-AUTH-08 | A missing, unknown or expired refresh token is rejected, and the user has to log in again. | Agreed |
| FR-AUTH-09 | Logging out deletes the refresh token, so it cannot be used again. | Agreed |
| FR-AUTH-10 | A logged-in user can get their own account details. | Agreed |
| FR-AUTH-11 | A user has one session at a time. Logging in again replaces the earlier refresh token. | Agreed |

The refresh token is an extra, built after all the features the spec requires. It covers FR-AUTH-07 to FR-AUTH-09, FR-AUTH-11, FR-UI-10 and NFR-SEC-06, and the refresh token parts of FR-AUTH-04 and NFR-SEC-02.

### Roles and permissions

| ID | Requirement | Source |
|---|---|---|
| FR-ROLE-01 | Only an admin can add, update or delete events, or add seats. | Spec |
| FR-ROLE-02 | One root account is created by a seed script, using credentials from `.env`. Running the script again changes nothing. | Agreed |
| FR-ROLE-03 | Root can list users and change a user to admin or back. No one else can. | Agreed |
| FR-ROLE-04 | The API cannot create a root account or change root's role. | Agreed |
| FR-ROLE-05 | A role change takes effect on the person's next request, without logging in again. | Proposed |
| FR-ROLE-06 | Root cannot view, search, manage or book events, or use any booking endpoint. | Agreed |
| FR-ROLE-07 | Root's endpoints are under their own path, `/api/root`, and check for the root role on every request. | Agreed |

### Events

| ID | Requirement | Source |
|---|---|---|
| FR-EVT-01 | An admin can add an event with a code, name, venue, category, start date and time, ticket price, and number of seats available. | Spec |
| FR-EVT-02 | Adding or updating an event with a code that another event uses is rejected with a clear error. | Spec |
| FR-EVT-03 | Event codes ignore upper and lower case: `abc1` and `ABC1` are the same code. | Proposed |
| FR-EVT-04 | Empty text, an unknown category, a negative price or negative seats are rejected. A price of 0 is allowed. | Proposed |
| FR-EVT-05 | Category is one of concert, conference, sports, theatre or other. | Proposed |
| FR-EVT-06 | The start time must be in the future when an event is added or updated. | Agreed |
| FR-EVT-07 | A user or admin can list all upcoming events. | Spec |
| FR-EVT-08 | The list is ordered by start time, soonest first. | Proposed |
| FR-EVT-09 | An admin can update an event's details. | Spec |
| FR-EVT-10 | Updating an event does not change its seats available. Seats change only through booking, cancelling and adding seats. | Agreed |
| FR-EVT-11 | An admin can delete an event that has no bookings. | Spec |
| FR-EVT-12 | Deleting an event that has any booking, even a cancelled one, is rejected. | Agreed |
| FR-EVT-13 | An admin can add seats to an event, which increases its seats available by that number. | Spec |
| FR-EVT-14 | The number of seats to add must be a whole number of at least 1. | Proposed |
| FR-EVT-15 | The event list and search return one page of events at a time, with the total number of matching events, so every event can be reached. | Agreed |
| FR-EVT-16 | A page has 20 events unless the request asks for another size, from 1 to 100. An invalid page or size is rejected. | Agreed |
| FR-EVT-17 | Going through the pages shows each event once, even when several events start at the same time. | Agreed |
| FR-EVT-18 | A page after the last one is empty, not an error, however high the page number. | Agreed |

### Search

| ID | Requirement | Source |
|---|---|---|
| FR-SRCH-01 | A user or admin can search events by name, venue, category, date range and price range. | Spec |
| FR-SRCH-02 | Name and venue match any part of the text, ignoring upper and lower case. | Proposed |
| FR-SRCH-03 | When several filters are used, an event must match all of them. | Proposed |
| FR-SRCH-04 | Date and price ranges include both ends, and either end can be left out. | Proposed |
| FR-SRCH-05 | A range whose start is greater than its end is rejected. | Proposed |
| FR-SRCH-06 | Search returns upcoming events only. With no filters, it returns the same events as the list. | Proposed |
| FR-SRCH-07 | A search with no matches returns an empty list, not an error. | Proposed |
| FR-SRCH-08 | Search filters apply to every page and to the total. | Agreed |

### Booking

| ID | Requirement | Source |
|---|---|---|
| FR-BOOK-01 | A user or admin can book tickets for an upcoming event, which reduces its seats available by that number. | Spec |
| FR-BOOK-02 | The number of tickets must be a whole number of at least 1. Otherwise the booking is rejected and the seats do not change. | Spec |
| FR-BOOK-03 | Booking more tickets than the seats available is rejected and the seats do not change. | Spec |
| FR-BOOK-04 | Booking an event that has started is rejected. | Spec |
| FR-BOOK-05 | Each booking stores the user, event, number of tickets, total price, date and time of booking, and status. | Spec |
| FR-BOOK-06 | Total price is the ticket price at the time of booking multiplied by the number of tickets. Later price changes do not affect it. | Spec |
| FR-BOOK-07 | A user can book the same event more than once. Each booking is separate. | Proposed |
| FR-BOOK-08 | A user can view their own bookings, confirmed and cancelled, and nobody else's. | Spec |
| FR-BOOK-09 | My Bookings is ordered by booking time, newest first. | Proposed |
| FR-BOOK-10 | My Bookings returns one page at a time, with the total number of the user's bookings. Page size, limits and a page after the last one work as in FR-EVT-16 to FR-EVT-18. | Agreed |

### Cancellation

| ID | Requirement | Source |
|---|---|---|
| FR-CANC-01 | A user can cancel their own confirmed booking before the event starts. Its status becomes `cancelled` and its tickets return to the seats available. | Spec |
| FR-CANC-02 | Cancelling someone else's booking is rejected. This also applies to an admin. | Spec |
| FR-CANC-03 | Cancelling after the event has started is rejected. | Spec |
| FR-CANC-04 | Cancelling a booking twice is rejected, and the seats are not returned a second time. | Spec |

### Frontend

| ID | Requirement | Source |
|---|---|---|
| FR-UI-01 | Registration and login forms. | Spec |
| FR-UI-02 | Anyone logged in can log out. | Agreed |
| FR-UI-03 | A dashboard that shows all upcoming events. | Spec |
| FR-UI-04 | Controls to search and filter events. | Spec |
| FR-UI-05 | A Book button on each event that lets the user choose the number of tickets. | Spec |
| FR-UI-06 | The Book button is disabled when the event is sold out or has started, including when it starts while the page is open. | Spec |
| FR-UI-07 | A My Bookings page, with a Cancel button only on bookings that can still be cancelled. | Spec |
| FR-UI-08 | Admin forms to add, update and delete events, and to add seats. Only admins see them. | Spec |
| FR-UI-09 | After logging in, root sees only a page to list users and change their roles. Nobody else sees this page. | Agreed |
| FR-UI-10 | The user stays logged in for up to 1 day, including after a page reload, without noticing the access token being refreshed. | Agreed |
| FR-UI-11 | The dashboard has controls to move between pages of events. Moving between pages keeps the filters, and changing the filters goes back to the first page. | Proposed |
| FR-UI-12 | My Bookings has controls to move between pages. | Agreed |

## Error responses

Agreed status codes. The error codes and response bodies are in [api.md](api.md).

| Status | When |
|---|---|
| 401 | Login failed, or the access or refresh token is missing, invalid or expired |
| 403 | Logged in but not allowed, such as a user adding an event, root opening events, or cancelling someone else's booking |
| 404 | The event, booking or user does not exist |
| 409 | Valid request that conflicts with current data: duplicate code or email, not enough seats, event started, already cancelled, event has bookings, changing root's role |
| 422 | Invalid input, such as 0 tickets or an unknown category |

## Non-functional requirements

### Security

| ID | Requirement | Source |
|---|---|---|
| NFR-SEC-01 | Passwords are stored only as bcrypt hashes. Passwords and hashes never appear in responses or logs. | Proposed |
| NFR-SEC-02 | Access tokens expire after 15 minutes. Refresh tokens expire 1 day after login, and refreshing does not extend this. | Agreed |
| NFR-SEC-03 | The JWT secret, database URL and root credentials come from environment variables and are never committed. | Proposed |
| NFR-SEC-04 | The backend checks every permission. Hiding a button in the frontend is not a security check. | Proposed |
| NFR-SEC-05 | The API accepts browser requests only from the configured frontend address (CORS). | Proposed |
| NFR-SEC-06 | The refresh token is sent only in an `HttpOnly`, `SameSite=Strict` cookie, which is also `Secure` in production. The database stores only its hash. | Proposed |
| NFR-SEC-07 | The frontend keeps the access token in memory, never in `localStorage`. | Proposed |

### Data integrity

| ID | Requirement | Source |
|---|---|---|
| NFR-DATA-01 | Simultaneous bookings never sell more seats than are available. | Proposed |
| NFR-DATA-02 | Booking and cancelling either complete fully or change nothing. | Proposed |
| NFR-DATA-03 | Data is stored in PostgreSQL and survives a restart. | Spec |
| NFR-DATA-04 | Money is calculated with exact decimals, never floating point. | Proposed |
| NFR-DATA-05 | Date-times sent to the API must include a time zone. The frontend shows them in the user's local time. | Proposed |

### Performance

| ID | Requirement | Source |
|---|---|---|
| NFR-PERF-01 | Database indexes support listing events by start time and searching by part of a name or venue. | Agreed |

### Usability

| ID | Requirement | Source |
|---|---|---|
| NFR-UX-01 | The interface is visually appealing and responsive. | Spec |
| NFR-UX-02 | Every page works from 360 px wide (phone) to desktop without horizontal scrolling. | Proposed |
| NFR-UX-03 | Pages show loading, empty and error states. Error messages say what went wrong in plain language. | Proposed |
| NFR-UX-04 | Forms have labels and can be used with a keyboard alone. | Proposed |
| NFR-UX-05 | A submit button is disabled while its request is running, so a double click does not book twice. | Proposed |

### Testing

| ID | Requirement | Source |
|---|---|---|
| NFR-TEST-01 | Tests are written before the code, and the commit history shows red, green and refactor steps. | Spec |
| NFR-TEST-02 | Line coverage is at least 90% for the backend and 80% for the frontend. | Agreed |
| NFR-TEST-03 | Every functional requirement has at least one test that refers to its ID. | Proposed |
| NFR-TEST-04 | Backend tests run against a real PostgreSQL test database, including a test of simultaneous bookings. | Agreed / Proposed |

### Maintainability

| ID | Requirement | Source |
|---|---|---|
| NFR-MAINT-01 | Code is clean, readable and follows SOLID principles, with clear names and useful comments. | Spec |
| NFR-MAINT-02 | Request handling, business rules and database access are kept in separate layers. | Proposed |
| NFR-MAINT-03 | Every schema change is an Alembic migration. | Agreed |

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

Proposed, because the spec does not ask for them: payments and refunds, choosing specific seats, waiting lists, email notifications, password reset, and email verification.
