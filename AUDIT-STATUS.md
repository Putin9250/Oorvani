# Audit of 22 December 2026: what is done

**Done** = built and tested on a test copy. **You** = needs something only the owner has.
Not tested with the real services: Clerk sign-in, a Razorpay payment, Cloudinary upload, email sending. They were tested with stand-ins.

| Task | Status | Note |
|---|---|---|
| P0-01 Saree for ₹111 | Done | The shop and the backend ignore wrong size prices. Run `npm run fix:data` to clean the database. |
| P0-02 Admin password | Done / **You** | Weak passwords cannot sign in on the live site. Set a new one with `npm run admin:hash`. |
| P0-03 Placeholders | Done / **You** | Fill in `backend/store.config.js`. Empty lines are hidden. |
| P0-04 Demo text | Done | A test-mode note shows only while the Razorpay key is a test key. |
| P0-05, P0-06 Contact form, newsletter | Done | Saved in the admin. Emails need a provider key. |
| P0-07 Test products | Done | Hidden from the shop. `fix:data` hides them in the database too. |
| P0-08 localhost addresses | Done | |
| P0-09 Clerk production | **You** | Needs your own domain. |
| P0-10 Server sleeps | **You** | Stays on the free plan as you chose. See the 750-hour limit in HOSTING.md. |
| P1-01 Heavy photos | Done | Home page on a phone: about 7.3 MB before, 0.26 MB now. |
| P1-02 Own photos | **You** | Colour per photo works; real photos are needed. |
| P1-03 Product details | Done / **You** | Fields, size guide and warnings are ready. The PIN check promise was removed. |
| P1-04 Shop without JavaScript | Done | `/collections/...` pages. The product list still travels with every page, which is fine up to a few hundred products. |
| P1-05, P1-06, P1-07 | Done | |
| P1-08, P1-09, P1-10 Orders | Done | |
| P1-11 Photo upload | Done | Drag photos into the product, collection or story form once the Cloudinary or S3 keys are filled in (SETUP.md, section 4). Until then, paste links. Nothing is stored in the database. |
| P1-12 Team logins | Removed | Settings, Team and Activity were taken out of the admin at your request, to save database space. One admin sign-in with a secure cookie remains. |
| P1-13 GST invoice | Done / **You** | Printed to PDF from the browser; no PDF files are stored, to save space. An accountant must approve it, including GST on shipping fees. |
| P1-14 Order emails | Done / **You** | Needs a provider key. |
| P1-15 Guest checkout | **You** | Your decision. The bag now says that sign-in is needed. |
| P1-16 Security headers | Done | The full content policy only reports until `CSP_ENFORCE=1`. |
| P1-17, P1-18 | Done | |
| P2-01 Large scripts | Partly | Old price list removed, admin split into five files. Not rewritten in React. |
| P2-02, P2-03, P2-04, P2-06, P2-07, P2-08 | Done | |
| P2-05 Duplicate products | Done / **You** | One product can be in several collections. You decide which duplicates to merge. |
| P2-09 Trust features | Mostly | Reviews have no photos, to save space. |
| P2-10 to P2-13 | Done | |
| P2-14 Small texts | Done / **You** | Please check size 28 on the Aarna set, "Leela Olive" without sizes, and S/M/L on the Rani saree. |
| P2-15, P2-16 | Done | |
| P2-17 Articles | Partly | New search descriptions and matching FAQs. The articles are still short. |
| P2-18 to P2-25 | Done | Stock per size must be counted by you. |
| P3 | Partly | Done: app icon file, analytics with consent, no 20-second checks, own fonts, empty collections hidden, customer orders. The data download and delete buttons were removed again at your request. The home page products are chosen under Admin > Home page. Not done: error tracking, bag reminders, SVG logo. |

## Section 7: answers from the code
| Question | Before | Now |
|---|---|---|
| Signature checked on the server, constant time | Yes | Yes |
| Razorpay webhook | No | Yes, plus a check with Razorpay before an unpaid order is given up |
| Stock reduced atomically | Yes | Yes, and returned exactly once |
| Unfinished payment returns stock | Yes, but a late payment was then lost | Late payments restore the order or flag a refund |
| 10-piece limit, hidden products, wrong options | Yes | Yes, also across repeated lines |
| Can a customer open someone else's order | No | No |
| Order numbers unique | Unique index, but guessable | Unique and random |
| Rate limits | Sign-in only | Sign-in, orders, forms, lookups |
| Database operators in requests | Mostly safe | All input is cleaned to plain text |
| Admin session length | 12 hours, survived a password change | 12 hours, ends when the password changes |
| CORS | Own domains only | Same |
| Orders list | Last 200 at once | Pages of 25 |
| Backups | None on the free Atlas plan | Export weekly, see HOSTING.md |
| Database access limits | Not visible from the code | **You**: give the database user access to this database only |
| Secrets in the repository | **Yes: commit `827ce01`** holds the MongoDB link, Razorpay secret and admin password | **You**: change all three |
