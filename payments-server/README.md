# StitchLink payments server

The StitchLink site is a static export on Firebase Hosting, which can't run server code. Card payments need a secret key on a server, so this small Node server handles them, in **Stripe test mode only**.

- `POST /create-checkout-session` prices the cart from the shared service list (`stitchlink/backend/data/sample.ts`), adds the pickup fee and a **card processing fee**, and starts an embedded Stripe Checkout. The browser's prices are never trusted.
  - The fee passes Stripe's 2.9% + 30¢ on to the customer: `fee = ceil((subtotal + 30¢) / (1 − 0.029)) − subtotal`. Example: $30.00 → $1.21 fee → $31.21 total. Pay at pickup has no fee.
- `POST /confirm-payment` is called by the checkout page right after the payment. It fetches the Checkout Session from Stripe and checks that it's paid and that the amount matches the saved order. Then it marks the order **Paid** in Firestore.
- `POST /stripe-webhook` does the same when Stripe calls in, as a backup. It needs the Stripe CLI or a public URL.

Only these two paths can mark an order Paid, and both check the payment with Stripe first.

Pay at pickup doesn't use this server at all.

## Setup

1. Install packages:
   ```bash
   cd payments-server
   npm install
   ```
2. Copy `.env.example` to `.env` and fill it in. `.env` is gitignored, so never commit it.
   - `STRIPE_SECRET_KEY`: your `sk_test_...` key.
   - `FIREBASE_SERVICE_ACCOUNT` (**required for orders to turn Paid**): a service-account key for project `stitchlink-fa8ad`, as one line of JSON. Get it from Firebase console → Project settings → Service accounts → Generate new private key.
   - `STRIPE_WEBHOOK_SECRET` (optional): only for the webhook backup in step 4.
3. In `stitchlink/.env.local`, set:
   ```
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
   NEXT_PUBLIC_PAYMENTS_API_URL=http://localhost:4242
   ```
   Card payment shows as "coming soon" unless both are set.
4. Optional webhook backup: forward Stripe's webhook to this server with the [Stripe CLI](https://docs.stripe.com/stripe-cli):
   ```bash
   stripe listen --forward-to localhost:4242/stripe-webhook
   ```
   It prints a `whsec_...` secret. Put it in `STRIPE_WEBHOOK_SECRET`.

## Running it (demo)

Use two terminals, plus a third if you use the webhook backup:

```bash
cd payments-server && npm start          # payments server on http://localhost:4242
```

```bash
cd stitchlink && npm run dev             # the app on http://localhost:3000
```

```bash
stripe listen --forward-to localhost:4242/stripe-webhook   # optional webhook backup
```

Pay with the Stripe test card `4242 4242 4242 4242`, any future expiry date, any CVC and any ZIP. After the payment, the page calls `/confirm-payment`. If it succeeds, the confirmation says "Payment received" and the order shows **Paid** in the staff workspace. If it can't confirm yet, for example because `FIREBASE_SERVICE_ACCOUNT` is missing, the confirmation says "payment processing" and the order stays Unpaid.

To let a deployed site call this server, set `ALLOWED_ORIGIN` to that site's URL. Only `http://localhost:3000` is allowed by default.
