import { useState, type FormEvent } from 'react'
import type { Category, EventFilters } from '../../api/types'
import { Button } from '../../components/Button'
import { Select } from '../../components/Select'
import { TextField } from '../../components/TextField'
import { endOfLocalDay, startOfLocalDay } from '../../lib/dates'
import { EVENT_TEXT_MAX } from '../../lib/limits'
import { CURRENCY_SYMBOL, isMinPriceAfterMax } from '../../lib/money'
import { validateEventPrice } from '../../lib/validation'
import { CATEGORY_LABELS } from './categories'

interface Fields {
  name: string
  venue: string
  category: Category | ''
  dateFrom: string
  dateTo: string
  priceMin: string
  priceMax: string
}

type Errors = Partial<Record<'priceMin' | 'priceMax' | 'dateTo', string>>

const RANGE_REVERSED = 'The start must not be after the end.'

// FR-SRCH-05. Each price is checked before the range: comparing "abc" as money would throw (F-60).
// A range message goes on the range's end field, next to the range.
function check(fields: Fields): Errors {
  const errors: Errors = {}
  if (fields.priceMin) errors.priceMin = validateEventPrice(fields.priceMin)
  if (fields.priceMax) errors.priceMax = validateEventPrice(fields.priceMax)
  if (fields.priceMin && fields.priceMax && !errors.priceMin && !errors.priceMax) {
    if (isMinPriceAfterMax(fields.priceMin, fields.priceMax)) errors.priceMax = RANGE_REVERSED
  }
  // Dates in YYYY-MM-DD compare correctly as text.
  if (fields.dateFrom && fields.dateTo && fields.dateFrom > fields.dateTo) errors.dateTo = RANGE_REVERSED
  return errors
}

const EMPTY: Fields = { name: '', venue: '', category: '', dateFrom: '', dateTo: '', priceMin: '', priceMax: '' }

// The filters as the API takes them. A field left empty is no filter, so it is left out; an
// empty date never reaches the date helpers, which throw on "" (F-60).
function toFilters(fields: Fields): EventFilters {
  const filters: EventFilters = {}
  const name = fields.name.trim()
  const venue = fields.venue.trim()
  if (name) filters.name = name
  if (venue) filters.venue = venue
  if (fields.category) filters.category = fields.category
  // Whole local days: From is the start of that day, To its end (frontend-design.md 5).
  if (fields.dateFrom) filters.date_from = startOfLocalDay(fields.dateFrom)
  if (fields.dateTo) filters.date_to = endOfLocalDay(fields.dateTo)
  // Prices go as typed, never through Number (NFR-DATA-04).
  if (fields.priceMin) filters.price_min = fields.priceMin
  if (fields.priceMax) filters.price_max = fields.priceMax
  return filters
}

// frontend-design.md 4.3: filters apply when Search is pressed, not on each key.
export function FilterPanel({ onSearch }: { onSearch: (filters: EventFilters) => void }) {
  const [fields, setFields] = useState<Fields>(EMPTY)
  const [errors, setErrors] = useState<Errors>({})
  const [open, setOpen] = useState(false)
  // Filters in use among the fields the phone button hides, as last searched.
  const [inUse, setInUse] = useState(0)

  function set<K extends keyof Fields>(key: K, value: Fields[K]) {
    setFields((current) => ({ ...current, [key]: value }))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    search(fields)
  }

  // Search, Enter and a new category all come here, so they go through the same checks.
  function search(current: Fields) {
    const found = check(current)
    setErrors(found)
    if (Object.values(found).some(Boolean)) {
      // Every message is on a field the phone button hides, so open it, or Search would seem to
      // do nothing (F-234). From 768 px the fields show anyway.
      setOpen(true)
      return
    }
    const filters = toFilters(current)
    setInUse(Object.keys(filters).filter((key) => key !== 'name').length)
    onSearch(filters)
  }

  // Removes every filter at once and shows the plain list (frontend-design.md 6).
  function clear() {
    setFields(EMPTY)
    setErrors({})
    setInUse(0)
    onSearch({})
  }

  return (
    <form
      role="search"
      aria-label="Filter events"
      onSubmit={submit}
      className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-6"
    >
      <div className="md:col-span-2">
        <TextField
          id="filter-name"
          label="Name"
          value={fields.name}
          maxLength={EVENT_TEXT_MAX}
          placeholder="Search by event name"
          onChange={(event) => set('name', event.target.value)}
        />
      </div>
      {/* Phones show Name and this button; it opens the other fields in place (frontend-design.md 4.3). */}
      <Button
        variant="secondary"
        type="button"
        aria-expanded={open}
        aria-controls="filter-more"
        onClick={() => setOpen((isOpen) => !isOpen)}
        className="md:hidden"
      >
        {inUse > 0 ? `Filters (${inUse})` : 'Filters'}
      </Button>
      {/* From 768 px, display: contents puts these fields straight into the panel's grid. */}
      <div id="filter-more" className={`${open ? 'grid' : 'hidden'} gap-4 md:contents`}>
        <div className="md:col-span-2">
          <TextField
            id="filter-venue"
            label="Venue"
            value={fields.venue}
            maxLength={EVENT_TEXT_MAX}
            placeholder="City or venue name"
            onChange={(event) => set('venue', event.target.value)}
          />
        </div>
        <div className="space-y-1 md:col-span-2">
          <label htmlFor="filter-category" className="block text-sm font-medium text-slate-900">
            Category
          </label>
          <Select
            id="filter-category"
            value={fields.category}
            onChange={(event) => {
              // A choice in a list is one action, so it searches at once, like Sort (F-220).
              const next = { ...fields, category: event.target.value as Category | '' }
              setFields(next)
              search(next)
            }}
          >
            <option value="">Any</option>
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <TextField
          id="filter-date-from"
          label="From date"
          type="date"
          value={fields.dateFrom}
          onChange={(event) => set('dateFrom', event.target.value)}
        />
        <TextField
          id="filter-date-to"
          label="To date"
          type="date"
          value={fields.dateTo}
          error={errors.dateTo}
          onChange={(event) => set('dateTo', event.target.value)}
        />
        <TextField
          id="filter-price-min"
          label="Min price"
          inputMode="decimal"
          prefix={CURRENCY_SYMBOL}
          value={fields.priceMin}
          error={errors.priceMin}
          onChange={(event) => set('priceMin', event.target.value)}
        />
        <TextField
          id="filter-price-max"
          label="Max price"
          inputMode="decimal"
          prefix={CURRENCY_SYMBOL}
          value={fields.priceMax}
          error={errors.priceMax}
          onChange={(event) => set('priceMax', event.target.value)}
        />
      </div>
      <div className="flex items-end justify-end gap-3 md:col-span-2">
        <Button variant="secondary" type="button" onClick={clear}>
          Clear filters
        </Button>
        <Button type="submit">Search</Button>
      </div>
    </form>
  )
}
