# Going live (GitHub + Render)

GitHub Pages only serves static files, so it cannot run the Express API, MongoDB access or the Next.js server (ISR, admin login).
Use GitHub as the code home and Render to run both services from this one repo (`render.yaml`).

## 1. Push the code
```
cd Desktop\OORVANI
git remote -v
git push -u origin main
```
(Sign in to GitHub when asked. If main is rejected: `git push -u origin main --force` only if the GitHub repo holds nothing you need.)

## 2. Render (one time)
Dashboard > New > Blueprint > pick `Putin9250/Oorvani`. It creates `oorvani-api` and `oorvani-web`.
Fill the secret values in each service > Environment (never commit them):
- oorvani-api: MONGO_URL (use its own database name, e.g. .../oorvani), RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, STOREFRONT_ADMIN_KEY (long random text), ADMIN_EMAIL, ADMIN_PASSWORD (new strong password), CLERK_ISSUER, CLERK_JWT_KEY, CORS_ORIGIN (= the web URL below)
- oorvani-web: NEXT_PUBLIC_API_URL (= the api URL), NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, NEXT_PUBLIC_SITE_URL (= the web URL)

Deploy order: api first, copy its URL into the web service, deploy web, copy the web URL into CORS_ORIGIN on the api and redeploy it.

## 3. After it is live
- MongoDB Atlas > Network Access: allow Render (0.0.0.0/0 on the free tier).
- Clerk: add the web URL as an allowed origin/domain; use live keys when you are ready for real customers.
- Razorpay: switch to live keys only after a test order works.
- Open /admin on the web URL, sign in with the new ADMIN_EMAIL / ADMIN_PASSWORD.
- Free Render services sleep after inactivity; the first visit can take ~50 s.
