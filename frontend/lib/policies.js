import { esc, inr } from "./site";

const mail = (e) => `<a class="link-s" href="mailto:${esc(e)}">${esc(e)}</a>`;
const contact = '<a class="link-s" href="/contact">contact page</a>';
const days = (d) => esc(String(d).replace(/\s*days?\s*$/i, ""));

/** "Delhi", "Delhi and Haryana" or "India": where the shop delivers. */
export const areaName = (s) => { const l = s.delivery.states || []; return !l.length ? "India" : l.length === 1 ? l[0] : l.slice(0, -1).join(", ") + " and " + l.at(-1); };
export const shippingText = (s) => { const { shippingFee: f, freeShippingMin: m } = s.delivery; return !f ? `Free shipping across ${areaName(s)}` : m ? `Free shipping on orders of ${inr(m)} or more` : `Flat ${inr(f)} shipping across India`; };
export const dispatchText = (s) => (s.delivery.dispatchDays ? `Orders are usually sent within ${days(s.delivery.dispatchDays)} working days.` : "");
export const deliveryText = (s) => (s.delivery.deliveryDays ? `Delivery usually takes ${days(s.delivery.deliveryDays)} working days after dispatch.` : "");

/**
 * Fills the policy texts from backend/store.config.js. A detail that is still empty is left out of the sentence, so a customer
 * never sees an unfinished template. Text written by the owner in the admin replaces the whole policy.
 */
export function fillPolicy(key, body, s) {
  const st = s.store, own = s.policies[key], pmail = st.privacyEmail || st.email;
  const date = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  if (own?.html) {
    const h1 = /<h1[\s\S]*?<\/h1>/.exec(body)?.[0] || "";
    return `<section class="page" id="${key}"><div class="wrap narrow">${h1}<p class="updated">Last updated: ${date(own.updatedAt || Date.now())}</p><div class="prose policy">${own.html}</div></div></section>`;
  }
  const ph = (t) => `<span class="ph">[${t}]</span>`, address = [st.address, st.city, st.state].filter(Boolean).join(", ");
  const R = {
    privacy: [
      [`Oorvani (${ph("Company legal name")})`, st.legalName ? `Oorvani (${esc(st.legalName)})` : "Oorvani"],
      [`by writing to ${ph("privacy email")}.`, pmail ? `by writing to ${mail(pmail)}.` : `through our ${contact}.`],
      [`can be sent to ${ph("privacy email")} or by post to ${ph("registered address")}.`, `can be sent ${pmail ? "to " + mail(pmail) : `through our ${contact}`}${address ? " or by post to " + esc(address) : ""}.`],
      ["courier services and analytics providers,", s.features.analyticsId ? "courier services and analytics providers," : "courier services and email providers,"],
      ["We use cookies to keep your bag active, remember preferences and understand how the site is used.", s.features.analyticsId ? "We use cookies to keep your bag active and remember preferences. Analytics cookies are used only if you agree to them." : "We use cookies and browser storage to keep you signed in, keep your bag active and remember preferences."],
      ["device type, browser and pages visited, collected through cookies and similar tools.", s.features.analyticsId ? "device type, browser and pages visited, collected through cookies if you agree to them." : "browser type and network address, recorded by our servers to keep the site secure."],
    ],
    terms: [
      [`is operated by ${ph("Company legal name")} under the brand Oorvani.`, st.legalName ? `is operated by ${esc(st.legalName)} under the brand Oorvani.` : "is operated under the brand Oorvani."],
      [`Courts at ${ph("city")} have jurisdiction`, st.courtCity || st.city ? `Courts at ${esc(st.courtCity || st.city)} have jurisdiction` : "Courts in India have jurisdiction"],
    ],
    shipping: [
      ["We offer free shipping across India. This page", `${shippingText(s)}. This page`],
      ["We ship to serviceable pin codes across India.", (s.delivery.states || []).length ? `We deliver only in ${areaName(s)} for now. Checkout accepts addresses there only.` : "We ship to serviceable pin codes across India."],
      ["Enter your pin code at checkout to confirm delivery to your area.", "If we cannot deliver to your address, we will tell you and refund the order in full."],
      ["Shipping is free on all orders within India.", !s.delivery.shippingFee ? `Shipping is free on all orders within ${areaName(s)}.` : `Shipping costs ${inr(s.delivery.shippingFee)} per order within ${areaName(s)}${s.delivery.freeShippingMin ? `, and is free on orders of ${inr(s.delivery.freeShippingMin)} or more` : ""}. The amount is shown before you order.`],
      [`Orders are usually dispatched within ${ph("1–3")} working days. `, s.delivery.dispatchDays ? `Orders are usually dispatched within ${days(s.delivery.dispatchDays)} working days. ` : "We pack orders in the order they arrive. "],
      [`Delivery typically takes ${ph("3–7")} working days after dispatch, depending on your location. A tracking link is sent by email or SMS once your order ships.`, `${s.delivery.deliveryDays ? `Delivery typically takes ${days(s.delivery.deliveryDays)} working days after dispatch, depending on your location.` : "Delivery time depends on your location."} The courier and tracking number appear in your account once your order ships${s.emailEnabled ? ", and are sent to you by email" : ""}.`],
    ],
    returns: [[`Email ${ph("support email")} with your order number and the reason for return.`, `Open the order in <a class="link-s" href="/account">your account</a> and choose "Return or exchange"${st.email ? `, or email ${mail(st.email)} with your order number and the reason` : ""}.`]],
    refunds: [
      [`by contacting ${ph("support email")}.`, `by ${st.email ? "writing to " + mail(st.email) : `writing to us through the ${contact}`} with your order number.`],
      [`Approved refunds are initiated within ${ph("5–7")} working days of us receiving and checking the returned item.`, s.delivery.refundDays ? `Approved refunds are initiated within ${days(s.delivery.refundDays)} working days of us receiving and checking the returned item.` : "Approved refunds are initiated once we have received and checked the returned item."],
      [`Write to ${ph("support email")} with your order number and we will assist you.`, `${st.email ? "Write to " + mail(st.email) : `Write to us through the ${contact}`} with your order number and we will assist you.`],
    ],
  }[key] || [];
  for (const [a, b] of R) { if (!body.includes(a)) throw new Error(`Policy text "${key}" no longer contains: ${a}`); body = body.replace(a, () => b); }
  return body.replace(/\s*<p class="note">[\s\S]*?<\/p>/, "");
}
