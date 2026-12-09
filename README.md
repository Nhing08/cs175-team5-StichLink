# CS 175 - Team5 - StichLink

## Team 05: 
[Lahari Karmuchi](https://github.com/Lkarm003),
[Kamyab Mohammadieh](https://github.com/Kamyab8kmb),
[Katherine Nhan](https://github.com/knhan),
[Nhi Nguyen](https://github.com/Nhing08),
[Karen Yang](https://github.com/kyang),


**Wish Upon a Hem**

StitchLink is a full-service clothing alteration service designed to make everyday clothing repairs more convenient. Customers can select an alteration, see the flat price upfront, submit an order online, and schedule pickup and return delivery without visiting a traditional tailoring shop.

StitchLink manages the entire process, from order submission and garment pickup to alteration fulfillment and delivery. Customers can track their orders and receive updates throughout the process.

Our initial service area is Riverside, California, with a focus on simple, everyday clothing alterations.

## Overview

Traditional clothing alteration services can involve unpredictable pricing, inconvenient store visits, unclear completion times, and repeated calls to check order progress.

StitchLink addresses these problems through a centralized online ordering experience with upfront pricing, convenient pickup and return delivery, and order tracking.

Customers interact directly with StitchLink. They do not need to search for, compare, or communicate with individual alteration workshops.

The StitchLink team manages orders and coordinates the alteration process internally. During the first year, the founders handle pickup and return themselves and group pickups on scheduled days.

## How StitchLink Works

1. **Choose an Alteration:** Browse available services and select the repair needed.
2. **Submit Garment Details:** Answer service-specific questions and upload photos of the garment.
3. **See the Price Upfront:** Review the flat alteration price before adding the item to the cart.
4. **Checkout:** Enter contact information, schedule pickup, review the order summary (items, pickup and return fee, sales tax, and card fee if paying by card), and choose pay at pickup or card.
5. **Garment Pickup:** StitchLink arranges pickup within its Riverside service area.
6. **Alteration Fulfillment:** StitchLink coordinates the alteration process.
7. **Return Delivery:** The completed garment is delivered back to the customer on the return date staff set for the order.
8. **Track the Order:** Follow order progress through the tracking page and receive in-app notifications.

## Customer Features

### Browse Services

Customers can explore available alteration services and see their prices before placing an order.

The service list and flat prices live in `stitchlink/backend/data/sample.ts`. Current services:

| Service | Price |
|---|---|
| Straight hem pants | $25 |
| Original pants hem | $30 |
| Hem top / shirt (straight hem) | $20 |
| Hem top / shirt (original hem) | $25 |
| Hem casual skirt or dress | $30 |
| Reattach / replace button (bring your own) | $15 |
| Fix rip stitch / small seam | $12 |
| Patch a hole or worn area | $15 |
| Fix zipper | $18 |
| Dry cleaning | $30 |

### Online Ordering

- Select an alteration service.
- Answer questions specific to the selected repair.
- Provide garment information, including material and color.
- Upload photos to show the garment and the area needing repair.
- Add multiple garments to the shopping cart.
- Edit or remove items before checkout.

### Upfront Flat Pricing and Fees

Each service has one flat price, shown before the customer adds it to the cart. "Flat" means the price for a service does not change with the garment's difficulty. Pickup and return, sales tax, and the card fee are added on top and shown on their own lines.

| Line | Rule |
|---|---|
| Items | The flat price of each service in the cart. |
| Pickup and return | $10 for a one-garment order. Orders with two or more garments get 20% off the pickup fee, so it is $8. |
| Sales tax | 7.75% (Riverside) on the items plus the pickup and return fee. The card fee is not taxed. |
| Card processing fee | Only when paying by card: 2.9% of the amount before the fee, plus $0.30. Shown as its own line, never combined with the pickup fee. Pay at pickup has no card fee. |
| Total | Items + pickup and return + sales tax (+ card fee for card orders). |

Examples (the same numbers appear on the cart, checkout, Stripe page, and staff order summary):

| Order | Items | Pickup | Tax | Cart total | Card fee | Card total |
|---|---|---|---|---|---|---|
| 1 garment at $12 | $12.00 | $10.00 | $1.71 | $23.71 | $0.99 | $24.70 |
| 2 garments, $10 + $15 | $25.00 | $8.00 | $2.56 | $35.56 | $1.33 | $36.89 |

The cart total does not include the card fee because the payment method is not chosen yet. Checkout adds it when the customer picks card.

All of these rules are in one file, `stitchlink/backend/data/pricing.ts`. The cart, checkout, payments server, and staff summary all use it, so they always agree. Change the tax rate, the pickup fee, or the multi-item discount there (`TAX_RATE_PERCENT`, `FLAT_PICKUP_FEE_CENTS`, `MULTI_ITEM_PICKUP_DISCOUNT_PERCENT`).

### Payment

- **Pay at pickup** is the default and works without any payment setup.
- **Pay by card with Stripe** runs in **test mode only** and needs the payments server (see [Setup Project](#running-the-project)). Without it, the card option shows "coming soon".
- A card order becomes **Paid** only after the payments server confirms the payment with Stripe, never just because the customer reached the success page.
- The saved order total is the amount Stripe charged, including tax and the card fee.

### Guest Checkout and Customer Accounts

Customers can place orders without creating an account.

**Guest customers:**
- Enter contact information during checkout.
- Receive an order number and tracking link after placing the order.
- Track their orders without signing in.

**Registered customers:**
- Create an account with email and password and verify their email.
- Save account information.
- View previous and ongoing orders.
- Access order details.
- Manage profile information and notification preferences.
- Receive in-app order notifications.

After guest checkout, customers can create an account to keep their order history.

### Pickup and Return Delivery

StitchLink initially provides pickup and return delivery within Riverside, California.

Customers choose a pickup date during checkout. Staff set the pickup date and the estimated return date on each order, and the tracking page shows both once they are set. Until staff schedule a pickup, the order shows "to be scheduled".

### Order Tracking

Customers can follow their orders through these stages:

```text
Order Received
      |
Pickup Scheduled
      |
Picked Up
      |
In Progress
      |
Ready for Return
      |
Out for Delivery
      |
Completed
```

Customers receive in-app notifications as their orders progress. Email updates are optional and only send when Gmail is configured (see [Running the Project](#running-the-project)).

### Order History and Profile

Registered customers can:
- View previous and active orders.
- Review order details and submitted photos.
- Check order costs and payment status.
- Update their personal information.
- Change their password.
- Manage notification preferences.

## Staff Management Features

StitchLink includes an internal management platform for handling daily operations. Only accounts with the `staff` role can open it.

### Staff Dashboard

Displays order summaries, including:
- Total Orders
- Ready for Pickup
- Ready for Return
- Completed Orders

Clicking a card opens that list of orders, with status filter and search.

### Order Management

Staff can:
- View customer orders and contact information.
- Review garment details, answers, and uploaded photos.
- Update order statuses and correct accidental status updates.
- Edit an order's price, pickup date and window, estimated return date, and notes. The return date cannot be before the pickup date.
- Delete an order.

Each time staff change the price, pickup date, return date, or notes, the customer gets an in-app "Order update" notice.

### Order Summary

Each order shows a cost breakdown that matches what the customer saw at checkout:

- Items
- Pickup and return (labeled "20% discount" when the order has two or more garments)
- Sales tax (7.75%)
- Card processing fee (2.9% + $0.30), on its own line, for card orders
- Total, which equals the saved order price

The staff view splits the saved total back into these lines with the same rules as checkout (`splitOrderTotal` in `pricing.ts`). For older orders saved before tax was added, the tax line is left out. If a saved total cannot be split, the summary shows "Pickup, return and tax" as one line instead.

### Services and Prices

Authorized staff can manage:
- Available alteration services.
- Flat prices.
- Service-specific questions.
- Service descriptions and limitations.

Turnaround times are no longer set per service. Staff set an estimated return date on each order instead.

### Operational Settings

Staff can manage:
- Account information.
- Notification preferences

## Planned, Not Built Yet

- **Order issue reporting.** The **Action Needed** status exists, but the staff form for reporting an issue (reason, explanation, photos) and the flow for contacting the customer are not built.
- Route planning for pickups and deliveries, QR codes for tracking, a guiding chatbot for customers, and a Q&A page.
- A mobile layout for the staff dashboard.
- Live card payments. Stripe is in test mode only.

## Tech Stack

| Part | Technology |
|---|---|
| Frontend | Next.js (static export), React, TypeScript |
| Sign-in | Firebase Authentication (email and password with email verification, guest checkout uses anonymous sign-in) |
| Database | Firebase Firestore, protected by `stitchlink/database/firestore.rules` |
| Hosting | Firebase Hosting (deployed from `main` by GitHub Actions) |
| Card payments | Stripe (test mode) through a small Express server in `payments-server/` |
| Photos | Compressed in the browser and saved inside the order in Firestore |

## Running the Project

### Requirements

- Node.js 20 or newer (the deploy workflow uses Node 24) and npm.
- Access to the team's Firebase project (`stitchlink-fa8ad`) for the Firebase settings.
- Optional, for card payments: a Stripe test account and a Firebase service-account key.

### 1. Get the code

```bash
git clone https://github.com/Nhing08/cs175-team5-StichLink.git
cd cs175-team5-StichLink
```

### 2. Install and configure the app

```bash
cd stitchlink
npm install
cp .env.example .env.local
```

Open `.env.local` and fill in the Firebase values (Firebase console, Project settings, Your apps):

```text
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=
```

`.env.local` is gitignored. Never commit it.

### 3. Start the app

```bash
npm run dev
```

Open http://localhost:3000. You can browse services, add items to the cart, check out as a guest, and track the order. Choose **pay at pickup** to place an order without Stripe.

### 4. Open the staff view

Staff accounts are regular accounts whose Firestore document `users/{uid}` has `role` set to `staff`. Create an account in the app, verify the email, then set that field in the Firebase console (Firestore Database, `users`). Sign in again and the header shows **Shop** instead of **Profile**.

### 5. Optional: card payments (Stripe test mode)

The site is a static export, so card payments need the separate payments server.

```bash
cd payments-server
npm install
cp .env.example .env
```

Fill in `payments-server/.env`:

- `STRIPE_SECRET_KEY`: your `sk_test_...` key.
- `FIREBASE_SERVICE_ACCOUNT`: a service-account key for the Firebase project as one line of JSON. Required for orders to turn **Paid**.
- `STRIPE_WEBHOOK_SECRET`: optional, only for the webhook backup.

Then add these two lines to `stitchlink/.env.local`:

```text
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
NEXT_PUBLIC_PAYMENTS_API_URL=http://localhost:4242
```

Start the payments server in its own terminal, then the app in another:

```bash
cd payments-server && npm start      # http://localhost:4242
cd stitchlink && npm run dev         # http://localhost:3000
```

Pay with the Stripe test card `4242 4242 4242 4242`, any future expiry date, any CVC, and any ZIP. The order should then show **Paid** in the staff view.

**Restart the payments server every time you change** `backend/data/sample.ts`, `backend/data/pricing.ts`, or `payments-server/server.ts`. It prices the cart from those files when it starts, so an old server shows old prices and labels on the Stripe page.

More detail, including the webhook backup, is in `payments-server/README.md`.

### 6. Optional: email notifications

Order emails send only when these are set in `stitchlink/.env.local`:

```text
GMAIL_USER=
GMAIL_APP_PASSWORD=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Without them, customers still get in-app notices.

### Checks before you push

```bash
cd stitchlink
npm run typecheck
npm run lint
npm run build      # makes the static site in stitchlink/out
```

### Deploy

Merging to `main` builds and deploys the site to Firebase Hosting through GitHub Actions (`.github/workflows`). To publish the security rules after changing `stitchlink/database/firestore.rules`, run this from the repo root:

```bash
firebase deploy --only firestore:rules
```

The payments server is not deployed by this workflow. For a live demo, run it locally.

## Project Layout

```text
stitchlink/                  Next.js app
  app/                       Routes and global styles
  backend/data/pricing.ts    Tax, pickup fee, discount, and card fee rules
  backend/data/sample.ts     Service list and flat prices
  database/                  Firestore rules and repositories
  frontend/pages/            Customer and staff pages
payments-server/             Stripe test-mode server
.github/workflows/           Firebase Hosting deploys
```