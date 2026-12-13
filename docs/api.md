# API

Base URL: `http://localhost:8000/api`

## Roles

The roles `user`, `admin` and `root`, and what each can do, are listed in [requirements.md](requirements.md#roles).

In the tables below, **Access** means:

| Access | Who is allowed |
|---|---|
| public | Anyone, no token needed |
| any role | Anyone logged in, including root |
| member | The `user` and `admin` roles |
| admin | admin only |
| root | root only |

Anyone else who is logged in gets 403.

## Browser access (CORS)

- The API accepts browser requests only from the frontend address set in `FRONTEND_ORIGIN` (NFR-SEC-05). The app does not start without it.
- A preflight `OPTIONS` request from that address gets 200, for the methods `GET`, `POST`, `PUT`, `PATCH` and `DELETE` and the headers `Authorization` and `Content-Type`. It never gets the 405 error body.
- Other addresses get no `Access-Control-Allow-Origin` header, so the browser blocks the response.
- Credentials are not allowed, and the refresh cookie does not need them: the frontend reaches the API on its own origin (next point), and a same-origin `fetch` sends cookies by default (decision 139).
- In the deployed app and in local development the frontend calls the API as `/api` on its own address: Vercel rewrites `/api/*` to Render, and the Vite dev server proxies it (decision 128). The browser then sees one origin, so these CORS rules do not come into play there.

## Tokens

| | Access token | Refresh token |
|---|---|---|
| Purpose | Sent with each API request | Gets a new access token without logging in again |
| Lasts | 60 minutes; 15 once the frontend refreshes on a 401 (decisions 127, 139) | 1 day from login |
| Format | JWT signed with HS256, containing `sub` (user ID), `iat` and `exp` | Random value, 256 bits |
| Sent as | `Authorization: Bearer <token>` header | `refresh_token` cookie |
| Frontend storage | Memory only, never `localStorage` | Browser cookie that JavaScript cannot read |
| Database storage | Not stored | SHA-256 hash only |

The refresh token is an extra that the spec does not ask for, so it was built last, in Step 6 (decision 139). The backend part is done; the frontend's use of it (refresh on a 401 and at start) is still to come.

How it works:

1. Login returns an access token and sets the refresh cookie.
2. When a request gets 401 `INVALID_TOKEN`, the frontend calls `/auth/refresh` once and retries the request.
3. Reloading the page clears the access token from memory, so the frontend also calls `/auth/refresh` when it starts.
4. If refresh fails, the user has to log in again. Refreshing does not extend the 1 day.

Cookie settings: `HttpOnly; SameSite=Strict; Path=/api/auth; Max-Age=86400`, plus `Secure` unless the `COOKIE_SECURE` setting is exactly `false`. Local development, Docker Compose and the tests set `false`, as they run over HTTP; a missing or mistyped value gives `Secure`.

The login and refresh answers carry `Cache-Control: no-store`, so no cache keeps a token: in production they pass through Vercel's CDN.

One session per user is kept by the database (`UNIQUE(user_id)` on `refresh_tokens`), so two logins at the same moment still leave one refresh token.

## About the examples

- Every request with a body uses `Content-Type: application/json`.
- Every protected request sends `Authorization: Bearer <access_token>`. The examples write it as `Authorization: Bearer eyJ...`.
- IDs, times and tokens in the examples are made up. Code and tests rely only on `code`. Error `message` texts are for people and may change, but the examples show the texts the API sends today.
- The frontend never reads `message` to decide anything. It shows its own text for each code, and adds the server's `message` only for `VALIDATION_ERROR` (which field failed) and `NOT_ENOUGH_SEATS` (how many seats are left), as frontend-design.md says.

## Health

| Method | Path | Access | Body | Success |
|---|---|---|---|---|
| GET | `/health` | public | - | 200 `{ "status": "ok" }` |
| HEAD | `/health` | public | - | 200, no body |

- For keep-alive pings after deploy and the CI readiness check (NFR-OPS-01).
- It never touches the database, so it is cheap to call often. It shows the server is running, not that the database is reachable.
- `HEAD` is for uptime monitors such as UptimeRobot, which send `HEAD`. It is the only path that takes `HEAD`, so a 405 there has `Allow: GET, HEAD`.

```http
GET /api/health
```
`200 OK`
```json
{ "status": "ok" }
```

## Auth

| Method | Path | Access | Body | Success |
|---|---|---|---|---|
| POST | `/auth/register` | public | `{ name, email, password }` | 201 user, always with role `user`. Any other field, such as `role`, gets 422 |
| POST | `/auth/login` | public | `{ email, password }` | 200 `{ access_token, user }`, sets the refresh cookie, `Cache-Control: no-store` |
| POST | `/auth/refresh` | refresh cookie | - | 200 `{ access_token }`, `Cache-Control: no-store`. The cookie and its day stay as they are |
| POST | `/auth/logout` | public | - | 204, deletes the refresh token and clears the cookie |
| GET | `/auth/me` | any role | - | 200 user |

- Login checks only the email and password, not the register rules. A wrong password, an unknown email, or a value that register would reject (such as a password over 72 bytes) all get the same 401 `INVALID_CREDENTIALS`. A missing field or a body that is not JSON gets 422, as on every endpoint.
- Logout returns 204 even if the cookie is missing or expired.
- A user has one session at a time. Logging in on another device replaces the refresh token, so the first device has to log in again once its access token expires.
- After logout, an access token that was already issued still works until it expires, at most 60 minutes later (15 once the frontend refreshes on a 401). The frontend discards it immediately.

### Examples

**Register**

```http
POST /api/auth/register
```
```json
{ "name": "  Asha ", "email": "Asha@Example.com", "password": "secret123" }
```
`201 Created`
```json
{ "id": 2, "name": "Asha", "email": "asha@example.com", "role": "user" }
```
The email is saved in lowercase and the name without spaces at both ends.

`409 Conflict`, email already used (in any letter case):
```json
{ "error": { "code": "EMAIL_ALREADY_REGISTERED", "message": "This email is already registered." } }
```

`422 Unprocessable Entity`, for example a short password or an extra field:
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "password: String should have at least 8 characters" } }
```

**Login**

```http
POST /api/auth/login
```
```json
{ "email": "asha@example.com", "password": "secret123" }
```
`200 OK`, with the headers
```http
Set-Cookie: refresh_token=...; HttpOnly; Max-Age=86400; Path=/api/auth; SameSite=strict; Secure
Cache-Control: no-store
```
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": { "id": 2, "name": "Asha", "email": "asha@example.com", "role": "user" }
}
```
`401 Unauthorized`, wrong email or wrong password (same answer for both):
```json
{ "error": { "code": "INVALID_CREDENTIALS", "message": "Email or password is incorrect." } }
```

**Refresh**

```http
POST /api/auth/refresh
Cookie: refresh_token=...
```
`200 OK`
```json
{ "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." }
```
`401 Unauthorized`
```json
{ "error": { "code": "INVALID_REFRESH_TOKEN", "message": "Please log in again." } }
```

**Logout**

```http
POST /api/auth/logout
Cookie: refresh_token=...
```
`204 No Content`, no body. The row is deleted and the cookie cleared with `Set-Cookie: refresh_token=""; Max-Age=0; Path=/api/auth; ...`. Without a cookie, or for a token already gone, the answer is the same.

**Current user**

```http
GET /api/auth/me
Authorization: Bearer eyJ...
```
`200 OK`
```json
{ "id": 2, "name": "Asha", "email": "asha@example.com", "role": "user" }
```
`401 Unauthorized`, token missing, invalid or expired. The response also has `WWW-Authenticate: Bearer`.
```json
{ "error": { "code": "INVALID_TOKEN", "message": "Log in again." } }
```

## Root

Root's endpoints have their own path, `/root`, separate from the rest of the API.

| Method | Path | Access | Body | Success |
|---|---|---|---|---|
| GET | `/root/users` | root | - | 200 list of users |
| PATCH | `/root/users/{id}/role` | root | `{ role }`, either `admin` or `user` | 200 user |

- Every request is checked for the root role: no valid token gets 401, and any other role gets 403.
- The frontend shows the user management page only when root is logged in.
- Root logs in through the same `/auth/login` as everyone else.
- `GET /root/users` returns users in `id` order, oldest first, so root is always first.

### Examples

**List users**

```http
GET /api/root/users
Authorization: Bearer eyJ...
```
`200 OK`
```json
[
  { "id": 1, "name": "Root", "email": "root@example.com", "role": "root" },
  { "id": 2, "name": "Asha", "email": "asha@example.com", "role": "user" },
  { "id": 3, "name": "Ravi", "email": "ravi@example.com", "role": "admin" }
]
```
`403 Forbidden`, a user or admin calls it:
```json
{ "error": { "code": "FORBIDDEN", "message": "You do not have permission for this action." } }
```

**Change a role**

```http
PATCH /api/root/users/2/role
Authorization: Bearer eyJ...
```
```json
{ "role": "admin" }
```
`200 OK`
```json
{ "id": 2, "name": "Asha", "email": "asha@example.com", "role": "admin" }
```
`409 Conflict`, the target is root:
```json
{ "error": { "code": "ROOT_ROLE_LOCKED", "message": "Root's role cannot be changed." } }
```
`422 Unprocessable Entity`, a role other than `admin` or `user` (such as `"root"` or `"Admin"`):
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "role: Input should be 'admin' or 'user'" } }
```
`404 Not Found`, no user with that ID:
```json
{ "error": { "code": "NOT_FOUND", "message": "Not found." } }
```

## Events

| Method | Path | Access | Body / Query | Success |
|---|---|---|---|---|
| POST | `/events` | admin | `{ code, name, venue, category, starts_at, price, seats_available }` | 201 event |
| GET | `/events` | member | `sort, limit, offset`, all optional | 200 page of upcoming events |
| GET | `/events/search` | member | `name, venue, category, date_from, date_to, price_min, price_max, sort, limit, offset`, all optional | 200 page of upcoming events that match |
| PUT | `/events/{id}` | admin | same as create, without `seats_available`. Sending it gets 422 | 200 event |
| DELETE | `/events/{id}` | admin | - | 204 |
| POST | `/events/{id}/add-seats` | admin | `{ seats }` | 200 event |

- `starts_at` must be in the future when an event is added or updated. A past or current time gets 422 `VALIDATION_ERROR`.
- An event that has started cannot be updated, deleted or given more seats: 409 `EVENT_STARTED`.
- Adding seats gets 409 `SEATS_LIMIT_EXCEEDED`, and the seats do not change, if `seats_available` plus the tickets of confirmed bookings would be more than 100000. Booked tickets count, because cancelling gives them back.
- Search filters are combined: an event must match all of them.
- `name` and `venue` match any part of the text, ignoring upper and lower case. `%`, `_` and `\` are matched as plain characters. Spaces at both ends are removed, and an empty `name` or `venue` is no filter.
- `date_from` and `date_to` must have a time zone. A date-time without one gets 422.
- `name` and `venue` can have at most 200 characters after trimming, like an event's name and venue. Longer text gets 422.
- `price_min` and `price_max` follow the event price rules: 0 to 99999999.99, with at most two decimals. Anything else gets 422.
- Date and price ranges include both ends.
- `limit` is 1 to 100, default 20. `offset` is 0 or more, default 0. Anything else gets 422, including an empty value.
- `sort` is `starts_at` (soonest first, the default), `-starts_at` (latest first), `price` (cheapest first) or `-price` (most expensive first). Anything else gets 422.
- Events that tie are ordered by `id`, so each event appears on only one page.
- An `offset` at or past `total` returns 200 with empty `items`, however high it is.
- Search filters apply to every page and to `total`.

### Examples

**Add an event**

```http
POST /api/events
Authorization: Bearer eyJ...
```
```json
{
  "code": "rock-01",
  "name": "Rock Night",
  "venue": "City Arena",
  "category": "concert",
  "starts_at": "2027-01-15T19:00:00+05:30",
  "price": "4500.00",
  "seats_available": 120
}
```
`201 Created`
```json
{
  "id": 7,
  "code": "ROCK-01",
  "name": "Rock Night",
  "venue": "City Arena",
  "category": "concert",
  "starts_at": "2027-01-15T13:30:00Z",
  "price": "4500.00",
  "seats_available": 120
}
```
The code is saved in capitals, and `starts_at` comes back in UTC.

`409 Conflict`, another event has this code (in any letter case):
```json
{ "error": { "code": "EVENT_CODE_TAKEN", "message": "Another event uses this code." } }
```
`422 Unprocessable Entity`, for example a start time in the past:
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "starts_at: must be in the future" } }
```

**List upcoming events**

```http
GET /api/events?sort=price&limit=2&offset=0
Authorization: Bearer eyJ...
```
`200 OK`
```json
{
  "items": [
    {
      "id": 9,
      "code": "TALK-01",
      "name": "Tech Talk",
      "venue": "Town Hall",
      "category": "conference",
      "starts_at": "2027-02-01T04:30:00Z",
      "price": "0.00",
      "seats_available": 300
    },
    {
      "id": 7,
      "code": "ROCK-01",
      "name": "Rock Night",
      "venue": "City Arena",
      "category": "concert",
      "starts_at": "2027-01-15T13:30:00Z",
      "price": "4500.00",
      "seats_available": 120
    }
  ],
  "total": 5,
  "limit": 2,
  "offset": 0
}
```
An offset at or past the total:
```json
{ "items": [], "total": 5, "limit": 2, "offset": 40 }
```

**Search**

```http
GET /api/events/search?name=rock&category=concert&date_from=2027-01-01T00:00:00%2B05:30&date_to=2027-01-31T23:59:59.999%2B05:30&price_max=5000&limit=20&offset=0
Authorization: Bearer eyJ...
```
The `+` of a time zone is written `%2B` in a URL. A bare `+` would be read as a space.

`200 OK`: the same page shape as the list, with only the matching events.
```json
{
  "items": [
    {
      "id": 7,
      "code": "ROCK-01",
      "name": "Rock Night",
      "venue": "City Arena",
      "category": "concert",
      "starts_at": "2027-01-15T13:30:00Z",
      "price": "4500.00",
      "seats_available": 120
    }
  ],
  "total": 1,
  "limit": 20,
  "offset": 0
}
```
No match gives an empty page, not an error:
```json
{ "items": [], "total": 0, "limit": 20, "offset": 0 }
```
`422 Unprocessable Entity`, for example a reversed range:
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "query: price_min must not be after price_max" } }
```

**Update an event**

```http
PUT /api/events/7
Authorization: Bearer eyJ...
```
```json
{
  "code": "ROCK-01",
  "name": "Rock Night Live",
  "venue": "City Arena",
  "category": "concert",
  "starts_at": "2027-01-15T19:30:00+05:30",
  "price": "5000.00"
}
```
`200 OK`
```json
{
  "id": 7,
  "code": "ROCK-01",
  "name": "Rock Night Live",
  "venue": "City Arena",
  "category": "concert",
  "starts_at": "2027-01-15T14:00:00Z",
  "price": "5000.00",
  "seats_available": 120
}
```
Existing bookings keep their old total price.

`409 Conflict`, the event has started:
```json
{ "error": { "code": "EVENT_STARTED", "message": "This event has already started." } }
```
`422 Unprocessable Entity`, the body has `seats_available`:
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "seats_available: Extra inputs are not permitted" } }
```

**Delete an event**

```http
DELETE /api/events/7
Authorization: Bearer eyJ...
```
`204 No Content`, no body.

`409 Conflict`, the event has a booking, even a cancelled one:
```json
{ "error": { "code": "EVENT_HAS_BOOKINGS", "message": "This event has bookings and cannot be deleted." } }
```

**Add seats**

```http
POST /api/events/7/add-seats
Authorization: Bearer eyJ...
```
```json
{ "seats": 30 }
```
`200 OK`: the updated event.
```json
{
  "id": 7,
  "code": "ROCK-01",
  "name": "Rock Night",
  "venue": "City Arena",
  "category": "concert",
  "starts_at": "2027-01-15T13:30:00Z",
  "price": "4500.00",
  "seats_available": 150
}
```
`409 Conflict`, the seats plus the confirmed tickets would be over 100000:
```json
{ "error": { "code": "SEATS_LIMIT_EXCEEDED", "message": "An event cannot have more than 100000 seats." } }
```

## Bookings

| Method | Path | Access | Body / Query | Success |
|---|---|---|---|---|
| POST | `/events/{id}/book` | member | `{ tickets }` | 201 booking |
| GET | `/bookings/me` | member | `limit, offset`, both optional | 200 page of my bookings, newest first |
| POST | `/bookings/{id}/cancel` | member, own booking only | - | 200 booking |

- `limit` and `offset` follow the same rules as for events. The order is fixed, so there is no `sort`.
- Bookings are ordered by `booked_at`, then `id`, both newest first.

### Examples

**Book tickets**

```http
POST /api/events/7/book
Authorization: Bearer eyJ...
```
```json
{ "tickets": 2 }
```
`201 Created`
```json
{
  "id": 42,
  "event": {
    "id": 7,
    "code": "ROCK-01",
    "name": "Rock Night",
    "venue": "City Arena",
    "starts_at": "2027-01-15T13:30:00Z"
  },
  "tickets": 2,
  "total_price": "9000.00",
  "status": "confirmed",
  "booked_at": "2026-12-11T06:30:00Z"
}
```
The event's `seats_available` goes down by 2.

`409 Conflict`, not enough seats:
```json
{ "error": { "code": "NOT_ENOUGH_SEATS", "message": "Only 1 seat is available." } }
```
`409 Conflict`, the event has started:
```json
{ "error": { "code": "EVENT_STARTED", "message": "This event has already started." } }
```
`422 Unprocessable Entity`, `tickets` is `0` or `-1`:
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "tickets: Input should be greater than or equal to 1" } }
```
`2.5` or `"2"` get the same code with "tickets: Input should be a valid integer", and a missing `tickets` gets "tickets: Field required".

**My bookings**

```http
GET /api/bookings/me?limit=20&offset=0
Authorization: Bearer eyJ...
```
`200 OK`: the booking made above, now cancelled, and a newer one.
```json
{
  "items": [
    {
      "id": 43,
      "event": {
        "id": 9,
        "code": "TALK-01",
        "name": "Tech Talk",
        "venue": "Town Hall",
        "starts_at": "2027-02-01T04:30:00Z"
      },
      "tickets": 1,
      "total_price": "0.00",
      "status": "confirmed",
      "booked_at": "2026-12-12T09:15:00Z"
    },
    {
      "id": 42,
      "event": {
        "id": 7,
        "code": "ROCK-01",
        "name": "Rock Night",
        "venue": "City Arena",
        "starts_at": "2027-01-15T13:30:00Z"
      },
      "tickets": 2,
      "total_price": "9000.00",
      "status": "cancelled",
      "booked_at": "2026-12-11T06:30:00Z"
    }
  ],
  "total": 2,
  "limit": 20,
  "offset": 0
}
```

**Cancel a booking**

```http
POST /api/bookings/42/cancel
Authorization: Bearer eyJ...
```
`200 OK`: the booking, now cancelled. Its tickets go back to the event's seats.
```json
{
  "id": 42,
  "event": {
    "id": 7,
    "code": "ROCK-01",
    "name": "Rock Night",
    "venue": "City Arena",
    "starts_at": "2027-01-15T13:30:00Z"
  },
  "tickets": 2,
  "total_price": "9000.00",
  "status": "cancelled",
  "booked_at": "2026-12-11T06:30:00Z"
}
```
`404 Not Found`, the booking does not exist or belongs to someone else (even for an admin):
```json
{ "error": { "code": "NOT_FOUND", "message": "Not found." } }
```
`409 Conflict`, already cancelled:
```json
{ "error": { "code": "ALREADY_CANCELLED", "message": "This booking is already cancelled." } }
```
`409 Conflict`, the event has started:
```json
{ "error": { "code": "EVENT_STARTED", "message": "This event has already started." } }
```

## Response objects

**User**

```json
{ "id": 1, "name": "Asha", "email": "asha@example.com", "role": "user" }
```

**Event**

```json
{
  "id": 7,
  "code": "ROCK-01",
  "name": "Rock Night",
  "venue": "City Arena",
  "category": "concert",
  "starts_at": "2027-01-15T13:30:00Z",
  "price": "4500.00",
  "seats_available": 120
}
```

**Page**: returned by the event list, event search and My Bookings. `items` holds events or bookings, and `total` counts all that match, not only those on this page.

```json
{ "items": [ { "id": 7, "code": "ROCK-01", "...": "..." } ], "total": 45, "limit": 20, "offset": 0 }
```

**Booking**: includes the event details that My Bookings needs.

```json
{
  "id": 42,
  "event": {
    "id": 7,
    "code": "ROCK-01",
    "name": "Rock Night",
    "venue": "City Arena",
    "starts_at": "2027-01-15T13:30:00Z"
  },
  "tickets": 2,
  "total_price": "9000.00",
  "status": "confirmed",
  "booked_at": "2026-12-11T06:30:00Z"
}
```

## Formats

- **Money:** a decimal string with two places, such as `"4500.00"`.
- **Date-times:** ISO 8601 with a time zone, including `date_from` and `date_to`. Responses are always in UTC, ending in `Z`.
- **Roles, categories and statuses:** lowercase.
- **Categories:** `concert`, `conference`, `sports`, `theatre`, `other`.

## Limits

Every value that is stored is checked before it reaches the database, so a value that is too large gets 422 `VALIDATION_ERROR` instead of a server error.

| Field | Limit | Why |
|---|---|---|
| User `name` | 1 to 100 characters, after removing spaces at both ends | `VARCHAR(100)` |
| `email` | A valid address of at most 254 characters | Email standard, and fits `VARCHAR(255)` |
| `password` | 8 characters to 72 bytes | bcrypt uses only 72 bytes |
| Event `code` | 1 to 50 characters, after removing spaces at both ends | `VARCHAR(50)` |
| Event `name`, `venue` | 1 to 200 characters, after removing spaces at both ends | `VARCHAR(200)` |
| `price` | 0 to 99999999.99, at most two decimal places | `NUMERIC(10,2)` |
| `seats_available` when adding an event | 0 to 100000 | Business rule |
| `seats` in add-seats | 1 to 100000, and the new seats available plus confirmed tickets at most 100000 | Business rule. Over that gets 409 `SEATS_LIMIT_EXCEEDED` |
| `tickets` | 1 to 100000 | Business rule |

100000 is a business rule, not a database limit. `INTEGER` could hold more.

## Errors

Every error has the same shape, including validation errors:

```json
{ "error": { "code": "NOT_ENOUGH_SEATS", "message": "Only 3 seats are available." } }
```

Tests and the frontend should use `code`. `message` is for people and may change.

| Status | Code | When |
|---|---|---|
| 401 | `INVALID_CREDENTIALS` | Wrong email or password. The response does not say which. |
| 401 | `INVALID_TOKEN` | Access token missing, invalid or expired. The response also has the header `WWW-Authenticate: Bearer` |
| 401 | `INVALID_REFRESH_TOKEN` | Refresh cookie missing, unknown or expired |
| 403 | `FORBIDDEN` | Role not allowed, such as root opening events or an admin listing users |
| 404 | `NOT_FOUND` | Event, booking or user does not exist. Also someone else's booking, even for an admin, so other people's booking IDs cannot be probed. Also a path the API does not have |
| 405 | `METHOD_NOT_ALLOWED` | The path exists but not with this method, such as `DELETE /api/events` |
| 409 | `EMAIL_ALREADY_REGISTERED` | Email already registered |
| 409 | `EVENT_CODE_TAKEN` | Another event uses this code |
| 409 | `NOT_ENOUGH_SEATS` | More tickets requested than seats available. The message gives the seats left: "Only 3 seats are available.", "Only 1 seat is available." or "No seats are left." |
| 409 | `EVENT_STARTED` | Booking, cancelling, updating or deleting the event, or adding seats, after the event has started |
| 409 | `SEATS_LIMIT_EXCEEDED` | Adding seats would make `seats_available` plus the tickets of confirmed bookings more than 100000 |
| 409 | `ALREADY_CANCELLED` | Booking is already cancelled |
| 409 | `EVENT_HAS_BOOKINGS` | Deleting an event that has any booking, even a cancelled one |
| 409 | `ROOT_ROLE_LOCKED` | Trying to change root's role |
| 422 | `VALIDATION_ERROR` | Invalid input: missing fields, extra fields in any request body (such as `seats_available` when updating an event), a new role other than `admin` or `user`, unknown category, a value over its [limit](#limits), a `starts_at` that is not in the future, or `tickets` of `0`, `-1`, `2.5` or `"2"` |
| Any other 4xx | `HTTP_ERROR` | Any other error the web framework gives, with its own status. Not expected from the app's own endpoints |
| 500 | `INTERNAL_ERROR` | An error the API did not expect. The response never contains a traceback or other details |

### Error examples for every endpoint

`401 Unauthorized`, no or bad token (header `WWW-Authenticate: Bearer`):
```json
{ "error": { "code": "INVALID_TOKEN", "message": "Log in again." } }
```
`403 Forbidden`, logged in but the role is not allowed:
```json
{ "error": { "code": "FORBIDDEN", "message": "You do not have permission for this action." } }
```
`404 Not Found`, unknown ID or a path the API does not have:
```json
{ "error": { "code": "NOT_FOUND", "message": "Not found." } }
```
`405 Method Not Allowed`, for example `DELETE /api/events` (header `Allow: GET, POST`):
```json
{ "error": { "code": "METHOD_NOT_ALLOWED", "message": "This path does not accept this method." } }
```
`422 Unprocessable Entity`, several problems are joined with `; `:
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "name: String should have at least 1 character; password: String should have at least 8 characters" } }
```
Other 4xx from the web framework:
```json
{ "error": { "code": "HTTP_ERROR", "message": "The request could not be handled." } }
```
`500 Internal Server Error`:
```json
{ "error": { "code": "INTERNAL_ERROR", "message": "Something went wrong on the server." } }
```

### Which error comes first

If several errors apply, the API returns the first one in this order:

- **All endpoints:** 401, then 403 for role, then 422, then 404.
- **Book:** `EVENT_STARTED`, then `NOT_ENOUGH_SEATS`.
- **Cancel:** 404 for an unknown booking or someone else's, then `ALREADY_CANCELLED`, then `EVENT_STARTED`.
- **Update event:** `EVENT_STARTED`, then `EVENT_CODE_TAKEN`.
- **Delete event:** `EVENT_STARTED`, then `EVENT_HAS_BOOKINGS`.
- **Add seats:** `EVENT_STARTED`, then `SEATS_LIMIT_EXCEEDED`.

## Rules

- Root is created by a seed script, never through the API.
- Root cannot view, manage or book events. It only manages users.
- Tickets must be a whole number, at least 1 and no more than the seats available.
- Events that have started cannot be booked, updated, deleted or given more seats, and their bookings cannot be cancelled.
- `seats_available` plus the tickets of confirmed bookings is never more than 100000, so `seats_available` alone never is either, even after a cancellation.
- Only the owner can cancel a booking.
- An event with any booking cannot be deleted.
