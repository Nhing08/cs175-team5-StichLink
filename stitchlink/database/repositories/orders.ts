import { collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore'
import { firestore, firebaseConfigured } from '../firebase/client'
import { OrderPhotoError, assertOrderFitsFirestore, validateOrderPhotos } from '../../frontend/photo-compression'
import type { Order, OrderItem, OrderPhotos, Service, Status } from '../../frontend/types'

function requireDb() {
    if (!firebaseConfigured || !firestore) {
        throw new Error('Firebase is not configured. Orders cannot be saved yet.')
    }
    return firestore
}

export async function listOrders(userId: string, role: 'shop' | 'customer') {
    const db = requireDb()
    const source = role === 'shop'
        ? collectionGroup(db, 'orders')
        : collection(db, 'users', userId, 'orders')
    const snapshot = await getDocs(source)
    return snapshot.docs.map(item => ({ id: item.id, ...item.data() } as Order))
}

// Newest orders first, read straight from Firestore so only `count` documents are fetched.
export async function listRecentOrders(userId: string, count = 5) {
    const db = requireDb()
    const snapshot = await getDocs(
        query(collection(db, 'users', userId, 'orders'), orderBy('createdAt', 'desc'), limit(count)),
    )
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
    itemPhotos: Array<OrderPhotos | undefined>,
) {
    const db = requireDb()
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

    // Photos are compressed in the browser and stored inside the order document itself.
    // They are never copied to publicTracking, which only allows a fixed set of fields.
    validateOrderPhotos(itemPhotos)
    const items: OrderItem[] = (order.items ?? []).map((item, index) => {
        // Removed photos are left as undefined in the cart; Firestore rejects undefined values.
        const photos = Object.fromEntries(
            Object.entries(itemPhotos[index] ?? {}).filter(([, photo]) => photo),
        ) as OrderPhotos
        return Object.keys(photos).length ? { ...item, photos } : item
    })

    const contact = order.contact
    const savedOrder = {
        ...order,
        id: orderId,
        ownerId: userId,
        customerId: userId,
        items,
    }
    assertOrderFitsFirestore(savedOrder)

    try {
        if (contact) {
            await setDoc(doc(db, 'users', userId), {
                id: userId,
                name: `${contact.firstName} ${contact.lastName}`.trim(),
                email: contact.email ?? '',
                phone: contact.phone ?? '',
                updatedAt: serverTimestamp(),
            }, { merge: true })
        }

        const batch = writeBatch(db)
        batch.set(orderRef, {
            ...savedOrder,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        })
        batch.set(doc(db, 'publicTracking', orderId), toPublicTrackingOrder(order, orderId))
        await batch.commit()

        return savedOrder as Order
    } catch (error) {
        throw friendlySaveError(error)
    }
}

function friendlySaveError(error: unknown) {
    const code = (error as { code?: string })?.code
    const message = String((error as { message?: string })?.message ?? '')
    if (code === 'resource-exhausted') {
        return new OrderPhotoError('StitchLink has reached its free Firebase usage limit for now. Please try again later.')
    }
    if (code === 'invalid-argument' && /size|large|exceed/i.test(message)) {
        return new OrderPhotoError('This order is too large to save. Remove a photo and try again.')
    }
    return error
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

export async function createStaffOrder(ownerId: string, orderId: string, order: Omit<Order, 'id' | 'ownerId' | 'customerId'>) {
    const db = requireDb()
    const batch = writeBatch(db)
    batch.set(doc(db, 'users', ownerId, 'orders', orderId), {
        ...order,
        id: orderId,
        ownerId,
        customerId: ownerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    })
    batch.set(doc(db, 'publicTracking', orderId), toPublicTrackingOrder(order, orderId))
    await batch.commit()
}

export async function updateOrderDetails(ownerId: string, orderId: string, changes: Partial<Pick<Order, 'customer' | 'email' | 'phone' | 'notes' | 'price' | 'pickup'>>) {
    const db = requireDb()
    const orderRef = doc(db, 'users', ownerId, 'orders', orderId)
    await setDoc(orderRef, {
        ...changes,
        updatedAt: serverTimestamp(),
    }, { merge: true })

    if (changes.pickup !== undefined) {
        await setDoc(doc(db, 'publicTracking', orderId), {
            pickup: changes.pickup,
            updatedAt: serverTimestamp(),
        }, { merge: true })
    }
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