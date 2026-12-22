import { Setting } from "../models/Setting.js";
import own from "../../store.config.js";
import { sanitizeHtml } from "./sanitize.js";
import { stateName } from "./states.js";
import { config, mailEnabled } from "../config.js";
import { httpError, str } from "./http.js";
import { Product } from "../models/Product.js";

const DEFAULTS = {
  store: { brand: "Oorvani", legalName: "", address: "", city: "", state: "", gstin: "", email: "", privacyEmail: "", phone: "", whatsapp: "", hours: "", courtCity: "", story: "" },
  social: { instagram: "", facebook: "", youtube: "", pinterest: "" },
  delivery: { dispatchDays: "", deliveryDays: "", refundDays: "", shippingFee: 0, freeShippingMin: 0, lowStockLimit: 5, states: [] },
  payments: { codEnabled: true, codLimit: 0, codFee: 0 },
  features: { reviews: true, stockAlerts: true, whatsapp: true, recentlyViewed: true, coupons: true, newDays: 0, analyticsId: "" },
};

/** The product rows of the home page, in page order, and how many products each may show. */
export const HOME_SECTIONS = ["new-arrivals", "kurtas", "co-ords", "sarees", "sale"], HOME_LIMIT = 8;
const homeOf = (h) => Object.fromEntries(HOME_SECTIONS.map((k) => [k, { on: h?.[k]?.on !== false, items: h?.[k]?.items || [] }]));

const filled = (o = {}) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "" && v !== null && v !== undefined));
const POLICIES = Object.fromEntries(Object.entries(filled(own.policies)).map(([k, v]) => [k, { html: sanitizeHtml(String(v)), updatedAt: null }]));

/** Settings with every group filled in. store.config.js comes first, then what was saved in the admin by earlier versions, then the defaults. */
export async function getSettings() {
  const d = (await Setting.findOne({ key: "site" }).lean()) || {};
  const out = { siteName: d.siteName || "Oorvani", defaultDescription: d.defaultDescription || "", defaultOgImage: d.defaultOgImage || "", robotsDisallow: d.robotsDisallow || [], home: homeOf(d.home), policies: { ...d.policies, ...POLICIES }, sizeGuides: own.sizeGuides?.length ? own.sizeGuides : d.sizeGuides || [] };
  for (const g of Object.keys(DEFAULTS)) out[g] = { ...DEFAULTS[g], ...filled(d[g]), ...filled(own[g]) };
  out.delivery.states = (Array.isArray(out.delivery.states) ? out.delivery.states : []).map((x) => stateName(x)).filter(Boolean);
  out.store.gstin = String(out.store.gstin).trim().toUpperCase(); out.store.whatsapp = String(out.store.whatsapp).replace(/\D/g, "");
  return out;
}
/** What the storefront may see. There is nothing secret in settings, but the shape is kept explicit. */
export async function publicSettings() { return { ...(await getSettings()), emailEnabled: mailEnabled(), testPayments: /^rzp_test_/.test(config.razorpay.keyId) }; }

/** The site-wide search texts under Admin > SEO & metadata. */
export async function saveSettings(b = {}) {
  const set = {};
  if (b.siteName !== undefined) set.siteName = str(b.siteName, 80) || "Oorvani";
  if (b.defaultDescription !== undefined) set.defaultDescription = str(b.defaultDescription, 400);
  if (b.defaultOgImage !== undefined) set.defaultOgImage = str(b.defaultOgImage, 500);
  if (b.robotsDisallow !== undefined) set.robotsDisallow = (Array.isArray(b.robotsDisallow) ? b.robotsDisallow : String(b.robotsDisallow).split("\n")).map((x) => str(x, 200)).filter((x) => x.startsWith("/")).slice(0, 50);
  await Setting.findOneAndUpdate({ key: "site" }, { $set: set }, { upsert: true, setDefaultsOnInsert: true });
  return getSettings();
}
/** Saves the chosen products of the home page rows. Nothing chosen = the shop fills the row by itself. */
export async function saveHome(b = {}) {
  const set = {};
  for (const k of HOME_SECTIONS) if (b[k]) {
    const want = [...new Set((Array.isArray(b[k].items) ? b[k].items : []).map((x) => str(x, 200)).filter(Boolean))];
    if (want.length > HOME_LIMIT) throw httpError(400, `A section can show up to ${HOME_LIMIT} products.`);
    const known = new Set((await Product.find({ slug: { $in: want } }).select("slug").lean()).map((p) => p.slug));
    set[`home.${k}`] = { on: b[k].on !== false, items: want.filter((x) => known.has(x)) };
  }
  await Setting.findOneAndUpdate({ key: "site" }, { $set: set }, { upsert: true, setDefaultsOnInsert: true });
  return (await getSettings()).home;
}

export const shippingFor = (st, subtotal) => {
  const { shippingFee, freeShippingMin } = st.delivery;
  return !shippingFee || (freeShippingMin && subtotal >= freeShippingMin) ? 0 : shippingFee;
};
