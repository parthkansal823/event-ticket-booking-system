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
- Credentials (the refresh cookie) are not allowed yet. Step 6 adds them (frontend-design C3).

## Tokens

| | Access token | Refresh token |
|---|---|---|
| Purpose | Sent with each API request | Gets a new access token without logging in again |
| Lasts | 15 minutes | 1 day from login |
| Format | JWT signed with HS256, containing `sub` (user ID), `iat` and `exp` | Random value, 256 bits |
| Sent as | `Authorization: Bearer <token>` header | `refresh_token` cookie |
| Frontend storage | Memory only, never `localStorage` | Browser cookie that JavaScript cannot read |
| Database storage | Not stored | SHA-256 hash only |

The refresh token is an extra that the spec does not ask for, so it is built last. Until then, login returns only the access token.

How it works:

1. Login returns an access token and sets the refresh cookie.
2. When a request gets 401 `INVALID_TOKEN`, the frontend calls `/auth/refresh` once and retries the request.
3. Reloading the page clears the access token from memory, so the frontend also calls `/auth/refresh` when it starts.
4. If refresh fails, the user has to log in again. Refreshing does not extend the 1 day.

Cookie settings: `HttpOnly; SameSite=Strict; Path=/api/auth; Max-Age=86400`, plus `Secure` in production. `Secure` is a setting, so that local development and tests work over HTTP.

## Auth

| Method | Path | Access | Body | Success |
|---|---|---|---|---|
| POST | `/auth/register` | public | `{ name, email, password }` | 201 user, always with role `user`. Any other field, such as `role`, gets 422 |
| POST | `/auth/login` | public | `{ email, password }` | 200 `{ access_token, user }` and sets the refresh cookie |
| POST | `/auth/refresh` | refresh cookie | - | 200 `{ access_token }` |
| POST | `/auth/logout` | public | - | 204, deletes the refresh token and clears the cookie |
| GET | `/auth/me` | any role | - | 200 user |

- Login checks only the email and password, not the register rules. A wrong password, an unknown email, or a value that register would reject (such as a password over 72 bytes) all get the same 401 `INVALID_CREDENTIALS`. A missing field or a body that is not JSON gets 422, as on every endpoint.
- Logout returns 204 even if the cookie is missing or expired.
- A user has one session at a time. Logging in on another device replaces the refresh token, so the first device has to log in again once its access token expires.
- After logout, an access token that was already issued still works until it expires, at most 15 minutes later. The frontend discards it immediately.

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
- Adding seats that would make `seats_available` more than 100000 gets 409 `SEATS_LIMIT_EXCEEDED`, and the seats do not change.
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

## Bookings

| Method | Path | Access | Body / Query | Success |
|---|---|---|---|---|
| POST | `/events/{id}/book` | member | `{ tickets }` | 201 booking |
| GET | `/bookings/me` | member | `limit, offset`, both optional | 200 page of my bookings, newest first |
| POST | `/bookings/{id}/cancel` | member, own booking only | - | 200 booking |

- `limit` and `offset` follow the same rules as for events. The order is fixed, so there is no `sort`.
- Bookings are ordered by `booked_at`, then `id`, both newest first.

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
| `seats` in add-seats | 1 to 100000, and the new total at most 100000 | Business rule. A total over 100000 gets 409 `SEATS_LIMIT_EXCEEDED` |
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
| 409 | `SEATS_LIMIT_EXCEEDED` | Adding seats would make `seats_available` more than 100000 |
| 409 | `ALREADY_CANCELLED` | Booking is already cancelled |
| 409 | `EVENT_HAS_BOOKINGS` | Deleting an event that has any booking, even a cancelled one |
| 409 | `ROOT_ROLE_LOCKED` | Trying to change root's role |
| 422 | `VALIDATION_ERROR` | Invalid input: missing fields, extra fields in any request body (such as `seats_available` when updating an event), a new role other than `admin` or `user`, unknown category, a value over its [limit](#limits), a `starts_at` that is not in the future, or `tickets` of `0`, `-1`, `2.5` or `"2"` |
| Any other 4xx | `HTTP_ERROR` | Any other error the web framework gives, with its own status. Not expected from the app's own endpoints |
| 500 | `INTERNAL_ERROR` | An error the API did not expect. The response never contains a traceback or other details |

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
- `seats_available` is never more than 100000.
- Only the owner can cancel a booking.
- An event with any booking cannot be deleted.
