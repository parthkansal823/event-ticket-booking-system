# Design reference

Mockups made with Google Stitch from `frontend-design.md` section 7, then corrected by the
reviewer chat where they broke the design doc, and rendered as images in `screens/`.

- **This is a visual reference only.** `frontend-design.md` stays the source of truth.
  Where a screen and the doc disagree, ask Parth; never follow the screen silently.
- **No Stitch code goes into the project.** Its HTML used Tailwind v3 from a CDN and its own
  token names. Build every component test-first with the project's Tailwind v4 `@theme`
  tokens (`brand`, `brand-hover`, `brand-soft`, `brand-ring`, `accent-start`, `accent-end`).
- **Fonts and icons:** the images use Inter and Material Symbols only so they render. The app
  keeps the system font stack (section 7) and draws the few icons it needs (calendar, map
  pin, alert, check, close, chevron, search) as inline SVG with `aria-hidden="true"`.
  No web font, no icon font, no request to a third party.

## Logo (`logo/`)

| File | Use |
|---|---|
| `logo-mark.svg` | The header mark, 28 px, next to the app name. A white ticket (notches, perforation and a small star) on a rounded orange tile, 1.3 KB. In the header it is decorative: `aria-hidden="true"`, because the app name beside it is the text. |
| `favicon.svg` | The browser tab icon. The same ticket without the star and dots, so it stays clear at 16 px. Link it from `index.html` with `<link rel="icon" type="image/svg+xml" href="/favicon.svg">`. |
| `logo-preview.png` | Both marks at 16 to 128 px, on white, cream and dark, and in a browser tab. |

The tile gradient runs from `#CA3500` (the brand colour) to `#FF8A00`. It is darker than
the header stripe (`#FF6900` to `#FFB900`) on purpose: white on the lighter stripe colours
has too little contrast for a shape that has to read at 16 px. Both are only decoration,
never behind text.

The Stitch export used a 766 KB, 1024 px PNG for the logo. Do not use it.

## Screens (`screens/`)

| File | What it shows |
|---|---|
| `upcoming_events.jpg` | Dashboard for a user |
| `upcoming_events_admin.jpg` | Dashboard for an admin, with a started card |
| `upcoming_events_booked_toast.jpg` | Toast after booking |
| `upcoming_events_empty_search.jpg` | No events match the filters |
| `book_tickets_dialog.jpg`, `book_tickets_dialog_error.jpg` | Booking dialog, and with a 409 NOT_ENOUGH_SEATS alert |
| `log_in.jpg`, `create_account.jpg` | Login and register |
| `my_bookings.jpg`, `my_bookings_mobile.jpg` | My bookings on desktop and phone |
| `users_root.jpg` | Root's user list |
| `admin_*_dialog.jpg`, `cancel_booking_dialog.jpg` | Add, edit, add seats, delete, cancel dialogs |
| `*_mobile.jpg` | Phone layouts at 360 px (dashboard, open filters, open menu, booking dialog) |

## Take from the screens

- **Event card:** category badge left, code right (small, grey); name; date and venue rows
  with small line icons; a divider; price with "per ticket" under it, seats badge on the
  right; full-width Book. Admin actions as a centred row of small text buttons with "·".
- **Filter panel:** one white card. Row 1: Name, Venue, Category. Row 2: From date,
  To date, Min price, Max price, then Clear filters and Search on the right. All labels in
  one style, so the row lines up. "Price range" is the fieldset's legend for screen readers
  only. On a phone: Name, then "Filters (n)" beside Search; the open panel stacks the
  fields and ends with Clear filters and Search side by side.
- **Result line:** "Showing 1–20 of 35 events" small and secondary on the left, "Sort" and
  its select on the right; stacked on a phone.
- **Header:** 3 px gradient stripe on top, logo and app name left, nav centred with the
  active link in brand colour and a 2 px brand underline, name, role badge and Log out right.
  On a phone the open menu lists the links (current one on brand-soft), then
  "Signed in as {name}" with Log out. The button keeps the name "Menu" when open
  (`aria-expanded="true"`); a small × icon inside is fine.
- **Tables:** header row on brand-soft (`#FFF7ED`), 1 px dividers, event name semibold with
  the code under it in small grey text. **Phone cards for My bookings:** title and status
  badge on top, label/value rows, full-width Cancel.
- **Dialogs:** title left, a bordered square close button right; a divider above the footer;
  Cancel (secondary) then the main action, right-aligned. **Toast:** white card with a
  border, green check in a soft green circle, the message, "View my bookings", and ×.
- **Sizes:** 30 px page title, 20 px card padding, 24 px gaps, 12 px card radius, 8 px
  control radius, 44 px controls. These match section 7.

## What was corrected in these screens

| # | Stitch had | Now | Why |
|---|---|---|---|
| 1 | Min and Max price with placeholders only | Visible labels "Min price" and "Max price" | Section 7: a field always has a visible label. Tests find fields by label |
| 2 | "Started" Book button white with a border | The same filled disabled style as "Sold out" | One disabled style, with the reason as the text |
| 3 | Edit, Add seats and Delete looked enabled on a started card | Visibly disabled | Decision 64; they also point to the "Started" badge with `aria-describedby` |
| 4 | Started card on `slate-100` | Started card on `slate-50` (`#F8FAFC`) | **Change to section 7.** On `slate-100` the `slate-100` badge and disabled button disappear into the card |
| 5 | "Free (₹0.00)" as a booking total | "₹0.00" | "Free" is only for an event's price (`formatEventPrice`); totals use `formatMoney` |
| 6 | Admin badge sky blue in one place, grey in another | Admin and Root `brand` on `brand-soft`, User neutral, everywhere | Sky blue is the Conference category colour. Badges at 14 px like every badge |
| 7 | Mobile menu button renamed "Close" when open | Stays "Menu" | One accessible name; the state is `aria-expanded` |
| 8 | 766 KB PNG logo | `logo/logo-mark.svg` (1.3 KB) and `logo/favicon.svg` | Sharp at every size, tiny, no image request |

Row 4 changes the design doc: section 7's "Started card surface" becomes `slate-50`
(`#F8FAFC`). Secondary text (`slate-600`) on it is about 7.2:1, well above 4.5:1.
