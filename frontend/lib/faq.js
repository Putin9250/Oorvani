// The questions on /faq. Answers follow backend/store.config.js and the policies, so they can never promise something else.
// A detail the owner has not filled in yet (delivery days, for example) is left out instead of guessed.
import { esc, inr } from "./site";
import { areaName, deliveryText, dispatchText, shippingText } from "./policies";

const a = (href, t) => `<a class="link-s" href="${href}">${t}</a>`;

export function faqGroups(s) {
  const { delivery: d, payments: p, features: f, store: st } = s, cod = p.codEnabled, account = a("/account", "your account"), contact = a("/contact", "contact page");
  const days = [dispatchText(s), deliveryText(s)].filter(Boolean).join(" ");
  const groups = [
    ["orders", "Orders and payment", [
      ["How can I pay?", `Online by UPI, card or netbanking through Razorpay${cod ? ", or with Cash on Delivery" : ""}. Card and UPI details are handled by the payment partner and are not stored on our servers.`],
      cod && ["Is Cash on Delivery available?", `Yes. Choose it at checkout and pay in cash when the order arrives.${p.codLimit ? ` It is available for orders up to ${inr(p.codLimit)}.` : ""}${p.codFee ? ` A fee of ${inr(p.codFee)} is added.` : ""}`],
      ["Do I need an account to order?", "Yes. You can browse and fill your bag without one, and sign in at checkout. Your orders, invoices and addresses are then kept in one place."],
      ["My payment failed. What happens now?", `Nothing is ordered until the payment goes through, and trying again does not create a second order. If money left your account and the order does not appear in ${account} within an hour, send us the details through the ${contact} before you pay again.`],
      f.coupons && ["Where do I enter a coupon?", "In the order summary at checkout, after you sign in. The discount shows before you pay."],
      ["Can I cancel an order?", `Yes, before it ships. Write to us through the ${contact} with your order number. After it has shipped, it can be returned instead. See ${a("/refunds", "Refund &amp; Cancellation")}.`],
    ]],
    ["delivery", "Delivery and tracking", [
      ["Where do you deliver?", (d.states || []).length ? `Only in ${areaName(s)} for now. Checkout accepts addresses there only.` : "To serviceable PIN codes across India. If we cannot deliver to your address, we tell you and refund the order in full."],
      ["How much does shipping cost?", `${esc(shippingText(s))}.${d.shippingFee ? " The amount is shown before you order." : ""}`],
      days && ["When will my order arrive?", `${esc(days)} Weather, courier problems and festive periods can cause delays.`],
      ["How do I track my order?", `Sign in and open ${account}. Every order shows its progress, and the courier and tracking number once it ships${s.emailEnabled ? ". We also email them to you" : ""}.`],
      ["What if my address was wrong?", "Tell us as soon as you notice, with your order number. If a parcel comes back because the address was incorrect or incomplete, sending it again may cost extra."],
    ]],
    ["returns", "Returns, exchanges and refunds", [
      ["Can I return or exchange something?", "Yes, within 7 days of delivery. The piece must be unworn, unwashed and unaltered, with its tags and original packaging. Final sale pieces can only be returned if they are faulty."],
      ["How do I ask for a return or exchange?", `Open the order in ${account} and choose "Return or exchange". We confirm the request and arrange a pick-up or send you instructions. The steps are in ${a("/returns", "Returns &amp; Exchange")}.`],
      ["Something arrived damaged or wrong. What should I do?", `Contact us within 48 hours of delivery with your order number and photos, through the ${contact}, and we will make it right.`],
      ["How and when do I get my refund?", `Online payments go back to the way you paid.${cod ? " Cash on Delivery orders are refunded by bank transfer or store credit, as you prefer." : ""}${d.refundDays ? ` Approved refunds start within ${esc(String(d.refundDays).replace(/\s*days?\s*$/i, ""))} working days after we have checked the piece.` : " Refunds start once we have received and checked the piece."} Your bank may take extra time to show the money.`],
    ]],
    ["sizes", "Sizes and products", [
      ["How do I choose my size?", s.sizeGuides?.length ? "Open \"Size guide\" beside the sizes on the product page. It shows the measurements in inches and centimetres." : `Each product page lists the sizes available for that piece. If you are between two sizes, ask us through the ${contact} before you order.`],
      ["Will the colour look exactly like the photo?", "We show colours as accurately as we can. Screens differ, so there can be a slight variation."],
      ["My size is sold out. What can I do?", f.stockAlerts && s.emailEnabled ? "Choose the size on the product page and leave your email address. We write to you once when it is back." : "Save the piece to your wishlist with the heart and check again later."],
      ["How do I look after my clothes?", `Follow the care label on each piece. Our ${a("/blog/how-to-care-for-your-ethnic-wear", "care guide")} explains washing, drying and storing ethnic wear.`],
    ]],
    ["your-data", "Account and privacy", [
      ["Where is my invoice?", `In ${account}, beside the order. It is issued when the order ships. Before that you see an order summary.`],
      ["How is my information used?", `To deliver your orders and help you with them. The details are in the ${a("/privacy", "Privacy Policy")}. For a question about your information, write to us through the ${contact}.`],
    ]],
  ];
  return groups.map(([id, title, items]) => ({ id, title, items: items.filter(Boolean) })).filter((g) => g.items.length);
}

export function fillFaq(body, s) {
  const g = faqGroups(s);
  return body.replace("{{GROUPS}}", () => g.map((x) => `<section class="faq-group" id="${x.id}" aria-labelledby="${x.id}-h"><h2 id="${x.id}-h">${x.title}</h2><div class="faq">${x.items.map(([q, t]) => `<details name="faq-${x.id}"><summary>${q}</summary><p>${t}</p></details>`).join("")}</div></section>`).join(""));
}
