'use client'

import { useState } from 'react'
import useSWR from 'swr'
import {
  listOrderNotices,
  markAllOrderNoticesRead,
  markOrderNoticeRead,
  type OrderNotice,
} from '../../database/repositories/notifications'

type OrderNoticesBellProps = {
  userId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

function formatNoticeTime(value: unknown) {
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof value.toDate === 'function'
  ) {
    return value.toDate().toLocaleString()
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const date = new Date(value)
    if (!Number.isNaN(date.getTime())) return date.toLocaleString()
  }
  return ''
}

export function OrderNoticesBell({ userId, open, onOpenChange }: OrderNoticesBellProps) {
  const [actionError, setActionError] = useState('')
  const { data: notices = [], error, isLoading, mutate } = useSWR(
    `order-notices-${userId}`,
    () => listOrderNotices(userId)
  )
  const unreadCount = notices.filter(notice => !notice.read).length

  async function markRead(notice: OrderNotice) {
    if (notice.read) return
    setActionError('')
    try {
      await markOrderNoticeRead(userId, notice.id)
      await mutate()
    } catch {
      setActionError('That update could not be marked as read.')
    }
  }

  async function markAllRead() {
    setActionError('')
    try {
      await markAllOrderNoticesRead(userId, notices)
      await mutate()
    } catch {
      setActionError('Those updates could not be marked as read.')
    }
  }

  return (
    <div className="notice-bell">
      <button
        className="header-icon-button notice-bell-button"
        type="button"
        aria-expanded={open}
        aria-controls="order-notices"
        aria-label={
          unreadCount
            ? `Order updates, ${unreadCount} unread`
            : 'Order updates'
        }
        onClick={() => onOpenChange(!open)}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M6 9a6 6 0 1 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9" />
          <path d="M10 20a2 2 0 0 0 4 0" />
        </svg>
        <span>Updates</span>
        {unreadCount > 0 && <span className="notification-dot" />}
      </button>
      {open && (
        <>
          <button
            className="notice-backdrop"
            type="button"
            aria-label="Close order updates"
            onClick={() => onOpenChange(false)}
          />
          <section className="notice-panel" id="order-notices" aria-label="Order updates">
            <div className="notice-panel-heading">
              <h2>Order updates</h2>
              {unreadCount > 0 && (
                <button className="text-button" type="button" onClick={() => void markAllRead()}>
                  Mark all read
                </button>
              )}
            </div>
            {isLoading && <p>Loading updates…</p>}
            {error && (
              <p className="form-error" role="alert">
                Order updates could not be loaded.
              </p>
            )}
            {actionError && (
              <p className="form-error" role="alert">
                {actionError}
              </p>
            )}
            {!isLoading && !error && !notices.length && (
              <p>No order updates yet. A notice appears here when the shop updates your order.</p>
            )}
            <ul className="notice-list">
              {notices.map(notice => (
                <li key={notice.id}>
                  <button
                    type="button"
                    className={notice.read ? 'notice-item' : 'notice-item unread'}
                    onClick={() => void markRead(notice)}
                  >
                    <strong>{notice.title}</strong>
                    <span>{notice.message}</span>
                    {formatNoticeTime(notice.createdAt) && (
                      <small>{formatNoticeTime(notice.createdAt)}</small>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  )
}
