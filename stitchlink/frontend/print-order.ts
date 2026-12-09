import type { Order, OrderItem } from './types'
import { describePayment } from './checkout/payment'
import {
  formatAddress,
  formatPlaced,
  getCheckoutEmail,
  getCheckoutPhone,
  getCustomerName,
  money,
} from './order-view'

const esc = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const PRINT_CSS = `
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #000; margin: 0; padding: 16px; font-size: 12px; }
  h1 { font-size: 18px; margin: 0 0 4px; }
  h2 { font-size: 13px; margin: 14px 0 4px; text-transform: uppercase; letter-spacing: .04em; }
  p { margin: 2px 0; }
  .muted { color: #444; }
  .slip { width: 100%; max-width: 4.5in; border: 2px solid #000; padding: 14px; }
  .big { font-size: 15px; font-weight: 700; line-height: 1.25; overflow-wrap: anywhere; word-break: break-all; }
  .tickets { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; min-width: 0; overflow-wrap: anywhere;}  .big { font-size: 15px; font-weight: 700; line-height: 1.25; overflow-wrap: anywhere; word-break: break-all; }
  .ticket { min-width: 0; border: 1px dashed #000; padding: 10px; break-inside: avoid; page-break-inside: avoid; min-height: 1.6in; overflow-wrap: anywhere; }
  .ticket .big { margin-bottom: 4px; }
  .tag { display: inline-block; border: 1px solid #000; padding: 1px 6px; font-weight: 700; }
  @page { margin: 0.4in; }
  @media print { body { padding: 0; } }
`

function documentHtml(title: string, body: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PRINT_CSS}</style></head><body>${body}</body></html>`
}

// Prints through a hidden iframe so it is not blocked like a pop-up window and the app page stays put.
function printHtml(html: string) {
  if (typeof document === 'undefined') return
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.setAttribute('tabindex', '-1')
  Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' })
  const cleanup = () => frame.remove()
  frame.onload = () => {
    const win = frame.contentWindow
    if (!win) return cleanup()
    win.onafterprint = cleanup
    win.focus()
    win.print()
    window.setTimeout(cleanup, 120_000) // safety net if afterprint never fires
  }
  frame.srcdoc = html
  document.body.appendChild(frame)
}

function itemsOf(order: Order): OrderItem[] {
  if (order.items?.length) return order.items
  // Older orders without an items array: fall back to the single garment and service.
  return [{ id: `${order.id}-1`, garment: order.garment, service: order.service, answers: {}, price: order.price }]
}

// "2026-12-10" -> "Dec 10, 2026". Anything else (already a display string) is printed as stored.
function prettyDate(value?: string) {
  if (!value) return ''
  if (!/^\d{4}-\d{2}-\d{2}/.test(value)) return value
  const when = new Date(`${value.slice(0, 10)}T00:00:00`)
  return Number.isNaN(when.getTime())
    ? value
    : when.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function pickupText(order: Order) {
  const w = order.pickupWindow
  if (w?.date) return [prettyDate(w.date), [w.start, w.end].filter(Boolean).join(' to ')].filter(Boolean).join(', ')
  return prettyDate(order.pickup) || 'To be confirmed'
}

const label = (question: string) => (/[?:.]$/.test(question.trim()) ? question.trim() : `${question.trim()}:`)

export function buildBagSlipHtml(order: Order): string {
  const items = itemsOf(order)
  const pieces = items.reduce((n, i) => n + (i.quantity && i.quantity > 0 ? i.quantity : 1), 0)
  const placed = formatPlaced(order)
  const phone = getCheckoutPhone(order)
  const email = getCheckoutEmail(order)
  const pickupAddress = formatAddress(order.pickupAddress)
  const returnAddress = formatAddress(order.returnAddress) || pickupAddress

  const list = items
    .map(
      item => `<div class="row"><span>${esc(item.garment)} · ${esc(item.service)}${
        item.quantity && item.quantity > 1 ? ` x${item.quantity}` : ''
      }</span><span>${money(item.price)}</span></div>`
    )
    .join('')

  return documentHtml(
    `Bag slip ${order.id}`,
    `<div class="slip">
      <p class="muted">StitchLink bag slip</p>
      <p class="big">${esc(order.id)}</p>
      <h1>${esc(getCustomerName(order))}</h1>
      ${phone ? `<p>${esc(phone)}</p>` : ''}
      ${email ? `<p>${esc(email)}</p>` : ''}
      <h2>Pickup</h2>
      <p>${esc(pickupText(order))}</p>
      ${pickupAddress ? `<p>${esc(pickupAddress)}</p>` : ''}
      <h2>Return</h2>
      <p>${esc(prettyDate(order.estimatedReturn) || 'To be confirmed')}</p>
      ${returnAddress ? `<p>${esc(returnAddress)}</p>` : ''}
      <h2>Items (${pieces})</h2>
      ${list}
      <div class="row"><strong>Total</strong><strong>${money(order.price)}</strong></div>
      <div class="row"><span>Payment</span><span class="tag">${esc(describePayment(order).status.toUpperCase())}</span></div>
      <p class="muted">Placed ${esc(placed.date)} ${esc(placed.time)}</p>
      ${order.notes ? `<h2>Notes</h2><p>${esc(order.notes)}</p>` : ''}
    </div>`
  )
}

export function buildTicketsHtml(order: Order): string {
  const items = itemsOf(order)
  // One ticket per physical piece, so a quantity of 2 prints two tickets.
  const pieces = items.flatMap(item => {
    const qty = item.quantity && item.quantity > 0 ? Math.floor(item.quantity) : 1
    return Array.from({ length: qty }, (_, n) => ({ item, n: n + 1, qty }))
  })

  const tickets = pieces
    .map(({ item, n, qty }, index) => {
      const answers = Object.entries(item.answers ?? {})
        .map(([q, a]) => `<p><strong>${esc(label(q))}</strong> ${esc(a)}</p>`)
        .join('')
      return `<div class="ticket">
        <p class="big">${esc(order.id)}</p>
        <p class="muted">Ticket ${index + 1} of ${pieces.length}${qty > 1 ? ` (piece ${n} of ${qty})` : ''}</p>
        <h1>${esc(item.garment)}</h1>
        <p><strong>${esc(item.service)}</strong></p>
        ${item.material ? `<p>Material: ${esc(item.material)}</p>` : ''}
        ${answers}
        <p class="muted">${esc(getCustomerName(order))}</p>
        <p class="muted">Pickup: ${esc(pickupText(order))}</p>
        ${order.estimatedReturn ? `<p class="muted">Return by: ${esc(prettyDate(order.estimatedReturn))}</p>` : ''}
      </div>`
    })
    .join('')

  return documentHtml(`Tickets ${order.id}`, `<div class="tickets">${tickets}</div>`)
}

export const printBagSlip = (order: Order) => printHtml(buildBagSlipHtml(order))
export const printTickets = (order: Order) => printHtml(buildTicketsHtml(order))