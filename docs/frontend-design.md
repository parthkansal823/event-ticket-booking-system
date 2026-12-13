# Frontend Design

How the single-page app for the Event Ticket Booking System will look and work. It is built in Step 5, test-first, one test per cycle. Step 6 (refresh token) adds to it later.

The sources are [spec.md](spec.md), [requirements.md](requirements.md), [api.md](api.md), [test-plan.md](test-plan.md) and [think.md](think.md). Requirement IDs show where each part comes from. Anything the docs do not decide is in [Open questions and conflicts](#11-open-questions-and-conflicts), not invented here. Each question's answer is labelled Decided or Agreed with its decision number. Open questions are in section 11.

**Status:** agreed by Parth on 2026-12-12 (think.md decisions 57 to 68). Section 11 shows how each question was answered.

## 1. Purpose and scope

### What the frontend covers in Step 5

| Area | Requirements |
|---|---|
| Register and login forms | FR-UI-01, FR-AUTH-01 to FR-AUTH-05 |
| Log out | FR-UI-02 |
| Dashboard of upcoming events, with search, filters, sort and pages | FR-UI-03, FR-UI-04, FR-UI-11, FR-UI-13, FR-SRCH-01 to FR-SRCH-08 |
| Book button and booking dialog | FR-UI-05, FR-UI-06, FR-BOOK-01 to FR-BOOK-04 |
| My Bookings, with Cancel and pages | FR-UI-07, FR-UI-12, FR-BOOK-08 to FR-BOOK-10, FR-CANC-01 to FR-CANC-04 |
| Admin controls: add, edit, delete, add seats | FR-UI-08, FR-EVT-01 to FR-EVT-23 |
| Root user management | FR-UI-09, FR-ROLE-03, FR-ROLE-04 |
| Look, responsiveness, states, keyboard use | NFR-UX-01 to NFR-UX-05 |
| Token in memory only, local times, exact money | NFR-SEC-07, NFR-DATA-04, NFR-DATA-05 |

### What waits for Step 6

**Built in section 16 (F-315):** the frontend now does the "After Step 6" column below. The list and the "before" column stay as the record of Step 5.

- The refresh token and `POST /auth/refresh` (FR-AUTH-07, FR-AUTH-08, FR-UI-10).
- Staying logged in after a page reload (FR-UI-10).
- `POST /auth/logout` on the server (FR-AUTH-09). api.md lists it, but it is built in Step 6, so the Step 5 frontend never called it. Log out calls it now (F-329).

### How the app behaves before Step 6

| Situation | Before Step 6 | After Step 6 |
|---|---|---|
| Reload, or open a new tab | The access token was only in memory, so it is gone. The user sees the login page. | The app calls `/auth/refresh` on start and the user stays logged in. |
| Access token expires (15 minutes; it lasted 60 while Step 6 was waiting; NFR-SEC-02, decisions 127 and 140) | The next request gets 401 `INVALID_TOKEN`. The app clears the session and shows the login page with "Your session has ended. Please log in again." | The app refreshes once and retries the request. The user does not notice. |
| Log out | The app forgets the token and user. No server call. | The app calls `POST /auth/logout`, then forgets the token and user. |

After login, the app returns the user to the page they were on, with the same filters, if their role may open it (see [section 2](#2-pages-and-routes)). Step 6 was future work for a while, so the access token lasted 60 minutes, as decision 20 said it should (decision 127). Now that it is built, the token lasts 15 minutes again (decision 140): when it runs out, the app refreshes and the person does not notice, and a reload keeps them logged in (F-327).

## 2. Pages and routes

The app uses client-side routing. **Decided (decision 58):** the router is `react-router-dom`, now added to the stack in `CLAUDE.md`.

| Route | Page | visitor | user | admin | root |
|---|---|---|---|---|---|
| `/login` | Login | yes | to home | to home | to home |
| `/register` | Register | yes | to home | to home | to home |
| `/` | Dashboard (events) | to `/login` | yes | yes, with admin controls | to `/users` |
| `/bookings` | My Bookings | to `/login` | yes | yes | to `/users` |
| `/users` | User management | to `/login` | to `/` | to `/` | yes |
| anything else | Not found, with a link home | yes | yes | yes | yes |

"to home" means a logged-in person is sent to the home page for their role.

The Not found page (`features/layout/NotFoundPage.tsx`) shows the heading "Page not found", the line "This page does not exist." and a link "Go to the home page" to `/`. One link serves everyone: the routes above send a visitor on to `/login` and root on to `/users` (F-106).

### Home page after login

| Role | Lands on | Why |
|---|---|---|
| user | `/` Dashboard | FR-UI-03 |
| admin | `/` Dashboard, with admin controls on it | FR-UI-08 |
| root | `/users` User management, and nothing else | FR-UI-09, FR-ROLE-06 |

If the visitor was sent to login from a page (for example `/bookings?offset=20`), they go back to that page after login, but only if their role may open it. Otherwise they go to their home page.

The return address travels in the router's `location.state`, never in the URL (so there is no `?next=` value for anyone to change in a link). It is used only if its first character is `/` and its second is neither `/` nor `\` (F-97): browsers treat `/\evil.com` like `//evil.com`, another site. Anything else is ignored, and the person goes to their home page. After login, `routes/GuestRoute.tsx` on `/login` opens the return address, or the role's home page, with `replace`, so Back does not lead to the login page again. It is the only navigation after login (F-101). This stops a crafted link from sending someone to another site after login.

### Opening a page you may not use

- **Visitor on a protected page:** sent to `/login`. The original address (path and query) is kept in `location.state`, so login can return there (FR-UI-01).
- **Logged-in person on `/login` or `/register`:** sent to their home page.
- **user or admin on `/users`:** sent to `/`, with no message, so they do not learn the page exists (FR-UI-09, think.md decision 19).
- **root on `/` or `/bookings`:** sent to `/users` (FR-ROLE-06).

Hiding a page is for convenience. The backend role check is what protects the data (think.md decision 19).

### No separate Book or Edit page

The API has no `GET /events/{id}`. A page at `/events/7/book` or `/events/7/edit` could not load its event after a reload. **Decided (decision 59):** booking and the admin forms open as dialogs on the dashboard, using the event already on screen.

## 3. Layout and navigation

### Header

A bar across the top of every page, with:

- The logo mark and the app name on the left, as a link to the person's home page. The mark is decorative (`aria-hidden`).
- Navigation links in the middle on wide screens, or in a menu on narrow screens.
- On the right: the person's name, a role badge for admin and root, and a **Log out** button (FR-UI-02).

For a visitor the header shows only the app name, which links to `/login`; the login and register pages link to each other (F-152, F-162).

### Navigation for each role

| Role | Links | On the right |
|---|---|---|
| visitor | None | Nothing |
| user | Events, My Bookings | Name, **Log out** |
| admin | Events, My Bookings. The **Add event** button is on the dashboard, not in the header. | Name, "Admin" badge, **Log out** |
| root | Users | Name, "Root" badge, **Log out** |

The current page's link has `aria-current="page"` and is marked by more than a colour: from 768 px a 2 px `border-brand` along the bottom of the header, and in the open menu a tinted row (`bg-brand-soft`, `text-brand`). Links are 44 px high (F-176).

### Narrow screens

Below 768 px, the links move into a menu opened by a button labelled "Menu" (`aria-expanded`, `aria-controls`). Escape closes it and focus returns to the button. Choosing a link closes it too (F-172). The name, role badge and Log out move into the menu too, so the header stays on one line at 360 px.

From 768 px up, the header shows everything in one row: links, name, role badge and **Log out**. A long name is cut with an ellipsis (`truncate`), with the full name in a `title`. Below 1024 px the name is at most 8rem wide (`max-w-32`); from 1024 px it is at most 12rem (`max-w-48`). Section 8 uses the same rule.

### Log out

Clicking **Log out** clears the token and user from memory, clears `endReason` (section 5, 401 `INVALID_TOKEN`), clears any loaded page data, and opens `/login` itself, replacing the current entry, so it works from the 404 page too and the next login lands on the home page, not on the page logged out from (FR-UI-02, F-172). react-router changes the address inside `startTransition`, so Log out clears the session inside the same transition: React renders both together and `ProtectedRoute` never sends the visitor on with a `from`. Outside it, the cleared session renders first, still on the old page (F-173). So after a session that a 401 ended, a new login and then a log out, the login page shows no "Your session has ended" text (F-110). Nothing is stored in `localStorage` or `sessionStorage`, so there is nothing else to clear (NFR-SEC-07). Since Step 6 it first calls `POST /auth/logout` and waits for the answer, so a reload cannot log the person back in; then it clears the session as above. If that call fails, the app still logs out locally, because the user asked to leave (F-329). The call gives up after 5 seconds (an `AbortController` with `setTimeout`, F-337), so a server that does not answer cannot keep the person logged in (F-332). While it runs, the button says "Logging out…" with `aria-disabled`, keeps focus, and more clicks send nothing (F-192, F-331). A refresh that finishes after Log out keeps no token (F-324).

### Page frame

**Error boundary (F-269):** the routes inside `<main>` are wrapped in `components/ErrorBoundary.tsx`. If a page throws while it draws, the header stays and the page shows an error alert, "Something went wrong. Reload the page.", with a **Reload page** button. It resets when the path changes, so the links in the header still work.

- Content is centred, at most 1152 px wide (`max-w-6xl`), with side padding of 16 px on phones and 24 px from 768 px.
- Each page has one `<h1>` and a `<main>` landmark. A "Skip to content" link is the first focusable item.
- A toast area at the bottom shows short success messages, such as "Booking confirmed."

## 4. Each page in detail

### Rules for every page

- **Loading:** lists show skeleton cards. Buttons show a small spinner and the text changes, such as "Booking…" (NFR-UX-03).
- **Empty:** a short message and, where useful, a next step (NFR-UX-03).
- **Error:** an inline alert near what failed, in plain words, with **Try again** for failed page loads (NFR-UX-03). Messages come from `error.code` (see [section 5](#5-talking-to-the-api)).
- **Submitting:** every submit button is disabled while its request runs, and the fields keep their values (NFR-UX-05).
- **Client checks:** forms check the limits from api.md before sending, so most mistakes show next to the field at once. The server still checks everything. Think.md decision 40 says the frontend cannot tell which field a 422 is about, so it has to check its forms itself.

### 4.1 Register (`/register`)

**Shows:** a card titled "Create an account", the line "All fields are required." (F-141), three fields, a **Create account** button, and a link "Already have an account? Log in".

| Field | Input | Limit (api.md) | Client check |
|---|---|---|---|
| Name | text, `autocomplete="name"` | 1 to 100 characters, after removing spaces at both ends | Trim, then check length |
| Email | email, `autocomplete="email"` | A valid address, at most 254 characters | Browser email check, and length |
| Password | password, `autocomplete="new-password"`, with a Show button | 8 characters to 72 bytes | At least 8 characters. At most 72 bytes, counted with `TextEncoder`, because one character can take several bytes |

The password hint says "At least 8 characters." It is always shown and is itself the error for a short password: the field only gets `aria-invalid`, so the line never shows twice (F-129). The 72 byte rule is shown only when broken: "This password is too long.", next to the hint.

**Empty email (F-60), for when this form is built:** `validateEmail("")` gives no message, because the email field relies on the browser's `required` and `type="email"` checks. So the form must not use `noValidate`; if it does, it needs its own "Enter your email." for an empty field, with a test. The same goes for Email and Password on the login form (4.2, "Required").

**API call:** `POST /auth/register` with exactly `{ name, email, password }`. Never any other field, because extra fields get 422 (think.md decision 34). The name is sent trimmed.

**After success:** **Decided (decision 60):** open `/login` with the email filled in and a success alert: "Your account is ready. Please log in." The email is passed in the router's `location.state`, never in the URL, so it does not end up in browser history or server logs.

| State | What the user sees |
|---|---|
| Submitting | Button disabled, text "Creating account…" |
| 409 `EMAIL_ALREADY_REGISTERED` | Alert: "An account with this email already exists." with a link to login |
| 422 `VALIDATION_ERROR` | Alert with the server's message, such as "password: must be at most 72 bytes" |
| Network error | Alert: "We could not reach the server. Check your connection and try again." |

### 4.2 Login (`/login`)

**Shows:** a card titled "Log in", the line "All fields are required." (F-141), Email and Password fields, a **Log in** button, and a link "New here? Create an account".

| Field | Input | Client check |
|---|---|---|
| Email | email, `autocomplete="username"` | Required |
| Password | password, `autocomplete="current-password"`, with a Show button | Required only |

Login does not use the register rules (think.md decision 52). The form only checks that both fields are filled in, so it never hints at the password rules.

**API call:** `POST /auth/login` with `{ email, password }`. The response is `{ access_token, user }`. The page passes it to `useSession().login`, which only puts the token and user into the in-memory session store. `GuestRoute` around `/login` then sees a logged-in person and opens the return address if it is allowed, or the role's home page (F-91, F-101).

| State | What the user sees |
|---|---|
| Submitting | Button disabled, text "Logging in…" |
| 401 `INVALID_CREDENTIALS` | Alert: "The email or password is wrong." The password field is cleared and focused. |
| Came from an expired session | Info alert: "Your session has ended. Please log in again." |
| Network error | Same as register |

A 401 from login is never treated as an expired session.

Sending the form again removes the last answer's alert, as on register. The "session ended" and "account is ready" notes go once the form is sent: they are about how the visitor got here, and an error under a green note would read as two answers (F-151).

### 4.3 Dashboard (`/`)

**For:** user and admin (FR-UI-03, FR-EVT-07).

**Shows, from top to bottom:**

1. Title "Upcoming events" and, for admins only, an **Add event** button (FR-UI-08).
2. The search and filter panel (FR-UI-04).
3. A result line, such as "Showing 21–40 of 45 events", and the **Sort** select (FR-UI-13).
4. A grid of event cards: 1 column below 768 px, 2 columns from 768 px, 3 columns from 1280 px.
5. The pagination control (FR-UI-11).

#### Search and filter panel

| Field | Input | Sent as | Limit and client check |
|---|---|---|---|
| Name | text | `name` | Optional. Trimmed. At most 200 characters (Q15) |
| Venue | text | `venue` | Optional. Trimmed. At most 200 characters (Q15) |
| Category | select: Any, Concert, Conference, Sports, Theatre, Other | `category` | One of the five values in api.md, or left out |
| From date | date | `date_from` | Optional. Start of that day in the user's time zone, sent as ISO 8601 with a time zone |
| To date | date | `date_to` | Optional. End of that day (23:59:59.999) in the user's time zone, sent with a time zone (Q14) |
| Min price | text, `inputmode="decimal"` | `price_min` | Optional. 0 to 99999999.99, at most two decimals. Sent as the typed string (Q15) |
| Max price | same | `price_max` | Same |

The panel has **Search** and **Clear filters** buttons. Filters apply when **Search** is pressed (or Enter), not on each key. This keeps requests low and makes "Searching sends the chosen filters" simple to test. **Changed by F-220:** choosing a Category searches at once, like the Sort select, with everything in the panel, checked as by Search. A choice in a list is one action, not a key.

Min and max price are compared as whole cents with `BigInt`, using `money.ts`, never with `Number`. If From date is after To date, or Min price is more than Max price, the form shows "The start must not be after the end." next to that range and does not send (FR-SRCH-05). Either end can be left out (FR-SRCH-04).

**Order of checks (F-60), for when this form is built:**
- Each price is checked with `isValidPrice` before `isMinPriceAfterMax` runs. `isMinPriceAfterMax` reads its inputs as cents with `BigInt`, and text like "abc" makes it throw (`SyntaxError`), which would break the page. A test types "abc" in Min price and a valid Max price, and expects the price message, not a crash.
- An empty date field is left out before any date helper runs. `startOfLocalDay("")` and `localInputToIso("")` throw `RangeError: Invalid time value`. A test searches with both dates empty and expects no `date_from` or `date_to` in the request.

On narrow screens the panel shows Name and a **Filters** button. The button opens the other fields in place, and shows how many filters are on, such as "Filters (2)".

#### Sort select

| Label | `sort` value |
|---|---|
| Date: soonest first (default) | `starts_at` |
| Date: latest first | `-starts_at` |
| Price: low to high | `price` |
| Price: high to low | `-price` |

Changing the sort sends the request at once and goes back to the first page (FR-UI-11, FR-UI-13).

#### API calls

**Agreed (Q4, decision 57):**

- No filters set: `GET /events?sort=…&limit=20&offset=…`.
- Any filter set: `GET /events/search?…filters…&sort=…&limit=20&offset=…`.

Both return the same page object. FR-SRCH-06 says search with no filters gives the same events, so using the list endpoint when nothing is set is a choice, not a need. It keeps both spec endpoints in use.

#### Event card

The look is in [section 7](#event-card-look).

- Category badge and event code.
- Name, as the card heading.
- Date and time in the user's local time, such as "Fri, 15 Jan, 2027, 7:00 pm" (NFR-DATA-05).
- Venue.
- Price with the ₹ symbol, from the decimal string, such as "₹4,500.00" (NFR-DATA-04, decision 62). A price of `0.00` shows "Free".
- Seats: "120 seats left", "Only 5 seats left" when 10 or fewer, or **Sold out** at 0.
- A **Book** button (FR-UI-05).
- Admins only: **Edit**, **Add seats** and **Delete** (FR-UI-08).

#### Book button rules (FR-UI-06)

| Condition | Book button | Its text |
|---|---|---|
| `seats_available` is 0 | Disabled | "Sold out" |
| `starts_at` is now or earlier | Disabled | "Started" |
| Otherwise | Enabled | "Book" |

A disabled button keeps a text that says why, so the reason is not shown by grey colour alone.

**Starting while the page is open:** **Decided (decision 65):** the page has one clock, `useNow(30_000)`. It reads the time every 30 seconds with one `setInterval`, which is cleared when the page closes. When an event's start has passed, the page re-renders, so that card's Book, Edit, Add seats and Delete buttons become disabled and the card shows a "Started" badge. This can be up to 30 seconds late; in that gap the server's 409 `EVENT_STARTED` gives a clear message. Tests move the clock with `vi.advanceTimersByTime(30_000)`. The started card stays on screen until the page is loaded again; the next load leaves it out, because the list holds upcoming events only (FR-EVT-07).

If the event starts while the booking dialog is open, Confirm is disabled and says "Started". The Edit, Add seats and Delete dialogs do not watch the clock. If the event has started, the server's 409 `EVENT_STARTED` message is shown.

The server is still the judge. If the user's clock is wrong and they book a started event, the server answers 409 `EVENT_STARTED` and the dialog shows it.

#### Dashboard states

| State | What the user sees |
|---|---|
| First load | 6 skeleton cards |
| Loading another page or new filters | The old cards stay, faded, with a small spinner by the result line |
| No upcoming events at all | "No upcoming events yet." Admins use the **Add event** button beside the title, which is always there for them (F-264). |
| No events match the filters | "No events match your search." with a **Clear filters** button |
| Offset at or past the total, with total above 0 (for example after deleting the last event on the last page) | The app loads the last page that has events (FR-EVT-18) |
| Load failed | Alert with the mapped message and **Try again** |

### 4.4 Booking dialog

Opened from **Book** on a card (FR-UI-05). See [section 2](#no-separate-book-or-edit-page) for why it is not a page.

**Shows:** event name, date and time, venue, price per ticket, a Tickets field, the total, and **Cancel** and **Confirm booking** buttons.

| Field | Input | Limit (api.md) | Client check |
|---|---|---|---|
| Tickets | number with − and + buttons, `inputmode="numeric"`, starts at 1 | 1 to 100000, and not more than the seats available (FR-BOOK-02, FR-BOOK-03) | Whole number, at least 1, at most the smaller of `seats_available` and 100000. Message: "Only 5 seats are left." |

The total updates as the number changes: price × tickets, worked out in whole cents with `BigInt`, never with floating point (NFR-DATA-04). It is labelled "Estimated total", because the server sets the real total at booking time (FR-BOOK-06).

**API call:** `POST /events/{id}/book` with `{ tickets }` as a JSON number.

**After success:**

1. Close the dialog and return focus to the card's Book button.
2. Show a toast: "Booked 2 tickets for Rock Night." with a link to My Bookings, "View my bookings" (F-304).
3. **Agreed (Q5, decision 57):** reload the current dashboard page, so the seats shown go down (test: "The seats shown go down after booking"). The booking response has no `seats_available`, so a reload gives the real number, including other people's bookings.

| State | What the user sees |
|---|---|
| Submitting | Both buttons disabled, text "Booking…". Escape and clicking outside do nothing (NFR-UX-05) |
| 409 `NOT_ENOUGH_SEATS` | Alert in the dialog: "There are not enough seats left for that many tickets." plus the server's message, such as "Only 3 seats are available." The page reloads in the background so the card shows the real number. |
| 409 `EVENT_STARTED` | Alert: "This event has already started, so it can no longer be booked." Confirm stays disabled. |
| 404 `NOT_FOUND` | Alert: "This event no longer exists." The page reloads. |

**While the dialog is open (F-283, F-289):** it shows the page's latest copy of the event, so when the page reloads behind it, its seats left, the most tickets and its check use the new number. The typed count and the alert stay. If the event left the page, the dialog keeps the copy it opened with.
| 403 `FORBIDDEN` | See [403 handling](#403-forbidden) |

### 4.5 My Bookings (`/bookings`)

**For:** user and admin (FR-UI-07, FR-BOOK-08).

**Shows:** title "My bookings", a result line, the bookings newest first (FR-BOOK-09), and the pagination control (FR-UI-12).

| Item shown | From |
|---|---|
| Event name and code | `event.name`, `event.code` |
| Venue | `event.venue` |
| Event date and time, local | `event.starts_at` |
| Tickets | `tickets` |
| Total price | `total_price`, from the string |
| Booked on, local | `booked_at` |
| Status badge | "Confirmed" (green) or "Cancelled" (grey). A confirmed booking whose event has started also gets an "Event started" badge. |
| Cancel button | Only when the rules below allow it |

From 1280 px the list is a table. Below that, each booking is a card. Both use the same data. **Built (F-293):** one `<table>` at every width, as on the Users page (F-178): below 1280 px CSS shows each row as a card, and explicit `role="table"`, `"row"`, `"columnheader"` and `"cell"` keep it a table for screen readers. The table is named by the page title. Columns: Event (the name as an `h2`, then code, venue and start time), Tickets, Total, Booked on, Status. On cards each cell shows its column's name above the value; that label is `aria-hidden`, as screen readers hear the column header.

**Cancel button rules (FR-UI-07, FR-CANC-01 to FR-CANC-04)**

| Booking | Cancel |
|---|---|
| `confirmed` and the event has not started | Shown |
| `cancelled` | Hidden |
| `confirmed` but the event has started | Hidden |

The same clock as the dashboard hides Cancel when an event starts while the page is open.

**Cancelling:** **Decided (decision 61):** Cancel opens a confirm dialog: "Cancel 2 tickets for Rock Night? The seats go back on sale." with **Keep booking** and **Cancel booking** (red).

**API calls:**

- `GET /bookings/me?limit=20&offset=…`
- `POST /bookings/{id}/cancel`. The response is the updated booking. The app replaces that booking in the list, so it shows "Cancelled" and the button goes away. Focus moves to that booking's heading.

| State | What the user sees |
|---|---|
| Loading | 4 skeleton rows |
| No bookings | "You have no bookings yet." with a **Browse events** link |
| Load failed | Alert with **Try again** |
| Cancel running | Both buttons in the confirm dialog disabled, text "Cancelling…" |
| 409 `ALREADY_CANCELLED` | Alert: "This booking was already cancelled." The list reloads. |
| 409 `EVENT_STARTED` | Alert: "This event has started, so the booking can no longer be cancelled." The list reloads. |
| 404 `NOT_FOUND` | Alert: "This booking could not be found." The list reloads. Someone else's booking also gives 404 (decision 115), and should not happen from this page. |

**Where a cancel error shows (F-305, Parth):** the confirm dialog closes and the alert shows above the table, as on the Users page (F-178), and takes focus (`tabIndex -1`), because the row's Cancel, where focus would return, goes away when the list reloads. The three codes above also reload the list; any other failure, such as a lost connection, shows its general text and keeps the list. The next cancel or Try again clears the alert.

### 4.6 Admin event forms

Only admins see these controls (FR-UI-08, FR-ROLE-01). They are dialogs on the dashboard. A user never sees them, and the API also refuses them with 403.

Edit, Add seats and Delete keep their labels and become disabled on a started event. The card's "Started" badge gives the reason (FR-EVT-20, FR-EVT-21, FR-EVT-11, decision 64).

#### Add event

Opened by **Add event**.

| Field | Input | Limit (api.md) | Client check |
|---|---|---|---|
| Code | text, shown in capitals | 1 to 50 characters | Trim, required, at most 50. Hint: "Saved in capitals. Must be unique." (FR-EVT-03). Add form only: Code is filled from Name, such as "ROCK-NIGHT" from "Rock Night": capitals, each run of other characters one "-", only A-Z, 0-9 and "-", at most 50. Once the admin types in Code, Name no longer changes it (F-249) |
| Name | text | 1 to 200 characters | Trim, required, at most 200 |
| Venue | text | 1 to 200 characters | Trim, required, at most 200 |
| Category | select | concert, conference, sports, theatre, other | Required, with no default, so the admin must choose |
| Starts at | `datetime-local` | Must be in the future (FR-EVT-06) | Required, later than now. The label names the user's time zone by its everyday name, such as "Starts at (India Standard Time)" (F-244). Sent as ISO 8601 with a time zone |
| Price | text, `inputmode="decimal"` | 0 to 99999999.99, at most two decimals | Pattern `^\d{1,8}(\.\d{1,2})?$`. 0 is allowed (FR-EVT-04). Sent as a string, never through `Number` |
| Seats available | number | 0 to 100000 | Whole number from 0 to 100000 |

**API call:** `POST /events`. On success: close, toast "Event added.", reload the dashboard page.

**Errors:** 409 `EVENT_CODE_TAKEN` shows next to Code: "Another event already uses this code.", and Code gets focus. 422 shows the server's message in an alert at the top of the form.

#### Edit event

Opened by **Edit** on a card. The same form as Add, filled in with the card's details, **without a Seats field** (FR-EVT-10, think.md decision 10). A note says: "Seats change only through bookings and Add seats."

**API call:** `PUT /events/{id}` with `{ code, name, venue, category, starts_at, price }`. Seats are never sent. On success: close, toast "Event updated.", reload the dashboard page (F-240).

The server checks `EVENT_STARTED` before `EVENT_CODE_TAKEN` (api.md error order).

| Error | Message |
|---|---|
| 409 `EVENT_STARTED` | "This event has started, so it can no longer be changed." |
| 409 `EVENT_CODE_TAKEN` | Next to Code: "Another event already uses this code." |
| 404 `NOT_FOUND` | "This event no longer exists." Then the page reloads. |

#### Delete event

**Delete** on a card opens a confirm dialog: "Delete Rock Night (ROCK-01)? This cannot be undone." with **Keep event** and **Delete event** (red). Focus starts on **Keep event**, the safe choice.

**API call:** `DELETE /events/{id}`. On 204: close, toast "Event deleted.", reload the page, and go back a page if this one is now empty.

| Error | Message |
|---|---|
| 409 `EVENT_STARTED` | "This event has started, so it can no longer be deleted." The server checks this before `EVENT_HAS_BOOKINGS`. |
| 409 `EVENT_HAS_BOOKINGS` | "This event has bookings, so it cannot be deleted. Bookings are kept, even cancelled ones." (FR-EVT-12) |
| 404 `NOT_FOUND` | "This event was already deleted." Then the page reloads. |

#### Add seats

**Add seats** on a card opens a small dialog that shows the current seats: "Currently 120 seats left."

| Field | Input | Limit (api.md) | Client check |
|---|---|---|---|
| Seats to add | number | 1 to 100000, and the new seats available plus the tickets of confirmed bookings at most 100000 (FR-EVT-14, FR-EVT-22) | Whole number, at least 1, at most `100000 − seats_available`. Message: "An event can have at most 1,00,000 seats, including booked ones." (F-76) The server also counts booked tickets, which the page cannot see, so a number that passes here can still get 409 `SEATS_LIMIT_EXCEEDED` (decision 121). |

The dialog shows the new total as the number changes: "New total: 170 seats."

**API call:** `POST /events/{id}/add-seats` with `{ seats }`. The response is the updated event, and the app puts it on the card, so the seats shown update at once (test: "The add seats form updates the seats shown").

Add seats is disabled on a started event (FR-EVT-21) and when the event already has 100000 seats.

| Error | Message |
|---|---|
| 409 `EVENT_STARTED` | "This event has started, so seats can no longer be added." |
| 409 `SEATS_LIMIT_EXCEEDED` | The default from `errorMessages`: "An event can have at most 1,00,000 seats, including booked ones.", the same text as the client check above (F-64, F-76) |

### 4.7 Root user management (`/users`)

**For:** root only (FR-UI-09, FR-ROLE-03).

**Shows:** title "Users", a note "Make a user an admin, or change an admin back to a user.", and a table of users. On narrow screens each user is a card.

| Column | From |
|---|---|
| Name | `name` |
| Email | `email`, which can wrap on narrow screens |
| Role | Badge: User, Admin or Root |
| Action | A button: "Make admin" for a user, "Make user" for an admin. **No control on root's own row** (FR-ROLE-04) |

A button is clearer than a select for a two-way choice, because it says what will happen. When root makes an admin a user, from their next request the API refuses their admin actions. Their screen drops the admin controls after the first refusal (FR-ROLE-05, see [403 handling](#403-forbidden)). **Decided (decision 61):** the "Make user" button opens a confirm dialog: "Remove admin rights from Asha? They can still book events." Making someone an admin has no confirm. The dialog closes on confirm and the row's "Saving…" shows the wait: a role change can be undone, so unlike Delete event and Cancel booking the question need not stay open (F-334).

**API calls:**

- `GET /root/users`. Today this returns the whole list, not a page (think.md decision 21), so there is no Previous/Next yet.
- `PATCH /root/users/{id}/role` with `{ "role": "admin" }` or `{ "role": "user" }`. The returned user replaces the row, and a toast says "Asha is now an admin."

| State | What the user sees |
|---|---|
| Loading | 5 skeleton rows; the list has `aria-busy="true"` and the hidden text "Loading users" (F-178) |
| Only root exists | "No other users yet. People appear here after they register." |
| Load failed | Alert with **Try again**, which loads the list again |
| Change running | That row's button is `aria-disabled`, not `disabled`, with the text "Saving…", so it keeps keyboard focus; its click does nothing until the answer (F-192). Other rows stay usable. |
| 409 `ROOT_ROLE_LOCKED` | "The root account's role cannot be changed." This should not happen, because root's row has no control. |
| 404 `NOT_FOUND` | "This user no longer exists." Then the list reloads. |

Errors from a role change show in an alert above the table, never only in a toast (F-178). On narrow screens the same table shows each row as a card through CSS; explicit `role="table"`, `"row"`, `"columnheader"` and `"cell"` keep its meaning for screen readers when CSS changes the display (F-178). "Make user" shows the toast "Asha is now a user."; the confirm dialog's buttons are **Cancel** (focused first) and a red **Make user**.

## 5. Talking to the API

### One client module

All requests go through `src/api/client.ts`. Pages never call `fetch` directly. Small modules on top of it have one function per endpoint: `auth.ts`, `events.ts`, `bookings.ts`, `users.ts`. Component tests mock these modules (test-plan "Test setup": the API client is mocked).

The client:

1. Builds each URL from `import.meta.env.VITE_API_BASE_URL`, which is `/api`: the app calls the API on its own address, through the Vite dev server's proxy in development and Vercel's rewrite when deployed (decision 128, F-115). `frontend/.env.example` lists the variable with that value. A full address such as `http://localhost:8000/api` still works, with CORS. If the variable is missing, the app shows a clear error at start instead of calling the wrong address.
2. Adds `Authorization: Bearer <token>` when the session has a token.
3. Sends the method, and a body as JSON with `Content-Type: application/json`, next to `Authorization`. Reads JSON. Leaves out empty query values, because the API rejects an empty `limit` or `offset`, and an empty filter means "no filter".
4. On success, returns the parsed body, or nothing for 204.
5. On failure, throws an `ApiError` with `status`, `code` and `message`, taken from `{ error: { code, message } }`.
6. If the server cannot be reached, throws an `ApiError` with the client-only code `NETWORK_ERROR`. If the body is not in the error format (such as a 500 from a proxy), the code is `UNKNOWN_ERROR`. A success answer whose body is not JSON (a Wi-Fi login page, or a base URL that points at the frontend) is `UNKNOWN_ERROR` too, with its status.
7. From Step 6, sends nothing extra for the refresh cookie: the app calls `/api` on its own origin, through the Vite proxy and the Vercel rewrite (decision 128), so `fetch`'s default `credentials: "same-origin"` already sends the cookie. No `credentials: "include"` (Q9, F-314). A full cross-origin `VITE_API_BASE_URL` (item 1) would not carry the cookie, so refresh needs the `/api` setup.

### Where the token lives

The access token and current user are kept in a small in-memory session store: a plain module variable that the client reads, with a React context on top for pages. The context's `login` only stores the token and user; where to go next is decided by the routes, by `GuestRoute` on `/login` (F-101). Never `localStorage`, `sessionStorage` or a cookie set by JavaScript (NFR-SEC-07). A test checks that `localStorage` and `sessionStorage` both stay empty after login.

The role that decides which pages and controls are shown is `user.role` from login (and from `/auth/me` after Step 6). It only decides what is shown. The server decides what is allowed.

### 401 `INVALID_TOKEN`

| | Before Step 6 | After Step 6 (FR-UI-10) |
|---|---|---|
| A request gets 401 `INVALID_TOKEN` | Clear the session, open `/login` with the current address kept in `location.state`, and show "Your session has ended. Please log in again." | Call `POST /auth/refresh` once. On success, store the new token and send the first request again, once. |
| Several requests fail at the same time | They all lead to the same logout, which happens once | They all wait for one shared refresh, then retry (test: "Several failed requests at once cause only one refresh") |
| Refresh fails with 401 `INVALID_REFRESH_TOKEN` | Does not apply | Clear the session and open `/login`, as before Step 6 (FR-AUTH-08) |
| The retried request gets 401 again | Does not apply | Log out. Do not refresh again, so there is no loop. |
| App starts | Not logged in | Call `/auth/refresh`. On success, call `/auth/me` for the user and role, because refresh returns only `{ access_token }`. Show a full-page spinner until this is done, so a logged-in person never sees the login page flash. If refresh fails, open `/login` with no message, because nothing ended: the person was simply not logged in. |

Only `INVALID_TOKEN` starts this. `INVALID_CREDENTIALS` from login and `INVALID_REFRESH_TOKEN` from refresh never do.

**How, before Step 6 (F-90):**

- `session/sessionStore.ts` holds the token, the user and one listener, set with `setOnExpired(listener)`. `expireSession(sentWith)` does nothing when `sentWith` is `null` or is not the token the store holds now. Otherwise it clears the token and the user at once and then calls the listener.
- `api/client.ts` remembers the token each request was sent with. On 401 `INVALID_TOKEN` it calls `expireSession` with that token, then throws the `ApiError` as usual, so the page stops loading and needs no 401 code of its own. A request sent without a token, such as login, never calls it, so a wrong password stays "The email or password is wrong."
- `session/SessionProvider.tsx` sets the listener in a `useEffect` and removes it in the cleanup. The listener does not navigate (F-110): it re-renders the Provider from the store, which is now empty, and keeps `endReason: 'INVALID_TOKEN'` in the Provider's state. The context gives `endReason` to the routes. Log out sets it back to `null` (section 3, Log out); login does not need to, because `ProtectedRoute` reads it only when no one is logged in, and only a 401 or a log out leaves no one logged in (F-110).
- The page the person is on then sends them on, as it does any visitor: `ProtectedRoute` opens `/login` with `replace` and `location.state` `{ from, reason: endReason }`, where `from` is the path and query. Requests with a token are sent only from protected pages, so every 401 `INVALID_TOKEN` arrives inside a `ProtectedRoute`. So there is one navigation, from one place, as after login (F-101), and `from` is set only in `ProtectedRoute`. After the new login, `GuestRoute` returns to `from` (F-109).
- The login page shows `errorLines({ code: reason })` as an info line, `role="status"`, so the text lives only in `errorMessages`.
- **Only one logout:** the first 401 clears the token before anything else runs, so every other 401 compares its own token with `null` and does nothing. For the same reason, a 401 from a request sent before a new login is ignored, and the new session stays.

**How, after Step 6 (F-319 to F-328):**

- `api/client.ts`: `apiRequest` sends once. On 401 `INVALID_TOKEN` for the token the store holds, it calls `refreshOnce`, then sends the request again with the new token, once. If that answer is 401 `INVALID_TOKEN` too, the session ends (`expireSession`) with no second refresh. If the refresh fails, the session ends as before Step 6 and the page gets the first error.
- `refreshOnce` keeps the refresh on its way in a module variable, so requests whose 401s come together share it (F-321). It stores the new token only if the store still holds the token it started from; after Log out or a new login it keeps nothing and the waiting requests fail (F-324). It remembers which token it replaced, so a 401 for that token that arrives after the refresh is sent again with the new token, not refreshed twice (F-323).
- `refresh()` is sent without the access token, so its own 401 and login's `INVALID_CREDENTIALS` never start a refresh (F-326).
- `session/SessionProvider.tsx`: with an empty store at start, it sets `restoring`, calls `refresh()`, stores the token, calls `getMe()` and stores the user; on any failure it clears both, with no `endReason` (F-327). Only the current effect run writes the store, as StrictMode runs it twice in development. `restore` (default true) lets tests turn this off: `renderWithProviders` passes `false` unless a test asks.
- `App.tsx` shows a full-page spinner (`aria-busy`) instead of the header and routes while `restoring` is true, so no route runs before the session is known (F-328).

### 403 `FORBIDDEN`

A 403 on a page the person could open usually means their role changed while they were logged in (FR-ROLE-05), such as an admin that root made a user. **Agreed (Q8, decision 57; decision 68; F-117):** the app shows "You no longer have permission for this action." and calls `GET /auth/me` to get the current role. The page then shows the right controls, or sends the person to their home page if the page is no longer allowed.

**How (F-117):**

- **The text:** the page or dialog that sent the request shows it with `errorLines`, in a `role="alert"` alert, as it does any other error. It is the one `FORBIDDEN` text in `errorMessages` (F-64). There is no global 403 alert, so the error never shows twice.
- `api/client.ts`, on 403 `FORBIDDEN`, calls `reportForbidden` in `session/sessionStore.ts` with the token the request was sent with, then throws the `ApiError` as usual. `reportForbidden(sentWith)` does nothing unless `sentWith` is the token the store holds now, as for 401: a 403 for an older session says nothing about the new one. Otherwise it calls the listener set with `setOnForbidden(listener)`.
- `session/SessionProvider.tsx` sets that listener in the same `useEffect` as the 401 one. It calls `GET /auth/me` through `api/auth.ts` and stores the user it returns, in the store and in its state. If `/auth/me` fails, the role stays as it was and the failure is caught, so nothing crashes; a 401 there still ends the session through the client (F-119). The listener keeps the token `/auth/me` was sent with and stores the answer only if the store still holds that token, the same rule as for 401 and 403: a 401 that ended the session, or a new login, while `/auth/me` was on its way, must not bring the old user back (F-121). `ProtectedRoute`'s role check and each page's controls then follow the new role.
- Several 403s at once each call `/auth/me`. This is left as it is for now (F-117).

### Safe handling of data

- Values from users and from the API (names, venues, emails, server messages) are rendered only as React text. The app never uses `dangerouslySetInnerHTML`.
- The client never logs headers, tokens or request bodies, not even in development. Error logs, if any, contain only the method, path, status and `error.code`.

### Error messages

The message shown depends on `error.code`, not on the status (think.md decision 17, and api.md: "Tests and the frontend should use `code`"). The messages are in one file, `src/api/errorMessages.ts`. A dialog can give its own message for a code when it knows more, as the delete dialog does for `EVENT_HAS_BOOKINGS`.

| Code | Default message |
|---|---|
| `INVALID_CREDENTIALS` | The email or password is wrong. |
| `INVALID_TOKEN` | Your session has ended. Please log in again. |
| `INVALID_REFRESH_TOKEN` | Your session has ended. Please log in again. |
| `FORBIDDEN` | You no longer have permission for this action. |
| `NOT_FOUND` | We could not find this. It may have been deleted. |
| `EMAIL_ALREADY_REGISTERED` | An account with this email already exists. |
| `EVENT_CODE_TAKEN` | Another event already uses this code. |
| `NOT_ENOUGH_SEATS` | There are not enough seats left for that many tickets. |
| `EVENT_STARTED` | This event has already started, so this is no longer possible. |
| `SEATS_LIMIT_EXCEEDED` | An event can have at most 1,00,000 seats, including booked ones. (built with `formatCount(SEATS_MAX)`, like the client check) |
| `ALREADY_CANCELLED` | This booking was already cancelled. |
| `EVENT_HAS_BOOKINGS` | This event has bookings, so it cannot be deleted. |
| `ROOT_ROLE_LOCKED` | The root account's role cannot be changed. |
| `METHOD_NOT_ALLOWED` | Something went wrong. Please try again. The app never sends a wrong method, so this means a bug. |
| `HTTP_ERROR` | Something went wrong. Please try again. |
| `INTERNAL_ERROR` | Something went wrong on our side. Please try again. |
| `VALIDATION_ERROR` | Some details are not valid: *(the server's message)* |
| `NETWORK_ERROR` (client only) | We could not reach the server. Check your connection and try again. |
| `UNKNOWN_ERROR` (client only, and any code not listed) | Something went wrong. Please try again. |

**When `error.message` is shown:**

- For `VALIDATION_ERROR`, always, after the default text. Only the server message says which field failed, such as `email: value is not a valid email address`. The backend removes the `Value error, ` prefix first (decision 89). When there are several problems, the backend joins them with `; `, and the frontend shows each on its own line.
- For `NOT_ENOUGH_SEATS`, as a second line, because it gives the number left, such as "Only 3 seats are available."
- Never for other codes. The mapped text is clear, and it does not change when the server's wording changes.
- Tests check the mapped text, never the server's `message`.

Error alerts use `role="alert"`, so screen readers read them out (NFR-UX-04).

### Dates and times (NFR-DATA-05)

- **Shown:** every date-time from the API ends in `Z`. It is shown in the user's local time zone with `Intl.DateTimeFormat` and a locale that `lib/dates` takes as a parameter, by default the browser's language (think.md F-20), such as "Fri, 15 Jan, 2027, 7:00 pm" in `en-IN`, inside a `<time dateTime="…">` element. No date library is needed.
- **Sent:** `datetime-local` and `date` inputs give a local time with no zone. The app makes a `Date` in the local zone and sends `toISOString()`, which ends in `Z`. So every date-time sent has a time zone.
- **Date filters:** From date is the start of that local day. To date is the end of that local day, so an event late that evening is included (FR-SRCH-04).
- **"Has it started?":** compares `Date.parse(starts_at)` with the current time. The clock is passed in, so tests can control it.
- All of this is in `src/lib/dates.ts`, and tests run with a fixed time zone (`TZ` set in the Vitest setup). Tests also pass the locale `"en-IN"`, so the text is the same on every machine.

### Money (NFR-DATA-04)

- Prices arrive as strings such as `"4500.00"` and stay strings.
- **Shown:** `src/lib/money.ts` formats the string itself. It groups the whole part the Indian way, as `en-IN` does (decision 66), and keeps the two decimals, such as "₹4,500.00" or "₹99,99,99,999.99". It never calls `Number()` or `parseFloat()`. An event price of `"0.00"` shows "Free".
- **Calculated:** the estimated booking total turns the string into whole cents as a `BigInt`, multiplies by the tickets, and formats the result. `"99.99"` × 3 gives `"299.97"` exactly.
- **Sent:** price fields send the typed string after the pattern check.
- **Currency (decision 62):** ₹, from one constant `CURRENCY_SYMBOL` in `money.ts`, shown before the amount (₹4,500.00).
- **Comparing:** the min and max price filters are compared as whole cents with `BigInt` in `money.ts`, never with `Number`.
- **Grouping (decision 66):** Indian, as `en-IN` does: the last three digits, then groups of two. ₹45,00,000.00, not ₹4,500,000.00. `money.ts` does this on the string by hand, never through `Number`.

## 6. Paging, search and sort

### Paging

- Page size is fixed at 20, the API default (FR-EVT-16). Every request sends `limit=20`, so the response always matches what the page expects. Users cannot change it (Q13).
- `offset` is the only page value kept. Previous sends `offset − 20`, Next sends `offset + 20` (think.md decision 24).
- **Previous** is disabled when `offset` is 0. **Next** is disabled when `offset + items.length >= total` (FR-UI-11, FR-UI-12).
- The control also shows "Page 2 of 3": the page is `offset / limit + 1` and the count is `ceil(total / limit)`. With no results the control is hidden.
- After a new page loads, focus stays on the button pressed. If that button became disabled, focus moves to the result line, which is read out because it has `aria-live="polite"`.
- If a page comes back empty but `total` is above 0 (FR-EVT-18), the app loads the last page that has items.
- Only the newest request's answer is shown. When filters, sort or the page change before an older request has answered, that older answer is ignored, even if it arrives last. ``usePageLoad` does this for the Dashboard, the Users page and My Bookings, with a flag that the `useEffect` cleanup sets (F-72, F-233). Requests are not aborted. Tests: "An older page that answers after a newer one is ignored" in the Dashboard and My Bookings sections of the test plan.

### Filters and sort across pages

- Moving between pages keeps every filter and the sort (FR-UI-11, FR-SRCH-08).
- Applying new filters (pressing Search), clearing the filters, or changing the sort sets `offset` back to 0 (FR-UI-11, FR-UI-13).
- **Clear filters** removes all filters but keeps the sort.
- The fields show the filters in use. Text typed but not yet searched is not used when paging.

### Recommendation: keep filters, sort and offset in the URL

**Not built (F-343):** this was an extra (test plan section 15) and is now in the README's Future work. The dashboard keeps filters, sort and offset in React state (option B), so a reload or a link starts from the first page with no filters. The table below stays as the plan for when it is built.

| Option | For | Against |
|---|---|---|
| **A. URL query string** (recommended), such as `/?name=rock&category=concert&sort=price&offset=20` | Back and Forward work. A link, or a reload after Step 6, gives the same results. Login can return the user to the same search. The URL is the one source of truth for the request. Easy to test by starting a memory router at a given address. | Values must be checked when read, since anyone can type a URL |
| B. React state only | Simplest code | Lost on reload and with the Back button. Login cannot return to the same search. |
| C. `sessionStorage` | Survives a reload | Hidden state that can disagree with the URL. Mixes with the "nothing in storage" rule of NFR-SEC-07. |

**Why A:** people expect the Back button to work, and the "return after login" flow in [section 2](#2-pages-and-routes) can bring back the whole search, because the address it keeps in `location.state` includes the query. It helps even more after Step 6, when a reload keeps the user logged in.

**How, when built:** `src/features/events/useEventQuery.ts` would read the URL into a typed query and writes changes back. Values that are not valid (an unknown category or sort, a negative or broken offset, an offset that is not a multiple of 20, a reversed range, a price with three decimals) are dropped, so the API never gets a bad value from the URL. `limit` is not in the URL, because it is fixed. My Bookings keeps only `offset` in its URL, the same way.

## 7. Visual design

Minimal, orange and white (F-140): white cards on a page that fades from a light orange tint to white, one brand orange for actions, plenty of space, clear type. Only Tailwind's built-in classes, with no other UI library.

### Theme tokens

Components never name an orange shade directly. The brand colours have names in `src/index.css`, so changing the brand means changing one place (Tailwind v4 `@theme`, decision 67):

```css
@theme {
  --color-brand: var(--color-orange-700);       /* main buttons, links, active nav underline */
  --color-brand-hover: var(--color-orange-800); /* hover on main buttons and links */
  --color-brand-soft: var(--color-orange-50);   /* tints: the top of the page background */
  --color-brand-ring: var(--color-orange-600);  /* focus ring */
  --color-accent-start: var(--color-orange-500); /* decorative strip only */
  --color-accent-end: var(--color-amber-400);
}
```

This gives classes such as `bg-brand`, `hover:bg-brand-hover`, `text-brand`, `from-brand-soft` and `ring-brand-ring`.

### Colour palette

All colours are from Tailwind v4's default palette. WCAG AA needs 4.5:1 for normal text, and 3:1 for large text and for the borders and focus rings of controls. **Checked (F-140):** every ratio below was computed with the WCAG formula from the OKLCH values in Tailwind's own `theme.css` (`tailwindcss` 4, converted to sRGB), so they are the colours the app really draws, not the older hex values. The hex values are those conversions.

| Role | Tailwind | Hex | Use | Contrast |
|---|---|---|---|---|
| Page background | `bg-linear-to-b from-brand-soft to-white` (`orange-50` to `white`) | #FFF7ED to #FFFFFF | Behind everything | |
| Surface | `white` | #FFFFFF | Cards, dialogs, header | |
| Main text | `slate-900` | #0F172B | Headings and body | 17.84:1 on white, 16.82:1 on `orange-50` |
| Secondary text | `slate-600` | #45556C | Venue, hints, details | 7.56:1 on white, 7.13:1 on `orange-50` |
| Dividers | `slate-200` | #E2E8F0 | Card borders, lines | Decorative only |
| Input borders | `slate-500` | #62748E | Text fields and selects | 4.77:1 on white, passes 3:1 |
| Primary (`brand`) | `orange-700` | #CA3500 | Main buttons (white text), links, active nav underline | White on it 5.23:1; as text 5.23:1 on white, 4.93:1 on `orange-50` |
| Primary hover (`brand-hover`) | `orange-800` | #9F2D00 | Hover on main buttons and links | White on it 7.35:1 |
| Not for text | `orange-600`, `orange-500` | #F54900, #FF6900 | Never behind or as text | White on them only 3.59:1 and 2.89:1, below 4.5:1 |
| Focus ring (`brand-ring`) | `orange-600`, 2 px with a 2 px offset | #F54900 | Every control | 3.59:1 on white, 3.38:1 on `orange-50`, passes 3:1 |
| Accent strip | `bg-linear-to-r from-accent-start to-accent-end` (`orange-500` to `amber-400`), 3 px | #FF6900 to #FFB900 | Top edge of the header | Decorative only, never text: `amber-400` on white is 1.72:1 |
| Logo mark | A white ticket on a tile from `#CA3500` to `#FF8A00`, 28 px, inline SVG (`components/LogoMark.tsx`, from `docs/design-reference/logo/`) | #CA3500 to #FF8A00 | Header, left of the app name; `aria-hidden`, since the name is the text | Darker than the strip on purpose, so the white ticket reads at 16 px (F-192) |
| Favicon | `frontend/public/favicon.svg`: the same ticket without the star and dots, linked from `index.html` | #CA3500 to #FF8A00 | Browser tab | Simpler than the mark so it stays clear at 16 px (F-192) |
| Success | `emerald-700` on `emerald-50` | #007A55 / #ECFDF5 | Confirmed badge, success alerts | 5.09:1 |
| Few seats | `red-700` on `red-50` | #C10007 / #FEF2F2 | "Only 5 seats left" | 5.88:1. Red, not amber, so it reads as a warning and not as the brand |
| Danger text | `red-700` on `red-50` | #C10007 / #FEF2F2 | Error alerts, field errors | 5.88:1; on white 6.42:1 |
| Danger button | white on `red-600` | #E7000B | Delete, cancel booking | 4.76:1 |
| Neutral badge | `slate-700` on `slate-100` | #314158 / #F1F5F9 | Started, Cancelled, Sold out | 9.44:1 |
| Role badge | `orange-700` on `orange-50` (`text-brand` on `bg-brand-soft`) | #CA3500 / #FFF7ED | "Admin" and "Root" next to the name in the header and in the Users table, at 14 px like every badge (`components/RoleBadge.tsx`, F-192). "User" in the table is the neutral badge | 4.93:1 |
| Disabled button | `slate-600` on `slate-100` | #45556C / #F1F5F9 | Disabled buttons, such as "Sold out" and "Started" | 6.90:1. WCAG does not require it, but the reason text must stay readable |
| Started card surface | `slate-50` | #F8FAFC | Card background for a started event, with the "Started" badge | Main text 17.04:1; secondary text 7.25:1. Was `slate-100`, changed by F-192: there the `slate-100` badge and disabled button vanished into the card |

**Header:** white, with the 3 px accent strip along its top edge. The logo is a small gradient mark with no letters; the app name next to it is `slate-900` text, so no text ever sits on the gradient.

Colour is never the only signal. Every badge and alert has a word, and errors also have an icon.

**Category badges** (dark text on a light tint, each above 4.5:1, computed as above):

| Category | Colours | Contrast |
|---|---|---|
| Concert | `violet-700` on `violet-50` | 6.64:1 |
| Conference | `sky-800` on `sky-50` | 7.05:1 |
| Sports | `emerald-800` on `emerald-50` | 7.19:1 |
| Theatre | `rose-700` on `rose-50` | 5.51:1 |
| Other | `slate-700` on `slate-100` | 9.44:1 |

Dark mode is not planned (Q11).

### Type scale

One font: the system font stack (Tailwind `font-sans`), so there are no web fonts to load.

| Use | Tailwind | Size / line height (px) | Weight |
|---|---|---|---|
| Page title (`h1`) | `text-2xl`, from 768 px `text-3xl` | 24/32, then 30/36 | `font-semibold` |
| Section and dialog title | `text-xl` | 20/28 | `font-semibold` |
| Card title | `text-lg` | 18/28 | `font-semibold` |
| Body, inputs, buttons | `text-base` | 16/24 | normal; buttons `font-medium` |
| Details, hints, badges | `text-sm` | 14/20 | normal; badges `font-medium` |
| Price and totals | `text-lg tabular-nums` | 18/28 | `font-semibold` |

Inputs are always at least 16 px, so phones do not zoom in when a field gets focus.

### Spacing, radius and shadows

| Token | Tailwind | Use |
|---|---|---|
| Spacing | 4 px steps, mostly `2`, `3`, `4`, `6`, `8` | |
| Inside cards | `p-4`, from 768 px `p-5` | |
| Between cards | `gap-4`, from 768 px `gap-6` | |
| Between page sections | `space-y-6` | |
| Radius of controls | `rounded-lg` (8 px) | Buttons, inputs, selects |
| Radius of cards and dialogs | `rounded-xl` (12 px) | |
| Radius of badges | `rounded-full` | |
| Card shadow | `shadow-sm`, and `hover:shadow-md` on wide screens | |
| Dialog, menu and toast shadow | `shadow-xl` | |
| Touch size | At least 44 × 44 px for every button | |

### Components

| Component | Description |
|---|---|
| **Button** | Variants: **primary** (`bg-brand`, `hover:bg-brand-hover`, white text), **secondary** (white, `slate-500` border, `hover:bg-brand-soft`), **danger** (`red-600`, white text; only in confirm dialogs, next to a secondary Cancel and never next to a primary button, and always naming its action, such as "Delete event", because `red-600` and the brand `orange-700` are close in hue, F-140), **ghost** (no border, for small card actions). Sizes `md` (44 px high, default) and `sm` (36 px, with a 44 px touch area). A `loading` prop shows a spinner, keeps the width, and sets `disabled` and `aria-busy`. Disabled: `slate-600` text on `slate-100`, `cursor-not-allowed`, no opacity change. |
| **TextField** | A visible `<label>` above the input, never a placeholder alone. Hint below in `slate-600`. Error below in `red-700` with an icon (`aria-hidden`, the words carry the meaning), linked by `aria-describedby`, and the input gets `aria-invalid="true"`. No mark on each label: a form whose fields are all required says "All fields are required." once, above its fields; our forms have either every field required or none (F-141). **PasswordField** is a TextField with a Show button inside the field, on the right, as tall as the field (44 px), in `text-brand` with a `brand-soft` hover (F-176), that switches the input between hidden and shown text; its name is "Show password" or "Hide password", with the visible word Show or Hide. A decorative `prefix` can sit inside on the left, such as ₹ in the price filters (F-231). |
| **Select** | Same frame as TextField, using a native `<select>` for keyboard and phone support. |
| **Card** | White, `rounded-xl`, `border border-slate-200`, `shadow-sm`. |
| **Badge** | `rounded-full px-2.5 py-0.5 text-sm font-medium`. Kinds: category, status (Confirmed, Cancelled, Started, Sold out, few seats) and role (Admin, Root). |
| **Table / list** | A real `<table>` with `table-fixed` and `<th scope="col">` on wide screens. On narrow screens the same data as stacked cards with labels. |
| **Dialog** | Native `<dialog>` opened with `showModal()`, titled with `aria-labelledby`. Full width less 16 px margins on phones, 480 px wide on larger screens. Dark backdrop (`bg-slate-900/50`). The component handles Escape itself (`onKeyDown` and `onCancel`, with `preventDefault` while a request runs), and moves focus back to the button that opened it itself, instead of trusting the browser. It also handles a `close` event that arrives while a request is running (in Chrome a second Escape closes the dialog anyway): it keeps the request going and still shows the result, such as a toast or an alert on the page. The focus trap comes from `showModal()` and is checked by hand, because jsdom does not have it. Focus rules are in [section 8](#8-responsive-and-accessible). |
| **ConfirmDialog** | A Dialog with a message and two buttons. The safe button gets focus first. The risky button is red. While its request runs (`busy`), the risky button shows its busy text, and the safe button and Escape wait too, as the request may still succeed (`waitWhileBusy`, on by default, F-333) |
| **Alert** | Inline, inside the page or form. Error alerts use `role="alert"`; success and info use `role="status"`. Icon, short title, optional detail and optional action. |
| **ErrorAlert** | An error `Alert` for an `ApiError`: one paragraph per line from `errorLines(error)`, never the server's `message`. Children add to it, such as register's 409 link to log in (F-159). |
| **Toast** | Success messages after a dialog closes. Bottom of the screen on phones, bottom right on desktop. `role="status"`, stays 5 seconds, can be closed, and stays while hovered or focused. Errors are never shown only in a toast. |
| **Select** | A native `<select>` drawn like TextField: 44 px, `slate-500` border, brand focus ring, `appearance-none` with its own decorative chevron on the right (F-229). Its label is the caller's. Used by Category and Sort. |
| **Pagination** | "Previous" and "Next" buttons with words, not only arrows, and "Page 2 of 3" between them, inside `<nav aria-label="Pagination">`. The three sit together in the middle, 8 px apart on phones and 12 px from 640 px, and each button has a small decorative chevron (F-224). |
| **EmptyState** | A simple line icon, one sentence and an optional action, centred in a dashed-border box. |
| **Skeleton** | Grey blocks in the shape of the real content, with `animate-pulse`, turned off by `motion-reduce:animate-none`. The list has `aria-busy="true"` and hidden text "Loading events". |
| **Spinner** | A small ring for buttons and the start-up screen, with hidden text "Loading". |

### Event card look

```
┌─────────────────────────────────────┐
│ [Concert]                  ROCK-01  │  category badge; code in slate-600
│                                     │
│ Rock Night                          │  text-lg semibold, at most 2 lines
│ (date) Fri, 15 Jan, 2027, 7:00 pm   │  icons are decorative (aria-hidden)
│ (pin) City Arena                    │
│                                     │
│ ₹4,500.00           [Only 5 left]   │  price large; seats badge
│ per ticket                          │
│ ┌─────────────────────────────────┐ │
│ │              Book               │ │  primary, full width
│ └─────────────────────────────────┘ │
│ Edit · Add seats · Delete           │  admins only, ghost buttons
└─────────────────────────────────────┘
```

- The card itself is not a link. Only its buttons act, so the keyboard order is clear.
- Long names and venues wrap and stop after two lines (`line-clamp-2`), with the full text in a `title`.
- Sold out: the seats badge and the Book button both say "Sold out"; Book is disabled.
- Started: a "Started" badge and a `bg-slate-50` surface instead of white (F-192), with no opacity change. The Started badge and the disabled buttons on it get `border border-slate-300`, since `slate-100` on `slate-50` is only 1.05:1 as a shape (F-204). Only Book changes its text, to "Started", and is disabled. For admins, Edit, Add seats and Delete keep their labels and are disabled too (decision 64).
- Admin buttons have full names for screen readers, such as `aria-label="Edit Rock Night"`. When an admin button is disabled, `aria-describedby` points to the card's "Started" badge, so the reason is read out.

### Booking dialog look

```
┌──────────────────────────────────────┐
│ Book tickets                      ✕  │
│ Rock Night                           │
│ Fri, 15 Jan, 2027, 7:00 pm           │
│ City Arena                           │
│──────────────────────────────────────│
│ Tickets                              │
│ [ − ]  [   2   ]  [ + ]              │  − disabled at 1, + at the maximum
│ 118 seats left                       │
│                                      │
│ ₹4,500.00 × 2                        │
│ Estimated total           ₹9,000.00  │  large, tabular numbers
│                                      │
│ (error alert appears here)           │
│──────────────────────────────────────│
│          [ Cancel ] [ Confirm booking ]│
└──────────────────────────────────────┘
```

- Focus starts in the Tickets field. Enter submits.
- The − and + buttons are labelled "Fewer tickets" and "More tickets". The number can also be typed. Both ways clear the field's message (F-336).
- On phones the buttons stack at full width, with Confirm on top.

## 8. Responsive and accessible

### Widths (NFR-UX-01, NFR-UX-02)

Tailwind is mobile-first. Every page is checked at three widths, and none scrolls sideways at any of them.

| | 360 px (phone) | 768 px (`md`, tablet) | 1280 px (`xl`, desktop) |
|---|---|---|---|
| Header | App name and a Menu button; links, name, role badge and Log out in the menu | Links, name, role badge and Log out in one row; the name is cut with an ellipsis at 8rem (`max-w-32`) | Same, with the name cut at 12rem (`max-w-48`) from 1024 px |
| Filters | Name field and a Filters button that opens the rest | Fields in two columns | Fields in one or two rows, Search and Clear on the right |
| Result line and sort | Stacked | One row | One row |
| Event cards | 1 column | 2 columns | 3 columns |
| My Bookings | Cards | Cards | Table |
| Users | Cards | Table | Table |
| Dialogs | Full width less 16 px margins, buttons stacked | 480 px wide, buttons in a row | Same as 768 px |
| Pagination | Page text above full-width Previous and Next | One row | One row |

**How sideways scrolling is avoided:**

- No fixed widths on content. Use `w-full`, `max-w-*`, and `min-w-0` on flex and grid children.
- Long text such as event names and venues uses `break-words`. Emails and event codes, which have no spaces to break at, use `[overflow-wrap:anywhere]`.
- Tables use `table-fixed`, so a long value wraps inside its column instead of widening the table.
- Tables become cards on narrow screens instead of scrolling.
- Checked by hand at the three widths (test-plan "Checked without automated tests"). Also check the header at 768 px with an admin and a long name.

### Accessibility (NFR-UX-04)

**Labels**

- Every field has a visible `<label>` linked to it. Tests find fields by their label.
- Buttons have text. Buttons with only an icon (close, menu, − and +) have an `aria-label`.
- Ranges such as price use `<fieldset>` and `<legend>` ("Price range").

**Keyboard**

- Everything works with Tab, Shift+Tab, Enter, Space and Escape. Native elements (`button`, `a`, `input`, `select`, `dialog`) are used, so little custom key code is needed.
- Tab order follows the order on screen.
- Forms submit with Enter.

**Focus**

- Visible focus on everything: `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ring` (`orange-600`, F-140). Never `outline-none` without a replacement.
- **Dialogs:** on open, focus moves to the first field, or to the safe button in a confirm dialog. Tab stays inside the dialog. Escape closes it, except while a request runs. On close, focus returns to the button that opened it. If that button is gone (for example after a delete), focus goes to the page title.
- **Page change:** when the pathname changes, focus moves to the new page's `<h1>`. A change to the query string alone (new filters, sort or page) does not move focus; the result line is read out instead. The browser tab title changes, such as "My bookings · Event Ticket Booking" (think.md F-2).
- **Form errors:** after a failed submit, focus moves to the first field with an error, or to the alert if the error is not about one field.

**Read-out messages**

- Error alerts: `role="alert"`, read out at once.
- The result line ("Showing 21–40 of 45 events"), toasts and success alerts: `aria-live="polite"`.
- Lists that are loading have `aria-busy="true"`.

**Other**

- Colour changes on hover and focus take 150 ms, `ease-out` (F-176).
- `prefers-reduced-motion` turns off the skeleton pulse, dialog animations and those colour transitions.
- Text can be enlarged to 200% without losing content.
- Disabled Book buttons keep their reason as text ("Sold out", "Started").

**Checked in CI (F-338)**

- Lighthouse CI (`frontend/lighthouserc.json`) runs on the built app for `/login` and `/register`, as a phone. An accessibility score under 90 fails the frontend job; performance, best practices and SEO under 90 only warn. The other pages need a logged-in person, so the tests above cover them.

## 9. Folder structure

```
frontend/
  index.html
  vercel.json                 rewrites: /api/* to the Render URL first, then every other path to
                              /index.html, so a reload on /bookings opens the app (F-115)
  vite.config.ts              dev server on 0.0.0.0:5173, /api proxied to API_PROXY_TARGET (F-115);
                              Vitest config (jsdom, setup file)
  .env.example                VITE_API_BASE_URL=/api
                              API_PROXY_TARGET=http://localhost:8000 (sandbox: host.docker.internal)
  src/
    main.tsx                  mounts the app inside BrowserRouter and SessionProvider (F-95)
    App.tsx                   header and routes; no router or provider of its own
    routes/
      ProtectedRoute.tsx      sends visitors to login and checks the role
      GuestRoute.tsx          sends a logged-in person away from /login: return address or home
      isPlainPath.ts          the return address rule (F-97)
      roleHome.ts             the home path for each role
    api/                      talks to the server, and nothing else
      client.ts               fetch wrapper: base URL, Bearer header, ApiError, 401 handling
      errors.ts               ApiError type
      errorMessages.ts        error code -> message for people
      auth.ts                 register, login, me, refresh, logout
      events.ts               listEvents, searchEvents, createEvent, updateEvent, deleteEvent, addSeats
      bookings.ts             bookEvent, myBookings, cancelBooking
      users.ts                listUsers, changeRole
      types.ts                User, Event, Booking, Page<T>, Role, Category
    session/                  who is logged in
      sessionStore.ts         token and user in memory (never localStorage)
      SessionProvider.tsx     React context with login, logout and the start-up refresh
      useSession.ts
    features/                 pages and their parts, one folder per area
      auth/
        LoginPage.tsx
        RegisterPage.tsx
      events/
        DashboardPage.tsx     filters, sort and offset in state; the Sort select is here (F-205)
        FilterPanel.tsx       the search and filter form
        categories.ts         category labels and badge colours
        EventCard.tsx
        BookingDialog.tsx
      admin/
        EventFormDialog.tsx   add and edit (edit has no seats field)
        DeleteEventDialog.tsx
        AddSeatsDialog.tsx
      bookings/
        MyBookingsPage.tsx    one table, rows as cards below 1280 px (F-293); the cancel
                              question is the shared ConfirmDialog
      users/
        UsersPage.tsx
        UserRow.tsx
      layout/
        AppLayout.tsx
        Header.tsx
        NotFoundPage.tsx
    components/               shared parts, with no API calls
      Button.tsx  TextField.tsx  Select.tsx  Card.tsx  Badge.tsx
      buttonClass.ts          a button's classes, also for a link styled as one (F-309)
      Dialog.tsx  ConfirmDialog.tsx  Alert.tsx  Toast.tsx
      Pagination.tsx  EmptyState.tsx  Skeleton.tsx  Spinner.tsx
    lib/                      plain functions, easy to unit test
      money.ts                format and multiply decimal strings, no floats
      dates.ts                local display, ISO with zone, start and end of day
      numbers.ts              counts with Indian grouping (1,00,000), for messages
      resultLine.ts           "Showing 21–40 of 45 events", for any list (F-312)
      limits.ts               every input limit from api.md, in one place
      validation.ts           form checks built on limits.ts
      useNow.ts               a clock that ticks every 30 seconds (decision 65)
      usePageLoad.ts          a page's load: last answer, error, Try again, loading, stale
                              answers dropped (F-72, F-233); the page passes its load function
    test/
      setup.ts                RTL matchers, fixed TZ, cleanup; stubs HTMLDialogElement
                              .prototype.showModal and .close, which jsdom does not have.
                              The stubs set and remove the open attribute, and close()
                              dispatches a close event
      fixtures.ts             sample users, events, bookings and pages
      renderWithProviders.tsx router at a given URL, plus a session
```

**Layers, as in the backend (NFR-MAINT-02):**

- `api/` knows HTTP, and nothing about React.
- `session/` knows who is logged in.
- `features/` holds pages. They call `api/` through small hooks and show `components/`.
- `components/` and `lib/` know nothing about the API.

**Tests with fake timers:** whenever fake timers are on (for example for `useNow`), create the user with `userEvent.setup({ advanceTimers: vi.advanceTimersByTime })`, or typing and clicking will wait forever.

`lib/limits.ts` copies the numbers from api.md's Limits table, like the backend's `app/limits.py` (think.md decision 48). The two must change together.

## 10. Test mapping

**The list of frontend tests is `test-plan.md` Step 5 (decision 110).** It is the only list, and only the frontend session changes it. The tables below say which component or module each kind of test uses. Their test names are older and may not match the plan word for word.

Frontend tests use Vitest and React Testing Library, with the API modules mocked (test-plan "Test setup"). They find elements by role and label. Each admin button is found by its own accessible name, such as `getByRole("button", { name: "Delete Rock Night" })`, which stays the same when it is disabled. Book is found by its visible text: "Book", "Sold out" or "Started".

### Step 5 tests from the plan

**Login and navigation**

| Planned test | Component or module |
|---|---|
| Register form sends the name, email and password | `features/auth/RegisterPage`, with `api/auth.register` mocked |
| Register form shows the server's error, such as an email already in use | `RegisterPage`, `api/errorMessages` |
| Login form logs in and opens the dashboard | `LoginPage`, `SessionProvider`, routes in `App` |
| Login form shows an error for wrong details | `LoginPage` |
| A visitor who is not logged in is sent to the login page | `routes/ProtectedRoute` |
| Logging out returns to the login page | `features/layout/Header`, `SessionProvider` |
| The access token is not saved in `localStorage` | `session/SessionProvider` and `session/sessionStore`, through `useSession().login` (F-91). The same test also checks that `sessionStorage` and `document.cookie` stay empty (F-93) |

**Dashboard and search**

| Planned test | Component or module |
|---|---|
| Shows the upcoming events | `features/events/DashboardPage`, `EventCard` |
| Shows the start time in the user's local time | `EventCard`, `lib/dates` |
| Shows a loading state | `DashboardPage`, `components/Skeleton` |
| Shows a message when there are no events | `DashboardPage`, `components/EmptyState` |
| Shows an error when events cannot be loaded | `DashboardPage`, `components/Alert` |
| Searching sends the chosen filters | `FilterPanel`, `DashboardPage`, `api/events.searchEvents` |
| Clearing the filters shows all upcoming events | `FilterPanel`, `DashboardPage` (calls `listEvents`) |
| Next and Previous load the right page | `components/Pagination`, `DashboardPage` |
| Previous is disabled on the first page and Next on the last | `components/Pagination`, `DashboardPage` |
| Changing the filters goes back to the first page | `DashboardPage` |
| Moving to the next page keeps the filters and sort order | `DashboardPage` |
| Choosing a sort order sends it and goes back to the first page | `DashboardPage` |
| An older page that answers after a newer one is ignored | `useEventsPage`, `DashboardPage` |

**Booking**

| Planned test | Component or module |
|---|---|
| The user can choose the number of tickets and book | `features/events/BookingDialog`, `api/bookings.bookEvent` |
| The seats shown go down after booking | `DashboardPage` (reloads after success) |
| Shows the server's error, such as not enough seats | `BookingDialog`, `api/errorMessages` |
| Book is disabled when the event is sold out | `EventCard` |
| Book is disabled when the event has started | `EventCard` |
| Book becomes disabled when the event starts while the page is open | `EventCard`, `lib/useNow`, with fake timers: `vi.advanceTimersByTime(30_000)` |
| The submit button is disabled while the request is running | `BookingDialog`, `components/Button` |

**My Bookings**

| Planned test | Component or module |
|---|---|
| Lists the user's bookings | `features/bookings/MyBookingsPage`, `BookingItem` |
| Shows Cancel on a confirmed booking for an upcoming event | `BookingItem` |
| Hides Cancel on a cancelled booking | `BookingItem` |
| Hides Cancel when the event has started | `BookingItem` |
| Cancelling shows the booking as cancelled | `MyBookingsPage`, `CancelBookingDialog`, `api/bookings.cancelBooking` |
| Next and Previous load the right page of bookings | `MyBookingsPage`, `components/Pagination` |
| Previous is disabled on the first page of bookings and Next on the last | `MyBookingsPage`, `components/Pagination` |
| An older page of bookings that answers after a newer one is ignored | `MyBookingsPage` |

**Admin**

| Planned test | Component or module |
|---|---|
| An admin sees the event management controls | `DashboardPage`, `EventCard` |
| A normal user does not see them | `DashboardPage`, `EventCard` |
| The add form creates an event | `features/admin/EventFormDialog`, `api/events.createEvent` |
| The edit form opens with the current details and has no seats field | `EventFormDialog` in edit mode |
| Deleting asks for confirmation first | `features/admin/DeleteEventDialog` |
| Shows why an event with bookings cannot be deleted | `DeleteEventDialog` |
| The add seats form updates the seats shown | `features/admin/AddSeatsDialog`, `EventCard` |

**Root**

| Planned test | Component or module |
|---|---|
| Root sees only the user management page after logging in | `LoginPage`, `routes/roleHome`, `Header` (only the Users link) |
| A user or admin cannot open the user management page | `routes/ProtectedRoute` |
| Root can change a user to admin and back | `features/users/UsersPage`, `UserRow`, `api/users.changeRole` |
| Root's own row has no role control | `UserRow` |

### Step 6 frontend tests from the plan

| Planned test | Component or module |
|---|---|
| A request that gets 401 `INVALID_TOKEN` refreshes once and is retried | `api/client`, with `fetch` mocked instead of the API modules |
| Several failed requests at once cause only one refresh | `api/client` |
| Reloading the page keeps the user logged in | `SessionProvider` start-up (`refresh`, then `me`) |
| The user is sent to the login page when refresh fails | `api/client`, `SessionProvider`, `ProtectedRoute` |

### Added tests

Parth kept these nine of the suggested tests (decisions 87 and 88). Each is one behaviour, so each is one test. They are also in the test plan's Step 5, under "Added from the frontend design".

| Test | Module | Why |
|---|---|---|
| Before Step 6, a 401 `INVALID_TOKEN` clears the session and opens login with "Your session has ended" | `api/client`, `SessionProvider` | Happened every 60 minutes before Step 6 (decision 127). Since Step 6 the token lasts 15 minutes (decision 140), and this happens only when the refresh fails too |
| After login, the user returns to the page they were sent from | `LoginPage`, `ProtectedRoute` | Section 2 |
| Root who opens `/` is sent to `/users` | `ProtectedRoute` | FR-ROLE-06 |
| Every error code gets its message, and an unknown code gets the general one | `api/errorMessages` | Section 5 |
| A network failure shows "We could not reach the server" | `api/client` | NFR-UX-03 |
| Money: ₹ with Indian grouping, "Free" for an event price of 0, price × tickets, min price after max, at most two decimals (test-plan Step 5, section 1) | `lib/money`: `formatMoney`, `formatEventPrice`, `multiplyMoney`, `isMinPriceAfterMax`, `isValidPrice`, all on `BigInt` cents or the string, never `Number` | NFR-DATA-04, FR-SRCH-04, FR-SRCH-05, FR-EVT-23 |
| A local date-time is sent with a time zone, and date filters cover the whole local day | `lib/dates` | NFR-DATA-05, FR-SRCH-04 |
| A reversed date or price range shows an error and is not sent | `FilterPanel` | FR-SRCH-05 |
| A 403 sent with the current token reloads the current user, so the controls follow the new role (F-117) | `SessionProvider`, `api/client`, `sessionStore` | FR-ROLE-05, decision 68 |

## 11. Open questions and conflicts

### Questions for Parth

Parth answered every question on 2026-12-12, so none is open. The owner questions are decided as shown below (think.md decisions 58 to 68). For the others, Parth agreed to the assumption used (decision 57).

| ID | Question | Assumption used |
|---|---|---|
| Q1 | Add `react-router-dom`? `CLAUDE.md` names no router. | **Decided:** yes. Added to the stack in `CLAUDE.md` (decision 58) |
| Q2 (owner) | There is no `GET /events/{id}`, so a booking or edit page cannot load its event after a reload. Use dialogs, or add the endpoint? | **Decided:** dialogs, no new endpoint (decision 59) |
| Q3 (owner) | After registering, open login with the email filled in, or log in automatically? Logging in automatically means a second request, with the password still held in the form. | **Decided:** open login with the email filled in (decision 60) |
| Q4 | With no filters, call `GET /events` or always `GET /events/search`? FR-SRCH-06 makes both give the same result. | `/events` with no filters, `/events/search` otherwise |
| Q5 | After booking, reload the page or subtract the tickets from the card? The booking response has no seats. | Reload the current page |
| Q6 (owner) | Ask for confirmation before cancelling a booking? The spec and FR-UI-07 do not say. It adds a step to "Cancelling shows the booking as cancelled". | **Decided:** yes (decision 61) |
| Q7 (owner) | Ask for confirmation before root removes admin rights? | **Decided:** yes, for removing admin only (decision 61) |
| Q8 | On a 403, call `GET /auth/me` to refresh the role? | Yes |
| Q9 | From Step 6, how does the refresh cookie reach the API? The frontend (`:5173`) and the API (`:8000`) are different origins, though the same site. `fetch` needs `credentials: "include"`, and the API needs `Access-Control-Allow-Credentials: true` with the exact origin. The other way is a Vite dev proxy for `/api`, so both share one origin (think.md decision 15 already says a deployed host forwards `/api`). | **Decided (decision 128, F-314):** one origin. The Vite dev server proxies `/api` and Vercel rewrites it, so the browser sends the `SameSite=Strict` cookie with `fetch`'s default `credentials: "same-origin"`. No `credentials: "include"` and no credentialed CORS |
| Q10 (owner) | Which currency symbol? The docs give none. | **Decided:** ₹ (INR) in one constant, formatted from the decimal string, never through `Number` (decision 62) |
| Q11 | Dark mode? Not asked for. | No |
| Q12 | In what order does `GET /root/users` return users? api.md does not say. | **Decided:** `id` order, oldest first, so root is first (decision 72). Show them in the order received |
| Q13 | Page size fixed at 20, or a choice for the user? | Fixed at 20 |
| Q14 | Does the API accept milliseconds in `date_to` (`23:59:59.999Z`)? api.md says ISO 8601 with a time zone, but not the precision. | **Decided:** yes. The backend test `test_search_accepts_date_to_with_milliseconds` checks it (decision 87) |
| Q15 | api.md has limits for stored fields, but none for the search values `name`, `venue`, `price_min` and `price_max`. | The same limits as the event fields (200 characters; price rules) |
| Q16 (owner) | Thousands grouping for ₹: Western (₹4,500,000.00) or Indian (₹45,00,000.00)? | **Decided:** Indian grouping, as `en-IN` does: ₹99,99,99,999.99 (decision 66) |
| Q17 (owner) | Tailwind version? v3 needs a `tailwind.config` file and hex colours, as section 7 assumes. v4 uses `@theme` and OKLCH colours, so the contrast ratios would need checking again. | **Decided:** v4, with `@theme` and no config file. Check the contrast again with a tool (decision 67) |
| Q18 (owner) | A user whom root makes an admin sees no admin controls until they log in again, because the role comes from login. Accept this, or call `GET /auth/me` on each page change? | **Decided:** accept it. A new role shows after the next login. A demoted admin's 403 shows "You no longer have permission for this action." and calls `GET /auth/me`, as section 5 says (decision 68) |

### Conflicts and gaps in the docs

| ID | Where | Problem | Suggestion |
|---|---|---|---|
| C1 (owner) | FR-EVT-11 against FR-EVT-07 and FR-SRCH-06 | An admin may delete a started event that has no bookings, but list and search return only upcoming events. The UI can never show a started event, so this rule cannot be used from the frontend. | **Decided:** started events are read-only. FR-EVT-11 now forbids deleting them: 409 `EVENT_STARTED` (decision 64, which replaces 63) |
| C2 | test-plan Step 5 note | It says to remove the `Value error, ` prefix "with its own test", but no such test is named in any table. | **Done:** `test_validation_error_message_has_no_value_error_prefix` is in the plan (decision 87) |
| C3 | test-plan Step 3 (moved from Step 5, decision 113), `tests/test_cors.py` | The CORS tests check only the allow-origin header. Step 6 also needs credentials to be allowed (Q9), or the refresh cookie will not be sent. | **Settled by decision 128 (F-314):** the app and `/api` share one origin, so the cookie needs no CORS credentials and no CORS credentials test |
| C4 | FR-UI-06 and the Step 5 test "Book becomes disabled when the event starts while the page is open" | After an event starts it is no longer upcoming, so the next load removes it. The docs do not say whether the card should stay (disabled) or go at once. | Keep it, disabled, until the next load (as designed). Removing it would shift the page under the user. |
| C5 | FR-AUTH-04 against api.md "Tokens" | FR-AUTH-04 says login returns a refresh token. api.md says login returns only the access token until Step 6. requirements.md explains this under Authentication, so it is only a wording issue. | None needed. The Step 5 frontend reads only `access_token` and `user` |
| C6 | api.md Auth table | `POST /auth/logout` is listed as available, but it is built in Step 6. | The Step 5 frontend must not call it (section 3). **Done:** Log out calls it since section 16 (F-329) |
| C7 | think.md decision 20 | Before Step 6, users log in again every 15 minutes, and any open form is lost. Decision 20 says the token should last 60 minutes if the project stops before Step 6. | **Settled:** Step 6 is built, and the token is back to 15 minutes (decision 140). A 401 now refreshes, so no form is lost |
| C8 | test-plan Step 5 "Login form logs in and opens the dashboard" | True for user and admin. Root goes to `/users` instead; a separate root test covers that. | None needed. The test should log in as a user |
| C9 | think.md decision 21 | The root user list will change from a list to a page object later, which breaks this page. | Build `UsersPage` so the list and pages can be added in one change |

### Other assumptions in this design

- Book, Edit, Add seats and Delete are dialogs, not routes (Q2).
- The browser's own language decides date formats. Money is formatted by `money.ts` (Q16).
- Card thresholds such as "Only 5 seats left" at 10 or fewer seats are a design choice, not a requirement.
- Contrast ratios in section 7 are approximate and must be checked with a tool when the theme is built.
- No other UI or date library is used. Only the router (Q1) is added.
