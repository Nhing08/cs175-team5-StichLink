import type { Order, Service } from '../../frontend/types'

export const pricingDisclaimer =
  'Starting prices are estimates for straightforward alterations on standard, unlined fabrics. Formalwear and complex repairs can be submitted for assessment and quoted separately before work begins. Typical add-ons: lining +$10–$20; extra formalwear layers +$15–$25 per layer; delicate fabrics +$8–$15; velvet, sequins, or beads +$10–$25+; heavy fabrics +$5–$12; leather or suede +$20–$35+; rush service +25–35% (minimum $15); same-day service +50% (minimum $20). A $5–$10 minimum may apply to small repairs. Standard button replacement may be $0–$2 as a laundry add-on when the garment is cleaned at the same time. Final quotes depend on construction and materials and are confirmed before work starts.'

export const sampleServices: Service[] = [
  // Hemming & Shortening
  { id: 'pants-hem', name: 'Hem pants', price: 'Starting at $20', turnaround: '1–2 days', questions: ['How many inches should be removed?'] },
  { id: 'cuffed-hem', name: 'Cuffed pants hem', price: 'Starting at $22', turnaround: '1–2 days', questions: ['How many inches should be removed?'] },
  { id: 'jeans-original-hem', name: 'Jeans (original hem)', price: 'Starting at $22', turnaround: '1–2 days', questions: ['How many inches should be removed?'] },
  { id: 'top-hem-straight', name: 'Hem top / shirt (straight hem)', price: 'Starting at $15', turnaround: '1–2 days', questions: ['What length should the top be?'] },
  { id: 'top-hem-curved', name: 'Hem top / shirt (curved hem)', price: 'Starting at $18', turnaround: '1–2 days', questions: ['What length should the top be?'] },
  { id: 'sleeve-hem-plain', name: 'Shorten plain sleeves', price: 'Starting at $15', turnaround: '1–2 days', questions: ['How much should the sleeves be shortened?'] },
  { id: 'shorten-straps', name: 'Shorten dress straps', price: 'Starting at $15', turnaround: '1–2 days', questions: ['How much should the straps be shortened?'] },
  { id: 'skirt-dress-hem', name: 'Hem casual unlined skirt or dress', price: 'Starting at $22', turnaround: '2–3 days', questions: ['What length should the hem be?'] },

  // Simple Taking In & Shaping
  { id: 'take-in-sides', name: 'Take in shirt sides', price: 'Starting at $20', turnaround: '2–3 days', questions: ['Where should the garment be taken in?'] },

  // Quick Repairs & Buttons
  { id: 'button-byo', name: 'Reattach / replace button (bring your own)', price: '$3', turnaround: '1–2 days', questions: [] },
  { id: 'button-shop', name: 'Reattach / replace button (shop supplied)', price: '$4', turnaround: '1–2 days', questions: ['What color or style should the replacement button be?'] },
  { id: 'jeans-tack', name: 'Install jeans tack button or snap', price: 'Starting at $6', turnaround: '1–2 days', questions: ['What hardware needs replacing?'] },
  { id: 'fix-seam', name: 'Fix rip stitch / small seam', price: 'Starting at $10', turnaround: '2–3 days', questions: ['Where is the open seam or rip located?'] },
  { id: 'patch-hole', name: 'Patch a hole or worn area', price: 'Starting at $15', turnaround: '2–3 days', questions: ['Where is the damage and roughly how large is it?'] },
  { id: 'zipper', name: 'Fix zipper', price: 'Starting at $22', turnaround: '2–3 days', questions: ['What type of garment is this, and does the zipper need a slider repair or full replacement?'] },

  // Garment Care
  { id: 'dry-cleaning', name: 'Dry cleaning', price: 'Starting at $12', turnaround: '2–3 days', questions: ['What standard items are you having cleaned, and are there any stains?'] },
]

export const sampleOrders: Order[] = [
  { id: 'SL-4K7Q2', customer: 'Jordan Lee', email: 'jordan@example.com', phone: '(555) 210-7788', garment: 'Pants', service: 'Hem pants', price: 20, pickup: 'Nov 7', status: 'In Progress', paymentStatus: 'Pay at pickup' },
  { id: 'SL-9M2PX', customer: 'Morgan Chen', email: 'morgan@example.com', garment: 'Dress', service: 'Fix zipper', price: 18, pickup: 'Nov 7', status: 'Ready for Return', paymentStatus: 'Paid' },
  { id: 'SL-1R8TZ', customer: 'Taylor Smith', email: 'taylor@example.com', garment: 'Jacket', service: 'Fix a hole', price: 15, pickup: 'Nov 8', status: 'Completed', paymentStatus: 'Paid' },
  { id: 'SL-7H3KD', customer: 'Avery Brown', phone: '(555) 431-9920', garment: 'Blouse', service: 'Replace button', price: 8, pickup: 'Nov 8', status: 'Pickup Scheduled', paymentStatus: 'Unpaid' },
  { id: 'SL-2P8LM', customer: 'Casey Rivera', email: 'casey@example.com', garment: 'T-shirt', service: 'Hem top', price: 18, pickup: 'Nov 9', status: 'Order Received', paymentStatus: 'Pay at pickup' },
  { id: 'SL-6N4QW', customer: 'Riley Davis', email: 'riley@example.com', garment: 'Sweater', service: 'Fix a hole', price: 15, pickup: 'Nov 9', status: 'Action Needed', paymentStatus: 'Unpaid' },
  { id: 'SL-8C1VX', customer: 'Jamie Wilson', phone: '(555) 777-1212', garment: 'Pants', service: 'Hem pants', price: 20, pickup: 'Nov 10', status: 'Picked Up', paymentStatus: 'Paid' },
  { id: 'SL-3B5RT', customer: 'Sam Patel', email: 'sam@example.com', garment: 'Jacket', service: 'Replace button', price: 8, pickup: 'Nov 10', status: 'Cancelled', paymentStatus: 'Refunded' },
  { id: 'SL-5F9YK', customer: 'Drew Martin', email: 'drew@example.com', garment: 'Dress', service: 'Fix zipper', price: 18, pickup: 'Nov 11', status: 'Out for Delivery', paymentStatus: 'Paid' },
  { id: 'SL-0G2SA', customer: 'Quinn Lee', phone: '(555) 222-5454', garment: 'Blouse', service: 'Hem top', price: 18, pickup: 'Nov 11', status: 'Ready for Return', paymentStatus: 'Paid' },
]