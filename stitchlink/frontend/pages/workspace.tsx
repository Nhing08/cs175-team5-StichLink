'use client'

import { describePayment } from '../checkout/payment'
import { FormEvent, type ReactNode, useEffect, useId, useState } from 'react'
import useSWR from 'swr'
import { listOrders, updateOrderStatus } from '../../database/repositories/orders'
import { notifyOrderByEmail } from '../order-notifications'
import {
  orderStatusFilters,
  pickupStatuses,
  returnStatuses,
  selectOrders,
  sortNewestFirst,
  type OrderStatusFilter,
} from '../order-filters'
import type { Order, Service, Status, UserProfile } from '../types'
import { OrderPhotoGallery, countOrderPhotos } from '../components/order-photos'
import { CreateOrderPage } from './create-order'
import { sampleServices } from '../../backend/data/sample'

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
}: {
  orders: Order[]
  allOrders: Order[]
  completedCount: number
  onSelect: (order: Order) => void
  onFilter: (filter: OrderStatusFilter) => void
  onCompleted: () => void
}) {
  const [recentFilter, setRecentFilter] = useState<OrderStatusFilter>('all')
  const recentOrders = selectOrders(allOrders, recentFilter, '').slice(0, 5)

  function viewAll() {
    if (recentFilter === 'completed') onCompleted()
    else onFilter(recentFilter)
  }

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
        <button type="button" className="text-button" onClick={viewAll}>
          View All
        </button>
      </div>

      <div className="orders-toolbar">
        <div
          className="filter-chips"
          role="group"
          aria-label="Filter recent orders by status"
        >
          {orderStatusFilters.map(option => (
            <button
              key={option.key}
              type="button"
              className="filter-chip"
              aria-pressed={recentFilter === option.key}
              onClick={() => setRecentFilter(option.key)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="order-table-wrap">
        <table className="order-table">
          <thead>
            <tr>
              <th>Order #</th>
              <th>Customer</th>
              <th>Item</th>
              <th>Status</th>
              <th>Pickup</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {recentOrders.map(order => (
              <tr key={order.id}>
                <td>{order.id}</td>
                <td>{order.customer}</td>
                <td>{order.service}</td>
                <td>
                  <StatusBadge status={order.status} />
                </td>
                <td>{order.pickup}</td>
                <td>
                  <button
                    className="table-action"
                    onClick={() => onSelect(order)}
                  >
                    Details
                  </button>
                </td>
              </tr>
            ))}
            {!recentOrders.length && (
              <tr>
                <td colSpan={6}>
                  {recentFilter === 'all'
                    ? 'No orders yet.'
                    : 'No orders in this group.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </PageShell>
  )
}

function OrderToolbar({
  statusFilter,
  onStatusFilterChange,
  query,
  onQueryChange,
  isFiltered,
  onResetFilters,
}: {
  statusFilter?: OrderStatusFilter
  onStatusFilterChange?: (filter: OrderStatusFilter) => void
  query: string
  onQueryChange: (query: string) => void
  isFiltered: boolean
  onResetFilters: () => void
}) {
  const searchId = useId()
  const statusId = useId()

  return (
    <div className="orders-toolbar">
      {statusFilter && onStatusFilterChange && (
        <div className="order-status-filter">
          <label htmlFor={statusId}>Status</label>
          <select
            id={statusId}
            className="order-status-select"
            value={statusFilter}
            onChange={event => onStatusFilterChange(event.target.value as OrderStatusFilter)}
          >
            {orderStatusFilters.map(option => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
            {statusFilter === 'pickup' && <option value="pickup">Ready for Pickup</option>}
            {statusFilter === 'return' && <option value="return">Ready for Return (incl. Out for Delivery)</option>}
          </select>
        </div>
      )}

      <div className="order-search" role="search">
        <label htmlFor={searchId}>Search by order number or name</label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={event => onQueryChange(event.target.value)}
        />
        {isFiltered && (
          <button type="button" className="text-button" onClick={onResetFilters}>
            Reset filters
          </button>
        )}
      </div>
    </div>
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
  actionError,
  notice,
  statusFilter,
  onStatusFilterChange,
  query,
  onQueryChange,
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
  actionError: string
  notice: string
  statusFilter?: OrderStatusFilter
  onStatusFilterChange?: (filter: OrderStatusFilter) => void
  query: string
  onQueryChange: (query: string) => void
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

      <OrderToolbar
        statusFilter={statusFilter}
        onStatusFilterChange={onStatusFilterChange}
        query={query}
        onQueryChange={onQueryChange}
        isFiltered={isFiltered}
        onResetFilters={onResetFilters}
      />

      <div className={`orders-layout${selectedOrder ? ' has-selection' : ''}`}>
        <aside className="order-list" aria-label={title}>
          {orders.map(order => (
            <button
              className={`order-list-item${selectedOrder?.id === order.id ? ' selected' : ''}`}
              aria-current={selectedOrder?.id === order.id ? 'true' : undefined}
              key={`${order.ownerId}-${order.id}`}
              onClick={() => onSelect(order)}
            >
              <span className="order-list-number">{order.id}</span>
              <StatusBadge status={order.status} />
              <small>
                {order.customer}
                {countOrderPhotos(order.items) > 0 && ` · ${countOrderPhotos(order.items)} photo${countOrderPhotos(order.items) === 1 ? '' : 's'}`}
              </small>
            </button>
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
}: {
  order: Order
  onBack: () => void
  onStatusChange: (ownerId: string, id: string, status: Status) => void
}) {
  const statusIndex = workflowStatuses.indexOf(order.status)
  const currentStep = statusIndex < 0 ? 0 : statusIndex
  const nextStatus = workflowStatuses[currentStep + 1]
  const previousStatus = workflowStatuses[currentStep - 1]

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
            <strong>{order.customer}</strong>
            <br />
            {order.email || 'No email provided'}
            {order.phone && (
              <>
                <br />
                {order.phone}
              </>
            )}
          </p>

          <h3>Item &amp; service</h3>
          <p>
            {order.garment} · {order.service}
            <br />
            Pickup {order.pickup}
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
          <p>
            <span>Subtotal</span>
            <strong>${order.price.toFixed(2)}</strong>
          </p>
          <p>
            <span>Tax</span>
            <strong>${(order.price * 0.07).toFixed(2)}</strong>
          </p>
          <p className="order-total">
            <span>Total</span>
            <strong>${(order.price * 1.07).toFixed(2)}</strong>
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
      </div>

      <OrderPhotoGallery orderId={order.id} items={order.items} heading="Garment reference photos" />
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
                  aria-label={`Service ${index + 1} starting price`}
                  value={service.price}
                  onChange={event =>
                    updateServiceField(index, 'price', event.target.value)
                  }
                />
                <input
                  aria-label={`Service ${index + 1} turnaround`}
                  value={service.turnaround}
                  onChange={event =>
                    updateServiceField(index, 'turnaround', event.target.value)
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
                <span>{service.turnaround}</span>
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
                  price: 'Starting at $20',
                  turnaround: '2–3 days',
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
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>('all')
  const [orderQuery, setOrderQuery] = useState('')

  const {
    data: orders = [],
    error,
    isLoading,
    mutate,
  } = useSWR(`shop-orders-${profile.id}`, () => listOrders(profile.id, 'shop'))

  useEffect(() => {
    if (view !== 'orders' && view !== 'completed') {
      setStatusFilter('all')
      setOrderQuery('')
    }
    setNotice('')
  }, [view])

  const newestFirstOrders = sortNewestFirst(orders)
  const activeOrders = newestFirstOrders.filter(order => order.status !== 'Completed')
  const completedOrders = newestFirstOrders.filter(order => order.status === 'Completed')

  const listFilter: OrderStatusFilter = view === 'completed' ? 'completed' : statusFilter
  const visibleOrders = selectOrders(orders, listFilter, orderQuery)
  const selectedOrder = orders.find(order => order.id === selectedOrderId)
  const isFiltered =
    orderQuery.trim() !== '' || (view === 'orders' && statusFilter !== 'all')

  function resetFilters() {
    setStatusFilter('all')
    setOrderQuery('')
  }

  function openOrder(order: Order) {
    resetFilters()
    setSelectedOrderId(order.id)
    onNavigate('orders')
  }

  function openFiltered(filter: OrderStatusFilter) {
    setStatusFilter(filter)
    setOrderQuery('')
    setSelectedOrderId(null)
    onNavigate('orders')
  }

  function openCompleted() {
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

    try {
      await notifyOrderByEmail('status', id, ownerId)
    } catch {
      setActionError('The status was saved, but we could not send the customer email.')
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
      />
    )
  }

  if (view === 'orders') {
    return (
      <Orders
        title="Orders"
        emptyText="No orders yet."
        orders={visibleOrders}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        selectedOrder={selectedOrder}
        onSelect={order => setSelectedOrderId(order.id)}
        onBack={() => setSelectedOrderId(null)}
        onStatusChange={updateStatus}
        actionError={actionError}
        notice={notice}
        query={orderQuery}
        onQueryChange={setOrderQuery}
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
        actionError={actionError}
        notice={notice}
        query={orderQuery}
        onQueryChange={setOrderQuery}
        isFiltered={isFiltered}
        onResetFilters={resetFilters}
        onBackToDashboard={() => onNavigate('dashboard')}
      />
    )
  }

  if (view === 'create') return <CreateOrderPage />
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
    />
  )
}