# API
Roles: 
 - user: View/Search event, book, view and cancel
 - admin: 
 - root
Base URL: `http://localhost:8000/api`
Auth: `Authorization: Bearer <token>` JWT(256) -- Refresh Token (1 day expire token)
- Session Token: 15min expire time
Errors: `{ "error": { "code": "...", "message": "..." } }`

## Auth
| Method | Path | Access | Body | Success |
|---|---|---|---|---|
| POST | `/auth/register` | public | `{ name, email, password }` | 201 user (role USER) |
| POST | `/auth/login` | public | `{ email, password }` | 200 `{ access_token, user }` |
| GET | `/auth/me` | user | - | 200 user |

## Events
| Method | Path | Access | Body / Query | Success |
|---|---|---|---|---|
| POST | `/events` | admin | `{ code, name, venue, category, starts_at, price, seats_available }` | 201 event |
| GET | `/events` | user | - | 200 upcoming events |
| GET | `/events/search` | user | `name, venue, category, date_from, date_to, price_min, price_max` | 200 events |
| PUT | `/events/{id}` | admin | same as create, without seats | 200 event |
| DELETE | `/events/{id}` | admin | - | 204 |
| POST | `/events/{id}/add-seats` | admin | `{ seats }` | 200 event |

## Bookings
| Method | Path | Access | Body | Success |
|---|---|---|---|---|
| POST | `/events/{id}/book` | user | `{ tickets }` | 201 booking |
| GET | `/bookings/me` | user | - | 200 my bookings |
| POST | `/bookings/{id}/cancel` | owner only | - | 200 booking |

## Bonus (after core)
| Method | Path | Access | Body | Success |
|---|---|---|---|---|
| POST | `/events/{id}/refund` | admin | - | 200 |
| PATCH | `/users/{id}/role` | root | `{ role }` | 200 user |

## Status codes
- 400: business rule broken (not enough seats, event started, past date)
- 401: no/invalid token, wrong login
- 403: not admin / not your booking
- 404: not found
- 409: duplicate email or event code, already cancelled, event has confirmed bookings
- 422: invalid input (tickets 0, -1, 2.5, "2", missing fields)

## Rules
- Roles: USER, ADMIN, ROOT. ROOT is created by a seed script.
- Tickets: whole number ≥ 1 and ≤ seats available.
- Past events can't be booked. Bookings can't be cancelled after the event starts.
- Only the owner can cancel a booking (admins too get 403).
- Delete is blocked (409) while the event has confirmed bookings.
- Money as decimal string (`"4500.00"`), dates in UTC.