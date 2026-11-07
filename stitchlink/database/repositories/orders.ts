import { addDoc, collection, deleteDoc, doc, getDocs, query, serverTimestamp, updateDoc, where } from 'firebase/firestore'
import { firestore, firebaseConfigured } from '../firebase/client'
import type { Order, Service, Status } from '../../frontend/types'

function requireDb() {
    if (!firebaseConfigured || !firestore) {
        throw new Error('Firebase is not configured. Add the values from .env.local.');
    }
    return firestore
}

export async function listOrders(userId: string, role: 'shop' | 'customer') {
    const db = requireDb()
    const base = collection(db, 'orders')
    const snapshot = await getDocs(
        role === 'shop' ? base : query(base, where('customerId', '==', userId))
    )
    return snapshot.docs.map(item => ({ id: item.id, ...item.data() } as Order))
}

export async function createOrder(order: Omit<Order, 'id'> & { customerId: string; shopId: string }) {
    const db = requireDb()
    const result = await addDoc(collection(db, 'orders'), {
        ...order,
        createdAt: serverTimestamp()
    })
    return { id: result.id, ...order } as Order
}

export async function updateOrderStatus(orderId: string, status: Status, price?: number, pickup?: string) {
    const db = requireDb()
    await updateDoc(doc(db, 'orders', orderId), {
        status,
        ...(price === undefined ? {} : { price }),
        ...(pickup === undefined ? {} : { pickup }),
        updatedAt: serverTimestamp()
    })
}

export async function removeOrder(orderId: string) {
    const db = requireDb()
    await deleteDoc(doc(db, 'orders', orderId))
}

export async function addService(shopId: string, service: Service) {
    const db = requireDb()
    await addDoc(collection(db, 'shops', shopId, 'services'), {
        ...service,
        createdAt: serverTimestamp()
    })
}

export async function removeService(shopId: string, serviceId: string) {
    const db = requireDb()
    await deleteDoc(doc(db, 'shops', shopId, 'services', serviceId))
}
