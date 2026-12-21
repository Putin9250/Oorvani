# Oorvani: SEO and integration notes

## Meta title, description, keywords (per page)

Keywords are kept here and in head comments (modern search engines ignore the meta keywords tag). Move all three into admin-managed fields when the site becomes dynamic.

| Page | Title | Description | Keywords |
|---|---|---|---|
| shop.html | Shop All Kurtas, Co-ords and Sarees | Oorvani | Browse all Oorvani kurtas, co-ord sets and sarees. Filter by collection, price and size. | shop kurtas online, co-ord sets, sarees, ethnic wear online india |
| index.html | Oorvani | Everyday, Beautifully Indian | Shop kurtas, co-ords and sarees from Oorvani: timeless Indian styles in modern silhouettes. Free shipping across India. | oorvani, indian ethnic wear, kurtas, co-ord sets, sarees, online ethnic wear india |
| about.html | About Oorvani | Oorvani | About Oorvani: tradition woven into everyday. | about oorvani, indian ethnic wear brand, kurta brand |
| contact.html | Contact Us | Oorvani | Contact Oorvani customer care. | oorvani contact, customer care, order help |
| blog.html | Blog | Oorvani | Style notes, care guides and stories from Oorvani. | ethnic wear blog, kurta styling, saree draping |
| blog/how-to-style-a-kurta.html | How to Style a Kurta for Work and Weekends | Oorvani | Three easy ways to take one kurta from the office to a weekend lunch. | oorvani blog, styling, ethnic wear tips |
| blog/easy-everyday-co-ord-sets.html | Easy Everyday Co-ord Sets: What to Wear and How | Oorvani | Matching sets make getting dressed simple. Here is how to wear them your way. | oorvani blog, co-ords, ethnic wear tips |
| blog/a-simple-guide-to-draping-a-saree.html | A Simple Guide to Draping a Saree | Oorvani | New to sarees? A calm, step-by-step approach to your first drape. | oorvani blog, sarees, ethnic wear tips |
| blog/how-to-care-for-your-ethnic-wear.html | How to Care for Your Ethnic Wear | Oorvani | Simple habits that keep your favourite pieces looking their best. | oorvani blog, care, ethnic wear tips |
| product/*.html | {Product name} \| Oorvani | Buy {Product name} at Oorvani. {Category} with free shipping across India. | oorvani, {category}, {product name} |

## FAQ schema

- Home, About, Contact and every blog post have accordion FAQs (one open at a time) and a matching FAQPage JSON-LD block in the head.
- **When FAQs become dynamic (added from the admin panel), generate the FAQPage JSON-LD automatically from the saved question/answer rows on every save.** The visible FAQs and the schema must always match.
- Review the FAQ answers for accuracy before launch (shipping, returns and payment answers must match the real policies).

## Other schema to add when dynamic

- Product + Offer (price, availability, image) on every product page; BreadcrumbList on product and blog pages; BlogPosting on blog posts; Organization + WebSite (with SearchAction) on the home page.

## Clerk (sign-in) integration

- Header user icon links to `account.html`, which currently shows a demo guest view. Protect it with Clerk, show the Clerk user's name and email, and fetch orders for that user id from the backend.
- Checkout, account and invoice pages are `noindex`.

## Demo storage (replace with backend)

- `oorvani_cart`, `oorvani_wish`, `oorvani_address`, `oorvani_orders`, `oorvani_last_order` in localStorage; `oorvani_buynow` in sessionStorage.
- Buy now uses `checkout.html?buy=1` and orders only that product; the normal Checkout button orders the selected items from the bag.
- Invoice (`invoice.html?id=ORDERID`) is generated from the saved order. Fill in the company name, address, GSTIN, GST breakup and HSN codes (placeholders in `[brackets]`).
