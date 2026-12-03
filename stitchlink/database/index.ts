export { firebaseConfigured, firestore, firebaseAuth } from './firebase/client'
export { firebaseApp } from './firebase/client'
export {
    listOrders,
    listRecentOrders,
    getCustomerOrder,
    createCustomerOrder,
    updateOrderStatus,
    removeOrder,
    addService,
    removeService
} from './repositories/orders'