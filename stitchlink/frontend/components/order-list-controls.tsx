'use client'

import { ORDER_STATUSES, type Status } from '../types'
import {
  areFiltersDefault,
  defaultOrderFilters,
  type OrderFilters,
  type PaymentFilter,
  type SortOrder,
} from '../order-view'

type Props = {
  filters: OrderFilters
  onChange: (next: OrderFilters) => void
  resultCount: number
  totalCount: number
  // Hide the status dropdown where the list is already limited to one status (Completed Orders page).
  showStatus?: boolean
  // True when something outside these controls also narrows the list (e.g. a dashboard card).
  isFiltered?: boolean
  onReset?: () => void
}

export function OrderListControls({
  filters,
  onChange,
  resultCount,
  totalCount,
  showStatus = true,
  isFiltered,
  onReset,
}: Props) {
  const set = <K extends keyof OrderFilters>(key: K, value: OrderFilters[K]) =>
    onChange({ ...filters, [key]: value })
  const filtered = isFiltered ?? !areFiltersDefault(filters)
  const reset = onReset ?? (() => onChange(defaultOrderFilters))

  return (
    <div className="order-controls" role="search">
      <label className="order-controls-search">
        <span className="visually-hidden">Search orders</span>
        <input
          type="search"
          value={filters.query}
          placeholder="Search name, email, order name, item or order ID"
          onChange={event => set('query', event.target.value)}
        />
      </label>

      <div className={`order-controls-selects${showStatus ? '' : ' two-columns'}`}>
        {showStatus && (
          <label>
            <span>Order status</span>
            <select
              value={filters.status}
              onChange={event => set('status', event.target.value as Status | 'all')}
            >
              <option value="all">All statuses</option>
              {ORDER_STATUSES.map(status => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
        )}

        <label>
          <span>Payment status</span>
          <select
            value={filters.payment}
            onChange={event => set('payment', event.target.value as PaymentFilter)}
          >
            <option value="all">All</option>
            <option value="paid">Paid</option>
            <option value="unpaid">Unpaid</option>
          </select>
        </label>

        <label>
          <span>Sort by</span>
          <select value={filters.sort} onChange={event => set('sort', event.target.value as SortOrder)}>
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>
        </label>
      </div>

      <p className="order-controls-count" aria-live="polite">
        Showing {resultCount} of {totalCount} {totalCount === 1 ? 'order' : 'orders'}
        {filtered && (
          <>
            {' · '}
            <button type="button" className="text-button order-controls-reset" onClick={reset}>
              Reset filters
            </button>
          </>
        )}
      </p>
    </div>
  )
}