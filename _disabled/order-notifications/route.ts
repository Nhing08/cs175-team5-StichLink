import { NextResponse } from 'next/server'
import nodemailer from 'nodemailer'

export const runtime = 'nodejs'

const ORDER_ID_PATTERN = /^SL-[A-F0-9]{32}$/i

function fieldValue(fields: Record<string, unknown>, key: string) {
  const field = fields[key]
  return field && typeof field === 'object' && 'stringValue' in field
    ? String(field.stringValue)
    : ''
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return entities[character]
  })
}

async function readFirestoreDocument(path: string, idToken: string) {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  if (!projectId) throw new Error('Firebase is not configured.')

  const encodedPath = path.split('/').map(encodeURIComponent).join('/')
  const response = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${encodedPath}`,
    { headers: { Authorization: `Bearer ${idToken}` }, cache: 'no-store' }
  )
  if (!response.ok) return undefined
  return (await response.json()) as {
    fields?: Record<string, unknown>
  }
}

async function verifyFirebaseToken(idToken: string) {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY
  if (!apiKey) throw new Error('Firebase is not configured.')

  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
      cache: 'no-store',
    }
  )
  if (!response.ok) return undefined
  const payload = (await response.json()) as { users?: Array<{ localId?: string }> }
  return payload.users?.[0]?.localId
}

export async function POST(request: Request) {
  const authorization = request.headers.get('authorization') ?? ''
  const idToken = authorization.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length)
    : ''
  if (!idToken || idToken.length > 5000) {
    return NextResponse.json({ error: 'Sign in to request this email.' }, { status: 401 })
  }

  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  if (!apiKey || !projectId) {
    return NextResponse.json({ error: 'Firebase is not configured.' }, { status: 503 })
  }
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    return NextResponse.json({ error: 'Order email is not configured.' }, { status: 503 })
  }

  try {
    const userId = await verifyFirebaseToken(idToken)
    if (!userId) {
      return NextResponse.json({ error: 'Sign in again to continue.' }, { status: 401 })
    }

    const body = (await request.json()) as {
      orderId?: unknown
      ownerId?: unknown
      event?: unknown
    }
    if (
      typeof body.orderId !== 'string' ||
      !ORDER_ID_PATTERN.test(body.orderId) ||
      (body.event !== 'created' && body.event !== 'status') ||
      (body.ownerId !== undefined &&
        (typeof body.ownerId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(body.ownerId)))
    ) {
      return NextResponse.json({ error: 'Invalid order notification.' }, { status: 400 })
    }

    let ownerId = userId
    if (body.event === 'status') {
      const profile = await readFirestoreDocument(`users/${userId}`, idToken)
      if (fieldValue(profile?.fields ?? {}, 'role') !== 'staff' || typeof body.ownerId !== 'string') {
        return NextResponse.json({ error: 'Not authorized.' }, { status: 403 })
      }
      ownerId = body.ownerId
    }

    const order = await readFirestoreDocument(
      `users/${ownerId}/orders/${body.orderId}`,
      idToken
    )
    const orderFields = order?.fields
    if (!orderFields) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 })
    }

    if (body.event === 'created' && fieldValue(orderFields, 'customerId') !== userId) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 })
    }

    const nestedContact = orderFields.contact
    const contactFields =
      nestedContact && typeof nestedContact === 'object' && 'mapValue' in nestedContact
        ? ((nestedContact.mapValue as { fields?: Record<string, unknown> }).fields ?? {})
        : {}
    const recipient = fieldValue(orderFields, 'email') || fieldValue(contactFields, 'email')
    if (!/^\S+@\S+\.\S+$/.test(recipient)) {
      return NextResponse.json({ error: 'The order has no valid customer email.' }, { status: 400 })
    }

    const customerName = fieldValue(orderFields, 'customer').trim() || 'there'
    const status = fieldValue(orderFields, 'status')
    const orderId = fieldValue(orderFields, 'id') || body.orderId
    const baseUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.VERCEL_PROJECT_PRODUCTION_URL ||
      process.env.VERCEL_URL
    const trackingUrl = baseUrl
      ? new URL(`/?track=${encodeURIComponent(orderId)}`, baseUrl.startsWith('http') ? baseUrl : `https://${baseUrl}`).toString()
      : undefined
    const isCreated = body.event === 'created'
    const subject = isCreated
      ? `StitchLink order ${orderId} received`
      : `StitchLink order ${orderId}: ${status}`
    const statusMessage = isCreated
      ? 'We received your order and will be in touch to coordinate pickup.'
      : `Your order status is now ${status}.`
    const safeName = escapeHtml(customerName)
    const safeOrderId = escapeHtml(orderId)
    const safeStatus = escapeHtml(status)
    const html = `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#241710"><h2>Hi ${safeName},</h2><p>${escapeHtml(statusMessage)}</p><p>Order <strong>#${safeOrderId}</strong><br>Status: <strong>${safeStatus}</strong></p>${trackingUrl ? `<p><a href="${escapeHtml(trackingUrl)}">Track your order</a></p>` : '<p>Enter your order number on the StitchLink tracking page to see the latest status.</p>'}<p>Thank you,<br>StitchLink</p></div>`
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
      },
    })
    await transporter.sendMail({
      from: `"StitchLink" <${process.env.GMAIL_USER}>`,
      to: recipient,
      subject,
      text: `Hi ${customerName},\n\n${statusMessage}\n\nOrder #${orderId}\nStatus: ${status}${trackingUrl ? `\nTrack: ${trackingUrl}` : ''}\n\nThank you,\nStitchLink`,
      html,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[order-notifications] Unable to send order email:', error)
    return NextResponse.json({ error: 'The order email could not be sent.' }, { status: 502 })
  }
}