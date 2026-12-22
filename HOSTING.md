# Oorvani on Render's free plan

One repo, two services (`render.yaml`): `oorvani-api` (backend) and `oorvani-web` (shop and admin).

## Environment (Render > service > Environment)
**oorvani-api**: everything marked "must have" for `backend/.env` in [SETUP.md](SETUP.md), without `PORT`. Also:
- `CORS_ORIGIN` = the shop's address, e.g. `https://oorvani-web.onrender.com`
- `RAZORPAY_WEBHOOK_SECRET`: Razorpay > Webhooks > add `https://oorvani-api.onrender.com/api/webhooks/razorpay` with the events `payment.captured`, `order.paid`, `refund.processed`, `refund.failed`, and choose a long random secret.
- For emails: `BREVO_API_KEY` or `RESEND_API_KEY`, and `MAIL_FROM`. Free Render services cannot use SMTP, so an ordinary mail password will not work.

**oorvani-web**: `NEXT_PUBLIC_API_URL` (the API address), `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL` (the shop's own address). These are fixed when the site is built, so deploy again after changing one.

Deploy the API first, then the web service: the web build reads the products from the API.

## Keeping it awake: watch the 750 hours
Render gives a workspace 750 free hours a month and stops **every** free service when they run out. One service running day and night uses up to 744. **You have two, so keeping both awake all day needs about 1,488 and the shop would stop around the middle of the month.**

What fits: ping one address every 10 minutes from **10:30 to 22:00 India time**. That uses about 730 hours in the longest month.
```
https://oorvani-web.onrender.com/api/health
```
This one address wakes both services and checks the database. Any uptime service with a time window can do it (cron-job.org, for example). For day and night, put the API on a paid instance and ping only the shop.

While the shop sleeps, Render itself answers `/robots.txt` with "do not index". Google may read that at night, so an always-on plan is worth it once search traffic matters.

## Before real customers
1. New MongoDB password, Razorpay secret and admin password (the old ones are in the git history).
2. `backend/store.config.js`: company name, address, GSTIN, email, phone, delivery times. Then have the policies read by a lawyer.
3. Clerk: production instance on your own domain, `pk_live_` key on the web service, new `CLERK_ISSUER` and `CLERK_JWT_KEY` on the API. Test customers do not carry over.
4. Razorpay: one test order from start to refund, then the live keys.
5. Sign in and pay once with the browser console open (F12). If there are no "Content-Security-Policy" messages, set `CSP_ENFORCE=1` on the web service.
6. MongoDB Atlas free plan has no backups. Export the products (Admin > Import / export) and orders (Admin > Orders > Export CSV) every week.
