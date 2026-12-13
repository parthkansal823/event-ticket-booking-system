# Database Design

PostgreSQL, four tables: `users`, `refresh_tokens`, `events` and `bookings`. Requirements come from [spec.md](spec.md).

```mermaid
erDiagram
    users ||--o{ refresh_tokens : has
    users ||--o{ bookings : makes
    events ||--o{ bookings : has

    users {
        bigint id PK
        varchar name
        varchar email UK
        varchar password_hash
        varchar role
        timestamptz created_at
    }
    refresh_tokens {
        bigint id PK
        bigint user_id FK
        char token_hash UK
        timestamptz expires_at
        timestamptz created_at
    }
    events {
        bigint id PK
        varchar code UK
        varchar name
        varchar venue
        varchar category
        timestamptz starts_at
        numeric price
        integer seats_available
        timestamptz created_at
    }
    bookings {
        bigint id PK
        bigint user_id FK
        bigint event_id FK
        integer tickets
        numeric total_price
        varchar status
        timestamptz booked_at
    }
```

## Conventions

- Every column is `NOT NULL`.
- IDs are `BIGINT GENERATED ALWAYS AS IDENTITY`.
- Times are `TIMESTAMPTZ`, so "has this event started?" does not depend on the server's time zone.
- PostgreSQL returns a `TIMESTAMPTZ` in the time zone of the connection, which depends on the server's settings. The API converts every date-time to UTC when it builds a response, so responses do not depend on it.
- Money is `NUMERIC`, never float, so totals are exact.
- The API checks every column limit before saving, such as the length of a `VARCHAR` or the size of a `NUMERIC`, and returns 422 if a value does not fit. A value that is too large never reaches the database as a server error. The limits are listed in [api.md](api.md#limits).
- Fixed sets of values (`role`, `category`, `status`) are `VARCHAR` with a `CHECK`. These are easier to change in a migration than a PostgreSQL enum type.
- Constraints and indexes get predictable names from a naming convention on the SQLAlchemy `Base`, so a migration can refer to them by name:

| Type | Name | Example |
|---|---|---|
| Primary key | `pk_<table>` | `pk_users` |
| Unique | `uq_<table>_<first column>` | `uq_users_email` |
| Foreign key | `fk_<table>_<first column>_<referred table>` | `fk_bookings_user_id_users` |
| Check | `ck_<table>_<name>`; every check must be given a name | `ck_bookings_tickets_positive` |
| Index | `ix_<table>_<first column>` | `ix_bookings_event_id` |
| Partial unique index | `uq_<table>_<what it allows>`, given by hand, because it is a uniqueness rule and the index convention would name it `ix_` | `uq_users_one_root` |

## Tables

### users

| Column | Type | Rules |
|---|---|---|
| id | BIGINT | Primary key |
| name | VARCHAR(100) | |
| email | VARCHAR(255) | Unique, must be lowercase |
| password_hash | VARCHAR(255) | bcrypt hash, never the password itself |
| role | VARCHAR(10) | `root`, `admin` or `user`; default `user` |
| created_at | TIMESTAMPTZ | Default `now()` |

- The application lowercases emails before saving, so `A@x.com` and `a@x.com` cannot both register.
- A partial unique index, `uq_users_one_root`, on `role WHERE role = 'root'` allows only one root account.

### refresh_tokens

One row for each logged-in user. It lets a user stay logged in for a day while access tokens last 60 minutes, 15 once the frontend refreshes (decision 139).

| Column | Type | Rules |
|---|---|---|
| id | BIGINT | Primary key |
| user_id | BIGINT | References `users(id)`, `ON DELETE CASCADE`. Unique: one session per user (FR-AUTH-11) |
| token_hash | CHAR(64) | Unique, SHA-256 hash of the token in hex |
| expires_at | TIMESTAMPTZ | 1 day after login |
| created_at | TIMESTAMPTZ | Default `now()` |

- Only the hash is stored, so someone who reads the database cannot use the tokens. A fast hash is enough because the token is a long random value, unlike a password.
- The database keeps one session per user: login replaces the row with one `INSERT ... ON CONFLICT (user_id) DO UPDATE`, so two logins at the same moment cannot leave two rows (decision 139).
- **Several devices later:** a new migration drops the `UNIQUE` on `user_id` and adds a plain index in its place, and login then inserts a row instead of replacing it.
- Logging in deletes the user's earlier row and adds a new one, so a user has one session at a time and the table does not keep growing. Logging out deletes the row.
- `user_id` is not unique, so several devices can be supported later without changing the table.
- Access tokens are not stored. The server checks their signature and expiry.

### events

| Column | Type | Rules |
|---|---|---|
| id | BIGINT | Primary key |
| code | VARCHAR(50) | Unique, must be uppercase |
| name | VARCHAR(200) | |
| venue | VARCHAR(200) | |
| category | VARCHAR(20) | `concert`, `conference`, `sports`, `theatre` or `other` |
| starts_at | TIMESTAMPTZ | Event date and time |
| price | NUMERIC(10,2) | Price per ticket, at least 0 |
| seats_available | INTEGER | 0 to 100000 |
| created_at | TIMESTAMPTZ | Default `now()` |

- The application uppercases codes before saving, so `abc1` and `ABC1` count as the same code.
- A price of 0 is allowed, for free events.
- Only the seats still available are stored, as the spec asks. Total capacity is not stored.
- The maximum of 100000 seats is a business rule checked by the application, not a database limit.

### bookings

| Column | Type | Rules |
|---|---|---|
| id | BIGINT | Primary key |
| user_id | BIGINT | References `users(id)`, `ON DELETE RESTRICT` |
| event_id | BIGINT | References `events(id)`, `ON DELETE RESTRICT` |
| tickets | INTEGER | 1 to 100000 |
| total_price | NUMERIC(20,2) | At least 0 |
| status | VARCHAR(10) | `confirmed` or `cancelled`; default `confirmed` |
| booked_at | TIMESTAMPTZ | Default `now()` |

- `total_price` is the event's price at the time of booking multiplied by `tickets`. It is never recalculated, so later price changes do not affect existing bookings.
- Cancelling changes `status`. The row is never deleted.
- A user can book the same event more than once. Each booking is a separate row.

## Indexes

Primary keys and unique columns are indexed automatically. The others are:

| Index | Used for |
|---|---|
| `uq_users_one_root`: `users(role) WHERE role = 'root'`, unique | Allowing only one root |
| `uq_refresh_tokens_user_id`: `refresh_tokens(user_id)`, unique | Replacing a user's earlier token at login, and keeping one per user |
| `ix_events_starts_at`: `events(starts_at, id)` | Listing upcoming events in page order and searching by date range |
| `ix_events_name`: `events(name)`, trigram (GIN) | Searching by part of a name |
| `ix_events_venue`: `events(venue)`, trigram (GIN) | Searching by part of a venue |
| `ix_bookings_user_id`: `bookings(user_id, booked_at, id)` | "My Bookings", newest first, with ties in ID order so pages are stable. PostgreSQL reads it backwards for `booked_at DESC, id DESC` (decisions 115, 119) |
| `ix_bookings_event_id`: `bookings(event_id)` | Adding up an event's confirmed tickets when seats are added (decision 121), and checking for bookings before an event is deleted |

Search by name or venue matches text anywhere in the value (`ILIKE '%rock%'`), which a normal index cannot speed up. A trigram index can, because it stores every group of three characters. It needs the `pg_trgm` extension, which comes with PostgreSQL and is enabled in the migration.

- PostgreSQL decides when to use an index. With few events it reads the whole table, because that is faster.
- Searches of one or two characters gain little from a trigram index.
- Category and price have no index. There are only five categories, and price is usually combined with other filters.

## Where each rule is enforced

The application checks every rule so it can return a clear error. The database also enforces the rules it can, as a second line of defence.

| Rule | Application | Database |
|---|---|---|
| Event code is unique | Yes | Unique constraint |
| Email is unique | Yes | Unique constraint |
| At least 1 ticket per booking | Yes | `CHECK (tickets >= 1)` |
| Cannot book more than the seats available | Yes | `CHECK (seats_available >= 0)` |
| Values fit their columns (text length, price size) | Yes, returns 422 | Column types |
| Seats available plus confirmed tickets at most 100000 | Yes, 422 when adding an event, 409 when adding seats | No |
| Cannot book an event that has started | Yes | No |
| Cannot update an event or add seats after it starts | Yes, returns 409 | No |
| Cannot cancel after the event starts | Yes | No |
| Only the booking's owner can cancel it | Yes | No |
| Cannot cancel twice | Yes | No |
| Cannot delete an event that has bookings | Yes, returns 409 | `ON DELETE RESTRICT` |
| Only one root | Yes | Partial unique index |
| Expired refresh tokens do not work | Yes | No |

The rules about time are only in the application because a `CHECK` cannot safely depend on the current time. An event counts as started when `starts_at <= now()`.

An event with any booking cannot be deleted, even if all its bookings are cancelled, because they are part of users' booking history. An event that has started cannot be deleted either (FR-EVT-11). The API checks that, not the database, because it depends on the current time.

## Transactions

Two people may try to book the last seat at the same moment. To prevent overselling, every operation that changes an existing event or its bookings (book, cancel, add seats, update, delete) runs in one transaction and locks the event row first, using `SELECT ... FOR UPDATE`. The second request waits, then sees the updated seat count. The lock always reads the row fresh (`populate_existing`), even if the event was already loaded in the same session, so the code never works from an old seat count (decision 116).

**Book**

1. Lock the event.
2. Check that it has not started and has enough seats.
3. Reduce `seats_available` by the number of tickets.
4. Insert the booking with its total price.

**Cancel**

1. Find the booking by its ID and the user's ID in one query. No match, whether the booking does not exist or is someone else's, gives 404.
2. Lock the event.
3. Re-read the booking fresh (`populate_existing`), in case another request has just cancelled it.
4. Check that it is still confirmed, then that the event has not started, in that order (api.md).
5. Set the status to `cancelled` and add the tickets back to `seats_available`.

**Update** and **Add seats**

1. Lock the event.
2. Check that it has not started.
3. For add seats, check that the new seats available plus the event's confirmed tickets are at most 100000. The tickets are added up after the lock, so no booking or cancellation can change them meanwhile.
4. Save the change.

If any step fails, the whole transaction rolls back and the seat count does not change. Always locking the event first also prevents deadlocks between these operations.

## Roles

The roles and what each can do are listed in [requirements.md](requirements.md#roles). How the database supports them:

- **Creating root:** a seed script reads `ROOT_NAME`, `ROOT_EMAIL` and `ROOT_PASSWORD` from `.env`, which is not committed. If a root already exists, the script does nothing.
- **Limiting root:** root works only with the `users` table, apart from its own login session in `refresh_tokens`. The application enforces this, so root never has bookings.
- **Registering:** always creates a `user`.
- **Changing roles:** the API can only set `admin` or `user`. It cannot create a root or change root's role.
- **Checking roles:** the role is read from the database on each request, not from the JWT, so removing someone's admin access takes effect immediately.

## Assumptions

The spec does not cover these points:

- `PUT /api/events/:id` does not change `seats_available`. Seats change only through book, cancel and add-seats, so an admin's edit cannot overwrite a booking made at the same time.
- The category list is fixed. `other` is added to the spec's four examples.
- Changing roles needs root-only endpoints that are not in the spec. They are defined in [api.md](api.md).
