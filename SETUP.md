# Setup

Needs Node 22.9 or newer (Node 24 is fine).

## 1. Add your keys (never commit them, never paste them in chat)

`backend/.env`
```
PORT=5000
MONGO_URL=...
RAZORPAY_KEY_ID=...
RAZORPAY_KEY_SECRET=...
STOREFRONT_ADMIN_KEY=...      # any long random string (signs admin sessions; must not be empty)
ADMIN_EMAIL=...               # admin panel sign-in email
ADMIN_PASSWORD=...            # admin panel sign-in password (use a strong one when hosting)
CLERK_ISSUER=...              # Clerk > API keys > Frontend API URL (https://xxxx.clerk.accounts.dev)
CLERK_JWT_KEY=...             # Clerk > API keys > JWKS public key (PEM)
CORS_ORIGIN=http://localhost:3000
```
`frontend/.env.local`
```
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```
`VITE_RAZORPAY_KEY_ID` is not needed: the API returns the public key id when an order is created.
Without a Clerk key the site runs in guest mode (orders stay in that browser).

## 2. Run locally
```
npm run install:all
npm run seed        # loads the 20 starter products into MongoDB (safe to re-run)
npm run dev         # API on :5000, storefront on :3000
npm test            # backend tests
```
MongoDB Atlas: Network Access must allow your IP (use 0.0.0.0/0 for Render).

## 3. Deploy on Render (one repo, two services)
Render > New > Blueprint > pick this repo (uses `render.yaml`). Fill the secret env vars it asks for.
1. Deploy `oorvani-api` first, copy its URL.
2. Set `NEXT_PUBLIC_API_URL` on `oorvani-web` to that URL, deploy it, copy its URL.
3. Set `CORS_ORIGIN` on `oorvani-api` to the storefront URL (comma separate more origins). Redeploy the API.
4. Clerk dashboard > Domains: add the storefront URL. Switch to live keys when you go live.
5. Free Render services sleep after inactivity, so the first request is slow.
`NEXT_PUBLIC_*` values are baked in at build time: change one, then redeploy the frontend.

## 4. Still to do on your side
- Clerk: publishable key for the frontend, plus the two backend values above.
- Razorpay: for real payments also add a webhook (TODO in code) so paid orders are confirmed if the customer closes the tab.
- Product images: upload to Cloudinary and put the URLs into the products (seed JSON now, admin panel next).
- Invoice placeholders (`[company]`, GSTIN, HSN) and footer contact placeholders (`[support email]` etc.).
- Guest orders are stored only in the buyer's browser; signed-in orders are saved to MongoDB and shown on `/account`.

## Notes
- The server re-prices every order from MongoDB; browser prices are display only.
- Stock is reserved when an order is created; unpaid online orders release it after 30 minutes.
- Old `.html` URLs redirect (301) to the clean URLs.
- Page content lives in `frontend/content/*.json` (generated from the original static pages), scripts and styles in `frontend/public/assets/`.

## Admin panel
Open `/admin` (e.g. http://localhost:3000/admin) and sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `backend/.env`. The admin has a sidebar, Ctrl+K search, a dashboard, a blog editor (with per-post SEO) and an SEO & metadata manager for every page.
- **Products:** add, edit, hide, delete, search. New collections can be created from the product form.
- **Product fields:** add your own fields (Fabric, Care, Occasion...). They appear in the product form and as a section on the product page. Deleting a field removes its values.
- **Orders:** view and change status (placed, confirmed, shipped, delivered, cancelled).
- **Import / export:** CSV (Excel or Google Sheets export) or JSON, matched by slug. Download the current catalogue as CSV, edit, import back.
- **Images:** paste Cloudinary URLs, or set `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` and `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` (unsigned preset) in `frontend/.env.local` to enable the upload button.
- Changes show on the storefront within about 30 seconds, with no redeploy. The home page shows 4 products per section (new-arrivals, kurtas, co-ords, sarees, sale); other collections appear in Shop all and filters.
- The sign-in returns a 12-hour session token kept in session storage. Keep `STOREFRONT_ADMIN_KEY` long, random and private.
