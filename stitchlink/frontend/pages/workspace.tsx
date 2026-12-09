'use client'

import { describePayment } from '../checkout/payment'
import { FormEvent, type ReactNode, useEffect, useState } from 'react'
import useSWR from 'swr'
import { listOrders, removeOrder, updateOrderDetails, updateOrderStatus } from '../../database/repositories/orders'
import { createOrderNotice } from '../../database/repositories/notifications'
import { notifyOrderByEmail } from '../order-notifications'
import { pickupStatuses, returnStatuses, sortNewestFirst } from '../order-filters'
import {
  applyOrderFilters,
  areFiltersDefault,
  defaultOrderFilters,
  formatPlaced,
  getCheckoutEmail,
  getCheckoutPhone,
  getCustomerName,
  getPaymentLabel,
  money,
  type OrderFilters,
} from '../order-view'
import { OrderDangerZone } from '../components/order-danger-zone'
import { OrderListControls } from '../components/order-list-controls'
import { OrderPrintActions } from '../components/order-print-actions'
import { OrderRow } from '../components/order-row'
import type { Order, Service, Status, UserProfile } from '../types'
import { OrderPhotoGallery, countOrderPhotos } from '../components/order-photos'
import { sampleServices } from '../../backend/data/sample'
import { MULTI_ITEM_PICKUP_DISCOUNT_PERCENT, pickupFeeCents, splitOrderTotal } from '../../backend/data/pricing'

type OrderEdits = Partial<Pick<Order, 'notes' | 'price' | 'pickup' | 'pickupWindow' | 'estimatedReturn'>>

type View = 'dashboard' | 'orders' | 'completed' | 'create' | 'profile' | 'settings'

type WorkspaceProps = {
  view: View
  profile: UserProfile
  onNavigate: (view: View) => void
  onLogout: () => void
}

const workflowStatuses: Status[] = [
  'Order Received',
  'Pickup Scheduled',
  'Picked Up',
  'In Progress',
  'Ready for Return',
  'Out for Delivery',
  'Completed',
]

const readyStatuses: Status[] = ['Ready for Return', 'Out for Delivery', 'Completed']

function toDateInput(pickup: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(pickup) ? pickup : ''
}

function formatPickupLabel(pickup: string) {
  if (!pickup) return 'to be scheduled'
  if (/^\d{4}-\d{2}-\d{2}$/.test(pickup)) {
    return new Date(`${pickup}T00:00:00`).toLocaleDateString()
  }
  return pickup
}

function noticeForStatus(orderId: string, status: Status) {
  const ready = readyStatuses.includes(status)
  return {
    orderId,
    title: ready ? 'Your order is ready' : 'Order update',
    message: ready
      ? `Order ${orderId} is ${status}.`
      : `Order ${orderId} is now ${status}.`,
  }
}

function PageShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="workspace-page">
      <section className="workspace-card">
        <h1>{title}</h1>
        {children}
      </section>
    </main>
  )
}

function StatusBadge({ status }: { status: Status }) {
  return (
    <span
      className={`status-badge status-${status.toLowerCase().replaceAll(' ', '-')}`}
    >
      {status}
    </span>
  )
}

function formatAddress(address: { street: string; city: string; postcode: string }) {
  return [address.street, address.city, address.postcode].filter(Boolean).join(', ')
}

function Dashboard({
  orders,
  allOrders,
  completedCount,
  onSelect,
  onFilter,
  onCompleted,
  onViewAll,
}: {
  orders: Order[]
  allOrders: Order[]
  completedCount: number
  onSelect: (order: Order) => void
  onFilter: (filter: 'all' | 'pickup' | 'return') => void
  onCompleted: () => void
  onViewAll: (filters: OrderFilters) => void
}) {
  const [filters, setFilters] = useState<OrderFilters>(defaultOrderFilters)
  const matches = applyOrderFilters(allOrders, filters)
  const recentOrders = matches.slice(0, 5)

  const metrics: [string, number, () => void][] = [
    ['Total Orders', allOrders.length, () => onFilter('all')],
    [
      'Ready for Pickup',
      orders.filter(order => pickupStatuses.includes(order.status)).length,
      () => onFilter('pickup'),
    ],
    [
      'Ready for Return',
      orders.filter(order => returnStatuses.includes(order.status)).length,
      () => onFilter('return'),
    ],
    ['Completed Orders', completedCount, onCompleted],
  ]

  return (
    <PageShell title="Dashboard">
      <div className="metric-grid">
        {metrics.map(([label, value, onClick]) => (
          <button
            type="button"
            className="metric-card"
            key={label}
            onClick={onClick}
          >
            <span>{label}</span>
            <strong>{value}</strong>
          </button>
        ))}
      </div>

      <div className="section-heading dashboard-section-heading">
        <h2>Recent Orders</h2>
        <button type="button" className="text-button" onClick={() => onViewAll(filters)}>
          View All
        </button>
      </div>

      <OrderListControls
        filters={filters}
        onChange={setFilters}
        resultCount={recentOrders.length}
        totalCount={matches.length}
      />

      <div className="order-table-wrap">
        <table className="order-table">
          <thead>
            <tr>
              <th>Order #</th>
              <th>Customer</th>
              <th>Placed</th>
              <th>Item</th>
              <th>Total</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {recentOrders.map(order => {
              const placed = formatPlaced(order)
              const payment = getPaymentLabel(order)
              return (
                <tr key={`${order.ownerId}-${order.id}`}>
                  <td>{order.id}</td>
                  <td>
                    <strong>{getCustomerName(order)}</strong>
                    <br />
                    <small>{getCheckoutEmail(order) || 'No email on order'}</small>
                  </td>
                  <td>
                    {placed.date}
                    {placed.time && (
                      <>
                        <br />
                        <small>{placed.time}</small>
                      </>
                    )}
                  </td>
                  <td>{order.service}</td>
                  <td>
                    <strong>{money(order.price)}</strong>
                    <br />
                    <span className={`payment-pill payment-${payment.toLowerCase()}`}>{payment}</span>
                  </td>
                  <td>
                    <StatusBadge status={order.status} />
                  </td>
                  <td>
                    <button
                      className="table-action"
                      onClick={() => onSelect(order)}
                    >
                      Details
                    </button>
                  </td>
                </tr>
              )
            })}
            {!recentOrders.length && (
              <tr>
                <td colSpan={7}>
                  {areFiltersDefault(filters)
                    ? 'No orders yet.'
                    : 'No orders match these filters.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </PageShell>
  )
}

function Orders({
  title,
  emptyText,
  orders,
  selectedOrder,
  onSelect,
  onBack,
  onStatusChange,
  onSaveDetails,
  onDelete,
  actionError,
  notice,
  filters,
  onFiltersChange,
  totalCount,
  showStatusFilter,
  groupLabel,
  onClearGroup,
  isFiltered,
  onResetFilters,
  onBackToDashboard,
}: {
  title: string
  emptyText: string
  orders: Order[]
  selectedOrder?: Order
  onSelect: (order: Order) => void
  onBack: () => void
  onStatusChange: (ownerId: string, id: string, status: Status) => void
  onSaveDetails: (ownerId: string, id: string, changes: OrderEdits) => Promise<void>
  onDelete: (ownerId: string, id: string) => Promise<void>
  actionError: string
  notice: string
  filters: OrderFilters
  onFiltersChange: (filters: OrderFilters) => void
  totalCount: number
  showStatusFilter: boolean
  groupLabel?: string
  onClearGroup: () => void
  isFiltered: boolean
  onResetFilters: () => void
  onBackToDashboard: () => void
}) {
  return (
    <PageShell title={title}>
      <div className="back-to-dashboard">
        <button
          type="button"
          className="button button-secondary"
          onClick={onBackToDashboard}
        >
          ← Back to Dashboard
        </button>
      </div>

      {actionError && (
        <p className="form-error" role="alert">
          {actionError}
        </p>
      )}

      {notice && (
        <p className="success-message" role="status">
          {notice}
        </p>
      )}

      {groupLabel && (
        <p className="order-group-note">
          Showing {groupLabel} only.{' '}
          <button type="button" className="text-button" onClick={onClearGroup}>
            Show all orders
          </button>
        </p>
      )}

      <OrderListControls
        filters={filters}
        onChange={onFiltersChange}
        resultCount={orders.length}
        totalCount={totalCount}
        showStatus={showStatusFilter}
        isFiltered={isFiltered}
        onReset={onResetFilters}
      />

      <div className={`orders-layout${selectedOrder ? ' has-selection' : ''}`}>
        <aside className="order-list" aria-label={title}>
          {orders.map(order => (
            <OrderRow
              key={`${order.ownerId}-${order.id}`}
              order={order}
              selected={selectedOrder?.id === order.id}
              onSelect={onSelect}
              photoCount={countOrderPhotos(order.items)}
            />
          ))}

          {!orders.length && (
            <div className="empty-state">
              {isFiltered ? 'No orders found.' : emptyText}
            </div>
          )}
        </aside>

        <div className="order-detail-pane">
          {selectedOrder ? (
            <OrderDetails
              key={`${selectedOrder.ownerId}-${selectedOrder.id}`}
              order={selectedOrder}
              onBack={onBack}
              onStatusChange={onStatusChange}
              onSaveDetails={onSaveDetails}
              onDelete={onDelete}
            />
          ) : (
            <div className="order-detail-placeholder">
              Select an order to see its details.
            </div>
          )}
        </div>
      </div>
    </PageShell>
  )
}

function OrderDetails({
  order,
  onBack,
  onStatusChange,
  onSaveDetails,
  onDelete,
}: {
  order: Order
  onBack: () => void
  onStatusChange: (ownerId: string, id: string, status: Status) => void
  onSaveDetails: (ownerId: string, id: string, changes: OrderEdits) => Promise<void>
  onDelete: (ownerId: string, id: string) => Promise<void>
}) {
  const statusIndex = workflowStatuses.indexOf(order.status)
  const currentStep = statusIndex < 0 ? 0 : statusIndex
  const nextStatus = workflowStatuses[currentStep + 1]
  const previousStatus = workflowStatuses[currentStep - 1]
  const priceAmount = Number(order.price) || 0
  const itemsSubtotal = (order.items ?? []).reduce(
    (sum, item) => sum + Number(item.price ?? 0) * (item.quantity ?? 1),
    0
  )
  const feesAmount = order.items?.length ? Math.max(0, priceAmount - itemsSubtotal) : 0
  const itemCount = order.items?.length ?? 0
  const paidByCard = order.payment?.method === 'card'
  // The saved price is what the customer paid (items + pickup fee + 7.75% tax + card fee).
  // splitOrderTotal breaks it back into those parts with the same rules checkout uses.
  const split = itemCount ? splitOrderTotal(itemsSubtotal, itemCount, priceAmount, paidByCard, order.cardFee) : null
  // The 20% discount label only applies to 2+ items at the current discounted fee.
  const pickupLabel =
    split && itemCount > 1 && Math.round(split.pickup * 100) === pickupFeeCents(itemCount)
      ? `Pickup and return (${MULTI_ITEM_PICKUP_DISCOUNT_PERCENT}% discount)`
      : 'Pickup and return'
  // Only used when the saved total cannot be split (for example staff edited the price).
  // The card fee is still kept on its own line when the order saved it.
  const savedCardFee = paidByCard && order.cardFee ? order.cardFee : 0
  const otherFees = Math.max(0, feesAmount - savedCardFee)
  const placed = formatPlaced(order)
  const checkoutPhone = getCheckoutPhone(order)
  const [pickup, setPickup] = useState(toDateInput(order.pickupWindow?.date ?? order.pickup))
  const [returnDate, setReturnDate] = useState(toDateInput(order.estimatedReturn ?? ''))
  const [price, setPrice] = useState(priceAmount.toFixed(2))
  const [notes, setNotes] = useState(order.notes ?? '')
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState<'save' | ''>('')
  const questionnaireItems = order.items ?? []

  useEffect(() => {
    setPickup(toDateInput(order.pickupWindow?.date ?? order.pickup))
    setReturnDate(toDateInput(order.estimatedReturn ?? ''))
    setPrice((Number(order.price) || 0).toFixed(2))
    setNotes(order.notes ?? '')
  }, [order.pickup, order.pickupWindow?.date, order.estimatedReturn, order.price, order.notes])

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsedPrice = Number(price)
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 10000) {
      setFormError('Enter a price between $0 and $10,000.')
      return
    }
    if (pickup && !/^\d{4}-\d{2}-\d{2}$/.test(pickup)) {
      setFormError('Choose a valid pickup date.')
      return
    }
    if (returnDate && !/^\d{4}-\d{2}-\d{2}$/.test(returnDate)) {
      setFormError('Choose a valid return date.')
      return
    }
    if (pickup && returnDate && returnDate < pickup) {
      setFormError('The return date cannot be before the pickup date.')
      return
    }

    const changes: OrderEdits = {
      price: Math.round(parsedPrice * 100) / 100,
      notes: notes.trim(),
    }
    if (pickup) {
      changes.pickup = pickup
      changes.pickupWindow = {
        date: pickup,
        start: order.pickupWindow?.start || '09:00',
        end: order.pickupWindow?.end || '17:00',
      }
    }
    if (returnDate) changes.estimatedReturn = returnDate

    setFormError('')
    setBusy('save')
    try {
      await onSaveDetails(order.ownerId ?? '', order.id, changes)
    } finally {
      setBusy('')
    }
  }

  return (
    <article className="order-details">
      <button className="back-button" onClick={onBack}>
        ← All orders
      </button>
      <div className="order-detail-heading">
        <div>
          <p className="eyebrow">Order details</p>
          <h2>#{order.id}</h2>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <OrderPrintActions order={order} />

      <ol
        className="status-stepper"
        aria-label={`Order status: ${order.status}`}
      >
        {workflowStatuses.map((step, index) => (
          <li
            className={`${index < currentStep ? 'done' : ''}${index === currentStep ? ' active' : ''}`}
            key={step}
          >
            <span className="status-step-number">{index + 1}</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      <div className="detail-columns">
        <section className="detail-card">
          <h3>Customer</h3>
          <p>
            <strong>{getCustomerName(order)}</strong>
            <br />
            {getCheckoutEmail(order) || 'No email provided'}
            {checkoutPhone && (
              <>
                <br />
                {checkoutPhone}
              </>
            )}
          </p>
          {order.customer && order.customer !== getCustomerName(order) && (
            <p>Order name: {order.customer}</p>
          )}

          <h3>Order placed</h3>
          <p>
            {placed.date}
            {placed.time && ` at ${placed.time}`}
          </p>

          <h3>Item &amp; service</h3>
          <p>
            {order.garment} · {order.service}
            <br />
            Pickup {formatPickupLabel(order.pickup)}
            {order.estimatedReturn && (
              <>
                <br />
                Estimated return {formatPickupLabel(order.estimatedReturn)}
              </>
            )}
          </p>

          {(order.pickupAddress || order.returnAddress) && (
            <p>
              {order.pickupAddress && (
                <>
                  <strong>Pickup address</strong>
                  <br />
                  {formatAddress(order.pickupAddress)}
                </>
              )}
              {order.returnAddress && (
                <>
                  <br />
                  <strong>Return address</strong>
                  <br />
                  {formatAddress(order.returnAddress)}
                </>
              )}
            </p>
          )}

          {order.notes && (
            <p className="order-notes">
              <strong>Notes</strong>
              <br />
              {order.notes}
            </p>
          )}
        </section>

        <section className="detail-card order-summary-card">
          <h3>Order summary</h3>
          {split ? (
            <>
              <p>
                <span>Items</span>
                <strong>${itemsSubtotal.toFixed(2)}</strong>
              </p>
              {split.pickup > 0 && (
                <p>
                  <span>{pickupLabel}</span>
                  <strong>${split.pickup.toFixed(2)}</strong>
                </p>
              )}
              {split.taxed && (
                <p>
                  <span>Sales tax (7.75%)</span>
                  <strong>${split.tax.toFixed(2)}</strong>
                </p>
              )}
              {split.cardFee > 0 && (
                <p>
                  <span>Card processing fee (2.9% + $0.30)</span>
                  <strong>${split.cardFee.toFixed(2)}</strong>
                </p>
              )}
            </>
          ) : feesAmount > 0.005 ? (
            <>
              <p>
                <span>Items</span>
                <strong>${itemsSubtotal.toFixed(2)}</strong>
              </p>
              {otherFees > 0.005 && (
                <p>
                  <span>Pickup, return and tax</span>
                  <strong>${otherFees.toFixed(2)}</strong>
                </p>
              )}
              {savedCardFee > 0 && (
                <p>
                  <span>Card processing fee (2.9% + $0.30)</span>
                  <strong>${savedCardFee.toFixed(2)}</strong>
                </p>
              )}
            </>
          ) : (
            <p>
              <span>Subtotal</span>
              <strong>${priceAmount.toFixed(2)}</strong>
            </p>
          )}

          <p className="order-total">
            <span>Total</span>
            <strong>${priceAmount.toFixed(2)}</strong>
          </p>
          <p>
            <span>Payment method</span>
            <strong>{describePayment(order).method}</strong>
          </p>
          <p>
            <span>Payment status</span>
            <strong>{describePayment(order).status}</strong>
          </p>
          <div className="status-actions">
            <p className="status-control-label">Update order status</p>
            <div className="status-action-buttons">
              {previousStatus && (
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() =>
                    onStatusChange(order.ownerId ?? '', order.id, previousStatus)
                  }
                >
                  Previous status
                </button>
              )}

              {nextStatus && (
                <button
                  className="button button-primary"
                  type="button"
                  onClick={() =>
                    onStatusChange(order.ownerId ?? '', order.id, nextStatus)
                  }
                >
                  Move to {nextStatus}
                </button>
              )}

              {!nextStatus && (
                <span className="completion-note">This order is complete.</span>
              )}
            </div>
          </div>
        </section>

        <section className="detail-card questionnaire-card">
          <h3>Customer questionnaire</h3>
          {questionnaireItems.length ? (
            <ul className="questionnaire-list">
              {questionnaireItems.map((item, index) => {
                const answers = Object.entries(item.answers ?? {}).filter(([, answer]) => String(answer ?? '').trim())
                return (
                  <li key={item.id || `${item.service}-${index}`}>
                    <h4>
                      {item.garment} · {item.service}
                    </h4>
                    {item.material && <p>Material: {item.material}</p>}
                    {item.quantity && item.quantity > 1 && <p>Quantity: {item.quantity}</p>}
                    {answers.length ? (
                      answers.map(([question, answer]) => (
                        <p key={question}>
                          <strong>{question}:</strong> {answer}
                        </p>
                      ))
                    ) : (
                      <p>No written answers for this item.</p>
                    )}
                  </li>
                )
              })}
            </ul>
          ) : (
            <p>This order does not include the questionnaire from the customer order form.</p>
          )}
        </section>

        <form className="detail-card order-edit-form" onSubmit={saveDetails}>
          <h3>Edit order</h3>
          <label>
            Pickup date
            <input
              type="date"
              value={pickup}
              onChange={event => setPickup(event.target.value)}
            />
          </label>
          {!pickup && order.pickup && (
            <p>Saved pickup: {formatPickupLabel(order.pickup)}</p>
          )}
          <label>
            Return date
            <input
              type="date"
              value={returnDate}
              min={pickup || undefined}
              onChange={event => setReturnDate(event.target.value)}
            />
          </label>
          <p>Customers only see the pickup and return days you save here.</p>
          <label>
            Price
            <input
              type="number"
              min="0"
              max="10000"
              step="0.01"
              value={price}
              onChange={event => setPrice(event.target.value)}
              required
            />
          </label>
          <label>
            Notes
            <textarea
              rows={3}
              maxLength={500}
              value={notes}
              onChange={event => setNotes(event.target.value)}
            />
          </label>
          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}
          <div className="order-edit-actions">
            <button className="button button-primary" type="submit" disabled={busy !== ''}>
              {busy === 'save' ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>

      <OrderPhotoGallery orderId={order.id} items={order.items} heading="Garment reference photos" />

      <OrderDangerZone order={order} onDelete={() => onDelete(order.ownerId ?? '', order.id)} />
    </article>
  )
}

function Profile({
  services,
  setServices,
}: {
  services: Service[]
  setServices: (services: Service[]) => void
}) {
  const [editing, setEditing] = useState(false)
  const [open, setOpen] = useState(true)

  function updateServiceField(
    index: number,
    field: keyof Service,
    value: string
  ) {
    setServices(
      services.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      )
    )
  }

  return (
    <PageShell title="Shop Profile">
      <div className="profile-banner">
        <div className="profile-image">Shop&apos;s Picture</div>
        <button
          className="button button-secondary"
          type="button"
          onClick={() => setEditing(!editing)}
        >
          {editing ? 'Done Editing' : 'Edit Profile'}
        </button>
      </div>

      <div className="shop-summary">
        <div>
          <h2>StitchLink Tailor</h2>
          <p>Rating: 5.0</p>
          <p>Phone: (555) 000-1234</p>
          <p>Address: 123 Main Street</p>
          <p>Open–Closed: 9:00 AM – 6:00 PM</p>
        </div>

        <button
          className={open ? 'status-pill open' : 'status-pill'}
          type="button"
          onClick={() => setOpen(!open)}
        >
          {open ? 'Open' : 'Closed'}
        </button>
      </div>

      <div className="services-section">
        <h2>Services &amp; Prices</h2>
        <p className="subtitle">
          Edit the menu for this session here. For lasting changes,
          update the shared catalog in <code>backend/data/sample.ts</code>.
        </p>

        {services.map((service, index) => (
          <div className="service-row" key={`${service.name}-${index}`}>
            {editing ? (
              <>
                <input
                  aria-label={`Service ${index + 1} name`}
                  value={service.name}
                  onChange={event =>
                    updateServiceField(index, 'name', event.target.value)
                  }
                />
                <input
                  aria-label={`Service ${index + 1} price`}
                  value={service.price}
                  onChange={event =>
                    updateServiceField(index, 'price', event.target.value)
                  }
                />
                <button
                  className="table-action"
                  type="button"
                  onClick={() =>
                    setServices(
                      services.filter((_, itemIndex) => itemIndex !== index)
                    )
                  }
                >
                  Remove
                </button>
              </>
            ) : (
              <>
                <span>{service.name}</span>
                <span>{service.price}</span>
              </>
            )}
          </div>
        ))}

        {editing && (
          <button
            className="button button-secondary"
            type="button"
            onClick={() =>
              setServices([
                ...services,
                {
                  name: 'New Service',
                  price: '$20',
                },
              ])
            }
          >
            Add Service
          </button>
        )}
      </div>
    </PageShell>
  )
}

function Settings() {
  const [saved, setSaved] = useState(false)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaved(true)
  }

  return (
    <PageShell title="Settings">
      <form className="settings-form" onSubmit={submit}>
        <h2>Account</h2>
        <div className="settings-grid">
          <label>
            Full name
            <input defaultValue="StitchLink Tailor" />
          </label>
          <label>
            Email
            <input type="email" defaultValue="shop@stitchlink.com" />
          </label>
          <label>
            Phone
            <input defaultValue="(555) 000-1234" />
          </label>
          <label>
            Address
            <input defaultValue="123 Main Street" />
          </label>
        </div>
        <h2>Notifications</h2>
        <label className="checkbox-row">
          <input type="checkbox" defaultChecked /> Email me when an order status changes
        </label>
        <label className="checkbox-row">
          <input type="checkbox" defaultChecked /> Email me when a new order is created
        </label>
        <button className="button button-primary" type="submit">
          Save Changes
        </button>

        {saved && (
          <p className="success-message" role="status">
            Settings updated successfully.
          </p>
        )}
      </form>
    </PageShell>
  )
}

export function Workspace({
  view,
  profile,
  onNavigate,
  onLogout,
}: WorkspaceProps) {
  const [services, setServices] = useState(sampleServices)
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [filters, setFilters] = useState<OrderFilters>(defaultOrderFilters)
  const [group, setGroup] = useState<'pickup' | 'return' | null>(null)

  const {
    data: orders = [],
    error,
    isLoading,
    mutate,
  } = useSWR(`shop-orders-${profile.id}`, () => listOrders(profile.id, 'shop'))

  useEffect(() => {
    if (view !== 'orders' && view !== 'completed') {
      setFilters(defaultOrderFilters)
      setGroup(null)
    }
    setNotice('')
  }, [view])

  const newestFirstOrders = sortNewestFirst(orders)
  const activeOrders = newestFirstOrders.filter(order => order.status !== 'Completed')
  const completedOrders = newestFirstOrders.filter(order => order.status === 'Completed')

  const groupStatuses: Record<'pickup' | 'return', Status[]> = {
    pickup: pickupStatuses,
    return: returnStatuses,
  }
  const groupLabels = { pickup: 'Ready for Pickup', return: 'Ready for Return' } as const
  const baseOrders =
    view === 'completed'
      ? completedOrders
      : group
        ? activeOrders.filter(order => groupStatuses[group].includes(order.status))
        : orders
  const listFilters: OrderFilters =
    view === 'completed' ? { ...filters, status: 'all' } : filters
  const visibleOrders = applyOrderFilters(baseOrders, listFilters)
  const selectedOrder = orders.find(order => order.id === selectedOrderId)
  const isFiltered =
    !areFiltersDefault(listFilters) || (view === 'orders' && group !== null)

  function resetFilters() {
    setFilters(defaultOrderFilters)
    setGroup(null)
  }

  function openOrder(order: Order) {
    resetFilters()
    setSelectedOrderId(order.id)
    onNavigate('orders')
  }

  function openFiltered(filter: 'all' | 'pickup' | 'return') {
    setFilters(defaultOrderFilters)
    setGroup(filter === 'all' ? null : filter)
    setSelectedOrderId(null)
    onNavigate('orders')
  }

  function openWithFilters(next: OrderFilters) {
    setFilters(next)
    setGroup(null)
    setSelectedOrderId(null)
    onNavigate('orders')
  }

  function openCompleted() {
    setFilters(defaultOrderFilters)
    setGroup(null)
    setSelectedOrderId(null)
    onNavigate('completed')
  }

  async function updateStatus(ownerId: string, id: string, status: Status) {
    setActionError('')
    setNotice('')
    const before = orders.find(order => order.id === id)?.status

    try {
      await updateOrderStatus(ownerId, id, status)
      await mutate()
    } catch {
      setActionError('The order status could not be saved. Please try again.')
      return
    }

    if (status === 'Completed') {
      setNotice(`Order ${id} moved to Completed orders.`)
    } else if (before === 'Completed') {
      setNotice(`Order ${id} moved back to your active orders.`)
    }

    const savedOrder = orders.find(order => order.id === id)
    const customerId = savedOrder?.customerId || savedOrder?.ownerId || ownerId
    try {
      await createOrderNotice(customerId, noticeForStatus(id, status))
    } catch {
      setActionError('The status was saved, but the customer notice could not be created.')
    }

    try {
      await notifyOrderByEmail('status', id, ownerId)
    } catch {
      setActionError('The status was saved, but we could not send the customer email.')
    }
  }

  async function saveDetails(ownerId: string, id: string, changes: OrderEdits) {
    if (!ownerId) {
      setActionError('This order is missing an owner, so it cannot be updated.')
      return
    }
    setActionError('')
    setNotice('')
    const before = orders.find(order => order.id === id)
    try {
      await updateOrderDetails(ownerId, id, changes)
      await mutate()
    } catch {
      setActionError('The order could not be updated. Please try again.')
      return
    }

    const updates: string[] = []
    if (changes.pickup && changes.pickup !== before?.pickup) {
      updates.push(`pickup date is ${formatPickupLabel(changes.pickup)}`)
    }
    if (changes.estimatedReturn && changes.estimatedReturn !== before?.estimatedReturn) {
      updates.push(`return date is ${formatPickupLabel(changes.estimatedReturn)}`)
    }
    if (changes.price !== undefined && changes.price !== Number(before?.price)) {
      updates.push(`price is $${changes.price.toFixed(2)}`)
    }
    if ((changes.notes ?? '') !== (before?.notes ?? '')) {
      updates.push('notes were updated')
    }
    setNotice(updates.length ? `Order ${id} updated.` : `Order ${id} saved.`)

    if (!updates.length) return
    const customerId = before?.customerId || before?.ownerId || ownerId
    try {
      await createOrderNotice(customerId, {
        orderId: id,
        title: 'Order update',
        message: `Order ${id} was updated: ${updates.join(', ')}.`,
      })
    } catch {
      setActionError('The order was saved, but the customer notice could not be created.')
    }
  }

  async function deleteOrder(ownerId: string, id: string) {
    if (!ownerId) {
      setActionError('This order is missing an owner, so it cannot be deleted.')
      return
    }
    setActionError('')
    setNotice('')
    try {
      await removeOrder(ownerId, id)
      if (selectedOrderId === id) setSelectedOrderId(null)
      await mutate()
      setNotice(`Order ${id} was deleted.`)
    } catch {
      setActionError('The order could not be deleted. Please try again.')
    }
  }

  const loadingTitle =
    view === 'orders'
      ? 'Orders'
      : view === 'completed'
        ? 'Completed Orders'
        : 'Dashboard'

  if (error) {
    return (
      <PageShell title={loadingTitle}>
        <p className="form-error" role="alert">
          Orders could not be loaded from Firebase.
        </p>
      </PageShell>
    )
  }

  if (isLoading) {
    return (
      <PageShell title={loadingTitle}>
        <p role="status">Loading saved orders…</p>
      </PageShell>
    )
  }

  if (view === 'dashboard') {
    return (
      <Dashboard
        orders={activeOrders}
        allOrders={newestFirstOrders}
        completedCount={completedOrders.length}
        onSelect={openOrder}
        onFilter={openFiltered}
        onCompleted={openCompleted}
        onViewAll={openWithFilters}
      />
    )
  }

  if (view === 'orders') {
    return (
      <Orders
        title="Orders"
        emptyText="No orders yet."
        orders={visibleOrders}
        selectedOrder={selectedOrder}
        onSelect={order => setSelectedOrderId(order.id)}
        onBack={() => setSelectedOrderId(null)}
        onStatusChange={updateStatus}
        onSaveDetails={saveDetails}
        onDelete={deleteOrder}
        actionError={actionError}
        notice={notice}
        filters={filters}
        onFiltersChange={setFilters}
        totalCount={baseOrders.length}
        showStatusFilter
        groupLabel={group ? groupLabels[group] : undefined}
        onClearGroup={() => setGroup(null)}
        isFiltered={isFiltered}
        onResetFilters={resetFilters}
        onBackToDashboard={() => onNavigate('dashboard')}
      />
    )
  }

  if (view === 'completed') {
    return (
      <Orders
        title="Completed Orders"
        emptyText="No completed orders yet."
        orders={visibleOrders}
        selectedOrder={selectedOrder}
        onSelect={order => setSelectedOrderId(order.id)}
        onBack={() => setSelectedOrderId(null)}
        onStatusChange={updateStatus}
        onSaveDetails={saveDetails}
        onDelete={deleteOrder}
        actionError={actionError}
        notice={notice}
        filters={filters}
        onFiltersChange={setFilters}
        totalCount={baseOrders.length}
        showStatusFilter={false}
        onClearGroup={() => setGroup(null)}
        isFiltered={isFiltered}
        onResetFilters={resetFilters}
        onBackToDashboard={() => onNavigate('dashboard')}
      />
    )
  }

  if (view === 'profile') {
    return <Profile services={services} setServices={setServices} />
  }

  if (view === 'settings') return <Settings />
  return (
    <Dashboard
      orders={activeOrders}
      allOrders={newestFirstOrders}
      completedCount={completedOrders.length}
      onSelect={openOrder}
      onFilter={openFiltered}
      onCompleted={openCompleted}
      onViewAll={openWithFilters}
    />
  )
}