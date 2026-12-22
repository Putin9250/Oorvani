# Run Oorvani on your computer

You need Node 22.9 or newer (`node -v`).

## 1. Keys
Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env.local`, then fill them in.
Real values belong only in those two files. **Never put them in an `.env.example` file: those are uploaded to GitHub.**

| Where | Must have | Optional |
|---|---|---|
| `backend/.env` | `PORT=5050`, `MONGO_URL`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `STOREFRONT_ADMIN_KEY` (16+ random characters), `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `CLERK_ISSUER`, `CLERK_JWT_KEY`, `CORS_ORIGIN` | `RAZORPAY_WEBHOOK_SECRET`, `CLOUDINARY_*` or `S3_*` (dragging photos into the admin, see section 4), `BREVO_API_KEY` or `RESEND_API_KEY` with `MAIL_FROM` (emails), `DB_BUDGET_MB` |
| `frontend/.env.local` | `NEXT_PUBLIC_API_URL=http://localhost:5050`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL=http://localhost:3000` | |

Make the admin password line with `npm run admin:hash`. A plain `ADMIN_PASSWORD` also works on your computer; on the live site it must have 16 characters or more.

## 2. Start
```
npm run install:all     first time, and after every update
npm run dev             shop on http://localhost:3000, admin on /admin, API on :5050
```

## 3. Other commands
| Command | What it does |
|---|---|
| `npm run check:prices` | Lists products with wrong prices. Changes nothing. |
| `npm run fix:data` | Shows what the clean-up would change: wrong size prices, test products, the "Sareee" mistake, old unpaid orders, the old activity list and team logins. Changes nothing. |
| `npm run fix:data:apply` | Saves a backup in `backend/backups`, then makes those changes. |
| `npm run seed` | Loads the 20 starter products. **It resets their price, name and photos**, so do not run it on a live shop. |
| `npm test` | Quick backend tests. Add `MONGO_TEST_URL=...` (a throwaway database, never the real one) for the full shop tests. |

## How it works
- The backend decides every price, discount and fee. The browser only sends product, options and quantity.
- Stock is reserved when an order starts. An unpaid online order is given up after 30 minutes and its pieces go back, after asking Razorpay once more whether it was paid.
- Pages are saved for 30 seconds. Saving in the admin refreshes them at once.
- If the backend is down, the shop keeps showing the last good page.
- Space: photos are never stored in MongoDB. Emails are deleted after 60 days, stock history after 180, messages after a year. The dashboard shows the space used.
- Shop pages: text in `frontend/content/*.json`, header and footer in `frontend/lib/shell.js`, policies in `frontend/lib/policies.js`.

## 4. Photos: Cloudinary or S3
Photos are never stored in the database. Without keys you can still add them by pasting links. To drag photos into the admin, fill in **one** of these in `backend/.env` and restart:

**Cloudinary** (simplest): `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` from Cloudinary > Settings > API Keys. It also makes small copies for phones by itself.

**Amazon S3**: `S3_BUCKET`, `S3_REGION` (for example `ap-south-1`), `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_PUBLIC_URL` only if you use CloudFront or your own image address. If both are filled in, Cloudinary is used. In AWS:
1. Give the access key a user that may only do `s3:PutObject` on `arn:aws:s3:::YOUR-BUCKET/oorvani/*`.
2. Let everyone read the photos (Bucket > Permissions > Bucket policy; "Block public access" must allow it):
```json
{ "Version": "2012-10-17", "Statement": [{ "Effect": "Allow", "Principal": "*", "Action": "s3:GetObject", "Resource": "arn:aws:s3:::YOUR-BUCKET/*" }] }
```
3. Let your admin page send photos (Bucket > Permissions > CORS):
```json
[{ "AllowedMethods": ["PUT"], "AllowedOrigins": ["http://localhost:3000", "https://YOUR-SHOP-ADDRESS"], "AllowedHeaders": ["*"] }]
```
When you paste an S3 link, copy the "Object URL". The link behind the "Open" button stops working after a few minutes, so the admin refuses it.

## 5. Store details
Company name, GSTIN, address, phone, delivery days, shipping fee, Cash on Delivery limits, size guides and your own policy texts are in **`backend/store.config.js`**. Change the file and restart the server. What you saved earlier under Admin > Settings still counts until the file says something else.
