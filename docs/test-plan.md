# Test Plan

The tests to write, in the order we will build the features. Requirement IDs are from [requirements.md](requirements.md), and status and error codes are from [api.md](api.md).

## How we work

For each test, one at a time:

1. **Red:** write a failing test and run it to see it fail for the right reason.
2. **Green:** write the minimum code to pass, then run all the tests.
3. **Refactor:** clean up if needed, with the tests still passing.

Claude works through a whole section without stopping when each step follows this plan, and stops for a design question, a conflict between docs or an unexpected failure. Each section ends with a summary (think.md decision 104). Each test checks one behaviour. When several inputs break the same rule, they are cases of one parametrized test.

**Status** says "Done" when the test is written and passing. It is updated with each test's commit.

## Test setup

| | Backend | Frontend |
|---|---|---|
| Tools | pytest, httpx2 `TestClient`, pytest-cov | Vitest, React Testing Library |
| Level | Mostly through the API, as a client would use it | Components and pages, with the API client mocked |
| Command | `cd backend && uv run pytest --cov=app` | `cd frontend && npm test` |

- **Database:** backend tests run on the PostgreSQL test database (`tickets_test`, port 5433), with the schema created by the Alembic migrations. `tests/conftest.py` replaces `DATABASE_URL` with `TEST_DATABASE_URL` before the app is imported, so tests never use the development database. It also overrides `get_db` in the API with a session on the test database. If `TEST_DATABASE_URL` is missing or is not `tickets_test`, the tests stop with an error.
- **Isolation:** all tables are emptied before each API test, with one `TRUNCATE ... RESTART IDENTITY CASCADE`. We do not use a rolled-back transaction, because the simultaneous booking tests need real commits.
- **Past events:** the API refuses to create them, so tests insert them directly into the database.
- **Roles:** fixtures create a logged-in user, admin and root directly in the database, so event tests do not depend on the role endpoints.
- **JWT secret:** `tests/conftest.py` sets a fixed test secret before the app is imported, so tests never read or reveal the real `JWT_SECRET` from `.env`.
- **Requirement IDs:** only in this plan, not in the test code. Test names say what is being checked.

## Step 0: Database connection

### Database: `tests/test_database.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_session_runs_queries_on_test_database` | The connected database is `tickets_test` | Setup | Done |
| `test_get_db_closes_the_session` | After a request ends, the session has no open transaction | Setup | Done |
| `test_base_uses_constraint_naming_convention` | Unique constraints are named `uq_<table>_<column>` | Setup | Done |

## Step 1: Register and login

### Register: `tests/test_register.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_register_returns_created_user` | 201 with exactly id, name, email and role `user`, so no password or hash | FR-AUTH-01, NFR-SEC-01 | Done |
| `test_register_rejects_role_in_body` | 422 when `role` is sent | FR-AUTH-01, FR-ROLE-04 | Done |
| `test_register_stores_password_as_bcrypt_hash` | The stored value is a bcrypt hash that matches the password | NFR-SEC-01 | Done |
| `test_app_hashes_passwords_with_12_rounds` | In a fresh process, without the tests' 4 rounds, a password hash and the dummy login hash both have cost 12 (decision 117) | NFR-SEC-01 | Done |
| `test_register_rejects_duplicate_email` | 409 `EMAIL_ALREADY_REGISTERED` | FR-AUTH-02 | Done |
| `test_register_rejects_duplicate_email_in_different_case` | 409 `EMAIL_ALREADY_REGISTERED` | FR-AUTH-02 | Done |
| `test_register_rejects_missing_field` | 422, for each field | FR-AUTH-03 | Done |
| `test_register_rejects_blank_name` | 422, for empty and only spaces | FR-AUTH-03 | Done |
| `test_register_trims_name` | 201, and `"  Ananya  "` comes back as `"Ananya"` | FR-AUTH-03 | Done |
| `test_register_rejects_name_over_100_characters` | 422 for 101 characters | FR-AUTH-03 | Done |
| `test_register_rejects_invalid_email` | 422 | FR-AUTH-03 | Done |
| `test_register_rejects_password_of_7_characters` | 422 | FR-AUTH-03 | Done |
| `test_register_accepts_password_of_8_characters` | 201 | FR-AUTH-03 | Done |
| `test_register_rejects_password_over_72_bytes` | 422, including a shorter password whose characters take several bytes | FR-AUTH-03 | Done |
| `test_validation_error_uses_standard_error_format` | `{ error: { code: VALIDATION_ERROR, message } }` | FR-AUTH-03 | Done |

### Settings: `tests/test_settings.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_settings_reject_missing_or_short_jwt_secret` | Loading the settings fails, for a missing secret and one of 31 characters | NFR-SEC-03 | Done |

### Login: `tests/test_login.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_login_returns_access_token_and_user` | 200 with both | FR-AUTH-04 | Done |
| `test_login_ignores_email_case` | 200 | FR-AUTH-02 | Done |
| `test_login_rejects_wrong_password` | 401 `INVALID_CREDENTIALS` | FR-AUTH-05 | Done |
| `test_login_unknown_email_gives_same_error_as_wrong_password` | Same status and body | FR-AUTH-05 | Done |
| `test_login_rejects_password_over_72_bytes` | 401 `INVALID_CREDENTIALS`, not 422 or 500 | FR-AUTH-05 | Done |
| `test_access_token_expires_after_15_minutes` | In the token from login, `exp - iat` is 900 seconds (decisions 127, 140). No waiting | NFR-SEC-02 | Done |

### Current user: `tests/test_me.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_me_returns_logged_in_user` | 200 with the user's details | FR-AUTH-10 | Done |
| `test_me_rejects_missing_token` | 401 `INVALID_TOKEN` and the header `WWW-Authenticate: Bearer` | FR-AUTH-06 | Done |
| `test_me_rejects_expired_token` | 401 `INVALID_TOKEN`, for a token made 16 minutes ago with the `now` argument of `create_access_token` (decisions 127, 140). No waiting | FR-AUTH-06, NFR-SEC-02 | Done |
| `test_me_rejects_token_of_unknown_user` | 401 `INVALID_TOKEN` | FR-AUTH-06 | Done |
| `test_me_rejects_invalid_token` | 401 `INVALID_TOKEN` for each of: wrong secret, not a JWT, `alg: none`, no `sub`, a `sub` that is not a number, no `exp`, no `iat`. Each case first checks that the untouched token gives 200 | FR-AUTH-06, NFR-SEC-02 | Done |

## Step 2: Root and roles

### Seed script: `tests/test_seed_root.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_seed_creates_root_from_environment` | One root with the given name and email, who can log in | FR-ROLE-02 | Done |
| `test_seed_twice_changes_nothing` | Still one root, with the same password, even when the second run has another password | FR-ROLE-02 | Done |
| `test_seed_twice_with_another_email_changes_nothing` | Still one root, with the first email. The second email is not created | FR-ROLE-02 | Done |
| `test_seed_fails_when_a_setting_is_missing` | Clear error, and no root is created | FR-ROLE-02 | Done |
| `test_seed_rejects_invalid_settings` | Clear error, and no root is created, for each register rule: blank name, name over 100 characters, invalid email, password under 8 characters, password over 72 bytes | FR-ROLE-02 | Done |
| `test_seed_saves_email_in_lowercase` | `Root@Example.com` is stored as `root@example.com`, and root can log in | FR-ROLE-02 | Done |
| `test_seed_fails_when_email_belongs_to_a_user` | Clear error. That account's role stays `user`, and no root is created | FR-ROLE-02 | Done |
| `test_database_rejects_second_root` | Unique index error | FR-ROLE-02 | Done |

### User management: `tests/test_root_users.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_root_lists_users` | 200 with all users, in `id` order (root first), each with exactly id, name, email and role, so no password or hash | FR-ROLE-03, NFR-SEC-01 | Done |
| `test_list_users_rejects_other_roles` | 403 `FORBIDDEN`, for user and admin | FR-ROLE-03, FR-ROLE-07 | Done |
| `test_list_users_rejects_missing_token` | 401 | FR-AUTH-06 | Done |
| `test_root_changes_role` | 200 with the whole user and the new role, and a new login shows it. For user to admin and admin to user | FR-ROLE-03 | Done |
| `test_change_role_rejects_other_roles` | 403 `FORBIDDEN`, for user and admin | FR-ROLE-03, FR-ROLE-07 | Done |
| `test_change_role_rejects_invalid_new_role` | 422 `VALIDATION_ERROR`, and the role stays `user`, for `root`, an unknown role (`manager`), the wrong case (`Admin`) and an empty role | FR-ROLE-03, FR-ROLE-04 | Done |
| `test_change_role_of_root_is_rejected` | 409 `ROOT_ROLE_LOCKED` | FR-ROLE-04 | Done |
| `test_change_role_of_unknown_user` | 404 | FR-ROLE-03 | Done |

## Step 3: Events and search

### Add event: `tests/test_create_event.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_admin_creates_event` | 201 with every field | FR-EVT-01 | Done |
| `test_create_event_returns_utc_when_database_time_zone_differs` | With the database session in `Asia/Kolkata`, `starts_at` still comes back as the same moment, ending in `Z` | NFR-DATA-05 | Done |
| `test_create_event_rejects_other_roles` | 403 `FORBIDDEN`, for user and root | FR-ROLE-01, FR-ROLE-06 | Done |
| `test_create_event_rejects_missing_token` | 401 | FR-AUTH-06 | Done |
| `test_create_event_without_token_and_with_bad_body_gives_401` | 401, not 422 (general error order in api.md) | FR-AUTH-06 | Done |
| `test_create_event_as_user_with_bad_body_gives_403` | 403 `FORBIDDEN`, not 422 (general error order in api.md) | FR-ROLE-01 | Done |
| `test_demoted_admin_cannot_create_event_with_same_token` | The token creates an event (201), root makes the admin a user, and the same token then gets 403 `FORBIDDEN` | FR-ROLE-05 | Done |
| `test_create_event_rejects_duplicate_code` | 409 `EVENT_CODE_TAKEN` | FR-EVT-02 | Done |
| `test_add_event_passes_on_other_database_errors` | Calling the repository with the lowercase code `rock-01` raises the database's `IntegrityError` for `ck_events_code_uppercase`, not `EVENT_CODE_TAKEN` | FR-EVT-02, FR-EVT-03 | Done |
| `test_create_event_rejects_duplicate_code_in_different_case` | 409 `EVENT_CODE_TAKEN` | FR-EVT-03 | Done |
| `test_create_event_saves_code_in_uppercase` | `abc1` becomes `ABC1` | FR-EVT-03 | Done |
| `test_create_event_rejects_blank_text` | 422 and nothing saved, for code, name and venue, each empty or only spaces | FR-EVT-04 | Done |
| `test_create_event_trims_text` | 201, and `"  ROCK-01  "`, `"  Rock Night  "` and `"  City Arena  "` come back without the spaces at the ends | FR-EVT-04 | Done |
| `test_create_event_rejects_unknown_category` | 422 and nothing saved, for `festival`, the wrong case `Concert` and an empty category | FR-EVT-05 | Done |
| `test_create_event_rejects_unknown_field` | 422 and nothing saved when the body has a field the API does not know | FR-EVT-01 | Done |
| `test_create_event_accepts_each_category` | 201, for all five | FR-EVT-05 | Done |
| `test_create_event_rejects_negative_price` | 422 | FR-EVT-04 | Done |
| `test_create_event_accepts_free_event` | 201 with price `"0.00"` | FR-EVT-04 | Done |
| `test_create_event_rejects_price_with_three_decimals` | 422 | NFR-DATA-04, FR-EVT-23 | Done |
| `test_create_event_rejects_text_over_limit` | 422, for a code of 51 characters, and a name and a venue of 201 | FR-EVT-23 | Done |
| `test_create_event_rejects_price_over_maximum` | 422 for `100000000.00` | FR-EVT-23 | Done |
| `test_create_event_rejects_seats_over_100000` | 422 for `100001` | FR-EVT-23 | Done |
| `test_create_event_accepts_values_at_the_limits` | 201 with code 50, name and venue 200 characters, price `99999999.99` and 100000 seats | FR-EVT-23 | Done |
| `test_create_event_rejects_negative_seats` | 422 | FR-EVT-04 | Done |
| `test_create_event_rejects_past_start` | 422 | FR-EVT-06 | Done |
| `test_create_event_rejects_start_without_time_zone` | 422 | NFR-DATA-05 | Done |
| `test_create_event_returns_start_in_utc` | A `+05:30` time comes back converted, ending in `Z` | NFR-DATA-05 | Done |

### List events: `tests/test_list_events.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_list_returns_only_upcoming_events` | Past events are left out. The page is `total` 1, `limit` 20, `offset` 0 | FR-EVT-07 | Done |
| `test_list_is_ordered_by_start_time` | Soonest first | FR-EVT-08 | Done |
| `test_admin_can_list_events` | 200, and the admin sees the event | FR-EVT-07 | Done |
| `test_list_rejects_root` | 403 `FORBIDDEN` | FR-ROLE-06 | Done |
| `test_list_rejects_missing_token` | 401 | FR-AUTH-06 | Done |

### Update event: `tests/test_update_event.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_admin_updates_event` | 200 with the new details, which the list also shows | FR-EVT-09 | Done |
| `test_update_event_rejects_other_roles` | 403 `FORBIDDEN`, for user and root | FR-ROLE-01, FR-ROLE-06 | Done |
| `test_update_event_rejects_missing_token` | 401 | FR-AUTH-06 | Done |
| `test_update_event_rejects_code_of_another_event` | 409 `EVENT_CODE_TAKEN` | FR-EVT-02 | Done |
| `test_update_event_can_keep_its_own_code` | 200 | FR-EVT-02 | Done |
| `test_update_event_rejects_seats` | 422 when the body has `seats_available`, and the seats stay the same | FR-EVT-10 | Done |
| `test_update_event_rejects_past_start` | 422 | FR-EVT-06 | Done |
| `test_update_event_rejects_started_event` | 409 `EVENT_STARTED` | FR-EVT-20 | Done |
| `test_update_started_event_checks_start_before_code` | 409 `EVENT_STARTED` for a started event whose new code is taken (error order in api.md) | FR-EVT-20 | Done |
| `test_update_event_rejects_values_over_limits` | 422 and nothing changed, for a code of 51 characters, a name or venue of 201, a price over 99999999.99 and a price with three decimals | FR-EVT-23 | Done |
| `test_update_unknown_event` | 404 `NOT_FOUND` | FR-EVT-09 | Done |

### Error format: `tests/test_error_format.py`

Done after the update event tests (decisions 99 and 101).

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_unknown_path_uses_standard_error_format` | 404 `NOT_FOUND` in the standard error format | NFR-UX-03 | Done |
| `test_wrong_method_uses_standard_error_format` | 405 `METHOD_NOT_ALLOWED` in the standard error format | NFR-UX-03 | Done |
| `test_wrong_method_lists_allowed_methods` | `DELETE /api/events` gets an `Allow` header with exactly `GET` and `POST` | NFR-UX-03 | Done |
| `test_wrong_method_on_health_lists_head` | `POST /api/health` gets 405 with an `Allow` header of exactly `GET` and `HEAD` (decision 137) | NFR-UX-03, NFR-OPS-01 || Done |
| `test_other_http_error_uses_standard_error_format` | A framework error with another status, such as 400, keeps its status and gets `HTTP_ERROR` | NFR-UX-03 | Done |
| `test_unexpected_error_gives_internal_error_without_details` | A `RuntimeError` in a service gives 500 `INTERNAL_ERROR`, and the body has no traceback or exception text | NFR-UX-03 | Done |

### Delete event: `tests/test_delete_event.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_admin_deletes_event_without_bookings` | 204, and the event is gone | FR-EVT-11 | Done |
| `test_delete_event_rejects_started_event` | 409 `EVENT_STARTED`, even when the event has no bookings, and the event is still there | FR-EVT-11 | Done |
| `test_delete_event_rejects_other_roles` | 403 `FORBIDDEN`, for user and root | FR-ROLE-01, FR-ROLE-06 | Done |
| `test_delete_event_rejects_missing_token` | 401 | FR-AUTH-06 | Done |
| `test_delete_unknown_event` | 404 | FR-EVT-11 | Done |

Deleting an event that has bookings is tested in step 4.

### Add seats: `tests/test_add_seats.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_admin_adds_seats` | 200, with seats increased by that number | FR-EVT-13 | Done |
| `test_add_seats_rejects_other_roles` | 403 `FORBIDDEN`, for user and root | FR-ROLE-01, FR-ROLE-06 | Done |
| `test_add_seats_rejects_missing_token` | 401 | FR-AUTH-06 | Done |
| `test_add_seats_rejects_invalid_number` | 422, for `0`, `-1`, `2.5`, `"5"`, `100001` and missing | FR-EVT-14 | Done |
| `test_add_seats_rejects_started_event` | 409 `EVENT_STARTED` | FR-EVT-21 | Done |
| `test_add_seats_rejects_total_over_100000` | 409 `SEATS_LIMIT_EXCEEDED`, and the seats do not change | FR-EVT-22 | Done |
| `test_add_seats_to_started_event_checks_start_before_limit` | 409 `EVENT_STARTED` for a started event when the total would be over 100000 (error order in api.md) | FR-EVT-21 | Done |
| `test_add_seats_accepts_total_of_100000` | 200 with 100000 seats | FR-EVT-22 | Done |
| `test_add_seats_limit_counts_confirmed_tickets_only` | 99980 seats, a confirmed booking of 10 and a cancelled booking of 10: adding 11 gets 409 `SEATS_LIMIT_EXCEEDED` and the seats do not change; adding 10 succeeds, 99990 seats plus 10 confirmed tickets making 100000 (decision 121) | FR-EVT-22 | Done |
| `test_add_seats_limit_message_names_the_limit` | With `SEATS_MAX` set to 150 for the test, going over it gets 409 with the message "An event cannot have more than 150 seats.", so the message always names the real limit (decision 136) | FR-EVT-22 || Done |
| `test_add_seats_to_unknown_event` | 404 | FR-EVT-13 | Done |

### Search: `tests/test_search_events.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_search_by_part_of_name` | Matches in any case | FR-SRCH-01, FR-SRCH-02 | Done |
| `test_search_by_part_of_venue` | Matches in any case | FR-SRCH-01, FR-SRCH-02 | Done |
| `test_search_treats_wildcards_as_text` | Each of `%`, `_` and `\` in a search matches only itself | FR-SRCH-02 | Done |
| `test_search_treats_blank_text_as_no_filter` | A `name` or `venue` that is empty or only spaces returns every upcoming event | FR-SRCH-02 | Done |
| `test_search_by_category` | Only that category | FR-SRCH-01 | Done |
| `test_search_rejects_unknown_category` | 422 | FR-EVT-05 | Done |
| `test_search_by_date_range_includes_both_ends` | Events exactly at each end are returned | FR-SRCH-01, FR-SRCH-04 | Done |
| `test_search_rejects_date_without_time_zone` | 422, for `date_from` and `date_to` | NFR-DATA-05 | Done |
| `test_search_accepts_date_to_with_milliseconds` | `date_to` ending in `23:59:59.999Z` gets 200, and an event at `23:59:59Z` that day is returned | FR-SRCH-04, NFR-DATA-05 | Done |
| `test_search_by_price_range_includes_both_ends` | Events exactly at each end are returned | FR-SRCH-01, FR-SRCH-04 | Done |
| `test_search_accepts_one_end_of_a_range` | Works for each of the four range filters alone | FR-SRCH-04 | Done |
| `test_search_rejects_reversed_range` | 422, for dates and prices | FR-SRCH-05 | Done |
| `test_reversed_range_message_names_the_query` | The 422 message is `query: price_min must not be after price_max`, not `body: …` | NFR-UX-03 | Done |
| `test_search_rejects_text_over_limit` | 422, for a `name` or `venue` over 200 characters after trimming | FR-SRCH-01 | Done |
| `test_search_rejects_price_filter_over_limits` | 422, for `price_min` and `price_max` that are negative, over 99999999.99 or have three decimals | FR-SRCH-01 | Done |
| `test_search_combines_filters` | Only events matching all filters | FR-SRCH-03 | Done |
| `test_search_leaves_out_past_events` | Past events are never returned | FR-SRCH-06 | Done |
| `test_search_without_filters_returns_all_upcoming_events` | Same as the list | FR-SRCH-06 | Done |
| `test_search_without_matches_returns_empty_list` | 200 with empty `items` and `total` 0 | FR-EVT-18 | Done |
| `test_search_rejects_root` | 403 `FORBIDDEN` | FR-ROLE-06 | Done |
| `test_search_rejects_missing_token` | 401 | FR-AUTH-06 | Done |

### Pages: `tests/test_event_pages.py`

These run for both the list and search.

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_page_has_exactly_the_agreed_keys` | `items`, `total`, `limit` and `offset`, and nothing else | FR-EVT-15 | Done |
| `test_page_uses_defaults_without_parameters` | `limit` is 20 and `offset` is 0 | FR-EVT-16 | Done |
| `test_default_page_is_first_20_events` | With 25 events, the 20 soonest, and `total` is 25 | FR-EVT-15, FR-EVT-16 | Done |
| `test_last_page_returns_remaining_events` | With 25 events, `limit=20&offset=20` returns the last 5, and `total` is 25 | FR-EVT-15 | Done |
| `test_limit_of_1_returns_one_event` | 1 event | FR-EVT-16 | Done |
| `test_limit_of_100_is_accepted` | 200 | FR-EVT-16 | Done |
| `test_page_rejects_invalid_limit` | 422, for `0`, `-1`, `101`, `2.5`, `abc` and empty | FR-EVT-16 | Done |
| `test_page_rejects_invalid_offset` | 422, for `-1`, `2.5`, `abc` and empty | FR-EVT-16 | Done |
| `test_offset_equal_to_total_is_empty` | 200 with empty `items` and the correct `total` | FR-EVT-18 | Done |
| `test_offset_past_total_is_empty` | The same, including a number too large for the database, which must not cause a 500 | FR-EVT-18 | Done |
| `test_pages_show_each_event_once` | When all events start at the same time, the pages are in ID order with no repeats or gaps | FR-EVT-17 | Done |
| `test_total_leaves_out_past_events` | Past events are not counted | FR-EVT-07, FR-EVT-15 | Done |
| `test_page_without_events_is_empty` | 200 with empty `items` and `total` 0 | FR-EVT-15 | Done |
| `test_missing_token_is_rejected_before_parameters_are_checked` | 401, not 422, for `limit=abc` without a token | FR-AUTH-06 | Done |

These run for search only, with matching and other events mixed together:

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_search_total_counts_only_matching_events` | Events that do not match are not counted | FR-SRCH-08 | Done |
| `test_search_second_page_keeps_filters` | With 25 matches, `offset=20` returns the other 5 matches and nothing else | FR-SRCH-08 | Done |
| `test_search_pages_work_with_combined_filters` | Name, category and price together: the pages contain every match once | FR-SRCH-03, FR-SRCH-08 | Done |

### Sort: `tests/test_sort_events.py`

These run for both the list and search, except the last one.

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_sort_orders_events` | The right order, for `starts_at`, `-starts_at`, `price` and `-price` | FR-EVT-19 | Done |
| `test_sort_orders_ties_by_id` | Events with the same price are in ID order. Its GREEN adds `id` after every sort column, `starts_at` too (decision 111) | FR-EVT-19 | Done |
| `test_sort_continues_on_next_page` | Sorted by price, page 2 continues where page 1 ended | FR-EVT-17, FR-EVT-19 | Done |
| `test_sort_rejects_unknown_value` | 422, for `seats` and empty | FR-EVT-19 | Done |
| `test_search_sorts_only_matching_events` | Filters and sort work together | FR-SRCH-08, FR-EVT-19 | Done |

### CORS: `tests/test_cors.py`

Moved here from Step 5 (decision 113), because it is backend code on `main`. The frontend address comes from `FRONTEND_ORIGIN` in `.env`. Tests set their own value.

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_cors_allows_frontend_address` | The allow-origin header is the frontend address | NFR-SEC-05 | Done |
| `test_cors_does_not_allow_other_addresses` | No allow-origin header | NFR-SEC-05 | Done |
| `test_settings_reject_missing_frontend_origin` (in `tests/test_settings.py`) | Loading the settings fails when `FRONTEND_ORIGIN` is missing or empty | NFR-SEC-05 | Done |
| `test_cors_allows_preflight_with_authorization` | A preflight `OPTIONS` from the frontend, asking for `Authorization` and `Content-Type`, gets 200 with the allow headers, not our 405. For each method the frontend sends: `GET`, `POST`, `PUT`, `DELETE` and `PATCH` | NFR-SEC-05 | Done |

## Step 4: Booking and cancellation

### Book: `tests/test_book_event.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_booking_returns_created_booking` | 201 with event, tickets, total price, time and status `confirmed` | FR-BOOK-01, FR-BOOK-05 | Done |
| `test_booking_is_stored_for_logged_in_user` | The row has the right user and event | FR-BOOK-05 | Done |
| `test_booking_reduces_seats` | Seats go down by the number of tickets | FR-BOOK-01 | Done |
| `test_booking_all_remaining_seats` | 201, and 0 seats are left | FR-BOOK-01 | Done |
| `test_admin_can_book` | 201 | FR-BOOK-01 | Done |
| `test_booking_rejects_root` | 403 `FORBIDDEN` | FR-ROLE-06 | Done |
| `test_booking_rejects_missing_token` | 401 | FR-AUTH-06 | Done |
| `test_booking_rejects_invalid_ticket_number` | 422, for `0`, `-1`, `2.5`, `"2"`, `100001` and missing | FR-BOOK-02 | Done |
| `test_invalid_ticket_number_does_not_change_seats` | Seats stay the same | FR-BOOK-02 | Done |
| `test_booking_rejects_more_tickets_than_seats` | 409 `NOT_ENOUGH_SEATS` | FR-BOOK-03 | Done |
| `test_booking_too_many_tickets_does_not_change_seats` | Seats stay the same | FR-BOOK-03 | Done |
| `test_booking_rejects_started_event` | 409 `EVENT_STARTED` | FR-BOOK-04 | Done |
| `test_not_enough_seats_message_gives_seats_left` | The message is "Only 5 seats are available.", "Only 1 seat is available." or "No seats are left." | FR-BOOK-03, NFR-UX-03 | Done |
| `test_booking_started_event_checks_start_before_seats` | 409 `EVENT_STARTED` for a started event when there are not enough seats (error order in api.md) | FR-BOOK-04 | Done |
| `test_booking_unknown_event` | 404 | FR-BOOK-01 | Done |
| `test_total_price_is_price_times_tickets` | 3 × `99.99` = `"299.97"` | FR-BOOK-06, NFR-DATA-04 | Done |
| `test_price_change_does_not_affect_existing_booking` | The total stays the same | FR-BOOK-06 | Done |
| `test_user_can_book_same_event_twice` | Two separate bookings | FR-BOOK-07 | Done |
| `test_failed_booking_rolls_back_seats` | If saving the booking fails, seats stay the same | NFR-DATA-02 | Done |

### Simultaneous requests: `tests/test_concurrency.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_lock_reads_fresh_seats_when_event_already_loaded` | An event already loaded in the session, then changed by another connection: locking it gives the new seats, not the old ones | NFR-DATA-01 | Done |
| `test_simultaneous_bookings_do_not_oversell` | 10 people book 1 ticket each with 5 seats left: 5 succeed, 5 get 409 `NOT_ENOUGH_SEATS`, 0 seats are left, and the stored bookings hold 5 tickets in all | NFR-DATA-01 | Done |
| `test_simultaneous_booking_and_add_seats_keep_both` | With 5 seats, 5 bookings of 1 ticket and an admin adding 10 seats at the same time: all succeed, 10 seats are left (decision 118) | NFR-DATA-01, FR-EVT-13 | Done |
| `test_simultaneous_booking_and_add_seats_keep_the_limit` | 99990 seats; a booking of 10 holds the lock while adding 11 seats is sent 0.1 s later: the booking succeeds, adding gets 409 `SEATS_LIMIT_EXCEEDED`, and 99980 seats are left (decision 121) | NFR-DATA-01, FR-EVT-22 | Done |
| `test_simultaneous_cancels_return_seats_once` | One succeeds, one gets 409 `ALREADY_CANCELLED`, and seats are returned once. Each cancel waits between finding the booking and locking the event. Written in the Cancel section, once cancelling exists (decision 121) | FR-CANC-04, NFR-DATA-01 | Done |

### My Bookings: `tests/test_my_bookings.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_my_bookings_returns_only_own_bookings` | Other users' bookings are left out | FR-BOOK-08 | Done |
| `test_my_bookings_includes_cancelled_bookings` | Both statuses are returned | FR-BOOK-08 | Done |
| `test_my_bookings_includes_event_details` | Event name, venue and start time | FR-BOOK-08 | Done |
| `test_my_bookings_is_newest_first` | Ordered by booking time | FR-BOOK-09 | Done |
| `test_my_bookings_stay_newest_first_across_pages` | Page 2 continues where page 1 ended, with no repeats or gaps, even when bookings have the same time | FR-BOOK-09, FR-BOOK-10 | Done |
| `test_my_bookings_second_page_has_only_own_bookings` | Other users' bookings never appear, on any page | FR-BOOK-08, FR-BOOK-10 | Done |
| `test_my_bookings_total_counts_only_own_bookings` | Other users' bookings are not counted | FR-BOOK-08, FR-BOOK-10 | Done |
| `test_my_bookings_page_has_exactly_the_agreed_keys` | `items`, `total`, `limit` and `offset`, and nothing else | FR-BOOK-10 | Done |
| `test_my_bookings_uses_defaults_without_parameters` | `limit` is 20 and `offset` is 0 | FR-BOOK-10 | Done |
| `test_my_bookings_limit_sets_number_of_bookings` | `limit=1` returns 1 booking | FR-BOOK-10 | Done |
| `test_my_bookings_rejects_invalid_limit_or_offset` | 422, for the same values as events | FR-BOOK-10 | Done |
| `test_my_bookings_offset_equal_to_total_is_empty` | 200 with empty `items` and the correct `total` | FR-BOOK-10 | Done |
| `test_my_bookings_offset_past_total_is_empty` | The same, including `2**63`, too large for the database, which must not cause a 500 (decision 119) | FR-BOOK-10 | Done |
| `test_my_bookings_rejects_root` | 403 `FORBIDDEN` | FR-ROLE-06 | Done |
| `test_my_bookings_rejects_missing_token` | 401 | FR-AUTH-06 | Done |

### Cancel: `tests/test_cancel_booking.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_owner_cancels_booking` | 200 with status `cancelled` | FR-CANC-01 | Done |
| `test_cancel_returns_seats` | Seats go up by the number of tickets | FR-CANC-01 | Done |
| `test_cancel_booking_of_someone_else_is_not_found` | 404 `NOT_FOUND`, for another user and for an admin, the same as an unknown booking | FR-CANC-02 | Done |
| `test_cancel_rejects_root` | 403 `FORBIDDEN` | FR-ROLE-06 | Done |
| `test_cancel_rejects_missing_token` | 401 | FR-AUTH-06 | Done |
| `test_cancel_rejects_started_event` | 409 `EVENT_STARTED` | FR-CANC-03 | Done |
| `test_cancel_twice_is_rejected` | 409 `ALREADY_CANCELLED` | FR-CANC-04 | Done |
| `test_cancel_twice_returns_seats_once` | Seats do not go up again | FR-CANC-04 | Done |
| `test_cancel_someone_elses_cancelled_booking_gives_404` | 404, not 409 `ALREADY_CANCELLED` (error order in api.md) | FR-CANC-02 | Done |
| `test_cancel_cancelled_booking_of_started_event_gives_already_cancelled` | 409 `ALREADY_CANCELLED`, not `EVENT_STARTED` (error order in api.md) | FR-CANC-04 | Done |
| `test_cancel_unknown_booking` | 404 | FR-CANC-01 | Done |

### Delete an event with bookings: added to `tests/test_delete_event.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_delete_event_with_confirmed_booking_is_rejected` | 409 `EVENT_HAS_BOOKINGS` | FR-EVT-12 | Done |
| `test_delete_event_with_only_cancelled_booking_is_rejected` | 409 `EVENT_HAS_BOOKINGS` | FR-EVT-12 | Done |
| `test_delete_started_event_with_bookings_checks_start_first` | 409 `EVENT_STARTED`, not `EVENT_HAS_BOOKINGS` (error order in api.md) | FR-EVT-11 | Done |

### Database rules: `tests/test_database_rules.py`

These write to the database directly, to prove it protects the data even if the application has a bug.

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_database_rejects_duplicate_event_code` | `IntegrityError` from `uq_events_code` | FR-EVT-02 | Done |
| `test_database_rejects_negative_seats` | `IntegrityError` from `ck_events_seats_available_not_negative` | NFR-DATA-01 | Done |
| `test_database_rejects_booking_without_tickets` | `NULL` tickets: `NotNullViolation` on `tickets`. `0` tickets: `IntegrityError` from `ck_bookings_tickets_positive` | FR-BOOK-02 | Done |
| `test_database_rejects_deleting_event_with_booking` | `IntegrityError` from `fk_bookings_event_id_events` | FR-EVT-12 | Done |
| `test_database_rejects_unknown_booking_status` | `IntegrityError` from `ck_bookings_status_valid`, for `canceled` (decision 122) | FR-BOOK-08, FR-CANC-01 | Done |

### Health: `tests/test_health.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_health_returns_ok_without_token` | 200 with exactly `{"status": "ok"}`, without a token | NFR-OPS-01 | Done |
| `test_health_answers_head_without_body` | `HEAD` gets 200 with an empty body, as UptimeRobot sends `HEAD` (decision 137) | NFR-OPS-01 || Done |
| `test_health_sends_no_database_query` | No SQL statement during the request, counted with `before_cursor_execute` on the `Engine` class (decision 126). Parametrized: `GET` and `HEAD` (decision 137) | NFR-OPS-01 | Done |
| `test_every_operation_has_its_own_id` | Every operation in `/openapi.json` has a different `operationId`, as the OpenAPI spec requires (decision 137) | NFR-OPS-01 || Done |

### Database connection: `tests/test_database_connection.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_request_survives_a_closed_pooled_connection` | The pool holds one connection; the test closes it on the server with `pg_terminate_backend` (only that PID). The next request that uses the database still succeeds | NFR-OPS-02 | Done |

### Demo seed: `tests/test_seed_demo.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_seed_demo_creates_demo_accounts` | `demo.user@example.com` with role `user` and `demo.admin@example.com` with role `admin`, each logging in with the password from `DEMO_USER_PASSWORD` or `DEMO_ADMIN_PASSWORD` | NFR-OPS-03 | Done |
| `test_seed_demo_creates_upcoming_events_in_every_category` | 6 to 8 events in each of the five categories, each starting between 6 and 91 days from now | NFR-OPS-03 | Done |
| `test_seed_demo_includes_sold_out_events` | Exactly two demo events have 0 seats | NFR-OPS-03 | Done |
| `test_seed_demo_books_for_the_demo_user` | The demo user has 3 bookings, 1 of them cancelled. For each booked event, seats plus confirmed tickets equal the seats in the seed data | NFR-OPS-03 | Done |
| `test_seed_demo_twice_changes_nothing` | A second run leaves the events, accounts, password hashes and bookings as they were | NFR-OPS-03 | Done |
| `test_seed_demo_leaves_an_existing_account_alone` | An account that already has the demo admin email keeps role `user` and its own password | NFR-OPS-03 | Done |
| `test_seed_demo_rejects_missing_or_weak_password` | The script stops, naming the setting but not the value, when `DEMO_USER_PASSWORD` or `DEMO_ADMIN_PASSWORD` is missing or breaks the register rules. Nothing is written | NFR-OPS-03 | Done |

## Step 5: Frontend

The frontend is built in parallel with Steps 3 and 4, on the `frontend` branch (think.md decision 107). First: login and navigation, the root tests, and the added tests for the API client, error messages and session. The dashboard, booking and My Bookings tests wait for their backend sections.

**Done early, in Step 3 (decision 89):** 422 messages used to contain Pydantic's `Value error, ` prefix, such as `password: Value error, must be at most 72 bytes`. The API's validation error handler now removes it, and the test below checks this.

### Validation messages, on the backend: `tests/test_register.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_validation_error_message_has_no_value_error_prefix` | A password over 72 bytes gets the message `password: must be at most 72 bytes`, without `Value error, ` | NFR-UX-03 | Done |

### Frontend tests

One row is one test and one RED/GREEN cycle, in build order. "Done" sections have every row Done. "Now" sections use endpoints that are built. "Later" sections wait for their backend sections. From decision 110 on, only the frontend session changes these rows.

### 0. Scaffold (Done)

| Test | Requirement | Status |
|---|---|---|
| Renders the app name "Event Ticket Booking" in the header | Setup | Done |

### 1. lib/money (Done)

| Test | Requirement | Status |
|---|---|---|
| Formats a price with ₹ and two decimals: "4500.00" -> "₹4,500.00" | NFR-DATA-04 | Done |
| Groups thousands the Indian way: "4500000.00" -> "₹45,00,000.00" | NFR-DATA-04 | Done |
| Formats the largest price: "99999999.99" -> "₹9,99,99,999.99" | NFR-DATA-04 | Done |
| Formats a small price without a comma: "99.99" -> "₹99.99" | NFR-DATA-04 | Done |
| Shows "Free" for an event price of "0.00" | NFR-DATA-04 | Done |
| Multiplies a price by tickets exactly: "99.99" x 3 -> "299.97" | NFR-DATA-04, FR-BOOK-06 | Done |
| Multiplies the largest price by 100000 tickets without losing a paisa | NFR-DATA-04 | Done |
| Says min price is after max price when it is ("500.00" vs "499.99") | FR-SRCH-05 | Done |
| Treats equal min and max price as a valid range | FR-SRCH-04 | Done |
| Compares typed prices with no or one decimal as cents ("500" vs "499.99", "10.5" vs "10.49": min is after max) | FR-SRCH-05, NFR-DATA-04 | Done |
| Shows typed prices with no or one decimal with two decimals ("500" -> "₹500.00", "10.5" -> "₹10.50", "4500" -> "₹4,500.00") | NFR-DATA-04 | Done |
| Accepts a price with up to two decimals and rejects three ("10.001") | FR-EVT-23 | Done |

### 2. lib/dates (Done)

| Test | Requirement | Status |
|---|---|---|
| Shows an API time in local time: "2027-01-15T13:30:00Z" -> "Fri, 15 Jan, 2027, 7:00 pm" (TZ Asia/Kolkata, locale "en-IN"; checked by a regex for the parts in order, not the exact text) | NFR-DATA-05 | Done |
| Turns a datetime-local value into ISO with Z: "2027-01-15T19:00" -> "2027-01-15T13:30:00.000Z" | NFR-DATA-05 | Done |
| Start of a local day for date_from: "2027-01-15" -> "2027-01-14T18:30:00.000Z" | FR-SRCH-04, NFR-DATA-05 | Done |
| End of a local day for date_to: "2027-01-15" -> "2027-01-15T18:29:59.999Z" | FR-SRCH-04, NFR-DATA-05 | Done |
| An event has started when starts_at equals now, and not one second before | FR-UI-06 | Done |

### 3. lib/validation, built on lib/limits (Done)

| Test | Requirement | Status |
|---|---|---|
| Name is required after trimming spaces | FR-AUTH-03 | Done |
| Name is at most 100 characters after trimming | FR-AUTH-03 | Done |
| Email is at most 254 characters | FR-AUTH-03 | Done |
| Email length counts UTF-8 bytes like the API, with "This email is too long." (254 characters with 10 "é" are 264 bytes, too long) | FR-AUTH-03 | Done |
| Password needs at least 8 characters | FR-AUTH-03 | Done |
| Password length counts characters like the API, not UTF-16 units ("😀" x 4 is too short) | FR-AUTH-03 | Done |
| Name length counts characters like the API, not UTF-16 units ("😀" x 100 is ok) | FR-AUTH-03 | Done |
| Password over 72 bytes is too long, counted in bytes ("क" x 24 ok, "क" x 25 too long) | FR-AUTH-03 | Done |
| Event code is 1 to 50, name and venue 1 to 200 characters after trimming | FR-EVT-04, FR-EVT-23 | Done |
| Event price is 0 to 99999999.99 with at most two decimals ("0" ok, "99999999.99" ok, "100000000.00" too big) | FR-EVT-04, FR-EVT-23 | Done |
| Event seats are a whole number from 0 to 100000 | FR-EVT-04, FR-EVT-23 | Done |
| Tickets are a whole number from 1 to the smaller of seats left and 100000 (today seats left never pass 100000, but the cap is kept and tested with 150000 seats left: "Book at most 1,00,000 tickets.") | FR-BOOK-02, FR-BOOK-03 | Done |
| Seats to add keep the new total at most 100000 | FR-EVT-14, FR-EVT-22 | Done |

### 3b. lib/numbers (Done)

Added by think.md F-49, for large numbers in messages.

| Test | Requirement | Status |
|---|---|---|
| Shows a count with Indian grouping: 254 -> "254", 1000 -> "1,000", 100000 -> "1,00,000" | NFR-UX-03 | Done |

### 4. API client (Done)

| Test | Requirement | Status |
|---|---|---|
| Builds the URL from VITE_API_BASE_URL | Setup | Done |
| A missing or empty VITE_API_BASE_URL gives a clear error and calls nothing | Setup | Done |
| A base URL ending in "/" gives no double slash | Setup | Done |
| Sends Authorization: Bearer when the session has a token, and none when it does not | FR-AUTH-06 | Done |
| Leaves out empty query values | FR-UI-04 | Done |
| Returns the parsed body | Setup | Done |
| Returns nothing for 204 | Setup | Done |
| Throws ApiError with status, code and message from the error body | NFR-UX-03 | Done |
| Sends the method and a JSON body with Content-Type: application/json, and keeps Authorization (the test books with a token: POST /events/7/book with { tickets: 2 }, sent as a number) | Setup, FR-AUTH-06, FR-BOOK-01 | Done |
| A network failure throws NETWORK_ERROR | NFR-UX-03 | Done |
| An error body not in the error format throws UNKNOWN_ERROR and keeps the status (502 with JSON of another shape, and 502 with text that is not JSON) | NFR-UX-03 | Done |
| A success body that is not JSON throws UNKNOWN_ERROR and keeps the status (200 with an HTML page) | NFR-UX-03 | Done |
| Never writes the token or request body to the console | NFR-SEC-07 | Done |

### 5. errorMessages (Done)

| Test | Requirement | Status |
|---|---|---|
| Every error code in api.md maps to a message | NFR-UX-03 | Done |
| An unknown code gets the general message | NFR-UX-03 | Done |
| NETWORK_ERROR gets "We could not reach the server. Check your connection and try again." | NFR-UX-03 | Done |
| METHOD_NOT_ALLOWED and HTTP_ERROR get the general message | NFR-UX-03 | Done |
| INTERNAL_ERROR gets "Something went wrong on our side. Please try again." | NFR-UX-03 | Done |
| VALIDATION_ERROR shows the default text, then each server problem on its own line | NFR-UX-03 | Done |
| NOT_ENOUGH_SEATS adds the server's message as a second line | NFR-UX-03 | Done |

### 6. Session and routes (Done)

| Test | Requirement | Status |
|---|---|---|
| After login, localStorage, sessionStorage and cookies stay empty | NFR-SEC-07 | Done |
| A visitor on a protected page is sent to /login | FR-UI-01 | Done |
| After login the visitor returns to the page they were sent from, with its query | FR-UI-01 | Done |
| A return address that is not a plain relative path is ignored, and login opens the home page ("//evil.com", "https://evil.com", "evil.com", "/\evil.com") | FR-UI-01 | Done |
| After login, Back does not return to the login page (F-97) | FR-UI-01 | Done |
| A logged-in person who opens /login goes to their home page (user and admin "/", root "/users") | FR-UI-01 | Done |
| Root who opens / or /bookings, or logs in after being sent from /bookings, is sent to /users | FR-ROLE-06, FR-UI-09 | Done |
| A user or admin who opens /users is sent to / | FR-UI-09 | Done |
| An unknown address shows the Not found page with a link home | NFR-UX-03 | Done |
| A 401 INVALID_TOKEN reports the session as expired with the token it was sent with; INVALID_CREDENTIALS and requests without a token do not (F-90) | FR-AUTH-06 | Done |
| A 401 INVALID_TOKEN clears the session and opens login with "Your session has ended. Please log in again." | FR-AUTH-06 | Done |
| After a session ends, logging in again returns to the same page (F-109) | FR-AUTH-06 | Done |
| Several 401s at once log out only once | FR-AUTH-06 | Done |
| A 401 from a request sent before a new login is ignored, and the new session stays (F-90) | FR-AUTH-06 | Done |
| A 403 FORBIDDEN sent with the current token reloads the user with /auth/me, so the role changes; one sent with an older token does not (F-117) | FR-ROLE-05 | Done |
| If /auth/me fails after a 403, the role stays and nothing crashes (F-119) | FR-ROLE-05 | Done |
| An /auth/me answer that arrives after the session changed is ignored: after a 401 ended it, or after a new login (F-121) | FR-ROLE-05, FR-AUTH-06 | Done |

### 7. Register page (Done)

| Test | Requirement | Status |
|---|---|---|
| Sends exactly name (trimmed), email and password | FR-UI-01, FR-AUTH-01 | Done |
| `api/auth`: register sends POST /auth/register with exactly name, email and password; login sends POST /auth/login with exactly email and password; getMe sends GET /auth/me (F-126) | FR-AUTH-01, FR-AUTH-10 | Done |
| Shows field errors and sends nothing when the form is not valid | FR-AUTH-03 | Done |
| Row above, one more case: an empty email is stopped by the browser and nothing is sent; if jsdom does not stop it, the email field is checked with `toBeRequired()` and the form for no `noValidate` instead (F-60, F-129) | FR-AUTH-03 | Done |
| Shows "An account with this email already exists." on 409 | FR-AUTH-02, NFR-UX-03 | Done |
| On success opens /login with the email filled in and "Your account is ready. Please log in." | FR-UI-01 | Done |
| The 409 alert's "Log in" link opens /login with the email filled in (F-131) | FR-UI-01 | Done |
| The button is disabled and says "Creating account…" only while the request runs | NFR-UX-05 | Done |
| The password hint "At least 8 characters." is always shown and becomes the error when the password is too short; one line, never two (F-129) | FR-AUTH-03, NFR-UX-04 | Done |
| A field's error goes away when that field changes; new errors show on the next submit (F-129) | NFR-UX-03 | Done |
| The server's alert goes away when the form is sent again (F-131) | NFR-UX-03 | Done |
| After a submit with errors, focus moves to the first field with an error (F-129) | NFR-UX-04 | Done |

### 8. Login page (Done)

| Test | Requirement | Status |
|---|---|---|
| A user logs in and lands on the dashboard | FR-UI-01 | Done |
| Root logs in and lands on /users | FR-UI-09 | Done |
| Wrong details show "The email or password is wrong.", clear and focus the password | FR-AUTH-05, NFR-UX-03 | Done |
| Shows the "session ended" message when sent here after a 401 | FR-AUTH-06 | Done |
| The button is disabled and says "Logging in…" only while the request runs | NFR-UX-05 | Done |

Added after section 7 (F-141), for both auth pages:

| Test | Requirement | Status |
|---|---|---|
| The password field's Show button shows and hides the password, on register and login | NFR-UX-04 | Done |
| Register links to login ("Already have an account? Log in") and login links to register ("New here? Create an account") | FR-UI-01 | Done |
| Register shows the 422 server message and the network message in its alert | NFR-UX-03 | Done |
| Register and login show "All fields are required." above their fields | NFR-UX-04 | Done |
| Login: the last answer's alert goes when the form is sent again (F-151) | NFR-UX-03 | Done |
| Login: the "session ended" and "account is ready" notes go once the form is sent (F-151) | NFR-UX-03 | Done |

### 9. Header and log out (Done)

| Test | Requirement | Status |
|---|---|---|
| A user sees Events, My Bookings, their name (the full name in `title`) and Log out | FR-UI-02, FR-UI-07 | Done |
| Root sees only Users and Log out | FR-UI-09 | Done |
| An admin sees an Admin badge and root a Root badge; a user has none | FR-UI-08 | Done |
| Log out clears the session and loaded data and opens /login; after a 401 and a new login, log out shows no session-ended text (F-110). No page loads data yet; each data page's section checks that log out leaves none behind (F-167) | FR-UI-02 | Done |
| The app name links to the person's home page; for a visitor, to /login, and the header shows nothing else (F-162) | FR-UI-01 | Done |
| The current page's link has `aria-current="page"` (F-162) | NFR-UX-04 | Done |
| The Menu button: `aria-expanded` follows it, Escape closes it and focus returns to the button. What each screen width shows is CSS, checked by hand at 768 px (F-162) | NFR-UX-04 | Done |
| "Skip to content" is the first focusable item and leads to `<main>` (F-162) | NFR-UX-04 | Done |
| Log out opens /login itself: from the 404 page too, and a login after it lands on the home page, not on the page logged out from (F-172) | FR-UI-02 | Done |
| Choosing a link in the Menu closes it (F-172) | NFR-UX-04 | Done |

### 10. Root users page (Done)

| Test | Requirement | Status |
|---|---|---|
| `api/users`: listUsers sends GET /root/users; changeRole sends PATCH /root/users/{id}/role with exactly `{ role }` (F-126) | FR-ROLE-03 | Done |
| Lists the users with role badges, root first | FR-UI-09 | Done |
| While loading, the list has `aria-busy` and the hidden text "Loading users" (design 7 Skeleton, F-178) | NFR-UX-03 | Done |
| Shows "No other users yet. People appear here after they register." when only root exists | NFR-UX-03 | Done |
| Shows an error with **Try again** when the users cannot be loaded; Try again loads them again (F-178) | NFR-UX-03 | Done |
| "Make admin" changes a user to admin and shows a toast | FR-UI-09, FR-ROLE-03 | Done |
| "Make user" asks for confirmation first, then changes the role and shows "Asha is now a user." (F-178) | FR-UI-09 | Done |
| The confirm dialog: Cancel has focus first; Cancel or Escape closes it with no request, and focus returns to Make user (F-178) | NFR-UX-04 | Done |
| Root's own row has no role button | FR-ROLE-04 | Done |
| The row's button is disabled and says "Saving…" while the request runs; other rows stay usable. Changed by F-192: `aria-disabled`, not `disabled`, so it keeps focus | NFR-UX-05 | Done |
| While a row saves, a second click on its button sends no second request (F-192) | NFR-UX-05 | Done |
| The same toast text shown again starts the 5 seconds again (F-192) | NFR-UX-03 | Done |
| A failed role change shows its message above the table: 404 "This user no longer exists." and the list loads again; 409 and a network error show their own text (F-178) | NFR-UX-03 | Done |
| The toast closes by itself after 5 seconds (F-178) | NFR-UX-03 | Done |
| The toast's Close button closes it at once (F-178) | NFR-UX-04 | Done |
| The toast stays while hovered or focused (F-178) | NFR-UX-04 | Done |
| A toast closed while hovered does not stop the next toast from closing by itself (F-201) | NFR-UX-03 | Done |

Done in this section (F-184). Section 9 added no alert, so this moved here (F-172): when this section adds the first alert, the section 6 test "a user or admin who opens /users is sent to the dashboard" also checks that no alert is shown (`queryByRole('alert')` is `null`), so the Users page stays hidden (decision 19, F-105).

### 11. Dashboard (Done)

| Test | Requirement | Status |
|---|---|---|
| `api/events`: listEvents sends GET /events with sort, limit 20 and offset; searchEvents sends GET /events/search with the filters set, then sort, limit 20 and offset (F-126, F-205) | FR-EVT-07, FR-SRCH-01 | Done |
| Shows the upcoming events, with ₹ price | FR-UI-03 | Done |
| Shows the start time in the user's local time | NFR-DATA-05 | Done |
| Shows a loading state: the list has `aria-busy` and the hidden text "Loading events" (design 7 Skeleton) | NFR-UX-03 | Done |
| Shows an error with Try again when events cannot load | NFR-UX-03 | Done |
| Searching sends the chosen filters | FR-UI-04 | Done |
| "No upcoming events yet." and "No events match your search." are different messages (moved after the search row, F-212) | NFR-UX-03 | Done |
| A reversed date or price range shows an error and is not sent; a price that is not a price, such as "abc", gets the price message first and does not crash the page (F-60, F-212) | FR-SRCH-05 | Done |
| Pressing Enter in a filter field searches, like the Search button (F-214) | FR-UI-04 | Done |
| Choosing a category searches at once, with no Search press (F-220) | FR-UI-04 | Done |
| Clearing the filters shows all upcoming events | FR-UI-04 | Done |
| Each card shows its category badge and event code (F-212) | FR-UI-03 | Done |
| While a new page or new filters load, the old cards stay, faded and busy, with a small spinner by the result line (F-212) | NFR-UX-03 | Done |
| On phones a **Filters (n)** button shows and hides the fields other than Name, with `aria-expanded`; n counts the filters in use among them (F-212) | FR-UI-04, NFR-UX-01 | Done |
| Next and Previous load the right page; the result line says which events are shown, such as "Showing 21–40 of 45 events", and is `aria-live` (F-212) | FR-UI-11 | Done |
| Previous is disabled on the first page and Next on the last | FR-UI-11 | Done |
| Changing the filters goes back to the first page | FR-UI-11 | Done |
| Choosing a sort order sends it and goes back to the first page (moved before the next row, which needs the sort) | FR-UI-11, FR-UI-13 | Done |
| Moving to the next page keeps the filters and sort order | FR-UI-11, FR-SRCH-08 | Done |
| A page past the end loads the last page with events | FR-EVT-18 | Done |
| An older page that answers after a newer one is ignored: the newer page stays on screen (F-72) | FR-UI-04, FR-UI-11 | Done |
| A load error goes away when a later load succeeds, such as a new search after a failure (F-234) | NFR-UX-03 | Done |
| On phones, a message on a field inside the closed Filters panel opens the panel (F-234) | NFR-UX-01, FR-SRCH-05 | Done |
| When the pressed Previous or Next becomes disabled, focus moves to the result line (design 6, F-234) | NFR-UX-04 | Done |
| "No events match your search." has a Clear filters button that empties the fields and shows all upcoming events (design 4.3, F-234) | FR-UI-04 | Done |

### 12. Admin controls (Done)

| Test | Requirement | Status |
|---|---|---|
| `api/events`: createEvent sends POST /events with the seven fields; updateEvent sends PUT /events/{id} with the six fields and no seats; deleteEvent sends DELETE /events/{id}; addSeats sends POST /events/{id}/add-seats with `{ seats }` (F-126, F-240) | FR-EVT-01, FR-EVT-10, FR-EVT-12, FR-EVT-13 | Done |
| An admin sees Add event, Edit, Add seats and Delete | FR-UI-08 | Done |
| A user does not see them | FR-UI-08 | Done |
| The add form checks the limits, then creates an event | FR-UI-08, FR-EVT-23 | Done |
| A code that is taken shows next to the Code field | FR-EVT-02 | Done |
| The add form fills Code from Name, such as "ROCK-NIGHT" from "Rock Night" (only A-Z, 0-9 and "-", at most 50); the admin can change it, and once they have, a new Name does not overwrite it (F-249) | FR-EVT-01 | Done |
| The edit form opens with the current details and has no seats field | FR-UI-08, FR-EVT-10 | Done |
| Saving an edit sends the details without seats, shows "Event updated." and reloads the page (F-240) | FR-EVT-10 | Done |
| Edit, Add seats and Delete are disabled on a started event | FR-EVT-11, FR-EVT-20, FR-EVT-21 | Done |
| Deleting asks for confirmation first | FR-UI-08 | Done |
| Delete event removes it, shows "Event deleted." and reloads the page (F-240) | FR-EVT-12 | Done |
| Shows why an event with bookings cannot be deleted | FR-EVT-12, NFR-UX-03 | Done |
| Add seats updates the seats shown on the card | FR-EVT-13 | Done |
| Add seats does not allow a total over 100000 | FR-EVT-22 | Done |
| While an admin dialog's request runs, its submit button stays focused, is `aria-disabled` with text such as "Adding…", and a second click sends nothing (F-247) | NFR-UX-05 | Done |
| A 403 in an admin dialog shows "You no longer have permission for this action." in the dialog (moved from section 6, F-117) | FR-ROLE-05, NFR-UX-03 | Done |
| Edit, Delete and Add seats each give their own message for 409 `EVENT_STARTED`, such as "This event has started, so it can no longer be deleted." (design 4.6, F-264) | FR-EVT-11, FR-EVT-20, FR-EVT-21 | Done |
| Edit and Delete on an event that is gone (404) say so, such as "This event was already deleted.", close and reload the page (design 4.6, F-264) | NFR-UX-03 | Done |
| The Add seats dialog shows the new total as the number changes: "New total: 170 seats." (design 4.6, F-264) | FR-EVT-13 | Done |
| Add seats is disabled on an event that already has 1,00,000 seats (design 4.6, F-264) | FR-EVT-22 | Done |
| A page that fails while drawing shows "Something went wrong. Reload the page." with a Reload page button, and the header stays (F-269) | NFR-UX-03 | Done |

### 13. Booking (Done)

| Test | Requirement | Status |
|---|---|---|
| `api/bookings`: bookEvent sends POST /events/{id}/book with exactly `{ tickets }` as a number (F-126) | FR-BOOK-01 | Done |
| The user chooses the number of tickets and books | FR-UI-05 | Done |
| The estimated total updates exactly as tickets change | NFR-DATA-04, FR-BOOK-06 | Done |
| The dialog does not allow more tickets than seats left | FR-BOOK-03 | Done |
| The seats shown go down after booking | FR-UI-05 | Done |
| Shows the server's error, such as not enough seats | NFR-UX-03 | Done |
| Book is disabled and says "Sold out" when no seats are left | FR-UI-06 | Done |
| The seats badge says "Only 5 seats left" at 10 or fewer, and "Only 1 seat left" for one (design 4.3, F-264) | FR-UI-06 | Done |
| Book is disabled and says "Started" when the event has started | FR-UI-06 | Done |
| Book becomes disabled when the event starts while the page is open (30-second clock) | FR-UI-06 | Done |
| Confirm is disabled and says "Booking…" while the request runs | NFR-UX-05 | Done |
| The booking dialog gives its own message for 409 `EVENT_STARTED` ("This event has already started, so it can no longer be booked.", Confirm stays disabled) and for 404 ("This event no longer exists.", the page reloads) (design 4.4, F-283) | FR-BOOK-04, NFR-UX-03 | Done |
| Confirm turns "Started" and is disabled when the event starts while the booking dialog is open (design 4.3, F-283) | FR-UI-06 | Done |
| Fewer tickets is disabled at 1 (design 7, F-283) | FR-BOOK-02 | Done |
| The booking dialog shows the seats left, and after a reload uses the page's fresh event for them and for the most tickets (design 7, F-283) | FR-BOOK-03 | Done |
| When the step button just pressed becomes disabled (Fewer tickets at 1, More tickets at the most), focus moves to Tickets (F-305) | NFR-UX-05 | Done |

### 14. My Bookings (Done)

| Test | Requirement | Status |
|---|---|---|
| `api/bookings`: myBookings sends GET /bookings/me with limit 20 and the offset (F-126, F-290) | FR-BOOK-08, FR-UI-12 | Done |
| `api/bookings`: cancelBooking sends POST /bookings/{id}/cancel with no body (F-126, F-290) | FR-CANC-01 | Done |
| Lists the user's bookings, newest first | FR-UI-07, FR-BOOK-09 | Done |
| While the first page loads, the list has `aria-busy`, grey rows in the bookings' shape and the hidden text "Loading bookings" (F-255) | NFR-UX-03 | Done |
| Shows Cancel on a confirmed booking for an upcoming event | FR-UI-07 | Done |
| Hides Cancel on a cancelled booking | FR-UI-07 | Done |
| Hides Cancel when the event has started | FR-UI-07 | Done |
| Cancelling asks for confirmation first | FR-UI-07 | Done |
| Cancelling shows the booking as cancelled | FR-UI-07, FR-CANC-01 | Done |
| Next and Previous load the right page of bookings | FR-UI-12 | Done |
| Previous is disabled on the first page of bookings and Next on the last | FR-UI-12 | Done |
| An older page of bookings that answers after a newer one is ignored: the newer page stays on screen (F-72) | FR-UI-12 | Done |
| The booking toast has a link to My Bookings (design 4.4, F-283) | FR-UI-05 | Done |
| While a cancel runs, Cancel booking says "Cancelling…", both dialog buttons wait, and Escape does nothing (design 4.5, F-305) | NFR-UX-05 | Done |
| A cancel that fails closes the dialog, shows the alert above the table with focus on it, and reloads the list: `ALREADY_CANCELLED` "This booking was already cancelled.", `EVENT_STARTED` "This event has started, so the booking can no longer be cancelled.", 404 "This booking could not be found." (design 4.5, F-305) | FR-CANC-02, FR-CANC-03, FR-CANC-04, NFR-UX-03 | Done |
| A list that fails to load shows an alert with Try again, which loads it again (design 4.5, F-305) | NFR-UX-03 | Done |
| With no bookings the page says "You have no bookings yet." with a Browse events link, and shows no table, result line or pagination (design 4.5, F-305) | FR-UI-07 | Done |
| Cancel goes and "Event started" shows when the event starts while the page is open (30-second clock) (design 4.5, F-305) | FR-UI-07, FR-CANC-03 | Done |

### 15. Extras (Closed, F-343)

| Test | Requirement | Status |
|---|---|---|
| Cancel disappears when an event starts while My Bookings is open | FR-UI-07 | Covered (F-343): section 14's 'Cancel goes and "Event started" shows when the event starts while the page is open, within 30 seconds' |
| Filters, sort and page are read from the URL when the page opens | FR-UI-11 | Not built: moved to the README's Future work (F-343) |
| A dialog returns focus to the button that opened it, and Escape closes it | NFR-UX-04 | Covered (F-343): 'the Make user dialog starts on Cancel; $how closes it with no request and focus goes back' (its Escape case) and 'Cancel asks first; Keep booking closes the question, sends nothing and returns focus to Cancel', both on the shared Dialog |

### 16. Refresh token (Done)

| Test | Requirement | Status |
|---|---|---|
| `api/auth`: refresh sends POST /auth/refresh with no body and no token (F-126, F-315) | FR-AUTH-07 | Done |
| `api/auth`: logout sends POST /auth/logout with no body (F-126, F-315) | FR-AUTH-09 | Done |
| A request that gets 401 `INVALID_TOKEN` refreshes once and is retried | FR-UI-10 | Done |
| A retried request that gets 401 again logs out, with no second refresh (design 5, F-315) | FR-UI-10, FR-AUTH-08 | Done |
| Several failed requests at once cause only one refresh | FR-UI-10 | Done |
| A 401 for the old token that comes after the refresh has finished is sent again with the new token, with no second refresh (F-322) | FR-UI-10 | Done |
| A refresh that finishes after Log out or a new login keeps no token, and the requests waiting on it fail (F-322) | FR-AUTH-09, NFR-SEC-07 | Done |
| The user is sent to the login page when refresh fails | FR-UI-10, FR-AUTH-08 | Done |
| Login's 401 `INVALID_CREDENTIALS` and refresh's own 401 never start a refresh (design 5, F-315) | FR-UI-10 | Done |
| Reloading the page keeps the user logged in | FR-UI-10 | Done |
| On start a full-page spinner shows until refresh and `/auth/me` are done; if refresh fails, login opens with no message (design 5, F-315) | FR-UI-10, NFR-UX-03 | Done |
| Log out first sends POST /auth/logout, and still logs out here if that fails (design 3, F-315) | FR-AUTH-09 | Done |

### 17. Section-end fixes (Done)

| Test | Requirement | Status |
|---|---|---|
| While the logout call runs, Log out says "Logging out…" and more clicks send nothing (F-192, F-330) | FR-UI-02 | Done |
| `api/auth`: logout gives up after 5 s with no answer, so Log out still logs out here (`AbortSignal.timeout`, F-330) | FR-AUTH-09 | Done |
| While an event is being deleted, Keep event and Escape do nothing (`waitWhileBusy` by default, F-330) | NFR-UX-05 | Done |
| While a role is being changed, the safe button and Escape do nothing (`waitWhileBusy` by default, F-330) | NFR-UX-05 | Not needed (F-334): the Make user dialog closes on confirm, and the row's "Saving…" waits instead, already tested |
| Fewer and More clear "Only N seats are left." as typing does (F-330) | FR-UI-05 | Done |

### 18. Lighthouse CI (Done, F-338)

| Test | Requirement | Status |
|---|---|---|
| Lighthouse CI on the built app's `/login` and `/register` (mobile) fails below 90 in accessibility; performance, best practices and SEO only warn | NFR-UX-04 | Done |

## Step 6: Refresh token and logout (extra)

### Backend: `tests/test_refresh.py`, `tests/test_logout.py` and `tests/test_database_rules.py`

| Test | Expected | Requirement | Status |
|---|---|---|---|
| `test_login_sets_refresh_cookie` | `HttpOnly`, `SameSite=Strict`, path `/api/auth`, 1 day | NFR-SEC-06 || Done |
| `test_refresh_cookie_is_secure_in_production` | `Secure` is set when the production setting is on | NFR-SEC-06 || Done |
| `test_database_stores_only_hash_of_refresh_token` | The token itself is not in the table | NFR-SEC-06 || Done |
| `test_database_allows_one_refresh_token_per_user` | In `test_database_rules.py`: a second row for the same user gets `IntegrityError` from `uq_refresh_tokens_user_id` (decision 139) | FR-AUTH-11 | |
| `test_refresh_returns_working_access_token` | 200, and the new token works on `/auth/me` | FR-AUTH-07 || Done |
| `test_token_responses_are_not_cached` | Login and refresh answer with `Cache-Control: no-store`, so no cache, such as Vercel's CDN, keeps a token. Parametrized: `login`, `refresh` (decision 139) | NFR-SEC-06 || Done |
| `test_refresh_rejects_missing_cookie` | 401 `INVALID_REFRESH_TOKEN` | FR-AUTH-08 || Done |
| `test_refresh_rejects_unknown_token` | 401 `INVALID_REFRESH_TOKEN` | FR-AUTH-08 || Done |
| `test_refresh_rejects_expired_token` | 401 `INVALID_REFRESH_TOKEN` | FR-AUTH-08 || Done |
| `test_refresh_does_not_extend_expiry` | `expires_at` stays the same, and the answer sets no new cookie | NFR-SEC-02 || Done |
| `test_login_replaces_earlier_refresh_token` | The earlier token gets 401 | FR-AUTH-11 || Done |
| `test_login_keeps_refresh_tokens_of_other_users` | Another user can still refresh | FR-AUTH-11 || Done |
| `test_logout_clears_cookie` | 204, and the cookie is cleared | FR-AUTH-09 || Done |
| `test_refresh_after_logout_is_rejected` | 401, even when the old cookie is sent again | FR-AUTH-09 || Done |
| `test_logout_without_cookie_succeeds` | 204 | FR-AUTH-09 || Done |

### Frontend

The frontend tests for Step 6 are in Step 5, section 16, so that every frontend test is in one list.

## Checked without automated tests

| Requirement | How we check it |
|---|---|
| NFR-SEC-03 Secrets are not committed | Review `git status` and `.gitignore` before each commit, and keep a `.env.example` with no real values |
| NFR-DATA-03 Data survives a restart | Restart the database container and check that the data is still there |
| NFR-PERF-01 Indexes support list and search | Run `EXPLAIN` on both queries with `enable_seqscan` off, because PostgreSQL skips indexes on small tables, and check that the indexes are used |
| NFR-UX-01, NFR-UX-02 Design and responsiveness | Look at every page at 360 px, 768 px and 1280 px |
| NFR-UX-04 Labels and keyboard use | Tests find fields by their label. Go through each form using only the keyboard. |
| NFR-TEST-01, NFR-TEST-02, NFR-TEST-04 Test process | Read the tests and the commit history, and compare the tests with this plan |
| NFR-MAINT-01 to NFR-MAINT-03 Code quality and migrations | Review in each refactor step |
