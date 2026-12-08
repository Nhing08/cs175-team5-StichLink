import { addDoc, collection, doc, getDocs, limit, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore'
import { firebaseConfigured, firestore } from '../firebase/client'

export type OrderNotice = {
  id: string
  orderId: string
  title: string
  message: string
  read: boolean
  createdAt?: unknown
}

function requireDb() {
  if (!firebaseConfigured || !firestore) {
    throw new Error('Firebase is not configured. Order notices cannot be saved yet.')
  }
  return firestore
}

export async function createOrderNotice(
  customerId: string,
  notice: { orderId: string; title: string; message: string }
) {
  if (!customerId) return
  await addDoc(collection(requireDb(), 'users', customerId, 'notifications'), {
    orderId: notice.orderId,
    title: notice.title,
    message: notice.message,
    read: false,
    createdAt: serverTimestamp(),
  })
}

export async function listOrderNotices(customerId: string) {
  const snapshot = await getDocs(
    query(
      collection(requireDb(), 'users', customerId, 'notifications'),
      orderBy('createdAt', 'desc'),
      limit(20)
    )
  )
  return snapshot.docs.map(item => {
    const data = item.data()
    return {
      id: item.id,
      orderId: String(data.orderId ?? ''),
      title: String(data.title ?? 'Order update'),
      message: String(data.message ?? ''),
      read: data.read === true,
      createdAt: data.createdAt,
    } satisfies OrderNotice
  })
}

export async function markOrderNoticeRead(customerId: string, noticeId: string) {
  await updateDoc(doc(requireDb(), 'users', customerId, 'notifications', noticeId), {
    read: true,
  })
}

export async function markAllOrderNoticesRead(customerId: string, notices: OrderNotice[]) {
  await Promise.all(
    notices.filter(notice => !notice.read).map(notice => markOrderNoticeRead(customerId, notice.id))
  )
}
