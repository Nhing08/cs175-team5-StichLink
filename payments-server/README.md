# StitchLink payments server

The StitchLink site is a static export on Firebase Hosting, which can't run server code. Card payments need a secret key on a server, so this small Node server handles them, in **Stripe test mode only**.

- `POST /create-checkout-session` prices the cart from the shared service list (`stitchlink/backend/data/sample.ts`), adds the pickup fee, and starts an embedded Stripe Checkout. The browser's prices are never trusted.
- `POST /stripe-webhook` is called by Stripe after a payment. It checks Stripe's signature and that the amount matches, then marks the order **Paid** in Firestore. Nothing else marks an order Paid.

Pay at pickup doesn't use this server at all.

## Setup

1. Install packages:
   ```bash
   cd payments-server
   npm install
   ```
2. Copy `.env.example` to `.env` and fill it in. `.env` is gitignored, so never commit it.
   - `STRIPE_SECRET_KEY`: your `sk_test_...` key.
   - `STRIPE_WEBHOOK_SECRET`: the `whsec_...` secret from step 4.
   - `FIREBASE_SERVICE_ACCOUNT`: a service-account key for project `stitchlink-fa8ad`, as one line of JSON. Get it from Firebase console → Project settings → Service accounts → Generate new private key. The webhook needs it to update orders.
3. In `stitchlink/.env.local`, set:
   ```
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
   NEXT_PUBLIC_PAYMENTS_API_URL=http://localhost:4242
   ```
   Card payment shows as "coming soon" unless both are set.
4. Forward Stripe's webhook to this server with the [Stripe CLI](https://docs.stripe.com/stripe-cli):
   ```bash
   stripe listen --forward-to localhost:4242/stripe-webhook
   ```
   It prints a `whsec_...` secret. Put it in `STRIPE_WEBHOOK_SECRET`.
5. Firestore needs a collection-group index on `orders` → `id`, so the webhook can find an order by its number. The first webhook that needs it logs a link that creates it in one click.

## Running it (demo)

Use three terminals:

```bash
cd payments-server && npm start          # payments server on http://localhost:4242
```

```bash
stripe listen --forward-to localhost:4242/stripe-webhook
```

```bash
cd stitchlink && npm run dev             # the app on http://localhost:3000
```

Pay with the Stripe test card `4242 4242 4242 4242`, any future expiry date, any CVC and any ZIP. After the payment, the confirmation says "payment processing". The order turns **Paid** in the staff workspace once the webhook has run.

To let a deployed site call this server, set `ALLOWED_ORIGIN` to that site's URL. Only `http://localhost:3000` is allowed by default.
