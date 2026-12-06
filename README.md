# Kiosko App

POS and inventory management for a neighborhood store, built with React and Vite.

## Run locally

```sh
npm install
npm run dev
```

Configure Supabase by copying `.env.example` to `.env` and setting `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Without those values, the app runs with demo data.

## Supabase setup

For a new project, run `schema.sql` in the Supabase SQL Editor first. Then run `supabase/migrations/20261204230000_pos_register_accounts.sql` to add product categories and expiration dates, POS payment methods, cash-register shifts, withdrawals, customer accounts, and the transactional RPCs used by sales and payments.

The migration expects the existing `productos_kiosco`, `ventas`, and `venta_items` tables from `schema.sql`. It enables row-level security for the new tables and uses the authenticated user's ID to scope records. Sign-in must be configured before using persisted data.
