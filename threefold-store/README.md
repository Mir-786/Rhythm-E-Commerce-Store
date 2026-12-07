# RHYTHM — ecommerce store

A mobile-first ecommerce starter for three product categories: **T-Shirts**, **Mobile Covers**, and **Customize Gifts**. Built with Next.js App Router, Supabase Auth, Supabase Postgres/Storage, and designed for Vercel deployment.

## Included

- Customer storefront, category filters, search, product detail and product options
- Customer registration/sign-in and private order history
- Checkout with Cash on Delivery
- Database-side order creation: product prices and stock are checked on the server/database, not trusted from the browser
- Admin-only product create/edit/delete, image uploads, order list and order-status updates
- Order statuses: Pending, Confirmed, Processing, Packaged, Shipped, Delivered, Cancelled
- Row Level Security policies for customer/admin data separation
- Responsive mobile and desktop layout
- Editable store name, support contacts and currency settings

## Before launch: things you must provide or confirm

1. Your final business/store name and logo.
2. Your real product names, photos, prices, sizes/colours, stock and customization instructions.
3. Your customer support phone/WhatsApp number and email.
4. Your delivery charges, delivery areas and return/refund policy.
5. Your payment method. This first version supports **Cash on Delivery**. Online UPI/card payments need a payment-provider account and credentials (for example, Razorpay) and are not enabled in this build.

The default brand text is `RHYTHM`; change it in `lib/config.ts`. The demo illustrations are placeholders, not product photos.

## 1. Create the Supabase backend

1. Create a project at [Supabase](https://supabase.com/).
2. Open **SQL Editor → New query**.
3. Copy and run the complete file `supabase/schema.sql`.
4. Open **Project Settings → API** (or the project's Connect/API panel) and copy the Project URL and Publishable key.
5. In Supabase **Authentication → URL Configuration**, set your local Site URL to `http://localhost:3000`. After deployment, add your Vercel production URL as the Site URL and any preview URL patterns you actually use to the Redirect URLs list.
6. In **Authentication → Providers → Email**, choose whether to require email confirmation. For a real store, leave email confirmation enabled and configure SMTP so customer confirmation messages are reliably delivered.

## 2. Create your admin account

1. Start the site locally using the steps below.
2. Register your own account from the Sign in button and confirm your email if confirmation is enabled.
3. In Supabase **SQL Editor**, run the following query with the email used for your own account:

```sql
update public.profiles
set role = 'admin'
where email = 'YOUR-LOGIN-EMAIL@example.com';
```

4. Sign out and sign back in. You should now see **Store dashboard** in your account area.

Do not add an admin-role selector to customer registration. Do not put the Supabase service-role key in this website or in any `NEXT_PUBLIC_` variable.

## 3. Run locally

Node.js 20.9 or newer is required by the current Next.js installation guide.

```bash
npm install
cp .env.example .env.local
```

Edit `.env.local` and add your Supabase project values:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
```

Then run:

```bash
npm run dev
```

Open `http://localhost:3000`.

## 4. Add real products

1. Sign in with your admin account.
2. Open **Account → Store dashboard → Products → Add product**.
3. Choose one of the three categories, set the product name, description, price and stock.
4. Add comma-separated sizes and colours when relevant (for example `S, M, L, XL` and `Black, White`).
5. Tick personalization for products where customers should enter a name/message/design note.
6. Upload a clear product photo and choose whether the product should be visible in the store.

The sample SVG files in `public/demo/` are design placeholders. Replace them with your own real product photography before public launch.

## 5. Deploy to Vercel

1. Push this project to a GitHub repository.
2. In [Vercel](https://vercel.com/), choose **Add New → Project** and import the repository.
3. Use the detected Next.js framework settings and deploy.
4. In Vercel **Project → Settings → Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
5. Apply the variables to Production (and Preview/Development if needed), then redeploy.
6. Add your deployed `https://your-project.vercel.app` domain to Supabase Authentication URL Configuration.
7. Test a customer registration, a COD order, customer order history, admin product upload, and each order-status update before sharing the store publicly.

## 6. Configure your store identity

Edit `lib/config.ts`:

```ts
export const STORE = {
  name: "RHYTHM",
  tagline: "Little things. Big personality.",
  announcement: "Made for you · Delivered to your door",
  currency: "INR",
  locale: "en-IN",
  supportEmail: "hello@example.com",
  supportPhone: "",
  whatsappNumber: "",
};
```

Use your own brand name and real support details before launching.

## Important launch checks

- Add your actual shipping charge/coverage policy before accepting public orders. The checkout currently records product total only; delivery charge is not calculated in this version.
- Online payments, automated shipping labels, courier tracking integration, GST invoices, discount codes and returns/refunds are not included in this first version.
- Supabase database backups, email delivery, storage usage and project billing should be reviewed before launch.
- Do not publish test products or placeholder contact details as real business information.

## Scripts

```bash
npm run dev     # Local development
npm run build   # Production build
npm run start   # Run production build locally
npm run lint    # ESLint
```


## Product gallery and product URLs (updated)

- Product detail URLs use `/product/<product-name-slug>` and can be opened directly or refreshed.
- Category URLs use `/category/t-shirts`, `/category/mobile-covers`, and `/category/customize-gifts`.
- `/products` opens the full catalogue.
- Admin product form accepts multiple images in one upload. Existing gallery images can be moved up/down or removed; the first image is the primary image.
- Customers can swipe the product gallery on touchscreens or use previous/next controls and image dots.

### Apply the database update

Run the updated `supabase/schema.sql` in Supabase SQL Editor. It adds the `images` JSONB column safely if the `products` table already exists. Keep the existing `image_url` column for backwards compatibility.


## Google sign-in setup

Google sign-in is implemented with Supabase OAuth. To activate it before launch:

1. In Supabase, open **Authentication → Providers → Google** and enable Google.
2. Add your Google OAuth Client ID and Client Secret from Google Cloud Console.
3. In Supabase **Authentication → URL Configuration**, add your deployed Vercel origin to the allowed redirect URLs (for example `https://your-store.vercel.app/**`) and set the Site URL.
4. In Google Cloud Console, add the Supabase callback URL shown in the Google provider settings as an Authorized redirect URI.
5. Redeploy the site after configuration.

The site now uses the RHYTHM brand, a left-side slide menu with login/create-account/logout links, Google sign-in, automatic checkout opening after Add to bag, product-view header and browser-back navigation, swipe gallery, browser pinch zoom/double-tap zoom, and a short multicolour product-opening progress bar.

## Latest UI fixes

- Fixed the full-width responsive product header on mobile.
- Added separate **Add to cart** and **Buy Now** actions on product details. Add to cart keeps the item in the bag; Buy Now proceeds directly to checkout.
- Added a related-products section below each product detail view.
- Rebuilt the sign-in/register/recovery dialog with tabs, Google sign-in, and a high-priority overlay so it remains above product pages.
- Added Supabase password-reset email flow in the Recovery tab.
- Changed the loading mark and footer brand mark to **R**.

Google sign-in and password recovery still require the matching Supabase Auth provider and redirect URL configuration in the Supabase dashboard.


## Homepage product order and direct page URLs (latest)

- In **Admin dashboard → Products**, use the up/down arrow controls to set the catalogue order. The first product in this list appears first in the homepage product grid. The order is saved to Supabase in `products.sort_order`.
- Run the updated `supabase/schema.sql` in Supabase SQL Editor before deploying this version. It safely adds and initializes the `sort_order` column for existing products. Existing products are initially ordered oldest-first; after that, admin changes are retained.
- Product detail pages use `/product/<slug>`, categories use `/category/<slug>`, the catalogue uses `/products`, customer orders use `/orders`, admin uses `/admin`, and checkout uses `/checkout`. A catch-all App Router page serves these client-rendered routes so direct links and browser refreshes do not fall through to a 404/home redirect.
- Admin order cards now show customer name and phone below the order amount. The WhatsApp action opens a chat with a prefilled message containing product names, line amounts, order total and current status. The message action opens the device SMS composer with the same essential order summary. The customer must tap Send in their messaging app.
- Category product grids animate smoothly when switching category tabs.

### Deploy this update

1. Back up your Supabase project.
2. Run the updated `supabase/schema.sql` in Supabase SQL Editor.
3. Replace the project files in your GitHub repository with this ZIP's contents. Keep your existing Vercel environment variables unchanged.
4. Redeploy from Vercel and test product order changes, direct product URL refresh, `/orders`, `/admin`, and the WhatsApp/SMS links on a phone.


## Admin new-order notifications
The admin dashboard subscribes to Supabase Realtime `INSERT` events on `public.orders`. When a new order arrives while an admin is signed in, the dashboard updates immediately and displays an in-app alert. Click **Enable order alerts** in the admin dashboard to allow browser notifications on that device.

If this is an existing Supabase project, run the Realtime publication statement from `supabase/schema.sql` (the `alter publication supabase_realtime add table public.orders` block) in the Supabase SQL Editor if it has not already been applied. Browser notifications require the site to remain open in a browser; notifications when the site is fully closed require a separate web-push service worker/backend.
