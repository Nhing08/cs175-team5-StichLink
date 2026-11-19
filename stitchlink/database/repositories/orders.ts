import { collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore'
import { ref, uploadBytes, deleteObject } from 'firebase/storage'
import { firebaseStorage, firestore, firebaseConfigured } from '../firebase/client'
import type { Order, OrderItem, Service, Status } from '../../frontend/types'

function requireDb() {
    if (!firebaseConfigured || !firestore) {
        throw new Error('Firebase is not configured. Orders cannot be saved yet.')
    }
    return firestore
}

function requireStorage() {
    if (!firebaseConfigured || !firebaseStorage) {
        throw new Error('Firebase Storage is not configured. Garment photos cannot be saved yet.')
    }
    return firebaseStorage
}

export async function listOrders(userId: string, role: 'shop' | 'customer') {
    const db = requireDb()
    const source = role === 'shop'
        ? collectionGroup(db, 'orders')
        : collection(db, 'users', userId, 'orders')
    const snapshot = await getDocs(source)
    return snapshot.docs.map(item => ({ id: item.id, ...item.data() } as Order))
}

export async function getCustomerOrder(userId: string, orderId: string) {
    const snapshot = await getDoc(doc(requireDb(), 'users', userId, 'orders', orderId))
    return snapshot.exists() ? ({ id: snapshot.id, ...snapshot.data() } as Order) : undefined
}

export type PublicTrackingOrder = Pick<Order, 'id' | 'status' | 'service' | 'garment' | 'pickup'>

export async function getPublicTrackingOrder(orderId: string) {
    const snapshot = await getDoc(doc(requireDb(), 'publicTracking', orderId))
    return snapshot.exists()
        ? ({ id: snapshot.id, ...snapshot.data() } as PublicTrackingOrder)
        : undefined
}

function toPublicTrackingOrder(order: Omit<Order, 'id' | 'ownerId' | 'customerId'>, orderId: string) {
    return {
        id: orderId,
        status: order.status,
        service: order.service,
        garment: order.garment,
        pickup: order.pickup,
        updatedAt: serverTimestamp(),
    }
}

export async function createCustomerOrder(
    userId: string,
    orderId: string,
    order: Omit<Order, 'id' | 'ownerId' | 'customerId'>,
    photoFiles: Array<{ front?: File; back?: File; detail?: File }>,
) {
    const db = requireDb()
    const storage = requireStorage()
    const uploadedPaths: string[] = []
    const orderRef = doc(db, 'users', userId, 'orders', orderId)
    const existingOrder = await getDoc(orderRef)
    if (existingOrder.exists()) {
        const savedOrder = { id: existingOrder.id, ...existingOrder.data() } as Order
        const publicTrackingRef = doc(db, 'publicTracking', orderId)
        const publicTrackingSnapshot = await getDoc(publicTrackingRef)
        if (!publicTrackingSnapshot.exists()) {
            await setDoc(publicTrackingRef, {
                id: orderId,
                status: savedOrder.status,
                service: savedOrder.service,
                garment: savedOrder.garment,
                pickup: savedOrder.pickup,
                updatedAt: serverTimestamp(),
            })
        }
        return savedOrder
    }

    try {
        const contact = order.contact
        if (contact) {
            await setDoc(doc(db, 'users', userId), {
                id: userId,
                name: `${contact.firstName} ${contact.lastName}`.trim(),
                email: contact.email ?? '',
                phone: contact.phone ?? '',
                updatedAt: serverTimestamp(),
            }, { merge: true })
        }

        const items: OrderItem[] = await Promise.all((order.items ?? []).map(async (item, index) => {
            const photos = { ...item.photos }
            const files = photoFiles[index]
            for (const side of ['front', 'back', 'detail'] as const) {
                const file = files?.[side]
                if (!file) continue
                const path = `users/${userId}/orders/${orderId}/photos/${index}-${side}-${crypto.randomUUID()}`
                await uploadBytes(ref(storage, path), file, { contentType: file.type })
                uploadedPaths.push(path)
                photos[`${side}Path`] = path
            }
            return { ...item, photos }
        }))

        const batch = writeBatch(db)
        batch.set(orderRef, {
            ...order,
            id: orderId,
            ownerId: userId,
            customerId: userId,
            items,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        })
        batch.set(doc(db, 'publicTracking', orderId), toPublicTrackingOrder(order, orderId))
        await batch.commit()

        return { ...order, id: orderId, ownerId: userId, customerId: userId, items } as Order
    } catch (error) {
        await Promise.all(uploadedPaths.map(path => deleteObject(ref(storage, path)).catch(() => undefined)))
        throw error
    }
}

export async function updateOrderStatus(ownerId: string, orderId: string, status: Status, price?: number, pickup?: string) {
    const db = requireDb()
    const orderRef = doc(db, 'users', ownerId, 'orders', orderId)
    const snapshot = await getDoc(orderRef)
    if (!snapshot.exists()) throw new Error('Order was not found.')

    const existingOrder = snapshot.data() as Order
    const tracking = [
        ...(existingOrder.tracking ?? []),
        { status, timestamp: new Date().toISOString() },
    ]
    const updatedFields = {
        status,
        tracking,
        ...(price === undefined ? {} : { price }),
        ...(pickup === undefined ? {} : { pickup }),
        updatedAt: serverTimestamp(),
    }
    const batch = writeBatch(db)
    batch.update(orderRef, updatedFields)
    batch.set(doc(db, 'publicTracking', orderId), {
        id: orderId,
        status,
        service: existingOrder.service,
        garment: existingOrder.garment,
        pickup: pickup ?? existingOrder.pickup,
        updatedAt: serverTimestamp(),
    }, { merge: true })
    await batch.commit()
}

export async function removeOrder(ownerId: string, orderId: string) {
    await deleteDoc(doc(requireDb(), 'users', ownerId, 'orders', orderId))
}

export async function addService(shopId: string, service: Service) {
    const db = requireDb()
    await setDoc(doc(db, 'shops', shopId, 'services', service.id ?? crypto.randomUUID()), {
        ...service,
        createdAt: serverTimestamp(),
    })
}

export async function removeService(shopId: string, serviceId: string) {
    await deleteDoc(doc(requireDb(), 'shops', shopId, 'services', serviceId))
}